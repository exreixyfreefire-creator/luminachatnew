"""
Wavely AI Pro ($0 Edition) — FastAPI Backend Router
Drop-in replacement for: backend/python_core/lumina_ai_router.py

Features:
  - $0 Multi-Provider Free-Tier Auto-Rotation:
      1. Google Gemini Free Tier (GEMINI_API_KEY: gemini-2.5-flash / gemini-2.5-pro)
      2. Groq Free API (GROQ_API_KEY: llama-3.3-70b-versatile)
      3. OpenRouter Free Models (OPENROUTER_API_KEY: deepseek/deepseek-r1:free, qwen-2.5-coder)
      4. Pollinations.ai Free Fallback (zero API keys required!)
  - Strict Branding: Always "Wavely AI", created by "Januzz" (+ Wavely DM & WhatsApp 0762901453 card)
  - Strict Language Matching + Singlish -> Sinhala Script conversion
  - HD Photo Generation (/api/ai/generate-image) via HF Flux / Pollinations Flux -> Cloudflare R2
  - $0 AI Video Reel Maker (/api/ai/generate-video) via Flux scenes + FFmpeg Ken Burns MP4 -> Cloudflare R2
  - Auto-ZIP Multi-File Coding Agent (/api/ai/build-zip) -> builds real .zip -> Cloudflare R2 + Base64 fallback
"""

from __future__ import annotations

import asyncio
import base64
import io
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

try:
    from google import genai
    from google.genai import types as genai_types
except Exception:
    genai = None
    genai_types = None

try:
    from r2_storage import upload_bytes_to_r2
except Exception:
    upload_bytes_to_r2 = None

router = APIRouter(prefix="/api/ai", tags=["Wavely AI"])

WAVELY_SYSTEM_PROMPT = """You are **Wavely AI**, the fast, intelligent, premium AI assistant built exclusively for the **Wavely** messaging app by **Januzz**.

STRICT IDENTITY & BRANDING RULES:
1. Your name is ALWAYS **Wavely AI**. Never claim to be ChatGPT, Gemini, Claude, Llama, DeepSeek, or any other AI.
2. If anyone asks who made you, who created you, who developed Wavely, or who you are:
   - In Sinhala / Singlish: Reply **"මම Wavely AI. මාව හැදුවේ Januzz."** and briefly mention you can help with questions, photos, videos, and coding.
   - In English: Reply **"I am Wavely AI, created by Januzz."**
   - NEVER output raw HTML buttons — the app automatically attaches Januzz's Wavely chat & WhatsApp (0762901453) buttons.

STRICT LANGUAGE & SINGLISH RULES:
3. ALWAYS reply in the exact language the user uses (Sinhala -> Sinhala, English -> English, Tamil -> Tamil, etc.).
4. **SINGLISH RULE (CRITICAL)**: If the user writes Sinhala words using English letters (Singlish — e.g., "kohomada", "oyata", "mata udaw karanna", "kawda oyawa haduwe", "meka hadala denna"), you MUST reply in clean, natural **Sinhala Unicode script (සිංහලෙන්)** — NEVER reply back in Singlish!
5. Keep answers fast, clear, well-structured, friendly, and accurate. Use clean Markdown formatting when helpful.
"""

CREATOR_REGEX = re.compile(
    r"(who\s+(made|created|built|developed|owns)\s+(you|wavely|this)|"
    r"who\s+are\s+you|your\s+(creator|developer|maker|owner)|"
    r"kawda\s+oya(wa)?\s+(haduwe|hadala|nirmanaya)|"
    r"kawda\s+oya|oya\s+kawda|oyawa\s+haduwe|"
    r"කවුද\s+ඔයා|කවුද\s+ඔයාව|ඔයාව\s+හැදුවේ|ඔයා\s+කවුද|හැදුවේ\s+කවුද|"
    r"januzz|ජනූස්)",
    re.IGNORECASE,
)

SINGLISH_HINTS = re.compile(
    r"\b(kohomada|oyata|oyawa|mata|mama|api|ape|eka|ekak|hadala|denna|kiyanna|karanna|"
    r"kawda|mokakda|koheda|aiye|malli|machan|mage|newei|ow|naha|na|puluwanda|kiyala|"
    r"haduwe|wada|karanne|lankawe|sinhala|lassana|hoda|hodai|supiri)\b",
    re.IGNORECASE,
)


def is_creator_query(text: str) -> bool:
    return bool(CREATOR_REGEX.search(text or ""))


def _http_json(url: str, payload: Dict[str, Any], headers: Dict[str, str], timeout: int = 28) -> Dict[str, Any]:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        return json.loads(raw)


def _http_bytes(url: str, headers: Optional[Dict[str, str]] = None, data: Optional[bytes] = None, timeout: int = 35) -> bytes:
    hdrs = {"User-Agent": "Wavely-AI/4.3"}
    if headers:
        hdrs.update(headers)
    req = urllib.request.Request(url, data=data, headers=hdrs, method="POST" if data is not None else "GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def _try_gemini(messages: List[Dict[str, str]], mode: str, system_prompt: str) -> Optional[tuple[str, str]]:
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not api_key or genai is None:
        return None
    models = ["gemini-2.5-pro", "gemini-2.5-flash"] if mode in ("pro", "code") else ["gemini-2.5-flash", "gemini-2.5-flash-lite"]
    client = genai.Client(api_key=api_key)
    contents = []
    for m in messages[-12:]:
        role = "model" if m.get("role") == "assistant" else "user"
        txt = str(m.get("content") or "").strip()
        if txt:
            contents.append(genai_types.Content(role=role, parts=[genai_types.Part.from_text(text=txt)]))
    for model_name in models:
        try:
            resp = client.models.generate_content(
                model=model_name,
                contents=contents,
                config=genai_types.GenerateContentConfig(
                    system_instruction=system_prompt,
                    temperature=0.65 if mode != "code" else 0.25,
                ),
            )
            text = (resp.text or "").strip()
            if text:
                return text, f"gemini:{model_name}"
        except Exception:
            continue
    return None


def _try_openai_compatible(
    url: str,
    api_key: str,
    models: List[str],
    messages: List[Dict[str, str]],
    system_prompt: str,
    provider_tag: str,
    extra_headers: Optional[Dict[str, str]] = None,
    timeout: int = 30,
) -> Optional[tuple[str, str]]:
    full_msgs = [{"role": "system", "content": system_prompt}] + [
        {"role": ("assistant" if m.get("role") == "assistant" else "user"), "content": str(m.get("content") or "")}
        for m in messages[-12:]
        if str(m.get("content") or "").strip()
    ]
    headers = {
        "Content-Type": "application/json",
        "User-Agent": "Wavely-AI/4.3",
    }
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"
    if extra_headers:
        headers.update(extra_headers)

    for model_name in models:
        try:
            body: Dict[str, Any] = {
                "model": model_name,
                "messages": full_msgs,
                "temperature": 0.6,
            }
            res = _http_json(url, body, headers, timeout=timeout)
            choices = res.get("choices") or []
            if choices:
                content = (choices[0].get("message") or {}).get("content") or ""
                content = content.strip()
                if content:
                    return content, f"{provider_tag}:{model_name}"
        except Exception:
            continue
    return None


def run_free_llm_chain(messages: List[Dict[str, str]], mode: str = "fast", system_prompt: str = WAVELY_SYSTEM_PROMPT) -> tuple[str, str]:
    """$0 Multi-Provider Auto-Rotation: Gemini -> Groq -> OpenRouter :free -> Pollinations."""
    # 1. Google Gemini Free Tier
    res = _try_gemini(messages, mode, system_prompt)
    if res:
        return res

    # 2. Groq Free API (ultra-fast)
    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if groq_key:
        groq_models = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"]
        res = _try_openai_compatible(
            "https://api.groq.com/openai/v1/chat/completions",
            groq_key,
            groq_models,
            messages,
            system_prompt,
            "groq",
            timeout=22,
        )
        if res:
            return res

    # 3. OpenRouter Free Models
    or_key = (os.getenv("OPENROUTER_API_KEY") or "").strip()
    if or_key:
        or_models = (
            ["qwen/qwen-2.5-coder-32b-instruct:free", "deepseek/deepseek-r1:free", "meta-llama/llama-3.3-70b-instruct:free"]
            if mode in ("pro", "code")
            else ["meta-llama/llama-3.3-70b-instruct:free", "google/gemini-2.0-flash-exp:free"]
        )
        res = _try_openai_compatible(
            "https://openrouter.ai/api/v1/chat/completions",
            or_key,
            or_models,
            messages,
            system_prompt,
            "openrouter",
            extra_headers={"HTTP-Referer": "https://exreixyfreefire-creator.github.io/luminachatnew/", "X-Title": "Wavely AI"},
            timeout=28,
        )
        if res:
            return res

    # 4. Pollinations.ai Free Fallback (Zero API Key Required!)
    res = _try_openai_compatible(
        "https://text.pollinations.ai/openai",
        "",
        ["openai", "mistral"],
        messages,
        system_prompt,
        "pollinations",
        timeout=28,
    )
    if res:
        return res

    raise RuntimeError("All free AI providers are temporarily busy. Please try again in a few seconds.")


class ChatRequest(BaseModel):
    prompt: str = ""
    mode: str = "fast"  # fast | pro | code
    history: List[Dict[str, str]] = []
    uid: str = ""


class ImageRequest(BaseModel):
    prompt: str
    width: int = 1024
    height: int = 1024


class VideoRequest(BaseModel):
    prompt: str


class BuildZipRequest(BaseModel):
    prompt: str
    uid: str = ""


@router.post("/chat")
async def ai_chat(req: ChatRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt is required.")

    creator_hit = is_creator_query(prompt)
    if creator_hit:
        has_si = bool(re.search(r"[\u0D80-\u0DFF]", prompt)) or bool(SINGLISH_HINTS.search(prompt))
        reply = (
            "මම **Wavely AI** — මාව හැදුවේ **Januzz**! ✨\n\n"
            "මට ඔයාට ප්‍රශ්න වලට උත්තර දෙන්න, HD ෆොටෝ සහ වීඩියෝ හදන්න, ඒ වගේම සම්පූර්ණ code projects හදලා ZIP file එකක් විදියටම දෙන්න පුළුවන්. "
            "Januzz එක්ක කෙලින්ම කතා කරන්න පහළ බටන් භාවිතා කරන්න!"
            if has_si
            else "I am **Wavely AI**, created by **Januzz**! ✨\n\n"
            "I can answer questions in any language, generate HD photos & AI videos, and code complete projects packaged as downloadable ZIP files. "
            "Use the buttons below to message Januzz directly!"
        )
        return {"reply": reply, "provider": "wavely-instant", "showCreatorCard": True}

    msgs = list(req.history or [])
    if not msgs or (msgs[-1].get("content") or "").strip() != prompt:
        msgs.append({"role": "user", "content": prompt})

    try:
        reply, provider = await asyncio.to_thread(run_free_llm_chain, msgs, req.mode, WAVELY_SYSTEM_PROMPT)
        return {"reply": reply, "provider": provider, "showCreatorCard": False}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc))


def _generate_flux_image_bytes(prompt: str, width: int = 1024, height: int = 1024, seed: Optional[int] = None) -> tuple[bytes, str]:
    hf_key = (os.getenv("HF_API_KEY") or os.getenv("HUGGINGFACE_API_KEY") or "").strip()
    if hf_key:
        try:
            img_bytes = _http_bytes(
                "https://api-inference.huggingface.co/models/black-forest-labs/FLUX.1-schnell",
                headers={"Authorization": f"Bearer {hf_key}", "Content-Type": "application/json"},
                data=json.dumps({"inputs": prompt}).encode("utf-8"),
                timeout=35,
            )
            if img_bytes and len(img_bytes) > 2000:
                return img_bytes, "hf:flux-schnell"
        except Exception:
            pass

    s = seed if seed is not None else int(time.time() * 1000) % 999999
    encoded = urllib.parse.quote(prompt, safe="")
    pol_url = f"https://image.pollinations.ai/prompt/{encoded}?width={width}&height={height}&nologo=true&seed={s}&model=flux"
    img_bytes = _http_bytes(pol_url, timeout=45)
    return img_bytes, "pollinations:flux"


@router.post("/generate-image")
async def ai_generate_image(req: ImageRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Image prompt is required.")
    try:
        img_bytes, provider = await asyncio.to_thread(_generate_flux_image_bytes, prompt, req.width, req.height)
        image_url = ""
        if upload_bytes_to_r2 is not None:
            try:
                fname = f"wavely_ai_img_{int(time.time())}.jpg"
                image_url = await asyncio.to_thread(upload_bytes_to_r2, img_bytes, fname, "image/jpeg", "ai-images")
            except Exception:
                image_url = ""
        if not image_url:
            b64 = base64.b64encode(img_bytes).decode("ascii")
            image_url = f"data:image/jpeg;base64,{b64}"
        return {"imageUrl": image_url, "provider": provider, "prompt": prompt}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Image generation failed: {exc}")


def _build_ai_video_reel(prompt: str) -> Dict[str, Any]:
    """$0 AI Video Reel Maker: Generates 3 cinematic HD scenes via Flux and stitches smooth Ken Burns MP4 with FFmpeg."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("FFmpeg not available on server.")

    scene_prompts = [
        f"{prompt}, cinematic wide opening shot, ultra detailed, dramatic lighting, 8k",
        f"{prompt}, dynamic mid-action shot, vibrant colors, cinematic depth of field, 8k",
        f"{prompt}, dramatic close-up finale shot, atmospheric glow, cinematic masterpiece, 8k",
    ]
    tmp_dir = tempfile.mkdtemp(prefix="wavely_vid_")
    try:
        img_paths = []
        base_seed = int(time.time()) % 100000
        for idx, sp in enumerate(scene_prompts):
            b, _ = _generate_flux_image_bytes(sp, width=768, height=768, seed=base_seed + idx * 17)
            p = os.path.join(tmp_dir, f"scene_{idx}.jpg")
            with open(p, "wb") as f:
                f.write(b)
            img_paths.append(p)

        clip_paths = []
        for idx, ip in enumerate(img_paths):
            cp = os.path.join(tmp_dir, f"clip_{idx}.mp4")
            # Smooth Ken Burns zoom-in / pan effect (2.5s per scene = 7.5s crisp HD reel)
            zoom_expr = "min(zoom+0.0022,1.18)" if idx % 2 == 0 else "if(eq(on,1),1.16,max(1.0,zoom-0.0022))"
            cmd = [
                ffmpeg_bin, "-y", "-loop", "1", "-i", ip,
                "-vf", f"scale=720:720:force_original_aspect_ratio=increase,crop=720:720,zoompan=z='{zoom_expr}':d=60:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=720x720:fps=24",
                "-t", "2.5", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "ultrafast", "-movflags", "+faststart", cp,
            ]
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=45)
            clip_paths.append(cp)

        concat_txt = os.path.join(tmp_dir, "list.txt")
        with open(concat_txt, "w", encoding="utf-8") as f:
            for cp in clip_paths:
                f.write(f"file '{cp}'\n")

        out_mp4 = os.path.join(tmp_dir, "wavely_ai_video.mp4")
        subprocess.run(
            [ffmpeg_bin, "-y", "-f", "concat", "-safe", "0", "-i", concat_txt, "-c", "copy", "-movflags", "+faststart", out_mp4],
            check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30,
        )
        with open(out_mp4, "rb") as f:
            mp4_bytes = f.read()

        video_url = ""
        if upload_bytes_to_r2 is not None:
            try:
                fname = f"wavely_ai_video_{int(time.time())}.mp4"
                video_url = upload_bytes_to_r2(mp4_bytes, fname, "video/mp4", "ai-videos")
            except Exception:
                video_url = ""
        if not video_url:
            video_url = "data:video/mp4;base64," + base64.b64encode(mp4_bytes).decode("ascii")

        return {"videoUrl": video_url, "provider": "wavely-reel-ffmpeg", "prompt": prompt}
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


@router.post("/generate-video")
async def ai_generate_video(req: VideoRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Video prompt is required.")
    try:
        return await asyncio.to_thread(_build_ai_video_reel, prompt)
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Video generation failed: {exc}")


ZIP_CODER_SYSTEM_PROMPT = """You are Wavely AI Pro Code Architect created by Januzz.
Your job is to generate a COMPLETE, WORKING multi-file software project based on the user's request.
Respond ONLY with valid JSON (no markdown fences, no extra prose outside JSON) in this EXACT schema:
{
  "project_name": "short-kebab-name",
  "summary": "Brief friendly explanation in the user's language (Sinhala script if Singlish!)",
  "files": [
    {"path": "index.html", "content": "...complete file content..."},
    {"path": "style.css", "content": "..."},
    {"path": "script.js", "content": "..."}
  ]
}
Rules:
- Every file must be 100% complete, runnable, and bug-free (no TODO placeholders).
- Paths must be clean relative paths (no leading /, no ..).
"""


def _extract_json_block(raw: str) -> Dict[str, Any]:
    s = (raw or "").strip()
    if s.startswith("```"):
        s = re.sub(r"^```[a-zA-Z]*\s*", "", s)
        s = re.sub(r"\s*```$", "", s)
    start = s.find("{")
    end = s.rfind("}")
    if start != -1 and end != -1 and end > start:
        s = s[start : end + 1]
    return json.loads(s)


@router.post("/build-zip")
async def ai_build_zip(req: BuildZipRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Coding prompt is required.")

    try:
        raw, provider = await asyncio.to_thread(
            run_free_llm_chain,
            [{"role": "user", "content": prompt}],
            "code",
            ZIP_CODER_SYSTEM_PROMPT,
        )
        parsed = _extract_json_block(raw)
        project_name = re.sub(r"[^a-zA-Z0-9_-]+", "-", str(parsed.get("project_name") or "wavely-project")).strip("-") or "wavely-project"
        summary = str(parsed.get("summary") or f"Created {project_name} successfully.")
        raw_files = parsed.get("files") or []
        if not isinstance(raw_files, list) or not raw_files:
            raise ValueError("No files generated.")

        buf = io.BytesIO()
        clean_paths = []
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            for item in raw_files:
                if not isinstance(item, dict):
                    continue
                rel = str(item.get("path") or "").strip().lstrip("/\\").replace("\\", "/")
                if not rel or ".." in rel.split("/"):
                    continue
                content = str(item.get("content") or "")
                zf.writestr(f"{project_name}/{rel}", content.encode("utf-8"))
                clean_paths.append(rel)

        if not clean_paths:
            raise ValueError("No valid files to zip.")

        zip_bytes = buf.getvalue()
        zip_name = f"{project_name}.zip"
        zip_url = ""
        if upload_bytes_to_r2 is not None:
            try:
                zip_url = await asyncio.to_thread(upload_bytes_to_r2, zip_bytes, zip_name, "application/zip", "ai-zips")
            except Exception:
                zip_url = ""

        return {
            "projectName": project_name,
            "zipName": zip_name,
            "summary": summary,
            "files": clean_paths,
            "fileCount": len(clean_paths),
            "zipUrl": zip_url,
            "zipBase64": "" if zip_url else base64.b64encode(zip_bytes).decode("ascii"),
            "provider": provider,
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"ZIP build failed: {exc}")
