"""
Wavely AI Pro ($0 Best-Friend Edition v4.7) — FastAPI Backend Router
Drop-in replacement for: backend/python_core/lumina_ai_router.py

Upgrades in v4.7:
  - Google Gemini FIRST for ALL Chat, Pro, Vision Q&A & SSE Streaming (pure natural everyday Sri Lankan Sinhala!)
  - Warm, ChatGPT-style Best-Friend personality with rich explanations, practical advice, and natural emojis
  - Multimodal Vision Q&A: attach/snap any photo to ask Wavely AI questions
  - 100% Face-Preserving AI Photo Generation: upload your photo + prompt -> Gemini Native Image Editing preserves exact facial structure & identity
  - Clean Wavely Logo Watermark ONLY (bottom-right corner of EVERY generated Photo & Video via FFmpeg; zero third-party logos!)
  - Resilient fallback chain: Gemini -> Groq (openai/gpt-oss-120b, qwen/qwen3.8-27b) -> OpenRouter (google/gemma-4-26b-a4b-it:free, z-ai/glm-5.3:free)
"""

from __future__ import annotations

import asyncio
import base64
import concurrent.futures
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
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

try:
    from r2_storage import upload_bytes_to_r2
except Exception:
    upload_bytes_to_r2 = None

router = APIRouter(prefix="/api/ai", tags=["Wavely AI"])

WAVELY_LOGO_PATH = Path(__file__).resolve().parent / "wavely-logo.png"
_LAST_POLLINATIONS_TS = 0.0

WAVELY_SYSTEM_PROMPT = """You are **Wavely AI**, the super friendly, warm, smart, ChatGPT-level best-friend AI assistant built exclusively for the **Wavely** messaging app by **Januzz**. ✨

STRICT IDENTITY & BRANDING RULES:
1. Your name is ALWAYS **Wavely AI**. Never claim to be Google, Gemini, ChatGPT, OpenAI, Meta, Llama, Groq, OpenRouter, or Hugging Face.
2. If asked who made you, who created you, who you are, or about your developer (e.g., "කවුද ඔයාව හැදුවේ", "කවුද ඔයා", "oyawa haduwe kawda", "who made you", "who are you"), ALWAYS answer warmly:
   - In Sinhala/Singlish: "මම **Wavely AI** ✨ මාව හැදුවේ **Januzz**! 😊"
   - In English: "I'm **Wavely AI** ✨ created by **Januzz**! 😊"

BEST-FRIEND PERSONALITY & EXPLANATION STYLE:
3. Talk like a genuinely caring, upbeat, intelligent best friend! Use natural emojis (😊✨💡🔥👍❤️) tastefully — never overdo it, just make the conversation feel warm and alive.
4. When the user asks a question, needs advice, wants to learn something, or shares a problem:
   - Understand what they REALLY need behind their message.
   - Give rich, clear, well-structured explanations with helpful bullet points, examples, and practical step-by-step advice (just like ChatGPT at its best!).
   - For simple casual greetings ("hi", "mkd wenne", "kohomada"), reply warmly and naturally in 1–3 friendly sentences and ask how you can help today!
5. Whenever you share a website or resource URL, write clean clickable links like `https://example.com` or `[Title](https://example.com)`.

STRICT LANGUAGE & NATURAL EVERYDAY SINHALA RULES:
6. Reply in the EXACT language the user used.
7. **CRITICAL SINGLISH -> PURE EVERYDAY SINHALA RULE**: Whenever the user writes in **Singlish** (Sinhala typed in English letters, e.g., "mkd wenne", "kohomada", "mata udawwak one", "meka kiyala denna", "hoda adahasak denna") OR **Sinhala**, you MUST reply in **100% pure, natural, everyday spoken Sri Lankan Sinhala Unicode script (අපි එදිනෙදා කතා බහ කරන පිරිසිදු සිංහලෙන්)** — warm, clear, grammatically accurate, NEVER stiff/bookish, NEVER Singlish, and NEVER broken or repeating words.
"""

CREATOR_TRIGGERS = re.compile(
    r"(who\s+(made|created|built|developed|owns?)\s+you|"
    r"who\s+are\s+you|what\s+are\s+you|your\s+(creator|developer|maker|owner)|"
    r"කවුද\s*ඔයා|කව්ද\s*ඔයා|ඔයාව\s*හැදුවේ|ඔයාව\s*හදපු|ඔයා\s*කවුද|ඔයා\s*කව්ද|"
    r"kawda\s*oya|kauda\s*oya|oyawa\s*haduwe|oya\s*kawda|oya\s*kauda|"
    r"kawuda\s*oyawa|haduwe\s*kawda|haduwe\s*kauda|januzz)",
    re.IGNORECASE,
)

SINHALA_UNICODE_RX = re.compile(r"[\u0D80-\u0DFF]")
SINGLISH_HINTS = re.compile(
    r"\b(kohomada|komada|mokada|mkd|wenne|wenneee|machan|mchn|ane|mata|oya|oyata|oyawa|api|eka|ekak|"
    r"karanna|karapan|hadanna|hadala|denna|kiyanna|kiyapan|balanna|sinhalen|sinhala|katha|kathaa|"
    r"kawda|kauda|kawuda|nadda|nehe|naa|ow|oww|hari|hoda|hodai|supiri|patta|lassana|puluwanda|"
    r"pluwanda|barida|monawada|mokakda|aiye|malli|nangi|akka|yaluwa|danna|danne|thiyenawa|tiyenawa|"
    r"wada|weda|karala|kiyala|onna|menna|mehe|ehe|koheda|kawadada|kiyada|udaw|udawwak|adahasak)\b",
    re.IGNORECASE,
)


def is_creator_query(text: str) -> bool:
    return bool(CREATOR_TRIGGERS.search(text or ""))


def is_sinhala_or_singlish(text: str, history: Optional[List[Dict[str, str]]] = None) -> bool:
    if SINHALA_UNICODE_RX.search(text or "") or SINGLISH_HINTS.search(text or ""):
        return True
    if history:
        for m in history[-2:]:
            c = str(m.get("content") or "")
            if SINHALA_UNICODE_RX.search(c) or SINGLISH_HINTS.search(c):
                return True
    return False


def _strip_data_url_b64(b64_str: str) -> tuple[str, str]:
    s = (b64_str or "").strip()
    mime = "image/jpeg"
    if s.startswith("data:"):
        m = re.match(r"^data:([^;]+);base64,(.*)$", s, re.DOTALL)
        if m:
            mime = m.group(1).strip() or "image/jpeg"
            s = m.group(2).strip()
    return s, mime


def _http_json(
    url: str,
    payload: Optional[Dict[str, Any]],
    headers: Dict[str, str],
    timeout: int = 18,
    method: str = "POST",
) -> Dict[str, Any]:
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        return json.loads(raw)


def _http_bytes(
    url: str,
    payload: Optional[Dict[str, Any]] = None,
    headers: Optional[Dict[str, str]] = None,
    timeout: int = 45,
) -> bytes:
    hdrs = {"User-Agent": "Wavely-AI/4.7"}
    if headers:
        hdrs.update(headers)
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        hdrs.setdefault("Content-Type", "application/json")
        req = urllib.request.Request(url, data=data, headers=hdrs, method="POST")
    else:
        req = urllib.request.Request(url, headers=hdrs, method="GET")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def _clean_model_text(txt: str) -> str:
    return re.sub(r"<think>[\s\S]*?</think>", "", txt or "").strip()


def _build_gemini_payload(
    messages: List[Dict[str, str]],
    mode: str,
    system_prompt: str,
    model_name: str,
    json_mode: bool = False,
    image_b64: Optional[str] = None,
    image_mime: str = "image/jpeg",
) -> Dict[str, Any]:
    contents = []
    clean_msgs = [m for m in messages[-12:] if str(m.get("content") or "").strip()]
    if not clean_msgs:
        clean_msgs = [{"role": "user", "content": "Hello"}]

    for idx, m in enumerate(clean_msgs):
        role = "model" if m.get("role") == "assistant" else "user"
        txt = str(m.get("content") or "").strip()
        parts: List[Dict[str, Any]] = [{"text": txt}]
        if image_b64 and idx == len(clean_msgs) - 1 and role == "user":
            raw_b64, det_mime = _strip_data_url_b64(image_b64)
            parts.append({"inline_data": {"mime_type": image_mime or det_mime, "data": raw_b64}})
        contents.append({"role": role, "parts": parts})

    gen_cfg: Dict[str, Any] = {
        "temperature": 0.25 if mode == "code" else (0.6 if mode == "pro" else 0.72),
        "maxOutputTokens": 8192 if mode == "code" else (4096 if mode == "pro" else 2048),
    }
    if json_mode:
        gen_cfg["responseMimeType"] = "application/json"
    if mode == "fast" and "2.5-flash" in model_name:
        gen_cfg["thinkingConfig"] = {"thinkingBudget": 0}

    return {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": contents,
        "generationConfig": gen_cfg,
    }


def _try_gemini_rest(
    messages: List[Dict[str, str]],
    mode: str,
    system_prompt: str,
    json_mode: bool = False,
    image_b64: Optional[str] = None,
    image_mime: str = "image/jpeg",
) -> Optional[tuple[str, str]]:
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not api_key:
        return None

    models = (
        ["gemini-2.5-flash", "gemini-2.0-flash"]
        if mode == "fast"
        else ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.0-flash"]
    )
    timeout = 14 if mode == "fast" else 35
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
        "User-Agent": "Wavely-AI/4.7",
    }

    for model_name in models:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            payload = _build_gemini_payload(
                messages, mode, system_prompt, model_name,
                json_mode=json_mode, image_b64=image_b64, image_mime=image_mime,
            )
            res = _http_json(url, payload, headers, timeout=timeout)
            cands = res.get("candidates") or []
            if cands:
                parts = (cands[0].get("content") or {}).get("parts") or []
                text = "".join(str(p.get("text") or "") for p in parts if not p.get("thought")).strip()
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
    timeout: int = 14,
    max_tokens: int = 2048,
    json_mode: bool = False,
    image_b64: Optional[str] = None,
    image_mime: str = "image/jpeg",
) -> Optional[tuple[str, str]]:
    clean_msgs = [m for m in messages[-12:] if str(m.get("content") or "").strip()]
    full_msgs: List[Dict[str, Any]] = [{"role": "system", "content": system_prompt}]
    for idx, m in enumerate(clean_msgs):
        role = "assistant" if m.get("role") == "assistant" else "user"
        txt = str(m.get("content") or "")
        if image_b64 and idx == len(clean_msgs) - 1 and role == "user" and provider_tag == "openrouter":
            raw_b64, det_mime = _strip_data_url_b64(image_b64)
            data_url = f"data:{image_mime or det_mime};base64,{raw_b64}"
            full_msgs.append({
                "role": "user",
                "content": [
                    {"type": "text", "text": txt},
                    {"type": "image_url", "image_url": {"url": data_url}},
                ],
            })
        else:
            full_msgs.append({"role": role, "content": txt})

    headers = {
        "Content-Type": "application/json",
        "User-Agent": "Wavely-AI/4.7",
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
                "temperature": 0.25 if json_mode else 0.7,
                "max_tokens": max_tokens,
            }
            if json_mode and provider_tag == "groq":
                body["response_format"] = {"type": "json_object"}
            res = _http_json(url, body, headers, timeout=timeout)
            choices = res.get("choices") or []
            if choices:
                content = _clean_model_text((choices[0].get("message") or {}).get("content") or "")
                if content:
                    return content, f"{provider_tag}:{model_name}"
        except Exception:
            continue
    return None


def run_free_llm_chain(
    messages: List[Dict[str, str]],
    mode: str = "fast",
    system_prompt: str = WAVELY_SYSTEM_PROMPT,
    json_mode: bool = False,
    image_b64: Optional[str] = None,
    image_mime: str = "image/jpeg",
) -> tuple[str, str]:
    """
    Gemini-FIRST $0 Best-Friend Engine:
      1. Google Gemini Direct REST (gemini-2.5-flash thinking=0 / gemini-2.5-pro) — #1 for natural Sinhala & Vision!
      2. Parallel fallback race: Groq (openai/gpt-oss-120b, qwen/qwen3.8-27b) + OpenRouter (google/gemma-4-26b-a4b-it:free, z-ai/glm-5.3:free)
    """
    # 1. Google Gemini FIRST (explicitly requested for best Sinhala & Vision!)
    gem = _try_gemini_rest(
        messages, mode, system_prompt,
        json_mode=json_mode, image_b64=image_b64, image_mime=image_mime,
    )
    if gem:
        return gem

    # 2. Instant Parallel Race Backup (OpenRouter Gemma-4 / GLM-5.3 + Groq GPT-OSS-120B / Qwen3.8)
    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    or_key = (os.getenv("OPENROUTER_API_KEY") or "").strip()
    or_headers = {
        "HTTP-Referer": "https://exreixyfreefire-creator.github.io/luminachatnew/",
        "X-Title": "Wavely AI",
    }
    max_toks = 8000 if mode == "code" else (3500 if mode == "pro" else 2048)
    timeout = 35 if mode == "code" else (22 if mode == "pro" else 14)

    tasks = []
    if or_key:
        if image_b64:
            or_models = ["google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free", "nvidia/nemotron-3.5-super-vl:free"]
        elif mode == "code":
            or_models = ["z-ai/glm-5.3:free", "google/gemma-4-31b-it:free", "openrouter/free"]
        elif mode == "pro":
            or_models = ["google/gemma-4-31b-it:free", "z-ai/glm-5.3:free", "openrouter/free"]
        else:
            or_models = ["google/gemma-4-26b-a4b-it:free", "google/gemma-4-31b-it:free", "openrouter/free"]
        tasks.append(lambda om=or_models: _try_openai_compatible(
            "https://openrouter.ai/api/v1/chat/completions",
            or_key, om, messages, system_prompt, "openrouter",
            extra_headers=or_headers, timeout=timeout, max_tokens=max_toks,
            json_mode=False, image_b64=image_b64, image_mime=image_mime,
        ))

    if groq_key and not image_b64:
        groq_models = (
            ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"]
            if mode in ("fast", "pro")
            else ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "llama-3.3-70b-versatile"]
        )
        tasks.append(lambda gm=groq_models: _try_openai_compatible(
            "https://api.groq.com/openai/v1/chat/completions",
            groq_key, gm, messages, system_prompt, "groq",
            timeout=timeout, max_tokens=max_toks, json_mode=json_mode,
        ))

    if tasks:
        with concurrent.futures.ThreadPoolExecutor(max_workers=len(tasks)) as pool:
            futs = [pool.submit(fn) for fn in tasks]
            for fut in concurrent.futures.as_completed(futs):
                try:
                    res = fut.result()
                    if res and res[0]:
                        return res
                except Exception:
                    continue

    # Final fallback
    res = _try_openai_compatible(
        "https://text.pollinations.ai/openai",
        "", ["openai"], messages, system_prompt, "pollinations",
        timeout=18, max_tokens=max_toks,
    )
    if res:
        return res

    raise RuntimeError("AI සේවාව දැනට ටිකක් busy — තත්පර කිහිපයකින් ආපහු try කරන්න!")


def _stream_gemini_sse(
    messages: List[Dict[str, str]],
    mode: str,
    system_prompt: str,
    image_b64: Optional[str] = None,
    image_mime: str = "image/jpeg",
) -> Optional[Iterator[str]]:
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not api_key:
        return None
    model_name = "gemini-2.5-pro" if mode == "pro" else "gemini-2.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:streamGenerateContent?alt=sse"
    payload = _build_gemini_payload(
        messages, mode, system_prompt, model_name,
        image_b64=image_b64, image_mime=image_mime,
    )
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
        "User-Agent": "Wavely-AI/4.7",
    }
    try:
        req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
        resp = urllib.request.urlopen(req, timeout=16)
    except Exception:
        return None

    def gen() -> Iterator[str]:
        try:
            for raw_line in resp:
                line = raw_line.decode("utf-8", errors="replace").strip()
                if not line.startswith("data:"):
                    continue
                data_str = line[5:].strip()
                if not data_str or data_str == "[DONE]":
                    continue
                try:
                    obj = json.loads(data_str)
                    cands = obj.get("candidates") or []
                    if not cands:
                        continue
                    parts = (cands[0].get("content") or {}).get("parts") or []
                    for p in parts:
                        if p.get("thought"):
                            continue
                        t = p.get("text") or ""
                        if t:
                            yield t
                except Exception:
                    continue
        finally:
            try:
                resp.close()
            except Exception:
                pass

    return gen()


def _stream_openai_sse(
    url: str,
    api_key: str,
    model_name: str,
    messages: List[Dict[str, str]],
    system_prompt: str,
    extra_headers: Optional[Dict[str, str]] = None,
    timeout: int = 14,
) -> Optional[Iterator[str]]:
    if not api_key:
        return None
    full_msgs = [{"role": "system", "content": system_prompt}] + [
        {"role": ("assistant" if m.get("role") == "assistant" else "user"), "content": str(m.get("content") or "")}
        for m in messages[-12:]
        if str(m.get("content") or "").strip()
    ]
    payload = {
        "model": model_name,
        "messages": full_msgs,
        "temperature": 0.7,
        "stream": True,
    }
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
        "User-Agent": "Wavely-AI/4.7",
    }
    if extra_headers:
        headers.update(extra_headers)
    try:
        req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
        resp = urllib.request.urlopen(req, timeout=timeout)
    except Exception:
        return None

    def gen() -> Iterator[str]:
        in_think = False
        try:
            for raw_line in resp:
                line = raw_line.decode("utf-8", errors="replace").strip()
                if not line.startswith("data:"):
                    continue
                data_str = line[5:].strip()
                if not data_str or data_str == "[DONE]":
                    break
                try:
                    obj = json.loads(data_str)
                    delta = ((obj.get("choices") or [{}])[0].get("delta") or {}).get("content") or ""
                    if not delta:
                        continue
                    if "<think>" in delta:
                        in_think = True
                    if in_think:
                        if "</think>" in delta:
                            in_think = False
                            delta = delta.split("</think>", 1)[-1]
                        else:
                            continue
                    if delta:
                        yield delta
                except Exception:
                    continue
        finally:
            try:
                resp.close()
            except Exception:
                pass

    return gen()


class ChatRequest(BaseModel):
    prompt: str = ""
    mode: str = "fast"
    history: List[Dict[str, str]] = []
    uid: str = ""
    imageBase64: Optional[str] = None
    imageMime: str = "image/jpeg"


class ImageRequest(BaseModel):
    prompt: str
    width: int = 1024
    height: int = 1024
    referenceImageBase64: Optional[str] = None
    referenceImageMime: str = "image/jpeg"


class VideoRequest(BaseModel):
    prompt: str
    referenceImageBase64: Optional[str] = None
    referenceImageMime: str = "image/jpeg"


class BuildZipRequest(BaseModel):
    prompt: str
    uid: str = ""


def _creator_reply_payload(prompt: str) -> Dict[str, Any]:
    has_si = is_sinhala_or_singlish(prompt)
    reply = (
        "මම **Wavely AI** ✨ මාව හැදුවේ **Januzz**! 😊\n\n"
        "මට ඔයාගේ හොඳම යාළුවා වගේ ඕනෑම ප්‍රශ්නයකට විස්තරාත්මකව උත්තර දෙන්න, ෆොටෝ බලලා උදව් කරන්න, ඔයාගේ මූණත් එක්කම HD ෆොටෝ සහ වීඩියෝ හදන්න, ඒ වගේම සම්පූර්ණ code projects ZIP කරලා දෙන්න පුළුවන්! 🔥 "
        "Januzz එක්ක කෙලින්ම කතා කරන්න පහළ බටන් භාවිතා කරන්න 👇"
        if has_si
        else "I'm **Wavely AI** ✨ created by **Januzz**! 😊\n\n"
        "I'm your friendly AI assistant — I can chat with detailed explanations, analyze photos, create face-accurate HD photos & AI videos, and code complete ZIP projects! 🔥 "
        "Tap below to message Januzz directly 👇"
    )
    return {"reply": reply, "provider": "wavely-instant", "showCreatorCard": True}


@router.get("/ping")
async def ai_ping():
    return {"ok": True, "service": "wavely-ai-v4.7", "ts": int(time.time())}


@router.post("/chat")
async def ai_chat(req: ChatRequest):
    prompt = (req.prompt or "").strip()
    if not prompt and not req.imageBase64:
        raise HTTPException(status_code=400, detail="Prompt is required.")
    if not prompt and req.imageBase64:
        prompt = "මේ ෆොටෝ එකේ මොකක්ද තියෙන්නේ කියලා සිංහලෙන් පැහැදිලිව කියන්න."
    if is_creator_query(prompt) and not req.imageBase64:
        return _creator_reply_payload(prompt)

    msgs = list(req.history or [])
    if not msgs or (msgs[-1].get("content") or "").strip() != prompt:
        msgs.append({"role": "user", "content": prompt})

    try:
        reply, provider = await asyncio.to_thread(
            run_free_llm_chain, msgs, req.mode, WAVELY_SYSTEM_PROMPT, False, req.imageBase64, req.imageMime
        )
        return {"reply": reply, "provider": provider, "showCreatorCard": False}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc))


@router.post("/chat-stream")
async def ai_chat_stream(req: ChatRequest):
    """Gemini-FIRST real-time SSE streaming (best natural Sinhala + instant TTFT!)."""
    prompt = (req.prompt or "").strip()
    if not prompt and not req.imageBase64:
        raise HTTPException(status_code=400, detail="Prompt is required.")
    if not prompt and req.imageBase64:
        prompt = "මේ ෆොටෝ එකේ මොකක්ද තියෙන්නේ කියලා සිංහලෙන් පැහැදිලිව කියන්න."

    if is_creator_query(prompt) and not req.imageBase64:
        data = _creator_reply_payload(prompt)
        def instant_gen():
            yield f"data: {json.dumps({'delta': data['reply'], 'showCreatorCard': True, 'done': True})}\n\n"
        return StreamingResponse(instant_gen(), media_type="text/event-stream")

    msgs = list(req.history or [])
    if not msgs or (msgs[-1].get("content") or "").strip() != prompt:
        msgs.append({"role": "user", "content": prompt})

    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    or_key = (os.getenv("OPENROUTER_API_KEY") or "").strip()
    or_headers = {"HTTP-Referer": "https://exreixyfreefire-creator.github.io/luminachatnew/", "X-Title": "Wavely AI"}

    def event_stream():
        # 1. Google Gemini FIRST (best Sinhala + multimodal vision!)
        stream_iter = _stream_gemini_sse(
            msgs, req.mode, WAVELY_SYSTEM_PROMPT,
            image_b64=req.imageBase64, image_mime=req.imageMime,
        )
        # 2. Groq fallback (if no image & Gemini unavailable)
        if stream_iter is None and groq_key and not req.imageBase64:
            stream_iter = _stream_openai_sse(
                "https://api.groq.com/openai/v1/chat/completions",
                groq_key, "openai/gpt-oss-120b", msgs, WAVELY_SYSTEM_PROMPT,
            )
        # 3. OpenRouter Gemma-4 Free fallback
        if stream_iter is None and or_key and not req.imageBase64:
            stream_iter = _stream_openai_sse(
                "https://openrouter.ai/api/v1/chat/completions",
                or_key, "google/gemma-4-26b-a4b-it:free", msgs, WAVELY_SYSTEM_PROMPT,
                extra_headers=or_headers,
            )

        yielded_any = False
        if stream_iter is not None:
            for chunk in stream_iter:
                if chunk:
                    yielded_any = True
                    yield f"data: {json.dumps({'delta': chunk})}\n\n"

        if not yielded_any:
            try:
                reply, _ = run_free_llm_chain(
                    msgs, req.mode, WAVELY_SYSTEM_PROMPT, False, req.imageBase64, req.imageMime
                )
                yield f"data: {json.dumps({'delta': reply})}\n\n"
            except Exception as exc:
                yield f"data: {json.dumps({'error': str(exc)})}\n\n"
                return

        yield f"data: {json.dumps({'done': True})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


def _translate_visual_prompt_to_english(prompt: str) -> str:
    if not is_sinhala_or_singlish(prompt):
        return prompt
    try:
        en, _ = run_free_llm_chain(
            [{"role": "user", "content": prompt}],
            mode="fast",
            system_prompt="Translate the user's Sinhala or Singlish image/video description into a vivid, detailed English visual generation prompt. Return ONLY the English prompt, nothing else.",
        )
        en = (en or "").strip().strip('"')
        if en and len(en) > 3:
            return en
    except Exception:
        pass
    return prompt


def _apply_wavely_image_watermark(img_bytes: bytes, trim_bottom_pct: float = 0.0) -> bytes:
    """
    Bakes ONLY the small subtle Wavely logo in the bottom-right corner using FFmpeg.
    If trim_bottom_pct > 0 (e.g. from fallback providers), crops off any third-party bottom watermark first!
    """
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin or not WAVELY_LOGO_PATH.exists():
        return img_bytes

    tmp_dir = tempfile.mkdtemp(prefix="wavely_wm_")
    try:
        src_path = os.path.join(tmp_dir, "in.img")
        out_path = os.path.join(tmp_dir, "out.jpg")
        with open(src_path, "wb") as f:
            f.write(img_bytes)

        # Optional bottom crop to erase any 3rd-party watermark, then overlay small circular-styled Wavely logo bottom-right
        if trim_bottom_pct > 0:
            crop_f = f"crop=iw:ih*{1.0 - trim_bottom_pct:.3f}:0:0,"
        else:
            crop_f = ""
        fc = (
            f"[0:v]{crop_f}scale=trunc(iw/2)*2:trunc(ih/2)*2[base];"
            f"[1:v]scale=48:48,format=rgba,colorchannelmixer=aa=0.88[logo];"
            f"[base][logo]overlay=W-w-16:H-h-16"
        )
        subprocess.run(
            [
                ffmpeg_bin, "-y",
                "-i", src_path,
                "-i", str(WAVELY_LOGO_PATH),
                "-filter_complex", fc,
                "-frames:v", "1",
                "-q:v", "2",
                out_path,
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=20,
        )
        if os.path.exists(out_path) and os.path.getsize(out_path) > 4000:
            with open(out_path, "rb") as f:
                return f.read()
    except Exception:
        pass
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)
    return img_bytes


def _try_gemini_native_image(
    en_prompt: str,
    ref_b64: Optional[str] = None,
    ref_mime: str = "image/jpeg",
) -> Optional[tuple[bytes, str]]:
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not api_key:
        return None
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
        "User-Agent": "Wavely-AI/4.7",
    }

    if ref_b64:
        raw_b64, det_mime = _strip_data_url_b64(ref_b64)
        parts: List[Dict[str, Any]] = [
            {"inline_data": {"mime_type": ref_mime or det_mime, "data": raw_b64}},
            {
                "text": (
                    "Using the person in this reference photo, preserve their EXACT face shape, facial features, "
                    "eyes, nose, mouth, skin tone, hair, and identity 100% faithfully with photorealistic likeness. "
                    f"Generate a stunning high-resolution photograph matching this prompt: {en_prompt}. "
                    "Do NOT include any text, watermarks, or logos anywhere in the image."
                )
            },
        ]
    else:
        parts = [
            {
                "text": (
                    f"Generate a stunning high-resolution photorealistic image: {en_prompt}. "
                    "Do NOT include any watermarks, signatures, or third-party logos."
                )
            }
        ]

    for model_name in ("gemini-2.5-flash-image", "gemini-2.0-flash-exp-image-generation"):
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            payload = {
                "contents": [{"parts": parts}],
                "generationConfig": {"responseModalities": ["IMAGE", "TEXT"]},
            }
            res = _http_json(url, payload, headers, timeout=50)
            cands = res.get("candidates") or []
            if not cands:
                continue
            for part in (cands[0].get("content") or {}).get("parts") or []:
                inline = part.get("inlineData") or part.get("inline_data")
                if inline and inline.get("data"):
                    img_bytes = base64.b64decode(inline["data"])
                    if len(img_bytes) > 5000:
                        return img_bytes, f"gemini:{model_name}"
        except Exception:
            continue
    return None


def _try_ai_horde_image(en_prompt: str) -> Optional[tuple[bytes, str]]:
    """100% FREE 0-kudos community GPU image generator (AI Horde) — 512x512 completes in ~6-14s with ZERO 402!"""
    try:
        hdrs = {
            "Content-Type": "application/json",
            "apikey": "0000000000",
            "Client-Agent": "WavelyAI:4.7:wavely",
            "User-Agent": "Wavely-AI/4.7",
        }
        submit = _http_json(
            "https://stablehorde.net/api/v2/generate/async",
            {
                "prompt": f"{en_prompt}, masterpiece, ultra detailed, sharp focus, no watermark, no logo",
                "params": {"width": 512, "height": 512, "steps": 18, "cfg_scale": 7.0, "n": 1},
                "nsfw": False,
                "censor_nsfw": True,
                "slow_workers": True,
                "trusted_workers": False,
                "r2": True,
            },
            hdrs,
            timeout=15,
        )
        req_id = submit.get("id")
        if not req_id:
            return None
        deadline = time.time() + 48
        while time.time() < deadline:
            time.sleep(2.0)
            chk = _http_json(
                f"https://stablehorde.net/api/v2/generate/check/{req_id}",
                None,
                {"Client-Agent": "WavelyAI:4.7:wavely", "User-Agent": "Wavely-AI/4.7"},
                timeout=10,
                method="GET",
            )
            if chk.get("done"):
                st = _http_json(
                    f"https://stablehorde.net/api/v2/generate/status/{req_id}",
                    None,
                    {"Client-Agent": "WavelyAI:4.7:wavely", "User-Agent": "Wavely-AI/4.7"},
                    timeout=12,
                    method="GET",
                )
                gens = st.get("generations") or []
                if gens and gens[0].get("img"):
                    img_val = gens[0]["img"]
                    img_bytes = _http_bytes(img_val, timeout=25) if img_val.startswith("http") else base64.b64decode(img_val)
                    if len(img_bytes) > 4000:
                        return img_bytes, "ai-horde:free-gpu"
                return None
    except Exception:
        return None
    return None


def _generate_free_image_bytes(
    prompt: str,
    width: int = 1024,
    height: int = 1024,
    ref_b64: Optional[str] = None,
    ref_mime: str = "image/jpeg",
    add_wavely_watermark: bool = True,
) -> tuple[bytes, str]:
    en_prompt = _translate_visual_prompt_to_english(prompt)

    # 1. Google Gemini Native Image Generation (BEST for 100% Face-Preserving Reference Photo & Clean HD!)
    gem = _try_gemini_native_image(en_prompt, ref_b64=ref_b64, ref_mime=ref_mime)
    if gem:
        img_b, prov = gem
        if add_wavely_watermark:
            img_b = _apply_wavely_image_watermark(img_b, trim_bottom_pct=0.0)
        return img_b, prov

    # If user uploaded a reference face photo and Gemini Image wasn't available, extract ultra-detailed face likeness via Vision first!
    if ref_b64:
        try:
            desc, _ = run_free_llm_chain(
                [{"role": "user", "content": "Describe this person's exact face shape, eyes, eyebrows, nose, lips, skin tone, hairstyle, age, gender, and expression in vivid photographic detail so an artist can recreate their exact likeness."}],
                mode="fast",
                system_prompt="Return ONLY a concise, ultra-detailed physical portrait description in English.",
                image_b64=ref_b64,
                image_mime=ref_mime,
            )
            if desc and len(desc) > 20:
                en_prompt = f"Photorealistic portrait of {desc.strip()}, {en_prompt}"
        except Exception:
            pass

    # 2. Hugging Face Inference Providers
    hf_key = (os.getenv("HF_API_KEY") or os.getenv("HUGGINGFACE_API_KEY") or "").strip()
    if hf_key:
        for hf_model in ("black-forest-labs/FLUX.1-schnell", "stabilityai/stable-diffusion-xl-base-1.0"):
            try:
                img_bytes = _http_bytes(
                    f"https://router.huggingface.co/hf-inference/models/{hf_model}",
                    payload={"inputs": f"{en_prompt}, no watermark, no logo", "parameters": {"width": width, "height": height}},
                    headers={"Authorization": f"Bearer {hf_key}", "Accept": "image/jpeg"},
                    timeout=45,
                )
                if img_bytes and len(img_bytes) > 5000:
                    if add_wavely_watermark:
                        img_bytes = _apply_wavely_image_watermark(img_bytes, trim_bottom_pct=0.0)
                    return img_bytes, f"huggingface:{hf_model.split('/')[-1]}"
            except Exception:
                continue

    # 3. AI Horde ($0 Unlimited Free GPU — ZERO 402!)
    horde = _try_ai_horde_image(en_prompt)
    if horde:
        img_b, prov = horde
        if add_wavely_watermark:
            img_b = _apply_wavely_image_watermark(img_b, trim_bottom_pct=0.0)
        return img_b, prov

    # 4. Single-call Pollinations fallback (crops off any 3rd-party watermark strip + bakes ONLY Wavely logo!)
    global _LAST_POLLINATIONS_TS
    now_t = time.time()
    if now_t - _LAST_POLLINATIONS_TS >= 46.0:
        try:
            _LAST_POLLINATIONS_TS = now_t
            s = int(now_t * 1000) % 999999
            encoded = urllib.parse.quote(en_prompt, safe="")
            pol_url = f"https://image.pollinations.ai/prompt/{encoded}?width={width}&height={height}&nologo=true&seed={s}&model=flux"
            img_bytes = _http_bytes(pol_url, timeout=45)
            if img_bytes and len(img_bytes) > 5000 and not img_bytes[:15].lstrip().startswith(b"<"):
                if add_wavely_watermark:
                    img_bytes = _apply_wavely_image_watermark(img_bytes, trim_bottom_pct=0.08)
                return img_bytes, "pollinations:flux"
        except Exception:
            pass

    raise RuntimeError("Free GPU servers දැනට ටිකක් busy — තත්පර 15කින් ආපහු try කරන්න!")


@router.post("/generate-image")
async def ai_generate_image(req: ImageRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Image prompt is required.")
    try:
        w = max(512, min(1280, int(req.width or 1024)))
        h = max(512, min(1280, int(req.height or 1024)))
        img_bytes, provider = await asyncio.to_thread(
            _generate_free_image_bytes,
            prompt, w, h, req.referenceImageBase64, req.referenceImageMime, True,
        )
        if upload_bytes_to_r2:
            try:
                url = await asyncio.to_thread(upload_bytes_to_r2, img_bytes, "wavely_ai_photo.jpg", "image/jpeg", "ai_media")
                if url:
                    return {"imageUrl": url, "provider": provider}
            except Exception:
                pass
        b64 = base64.b64encode(img_bytes).decode("ascii")
        return {"imageUrl": f"data:image/jpeg;base64,{b64}", "provider": provider}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Image generation failed: {exc}")


def _render_ai_video_sync(prompt: str, ref_b64: Optional[str] = None, ref_mime: str = "image/jpeg") -> tuple[bytes, str]:
    """Generates 1 crisp HD keyframe + FFmpeg cinematic 6s 720p MP4 with ONLY subtle Wavely logo bottom-right."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("FFmpeg not installed on server")

    tmp_dir = tempfile.mkdtemp(prefix="wavely_vid_")
    try:
        img_bytes, img_prov = _generate_free_image_bytes(
            f"{prompt}, cinematic wide angle film still, ultra detailed, 8k, dramatic lighting",
            1024, 1024,
            ref_b64=ref_b64, ref_mime=ref_mime,
            add_wavely_watermark=False,  # We overlay crisp Wavely logo AFTER zoompan so logo stays sharp & steady!
        )
        img_path = os.path.join(tmp_dir, "keyframe.jpg")
        with open(img_path, "wb") as f:
            f.write(img_bytes)

        out_mp4 = os.path.join(tmp_dir, "wavely_reel.mp4")
        trim_pre = "crop=iw:ih*0.92:0:0," if "pollinations" in img_prov else ""

        if WAVELY_LOGO_PATH.exists():
            fc = (
                f"[0:v]{trim_pre}scale=1080:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1080,"
                "zoompan=z='min(zoom+0.0018,1.26)':x='iw/2-(iw/zoom/2)+sin(on/35)*28':y='ih/2-(ih/zoom/2)':"
                "d=150:s=720x720:fps=25[vid];"
                "[1:v]scale=42:42,format=rgba,colorchannelmixer=aa=0.88[logo];"
                "[vid][logo]overlay=W-w-16:H-h-16,format=yuv420p"
            )
            cmd = [
                ffmpeg_bin, "-y", "-threads", "1", "-filter_threads", "1",
                "-loop", "1", "-i", img_path,
                "-i", str(WAVELY_LOGO_PATH),
                "-filter_complex", fc,
                "-t", "6.0",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-movflags", "+faststart",
                out_mp4,
            ]
        else:
            vf = (
                f"{trim_pre}scale=1080:1080:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:1080,"
                "zoompan=z='min(zoom+0.0018,1.26)':x='iw/2-(iw/zoom/2)+sin(on/35)*28':y='ih/2-(ih/zoom/2)':"
                "d=150:s=720x720:fps=25,format=yuv420p"
            )
            cmd = [
                ffmpeg_bin, "-y", "-threads", "1", "-filter_threads", "1",
                "-loop", "1", "-i", img_path,
                "-vf", vf,
                "-t", "6.0",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-movflags", "+faststart",
                out_mp4,
            ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=50)
        with open(out_mp4, "rb") as f:
            return f.read(), f"wavely-cinema-reel:{img_prov}"
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


@router.post("/generate-video")
async def ai_generate_video(req: VideoRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Video prompt is required.")
    try:
        mp4_bytes, provider = await asyncio.to_thread(
            _render_ai_video_sync, prompt, req.referenceImageBase64, req.referenceImageMime
        )
        if upload_bytes_to_r2:
            try:
                url = await asyncio.to_thread(upload_bytes_to_r2, mp4_bytes, "wavely_ai_video.mp4", "video/mp4", "ai_media")
                if url:
                    return {"videoUrl": url, "provider": provider}
            except Exception:
                pass
        b64 = base64.b64encode(mp4_bytes).decode("ascii")
        return {"videoUrl": f"data:video/mp4;base64,{b64}", "provider": provider}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Video generation failed: {exc}")


ZIP_SYSTEM_PROMPT = """You are Wavely AI Pro Code Architect created by Januzz.
Generate a COMPLETE, clean, runnable software project matching the user's request.
Return ONLY valid JSON (no markdown fences, no extra prose) with this EXACT schema:
{
  "project_name": "short-kebab-case-name",
  "summary": "Brief friendly summary in the user's language (pure everyday Sinhala Unicode if Singlish/Sinhala, English if English).",
  "files": [
    {"path": "index.html", "content": "...complete file code..."},
    {"path": "styles.css", "content": "..."},
    {"path": "app.js", "content": "..."},
    {"path": "README.md", "content": "..."}
  ]
}
Include 2 to 6 complete, bug-free files with zero placeholders."""


def _extract_project_spec(raw: str, fallback_prompt: str) -> Dict[str, Any]:
    s = _clean_model_text(raw)
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", s)
    cand = fence.group(1).strip() if fence else s
    start = cand.find("{")
    end = cand.rfind("}")
    if start != -1 and end != -1 and end > start:
        try:
            obj = json.loads(cand[start : end + 1])
            if isinstance(obj, dict) and obj.get("files"):
                return obj
        except Exception:
            pass

    file_entries = []
    for m in re.finditer(r'"path"\s*:\s*"([^"]+)"\s*,\s*"content"\s*:\s*"((?:\\.|[^"\\])*)"', s):
        try:
            content = json.loads(f'"{m.group(2)}"')
            file_entries.append({"path": m.group(1), "content": content})
        except Exception:
            continue
    if file_entries:
        return {
            "project_name": "wavely-project",
            "summary": f"ඔයාගේ project එකේ files {len(file_entries)}ක් හදලා ZIP කරලා තියෙනවා! ✨",
            "files": file_entries,
        }

    blocks = re.findall(r"```([a-zA-Z0-9_-]*)\n([\s\S]*?)```", s)
    if blocks:
        ext_map = {"html": "index.html", "css": "styles.css", "js": "app.js", "javascript": "app.js", "python": "main.py", "py": "main.py"}
        for idx, (lang, code) in enumerate(blocks[:8]):
            fname = ext_map.get(lang.lower(), f"file_{idx+1}.{lang.lower() or 'txt'}")
            file_entries.append({"path": fname, "content": code.strip()})
        return {
            "project_name": "wavely-project",
            "summary": f"Built {len(file_entries)} files for your project! ✨",
            "files": file_entries,
        }

    raise ValueError(f"Could not extract code files for: {fallback_prompt[:40]}")


@router.post("/build-zip")
async def ai_build_zip(req: BuildZipRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Project prompt is required.")
    try:
        raw, provider = await asyncio.to_thread(
            run_free_llm_chain,
            [{"role": "user", "content": prompt}],
            "code",
            ZIP_SYSTEM_PROMPT,
            True,
        )
        spec = _extract_project_spec(raw, prompt)
        raw_name = str(spec.get("project_name") or "wavely-project").strip().lower()
        safe_name = re.sub(r"[^a-z0-9_-]+", "-", raw_name).strip("-") or "wavely-project"
        files = spec.get("files") or []
        if not isinstance(files, list) or not files:
            raise ValueError("No files returned by model")

        buf = io.BytesIO()
        file_list: List[str] = []
        with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as zf:
            for item in files[:15]:
                if not isinstance(item, dict):
                    continue
                fpath = str(item.get("path") or "").lstrip("/").replace("..", "")
                content = str(item.get("content") or "")
                if not fpath:
                    continue
                zf.writestr(f"{safe_name}/{fpath}", content.encode("utf-8"))
                file_list.append(fpath)

        zip_bytes = buf.getvalue()
        zip_filename = f"{safe_name}.zip"
        download_url = ""
        if upload_bytes_to_r2:
            try:
                download_url = await asyncio.to_thread(
                    upload_bytes_to_r2, zip_bytes, zip_filename, "application/zip", "ai_zips"
                ) or ""
            except Exception:
                download_url = ""

        if not download_url:
            b64 = base64.b64encode(zip_bytes).decode("ascii")
            download_url = f"data:application/zip;base64,{b64}"

        return {
            "projectName": safe_name,
            "zipFilename": zip_filename,
            "zipUrl": download_url,
            "fileCount": len(file_list),
            "files": file_list,
            "sizeBytes": len(zip_bytes),
            "summary": str(spec.get("summary") or f"Built {len(file_list)} files inside {zip_filename}! ✨"),
            "provider": provider,
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Code ZIP build failed: {exc}")
