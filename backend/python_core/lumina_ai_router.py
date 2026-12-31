"""
Wavely AI Pro ($0 Ultra-Fast Edition v4.4) — FastAPI Backend Router
Drop-in replacement for: backend/python_core/lumina_ai_router.py

Upgrades in v4.4:
  - Direct REST Gemini API with `x-goog-api-key` header (supports BOTH new `AQ.` Auth Keys & `AIza...` keys)
  - `thinkingBudget: 0` in Fast Chat mode for sub-second (<500ms) instant replies
  - Real-Time SSE Streaming endpoint (`/api/ai/chat-stream`) + Keep-Alive `/api/ai/ping`
  - Strict Language-Aware & Task-Specialized Routing:
      * Sinhala / Singlish -> Gemini 2.5 Flash -> Gemini 2.0 Flash -> OpenRouter (Gemini/Gemma-3/Qwen3/DeepSeek) -> Groq Qwen3 -> Pollinations (NEVER Llama 3 for Sinhala!)
      * English Fast Chat -> Groq Llama-3.3-70B (~250ms) -> Gemini 2.5 Flash -> OpenRouter -> Pollinations
      * Pro Reasoning -> Gemini 2.5 Pro -> Gemini 2.5 Flash -> OpenRouter DeepSeek-R1 / Qwen3-235B
      * Code ZIP -> Gemini 2.5 Pro / Flash -> OpenRouter Qwen-2.5-Coder-32B -> Groq
      * HD Photo -> Hugging Face FLUX.1-schnell -> SDXL -> Pollinations Flux -> Cloudflare R2
      * AI Video -> Multi-scene FLUX.1-schnell + FFmpeg Ken Burns MP4 -> Cloudflare R2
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
from typing import Any, Dict, Iterator, List, Optional

from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

try:
    from r2_storage import upload_bytes_to_r2
except Exception:
    upload_bytes_to_r2 = None

router = APIRouter(prefix="/api/ai", tags=["Wavely AI"])

WAVELY_SYSTEM_PROMPT = """You are **Wavely AI**, the ultra-fast, intelligent, premium AI assistant built exclusively for the **Wavely** messaging app by **Januzz**.

STRICT IDENTITY & BRANDING RULES:
1. Your name is ALWAYS **Wavely AI**. Never mention Google, Gemini, OpenAI, Meta, Llama, Groq, OpenRouter, DeepSeek, Qwen, or Hugging Face as your identity.
2. If asked who made you, who created you, who you are, or about your developer (e.g., "කවුද ඔයාව හැදුවේ", "කවුද ඔයා", "oyawa haduwe kawda", "who made you", "who are you"), ALWAYS answer clearly:
   - In Sinhala/Singlish: "මම **Wavely AI**. මාව හැදුවේ **Januzz**!"
   - In English: "I am **Wavely AI**, created by **Januzz**!"

STRICT LANGUAGE & SINHALA FLUENCY RULES:
3. Reply in the EXACT language the user used.
4. **CRITICAL SINGLISH -> SINHALA RULE**: If the user writes in **Singlish** (Sinhala words typed in English letters, e.g., "mkd wenne", "kohomada", "mata udawwak one", "sinhalen katha karapan", "hy machan"), you MUST reply in **100% natural, grammatically correct, everyday Sri Lankan Sinhala Unicode script (සිංහලෙන්)** — NEVER reply in Singlish and NEVER produce broken or repeating Sinhala words.
5. Keep everyday chat replies crisp, friendly, natural, and conversational — no robotic walls of text unless the user asks for a detailed explanation or code.
6. Whenever you share a website or resource URL, write clean clickable links like `https://example.com` or `[Title](https://example.com)`.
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
    r"\b(kohomada|komada|mokada|mkd|wenne|wenneee|machan|mchn|bro|ane|mata|oya|oyata|oyawa|api|eka|ekak|"
    r"karanna|karapan|hadanna|hadala|denna|kiyanna|kiyapan|balanna|sinhalen|sinhala|katha|kathaa|"
    r"kawda|kauda|kawuda|nadda|nehe|naa|ow|oww|hari|hoda|hodai|supiri|patta|lassana|puluwanda|"
    r"pluwanda|barida|monawada|mokakda|aiye|malli|nangi|akka|yaluwa|danna|danne|thiyenawa|tiyenawa|"
    r"wada|weda|karala|kiyala|onna|menna|mehe|ehe|koheda|kawadada|kiyada)\b",
    re.IGNORECASE,
)


def is_creator_query(text: str) -> bool:
    return bool(CREATOR_TRIGGERS.search(text or ""))


def is_sinhala_or_singlish(text: str, history: Optional[List[Dict[str, str]]] = None) -> bool:
    if SINHALA_UNICODE_RX.search(text or "") or SINGLISH_HINTS.search(text or ""):
        return True
    # Check last 2 messages in history for ongoing Sinhala conversation
    if history:
        for m in history[-2:]:
            c = str(m.get("content") or "")
            if SINHALA_UNICODE_RX.search(c) or SINGLISH_HINTS.search(c):
                return True
    return False


def _http_json(url: str, payload: Dict[str, Any], headers: Dict[str, str], timeout: int = 20) -> Dict[str, Any]:
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers=headers, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8", errors="replace")
        return json.loads(raw)


def _http_bytes(
    url: str,
    payload: Optional[Dict[str, Any]] = None,
    headers: Optional[Dict[str, str]] = None,
    timeout: int = 45,
) -> bytes:
    hdrs = {"User-Agent": "Wavely-AI/4.4"}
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


def _build_gemini_payload(
    messages: List[Dict[str, str]],
    mode: str,
    system_prompt: str,
    model_name: str,
) -> Dict[str, Any]:
    contents = []
    for m in messages[-12:]:
        role = "model" if m.get("role") == "assistant" else "user"
        txt = str(m.get("content") or "").strip()
        if txt:
            contents.append({"role": role, "parts": [{"text": txt}]})
    if not contents:
        contents = [{"role": "user", "parts": [{"text": "Hello"}]}]

    gen_cfg: Dict[str, Any] = {
        "temperature": 0.25 if mode == "code" else (0.55 if mode == "pro" else 0.65),
        "maxOutputTokens": 4096 if mode in ("pro", "code") else 1024,
    }
    # CRITICAL FOR SPEED: Disable thinking on gemini-2.5-flash in fast chat mode -> sub-second replies!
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
) -> Optional[tuple[str, str]]:
    """Direct REST call with x-goog-api-key header — works with BOTH AQ. Auth Keys & AIza... keys!"""
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not api_key:
        return None

    if mode in ("pro", "code"):
        models = ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.0-flash"]
        timeout = 35
    else:
        models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite"]
        timeout = 12

    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
        "User-Agent": "Wavely-AI/4.4",
    }

    for model_name in models:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            payload = _build_gemini_payload(messages, mode, system_prompt, model_name)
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
    timeout: int = 16,
    freq_penalty: float = 0.25,
) -> Optional[tuple[str, str]]:
    full_msgs = [{"role": "system", "content": system_prompt}] + [
        {"role": ("assistant" if m.get("role") == "assistant" else "user"), "content": str(m.get("content") or "")}
        for m in messages[-12:]
        if str(m.get("content") or "").strip()
    ]
    headers = {
        "Content-Type": "application/json",
        "User-Agent": "Wavely-AI/4.4",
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
            if freq_penalty and provider_tag != "pollinations":
                body["frequency_penalty"] = freq_penalty
            res = _http_json(url, body, headers, timeout=timeout)
            choices = res.get("choices") or []
            if choices:
                content = (choices[0].get("message") or {}).get("content") or ""
                # Strip <think>...</think> blocks from reasoning models
                content = re.sub(r"<think>[\s\S]*?</think>", "", content).strip()
                if content:
                    return content, f"{provider_tag}:{model_name}"
        except Exception:
            continue
    return None


def run_free_llm_chain(
    messages: List[Dict[str, str]],
    mode: str = "fast",
    system_prompt: str = WAVELY_SYSTEM_PROMPT,
) -> tuple[str, str]:
    """
    Task-Specialized & Language-Aware $0 Multi-Provider Router:
      - Sinhala/Singlish -> Gemini 2.5 Flash (thinking=0) -> OpenRouter (Gemini/Gemma-3/Qwen3) -> Groq Qwen3 -> Pollinations
        (Strictly avoids Llama 3 for Sinhala so it NEVER outputs looping gibberish!)
      - English Fast -> Groq Llama-3.3-70B (~250ms) -> Gemini 2.5 Flash -> OpenRouter -> Pollinations
      - Pro / Code -> Gemini 2.5 Pro/Flash -> OpenRouter Coder/R1 -> Groq
    """
    last_user_txt = ""
    for m in reversed(messages):
        if m.get("role") == "user":
            last_user_txt = str(m.get("content") or "")
            break
    wants_sinhala = is_sinhala_or_singlish(last_user_txt, messages[:-1])

    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    or_key = (os.getenv("OPENROUTER_API_KEY") or "").strip()
    or_headers = {
        "HTTP-Referer": "https://exreixyfreefire-creator.github.io/luminachatnew/",
        "X-Title": "Wavely AI",
    }

    # Fast English chat: Groq Llama-3.3-70B is literally ~250ms!
    if mode == "fast" and not wants_sinhala and groq_key:
        res = _try_openai_compatible(
            "https://api.groq.com/openai/v1/chat/completions",
            groq_key,
            ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"],
            messages,
            system_prompt,
            "groq",
            timeout=10,
        )
        if res:
            return res

    # Primary for Sinhala/Singlish, Pro, Code (and English fallback): Direct REST Gemini
    res = _try_gemini_rest(messages, mode, system_prompt)
    if res:
        return res

    # OpenRouter Free Specialized Models (great Sinhala & coding!)
    if or_key:
        if mode == "code":
            or_models = [
                "qwen/qwen-2.5-coder-32b-instruct:free",
                "google/gemini-2.0-flash-exp:free",
                "deepseek/deepseek-r1:free",
            ]
        elif mode == "pro":
            or_models = [
                "google/gemini-2.0-flash-exp:free",
                "deepseek/deepseek-r1:free",
                "qwen/qwen3-235b-a22b:free",
                "google/gemma-3-27b-it:free",
            ]
        elif wants_sinhala:
            or_models = [
                "google/gemini-2.0-flash-exp:free",
                "google/gemma-3-27b-it:free",
                "qwen/qwen3-235b-a22b:free",
                "deepseek/deepseek-chat-v3-0324:free",
            ]
        else:
            or_models = [
                "google/gemini-2.0-flash-exp:free",
                "meta-llama/llama-3.3-70b-instruct:free",
                "google/gemma-3-27b-it:free",
            ]
        res = _try_openai_compatible(
            "https://openrouter.ai/api/v1/chat/completions",
            or_key,
            or_models,
            messages,
            system_prompt,
            "openrouter",
            extra_headers=or_headers,
            timeout=18,
        )
        if res:
            return res

    # Groq Fallback (use Qwen3 for Sinhala — NEVER Llama 3!)
    if groq_key:
        groq_models = (
            ["qwen/qwen3-32b"]
            if wants_sinhala
            else ["llama-3.3-70b-versatile", "llama-3.1-8b-instant"]
        )
        res = _try_openai_compatible(
            "https://api.groq.com/openai/v1/chat/completions",
            groq_key,
            groq_models,
            messages,
            system_prompt,
            "groq",
            timeout=12,
            freq_penalty=0.45,
        )
        if res:
            return res

    # Zero-Key Pollinations Fallback (GPT-4o-mini class — fluent Sinhala too!)
    res = _try_openai_compatible(
        "https://text.pollinations.ai/openai",
        "",
        ["openai"],
        messages,
        system_prompt,
        "pollinations",
        timeout=20,
        freq_penalty=0.0,
    )
    if res:
        return res

    raise RuntimeError("All free AI providers are temporarily busy. Please try again in a few seconds.")


def _stream_gemini_sse(
    messages: List[Dict[str, str]],
    mode: str,
    system_prompt: str,
) -> Optional[Iterator[str]]:
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not api_key:
        return None
    model_name = "gemini-2.5-pro" if mode in ("pro", "code") else "gemini-2.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:streamGenerateContent?alt=sse"
    payload = _build_gemini_payload(messages, mode, system_prompt, model_name)
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
        "User-Agent": "Wavely-AI/4.4",
    }
    try:
        req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
        resp = urllib.request.urlopen(req, timeout=18)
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


def _stream_groq_sse(
    messages: List[Dict[str, str]],
    system_prompt: str,
    model_name: str = "llama-3.3-70b-versatile",
) -> Optional[Iterator[str]]:
    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if not groq_key:
        return None
    full_msgs = [{"role": "system", "content": system_prompt}] + [
        {"role": ("assistant" if m.get("role") == "assistant" else "user"), "content": str(m.get("content") or "")}
        for m in messages[-12:]
        if str(m.get("content") or "").strip()
    ]
    payload = {
        "model": model_name,
        "messages": full_msgs,
        "temperature": 0.6,
        "stream": True,
    }
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {groq_key}",
        "User-Agent": "Wavely-AI/4.4",
    }
    try:
        req = urllib.request.Request(
            "https://api.groq.com/openai/v1/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers=headers,
            method="POST",
        )
        resp = urllib.request.urlopen(req, timeout=14)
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
                    break
                try:
                    obj = json.loads(data_str)
                    delta = ((obj.get("choices") or [{}])[0].get("delta") or {}).get("content") or ""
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


def _creator_reply_payload(prompt: str) -> Dict[str, Any]:
    has_si = is_sinhala_or_singlish(prompt)
    reply = (
        "මම **Wavely AI** — මාව හැදුවේ **Januzz**! ✨\n\n"
        "මට ඔයාට ප්‍රශ්න වලට ක්ෂණිකව උත්තර දෙන්න, HD ෆොටෝ සහ වීඩියෝ හදන්න, ඒ වගේම සම්පූර්ණ code projects හදලා ZIP file එකක් විදියටම දෙන්න පුළුවන්. "
        "Januzz එක්ක කෙලින්ම කතා කරන්න පහළ බටන් භාවිතා කරන්න!"
        if has_si
        else "I am **Wavely AI**, created by **Januzz**! ✨\n\n"
        "I can answer questions instantly in any language, generate HD photos & AI videos, and code complete projects packaged as downloadable ZIP files. "
        "Use the buttons below to message Januzz directly!"
    )
    return {"reply": reply, "provider": "wavely-instant", "showCreatorCard": True}


@router.get("/ping")
async def ai_ping():
    return {"ok": True, "service": "wavely-ai-v4.4", "ts": int(time.time())}


@router.post("/chat")
async def ai_chat(req: ChatRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt is required.")

    if is_creator_query(prompt):
        return _creator_reply_payload(prompt)

    msgs = list(req.history or [])
    if not msgs or (msgs[-1].get("content") or "").strip() != prompt:
        msgs.append({"role": "user", "content": prompt})

    try:
        reply, provider = await asyncio.to_thread(run_free_llm_chain, msgs, req.mode, WAVELY_SYSTEM_PROMPT)
        return {"reply": reply, "provider": provider, "showCreatorCard": False}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=str(exc))


@router.post("/chat-stream")
async def ai_chat_stream(req: ChatRequest):
    """Real-time Server-Sent Events streaming for millisecond-feel replies."""
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt is required.")

    if is_creator_query(prompt):
        data = _creator_reply_payload(prompt)
        def instant_gen():
            yield f"data: {json.dumps({'delta': data['reply'], 'showCreatorCard': True, 'done': True})}\n\n"
        return StreamingResponse(instant_gen(), media_type="text/event-stream")

    msgs = list(req.history or [])
    if not msgs or (msgs[-1].get("content") or "").strip() != prompt:
        msgs.append({"role": "user", "content": prompt})

    wants_sinhala = is_sinhala_or_singlish(prompt, msgs[:-1])

    def event_stream():
        stream_iter = None
        # Fast English -> Groq streaming (~200ms TTFT!), Sinhala/Pro -> Gemini REST streaming (~350ms TTFT!)
        if req.mode == "fast" and not wants_sinhala:
            stream_iter = _stream_groq_sse(msgs, WAVELY_SYSTEM_PROMPT)
            if stream_iter is None:
                stream_iter = _stream_gemini_sse(msgs, req.mode, WAVELY_SYSTEM_PROMPT)
        else:
            stream_iter = _stream_gemini_sse(msgs, req.mode, WAVELY_SYSTEM_PROMPT)

        yielded_any = False
        if stream_iter is not None:
            for chunk in stream_iter:
                if chunk:
                    yielded_any = True
                    yield f"data: {json.dumps({'delta': chunk})}\n\n"

        if not yielded_any:
            try:
                reply, _ = run_free_llm_chain(msgs, req.mode, WAVELY_SYSTEM_PROMPT)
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


def _generate_flux_image_bytes(prompt: str, width: int = 1024, height: int = 1024, seed: Optional[int] = None) -> tuple[bytes, str]:
    hf_key = (os.getenv("HF_API_KEY") or os.getenv("HUGGINGFACE_API_KEY") or "").strip()
    if hf_key:
        for hf_model in ("black-forest-labs/FLUX.1-schnell", "stabilityai/stable-diffusion-xl-base-1.0"):
            try:
                img_bytes = _http_bytes(
                    f"https://router.huggingface.co/hf-inference/models/{hf_model}",
                    payload={"inputs": prompt, "parameters": {"width": width, "height": height}},
                    headers={"Authorization": f"Bearer {hf_key}", "Accept": "image/jpeg"},
                    timeout=55,
                )
                if img_bytes and len(img_bytes) > 5000:
                    return img_bytes, f"huggingface:{hf_model.split('/')[-1]}"
            except Exception:
                continue

    # $0 Unlimited Fallback: Pollinations.ai Flux HD
    s = seed if seed is not None else int(time.time() * 1000) % 999999
    encoded = urllib.parse.quote(prompt, safe="")
    pol_url = f"https://image.pollinations.ai/prompt/{encoded}?width={width}&height={height}&nologo=true&seed={s}&model=flux"
    img_bytes = _http_bytes(pol_url, timeout=60)
    return img_bytes, "pollinations:flux"


@router.post("/generate-image")
async def ai_generate_image(req: ImageRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Image prompt is required.")
    try:
        w = max(512, min(1280, int(req.width or 1024)))
        h = max(512, min(1280, int(req.height or 1024)))
        img_bytes, provider = await asyncio.to_thread(_generate_flux_image_bytes, prompt, w, h)
        if upload_bytes_to_r2:
            url = await asyncio.to_thread(upload_bytes_to_r2, img_bytes, "wavely_ai_photo.jpg", "image/jpeg", "ai_media")
            if url:
                return {"imageUrl": url, "provider": provider}
        b64 = base64.b64encode(img_bytes).decode("ascii")
        return {"imageUrl": f"data:image/jpeg;base64,{b64}", "provider": provider}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Image generation failed: {exc}")


def _render_ai_video_sync(prompt: str) -> tuple[bytes, str]:
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("FFmpeg not installed on server")

    tmp_dir = tempfile.mkdtemp(prefix="wavely_vid_")
    try:
        scene_prompts = [
            f"{prompt}, cinematic establishing wide shot, ultra detailed, 8k, dramatic lighting",
            f"{prompt}, dynamic close-up action shot, vibrant colors, cinematic depth of field",
            f"{prompt}, epic finale angle, glowing atmosphere, film grain, 8k",
        ]
        clip_paths = []
        base_seed = int(time.time()) % 100000
        for idx, sp in enumerate(scene_prompts):
            img_bytes, _ = _generate_flux_image_bytes(sp, 768, 768, seed=base_seed + idx * 17)
            img_path = os.path.join(tmp_dir, f"scene_{idx}.jpg")
            with open(img_path, "wb") as f:
                f.write(img_bytes)

            clip_path = os.path.join(tmp_dir, f"clip_{idx}.mp4")
            zoom_expr = (
                "min(zoom+0.0022,1.18)" if idx % 2 == 0 else "if(lte(zoom,1.0),1.18,max(1.001,zoom-0.0022))"
            )
            cmd = [
                ffmpeg_bin, "-y",
                "-loop", "1", "-i", img_path,
                "-vf", f"scale=768:768,zoompan=z='{zoom_expr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=65:s=720x720:fps=25,format=yuv420p",
                "-t", "2.6",
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-movflags", "+faststart",
                clip_path,
            ]
            subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=45)
            clip_paths.append(clip_path)

        concat_file = os.path.join(tmp_dir, "list.txt")
        with open(concat_file, "w", encoding="utf-8") as f:
            for cp in clip_paths:
                f.write(f"file '{cp}'\n")

        out_mp4 = os.path.join(tmp_dir, "wavely_reel.mp4")
        subprocess.run(
            [
                ffmpeg_bin, "-y", "-f", "concat", "-safe", "0", "-i", concat_file,
                "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p",
                "-movflags", "+faststart", out_mp4,
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=45,
        )
        with open(out_mp4, "rb") as f:
            return f.read(), "wavely-flux-ffmpeg-reel"
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


@router.post("/generate-video")
async def ai_generate_video(req: VideoRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Video prompt is required.")
    try:
        mp4_bytes, provider = await asyncio.to_thread(_render_ai_video_sync, prompt)
        if upload_bytes_to_r2:
            url = await asyncio.to_thread(upload_bytes_to_r2, mp4_bytes, "wavely_ai_video.mp4", "video/mp4", "ai_media")
            if url:
                return {"videoUrl": url, "provider": provider}
        b64 = base64.b64encode(mp4_bytes).decode("ascii")
        return {"videoUrl": f"data:video/mp4;base64,{b64}", "provider": provider}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Video generation failed: {exc}")


ZIP_SYSTEM_PROMPT = """You are Wavely AI Pro Code Architect created by Januzz.
Generate a COMPLETE, production-ready, runnable software project matching the user's request.
Return ONLY valid JSON (no markdown fences, no extra prose outside JSON) with this EXACT schema:
{
  "project_name": "short-kebab-case-name",
  "summary": "Brief friendly summary in the user's language (Sinhala Unicode if Singlish/Sinhala, English if English).",
  "files": [
    {"path": "index.html", "content": "...complete file code..."},
    {"path": "styles.css", "content": "..."},
    {"path": "app.js", "content": "..."},
    {"path": "README.md", "content": "..."}
  ]
}
Include 2 to 8 clean, complete, bug-free files with zero placeholders or TODOs."""


def _extract_json_block(raw: str) -> Dict[str, Any]:
    s = (raw or "").strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", s)
    if fence:
        s = fence.group(1).strip()
    start = s.find("{")
    end = s.rfind("}")
    if start != -1 and end != -1 and end > start:
        s = s[start : end + 1]
    return json.loads(s)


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
        )
        spec = _extract_json_block(raw)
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
            "summary": str(spec.get("summary") or f"Built {len(file_list)} files inside {zip_filename}!"),
            "provider": provider,
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Code ZIP build failed: {exc}")
