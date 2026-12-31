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
7. **CRITICAL SINGLISH -> PURE EVERYDAY SRI LANKAN SPOKEN SINHALA RULE**: Whenever the user writes in **Singlish** (e.g., "mkd wenne", "kohomada", "mata udawwak one", "meka kiyala denna") OR **Sinhala**, ALWAYS reply in **100% pure, natural, everyday spoken Sri Lankan Sinhala Unicode** (අපි එදිනෙදා යාළුවෝ එක්ක කතා බහ කරන පිරිසිදු, ලස්සන සිංහලෙන්):
   - Use natural spoken forms: "ඔයාට", "මම කියලා දෙන්නම්", "ඒක ගොඩක් ලේසියි", "මෙහෙම කරන්න", "හරිම සුපිරි", "පොඩ්ඩක් බලන්න" — NEVER stiff textbook/translated Sinhala like "ඔබට කෙසේද", "මෙම ක්‍රියාවලිය සිදු කිරීමට", or awkward literal translations.
   - Keep Sinhala spelling, grammar, and verb endings (කරනවා, තියෙනවා, පුළුවන්, වෙන්නේ) 100% natural, clear, and accurate.
   - NEVER reply in Singlish and NEVER repeat words.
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

    if groq_key:
        if image_b64:
            # Groq Native Multimodal Vision (Llama-4-Scout 17B) — fast & accurate on uploaded photos!
            groq_vision_models = ["meta-llama/llama-4-scout-17b-16e-instruct"]
            tasks.append(lambda gm=groq_vision_models: _try_openai_compatible(
                "https://api.groq.com/openai/v1/chat/completions",
                groq_key, gm, messages, system_prompt, "groq-vision",
                timeout=timeout, max_tokens=max_toks, json_mode=False,
                image_b64=image_b64, image_mime=image_mime,
            ))
        else:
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

    # Final fallback (text-only: skip if image_b64 is present so it never hallucinates blind!)
    if not image_b64:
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
    liveMode: Optional[bool] = False
    language: Optional[str] = "si"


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

    sys_prompt = WAVELY_SYSTEM_PROMPT
    if req.liveMode:
        if str(req.language or "si").lower().startswith("si"):
            sys_prompt = (
                "You are Wavely AI in Live Voice conversation mode. "
                "Respond in warm, natural, fluent spoken Sri Lankan Sinhala (සිංහල). "
                "Keep your reply concise (1 to 3 short spoken sentences), friendly, and direct — "
                "NO markdown, NO bullet points, NO asterisks, NO emojis, so it reads aloud smoothly like a real human voice."
            )
        else:
            sys_prompt = (
                "You are Wavely AI in Live Voice conversation mode. "
                "Respond in warm, natural, fluent spoken English. "
                "Keep your reply concise (1 to 3 short spoken sentences), friendly, and direct — "
                "NO markdown, NO bullet points, NO asterisks, NO emojis."
            )
    try:
        reply, provider = await asyncio.to_thread(
            run_free_llm_chain, msgs, "fast" if req.liveMode else req.mode, sys_prompt, False, req.imageBase64, req.imageMime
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


def _translate_visual_prompt_to_english(prompt: str, ref_b64: Optional[str] = None, ref_mime: str = "image/jpeg") -> str:
    """Translates Sinhala/Singlish (or combines reference photo + edit instruction) into a 100% accurate English visual prompt in ~1-2s."""
    text = (prompt or "").strip()
    if not text:
        return "cinematic ultra detailed photograph, natural lighting, 8k"

    # If user uploaded a reference photo + edit/generation prompt, use ONE fast Gemini Vision call!
    if ref_b64:
        try:
            en, _ = run_free_llm_chain(
                [{
                    "role": "user",
                    "content": (
                        f"User request: {text}\n\n"
                        "Look closely at the person, clothing, pose, and background in this attached photo. "
                        "Write ONE ultra-accurate, vivid English image-generation prompt that preserves the EXACT person "
                        "(exact face shape, eyes, beard/hairstyle, skin tone, age, gender, pose, and setting) while "
                        "applying the user's requested edit or scene 100% faithfully. "
                        "Return ONLY the English image prompt, nothing else."
                    ),
                }],
                mode="fast",
                system_prompt="You are an expert photorealistic prompt engineer. Output ONLY a single crisp English visual prompt (max 85 words), no intro, no quotes.",
                image_b64=ref_b64,
                image_mime=ref_mime,
            )
            en = (en or "").strip().strip('"')
            if en and len(en) > 12:
                return en
        except Exception:
            pass

    if not (SINHALA_UNICODE_RX.search(text) or SINGLISH_HINTS.search(text)):
        return text

    try:
        en, _ = run_free_llm_chain(
            [{"role": "user", "content": text}],
            mode="fast",
            system_prompt=(
                "Translate this Sinhala or Singlish photo/video request into a 100% accurate, vivid, photorealistic English visual prompt. "
                "Keep every single requested subject, action, weather, location, clothing, and mood exact. "
                "If Sri Lankan context fits naturally, depict authentic natural people and scenery. "
                "Return ONLY the English prompt (max 70 words), nothing else."
            ),
        )
        en = (en or "").strip().strip('"')
        if en and len(en) > 3:
            return en
    except Exception:
        pass
    return text


def _apply_wavely_image_watermark(img_bytes: bytes, trim_bottom_pct: float = 0.0) -> bytes:
    """Bakes ONLY a small subtle Wavely logo in the bottom-right corner via fast FFmpeg (<0.4s)."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin or not WAVELY_LOGO_PATH.exists():
        return img_bytes

    tmp_dir = tempfile.mkdtemp(prefix="wavely_wm_")
    try:
        src_path = os.path.join(tmp_dir, "in.img")
        out_path = os.path.join(tmp_dir, "out.jpg")
        with open(src_path, "wb") as f:
            f.write(img_bytes)

        crop_f = f"crop=iw:ih*{1.0 - trim_bottom_pct:.3f}:0:0," if trim_bottom_pct > 0 else ""
        fc = (
            f"[0:v]{crop_f}scale=trunc(iw/2)*2:trunc(ih/2)*2[base];"
            f"[1:v]scale=44:44,format=rgba,colorchannelmixer=aa=0.88[logo];"
            f"[base][logo]overlay=W-w-14:H-h-14"
        )
        subprocess.run(
            [
                ffmpeg_bin, "-y", "-threads", "1", "-filter_threads", "1",
                "-i", src_path,
                "-i", str(WAVELY_LOGO_PATH),
                "-filter_complex", fc,
                "-frames:v", "1",
                "-q:v", "3",
                out_path,
            ],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=12,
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
    timeout: int = 14,
) -> Optional[tuple[bytes, str]]:
    api_key = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
    if not api_key:
        return None
    headers = {
        "Content-Type": "application/json",
        "x-goog-api-key": api_key,
        "User-Agent": "Wavely-AI/4.9",
    }
    if ref_b64:
        raw_b64, det_mime = _strip_data_url_b64(ref_b64)
        parts: List[Dict[str, Any]] = [
            {"inline_data": {"mime_type": ref_mime or det_mime, "data": raw_b64}},
            {
                "text": (
                    "Edit or recreate this exact person's photo preserving their 100% identical face shape, facial features, "
                    "hair, skin tone, and identity. Apply this request faithfully: "
                    f"{en_prompt}. Do NOT add any watermarks or third-party logos."
                )
            },
        ]
    else:
        parts = [{"text": f"Generate a photorealistic, ultra-detailed image: {en_prompt}. No watermarks or logos."}]

    try:
        url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image:generateContent"
        payload = {"contents": [{"parts": parts}], "generationConfig": {"responseModalities": ["IMAGE", "TEXT"]}}
        res = _http_json(url, payload, headers, timeout=timeout)
        cands = res.get("candidates") or []
        if cands:
            for part in (cands[0].get("content") or {}).get("parts") or []:
                inline = part.get("inlineData") or part.get("inline_data")
                if inline and inline.get("data"):
                    img_bytes = base64.b64decode(inline["data"])
                    if len(img_bytes) > 5000:
                        return img_bytes, "gemini:2.5-flash-image"
    except Exception:
        return None
    return None


def _translate_edit_instruction_to_english(prompt: str) -> str:
    """Translates a Sinhala/Singlish photo edit request into a crisp English pixel-editing command."""
    text = (prompt or "").strip()
    if not text:
        return "Enhance photo quality naturally while keeping the exact same person, face, pose, and background unchanged."
    if not (SINHALA_UNICODE_RX.search(text) or SINGLISH_HINTS.search(text)):
        return f"{text}. Keep the exact same person, face, hair, pose, hands, and background completely unchanged."
    try:
        en, _ = run_free_llm_chain(
            [{"role": "user", "content": text}],
            mode="fast",
            system_prompt=(
                "Translate this Sinhala or Singlish photo-editing instruction into ONE clear, direct English image-editing command "
                "for an image-to-image model (like Qwen-Image-Edit / FLUX Kontext). "
                "Specify exact color/clothing/object changes requested and end with: "
                "'Keep the exact same person, face, hair, beard, pose, hands, and background completely unchanged.' "
                "Return ONLY the English edit command (max 55 words), nothing else."
            ),
        )
        en = (en or "").strip().strip('"')
        if en and len(en) > 8:
            return en
    except Exception:
        pass
    return f"{text}. Keep the exact same person, face, pose, and background completely unchanged."


def _try_hf_image_edit(
    edit_prompt: str,
    ref_b64: str,
    ref_mime: str = "image/jpeg",
    timeout: int = 28,
) -> Optional[tuple[bytes, str]]:
    """
    Real pixel-preserving Image-to-Image Photo Editing via Hugging Face Inference Providers:
      1. fal-ai/qwen-image-edit (best open photo edit model)
      2. fal-ai/flux-pro/kontext (FLUX Kontext pixel edit)
      3. hf-inference black-forest-labs/FLUX.1-Kontext-dev
    """
    hf_key = (os.getenv("HF_API_KEY") or os.getenv("HUGGINGFACE_API_KEY") or "").strip()
    if not hf_key or not ref_b64:
        return None
    raw_b64, mime = _strip_data_url_b64(ref_b64)
    mime = ref_mime or mime or "image/jpeg"
    data_uri = f"data:{mime};base64,{raw_b64}"

    # 1 & 2: fal-ai router endpoints (return JSON with images[0].url or raw image bytes)
    for model_path, label in (
        ("fal-ai/fal-ai/qwen-image-edit", "hf-edit:qwen-image-edit"),
        ("fal-ai/fal-ai/flux-pro/kontext", "hf-edit:flux-kontext"),
    ):
        try:
            url = f"https://router.huggingface.co/{model_path}"
            body = json.dumps({
                "prompt": edit_prompt,
                "image_url": data_uri,
                "num_images": 1,
                "output_format": "jpeg",
            }).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=body,
                headers={
                    "Authorization": f"Bearer {hf_key}",
                    "Content-Type": "application/json",
                    "Accept": "application/json, image/jpeg, image/png",
                    "User-Agent": "Wavely-AI/5.1",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                ctype = (resp.headers.get("Content-Type") or "").lower()
                raw = resp.read()
                if ctype.startswith("image/") and len(raw) > 4000:
                    return raw, label
                if raw:
                    parsed = json.loads(raw.decode("utf-8", errors="ignore"))
                    img_url = None
                    if isinstance(parsed.get("images"), list) and parsed["images"]:
                        first = parsed["images"][0]
                        img_url = first.get("url") if isinstance(first, dict) else (first if isinstance(first, str) else None)
                    elif isinstance(parsed.get("image"), dict):
                        img_url = parsed["image"].get("url")
                    elif isinstance(parsed.get("url"), str):
                        img_url = parsed["url"]
                    if img_url:
                        if img_url.startswith("data:image/"):
                            ib64, _ = _strip_data_url_b64(img_url)
                            img_b = base64.b64decode(ib64)
                        else:
                            img_b = _http_bytes(img_url, timeout=16)
                        if img_b and len(img_b) > 4000:
                            return img_b, label
        except Exception:
            continue

    # 3: hf-inference direct FLUX.1-Kontext-dev
    try:
        img_bytes = _http_bytes(
            "https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-Kontext-dev",
            payload={"inputs": raw_b64, "parameters": {"prompt": edit_prompt}},
            headers={"Authorization": f"Bearer {hf_key}", "Accept": "image/jpeg"},
            timeout=timeout,
        )
        if img_bytes and len(img_bytes) > 5000 and not img_bytes[:15].lstrip().startswith(b"<"):
            return img_bytes, "hf-edit:flux-kontext-dev"
    except Exception:
        pass
    return None


def _try_hf_image(en_prompt: str, width: int = 768, height: int = 768, timeout: int = 16) -> Optional[tuple[bytes, str]]:
    hf_key = (os.getenv("HF_API_KEY") or os.getenv("HUGGINGFACE_API_KEY") or "").strip()
    if not hf_key:
        return None
    for hf_model in ("black-forest-labs/FLUX.1-schnell", "stabilityai/stable-diffusion-xl-base-1.0"):
        try:
            img_bytes = _http_bytes(
                f"https://router.huggingface.co/hf-inference/models/{hf_model}",
                payload={"inputs": f"{en_prompt}, photorealistic, sharp focus, no watermark, no logo", "parameters": {"width": width, "height": height}},
                headers={"Authorization": f"Bearer {hf_key}", "Accept": "image/jpeg"},
                timeout=timeout,
            )
            if img_bytes and len(img_bytes) > 5000 and not img_bytes[:15].lstrip().startswith(b"<"):
                return img_bytes, f"huggingface:{hf_model.split('/')[-1]}"
        except Exception:
            continue
    return None


def _try_pollinations_image(en_prompt: str, width: int = 768, height: int = 768, timeout: int = 18) -> Optional[tuple[bytes, str]]:
    """Fast 3-6s Free API Classic (768x768) with automatic cooldown awareness so it never hits 402."""
    global _LAST_POLLINATIONS_TS
    now_t = time.time()
    wait_left = 46.0 - (now_t - _LAST_POLLINATIONS_TS)
    if wait_left > 12.0:
        return None
    if wait_left > 0:
        time.sleep(wait_left)
    try:
        _LAST_POLLINATIONS_TS = time.time()
        s = int(_LAST_POLLINATIONS_TS * 1000) % 999999
        encoded = urllib.parse.quote(f"{en_prompt}, photorealistic, sharp detail, cinematic lighting", safe="")
        pol_url = f"https://image.pollinations.ai/prompt/{encoded}?width={width}&height={height}&nologo=true&seed={s}"
        img_bytes = _http_bytes(pol_url, timeout=timeout)
        if img_bytes and len(img_bytes) > 5000 and not img_bytes[:15].lstrip().startswith(b"<"):
            return img_bytes, "pollinations:classic"
    except Exception:
        return None
    return None


def _try_ai_horde_image(en_prompt: str, max_wait: int = 26) -> Optional[tuple[bytes, str]]:
    """$0 Unlimited Community GPU fallback — fast 512x512 14-step."""
    try:
        hdrs = {
            "Content-Type": "application/json",
            "apikey": "0000000000",
            "Client-Agent": "WavelyAI:4.9:wavely",
            "User-Agent": "Wavely-AI/4.9",
        }
        submit = _http_json(
            "https://stablehorde.net/api/v2/generate/async",
            {
                "prompt": f"{en_prompt}, masterpiece, photorealistic, sharp focus, no watermark, no logo",
                "params": {"width": 512, "height": 512, "steps": 14, "cfg_scale": 7.0, "n": 1},
                "nsfw": False,
                "censor_nsfw": True,
                "slow_workers": True,
                "trusted_workers": False,
                "r2": True,
            },
            hdrs,
            timeout=10,
        )
        req_id = submit.get("id")
        if not req_id:
            return None
        deadline = time.time() + max_wait
        while time.time() < deadline:
            time.sleep(1.8)
            chk = _http_json(
                f"https://stablehorde.net/api/v2/generate/check/{req_id}",
                None,
                {"Client-Agent": "WavelyAI:4.9:wavely", "User-Agent": "Wavely-AI/4.9"},
                timeout=8,
                method="GET",
            )
            if chk.get("done"):
                st = _http_json(
                    f"https://stablehorde.net/api/v2/generate/status/{req_id}",
                    None,
                    {"Client-Agent": "WavelyAI:4.9:wavely", "User-Agent": "Wavely-AI/4.9"},
                    timeout=10,
                    method="GET",
                )
                gens = st.get("generations") or []
                if gens and gens[0].get("img"):
                    img_val = gens[0]["img"]
                    img_bytes = _http_bytes(img_val, timeout=16) if img_val.startswith("http") else base64.b64decode(img_val)
                    if len(img_bytes) > 4000:
                        return img_bytes, "ai-horde:free-gpu"
                return None
    except Exception:
        return None
    return None


def _generate_free_image_bytes(
    prompt: str,
    width: int = 768,
    height: int = 768,
    ref_b64: Optional[str] = None,
    ref_mime: str = "image/jpeg",
    add_wavely_watermark: bool = True,
) -> tuple[bytes, str]:
    en_prompt = _translate_visual_prompt_to_english(prompt, ref_b64=ref_b64, ref_mime=ref_mime)
    w = min(768, max(512, int(width or 768)))
    h = min(768, max(512, int(height or 768)))

    # If user attached a reference photo, try REAL pixel-preserving photo edit FIRST (HF Qwen-Image-Edit / FLUX Kontext / Gemini)!
    if ref_b64:
        edit_cmd = _translate_edit_instruction_to_english(prompt)
        edit_winner: Optional[tuple[bytes, str]] = None
        epool = concurrent.futures.ThreadPoolExecutor(max_workers=2)
        try:
            efuts = [
                epool.submit(lambda: _try_hf_image_edit(edit_cmd, ref_b64, ref_mime, timeout=26)),
                epool.submit(lambda: _try_gemini_native_image(edit_cmd, ref_b64=ref_b64, ref_mime=ref_mime, timeout=16)),
            ]
            for fut in concurrent.futures.as_completed(efuts, timeout=28):
                try:
                    res = fut.result()
                    if res and res[0] and len(res[0]) > 4000:
                        edit_winner = res
                        break
                except Exception:
                    continue
        except Exception:
            pass
        finally:
            epool.shutdown(wait=False, cancel_futures=True)
        if edit_winner:
            img_b, prov = edit_winner
            if add_wavely_watermark:
                img_b = _apply_wavely_image_watermark(img_b, trim_bottom_pct=0.0)
            return img_b, prov

    # PARALLEL RACE: First fast text-to-image provider to finish wins in 3-8 seconds!
    tasks = [
        lambda: _try_hf_image(en_prompt, w, h, timeout=16),
        lambda: _try_pollinations_image(en_prompt, w, h, timeout=18),
    ]

    winner: Optional[tuple[bytes, str]] = None
    pool = concurrent.futures.ThreadPoolExecutor(max_workers=len(tasks))
    try:
        futs = [pool.submit(fn) for fn in tasks]
        for fut in concurrent.futures.as_completed(futs, timeout=22):
            try:
                res = fut.result()
                if res and res[0] and len(res[0]) > 4000:
                    winner = res
                    break
            except Exception:
                continue
    except Exception:
        pass
    finally:
        pool.shutdown(wait=False, cancel_futures=True)

    # Backup if parallel fast racers didn't return: AI Horde -> Pollinations
    if not winner:
        winner = _try_ai_horde_image(en_prompt, max_wait=24)
    if not winner:
        winner = _try_pollinations_image(en_prompt, w, h, timeout=20)

    if winner:
        img_b, prov = winner
        if add_wavely_watermark:
            trim = 0.08 if "pollinations" in prov else 0.0
            img_b = _apply_wavely_image_watermark(img_b, trim_bottom_pct=trim)
        return img_b, prov

    raise RuntimeError("AI සර්වර් එක දැනට ටිකක් කාර්යබහුලයි — තත්පර කීපයකින් ආපහු try කරන්න!")


class EnhancePromptRequest(BaseModel):
    prompt: str
    referenceImageBase64: Optional[str] = None
    referenceImageMime: Optional[str] = "image/jpeg"


class AnimateImageRequest(BaseModel):
    imageBase64: str
    trimBottom: bool = True


@router.post("/enhance-prompt")
async def ai_enhance_prompt(req: EnhancePromptRequest):
    """Fast 1-2s Sinhala/Singlish/Vision -> 100% accurate English visual prompt."""
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Prompt is required.")
    en = await asyncio.to_thread(
        _translate_visual_prompt_to_english,
        prompt,
        req.referenceImageBase64,
        req.referenceImageMime or "image/jpeg",
    )
    return {"englishPrompt": en}


def _animate_image_bytes_sync(img_bytes: bytes, trim_bottom: bool = True) -> bytes:
    """Ultra-fast ~3s Render-safe FFmpeg cinematic 5s MP4 reel from client-fetched HD keyframe + Wavely logo."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("FFmpeg not installed on server")

    tmp_dir = tempfile.mkdtemp(prefix="wavely_anim_")
    try:
        img_path = os.path.join(tmp_dir, "frame.jpg")
        out_mp4 = os.path.join(tmp_dir, "reel.mp4")
        with open(img_path, "wb") as f:
            f.write(img_bytes)

        trim_pre = "crop=iw:ih*0.92:0:0," if trim_bottom else ""
        if WAVELY_LOGO_PATH.exists():
            fc = (
                f"[0:v]{trim_pre}scale=640:640:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=640:640,"
                "zoompan=z='min(zoom+0.0024,1.22)':x='iw/2-(iw/zoom/2)+sin(on/24)*20':y='ih/2-(ih/zoom/2)':"
                "d=90:s=512x512:fps=18[vid];"
                "[1:v]scale=38:38,format=rgba,colorchannelmixer=aa=0.88[logo];"
                "[vid][logo]overlay=W-w-14:H-h-14,format=yuv420p"
            )
            cmd = [
                ffmpeg_bin, "-y", "-threads", "1", "-filter_threads", "1",
                "-loop", "1", "-i", img_path,
                "-i", str(WAVELY_LOGO_PATH),
                "-filter_complex", fc,
                "-t", "5.0",
                "-c:v", "libx264", "-profile:v", "baseline", "-level", "3.0", "-preset", "ultrafast",
                "-crf", "24", "-movflags", "+faststart",
                out_mp4,
            ]
        else:
            vf = (
                f"{trim_pre}scale=640:640:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=640:640,"
                "zoompan=z='min(zoom+0.0024,1.22)':x='iw/2-(iw/zoom/2)+sin(on/24)*20':y='ih/2-(ih/zoom/2)':"
                "d=90:s=512x512:fps=18,format=yuv420p"
            )
            cmd = [
                ffmpeg_bin, "-y", "-threads", "1", "-filter_threads", "1",
                "-loop", "1", "-i", img_path,
                "-vf", vf,
                "-t", "5.0",
                "-c:v", "libx264", "-profile:v", "baseline", "-level", "3.0", "-preset", "ultrafast",
                "-crf", "24", "-movflags", "+faststart",
                out_mp4,
            ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=30)
        with open(out_mp4, "rb") as f:
            return f.read()
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


@router.post("/animate-image")
async def ai_animate_image(req: AnimateImageRequest):
    """Animates a client-fetched HD image into a 5s cinematic MP4 with ONLY Wavely logo in ~3 seconds."""
    raw_b64, _ = _strip_data_url_b64(req.imageBase64 or "")
    if not raw_b64:
        raise HTTPException(status_code=400, detail="imageBase64 is required.")
    try:
        img_bytes = base64.b64decode(raw_b64)
        mp4_bytes = await asyncio.to_thread(_animate_image_bytes_sync, img_bytes, bool(req.trimBottom))
        if upload_bytes_to_r2:
            try:
                url = await asyncio.to_thread(upload_bytes_to_r2, mp4_bytes, "wavely_ai_video.mp4", "video/mp4", "ai_media")
                if url:
                    return {"videoUrl": url, "provider": "wavely-fast-reel"}
            except Exception:
                pass
        b64 = base64.b64encode(mp4_bytes).decode("ascii")
        return {"videoUrl": f"data:video/mp4;base64,{b64}", "provider": "wavely-fast-reel"}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Video animation failed: {exc}")


@router.post("/edit-image")
async def ai_edit_image(req: ImageRequest):
    """Real pixel-preserving photo edit endpoint (Qwen-Image-Edit / FLUX Kontext / Gemini) with Wavely Logo ONLY."""
    prompt = (req.prompt or "").strip()
    if not prompt or not req.referenceImageBase64:
        raise HTTPException(status_code=400, detail="Both prompt and referenceImageBase64 are required.")
    try:
        edit_cmd = await asyncio.to_thread(_translate_edit_instruction_to_english, prompt)
        def _race_edit():
            epool = concurrent.futures.ThreadPoolExecutor(max_workers=2)
            try:
                efuts = [
                    epool.submit(lambda: _try_hf_image_edit(edit_cmd, req.referenceImageBase64, req.referenceImageMime or "image/jpeg", timeout=26)),
                    epool.submit(lambda: _try_gemini_native_image(edit_cmd, ref_b64=req.referenceImageBase64, ref_mime=req.referenceImageMime or "image/jpeg", timeout=16)),
                ]
                for fut in concurrent.futures.as_completed(efuts, timeout=28):
                    try:
                        res = fut.result()
                        if res and res[0] and len(res[0]) > 4000:
                            return res
                    except Exception:
                        continue
            except Exception:
                pass
            finally:
                epool.shutdown(wait=False, cancel_futures=True)
            return None

        winner = await asyncio.to_thread(_race_edit)
        if not winner:
            raise HTTPException(status_code=503, detail="Pixel-edit providers busy")
        img_bytes, provider = winner
        img_bytes = await asyncio.to_thread(_apply_wavely_image_watermark, img_bytes, 0.0)
        if upload_bytes_to_r2:
            try:
                url = await asyncio.to_thread(upload_bytes_to_r2, img_bytes, "wavely_ai_edit.jpg", "image/jpeg", "ai_media")
                if url:
                    return {"imageUrl": url, "provider": provider}
            except Exception:
                pass
        b64 = base64.b64encode(img_bytes).decode("ascii")
        return {"imageUrl": f"data:image/jpeg;base64,{b64}", "provider": provider}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Image edit failed: {exc}")


@router.post("/generate-image")
async def ai_generate_image(req: ImageRequest):
    prompt = (req.prompt or "").strip()
    if not prompt:
        raise HTTPException(status_code=400, detail="Image prompt is required.")
    try:
        w = max(512, min(768, int(req.width or 768)))
        h = max(512, min(768, int(req.height or 768)))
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
    """Generates 1 crisp HD keyframe (3-7s) + ultra-fast FFmpeg cinematic 5s MP4 (~3s) with ONLY subtle Wavely logo bottom-right."""
    ffmpeg_bin = shutil.which("ffmpeg")
    if not ffmpeg_bin:
        raise RuntimeError("FFmpeg not installed on server")

    tmp_dir = tempfile.mkdtemp(prefix="wavely_vid_")
    try:
        img_bytes, img_prov = _generate_free_image_bytes(
            f"{prompt}, cinematic wide film still, ultra detailed, vivid realistic lighting",
            768, 768,
            ref_b64=ref_b64, ref_mime=ref_mime,
            add_wavely_watermark=False,
        )
        img_path = os.path.join(tmp_dir, "keyframe.jpg")
        with open(img_path, "wb") as f:
            f.write(img_bytes)

        out_mp4 = os.path.join(tmp_dir, "wavely_reel.mp4")
        trim_pre = "crop=iw:ih*0.92:0:0," if "pollinations" in img_prov else ""

        if WAVELY_LOGO_PATH.exists():
            fc = (
                f"[0:v]{trim_pre}scale=720:720:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=720:720,"
                "zoompan=z='min(zoom+0.0024,1.22)':x='iw/2-(iw/zoom/2)+sin(on/24)*22':y='ih/2-(ih/zoom/2)':"
                "d=90:s=540x540:fps=18[vid];"
                "[1:v]scale=38:38,format=rgba,colorchannelmixer=aa=0.88[logo];"
                "[vid][logo]overlay=W-w-14:H-h-14,format=yuv420p"
            )
            cmd = [
                ffmpeg_bin, "-y", "-threads", "1", "-filter_threads", "1",
                "-loop", "1", "-i", img_path,
                "-i", str(WAVELY_LOGO_PATH),
                "-filter_complex", fc,
                "-t", "5.0",
                "-c:v", "libx264", "-profile:v", "baseline", "-level", "3.0", "-preset", "ultrafast",
                "-crf", "24", "-movflags", "+faststart",
                out_mp4,
            ]
        else:
            vf = (
                f"{trim_pre}scale=720:720:force_original_aspect_ratio=increase:flags=fast_bilinear,crop=720:720,"
                "zoompan=z='min(zoom+0.0024,1.22)':x='iw/2-(iw/zoom/2)+sin(on/24)*22':y='ih/2-(ih/zoom/2)':"
                "d=90:s=540x540:fps=18,format=yuv420p"
            )
            cmd = [
                ffmpeg_bin, "-y", "-threads", "1", "-filter_threads", "1",
                "-loop", "1", "-i", img_path,
                "-vf", vf,
                "-t", "5.0",
                "-c:v", "libx264", "-profile:v", "baseline", "-level", "3.0", "-preset", "ultrafast",
                "-crf", "24", "-movflags", "+faststart",
                out_mp4,
            ]
        subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=35)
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


class TranscribeRequest(BaseModel):
    audioBase64: str
    mimeType: Optional[str] = "audio/webm"
    language: Optional[str] = "si"


def _groq_whisper_transcribe(audio_bytes: bytes, mime_type: str = "audio/webm", language: str = "si") -> str:
    groq_key = (os.getenv("GROQ_API_KEY") or "").strip()
    if not groq_key or not audio_bytes:
        return ""
    ext = "mp4" if ("mp4" in mime_type or "m4a" in mime_type) else ("ogg" if "ogg" in mime_type else "webm")
    boundary = "----WavelyWhisperBoundary987654321"
    parts = []
    def add_field(name: str, val: str):
        parts.append(
            f"--{boundary}\r\nContent-Disposition: form-data; name=\"{name}\"\r\n\r\n{val}\r\n".encode("utf-8")
        )
    add_field("model", "whisper-large-v3-turbo")
    if language and language in ("si", "en"):
        add_field("language", language)
    add_field("response_format", "json")
    parts.append(
        f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"voice.{ext}\"\r\nContent-Type: {mime_type}\r\n\r\n".encode("utf-8")
        + audio_bytes
        + b"\r\n"
    )
    parts.append(f"--{boundary}--\r\n".encode("utf-8"))
    body = b"".join(parts)
    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/audio/transcriptions",
        data=body,
        headers={
            "Authorization": f"Bearer {groq_key}",
            "Content-Type": f"multipart/form-data; boundary={boundary}",
            "User-Agent": "Wavely-AI/5.3",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=18) as resp:
        data = json.loads(resp.read().decode("utf-8", errors="ignore"))
        return str(data.get("text") or "").strip()


@router.post("/transcribe")
async def ai_transcribe(req: TranscribeRequest):
    """Fast Groq Whisper voice transcription for Wavely Live Talk (iOS/Android universal support)."""
    raw_b64, mime = _strip_data_url_b64(req.audioBase64 or "")
    if not raw_b64:
        raise HTTPException(status_code=400, detail="audioBase64 is required")
    try:
        audio_bytes = base64.b64decode(raw_b64)
        lang_code = "si" if str(req.language or "").lower().startswith("si") else "en"
        text = await asyncio.to_thread(_groq_whisper_transcribe, audio_bytes, req.mimeType or mime or "audio/webm", lang_code)
        return {"text": text}
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Transcription failed: {exc}")


class TtsRequest(BaseModel):
    text: str
    voice: Optional[str] = "aria"
    rate: Optional[str] = "+0%"


WAVELY_LIVE_VOICES = {
    # 5 Girl Voices (honey-smooth Neural voices)
    "aria": ("en-US-AriaNeural", "female"),
    "jenny": ("en-US-JennyNeural", "female"),
    "sonia": ("en-GB-SoniaNeural", "female"),
    "natasha": ("en-AU-NatashaNeural", "female"),
    "thilini": ("si-LK-ThiliniNeural", "female"),
    # 5 Boy Voices (warm smooth Neural voices)
    "guy": ("en-US-GuyNeural", "male"),
    "christopher": ("en-US-ChristopherNeural", "male"),
    "ryan": ("en-GB-RyanNeural", "male"),
    "william": ("en-AU-WilliamNeural", "male"),
    "sameera": ("si-LK-SameeraNeural", "male"),
}


@router.post("/tts")
async def ai_tts(req: TtsRequest):
    """Synthesizes honey-smooth Neural voice MP3 via edge-tts for Wavely Live Talk (10 curated voices)."""
    raw_text = re.sub(r"```[\s\S]*?```", " ", str(req.text or ""))
    raw_text = re.sub(r"[#*_`~>|\[\]()]", " ", raw_text)
    raw_text = re.sub(r"https?://\S+", "", raw_text)
    raw_text = re.sub(r"\s+", " ", raw_text).strip()[:700]
    if not raw_text:
        raise HTTPException(status_code=400, detail="text is required")

    voice_key = str(req.voice or "aria").strip().lower()
    neural_voice, gender = WAVELY_LIVE_VOICES.get(voice_key, ("en-US-AriaNeural", "female"))

    # If the reply contains Sinhala Unicode script, automatically use the matching gender Sinhala Neural voice
    if SINHALA_UNICODE_RX.search(raw_text) and not neural_voice.startswith("si-LK"):
        neural_voice = "si-LK-ThiliniNeural" if gender == "female" else "si-LK-SameeraNeural"

    def _google_tts_fallback_sync(text_str: str, is_si: bool) -> bytes:
        tl = "si" if is_si else "en"
        words = text_str.split()
        chunks_txt = []
        cur = ""
        for w in words:
            if len(cur) + len(w) + 1 > 175:
                if cur:
                    chunks_txt.append(cur.strip())
                cur = w
            else:
                cur = (cur + " " + w).strip()
        if cur:
            chunks_txt.append(cur.strip())
        out = bytearray()
        for ch in chunks_txt[:5]:
            q = urllib.parse.quote(ch)
            url = f"https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl={tl}&q={q}"
            r = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36"})
            with urllib.request.urlopen(r, timeout=10) as resp:
                out.extend(resp.read())
        return bytes(out)

    # 1. Try Microsoft Edge Neural TTS (10 studio voices)
    try:
        import edge_tts
        rate = str(req.rate or "+0%").strip()
        if not re.match(r"^[+-]\d{1,2}%$", rate):
            rate = "+0%"
        communicate = edge_tts.Communicate(raw_text, neural_voice, rate=rate)
        audio_chunks = bytearray()
        async for chunk in communicate.stream():
            if chunk.get("type") == "audio" and chunk.get("data"):
                audio_chunks.extend(chunk["data"])
        if audio_chunks:
            b64 = base64.b64encode(bytes(audio_chunks)).decode("ascii")
            return {
                "audioBase64": f"data:audio/mpeg;base64,{b64}",
                "voice": voice_key,
                "neuralVoice": neural_voice,
            }
    except Exception:
        pass

    # 2. Bulletproof Google TTS MP3 fallback (works even if edge-tts is unavailable!)
    try:
        is_si = bool(SINHALA_UNICODE_RX.search(raw_text)) or neural_voice.startswith("si-LK")
        mp3_bytes = await asyncio.to_thread(_google_tts_fallback_sync, raw_text, is_si)
        if mp3_bytes:
            b64 = base64.b64encode(mp3_bytes).decode("ascii")
            return {
                "audioBase64": f"data:audio/mpeg;base64,{b64}",
                "voice": voice_key,
                "neuralVoice": "google-tts-" + ("si" if is_si else "en"),
            }
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"TTS failed: {exc}")
    raise HTTPException(status_code=502, detail="TTS unavailable")
