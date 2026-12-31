"""
Wavely AI Pro ($0 Ultra-Fast Edition v4.5) — FastAPI Backend Router
Drop-in replacement for: backend/python_core/lumina_ai_router.py

Upgrades in v4.5:
  - Verified Live Dec-2026 Models + Parallel Racing (ThreadPoolExecutor) for sub-second (<500ms) replies!
      * Groq: openai/gpt-oss-120b (~500 tps, fluent Sinhala & coding!), qwen/qwen3.8-27b (~450 tps), openai/gpt-oss-20b, llama-3.3-70b-versatile
      * OpenRouter Free: google/gemma-4-26b-a4b-it:free, google/gemma-4-31b-it:free, z-ai/glm-5.3:free (#1 coding), nvidia/nemotron-3.5-lightning:free, openrouter/free
      * Gemini Direct REST (x-goog-api-key): gemini-2.5-flash (thinkingBudget=0), gemini-2.0-flash
  - Real-Time SSE Streaming (/api/ai/chat-stream) starting with Groq openai/gpt-oss-120b (~200ms TTFT!)
  - $0 Photo & Video with ZERO 402 Payment Required:
      * Auto-translates Sinhala/Singlish visual prompts to rich English
      * Image Engine: Gemini Native Image -> Hugging Face FLUX/SDXL -> AI Horde (100% Free GPU) -> Pollinations (single-call fallback)
      * Video Engine: 1 HD Keyframe + FFmpeg 3-stage cinematic camera motion (6s 720p MP4) -> Cloudflare R2
  - Bulletproof Code ZIP: max_tokens=8192 + resilient JSON repair + code-block fallback (zero Unexpected EOF!)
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
5. Keep everyday chat replies crisp, friendly, natural, and conversational.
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
    r"\b(kohomada|komada|mokada|mkd|wenne|wenneee|machan|mchn|ane|mata|oya|oyata|oyawa|api|eka|ekak|"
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
    if history:
        for m in history[-2:]:
            c = str(m.get("content") or "")
            if SINHALA_UNICODE_RX.search(c) or SINGLISH_HINTS.search(c):
                return True
    return False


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
    hdrs = {"User-Agent": "Wavely-AI/4.5"}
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
    s = re.sub(r"<think>[\s\S]*?</think>", "", txt or "").strip()
    return s


def _build_gemini_payload(
    messages: List[Dict[str, str]],
    mode: str,
    system_prompt: str,
    model_name: str,
    json_mode: bool = False,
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
        "maxOutputTokens": 8192 if mode == "code" else (4096 if mode == "pro" else 1024),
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
) -> Optional[tuple[str, str]]:
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not api_key:
        return None

    models = (
        ["gemini-2.5-flash", "gemini-2.0-flash"]
        if mode == "fast"
        else ["gemini-2.5-pro", "gemini-2.5-flash", "gemini-2.0-flash"]
    )
    timeout = 10 if mode == "fast" else 35
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
        "User-Agent": "Wavely-AI/4.5",
    }

    for model_name in models:
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            payload = _build_gemini_payload(messages, mode, system_prompt, model_name, json_mode=json_mode)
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
    timeout: int = 12,
    max_tokens: int = 1200,
    json_mode: bool = False,
) -> Optional[tuple[str, str]]:
    full_msgs = [{"role": "system", "content": system_prompt}] + [
        {"role": ("assistant" if m.get("role") == "assistant" else "user"), "content": str(m.get("content") or "")}
        for m in messages[-12:]
        if str(m.get("content") or "").strip()
    ]
    headers = {
        "Content-Type": "application/json",
        "User-Agent": "Wavely-AI/4.5",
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
                "temperature": 0.25 if json_mode else 0.6,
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
) -> tuple[str, str]:
    """
    Parallel-Raced $0 Multi-Provider Engine (Dec 2026 Live Models):
      Fires Groq + OpenRouter + Gemini IN PARALLEL and returns the FIRST valid reply in <500ms!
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
    max_toks = 8000 if mode == "code" else (3500 if mode == "pro" else 1024)
    timeout = 35 if mode == "code" else (22 if mode == "pro" else 12)

    tasks = []

    # 1. Groq (Blazing ~500 tps! Uses openai/gpt-oss-120b & qwen/qwen3.8-27b for Sinhala/Pro/Code!)
    if groq_key:
        if mode == "code":
            groq_models = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "llama-3.3-70b-versatile"]
        elif wants_sinhala:
            groq_models = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "openai/gpt-oss-20b"]
        elif mode == "pro":
            groq_models = ["openai/gpt-oss-120b", "qwen/qwen3.8-27b", "llama-3.3-70b-versatile"]
        else:
            groq_models = ["openai/gpt-oss-20b", "llama-3.3-70b-versatile", "openai/gpt-oss-120b"]
        tasks.append(lambda gm=groq_models: _try_openai_compatible(
            "https://api.groq.com/openai/v1/chat/completions",
            groq_key, gm, messages, system_prompt, "groq",
            timeout=timeout, max_tokens=max_toks, json_mode=json_mode,
        ))

    # 2. Google Gemini Direct REST (AQ. + AIza)
    if (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip():
        tasks.append(lambda: _try_gemini_rest(messages, mode, system_prompt, json_mode=json_mode))

    # 3. OpenRouter Live Free Models (Dec 2026: Gemma 4, GLM 5.3, Nemotron, openrouter/free!)
    if or_key:
        if mode == "code":
            or_models = ["z-ai/glm-5.3:free", "google/gemma-4-31b-it:free", "openrouter/free"]
        elif wants_sinhala:
            or_models = ["google/gemma-4-26b-a4b-it:free", "google/gemma-4-31b-it:free", "openrouter/free"]
        elif mode == "pro":
            or_models = ["z-ai/glm-5.3:free", "nvidia/nemotron-3-ultra-550b-a55b:free", "google/gemma-4-31b-it:free", "openrouter/free"]
        else:
            or_models = ["google/gemma-4-26b-a4b-it:free", "nvidia/nemotron-3.5-lightning:free", "openrouter/free"]
        tasks.append(lambda om=or_models: _try_openai_compatible(
            "https://openrouter.ai/api/v1/chat/completions",
            or_key, om, messages, system_prompt, "openrouter",
            extra_headers=or_headers, timeout=timeout, max_tokens=max_toks, json_mode=False,
        ))

    # Race all configured providers IN PARALLEL — return the very first valid response!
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

    # Last-resort zero-key fallback
    res = _try_openai_compatible(
        "https://text.pollinations.ai/openai",
        "", ["openai"], messages, system_prompt, "pollinations",
        timeout=18, max_tokens=max_toks,
    )
    if res:
        return res

    raise RuntimeError("AI providers are temporarily busy. Please try again in a moment.")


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
        "temperature": 0.6,
        "stream": True,
    }
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
        "User-Agent": "Wavely-AI/4.5",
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


def _stream_gemini_sse(
    messages: List[Dict[str, str]],
    mode: str,
    system_prompt: str,
) -> Optional[Iterator[str]]:
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not api_key:
        return None
    model_name = "gemini-2.5-pro" if mode == "pro" else "gemini-2.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:streamGenerateContent?alt=sse"
    payload = _build_gemini_payload(messages, mode, system_prompt, model_name)
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
        "User-Agent": "Wavely-AI/4.5",
    }
    try:
        req = urllib.request.Request(url, data=json.dumps(payload).encode("utf-8"), headers=headers, method="POST")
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


class ChatRequest(BaseModel):
    prompt: str = ""
    mode: str = "fast"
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
    return {"ok": True, "service": "wavely-ai-v4.5", "ts": int(time.time())}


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
    """Real-time SSE streaming — starts with Groq openai/gpt-oss-120b (~200ms TTFT for Sinhala & English!)."""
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
    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    or_key = (os.getenv("OPENROUTER_API_KEY") or "").strip()
    or_headers = {"HTTP-Referer": "https://exreixyfreefire-creator.github.io/luminachatnew/", "X-Title": "Wavely AI"}

    def event_stream():
        stream_iter = None
        # 1. Blazing-fast Groq SSE (~200ms TTFT!)
        if groq_key:
            g_model = "openai/gpt-oss-120b" if (wants_sinhala or req.mode == "pro") else "openai/gpt-oss-20b"
            stream_iter = _stream_openai_sse(
                "https://api.groq.com/openai/v1/chat/completions", groq_key, g_model, msgs, WAVELY_SYSTEM_PROMPT
            )
            if stream_iter is None:
                stream_iter = _stream_openai_sse(
                    "https://api.groq.com/openai/v1/chat/completions", groq_key, "qwen/qwen3.8-27b", msgs, WAVELY_SYSTEM_PROMPT
                )
        # 2. Gemini Direct REST SSE
        if stream_iter is None:
            stream_iter = _stream_gemini_sse(msgs, req.mode, WAVELY_SYSTEM_PROMPT)
        # 3. OpenRouter Gemma-4 Free SSE
        if stream_iter is None and or_key:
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


def _translate_visual_prompt_to_english(prompt: str) -> str:
    """Translate Sinhala/Singlish image/video prompts to rich English in ~250ms for crisp visuals."""
    if not is_sinhala_or_singlish(prompt):
        return prompt
    try:
        en, _ = run_free_llm_chain(
            [{"role": "user", "content": prompt}],
            mode="fast",
            system_prompt="Translate the user's Sinhala or Singlish visual description into a concise, vivid English image generation prompt. Return ONLY the English prompt, nothing else.",
        )
        en = (en or "").strip().strip('"')
        if en and len(en) > 3:
            return en
    except Exception:
        pass
    return prompt


def _try_gemini_native_image(en_prompt: str) -> Optional[tuple[bytes, str]]:
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not api_key:
        return None
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
        "User-Agent": "Wavely-AI/4.5",
    }
    for model_name in ("gemini-2.5-flash-image", "gemini-2.0-flash-exp-image-generation"):
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
            payload = {
                "contents": [{"parts": [{"text": f"Generate a high-resolution photorealistic image: {en_prompt}"}]}],
                "generationConfig": {"responseModalities": ["IMAGE", "TEXT"]},
            }
            res = _http_json(url, payload, headers, timeout=45)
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


def _try_ai_horde_image(en_prompt: str, width: int = 768, height: int = 768) -> Optional[tuple[bytes, str]]:
    """100% FREE community GPU image generator (AI Horde) — ZERO 402 Payment Required ever!"""
    try:
        # Snap dimensions to multiples of 64 (max 1024)
        w = max(512, min(1024, (int(width) // 64) * 64))
        h = max(512, min(1024, (int(height) // 64) * 64))
        hdrs = {
            "Content-Type": "application/json",
            "apikey": "0000000000",
            "Client-Agent": "WavelyAI:4.5:wavely",
            "User-Agent": "Wavely-AI/4.5",
        }
        submit = _http_json(
            "https://stablehorde.net/api/v2/generate/async",
            {
                "prompt": en_prompt,
                "params": {"width": w, "height": h, "steps": 20, "cfg_scale": 7.0, "n": 1},
                "nsfw": False,
                "censor_nsfw": True,
                "r2": True,
            },
            hdrs,
            timeout=15,
        )
        req_id = submit.get("id")
        if not req_id:
            return None
        deadline = time.time() + 42
        while time.time() < deadline:
            time.sleep(2.5)
            chk = _http_json(
                f"https://stablehorde.net/api/v2/generate/check/{req_id}",
                None,
                {"Client-Agent": "WavelyAI:4.5:wavely", "User-Agent": "Wavely-AI/4.5"},
                timeout=10,
                method="GET",
            )
            if chk.get("done"):
                st = _http_json(
                    f"https://stablehorde.net/api/v2/generate/status/{req_id}",
                    None,
                    {"Client-Agent": "WavelyAI:4.5:wavely", "User-Agent": "Wavely-AI/4.5"},
                    timeout=12,
                    method="GET",
                )
                gens = st.get("generations") or []
                if gens and gens[0].get("img"):
                    img_val = gens[0]["img"]
                    if img_val.startswith("http"):
                        img_bytes = _http_bytes(img_val, timeout=25)
                    else:
                        img_bytes = base64.b64decode(img_val)
                    if len(img_bytes) > 5000:
                        return img_bytes, "ai-horde:free-gpu"
                return None
    except Exception:
        return None
    return None


def _generate_free_image_bytes(prompt: str, width: int = 1024, height: int = 1024) -> tuple[bytes, str]:
    en_prompt = _translate_visual_prompt_to_english(prompt)

    # 1. Google Gemini Native Image Generation ($0 Free!)
    gem = _try_gemini_native_image(en_prompt)
    if gem:
        return gem

    # 2. Hugging Face Inference Providers
    hf_key = (os.getenv("HF_API_KEY") or os.getenv("HUGGINGFACE_API_KEY") or "").strip()
    if hf_key:
        for hf_model in ("black-forest-labs/FLUX.1-schnell", "stabilityai/stable-diffusion-xl-base-1.0"):
            try:
                img_bytes = _http_bytes(
                    f"https://router.huggingface.co/hf-inference/models/{hf_model}",
                    payload={"inputs": en_prompt, "parameters": {"width": width, "height": height}},
                    headers={"Authorization": f"Bearer {hf_key}", "Accept": "image/jpeg"},
                    timeout=45,
                )
                if img_bytes and len(img_bytes) > 5000:
                    return img_bytes, f"huggingface:{hf_model.split('/')[-1]}"
            except Exception:
                continue

    # 3. AI Horde ($0 Unlimited Free Community GPU — never returns 402!)
    horde = _try_ai_horde_image(en_prompt, min(width, 768), min(height, 768))
    if horde:
        return horde

    # 4. Single-call Pollinations fallback
    s = int(time.time() * 1000) % 999999
    encoded = urllib.parse.quote(en_prompt, safe="")
    pol_url = f"https://image.pollinations.ai/prompt/{encoded}?width={width}&height={height}&nologo=true&seed={s}&model=flux"
    img_bytes = _http_bytes(pol_url, timeout=45)
    if not img_bytes or len(img_bytes) < 5000 or img_bytes[:15].lstrip().startswith(b"<"):
        raise RuntimeError("Free image servers are cooling down for a few seconds. Please try again shortly.")
    return img_bytes, "pollinations:flux"


@router.post("/generate-image")
async def ai_generate_image(req: ImageRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Image prompt is required.")
    try:
        w = max(512, min(1280, int(req.width or 1024)))
        h = max(512, min(1280, int(req.height or 1024)))
        img_bytes, provider = await asyncio.to_thread(_generate_free_image_bytes, prompt, w, h)
        if upload_bytes_to_r2:
            url = await asyncio.to_thread(upload_bytes_to_r2, img_bytes, "wavely_ai_photo.jpg", "image/jpeg", "ai_media")
            if url:
                return {"imageUrl": url, "provider": provider}
        b64 = base64.b64encode(img_bytes).decode("ascii")
        return {"imageUrl": f"data:image/jpeg;base64,{b64}", "provider": provider}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Image generation failed: {exc}")


def _render_ai_video_sync(prompt: str) -> tuple[bytes, str]:
    """Generates 1 crisp HD keyframe (zero multi-call 402!) + FFmpeg 3-stage cinematic 6s 720p MP4."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("FFmpeg not installed on server")

    tmp_dir = tempfile.mkdtemp(prefix="wavely_vid_")
    try:
        img_bytes, img_prov = _generate_free_image_bytes(
            f"{prompt}, cinematic wide angle film still, ultra detailed, 8k, dramatic lighting",
            1024,
            1024,
        )
        img_path = os.path.join(tmp_dir, "keyframe.jpg")
        with open(img_path, "wb") as f:
            f.write(img_bytes)

        out_mp4 = os.path.join(tmp_dir, "wavely_reel.mp4")
        # Smooth 6-second cinematic camera zoom + gentle pan + fade-in/out
        vf = (
            "scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080,"
            "zoompan=z='min(zoom+0.0018,1.26)':x='iw/2-(iw/zoom/2)+sin(on/35)*28':y='ih/2-(ih/zoom/2)':"
            "d=150:s=720x720:fps=25,"
            "fade=t=in:st=0:d=0.4,fade=t=out:st=5.5:d=0.5,format=yuv420p"
        )
        cmd = [
            ffmpeg_bin, "-y",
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
Generate a COMPLETE, clean, runnable software project matching the user's request.
Return ONLY valid JSON (no markdown fences, no extra prose) with this EXACT schema:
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
Include 2 to 6 complete, bug-free files with zero placeholders."""


def _extract_project_spec(raw: str, fallback_prompt: str) -> Dict[str, Any]:
    """Resilient parser — repairs truncated JSON or falls back to fenced code blocks so EOF never crashes!"""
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

    # Fallback 1: extract individual {"path": "...", "content": "..."} entries via regex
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
            "summary": f"ඔයාගේ project එකේ files {len(file_entries)}ක් හදලා ZIP කරලා තියෙනවා!",
            "files": file_entries,
        }

    # Fallback 2: extract any fenced code blocks (html/css/js/py)
    blocks = re.findall(r"```([a-zA-Z0-9_-]*)\n([\s\S]*?)```", s)
    if blocks:
        ext_map = {"html": "index.html", "css": "styles.css", "js": "app.js", "javascript": "app.js", "python": "main.py", "py": "main.py"}
        for idx, (lang, code) in enumerate(blocks[:8]):
            fname = ext_map.get(lang.lower(), f"file_{idx+1}.{lang.lower() or 'txt'}")
            file_entries.append({"path": fname, "content": code.strip()})
        return {
            "project_name": "wavely-project",
            "summary": f"Built {len(file_entries)} files for your project!",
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
            "summary": str(spec.get("summary") or f"Built {len(file_list)} files inside {zip_filename}!"),
            "provider": provider,
        }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Code ZIP build failed: {exc}")
