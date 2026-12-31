"""
Wavely — Standalone FastAPI Backend Server
Includes:
  - Wavely AI Router (/api/ai/*)
  - Direct Media Upload to Cloudflare R2 + FFmpeg optimization (Chat Photos/Videos/Stickers/Voice)
  - Non-blocking Background FCM Push Notifications (/api/v1/notify/chat)
  - Full Auth, Email OTP Verification, Quick Login, Native OAuth Relay & Account Deletion (/api/auth/*)
  - Background Notification Polling (/api/notifications/poll)
"""

import asyncio
from contextlib import asynccontextmanager
import os
import re
import secrets
import smtplib
import subprocess
import tempfile
import time
from email.message import EmailMessage
from pathlib import Path
from typing import List, Optional

from fastapi import BackgroundTasks, FastAPI, File, Form, Header, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from fcm_notifier import (
    init_firebase_admin,
    send_chat_and_mention_notifications,
)
from notification_service import (
    acknowledge_delivery_receipt,
    send_high_priority_chat_push,
    send_incoming_call_push,
)
from r2_storage import get_r2_client, upload_to_r2
from storage_manager import MEDIA_ROOT, STORAGE_MODE, ensure_media_dir, save_media_file, storage_cleanup_background_loop


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_firebase_admin()
    get_r2_client()
    ensure_media_dir()
    cleanup_task = asyncio.create_task(storage_cleanup_background_loop())
    try:
        yield
    finally:
        cleanup_task.cancel()


app = FastAPI(title="Wavely Core API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from lumina_ai_router import router as lumina_ai_router
app.include_router(lumina_ai_router)


class ChatNotifyRequest(BaseModel):
    roomId: str
    messageId: str = ""
    roomName: str
    senderId: str
    senderName: str
    senderDp: str
    text: str
    mentions: List[str] = []
    bypassMuteForMentions: bool = True
    isAllMention: bool = False


class CallNotifyRequest(BaseModel):
    callId: str
    targetUid: str
    callerId: str
    callerName: str
    callerDp: str = ""
    callType: str = "voice"


class DeliveryAckRequest(BaseModel):
    roomId: str
    messageId: str
    recipientUid: str


@app.get("/health")
async def healthcheck():
    return {"status": "ok", "service": "lumina-chat-ai-core", "version": "1.0.0", "ts": int(time.time())}


def _run_ffmpeg_media(src: Path, out_path: Path, mode: str, start_sec: Optional[float], end_sec: Optional[float]) -> bool:
    """Fast FFmpeg processor for iOS-compatible H.264/AAC video stickers & trimmed/standard videos."""
    import subprocess
    trim_args = []
    if start_sec is not None and start_sec >= 0:
        trim_args += ["-ss", f"{start_sec:.3f}"]
    if end_sec is not None and end_sec > (start_sec or 0):
        trim_args += ["-to", f"{end_sec:.3f}"]

    if mode == "sticker":
        ss_args = ["-ss", f"{start_sec:.3f}"] if (start_sec is not None and start_sec > 0) else []
        dur_sec = 10.0
        if end_sec is not None and end_sec > (start_sec or 0):
            dur_sec = max(0.5, min(15.0, float(end_sec) - float(start_sec or 0)))

        # Fast-Path (v6.0): Instant stream-copy trim (~0.3s, 100% original HD quality!) for MP4/MOV/M4V <= 15MB
        src_ext = src.suffix.lower()
        src_size = src.stat().st_size if src.exists() else 0
        if src_ext in (".mp4", ".mov", ".m4v") and src_size <= 15 * 1024 * 1024:
            cmd_copy = [
                "ffmpeg", "-y", *ss_args, "-i", str(src),
                "-t", f"{dur_sec:.2f}",
                "-c", "copy", "-movflags", "+faststart", str(out_path)
            ]
            res_copy = subprocess.run(cmd_copy, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=15)
            if res_copy.returncode == 0 and out_path.exists() and out_path.stat().st_size > 0:
                return True

        # High-Quality Fast Re-Encode Fallback (512px HD, 24fps, CRF 22, multi-threaded)
        vf_stk = "scale='min(512,iw)':'min(512,ih)':force_original_aspect_ratio=decrease:flags=lanczos,pad=ceil(iw/2)*2:ceil(ih/2)*2,fps=24"
        cmd = [
            "ffmpeg", "-y", "-hwaccel", "none", "-analyzeduration", "5M", "-probesize", "5M",
            "-threads", "0", *ss_args, "-i", str(src),
            "-t", f"{dur_sec:.2f}",
            "-vf", vf_stk,
            "-c:v", "libx264", "-profile:v", "main", "-level", "3.1", "-preset", "ultrafast",
            "-crf", "22", "-maxrate", "1500k", "-bufsize", "2000k", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "96k", "-ar", "44100", "-ac", "2", "-max_muxing_queue_size", "1024",
            "-movflags", "+faststart", str(out_path)
        ]
        res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=35)
        if res.returncode == 0 and out_path.exists() and out_path.stat().st_size > 0:
            return True
        cmd_no_audio = [
            "ffmpeg", "-y", "-hwaccel", "none", "-analyzeduration", "5M", "-probesize", "5M",
            "-threads", "0", *ss_args, "-i", str(src),
            "-t", f"{dur_sec:.2f}",
            "-vf", vf_stk,
            "-c:v", "libx264", "-profile:v", "main", "-level", "3.1", "-preset", "ultrafast",
            "-crf", "22", "-maxrate", "1500k", "-bufsize", "2000k", "-pix_fmt", "yuv420p",
            "-an", "-movflags", "+faststart", str(out_path)
        ]
        res2 = subprocess.run(cmd_no_audio, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=35)
        return res2.returncode == 0 and out_path.exists() and out_path.stat().st_size > 0

    if mode == "video_high":
        if trim_args:
            cmd_copy = ["ffmpeg", "-y", "-threads", "1", *trim_args, "-i", str(src), "-c", "copy", "-movflags", "+faststart", str(out_path)]
            res = subprocess.run(cmd_copy, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=240)
            if res.returncode == 0 and out_path.exists() and out_path.stat().st_size > 0:
                return True
            cmd_hq = [
                "ffmpeg", "-y", "-threads", "1", *trim_args, "-i", str(src),
                "-c:v", "libx264", "-preset", "ultrafast", "-crf", "18", "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "192k", "-max_muxing_queue_size", "1024",
                "-movflags", "+faststart", str(out_path)
            ]
            res2 = subprocess.run(cmd_hq, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=360)
            return res2.returncode == 0 and out_path.exists() and out_path.stat().st_size > 0
        return False

    if mode == "video_standard":
        cmd_std = [
            "ffmpeg", "-y", "-threads", "1", *trim_args, "-i", str(src),
            "-vf", "scale='min(1280,iw)':'min(720,ih)':force_original_aspect_ratio=decrease,pad=ceil(iw/2)*2:ceil(ih/2)*2",
            "-c:v", "libx264", "-preset", "ultrafast", "-crf", "27", "-pix_fmt", "yuv420p",
            "-c:a", "aac", "-b:a", "128k", "-max_muxing_queue_size", "1024",
            "-movflags", "+faststart", str(out_path)
        ]
        res = subprocess.run(cmd_std, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=360)
        return res.returncode == 0 and out_path.exists() and out_path.stat().st_size > 0

    return False



MAX_VIDEO_BYTES = 1024 * 1024 * 1024  # 1 GB video limit (documents remain unlimited)


def _run_ffmpeg_quality(src: Path, out_path: Path, quality: str) -> bool:
    """Transcodes video to exact selected quality: 360p, 480p, 720p."""
    import subprocess
    height_map = {"360p": 360, "480p": 480, "720p": 720}
    target_h = height_map.get(quality)
    if not target_h:
        return False
    cmd = [
        "ffmpeg", "-y", "-i", str(src),
        "-vf", f"scale=-2:{target_h}",
        "-c:v", "libx264", "-preset", "veryfast", "-crf", "26",
        "-c:a", "aac", "-b:a", "128k",
        "-movflags", "+faststart",
        str(out_path),
    ]
    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=360)
    return res.returncode == 0 and out_path.exists() and out_path.stat().st_size > 0


def _parse_opt_float(val: Optional[str]) -> Optional[float]:
    if val is None:
        return None
    s = str(val).strip()
    if not s or s.lower() in ("null", "undefined", "none", "nan"):
        return None
    try:
        return float(s)
    except Exception:
        return None


@app.post("/api/v1/upload/media")
async def upload_media(
    request: Request,
    file: UploadFile = File(...),
    folder: str = Form("uploads"),
    mode: str = Form("raw"),
    start_sec: Optional[str] = Form(None),
    end_sec: Optional[str] = Form(None),
    quality: str = Form("original"),
):
    start_sec_f = _parse_opt_float(start_sec)
    end_sec_f = _parse_opt_float(end_sec)
    """Uploads images, videos, stickers, WAV voice notes, or PDFs directly to Wavely Cloudflare R2 CDN."""
    try:
        orig_name = Path(file.filename or "file.bin").name.replace(" ", "_")
        safe_name = f"{int(time.time())}_{orig_name}"
        base_tmp = None  # Use /tmp disk to avoid 64MB /dev/shm limit
        with tempfile.TemporaryDirectory(prefix="lumina_up_", dir=base_tmp) as tmpdir:
            dest = Path(tmpdir) / safe_name
            with open(dest, "wb") as out_f:
                while True:
                    chunk = await file.read(1024 * 1024)
                    if not chunk:
                        break
                    out_f.write(chunk)
            is_video_upload = (file.content_type or "").startswith("video/") or mode in ("video_quality", "video_high", "video_standard")
            if is_video_upload and dest.stat().st_size > MAX_VIDEO_BYTES:
                raise HTTPException(status_code=413, detail="Video exceeds 1 GB limit. Please trim the video before sending.")

            upload_path = dest
            upload_name = safe_name
            content_type = file.content_type or "application/octet-stream"

            if mode == "video_quality" and quality in ("360p", "480p", "720p"):
                mp4_name = f"{Path(safe_name).stem}_{quality}.mp4"
                mp4_path = Path(tmpdir) / f"proc_{mp4_name}"
                try:
                    ok = await asyncio.to_thread(_run_ffmpeg_quality, dest, mp4_path, quality)
                    if ok:
                        upload_path = mp4_path
                        upload_name = mp4_name
                        content_type = "video/mp4"
                except Exception as ff_exc:
                    print(f"[media] Quality transcode skipped ({quality}): {ff_exc}")
            elif mode in ("sticker", "video_high", "video_standard"):
                mp4_name = f"{Path(safe_name).stem}.mp4"
                mp4_path = Path(tmpdir) / f"proc_{mp4_name}"
                try:
                    ok = await asyncio.to_thread(_run_ffmpeg_media, dest, mp4_path, mode, start_sec_f, end_sec_f)
                    if ok:
                        upload_path = mp4_path
                        upload_name = mp4_name
                        content_type = "video/mp4"
                except Exception as ff_exc:
                    print(f"[media] FFmpeg skipped ({mode}): {ff_exc}")

            key = f"{folder.strip('/')}/{upload_name}"
            url = await asyncio.to_thread(save_media_file, upload_path, key, content_type, str(request.base_url))
        return {"status": "ok", "url": url, "name": upload_name}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc



@app.post("/api/v1/notify/chat")
def notify_chat(req: ChatNotifyRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(
        send_high_priority_chat_push,
        req.roomId,
        req.roomName,
        req.senderId,
        req.senderName,
        req.senderDp,
        req.text,
        req.mentions,
        req.bypassMuteForMentions,
        req.isAllMention,
        req.messageId,
    )
    return {"status": "queued", "priority": "high"}


@app.post("/api/v1/notify/call")
def notify_call(req: CallNotifyRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(
        send_incoming_call_push,
        req.callId,
        req.targetUid,
        req.callerId,
        req.callerName,
        req.callerDp,
        req.callType,
    )
    return {"status": "ring_push_queued"}


@app.post("/api/v1/delivery/ack")
def delivery_ack(req: DeliveryAckRequest, background_tasks: BackgroundTasks):
    background_tasks.add_task(
        acknowledge_delivery_receipt,
        req.roomId,
        req.messageId,
        req.recipientUid,
    )
    return {"status": "ack_queued"}




class NativeAuthRelayRequest(BaseModel):
    sid: str
    id_token: Optional[str] = None
    access_token: Optional[str] = None

def _prune_native_auth_relay():
    now = time.time()
    expired = [k for k, v in NATIVE_AUTH_RELAY.items() if now - v.get("ts", 0) > 150]
    for k in expired:
        NATIVE_AUTH_RELAY.pop(k, None)

@app.post("/api/auth/native-relay")
async def post_native_auth_relay(req: NativeAuthRelayRequest):
    _prune_native_auth_relay()
    sid = (req.sid or "").strip()
    if not sid or len(sid) < 8 or len(sid) > 96:
        raise HTTPException(status_code=400, detail="Invalid session id")
    if not req.id_token and not req.access_token:
        raise HTTPException(status_code=400, detail="Missing Google OAuth token")
    NATIVE_AUTH_RELAY[sid] = {
        "id_token": req.id_token,
        "access_token": req.access_token,
        "ts": time.time(),
    }
    return {"ok": True}

@app.get("/api/auth/native-relay/{sid}")
async def get_native_auth_relay(sid: str):
    _prune_native_auth_relay()
    item = NATIVE_AUTH_RELAY.pop(sid, None)
    if not item:
        return {"status": "pending"}
    return {
        "status": "ready",
        "id_token": item.get("id_token"),
        "access_token": item.get("access_token"),
    }


# ==============================================================================
# v11.3 — 6-DIGIT EMAIL OTP VERIFICATION, PASSWORD RESET & QUICK BIOMETRIC/PIN AUTH
# ==============================================================================
import hashlib
import hmac

_MEM_OTP_STORE: dict = {}
_MEM_QUICK_TOKENS: dict = {}


def _safe_email_key(email: str) -> str:
    return hashlib.sha256(email.strip().lower().encode("utf-8")).hexdigest()[:32]


def _get_smtp_config():
    user = (os.getenv("SMTP_USER") or os.getenv("SMTP_EMAIL") or "").strip()
    pwd = (os.getenv("SMTP_PASS") or os.getenv("SMTP_APP_PASSWORD") or "").strip().replace(" ", "")
    host = (os.getenv("SMTP_HOST") or "smtp.gmail.com").strip()
    port = int(os.getenv("SMTP_PORT", "587"))
    return user, pwd, host, port


def _send_otp_email_sync(to_email: str, name: str, code: str, purpose: str):
    import json as _json
    import urllib.request as _urlreq

    is_reset = purpose == "reset"
    subject = (
        f"Wavely - Reset Code {code}"
        if is_reset
        else f"Wavely - Verification Code {code}"
    )
    safe_name = (name or "Student").strip()
    intro = (
        "Here is your 6-digit code to reset your Wavely password:"
        if is_reset
        else "Here is your 6-digit code to verify your Wavely account:"
    )
    plain_text = (
        f"Hi {safe_name},\n\n{intro}\n\n{code}\n\n"
        "This code is valid for 10 minutes.\n\nThanks,\nWavely"
    )
    # Clean, lightweight Gmail-native layout (avoids heavy dark HTML boxes that trigger spam filters)
    html_body = (
        f'<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#222222;line-height:1.6;">'
        f'<p>Hi {safe_name},</p>'
        f'<p>{intro}</p>'
        f'<p style="font-size:28px;font-weight:700;letter-spacing:6px;color:#111111;margin:16px 0;">{code}</p>'
        f'<p style="font-size:13px;color:#555555;">This code is valid for 10 minutes.</p>'
        f'<p style="margin-top:18px;">Thanks,<br>Wavely</p>'
        f'</div>'
    )

    # Priority 1: Google Apps Script HTTPS Mail Relay (100% Free, Port 443, Main Inbox, never blocked on Render Free)
    webhook_url = (os.getenv("OTP_MAIL_WEBHOOK_URL") or "").strip()
    if webhook_url:
        payload = _json.dumps({
            "action": "send_otp",
            "to": to_email,
            "subject": subject,
            "text": plain_text,
            "html": html_body,
            "senderName": "Wavely",
        }).encode("utf-8")
        req = _urlreq.Request(
            webhook_url,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with _urlreq.urlopen(req, timeout=15) as resp:
            body = resp.read().decode("utf-8", errors="ignore")
            if resp.status >= 400:
                raise RuntimeError(f"Mail webhook returned HTTP {resp.status}: {body[:160]}")
            return

    # Priority 2: Brevo HTTP API (Free 300/day, Port 443, works on Render Free)
    brevo_key = (os.getenv("BREVO_API_KEY") or "").strip()
    smtp_user, smtp_pass, smtp_host, smtp_port = _get_smtp_config()
    if brevo_key and smtp_user:
        payload = _json.dumps({
            "sender": {"name": "Wavely", "email": smtp_user},
            "to": [{"email": to_email, "name": safe_name}],
            "subject": subject,
            "htmlContent": html_body,
            "textContent": plain_text,
        }).encode("utf-8")
        req = _urlreq.Request(
            "https://api.brevo.com/v3/smtp/email",
            data=payload,
            headers={"Content-Type": "application/json", "api-key": brevo_key},
            method="POST",
        )
        with _urlreq.urlopen(req, timeout=15) as resp:
            if resp.status >= 400:
                raise RuntimeError(f"Brevo API returned HTTP {resp.status}")
            return

    # Priority 3: Resend HTTP API (Port 443)
    resend_key = (os.getenv("RESEND_API_KEY") or "").strip()
    if resend_key:
        sender_addr = (os.getenv("RESEND_FROM") or smtp_user or "Wavely <onboarding@resend.dev>").strip()
        payload = _json.dumps({
            "from": sender_addr,
            "to": [to_email],
            "subject": subject,
            "html": html_body,
            "text": plain_text,
        }).encode("utf-8")
        req = _urlreq.Request(
            "https://api.resend.com/emails",
            data=payload,
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {resend_key}"},
            method="POST",
        )
        with _urlreq.urlopen(req, timeout=15) as resp:
            if resp.status >= 400:
                raise RuntimeError(f"Resend API returned HTTP {resp.status}")
            return

    # Priority 4: Direct SMTP (only works on Render Paid plans — Render Free blocks ports 25/465/587)
    if not smtp_user or not smtp_pass:
        raise RuntimeError(
            "Email relay not configured. Set OTP_MAIL_WEBHOOK_URL (Google Apps Script) or BREVO_API_KEY in Render Environment Variables."
        )

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"Wavely <{smtp_user}>"
    msg["To"] = to_email
    msg.set_content(plain_text)
    msg.add_alternative(html_body, subtype="html")

    try:
        if smtp_port == 465:
            with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=7) as server:
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
        else:
            with smtplib.SMTP(smtp_host, smtp_port, timeout=7) as server:
                server.ehlo()
                server.starttls()
                server.ehlo()
                server.login(smtp_user, smtp_pass)
                server.send_message(msg)
    except Exception as exc:
        raise RuntimeError(
            f"Render Free blocks SMTP ports 465/587 ({exc}). Add OTP_MAIL_WEBHOOK_URL (Google Apps Script) in Render Environment Variables."
        )


def _save_otp_record(email: str, record: dict):
    key = _safe_email_key(email)
    _MEM_OTP_STORE[key] = record
    if init_firebase_admin():
        try:
            from firebase_admin import db as fb_db
            fb_db.reference(f"authOtps/{key}").set(record)
        except Exception:
            pass


def _load_otp_record(email: str) -> Optional[dict]:
    key = _safe_email_key(email)
    if init_firebase_admin():
        try:
            from firebase_admin import db as fb_db
            val = fb_db.reference(f"authOtps/{key}").get()
            if isinstance(val, dict):
                return val
        except Exception:
            pass
    return _MEM_OTP_STORE.get(key)


def _delete_otp_record(email: str):
    key = _safe_email_key(email)
    _MEM_OTP_STORE.pop(key, None)
    if init_firebase_admin():
        try:
            from firebase_admin import db as fb_db
            fb_db.reference(f"authOtps/{key}").delete()
        except Exception:
            pass


class SendOtpRequest(BaseModel):
    email: str
    name: Optional[str] = "Student"
    purpose: str = "signup"  # "signup" or "reset"
    uid: Optional[str] = None


class VerifyOtpRequest(BaseModel):
    email: str
    code: str
    uid: Optional[str] = None


class ResetPasswordRequest(BaseModel):
    email: str
    code: str
    new_password: str


class RegisterQuickLoginRequest(BaseModel):
    id_token: str
    device_id: str
    mode: str = "biometric"  # "biometric" or "pin"
    pin_hash: Optional[str] = None


class QuickLoginTokenRequest(BaseModel):
    uid: str
    device_id: str
    quick_secret: str
    pin_hash: Optional[str] = None


@app.post("/api/auth/send-otp")
async def api_auth_send_otp(req: SendOtpRequest):
    email = (req.email or "").strip().lower()
    purpose = (req.purpose or "signup").strip().lower()
    if not email or "@" not in email:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")

    resolved_uid = (req.uid or "").strip() or None
    resolved_name = (req.name or "Student").strip()

    if purpose == "reset":
        if not init_firebase_admin():
            raise HTTPException(status_code=503, detail="Firebase Admin is not configured on backend.")
        from firebase_admin import auth as fb_auth
        try:
            u = fb_auth.get_user_by_email(email)
            resolved_uid = u.uid
            if u.display_name:
                resolved_name = u.display_name
        except Exception:
            raise HTTPException(status_code=404, detail="No account found with this email address.")

    code = f"{secrets.randbelow(900000) + 100000}"
    salt = secrets.token_hex(8)
    code_hash = hashlib.sha256(f"{salt}:{code}".encode("utf-8")).hexdigest()
    record = {
        "email": email,
        "uid": resolved_uid or "",
        "purpose": purpose,
        "salt": salt,
        "codeHash": code_hash,
        "expiresAt": int(time.time()) + 600,
        "attempts": 0,
        "createdAt": int(time.time()),
    }
    _save_otp_record(email, record)

    try:
        await asyncio.to_thread(_send_otp_email_sync, email, resolved_name, code, purpose)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to send OTP email: {exc}")

    return {"ok": True, "message": f"6-digit code sent to {email}"}


@app.post("/api/auth/verify-otp")
async def api_auth_verify_otp(req: VerifyOtpRequest):
    email = (req.email or "").strip().lower()
    code = re.sub(r"\D", "", (req.code or "").strip())
    if not email or len(code) != 6:
        raise HTTPException(status_code=400, detail="Please enter the 6-digit verification code.")

    rec = _load_otp_record(email)
    if not rec:
        raise HTTPException(status_code=400, detail="Verification code expired or not found. Please resend.")
    if int(time.time()) > int(rec.get("expiresAt", 0)):
        _delete_otp_record(email)
        raise HTTPException(status_code=400, detail="Verification code has expired. Please request a new code.")
    attempts = int(rec.get("attempts", 0))
    if attempts >= 5:
        _delete_otp_record(email)
        raise HTTPException(status_code=429, detail="Too many wrong attempts. Please request a new code.")

    expected = rec.get("codeHash", "")
    actual = hashlib.sha256(f"{rec.get('salt', '')}:{code}".encode("utf-8")).hexdigest()
    if not hmac.compare_digest(expected, actual):
        rec["attempts"] = attempts + 1
        _save_otp_record(email, rec)
        raise HTTPException(status_code=400, detail="Incorrect 6-digit code. Please check your email and try again.")

    _delete_otp_record(email)

    target_uid = (req.uid or rec.get("uid") or "").strip()
    otp_purpose = (rec.get("purpose") or "").strip().lower()
    if otp_purpose not in ("secret_setup", "secret_recovery") and init_firebase_admin():
        from firebase_admin import auth as fb_auth
        try:
            if not target_uid:
                u = fb_auth.get_user_by_email(email)
                target_uid = u.uid
            if target_uid:
                fb_auth.update_user(target_uid, email_verified=True)
        except Exception as exc:
            raise HTTPException(status_code=500, detail=f"Could not mark email verified: {exc}")

    return {"ok": True, "uid": target_uid, "email": email, "purpose": otp_purpose}


@app.post("/api/auth/reset-password")
async def api_auth_reset_password(req: ResetPasswordRequest):
    email = (req.email or "").strip().lower()
    code = re.sub(r"\D", "", (req.code or "").strip())
    new_password = req.new_password or ""
    if not email or len(code) != 6:
        raise HTTPException(status_code=400, detail="Please enter your email and the 6-digit reset code.")
    if len(new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters.")

    rec = _load_otp_record(email)
    if not rec or rec.get("purpose") != "reset":
        raise HTTPException(status_code=400, detail="Reset code expired or not found. Please request a new code.")
    if int(time.time()) > int(rec.get("expiresAt", 0)):
        _delete_otp_record(email)
        raise HTTPException(status_code=400, detail="Reset code has expired. Please request a new code.")
    attempts = int(rec.get("attempts", 0))
    if attempts >= 5:
        _delete_otp_record(email)
        raise HTTPException(status_code=429, detail="Too many wrong attempts. Please request a new code.")

    expected = rec.get("codeHash", "")
    actual = hashlib.sha256(f"{rec.get('salt', '')}:{code}".encode("utf-8")).hexdigest()
    if not hmac.compare_digest(expected, actual):
        rec["attempts"] = attempts + 1
        _save_otp_record(email, rec)
        raise HTTPException(status_code=400, detail="Incorrect 6-digit reset code.")

    if not init_firebase_admin():
        raise HTTPException(status_code=503, detail="Firebase Admin is not configured on backend.")
    from firebase_admin import auth as fb_auth
    try:
        u = fb_auth.get_user_by_email(email)
        fb_auth.update_user(u.uid, password=new_password, email_verified=True)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not update password: {exc}")

    _delete_otp_record(email)
    return {"ok": True, "message": "Password updated successfully! You can now log in."}


@app.post("/api/auth/register-quick-login")
async def api_auth_register_quick_login(req: RegisterQuickLoginRequest):
    if not init_firebase_admin():
        raise HTTPException(status_code=503, detail="Firebase Admin is not configured on backend.")
    from firebase_admin import auth as fb_auth, db as fb_db
    try:
        decoded = fb_auth.verify_id_token(req.id_token)
        uid = decoded["uid"]
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired session token.")

    device_id = re.sub(r"[^a-zA-Z0-9_-]", "", (req.device_id or "").strip())[:64]
    if not device_id:
        device_id = secrets.token_hex(12)

    quick_secret = secrets.token_urlsafe(32)
    secret_hash = hashlib.sha256(quick_secret.encode("utf-8")).hexdigest()
    mode = "pin" if req.mode == "pin" else "biometric"

    rec = {
        "uid": uid,
        "deviceId": device_id,
        "mode": mode,
        "secretHash": secret_hash,
        "pinHash": (req.pin_hash or "").strip() if mode == "pin" else "",
        "updatedAt": int(time.time()),
    }
    _MEM_QUICK_TOKENS[f"{uid}:{device_id}"] = rec
    try:
        fb_db.reference(f"quickAuthTokens/{uid}/{device_id}").set(rec)
    except Exception:
        pass

    return {"ok": True, "uid": uid, "device_id": device_id, "quick_secret": quick_secret, "mode": mode}


@app.post("/api/auth/quick-login-token")
async def api_auth_quick_login_token(req: QuickLoginTokenRequest):
    if not init_firebase_admin():
        raise HTTPException(status_code=503, detail="Firebase Admin is not configured on backend.")
    from firebase_admin import auth as fb_auth, db as fb_db

    uid = (req.uid or "").strip()
    device_id = re.sub(r"[^a-zA-Z0-9_-]", "", (req.device_id or "").strip())[:64]
    quick_secret = (req.quick_secret or "").strip()
    if not uid or not device_id or not quick_secret:
        raise HTTPException(status_code=400, detail="Missing quick login credentials.")

    rec = None
    try:
        val = fb_db.reference(f"quickAuthTokens/{uid}/{device_id}").get()
        if isinstance(val, dict):
            rec = val
    except Exception:
        pass
    if not rec:
        rec = _MEM_QUICK_TOKENS.get(f"{uid}:{device_id}")
    if not rec:
        raise HTTPException(status_code=401, detail="Quick login not registered for this device. Please log in with email & password once.")

    actual_hash = hashlib.sha256(quick_secret.encode("utf-8")).hexdigest()
    if not hmac.compare_digest(rec.get("secretHash", ""), actual_hash):
        raise HTTPException(status_code=401, detail="Quick login credential mismatch.")

    if rec.get("mode") == "pin":
        stored_pin_hash = rec.get("pinHash", "")
        if not req.pin_hash or not hmac.compare_digest(stored_pin_hash, req.pin_hash.strip()):
            raise HTTPException(status_code=401, detail="Incorrect PIN.")

    try:
        custom_token = fb_auth.create_custom_token(uid)
        token_str = custom_token.decode("utf-8") if isinstance(custom_token, bytes) else str(custom_token)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Could not mint login token: {exc}")

    return {"ok": True, "custom_token": token_str}


@app.post("/api/auth/delete-account")
async def api_auth_delete_account(authorization: Optional[str] = Header(default=None)):
    """
    Permanently deletes the authenticated user's Firebase Auth account AND wipes
    all their Realtime Database profile, username reservation, DMs, messages,
    statuses, contacts, and activity so the email & username can be re-registered cleanly.
    """
    if not init_firebase_admin():
        raise HTTPException(status_code=503, detail="Firebase Admin is not configured on backend.")
    from firebase_admin import auth as fb_auth, db as fb_db

    token = ""
    if authorization and authorization.lower().startswith("bearer "):
        token = authorization[7:].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing Firebase ID token.")

    try:
        decoded = fb_auth.verify_id_token(token)
        uid = decoded.get("uid")
    except Exception as exc:
        raise HTTPException(status_code=401, detail=f"Invalid auth token: {exc}")

    if not uid:
        raise HTTPException(status_code=400, detail="Could not resolve user ID.")

    # 1. Read username before wiping user node
    username = ""
    try:
        u_data = fb_db.reference(f"users/{uid}").get() or {}
        if isinstance(u_data, dict):
            username = str(u_data.get("username") or "").lstrip("@").strip().lower()
    except Exception:
        pass

    # 2. Wipe user-owned RTDB nodes
    wipe_paths = [
        f"users/{uid}",
        f"userRooms/{uid}",
        f"contacts/{uid}",
        f"blocks/{uid}",
        f"userReadState/{uid}",
        f"userFavoriteStickers/{uid}",
        f"presence/{uid}",
        f"loginActivity/{uid}",
        f"quickAuthTokens/{uid}",
        f"userCalls/{uid}",
    ]
    if username:
        wipe_paths.append(f"usernames/{username}")
    for path in wipe_paths:
        try:
            fb_db.reference(path).delete()
        except Exception:
            pass

    # 3. Wipe all statuses posted by this user
    try:
        all_statuses = fb_db.reference("statuses").get() or {}
        if isinstance(all_statuses, dict):
            for sid, sobj in all_statuses.items():
                if isinstance(sobj, dict) and sobj.get("uid") == uid:
                    try:
                        fb_db.reference(f"statuses/{sid}").delete()
                    except Exception:
                        pass
    except Exception:
        pass

    # 4. Wipe all DM rooms & their messages where uid is a participant; strip uid from groups
    try:
        all_rooms = fb_db.reference("rooms").get() or {}
        if isinstance(all_rooms, dict):
            for rid, robj in all_rooms.items():
                if not isinstance(robj, dict):
                    continue
                is_dm = robj.get("type") in ("dm", "self") or str(rid).startswith("dm_") or str(rid).startswith("self_") or str(rid).endswith("_self")
                members = robj.get("members")
                is_member = False
                if isinstance(members, list):
                    is_member = uid in members
                elif isinstance(members, dict):
                    is_member = uid in members
                if str(rid).startswith("dm_"):
                    parts = str(rid)[3:].split("_")
                    if uid in parts:
                        is_member = True
                if is_member or robj.get("createdBy") == uid:
                    if is_dm:
                        try:
                            fb_db.reference(f"rooms/{rid}").delete()
                            fb_db.reference(f"messages/{rid}").delete()
                        except Exception:
                            pass
                    else:
                        try:
                            if isinstance(members, list):
                                new_m = [m for m in members if m != uid]
                                fb_db.reference(f"rooms/{rid}/members").set(new_m)
                            elif isinstance(members, dict):
                                fb_db.reference(f"rooms/{rid}/members/{uid}").delete()
                        except Exception:
                            pass
    except Exception:
        pass

    # 5. Unconditionally delete the user from Firebase Authentication
    try:
        fb_auth.delete_user(uid)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to delete Firebase Auth user: {exc}")

    return {"ok": True, "deleted_uid": uid, "released_username": username}


@app.get("/api/notifications/poll")
async def api_notifications_poll(uid: str, since: int = 0):
    """
    Lightweight background notification poller for Wavely App.
    Returns unread chat/channel messages newer than `since` (epoch ms) for `uid`.
    """
    clean_uid = re.sub(r"[^a-zA-Z0-9_-]", "", (uid or "").strip())[:128]
    now_ms = int(time.time() * 1000)
    if not clean_uid:
        return {"ok": True, "server_ts": now_ms, "items": []}
    if not init_firebase_admin():
        return {"ok": False, "server_ts": now_ms, "items": []}

    from firebase_admin import db as fb_db
    items = []
    try:
        user_data = fb_db.reference(f"users/{clean_uid}").get() or {}
        muted_rooms = user_data.get("mutedRooms") or {}
        user_rooms = fb_db.reference(f"userRooms/{clean_uid}").get() or {}
        room_ids = set(user_rooms.keys()) if isinstance(user_rooms, dict) else set()
        pass  # Wavely: no legacy default channels

        rooms_snap = fb_db.reference("rooms").get() or {}
        for rid in room_ids:
            if muted_rooms.get(rid):
                continue
            r = rooms_snap.get(rid)
            if not isinstance(r, dict):
                continue
            last_ts = int(r.get("lastMessageAt") or r.get("updatedAt") or 0)
            if last_ts <= since:
                continue
            last_sender = str(r.get("lastSenderId") or r.get("lastMessageSenderId") or "")
            if last_sender and last_sender == clean_uid:
                continue
            room_name = str(r.get("name") or "Wavely")
            sender_name = str(r.get("lastSenderName") or room_name)
            last_text = str(r.get("lastMessage") or r.get("lastMessageText") or "New message")[:160]
            title = sender_name if (r.get("type") == "dm" or str(rid).startswith("dm_")) else f"{sender_name} • {room_name}"
            items.append({
                "id": f"{rid}_{last_ts}",
                "roomId": rid,
                "title": title,
                "body": last_text,
                "ts": last_ts,
            })
        items.sort(key=lambda x: x["ts"])
    except Exception as exc:
        print(f"[NotifPoll] Error for {clean_uid}: {exc}")

    return {"ok": True, "server_ts": now_ms, "items": items[-5:]}



@app.get("/media/{file_path:path}")
async def serve_oracle_media(file_path: str):
    """Serves locally stored Oracle Cloud 200 GB SSD media with HTTP Range streaming for instant video seeking."""
    safe_rel = Path(file_path).as_posix().lstrip("/")
    if ".." in safe_rel.split("/"):
        raise HTTPException(status_code=400, detail="Invalid media path")
    target = (MEDIA_ROOT / safe_rel).resolve()
    if not str(target).startswith(str(MEDIA_ROOT.resolve())) or not target.is_file():
        raise HTTPException(status_code=404, detail="Media file expired or not found")
    return FileResponse(
        path=str(target),
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


@app.get("/api/media/proxy-download")
async def proxy_download_media(url: str, filename: str = "Wavely_Media"):
    """CORS-safe media download proxy so iOS/Android/Desktop can save directly to Gallery."""
    import urllib.parse as _urlparse
    import urllib.request as _urlreq
    parsed = _urlparse.urlparse((url or "").strip())
    host = (parsed.hostname or "").lower()
    allowed_suffixes = (".r2.dev", ".r2.cloudflarestorage.com", ".firebasestorage.googleapis.com", ".onrender.com")
    if parsed.scheme not in ("http", "https") or not any(host.endswith(s) for s in allowed_suffixes):
        raise HTTPException(status_code=400, detail="Unsupported media host")

    def _fetch():
        req = _urlreq.Request(url, headers={"User-Agent": "Wavely-Media-Proxy/1.0"})
        with _urlreq.urlopen(req, timeout=30) as resp:
            ctype = resp.headers.get("Content-Type") or "application/octet-stream"
            data = resp.read()
            return data, ctype

    try:
        data, ctype = await asyncio.to_thread(_fetch)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Could not fetch media: {exc}")

    safe_name = re.sub(r"[^a-zA-Z0-9._-]", "_", filename or "Wavely_Media")[:120]
    return Response(
        content=data,
        media_type=ctype,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}"',
            "Access-Control-Allow-Origin": "*",
            "Cache-Control": "public, max-age=86400",
        },
    )
