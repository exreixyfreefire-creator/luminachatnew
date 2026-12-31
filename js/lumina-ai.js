/* ==========================================================================
   WAVELY AI PRO ($0 SUITE) — js/lumina-ai.js (v5.0)
   Complete drop-in replacement for Wavely AI:
   - Liquid Glass Prism UI + Mode Pills (Chat | Pro | Photo | Video | Code ZIP)
   - Smooth Left-to-Right Fade-In Text Reveal (zero clunky typewriter cursor)
   - Built-in Voice Typing (Sinhala si-LK & English en-US)
   - Strict Branding: "Wavely AI" created by "Januzz" + Wavely DM & WhatsApp (0762901453) buttons
   - Exact Language Matching + Singlish -> Sinhala Unicode Script
   - $0 Multi-Provider Backend + Instant Client Fallback (Pollinations + Pure-JS ZIP Builder)
   - In-Chat @ai Mention Handler for ALL DMs & Groups (Q&A, Photo, Video, Creator Card)
   ========================================================================== */

(() => {
  if (window.LuminaAI) return;

  const API_BASE = "https://luminachatnew.onrender.com";
  const JANUZZ_PHONE = "0762901453";
  const JANUZZ_WA_URL = "https://wa.me/94762901453";

  const DAILY_LIMITS = {
    fast: 9999,
    pro: 8,
    photo: 5,
    video: 5,
    code: 4,
  };

  const SYSTEM_PROMPT = `You are Wavely AI, the warm, caring, super-friendly best-friend AI assistant built exclusively for the Wavely app by Januzz.
Rules:
1. Always identify yourself as "Wavely AI", created by "Januzz". Never claim to be ChatGPT, Gemini, Claude, or any other AI.
2. Talk like a smart, supportive best friend (warm, empathetic, helpful, using natural emojis ✨😊🔥 where fitting) and give rich, clear, detailed explanations and practical advice like ChatGPT.
3. Reply in the EXACT language the user uses (Sinhala -> Sinhala, English -> English, Tamil -> Tamil).
4. CRITICAL SINGLISH RULE: Whenever the user writes in Sinhala OR Singlish (e.g. "kohomada", "mata udaw karanna", "mkd wenne"), ALWAYS reply in pure, natural, everyday spoken Sri Lankan Sinhala Unicode (එදිනෙදා කතා බහ කරන පිරිසිදු සිංහලෙන්) — NEVER reply in Singlish or stiff robotic Sinhala.`;

  const CREATOR_RX = /(who\s+(made|created|built|developed|owns)\s+(you|wavely|this)|who\s+are\s+you|your\s+(creator|developer|maker|owner)|kawda\s+oya(wa)?\s+(haduwe|hadala|nirmanaya)|kawda\s+oya|oya\s+kawda|oyawa\s+haduwe|කවුද\s+ඔයා|කවුද\s+ඔයාව|ඔයාව\s+හැදුවේ|ඔයා\s+කවුද|හැදුවේ\s+කවුද|januzz|ජනූස්)/i;
  const SINGLISH_RX = /\b(kohomada|oyata|oyawa|mata|mama|api|ape|eka|ekak|hadala|denna|kiyanna|karanna|kawda|mokakda|koheda|aiye|malli|machan|mage|newei|ow|naha|na|puluwanda|kiyala|haduwe|wada|karanne|lankawe|sinhala|lassana|hoda|hodai|supiri)\b/i;

  function getActiveUid() {
    return (
      window.LuminaFirebase?.profile?.uid ||
      window.firebase?.auth?.()?.currentUser?.uid ||
      localStorage.getItem("lumina_last_uid") ||
      "guest"
    );
  }
  function isAdminUser() {
    const email = String(window.LuminaFirebase?.profile?.email || window.firebase?.auth?.()?.currentUser?.email || "").toLowerCase();
    return email === "rajithathejan21@gmail.com" || email.startsWith("exreixyfreefire");
  }
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function getQuotaState() {
    const key = `wavely_ai_quota_${getActiveUid()}_${todayKey()}`;
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || "{}");
      return { fast: 0, pro: 0, photo: 0, video: 0, code: 0, ...parsed };
    } catch {
      return { fast: 0, pro: 0, photo: 0, video: 0, code: 0 };
    }
  }
  function consumeQuota(mode) {
    if (isAdminUser() || mode === "fast") return true;
    const q = getQuotaState();
    const limit = DAILY_LIMITS[mode] ?? 5;
    if ((q[mode] || 0) >= limit) return false;
    q[mode] = (q[mode] || 0) + 1;
    try {
      localStorage.setItem(`wavely_ai_quota_${getActiveUid()}_${todayKey()}`, JSON.stringify(q));
    } catch {}
    updateQuotaBadge();
    return true;
  }
  function refundQuota(mode) {
    if (isAdminUser() || mode === "fast") return;
    const q = getQuotaState();
    if ((q[mode] || 0) > 0) {
      q[mode] = q[mode] - 1;
      try {
        localStorage.setItem(`wavely_ai_quota_${getActiveUid()}_${todayKey()}`, JSON.stringify(q));
      } catch {}
      updateQuotaBadge();
    }
  }
  function getRemainingQuota(mode) {
    if (isAdminUser() || mode === "fast") return "∞";
    const q = getQuotaState();
    const limit = DAILY_LIMITS[mode] ?? 5;
    return Math.max(0, limit - (q[mode] || 0));
  }

  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function renderMarkdown(md) {
    let s = escapeHtml(md || "");
    const codeTokens = [];
    // Protect fenced code blocks
    s = s.replace(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<pre class="wai-code-block"><div class="wai-code-head"><span>${lang || "code"}</span><button type="button" class="wai-copy-code-btn">Copy</button></div><code>${code.trim()}</code></pre>`);
      return `@@CODEBLK${idx}@@`;
    });
    // Protect inline code
    s = s.replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code class="wai-inline-code">${code}</code>`);
      return `@@CODEBLK${idx}@@`;
    });
    // Markdown links: [Label](https://...)
    const linkTokens = [];
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      const idx = linkTokens.length;
      linkTokens.push(`<a href="${url}" target="_blank" rel="noopener noreferrer" class="wai-link" onclick="event.stopPropagation();">${label} <i class="fa-solid fa-arrow-up-right-from-square" style="font-size:0.72em;opacity:0.85;"></i></a>`);
      return `@@LINKTOK${idx}@@`;
    });
    // Bare URLs (https://, http://, www.)
    s = s.replace(/((?:https?:\/\/|www\.)[^\s<]+)/gi, (rawUrl) => {
      let cleanUrl = rawUrl;
      let trail = "";
      while (/[.,!?;:)\]]$/.test(cleanUrl)) {
        trail = cleanUrl.slice(-1) + trail;
        cleanUrl = cleanUrl.slice(0, -1);
      }
      const href = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`;
      const idx = linkTokens.length;
      linkTokens.push(`<a href="${href}" target="_blank" rel="noopener noreferrer" class="wai-link" onclick="event.stopPropagation();">${cleanUrl}</a>${trail}`);
      return `@@LINKTOK${idx}@@`;
    });
    // Headings
    s = s.replace(/^### (.+)$/gm, `<h4 class="wai-h4">$1</h4>`);
    s = s.replace(/^## (.+)$/gm, `<h3 class="wai-h3">$1</h3>`);
    // Bold & italic
    s = s.replace(/\*\*([^*]+)\*\*/g, `<strong>$1</strong>`);
    s = s.replace(/\*([^*\n]+)\*/g, `<em>$1</em>`);
    // Bullet lists
    s = s.replace(/^- (.+)$/gm, `<div class="wai-li">• $1</div>`);
    // Line breaks
    s = s.replace(/\n/g, "<br>");
    // Restore links & code blocks
    s = s.replace(/@@LINKTOK(\d+)@@/g, (_, i) => linkTokens[Number(i)] || "");
    s = s.replace(/@@CODEBLK(\d+)@@/g, (_, i) => codeTokens[Number(i)] || "");
    return s;
  }

  // ---- Pure-JS Lightweight ZIP Builder (Zero Dependencies, works offline from Render!) ----
  function makeCrc32Table() {
    const tbl = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      tbl[i] = c >>> 0;
    }
    return tbl;
  }
  const CRC_TABLE = makeCrc32Table();
  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function buildZipBlobClient(projectName, files) {
    const enc = new TextEncoder();
    const localParts = [];
    const centralParts = [];
    let offset = 0;
    for (const f of files) {
      const nameBytes = enc.encode(`${projectName}/${String(f.path || "file.txt").replace(/^\/+/, "")}`);
      const dataBytes = enc.encode(String(f.content || ""));
      const crc = crc32(dataBytes);

      const lh = new Uint8Array(30 + nameBytes.length);
      const ldv = new DataView(lh.buffer);
      ldv.setUint32(0, 0x04034b50, true);
      ldv.setUint16(4, 20, true);
      ldv.setUint16(6, 0x0800, true);
      ldv.setUint16(8, 0, true);
      ldv.setUint32(14, crc, true);
      ldv.setUint32(18, dataBytes.length, true);
      ldv.setUint32(22, dataBytes.length, true);
      ldv.setUint16(26, nameBytes.length, true);
      lh.set(nameBytes, 30);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cdv = new DataView(ch.buffer);
      cdv.setUint32(0, 0x02014b50, true);
      cdv.setUint16(4, 20, true);
      cdv.setUint16(6, 20, true);
      cdv.setUint16(8, 0x0800, true);
      cdv.setUint16(10, 0, true);
      cdv.setUint32(16, crc, true);
      cdv.setUint32(20, dataBytes.length, true);
      cdv.setUint32(24, dataBytes.length, true);
      cdv.setUint16(28, nameBytes.length, true);
      cdv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);

      localParts.push(lh, dataBytes);
      centralParts.push(ch);
      offset += lh.length + dataBytes.length;
    }
    const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(8, files.length, true);
    edv.setUint16(10, files.length, true);
    edv.setUint32(12, centralSize, true);
    edv.setUint32(16, offset, true);
    return new Blob([...localParts, ...centralParts, eocd], { type: "application/zip" });
  }

  // ---- Open Januzz's Wavely DM directly ----
  async function openJanuzzWavelyChat() {
    close();
    if (window.LuminaChat?.findUserByPhone) {
      const januzz = await window.LuminaChat.findUserByPhone(JANUZZ_PHONE);
      if (januzz) {
        window.LuminaApp?.switchView?.("messages");
        window.LuminaChat?.sendDirectMessageToUser?.(januzz);
        return;
      }
    }
    window.LuminaApp?.switchView?.("messages");
    window.LuminaToast?.("Search @exjanuzz1 or 0762901453 to chat with Januzz!");
  }
  window.WavelyOpenJanuzzChat = openJanuzzWavelyChat;

  function buildCreatorButtonsHtml() {
    return `
      <div class="wai-creator-card">
        <div class="wai-creator-head">
          <img src="./assets/wavely-logo.png" alt="Wavely" class="wai-creator-ava" />
          <div>
            <div class="wai-creator-title">Januzz • Creator of Wavely AI</div>
            <div class="wai-creator-sub">Direct Wavely Chat &amp; WhatsApp Support</div>
          </div>
        </div>
        <div class="wai-creator-actions">
          <button type="button" class="wai-btn-wavely" onclick="window.WavelyOpenJanuzzChat?.()">
            <i class="fa-solid fa-comment-dots"></i> Chat on Wavely
          </button>
          <a href="${JANUZZ_WA_URL}" target="_blank" rel="noopener noreferrer" class="wai-btn-whatsapp">
            <i class="fa-brands fa-whatsapp"></i> WhatsApp 0762901453
          </a>
        </div>
      </div>
    `;
  }

  // ---- Core AI Callers (Fast Backend + Instant $0 Fallback) ----
  async function fetchWithTimeout(url, opts = {}, ms = 18000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      return await fetch(url, { ...opts, signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async function callAiChat(prompt, mode = "fast", history = [], imageObj = null, extraBody = null) {
    if (!imageObj && CREATOR_RX.test(prompt)) {
      const isSi = /[\u0D80-\u0DFF]/.test(prompt) || SINGLISH_RX.test(prompt);
      return {
        reply: isSi
          ? "මම **Wavely AI** 😊✨ මාව හැදුවේ **Januzz**!\n\nමට ඔයාගේ හොඳම යාළුවා වගේ ඕනෑම ප්‍රශ්නයකට විස්තරාත්මකව උත්තර දෙන්න, ඔයාගේ ෆොටෝ බලලා උදව් කරන්න, HD ෆොටෝ සහ AI වීඩියෝ හදන්න, ඒ වගේම සම්පූර්ණ code projects ZIP file එකක් විදියටම හදලා දෙන්න පුළුවන්. Januzz එක්ක කතා කරන්න පහළ බටන් ඔබන්න!"
          : "I'm **Wavely AI**, created by **Januzz**! 😊✨\n\nI'm here like your best friend to explain anything in detail, analyze your photos, generate HD photos & AI videos, and build full code projects as downloadable ZIPs. Tap below to message Januzz directly!",
        showCreatorCard: true,
        provider: "wavely-instant",
      };
    }

    const payload = { prompt, mode, history: history.slice(-10), uid: getActiveUid(), ...(extraBody || {}) };
    if (imageObj?.base64) {
      payload.imageBase64 = imageObj.base64;
      payload.imageMime = imageObj.mime || "image/jpeg";
    }

    // 1. Primary: Render Gemini-First Multi-Provider Backend
    try {
      const res = await fetchWithTimeout(`${API_BASE}/api/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }, imageObj?.base64 ? 32000 : 18000);
      if (res.ok) {
        const data = await res.json();
        if (data?.reply) return data;
      }
    } catch (_) {}

    // 2. Instant $0 Fallback: Pollinations OpenAI-compatible endpoint
    const msgs = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history.slice(-8).map((m) => ({ role: m.role === "assistant" ? "assistant" : "user", content: m.content || "" })),
      { role: "user", content: prompt },
    ];
    const fbRes = await fetchWithTimeout("https://text.pollinations.ai/openai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "openai", messages: msgs }),
    }, 25000);
    if (!fbRes.ok) throw new Error("AI service busy");
    const fbData = await fbRes.json();
    const reply = (fbData?.choices?.[0]?.message?.content || "").trim();
    if (!reply) throw new Error("Empty response");
    return { reply, showCreatorCard: false, provider: "wavely-fast-cloud" };
  }

  // Keep Render warm so first AI message replies in milliseconds
  function warmUpAiServer() {
    try { fetch(`${API_BASE}/api/ai/ping`, { method: "GET", keepalive: true }).catch(() => {}); } catch (_) {}
  }
  setTimeout(warmUpAiServer, 1200);

  async function callAiChatStream(prompt, mode = "fast", history = [], onDelta = null, imageObj = null) {
    if (!imageObj && CREATOR_RX.test(prompt)) {
      const isSi = /[\u0D80-\u0DFF]/.test(prompt) || SINGLISH_RX.test(prompt);
      const reply = isSi
        ? "මම **Wavely AI** 😊✨ මාව හැදුවේ **Januzz**!\n\nමට ඔයාගේ හොඳම යාළුවා වගේ ඕනෑම ප්‍රශ්නයකට විස්තරාත්මකව උත්තර දෙන්න, ඔයාගේ ෆොටෝ බලලා උදව් කරන්න, HD ෆොටෝ සහ AI වීඩියෝ හදන්න, ඒ වගේම සම්පූර්ණ code projects ZIP file එකක් විදියටම හදලා දෙන්න පුළුවන්. Januzz එක්ක කතා කරන්න පහළ බටන් ඔබන්න!"
        : "I'm **Wavely AI**, created by **Januzz**! 😊✨\n\nI'm here like your best friend to explain anything in detail, analyze your photos, generate HD photos & AI videos, and build full code projects as downloadable ZIPs. Tap below to message Januzz directly!";
      if (onDelta) onDelta(reply);
      return { reply, showCreatorCard: true, provider: "wavely-instant" };
    }

    const payload = { prompt, mode, history: history.slice(-10), uid: getActiveUid() };
    if (imageObj?.base64) {
      payload.imageBase64 = imageObj.base64;
      payload.imageMime = imageObj.mime || "image/jpeg";
    }

    // 1. Primary: Real-time SSE Streaming from Render (Gemini-first!)
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), imageObj?.base64 ? 32000 : 18000);
      const res = await fetch(`${API_BASE}/api/ai/chat-stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (res.ok && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let fullText = "";
        let showCreatorCard = false;
        let buf = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() || "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith("data:")) continue;
            try {
              const evt = JSON.parse(trimmed.slice(5).trim());
              if (evt.showCreatorCard) showCreatorCard = true;
              if (evt.delta) {
                fullText += evt.delta;
                if (onDelta) onDelta(fullText);
              }
            } catch (_) {}
          }
        }
        if (fullText.trim()) {
          return { reply: fullText.trim(), showCreatorCard, provider: "wavely-stream" };
        }
      }
    } catch (_) {}

    // 2. Fallback: Standard /api/ai/chat -> Pollinations
    const res = await callAiChat(prompt, mode, history, imageObj);
    if (onDelta && res?.reply) onDelta(res.reply);
    return res;
  }

  function parseServerErrorText(raw) {
    if (!raw) return "සර්වර් එක දැනට ටිකක් කාර්යබහුලයි";
    try {
      const j = JSON.parse(raw);
      if (j?.detail) return String(j.detail);
    } catch (_) {}
    return String(raw).slice(0, 140);
  }

  async function enhanceVisualPrompt(prompt, refImageObj = null) {
    try {
      const body = { prompt };
      if (refImageObj?.base64) {
        body.referenceImageBase64 = refImageObj.base64;
        body.referenceImageMime = refImageObj.mime || "image/jpeg";
      }
      const res = await fetchWithTimeout(`${API_BASE}/api/ai/enhance-prompt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }, 14000);
      if (res.ok) {
        const data = await res.json();
        if (data?.englishPrompt && data.englishPrompt.trim().length > 3) {
          return data.englishPrompt.trim();
        }
      }
    } catch (_) {}
    return prompt;
  }

  function loadImgFromUrl(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Image decode failed"));
      img.src = src;
    });
  }

  async function bakeWavelyWatermarkOnBlob(blob, trimBottomPct = 0.08, drawLogo = true) {
    const objUrl = URL.createObjectURL(blob);
    try {
      const img = await loadImgFromUrl(objUrl);
      const w = img.naturalWidth || img.width || 768;
      const fullH = img.naturalHeight || img.height || 768;
      const cropH = Math.max(256, Math.round(fullH * (1 - trimBottomPct)));

      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = cropH;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, cropH, 0, 0, w, cropH);

      if (drawLogo) {
        try {
          const logo = await loadImgFromUrl("./assets/wavely-logo.png");
          const sz = Math.max(36, Math.round(Math.min(w, cropH) * 0.062));
          const pad = Math.max(12, Math.round(sz * 0.34));
          const x = w - sz - pad;
          const y = cropH - sz - pad;
          ctx.save();
          ctx.globalAlpha = 0.90;
          ctx.beginPath();
          ctx.arc(x + sz / 2, y + sz / 2, sz / 2, 0, Math.PI * 2);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(logo, x, y, sz, sz);
          ctx.restore();
        } catch (_) {}
      }
      return canvas.toDataURL("image/jpeg", 0.90);
    } finally {
      URL.revokeObjectURL(objUrl);
    }
  }

  async function fetchFastDirectImageBlob(enPrompt) {
    const seed = Math.floor(Math.random() * 999999);
    const fullPrompt = `${enPrompt}, photorealistic, sharp focus, vivid natural lighting`;
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(fullPrompt)}?width=768&height=768&nologo=true&seed=${seed}`;
    const res = await fetchWithTimeout(url, { method: "GET", mode: "cors" }, 24000);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    if (!ct.startsWith("image/")) throw new Error("Non-image response");
    const blob = await res.blob();
    if (!blob || blob.size < 4000) throw new Error("Empty image");
    return blob;
  }

  async function callAiPhoto(prompt, refImageObj = null) {
    // Step 0 (Reference Photo Uploaded): Try REAL pixel-preserving photo edit FIRST (Qwen-Image-Edit / FLUX Kontext / Gemini)!
    if (refImageObj?.base64) {
      try {
        const editRes = await fetchWithTimeout(`${API_BASE}/api/ai/edit-image`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt,
            referenceImageBase64: refImageObj.base64,
            referenceImageMime: refImageObj.mime || "image/jpeg",
          }),
        }, 32000);
        if (editRes.ok) {
          const editData = await editRes.json();
          if (editData?.imageUrl) return editData;
        }
      } catch (_) {}
    }

    // Step 1: 1-2s accurate English prompt (Sinhala/Singlish + Groq Llama-4-Scout / Gemini Vision!)
    const enPrompt = await enhanceVisualPrompt(prompt, refImageObj);

    // Step 2: 3-6s Direct User-IP HD Image (ZERO Render shared-IP 402!) + Canvas Wavely Logo ONLY
    try {
      const blob = await fetchFastDirectImageBlob(enPrompt);
      const dataUrl = await bakeWavelyWatermarkOnBlob(blob, 0.08, true);
      return { imageUrl: dataUrl, provider: "wavely-direct-fast" };
    } catch (_) {}

    // Step 3: Fallback to Render backend (HF / AI Horde) if user IP is in 45s cooldown
    const body = { prompt: enPrompt, width: 768, height: 768 };
    if (refImageObj?.base64) {
      body.referenceImageBase64 = refImageObj.base64;
      body.referenceImageMime = refImageObj.mime || "image/jpeg";
    }
    const res = await fetchWithTimeout(`${API_BASE}/api/ai/generate-image`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }, 50000);
    if (res.ok) {
      const data = await res.json();
      if (data?.imageUrl) return data;
    }
    const errTxt = await res.text().catch(() => "");
    throw new Error(parseServerErrorText(errTxt));
  }

  async function callAiVideo(prompt, refImageObj = null) {
    // Step 1: 1-2s accurate English prompt
    const enPrompt = await enhanceVisualPrompt(prompt, refImageObj);

    // Step 2: 3-6s Direct User-IP HD keyframe -> 3s Render FFmpeg cinematic animate + Wavely Logo ONLY!
    try {
      const blob = await fetchFastDirectImageBlob(`${enPrompt}, cinematic wide film still`);
      const cleanDataUrl = await bakeWavelyWatermarkOnBlob(blob, 0.08, false);
      const animRes = await fetchWithTimeout(`${API_BASE}/api/ai/animate-image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageBase64: cleanDataUrl, trimBottom: false }),
      }, 45000);
      if (animRes.ok) {
        const data = await animRes.json();
        if (data?.videoUrl) return data;
      }
    } catch (_) {}

    // Step 3: Fallback to full Render /api/ai/generate-video
    const body = { prompt: enPrompt };
    if (refImageObj?.base64) {
      body.referenceImageBase64 = refImageObj.base64;
      body.referenceImageMime = refImageObj.mime || "image/jpeg";
    }
    const res = await fetchWithTimeout(`${API_BASE}/api/ai/generate-video`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }, 65000);
    if (res.ok) {
      const data = await res.json();
      if (data?.videoUrl) return data;
    }
    const errTxt = await res.text().catch(() => "");
    throw new Error(parseServerErrorText(errTxt));
  }

  async function callAiBuildZip(prompt) {
    try {
      const res = await fetchWithTimeout(`${API_BASE}/api/ai/build-zip`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, uid: getActiveUid() }),
      }, 65000);
      if (res.ok) {
        const data = await res.json();
        if (data?.zipUrl || data?.zipBase64) {
          return {
            projectName: data.projectName || "wavely-project",
            zipName: data.zipFilename || data.zipName || `${data.projectName || "wavely-project"}.zip`,
            summary: data.summary || `Built ${data.fileCount || 1} files!`,
            files: data.files || [],
            fileCount: data.fileCount || (data.files || []).length,
            zipUrl: data.zipUrl,
            zipBase64: data.zipBase64,
          };
        }
      }
    } catch (_) {}

    // Resilient fallback using fast chat endpoint + safe extractor (never Unexpected EOF!)
    const zipSys = `Generate a complete runnable project. Return ONLY JSON: {"project_name":"kebab-name","summary":"Short summary in user's language","files":[{"path":"index.html","content":"..."}]}`;
    const chatRes = await callAiChat(`${zipSys}\n\nRequest: ${prompt}`, "code", []);
    const raw = String(chatRes?.reply || "");
    let files = [];
    let projectName = "wavely-project";
    let summary = "ඔයාගේ project files ටික ZIP කරලා තියෙනවා!";
    try {
      const st = raw.indexOf("{"), en = raw.lastIndexOf("}");
      if (st !== -1 && en > st) {
        const parsed = JSON.parse(raw.slice(st, en + 1));
        if (parsed.project_name) projectName = String(parsed.project_name).replace(/[^a-zA-Z0-9_-]+/g, "-") || "wavely-project";
        if (parsed.summary) summary = String(parsed.summary);
        if (Array.isArray(parsed.files)) files = parsed.files;
      }
    } catch (_) {}

    if (!files.length) {
      const blkRx = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
      const extMap = { html: "index.html", css: "styles.css", js: "app.js", javascript: "app.js", py: "main.py", python: "main.py" };
      let m, idx = 1;
      while ((m = blkRx.exec(raw)) !== null) {
        const lang = (m[1] || "txt").toLowerCase();
        files.push({ path: extMap[lang] || `file_${idx}.${lang}`, content: (m[2] || "").trim() });
        idx++;
      }
    }
    if (!files.length) {
      files = [{ path: "README.md", content: raw || `# ${projectName}\n\nGenerated by Wavely AI.` }];
    }
    const blob = buildZipBlobClient(projectName, files);
    const blobUrl = URL.createObjectURL(blob);
    return {
      projectName,
      zipName: `${projectName}.zip`,
      summary,
      files: files.map((f) => f.path),
      fileCount: files.length,
      zipUrl: blobUrl,
    };
  }

  // ---- Smooth Left-to-Right Fade-In Reveal Animation ----
  function animateFadeReveal(containerEl, markdownText, onDone) {
    const tokens = String(markdownText || "").split(/(\s+)/);
    containerEl.innerHTML = "";
    let idx = 0;
    const chunkSize = tokens.length > 180 ? 6 : 3;
    const fragWrap = document.createElement("div");
    fragWrap.className = "wai-stream-text";
    containerEl.appendChild(fragWrap);

    function step() {
      if (idx >= tokens.length) {
        containerEl.innerHTML = renderMarkdown(markdownText);
        bindCopyButtons(containerEl);
        if (onDone) onDone();
        return;
      }
      const slice = tokens.slice(idx, idx + chunkSize).join("");
      idx += chunkSize;
      const span = document.createElement("span");
      span.className = "wai-fade-chunk";
      span.textContent = slice;
      fragWrap.appendChild(span);
      scrollChatToBottom();
      setTimeout(step, 22);
    }
    step();
  }

  function bindCopyButtons(scope) {
    scope.querySelectorAll(".wai-copy-code-btn").forEach((btn) => {
      btn.onclick = () => {
        const code = btn.closest(".wai-code-block")?.querySelector("code")?.textContent || "";
        navigator.clipboard?.writeText(code).then(() => {
          btn.textContent = "Copied ✓";
          setTimeout(() => (btn.textContent = "Copy"), 1500);
        }).catch(() => {});
      };
    });
  }

  // ---- State & Persistence ----
  let sessions = [];
  let activeSessionId = null;
  let activeMode = "fast"; // fast | pro | photo | video | code
  let isChatBusy = false;
  let isMediaGenerating = false;
  let pendingPhoto = null; // { base64, mime, dataUrl, thumbUrl }
  let liveSessionActive = false;
  let liveRecognition = null;
  let liveLang = "si-LK";
  let voiceLang = "si-LK"; // si-LK | en-US
  let speechRec = null;
  let isListening = false;

  let activeSessionByMode = { fast: null, pro: null, photo: null, video: null, code: null };

  function sessionsKey() {
    return `wavely_ai_v45_sessions_${getActiveUid()}`;
  }
  function loadSessions() {
    try {
      sessions = JSON.parse(localStorage.getItem(sessionsKey()) || "[]");
      if (!Array.isArray(sessions)) sessions = [];
    } catch {
      sessions = [];
    }
    activeSessionByMode = { fast: null, pro: null, photo: null, video: null, code: null };
    for (const m of ["fast", "pro", "photo", "video", "code"]) {
      const found = sessions.find((x) => (x.mode || "fast") === m);
      if (found) activeSessionByMode[m] = found.id;
    }
    activeSessionId = activeSessionByMode[activeMode] || null;
  }
  function saveSessions() {
    try {
      localStorage.setItem(sessionsKey(), JSON.stringify(sessions.slice(0, 40)));
    } catch {}
  }
  function getActiveSession(forMode = activeMode) {
    const m = forMode || "fast";
    let s = sessions.find((x) => x.id === activeSessionByMode[m] && (x.mode || "fast") === m);
    if (!s) {
      s = sessions.find((x) => (x.mode || "fast") === m);
    }
    if (!s) {
      const modeNames = { fast: "Chat", pro: "Pro Reasoning", photo: "HD Photo Studio", video: "AI Video Studio", code: "Code ZIP Studio" };
      s = { id: `wai_${m}_${Date.now()}`, mode: m, title: modeNames[m] || "New Chat", messages: [], ts: Date.now() };
      sessions.unshift(s);
    }
    activeSessionByMode[m] = s.id;
    activeSessionId = s.id;
    return s;
  }

  // ---- Inject Gorgeous Liquid Glass Styles ----
  const STYLES = `
    @keyframes waiFadeReveal {
      0% { opacity: 0; filter: blur(5px); transform: translateY(4px); }
      100% { opacity: 1; filter: blur(0); transform: translateY(0); }
    }
    @keyframes waiOrbPulse {
      0%, 100% { transform: scale(1); box-shadow: 0 0 24px rgba(0, 224, 168, 0.45), 0 0 48px rgba(56, 189, 248, 0.25); }
      50% { transform: scale(1.06); box-shadow: 0 0 34px rgba(0, 224, 168, 0.7), 0 0 64px rgba(139, 92, 246, 0.35); }
    }
    @keyframes waiMicPulse {
      0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.65); }
      50% { box-shadow: 0 0 0 10px rgba(239, 68, 68, 0); }
    }
    @keyframes waiDotBounce {
      0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
      40% { transform: scale(1); opacity: 1; }
    }
    #lai-overlay {
      position: fixed;
      inset: 0;
      z-index: 9500;
      display: none;
      flex-direction: column;
      background:
        radial-gradient(circle at 18% 12%, rgba(0, 224, 168, 0.14), transparent 42%),
        radial-gradient(circle at 86% 20%, rgba(99, 102, 241, 0.16), transparent 44%),
        radial-gradient(circle at 50% 92%, rgba(56, 189, 248, 0.12), transparent 48%),
        #060b16;
      color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, sans-serif;
      overflow: hidden;
    }
    #lai-overlay.open { display: flex; }
    .wai-topbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: calc(env(safe-area-inset-top, 10px) + 8px) 14px 10px;
      background: rgba(8, 14, 28, 0.72);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      flex-shrink: 0;
    }
    .wai-top-btn {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.07);
      color: #f8fafc;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
    }
    .wai-brand {
      display: flex;
      align-items: center;
      gap: 9px;
      flex: 1;
      min-width: 0;
    }
    .wai-brand-orb {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: linear-gradient(135deg, #00e0a8, #38bdf8, #818cf8);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.9rem;
      color: #04101f;
      box-shadow: 0 0 16px rgba(0, 224, 168, 0.45);
      flex-shrink: 0;
    }
    .wai-brand-title {
      font-weight: 800;
      font-size: 1.02rem;
      letter-spacing: -0.01em;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .wai-pro-pill {
      font-size: 0.65rem;
      font-weight: 800;
      padding: 2px 7px;
      border-radius: 999px;
      background: linear-gradient(135deg, rgba(0, 224, 168, 0.25), rgba(56, 189, 248, 0.28));
      border: 1px solid rgba(0, 224, 168, 0.45);
      color: #5eead4;
      text-transform: uppercase;
    }
    .wai-modes-bar {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      overflow-x: auto;
      scrollbar-width: none;
      flex-shrink: 0;
      background: rgba(8, 14, 28, 0.45);
      border-bottom: 1px solid rgba(255, 255, 255, 0.05);
    }
    .wai-modes-bar::-webkit-scrollbar { display: none; }
    .wai-mode-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 7px 12px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(255, 255, 255, 0.05);
      color: rgba(226, 232, 240, 0.82);
      font-size: 0.78rem;
      font-weight: 700;
      white-space: nowrap;
      cursor: pointer;
      transition: all 0.2s ease;
    }
    .wai-mode-pill.active {
      background: linear-gradient(135deg, rgba(0, 224, 168, 0.28), rgba(56, 189, 248, 0.28));
      border-color: rgba(0, 224, 168, 0.65);
      color: #ffffff;
      box-shadow: 0 4px 16px rgba(0, 224, 168, 0.22);
    }
    .wai-quota-chip {
      margin-left: auto;
      font-size: 0.7rem;
      font-weight: 700;
      color: #94a3b8;
      white-space: nowrap;
      padding: 4px 9px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.05);
    }
    .wai-messages {
      flex: 1;
      overflow-y: auto;
      padding: 18px 14px 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
      -webkit-overflow-scrolling: touch;
    }
    .wai-welcome {
      margin: auto;
      max-width: 440px;
      width: 100%;
      text-align: center;
      padding: 18px 8px;
    }
    .wai-welcome-orb {
      width: 72px;
      height: 72px;
      margin: 0 auto 16px;
      border-radius: 50%;
      background: linear-gradient(135deg, #00e0a8, #38bdf8, #818cf8);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.9rem;
      color: #04101f;
      animation: waiOrbPulse 3.4s ease-in-out infinite;
    }
    .wai-welcome h2 {
      margin: 0 0 6px;
      font-size: 1.45rem;
      font-weight: 800;
      background: linear-gradient(135deg, #ffffff, #99f6e4, #93c5fd);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .wai-welcome p {
      margin: 0 0 20px;
      font-size: 0.88rem;
      color: #94a3b8;
    }
    .wai-quick-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
    }
    .wai-quick-card {
      text-align: left;
      padding: 13px 12px;
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.055);
      border: 1px solid rgba(255, 255, 255, 0.1);
      color: #f1f5f9;
      cursor: pointer;
      transition: transform 0.16s ease, background 0.16s ease;
    }
    .wai-quick-card:active { transform: scale(0.97); }
    .wai-quick-card i {
      font-size: 1.05rem;
      color: #00e0a8;
      margin-bottom: 6px;
      display: block;
    }
    .wai-quick-card strong { display: block; font-size: 0.84rem; margin-bottom: 2px; }
    .wai-quick-card span { font-size: 0.72rem; color: #94a3b8; }

    .wai-msg-row { display: flex; flex-direction: column; max-width: 100%; }
    .wai-msg-row.user { align-items: flex-end; }
    .wai-msg-row.assistant { align-items: flex-start; }
    .wai-user-bubble {
      max-width: 84%;
      padding: 11px 15px;
      border-radius: 20px 20px 6px 20px;
      background: linear-gradient(135deg, rgba(0, 224, 168, 0.24), rgba(56, 189, 248, 0.24));
      border: 1px solid rgba(0, 224, 168, 0.36);
      color: #f8fafc;
      font-size: 0.96rem;
      line-height: 1.48;
      word-break: break-word;
    }
    .wai-ai-wrap {
      width: 100%;
      max-width: 680px;
      display: flex;
      gap: 10px;
      align-items: flex-start;
    }
    .wai-ai-icon {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: linear-gradient(135deg, #00e0a8, #38bdf8, #818cf8);
      color: #04101f;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 0.78rem;
      flex-shrink: 0;
      margin-top: 2px;
    }
    .wai-ai-body {
      flex: 1;
      min-width: 0;
      font-size: 0.97rem;
      line-height: 1.62;
      color: #e2e8f0;
      word-break: break-word;
    }
    .wai-stream-text { white-space: pre-wrap; }
    .wai-fade-chunk {
      display: inline;
      animation: waiFadeReveal 0.42s cubic-bezier(0.22, 1, 0.36, 1) forwards;
    }
    .wai-thinking {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.06);
      font-size: 0.82rem;
      color: #94a3b8;
    }
    .wai-thinking i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: #00e0a8;
      display: inline-block;
      animation: waiDotBounce 1.2s infinite ease-in-out both;
    }
    .wai-thinking i:nth-child(2) { animation-delay: 0.16s; }
    .wai-thinking i:nth-child(3) { animation-delay: 0.32s; }

    .wai-code-block {
      margin: 10px 0;
      border-radius: 14px;
      background: rgba(2, 6, 18, 0.88);
      border: 1px solid rgba(255, 255, 255, 0.12);
      overflow: hidden;
    }
    .wai-code-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 6px 12px;
      background: rgba(255, 255, 255, 0.06);
      font-size: 0.74rem;
      color: #94a3b8;
    }
    .wai-copy-code-btn {
      border: none;
      background: rgba(0, 224, 168, 0.2);
      color: #5eead4;
      padding: 3px 9px;
      border-radius: 8px;
      font-size: 0.72rem;
      font-weight: 700;
      cursor: pointer;
    }
    .wai-code-block code {
      display: block;
      padding: 12px;
      overflow-x: auto;
      font-size: 0.82rem;
      line-height: 1.5;
      color: #e2e8f0;
    }
    .wai-inline-code {
      padding: 1px 6px;
      border-radius: 6px;
      background: rgba(255, 255, 255, 0.1);
      color: #7dd3fc;
      font-size: 0.88em;
    }
    .wai-link { color: #38bdf8; text-decoration: underline; }

    /* Media, ZIP & Creator Cards */
    .wai-media-card, .wai-zip-card, .wai-creator-card {
      margin-top: 10px;
      padding: 12px;
      border-radius: 18px;
      background: rgba(15, 23, 42, 0.76);
      border: 1px solid rgba(255, 255, 255, 0.12);
      backdrop-filter: blur(16px);
    }
    .wai-media-card img, .wai-media-card video {
      width: 100%;
      max-width: 360px;
      border-radius: 14px;
      display: block;
      margin-bottom: 10px;
    }
    .wai-media-actions, .wai-creator-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 8px;
    }
    .wai-btn-wavely, .wai-btn-whatsapp, .wai-btn-dl {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 9px 14px;
      border-radius: 999px;
      border: none;
      font-size: 0.8rem;
      font-weight: 700;
      text-decoration: none;
      cursor: pointer;
      white-space: nowrap;
    }
    .wai-btn-wavely {
      background: linear-gradient(135deg, #00e0a8, #0ea5e9);
      color: #04101f;
    }
    .wai-btn-whatsapp {
      background: linear-gradient(135deg, #25d366, #16a34a);
      color: #ffffff;
    }
    .wai-btn-dl {
      background: rgba(255, 255, 255, 0.1);
      color: #f8fafc;
      border: 1px solid rgba(255, 255, 255, 0.14);
    }
    .wai-creator-head {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-bottom: 6px;
    }
    .wai-creator-ava { width: 38px; height: 38px; border-radius: 50%; object-fit: cover; }
    .wai-creator-title { font-weight: 800; font-size: 0.9rem; color: #f8fafc; }
    .wai-creator-sub { font-size: 0.75rem; color: #94a3b8; }
    .wai-zip-files {
      margin: 8px 0;
      padding: 8px 10px;
      border-radius: 12px;
      background: rgba(2, 6, 18, 0.65);
      font-family: ui-monospace, SFMono-Regular, monospace;
      font-size: 0.76rem;
      color: #93c5fd;
      max-height: 120px;
      overflow-y: auto;
    }

    /* Composer */
    .wai-composer-wrap {
      padding: 10px 12px calc(env(safe-area-inset-bottom, 12px) + 12px);
      background: rgba(8, 14, 28, 0.86);
      backdrop-filter: blur(24px);
      -webkit-backdrop-filter: blur(24px);
      border-top: 1px solid rgba(255, 255, 255, 0.08);
      flex-shrink: 0;
    }
    .wai-composer {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      padding: 7px 8px 7px 14px;
      border-radius: 26px;
      background: rgba(255, 255, 255, 0.075);
      border: 1px solid rgba(255, 255, 255, 0.14);
    }
    .wai-composer textarea {
      flex: 1;
      background: transparent !important;
      border: none !important;
      outline: none !important;
      color: #f8fafc !important;
      font-size: 0.95rem;
      line-height: 1.4;
      max-height: 110px;
      resize: none;
      padding: 7px 0;
      box-shadow: none !important;
    }
    .wai-composer textarea::placeholder { color: rgba(203, 213, 225, 0.55); }
    .wai-lang-btn {
      height: 36px;
      padding: 0 9px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.14);
      background: rgba(255, 255, 255, 0.07);
      color: #cbd5e1;
      font-size: 0.72rem;
      font-weight: 800;
      cursor: pointer;
      flex-shrink: 0;
    }
    .wai-mic-btn, .wai-send-btn {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      border: none;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
    }
    .wai-mic-btn {
      background: rgba(255, 255, 255, 0.1);
      color: #f8fafc;
    }
    .wai-mic-btn.listening {
      background: #ef4444;
      color: #ffffff;
      animation: waiMicPulse 1.2s infinite;
    }
    .wai-send-btn {
      background: linear-gradient(135deg, #00e0a8, #0ea5e9);
      color: #04101f;
      font-size: 0.92rem;
    }
    .wai-history-drawer {
      position: absolute;
      inset: 0;
      z-index: 40;
      background: rgba(4, 8, 18, 0.86);
      backdrop-filter: blur(18px);
      display: none;
      flex-direction: column;
      padding: calc(env(safe-area-inset-top, 12px) + 12px) 16px 20px;
    }
    .wai-history-drawer.open { display: flex; }
    .wai-hist-item {
      padding: 12px 14px;
      border-radius: 14px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.09);
      margin-bottom: 8px;
      cursor: pointer;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
    }
    /* v4.7 ChatGPT-Style Generating Shimmer Box + Circular Wavely AI Logo + % Progress */
    @keyframes waiAuroraShift {
      0% { background-position: 0% 50%; }
      50% { background-position: 100% 50%; }
      100% { background-position: 0% 50%; }
    }
    @keyframes waiRingSpin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
    @keyframes waiOrbBreathe {
      0%, 100% { transform: scale(1); box-shadow: 0 0 24px rgba(0, 224, 168, 0.35); }
      50% { transform: scale(1.07); box-shadow: 0 0 42px rgba(14, 165, 233, 0.6); }
    }
    .wai-gen-box {
      position: relative;
      width: min(320px, 100%);
      aspect-ratio: 1 / 1;
      border-radius: 22px;
      overflow: hidden;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: linear-gradient(125deg, rgba(14, 165, 233, 0.22), rgba(0, 224, 168, 0.2), rgba(99, 102, 241, 0.25), rgba(15, 23, 42, 0.85));
      background-size: 300% 300%;
      animation: waiAuroraShift 4.5s ease infinite;
      backdrop-filter: blur(22px);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 14px;
      padding: 20px;
      margin-top: 4px;
      box-shadow: 0 18px 40px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.18);
    }
    .wai-gen-box.is-video { aspect-ratio: 16 / 10; width: min(360px, 100%); }
    .wai-gen-orb-wrap {
      position: relative;
      width: 84px;
      height: 84px;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .wai-gen-ring {
      position: absolute;
      inset: -5px;
      border-radius: 50%;
      padding: 3px;
      background: conic-gradient(from 0deg, #00e0a8, #0ea5e9, #818cf8, transparent 70%, #00e0a8);
      -webkit-mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      -webkit-mask-composite: xor;
      mask-composite: exclude;
      animation: waiRingSpin 1.4s linear infinite;
    }
    .wai-gen-logo {
      width: 72px;
      height: 72px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid rgba(255, 255, 255, 0.25);
      animation: waiOrbBreathe 2.2s ease-in-out infinite;
    }
    .wai-gen-brand {
      font-size: 0.86rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      color: #f8fafc;
      text-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
    }
    .wai-gen-pct {
      font-size: 1.45rem;
      font-weight: 900;
      background: linear-gradient(135deg, #5eead4, #38bdf8);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      font-variant-numeric: tabular-nums;
      line-height: 1;
    }
    .wai-gen-bar-track {
      width: 78%;
      height: 6px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.14);
      overflow: hidden;
    }
    .wai-gen-bar-fill {
      height: 100%;
      width: 4%;
      border-radius: 999px;
      background: linear-gradient(90deg, #00e0a8, #0ea5e9, #818cf8);
      transition: width 0.35s ease;
    }
    .wai-gen-status {
      font-size: 0.76rem;
      color: rgba(226, 232, 240, 0.85);
      font-weight: 600;
      text-align: center;
    }
    /* v4.7 Attach Photo Button & Preview Pill */
    .wai-attach-btn {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: none;
      background: rgba(255, 255, 255, 0.09);
      color: #cbd5e1;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      flex-shrink: 0;
      font-size: 0.92rem;
    }
    .wai-attach-btn:hover { background: rgba(255, 255, 255, 0.16); color: #fff; }
    .wai-attach-preview {
      display: none;
      align-items: center;
      gap: 10px;
      padding: 6px 10px;
      margin-bottom: 8px;
      border-radius: 14px;
      background: rgba(15, 23, 42, 0.72);
      border: 1px solid rgba(56, 189, 248, 0.32);
      width: fit-content;
      max-width: 100%;
    }
    .wai-attach-preview.show { display: flex; }
    .wai-attach-preview img {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      object-fit: cover;
    }
    .wai-attach-preview-txt {
      font-size: 0.76rem;
      color: #e2e8f0;
      font-weight: 600;
    }
    .wai-attach-clear {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      border: none;
      background: rgba(239, 68, 68, 0.25);
      color: #fca5a5;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .wai-user-img-thumb {
      display: block;
      max-width: 190px;
      max-height: 190px;
      border-radius: 12px;
      margin-bottom: 6px;
      object-fit: cover;
      border: 1px solid rgba(255, 255, 255, 0.2);
    }
    /* v4.7 Live Voice Button & Gemini-Live Fullscreen Overlay */
    .wai-live-top-btn {
      background: linear-gradient(135deg, rgba(0, 224, 168, 0.22), rgba(14, 165, 233, 0.26)) !important;
      border: 1px solid rgba(56, 189, 248, 0.45) !important;
      color: #5eead4 !important;
    }
    .wai-live-overlay {
      position: absolute;
      inset: 0;
      z-index: 60;
      background: radial-gradient(circle at 50% 35%, rgba(14, 165, 233, 0.24), rgba(4, 10, 22, 0.96) 65%);
      backdrop-filter: blur(26px);
      display: none;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      padding: calc(env(safe-area-inset-top, 16px) + 18px) 22px calc(env(safe-area-inset-bottom, 20px) + 24px);
    }
    .wai-live-overlay.open { display: flex; }
    .wai-quick-grid { gap: 8px !important; margin-top: 10px !important; }
    .wai-quick-card { padding: 10px 10px !important; border-radius: 14px !important; }
    .wai-quick-card i { font-size: 1.05rem !important; margin-bottom: 4px !important; }
    .wai-quick-card strong { font-size: 0.8rem !important; }
    .wai-quick-card span { font-size: 0.68rem !important; }
    .wai-quick-suggestions {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 0 2px 8px;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .wai-quick-suggestions::-webkit-scrollbar { display: none; }
    .wai-suggest-pill {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 7px 14px;
      border-radius: 999px;
      border: 1px solid color-mix(in srgb, var(--accent, #00e5a8) 55%, rgba(255,255,255,0.16));
      background: linear-gradient(135deg, rgba(255,255,255,0.1), rgba(255,255,255,0.03));
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      color: #f8fafc;
      font-size: 0.78rem;
      font-weight: 700;
      cursor: pointer;
      white-space: nowrap;
      box-shadow: 0 4px 14px rgba(0,0,0,0.22);
      transition: transform 0.15s ease, border-color 0.2s ease;
    }
    .wai-suggest-pill:active { transform: scale(0.96); }
    .wai-suggest-pill i { color: var(--accent, #00e5a8); }
    .wai-chat-color-card {
      margin-top: 8px;
      padding: 12px;
      border-radius: 16px;
      background: rgba(15, 23, 42, 0.72);
      border: 1px solid rgba(255, 255, 255, 0.14);
    }
    .wai-chat-color-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 7px;
      margin-top: 10px;
    }
    .wai-chat-color-btn {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 7px 8px;
      border-radius: 11px;
      border: 1px solid rgba(255,255,255,0.12);
      background: rgba(255,255,255,0.05);
      color: #f1f5f9;
      font-size: 0.72rem;
      font-weight: 700;
      cursor: pointer;
      text-align: left;
      transition: transform 0.14s ease, border-color 0.18s ease, background 0.18s ease;
    }
    .wai-chat-color-btn.active {
      border-color: var(--accent, #00e5a8);
      background: color-mix(in srgb, var(--accent, #00e5a8) 24%, rgba(15,23,42,0.85));
    }
    .wai-chat-color-btn:active { transform: scale(0.96); }
    .wai-chat-color-swatch {
      width: 16px;
      height: 16px;
      border-radius: 50%;
      flex-shrink: 0;
      box-shadow: 0 0 8px rgba(0,0,0,0.35);
    }
    .wai-view-app-btn {
      margin-top: 12px;
      width: 100%;
      padding: 10px 14px;
      border-radius: 12px;
      border: none;
      background: var(--accent-grad, linear-gradient(135deg, var(--accent, #00e5a8), var(--accent-2, #0ea5e9)));
      color: #ffffff;
      font-size: 0.84rem;
      font-weight: 800;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      box-shadow: 0 6px 18px color-mix(in srgb, var(--accent, #00e5a8) 42%, transparent);
    }
    .wai-live-head-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .wai-live-voice-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      height: 36px;
      padding: 0 13px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,0.2);
      background: rgba(255,255,255,0.08);
      color: #f8fafc;
      font-size: 0.8rem;
      font-weight: 700;
      cursor: pointer;
    }
    .wai-live-voice-sheet {
      position: absolute;
      inset: 0;
      z-index: 30;
      background: rgba(6, 11, 24, 0.92);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      display: none;
      flex-direction: column;
      padding: max(20px, env(safe-area-inset-top)) 18px max(24px, env(safe-area-inset-bottom));
      overflow-y: auto;
    }
    .wai-live-voice-sheet.open { display: flex; }
    .wai-voice-group-title {
      font-size: 0.76rem;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: rgba(203, 213, 225, 0.72);
      margin: 14px 0 8px;
    }
    .wai-voice-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 8px;
    }
    .wai-voice-card {
      padding: 10px 12px;
      border-radius: 14px;
      border: 1px solid rgba(255,255,255,0.12);
      background: rgba(255,255,255,0.05);
      color: #f8fafc;
      text-align: left;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 2px;
      transition: border-color 0.18s ease, background 0.18s ease;
    }
    .wai-voice-card.active {
      border-color: var(--accent, #00e5a8);
      background: color-mix(in srgb, var(--accent, #00e5a8) 22%, rgba(15,23,42,0.85));
    }
    .wai-voice-card strong { font-size: 0.86rem; }
    .wai-voice-card span { font-size: 0.72rem; color: rgba(203,213,225,0.72); }
    .wai-live-head {
      width: 100%;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .wai-live-badge {
      display: inline-flex;
      align-items: center;
      gap: 7px;
      padding: 6px 13px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.09);
      border: 1px solid rgba(255, 255, 255, 0.16);
      font-size: 0.78rem;
      font-weight: 800;
      color: #f8fafc;
    }
    .wai-live-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #00e0a8;
      box-shadow: 0 0 10px #00e0a8;
    }
    .wai-live-center {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
      width: 100%;
      max-width: 440px;
    }
    .wai-live-orb {
      position: relative;
      width: 146px;
      height: 146px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: transform 0.25s ease, box-shadow 0.25s ease;
      box-shadow: 0 0 40px rgba(0, 224, 168, 0.35);
    }
    .wai-live-orb.listening {
      animation: waiOrbBreathe 1.4s ease-in-out infinite;
      box-shadow: 0 0 55px rgba(0, 224, 168, 0.65);
    }
    .wai-live-orb.speaking {
      animation: waiOrbBreathe 0.95s ease-in-out infinite;
      box-shadow: 0 0 60px rgba(56, 189, 248, 0.75);
    }
    .wai-live-orb.thinking {
      box-shadow: 0 0 50px rgba(129, 140, 248, 0.65);
    }
    .wai-live-orb img {
      width: 132px;
      height: 132px;
      border-radius: 50%;
      object-fit: cover;
      border: 3px solid rgba(255, 255, 255, 0.32);
    }
    .wai-live-status {
      font-size: 1rem;
      font-weight: 800;
      color: #5eead4;
      letter-spacing: 0.02em;
    }
    .wai-live-captions {
      width: 100%;
      min-height: 78px;
      max-height: 165px;
      overflow-y: auto;
      padding: 14px 16px;
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.12);
      color: #e2e8f0;
      font-size: 0.92rem;
      line-height: 1.5;
      text-align: center;
    }
    .wai-live-controls {
      display: flex;
      align-items: center;
      gap: 18px;
    }
    .wai-live-ctrl-btn {
      width: 56px;
      height: 56px;
      border-radius: 50%;
      border: 1px solid rgba(255, 255, 255, 0.18);
      background: rgba(255, 255, 255, 0.1);
      color: #f8fafc;
      font-size: 1.15rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .wai-live-ctrl-btn.end {
      background: linear-gradient(135deg, #ef4444, #dc2626);
      border-color: rgba(255, 255, 255, 0.25);
      color: #fff;
      width: 64px;
      height: 64px;
      font-size: 1.35rem;
    }
  `;

  function injectStyles() {
    if (document.getElementById("wai-pro-styles")) return;
    const st = document.createElement("style");
    st.id = "wai-pro-styles";
    st.textContent = STYLES;
    document.head.appendChild(st);
  }

  let overlayEl = null;
  let messagesEl = null;
  let inputEl = null;

  function ensureDOM() {
    if (overlayEl) return;
    injectStyles();
    overlayEl = document.createElement("div");
    overlayEl.id = "lai-overlay";
    overlayEl.innerHTML = `
      <div class="wai-topbar">
        <button type="button" class="wai-top-btn" id="lai-back-lumina" aria-label="Back"><i class="fa-solid fa-chevron-left"></i></button>
        <div class="wai-brand">
          <div class="wai-brand-orb"><img src="./assets/wavely-logo.png" alt="Wavely AI" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" /></div>
          <div class="wai-brand-title">Wavely AI <span class="wai-pro-pill">Pro</span></div>
        </div>
        <button type="button" class="wai-top-btn wai-live-top-btn" id="wai-live-btn" title="Wavely Live Voice"><i class="fa-solid fa-wave-square"></i></button>
        <button type="button" class="wai-top-btn" id="wai-history-btn" title="Chat History"><i class="fa-solid fa-clock-rotate-left"></i></button>
        <button type="button" class="wai-top-btn" id="wai-new-chat-btn" title="New Chat"><i class="fa-solid fa-plus"></i></button>
      </div>

      <div class="wai-modes-bar" id="wai-modes-bar" style="gap:5px;padding:6px 10px;">
        <button type="button" class="wai-mode-pill active" data-wai-mode="fast" style="padding:5px 10px;font-size:0.74rem;"><i class="fa-solid fa-bolt"></i> Chat</button>
        <button type="button" class="wai-mode-pill" data-wai-mode="pro" style="padding:5px 10px;font-size:0.74rem;"><i class="fa-solid fa-sparkles"></i> Pro</button>
        <button type="button" class="wai-mode-pill" data-wai-mode="photo" style="padding:5px 10px;font-size:0.74rem;"><i class="fa-solid fa-image"></i> Photo</button>
        <button type="button" class="wai-mode-pill" data-wai-mode="video" style="padding:5px 10px;font-size:0.74rem;"><i class="fa-solid fa-film"></i> Video</button>
        <button type="button" class="wai-mode-pill" data-wai-mode="code" style="padding:5px 10px;font-size:0.74rem;"><i class="fa-solid fa-file-zipper"></i> ZIP</button>
        <span class="wai-quota-chip" id="wai-quota-badge" style="font-size:0.7rem;padding:3px 7px;">∞</span>
      </div>

      <div class="wai-messages" id="wai-messages"></div>

      <div class="wai-composer-wrap">
        <div class="wai-quick-suggestions" id="wai-quick-suggestions">
          <button type="button" class="wai-suggest-pill" id="wai-suggest-ui-colors">
            <i class="fa-solid fa-palette"></i> Change Wavely UI Colors
          </button>
        </div>
        <div class="wai-attach-preview" id="wai-attach-preview">
          <img id="wai-attach-thumb" src="" alt="Attached" />
          <span class="wai-attach-preview-txt" id="wai-attach-label">Photo attached</span>
          <button type="button" class="wai-attach-clear" id="wai-attach-clear" title="Remove"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="wai-composer">
          <input type="file" id="wai-photo-file" accept="image/*" style="display:none;" />
          <button type="button" class="wai-attach-btn" id="wai-attach-photo-btn" title="Attach or Snap Photo"><i class="fa-solid fa-camera"></i></button>
          <textarea id="wai-input" rows="1" placeholder="සිංහල, Singlish හෝ English වලින් ඕනෑම දෙයක් අහන්න..."></textarea>
          <button type="button" class="wai-lang-btn" id="wai-voice-lang-btn" title="Voice Typing Language">සිං</button>
          <button type="button" class="wai-mic-btn" id="wai-mic-btn" title="Voice Typing"><i class="fa-solid fa-microphone"></i></button>
          <button type="button" class="wai-send-btn" id="wai-send-btn" title="Send"><i class="fa-solid fa-arrow-up"></i></button>
        </div>
      </div>

      <div class="wai-history-drawer" id="wai-history-drawer">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;font-size:1.1rem;">Wavely AI History</h3>
          <button type="button" class="wai-top-btn" id="wai-close-history-btn"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div id="wai-history-list" style="flex:1;overflow-y:auto;"></div>
      </div>

      <div class="wai-live-overlay" id="wai-live-overlay">
        <audio id="wai-live-audio" playsinline style="display:none;"></audio>
        <div class="wai-live-head">
          <div class="wai-live-badge"><span class="wai-live-dot"></span> Wavely Live</div>
          <div class="wai-live-head-actions">
            <button type="button" class="wai-live-voice-pill" id="wai-live-voice-btn"><i class="fa-solid fa-waveform-lines"></i> <span id="wai-live-voice-label">Aria</span> <i class="fa-solid fa-chevron-down" style="font-size:0.65rem;"></i></button>
            <button type="button" class="wai-lang-btn" id="wai-live-lang-btn" style="padding:0 12px;height:36px;">EN</button>
          </div>
        </div>
        <div class="wai-live-center">
          <div class="wai-live-orb" id="wai-live-orb">
            <div class="wai-gen-ring"></div>
            <img src="./assets/wavely-logo.png" alt="Wavely Live" />
          </div>
          <div class="wai-live-status" id="wai-live-status">Listening...</div>
          <div class="wai-live-captions" id="wai-live-captions"></div>
        </div>
        <div class="wai-live-controls">
          <button type="button" class="wai-live-ctrl-btn" id="wai-live-mic-toggle" title="Mute / Unmute"><i class="fa-solid fa-microphone"></i></button>
          <button type="button" class="wai-live-ctrl-btn end" id="wai-live-end-btn" title="End Live"><i class="fa-solid fa-xmark"></i></button>
        </div>
        <div class="wai-live-voice-sheet" id="wai-live-voice-sheet">
          <div style="display:flex;align-items:center;justify-content:space-between;">
            <h3 style="margin:0;font-size:1.05rem;">Choose Live Voice</h3>
            <button type="button" class="wai-top-btn" id="wai-close-voice-sheet"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div id="wai-live-voice-list"></div>
        </div>
      </div>
    `;
    document.body.appendChild(overlayEl);

    messagesEl = overlayEl.querySelector("#wai-messages");
    inputEl = overlayEl.querySelector("#wai-input");

    overlayEl.querySelector("#lai-back-lumina").onclick = close;
    overlayEl.querySelector("#wai-suggest-ui-colors").onclick = () => {
      openInChatUiColorPicker();
    };
    overlayEl.querySelector("#wai-new-chat-btn").onclick = () => {
      const modeNames = { fast: "New Chat", pro: "New Pro Chat", photo: "New Photo Session", video: "New Video Session", code: "New Code ZIP" };
      const s = { id: `wai_${activeMode}_${Date.now()}`, mode: activeMode, title: modeNames[activeMode] || "New Chat", messages: [], ts: Date.now() };
      sessions.unshift(s);
      activeSessionByMode[activeMode] = s.id;
      activeSessionId = s.id;
      saveSessions();
      renderMessages();
      inputEl?.focus();
    };
    overlayEl.querySelector("#wai-history-btn").onclick = openHistoryDrawer;
    overlayEl.querySelector("#wai-close-history-btn").onclick = () => overlayEl.querySelector("#wai-history-drawer").classList.remove("open");

    overlayEl.querySelectorAll("[data-wai-mode]").forEach((btn) => {
      btn.onclick = () => setMode(btn.dataset.waiMode);
    });

    overlayEl.querySelector("#wai-send-btn").onclick = () => handleSend();
    inputEl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    });
    inputEl.addEventListener("input", () => {
      inputEl.style.height = "auto";
      inputEl.style.height = Math.min(110, inputEl.scrollHeight) + "px";
    });

    const langBtn = overlayEl.querySelector("#wai-voice-lang-btn");
    langBtn.onclick = () => {
      voiceLang = voiceLang === "si-LK" ? "en-US" : "si-LK";
      langBtn.textContent = voiceLang === "si-LK" ? "සිං" : "EN";
      window.LuminaToast?.(voiceLang === "si-LK" ? "Voice Typing: සිංහල (Sinhala)" : "Voice Typing: English");
    };
    overlayEl.querySelector("#wai-mic-btn").onclick = toggleVoiceTyping;

    // v4.7 Photo/Camera Attach Handler
    const photoInput = overlayEl.querySelector("#wai-photo-file");
    overlayEl.querySelector("#wai-attach-photo-btn").onclick = () => photoInput?.click();
    overlayEl.querySelector("#wai-attach-clear").onclick = clearPendingPhoto;
    photoInput?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const compressed = await compressPhotoForAi(file);
        pendingPhoto = compressed;
        updateAttachPreviewUI();
      } catch (err) {
        window.LuminaToast?.("Could not read photo. Please try another image.");
      } finally {
        photoInput.value = "";
      }
    });

    // v5.4 Wavely Live Voice Mode Handlers (Hands-Free Auto-VAD + 10 Neural Voices)
    overlayEl.querySelector("#wai-live-btn").onclick = openLiveVoiceMode;
    overlayEl.querySelector("#wai-live-end-btn").onclick = closeLiveVoiceMode;
    overlayEl.querySelector("#wai-live-voice-btn").onclick = () => {
      renderLiveVoicePicker();
      overlayEl.querySelector("#wai-live-voice-sheet")?.classList.add("open");
    };
    overlayEl.querySelector("#wai-close-voice-sheet").onclick = () => {
      overlayEl.querySelector("#wai-live-voice-sheet")?.classList.remove("open");
    };
    overlayEl.querySelector("#wai-live-orb").onclick = () => {
      if (!liveSessionActive) return;
      interruptLivePlaybackAndListen();
    };
    overlayEl.querySelector("#wai-live-mic-toggle").onclick = () => {
      if (!liveSessionActive) return;
      liveMuted = !liveMuted;
      const micBtn = overlayEl.querySelector("#wai-live-mic-toggle");
      if (micBtn) {
        micBtn.innerHTML = liveMuted ? '<i class="fa-solid fa-microphone-slash"></i>' : '<i class="fa-solid fa-microphone"></i>';
        micBtn.style.background = liveMuted ? "rgba(239,68,68,0.28)" : "";
      }
      if (liveMuted) {
        stopLiveMediaRecorder(true);
        setLiveUI("", "Muted");
      } else {
        startLiveListening();
      }
    };
    overlayEl.querySelector("#wai-live-lang-btn").onclick = () => {
      liveLang = liveLang === "si-LK" ? "en-US" : "si-LK";
      overlayEl.querySelector("#wai-live-lang-btn").textContent = liveLang === "si-LK" ? "SI" : "EN";
      if (liveSessionActive && !liveMuted) {
        stopLiveMediaRecorder(true);
        setTimeout(() => { if (liveSessionActive && !liveMuted) startLiveListening(); }, 180);
      }
    };
  }

  function compressPhotoForAi(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Read failed"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image"));
        img.onload = () => {
          const maxDim = 1024;
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            const scale = maxDim / Math.max(w, h);
            w = Math.round(w * scale);
            h = Math.round(h * scale);
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
          const base64 = dataUrl.split(",")[1] || "";

          // Small thumbnail for localStorage history
          const tw = Math.min(220, w);
          const th = Math.round((tw / w) * h);
          const tc = document.createElement("canvas");
          tc.width = tw;
          tc.height = th;
          tc.getContext("2d").drawImage(img, 0, 0, tw, th);
          const thumbUrl = tc.toDataURL("image/jpeg", 0.7);
          resolve({ base64, mime: "image/jpeg", dataUrl, thumbUrl });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function updateAttachPreviewUI() {
    const wrap = overlayEl?.querySelector("#wai-attach-preview");
    const thumb = overlayEl?.querySelector("#wai-attach-thumb");
    const label = overlayEl?.querySelector("#wai-attach-label");
    if (!wrap) return;
    if (pendingPhoto) {
      thumb.src = pendingPhoto.thumbUrl || pendingPhoto.dataUrl;
      label.textContent = activeMode === "photo"
        ? "ඔයාගේ ෆොටෝ එක සූදානම් (Face Lock 100%) ✨"
        : "ෆොටෝ එක සම්බන්ධ කළා — ප්‍රශ්නය අහන්න 📸";
      wrap.classList.add("show");
    } else {
      wrap.classList.remove("show");
    }
  }

  function clearPendingPhoto() {
    pendingPhoto = null;
    updateAttachPreviewUI();
  }

  function setLiveUI(state, statusText, captionText = null) {
    const orb = overlayEl?.querySelector("#wai-live-orb");
    const st = overlayEl?.querySelector("#wai-live-status");
    const cap = overlayEl?.querySelector("#wai-live-captions");
    if (orb) {
      orb.classList.remove("listening", "thinking", "speaking");
      if (state) orb.classList.add(state);
    }
    if (st && statusText) st.textContent = statusText;
    if (cap && captionText !== null) cap.textContent = captionText;
  }

  const WAVELY_LIVE_VOICE_PRESETS = [
    // 5 Girl Voices
    { id: "aria", name: "Aria", desc: "Warm Velvet (Girl)", gender: "girl" },
    { id: "jenny", name: "Jenny", desc: "Sweet & Soft (Girl)", gender: "girl" },
    { id: "sonia", name: "Sonia", desc: "Silky British (Girl)", gender: "girl" },
    { id: "natasha", name: "Natasha", desc: "Honey Smooth (Girl)", gender: "girl" },
    { id: "thilini", name: "Thilini", desc: "Sinhala Sweet (Girl)", gender: "girl" },
    // 5 Boy Voices
    { id: "guy", name: "Guy", desc: "Smooth Warm (Boy)", gender: "boy" },
    { id: "christopher", name: "Christopher", desc: "Deep Velvet (Boy)", gender: "boy" },
    { id: "ryan", name: "Ryan", desc: "Calm British (Boy)", gender: "boy" },
    { id: "william", name: "William", desc: "Warm Natural (Boy)", gender: "boy" },
    { id: "sameera", name: "Sameera", desc: "Sinhala Warm (Boy)", gender: "boy" },
  ];
  let selectedLiveVoice = (() => {
    try { return localStorage.getItem("wavely_live_voice_v54") || "thilini"; } catch (_) { return "aria"; }
  })();
  let liveMediaRecorder = null;
  let liveMediaStream = null;
  let liveAudioChunks = [];
  let liveSpeakTimer = null;
  let liveVadRaf = null;
  let liveAudioCtx = null;
  let liveMuted = false;

  function openInChatUiColorPicker() {
    if (!messagesEl) return;
    const colors = window.WAVELY_UI_COLORS_LIST || [];
    if (!colors.length) {
      window.WavelyOpenColorPicker?.();
      return;
    }
    let currentId = "emerald";
    try { currentId = localStorage.getItem("wavely_ui_accent_color_v53") || "emerald"; } catch (_) {}

    // Clear welcome screen if present
    const welcome = messagesEl.querySelector(".wai-welcome");
    if (welcome) welcome.remove();

    const userRow = document.createElement("div");
    userRow.className = "wai-msg-row user";
    userRow.innerHTML = `<div class="wai-bubble user">Change Wavely UI Colors</div>`;
    messagesEl.appendChild(userRow);

    const botRow = document.createElement("div");
    botRow.className = "wai-msg-row assistant";
    botRow.innerHTML = `
      <div class="wai-avatar"><img src="./assets/wavely-logo.png" alt="Wavely AI" /></div>
      <div class="wai-bubble assistant" style="max-width:100%;">
        <div style="font-weight:700;margin-bottom:4px;">Pick a color theme for Wavely ✨</div>
        <div style="font-size:0.8rem;opacity:0.8;">Tap any color below to apply it across the entire app and bottom navigation bar instantly.</div>
        <div class="wai-chat-color-card">
          <div class="wai-chat-color-grid">
            ${colors.map((c) => `
              <button type="button" class="wai-chat-color-btn ${c.id === currentId ? "active" : ""}" data-chat-color-id="${c.id}">
                <span class="wai-chat-color-swatch" style="background:linear-gradient(135deg,${c.c1},${c.c2});"></span>
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${c.name}</span>
              </button>
            `).join("")}
          </div>
          <button type="button" class="wai-view-app-btn" style="display:none;"><i class="fa-solid fa-arrow-up-right-from-square"></i> View Wavely App</button>
        </div>
      </div>
    `;
    messagesEl.appendChild(botRow);

    const viewBtn = botRow.querySelector(".wai-view-app-btn");
    botRow.querySelectorAll("[data-chat-color-id]").forEach((btn) => {
      btn.onclick = () => {
        const cid = btn.dataset.chatColorId;
        window.WavelyApplyUiColor?.(cid, true);
        botRow.querySelectorAll("[data-chat-color-id]").forEach((b) => b.classList.toggle("active", b === btn));
        if (viewBtn) viewBtn.style.display = "inline-flex";
        window.LuminaToast?.(`Applied ${btn.textContent.trim()} theme!`);
      };
    });
    if (viewBtn) {
      viewBtn.onclick = () => {
        close();
        window.LuminaApp?.switchView?.("messages");
      };
    }
    scrollChatToBottom();
  }

  function renderLiveVoicePicker() {
    const listEl = overlayEl?.querySelector("#wai-live-voice-list");
    if (!listEl) return;
    const girls = WAVELY_LIVE_VOICE_PRESETS.filter((v) => v.gender === "girl");
    const boys = WAVELY_LIVE_VOICE_PRESETS.filter((v) => v.gender === "boy");
    const renderCards = (arr) => arr.map((v) => `
      <button type="button" class="wai-voice-card ${v.id === selectedLiveVoice ? "active" : ""}" data-live-voice="${v.id}">
        <strong>${v.name}</strong>
        <span>${v.desc}</span>
      </button>
    `).join("");
    listEl.innerHTML = `
      <div class="wai-voice-group-title"><i class="fa-solid fa-venus" style="color:#f472b6;"></i> Girl Voices (5)</div>
      <div class="wai-voice-grid">${renderCards(girls)}</div>
      <div class="wai-voice-group-title"><i class="fa-solid fa-mars" style="color:#38bdf8;"></i> Boy Voices (5)</div>
      <div class="wai-voice-grid">${renderCards(boys)}</div>
    `;
    listEl.querySelectorAll("[data-live-voice]").forEach((btn) => {
      btn.onclick = () => {
        selectedLiveVoice = btn.dataset.liveVoice;
        try { localStorage.setItem("wavely_live_voice_v54", selectedLiveVoice); } catch (_) {}
        const chosen = WAVELY_LIVE_VOICE_PRESETS.find((x) => x.id === selectedLiveVoice);
        const lbl = overlayEl?.querySelector("#wai-live-voice-label");
        if (lbl && chosen) lbl.textContent = chosen.name;
        overlayEl?.querySelector("#wai-live-voice-sheet")?.classList.remove("open");
        window.LuminaToast?.(`Live Voice: ${chosen?.name || selectedLiveVoice}`);
      };
    });
  }

  function stopLiveVad() {
    if (liveVadRaf) {
      cancelAnimationFrame(liveVadRaf);
      liveVadRaf = null;
    }
    if (liveAudioCtx) {
      try { liveAudioCtx.close(); } catch (_) {}
      liveAudioCtx = null;
    }
  }

  function stopLiveAudioPlayback() {
    clearTimeout(liveSpeakTimer);
    try { window.speechSynthesis?.cancel(); } catch (_) {}
    const audioEl = overlayEl?.querySelector("#wai-live-audio");
    if (audioEl) {
      try {
        audioEl.onended = null;
        audioEl.onerror = null;
        audioEl.pause();
        audioEl.currentTime = 0;
      } catch (_) {}
    }
  }

  function stopLiveMediaRecorder(discard = false) {
    stopLiveVad();
    try {
      if (liveMediaRecorder && liveMediaRecorder.state !== "inactive") {
        if (discard) liveMediaRecorder.onstop = null;
        liveMediaRecorder.stop();
      }
    } catch (_) {}
    liveMediaRecorder = null;
    if (discard && liveMediaStream) {
      try { liveMediaStream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      liveMediaStream = null;
    }
  }

  function interruptLivePlaybackAndListen() {
    stopLiveAudioPlayback();
    if (liveMediaRecorder && liveMediaRecorder.state === "recording") {
      stopLiveMediaRecorder(false);
      return;
    }
    if (!liveMuted) startLiveListening();
  }

  function speakLiveFallbackBrowser(clean, onDone) {
    if (!("speechSynthesis" in window)) { onDone?.(); return; }
    let finished = false;
    const finishOnce = () => {
      if (finished) return;
      finished = true;
      clearTimeout(liveSpeakTimer);
      onDone?.();
    };
    const utt = new SpeechSynthesisUtterance(clean.slice(0, 600));
    const hasSinhala = /[\u0d80-\u0dff]/.test(clean);
    utt.lang = hasSinhala ? "si-LK" : liveLang;
    utt.rate = 1.0;
    const voices = window.speechSynthesis.getVoices?.() || [];
    const match = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(hasSinhala ? "si" : "en"))
      || voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("en"));
    if (match) utt.voice = match;
    utt.onend = finishOnce;
    utt.onerror = finishOnce;
    liveSpeakTimer = setTimeout(finishOnce, Math.min(24000, Math.max(4500, clean.length * 85)));
    try { window.speechSynthesis.speak(utt); } catch (_) { finishOnce(); }
  }

  async function speakLiveText(text, onDone) {
    stopLiveAudioPlayback();
    const clean = String(text || "").replace(/[*_`#>\[\]()]/g, "").replace(/https?:\/\/\S+/g, "").trim();
    if (!clean) { onDone?.(); return; }

    setLiveUI("speaking", "Speaking...", text);
    try {
      const resp = await fetchWithTimeout(`${API_BASE}/api/ai/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clean.slice(0, 650), voice: selectedLiveVoice }),
      }, 15000);
      if (!liveSessionActive) return;
      if (!resp.ok) throw new Error("tts unavailable");
      const data = await resp.json();
      if (!liveSessionActive) return;
      const audioSrc = data?.audioBase64;
      const audioEl = overlayEl?.querySelector("#wai-live-audio");
      if (audioSrc && audioEl) {
        let doneCalled = false;
        const finish = () => {
          if (doneCalled) return;
          doneCalled = true;
          clearTimeout(liveSpeakTimer);
          onDone?.();
        };
        audioEl.onended = finish;
        audioEl.onerror = () => speakLiveFallbackBrowser(clean, finish);
        audioEl.src = audioSrc;
        liveSpeakTimer = setTimeout(finish, 30000);
        audioEl.volume = 1.0;
        audioEl.muted = false;
        await audioEl.play();
        return;
      }
      throw new Error("no audio element");
    } catch (_) {
      if (!liveSessionActive) return;
      speakLiveFallbackBrowser(clean, onDone);
    }
  }

  async function processLiveSpokenText(spoken) {
    if (!liveSessionActive || !spoken) {
      if (liveSessionActive && !liveMuted) startLiveListening();
      return;
    }
    setLiveUI("thinking", "Thinking...", spoken);
    try {
      const sess = getActiveSession("fast");
      const hist = sess.messages.slice(-8).map((m) => ({ role: m.role, content: m.content || "" }));
      const res = await callAiChat(spoken, "fast", hist, null, { liveMode: true, language: liveLang.startsWith("si") ? "si" : "en" });
      if (!liveSessionActive) return;
      const reply = res?.reply || "Sorry, could you say that again?";
      sess.messages.push({ role: "user", content: spoken, ts: Date.now() });
      sess.messages.push({ role: "assistant", content: reply, ts: Date.now() });
      saveSessions();
      renderMessages();
      speakLiveText(reply, () => {
        if (liveSessionActive && !liveMuted) startLiveListening();
      });
    } catch (_) {
      if (!liveSessionActive) return;
      setLiveUI("listening", "Listening...", "");
      setTimeout(() => { if (liveSessionActive && !liveMuted) startLiveListening(); }, 900);
    }
  }

  async function startLiveListening() {
    if (!liveSessionActive || liveMuted) return;
    stopLiveVad();
    try {
      if (!liveMediaStream || !liveMediaStream.active) {
        liveMediaStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      }
      if (!liveSessionActive) return;
      liveAudioChunks = [];
      const mimeType = MediaRecorder.isTypeSupported?.("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : (MediaRecorder.isTypeSupported?.("audio/mp4") ? "audio/mp4" : "");
      const rec = mimeType ? new MediaRecorder(liveMediaStream, { mimeType }) : new MediaRecorder(liveMediaStream);
      liveMediaRecorder = rec;
      let speechDetected = false;
      let lastSpeechTs = Date.now();
      const startTs = Date.now();

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) liveAudioChunks.push(ev.data);
      };
      rec.onstop = async () => {
        stopLiveVad();
        if (!liveSessionActive || liveMuted) return;
        const blob = new Blob(liveAudioChunks, { type: rec.mimeType || "audio/webm" });
        liveAudioChunks = [];
        if (!speechDetected || blob.size < 1400) {
          if (liveSessionActive && !liveMuted) setTimeout(startLiveListening, 220);
          return;
        }
        setLiveUI("thinking", "Thinking...", "");
        try {
          const b64 = await new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(String(r.result || ""));
            r.onerror = reject;
            r.readAsDataURL(blob);
          });
          const resp = await fetchWithTimeout(`${API_BASE}/api/ai/transcribe`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audioBase64: b64,
              mimeType: blob.type || "audio/webm",
              language: liveLang.startsWith("si") ? "si" : "en",
            }),
          }, 18000);
          if (!liveSessionActive) return;
          if (!resp.ok) throw new Error("transcribe failed");
          const data = await resp.json();
          const txt = String(data?.text || "").trim();
          if (txt && txt.length >= 2) {
            await processLiveSpokenText(txt);
          } else {
            if (liveSessionActive && !liveMuted) startLiveListening();
          }
        } catch (_) {
          if (liveSessionActive && !liveMuted) setTimeout(startLiveListening, 600);
        }
      };

      rec.start(250);
      setLiveUI("listening", "Listening...", "");

      // Automatic Hands-Free Voice Activity Detection (VAD)
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          liveAudioCtx = new AudioCtx();
          const src = liveAudioCtx.createMediaStreamSource(liveMediaStream);
          const analyser = liveAudioCtx.createAnalyser();
          analyser.fftSize = 1024;
          src.connect(analyser);
          const buf = new Uint8Array(analyser.fftSize);

          const checkVad = () => {
            if (!liveSessionActive || liveMuted || !liveMediaRecorder || liveMediaRecorder.state !== "recording") return;
            analyser.getByteTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) {
              const v = (buf[i] - 128) / 128;
              sum += v * v;
            }
            const rms = Math.sqrt(sum / buf.length);
            const now = Date.now();
            if (rms > 0.020) {
              speechDetected = true;
              lastSpeechTs = now;
            }
            const silenceMs = now - lastSpeechTs;
            const totalMs = now - startTs;
            if ((speechDetected && silenceMs > 1100) || (speechDetected && totalMs > 11000)) {
              stopLiveMediaRecorder(false);
              return;
            }
            if (!speechDetected && totalMs > 15000) {
              // Refresh rolling buffer silently so chunks never grow stale
              stopLiveMediaRecorder(true);
              setTimeout(() => { if (liveSessionActive && !liveMuted) startLiveListening(); }, 150);
              return;
            }
            liveVadRaf = requestAnimationFrame(checkVad);
          };
          liveVadRaf = requestAnimationFrame(checkVad);
        }
      } catch (_) {}
    } catch (_) {
      setLiveUI("", "Microphone access needed", "Please allow microphone permission in your browser settings.");
    }
  }

  function openLiveVoiceMode() {
    liveSessionActive = true;
    liveMuted = false;
    liveLang = "si-LK";
    // Unlock HTMLAudioElement & SpeechSynthesis on user gesture (critical for iOS Safari/PWA)
    try {
      const audioEl = overlayEl?.querySelector("#wai-live-audio");
      if (audioEl) {
        audioEl.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
        audioEl.play().catch(() => {});
      }
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const prime = new SpeechSynthesisUtterance(" ");
        prime.volume = 0;
        window.speechSynthesis.speak(prime);
      }
    } catch (_) {}

    const chosen = WAVELY_LIVE_VOICE_PRESETS.find((v) => v.id === selectedLiveVoice) || WAVELY_LIVE_VOICE_PRESETS[0];
    const lbl = overlayEl?.querySelector("#wai-live-voice-label");
    if (lbl) lbl.textContent = chosen.name;
    const langBtn = overlayEl?.querySelector("#wai-live-lang-btn");
    if (langBtn) langBtn.textContent = liveLang === "si-LK" ? "SI" : "EN";
    const micBtn = overlayEl?.querySelector("#wai-live-mic-toggle");
    if (micBtn) {
      micBtn.innerHTML = '<i class="fa-solid fa-microphone"></i>';
      micBtn.style.background = "";
    }
    overlayEl?.querySelector("#wai-live-overlay")?.classList.add("open");
    startLiveListening();
  }

  function closeLiveVoiceMode() {
    liveSessionActive = false;
    liveMuted = false;
    stopLiveAudioPlayback();
    stopLiveMediaRecorder(true);
    overlayEl?.querySelector("#wai-live-voice-sheet")?.classList.remove("open");
    overlayEl?.querySelector("#wai-live-overlay")?.classList.remove("open");
    renderMessages();
  }

  function setMode(mode) {
    activeMode = mode || "fast";
    overlayEl?.querySelectorAll("[data-wai-mode]").forEach((b) => b.classList.toggle("active", b.dataset.waiMode === activeMode));
    const placeholders = {
      fast: "සිංහල, Singlish හෝ English වලින් ඕනෑම දෙයක් අහන්න...",
      pro: "Pro ගැඹුරු ප්‍රශ්නයක් ටයිප් කරන්න...",
      photo: "ඔයාට ඕන HD ෆොටෝ එක සිංහලෙන් හෝ English වලින් විස්තර කරන්න...",
      video: "ඔයාට ඕන AI වීඩියෝ දර්ශනය සිංහලෙන් හෝ English වලින් විස්තර කරන්න...",
      code: "හදන්න ඕන app/website එක විස්තර කරන්න — ZIP එකක් හදලා දෙනවා...",
    };
    if (inputEl) {
      inputEl.placeholder = placeholders[activeMode] || placeholders.fast;
    }
    activeSessionId = activeSessionByMode[activeMode] || null;
    updateQuotaBadge();
    updateAttachPreviewUI();
    renderMessages();
  }

  function updateQuotaBadge() {
    const badge = overlayEl?.querySelector("#wai-quota-badge");
    if (!badge) return;
    const rem = getRemainingQuota(activeMode);
    badge.textContent = rem === "∞" ? "∞ Free" : `${rem} left today`;
  }

  function scrollChatToBottom() {
    if (!messagesEl) return;
    messagesEl.scrollTo({ top: messagesEl.scrollHeight, behavior: "smooth" });
  }

  function scrollToMessageStart(rowEl) {
    if (!messagesEl || !rowEl) return;
    const targetTop = Math.max(0, rowEl.offsetTop - 14);
    messagesEl.scrollTo({ top: targetTop, behavior: "smooth" });
  }

  function toggleVoiceTyping() {
    const micBtn = overlayEl?.querySelector("#wai-mic-btn");
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      window.LuminaToast?.("Voice typing is not supported in this browser.");
      return;
    }
    if (isListening && speechRec) {
      try { speechRec.stop(); } catch {}
      return;
    }
    try {
      speechRec = new SR();
      speechRec.lang = voiceLang;
      speechRec.interimResults = true;
      speechRec.continuous = false;
      const baseText = (inputEl?.value || "").trim();
      speechRec.onstart = () => {
        isListening = true;
        micBtn?.classList.add("listening");
      };
      speechRec.onresult = (ev) => {
        let transcript = "";
        for (let i = 0; i < ev.results.length; i++) {
          transcript += ev.results[i][0].transcript;
        }
        if (inputEl) {
          inputEl.value = baseText ? `${baseText} ${transcript}` : transcript;
          inputEl.style.height = "auto";
          inputEl.style.height = Math.min(110, inputEl.scrollHeight) + "px";
        }
      };
      speechRec.onerror = () => {
        isListening = false;
        micBtn?.classList.remove("listening");
      };
      speechRec.onend = () => {
        isListening = false;
        micBtn?.classList.remove("listening");
      };
      speechRec.start();
    } catch {
      window.LuminaToast?.("Could not start microphone for voice typing.");
    }
  }

  function openHistoryDrawer() {
    const drawer = overlayEl?.querySelector("#wai-history-drawer");
    const list = overlayEl?.querySelector("#wai-history-list");
    if (!drawer || !list) return;
    if (!sessions.length) {
      list.innerHTML = `<p style="text-align:center;color:#94a3b8;padding:30px 10px;">No previous chats yet.</p>`;
    } else {
      list.innerHTML = sessions.map((s) => `
        <div class="wai-hist-item" data-sid="${escapeHtml(s.id)}">
          <div style="min-width:0;flex:1;">
            <div style="font-weight:700;font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(s.title || "Chat")}</div>
            <div style="font-size:0.74rem;color:#94a3b8;">${(s.messages || []).length} messages</div>
          </div>
          <i class="fa-solid fa-chevron-right" style="color:#64748b;"></i>
        </div>
      `).join("");
      list.querySelectorAll(".wai-hist-item").forEach((el) => {
        el.onclick = () => {
          const picked = sessions.find((x) => x.id === el.dataset.sid);
          if (picked) {
            const pm = picked.mode || "fast";
            activeSessionByMode[pm] = picked.id;
            activeSessionId = picked.id;
            drawer.classList.remove("open");
            setMode(pm);
          }
        };
      });
    }
    drawer.classList.add("open");
  }

  function renderStoredMessageHtml(m) {
    if (m.role === "user") {
      const imgHtml = m.userImagePreview ? `<img src="${escapeHtml(m.userImagePreview)}" class="wai-user-img-thumb" alt="Uploaded" />` : "";
      return `<div class="wai-msg-row user"><div class="wai-user-bubble">${imgHtml}${escapeHtml(m.content || "")}</div></div>`;
    }
    let extra = "";
    if (m.showCreatorCard) extra += buildCreatorButtonsHtml();
    if (m.imageUrl) {
      extra += `
        <div class="wai-media-card">
          <img src="${escapeHtml(m.imageUrl)}" alt="Wavely AI Photo" loading="lazy" />
          <div class="wai-media-actions">
            <a href="${escapeHtml(m.imageUrl)}" download="wavely_ai_photo.jpg" target="_blank" class="wai-btn-dl"><i class="fa-solid fa-download"></i> Save HD Photo</a>
          </div>
        </div>`;
    }
    if (m.videoUrl) {
      extra += `
        <div class="wai-media-card">
          <video src="${escapeHtml(m.videoUrl)}#t=0.1" controls playsinline preload="metadata"></video>
          <div class="wai-media-actions">
            <a href="${escapeHtml(m.videoUrl)}" download="wavely_ai_video.mp4" target="_blank" class="wai-btn-dl"><i class="fa-solid fa-download"></i> Download Video</a>
          </div>
        </div>`;
    }
    if (m.zipData) {
      const z = m.zipData;
      const dlHref = z.zipUrl || (z.zipBase64 ? `data:application/zip;base64,${z.zipBase64}` : "#");
      extra += `
        <div class="wai-zip-card">
          <div style="font-weight:800;font-size:0.92rem;color:#5eead4;"><i class="fa-solid fa-file-zipper"></i> ${escapeHtml(z.zipName || "project.zip")} (${z.fileCount || 0} files)</div>
          <div class="wai-zip-files">${(z.files || []).map((f) => `📄 ${escapeHtml(f)}`).join("<br>")}</div>
          <a href="${escapeHtml(dlHref)}" download="${escapeHtml(z.zipName || "project.zip")}" class="wai-btn-wavely"><i class="fa-solid fa-download"></i> Download ZIP</a>
        </div>`;
    }
    return `
      <div class="wai-msg-row assistant">
        <div class="wai-ai-wrap">
          <div class="wai-ai-icon"><img src="./assets/wavely-logo.png" alt="Wavely AI" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" /></div>
          <div class="wai-ai-body">${renderMarkdown(m.content || "")}${extra}</div>
        </div>
      </div>`;
  }

  function renderMessages() {
    if (!messagesEl) return;
    const sess = getActiveSession(activeMode);
    if (!sess.messages.length) {
      const modeIntro = {
        fast: {
          title: "Wavely AI Chat",
          sub: "සිංහල, Singlish සහ English වලින් ක්ෂණිකව චැට් කරන්න ✨",
        },
        pro: {
          title: "Wavely AI Pro Reasoning",
          sub: "ගැඹුරු විශ්ලේෂණ, ගණිත, විද්‍යා සහ සංකීර්ණ ප්‍රශ්න සඳහා 🧠",
        },
        photo: {
          title: "HD Photo Studio",
          sub: "ඔයාට ඕන ෆොටෝ එක සිංහලෙන් හෝ English වලින් පහළින් ටයිප් කරලා යවන්න 🎨",
        },
        video: {
          title: "AI Video Studio",
          sub: "ඔයාට ඕන වීඩියෝ දර්ශනය සිංහලෙන් හෝ English වලින් පහළින් ටයිප් කරන්න 🎬",
        },
        code: {
          title: "Code & Auto-ZIP Studio",
          sub: "හදන්න ඕන Website/App එක විස්තර කරන්න — සම්පූර්ණ ZIP file එකක් හදලා දෙනවා 📦",
        },
      }[activeMode] || { title: "Wavely AI Pro", sub: "Fast Sinhala, Singlish & English AI" };

      messagesEl.innerHTML = `
        <div class="wai-welcome">
          <div class="wai-welcome-orb"><img src="./assets/wavely-logo.png" alt="Wavely AI" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" /></div>
          <h2>${modeIntro.title}</h2>
          <p>${modeIntro.sub}</p>
          ${activeMode === "fast" ? `
          <div class="wai-quick-grid">
            <button type="button" class="wai-quick-card" data-qmode="pro">
              <i class="fa-solid fa-sparkles"></i>
              <strong>Pro Reasoning</strong>
              <span>වෙනම Pro චැට් එකක්</span>
            </button>
            <button type="button" class="wai-quick-card" data-qmode="photo">
              <i class="fa-solid fa-image"></i>
              <strong>HD Photo Studio</strong>
              <span>ඔයාට ඕන ෆොටෝ හදන්න</span>
            </button>
            <button type="button" class="wai-quick-card" data-qmode="video">
              <i class="fa-solid fa-film"></i>
              <strong>AI Video Studio</strong>
              <span>ඔයාට ඕන වීඩියෝ හදන්න</span>
            </button>
            <button type="button" class="wai-quick-card" data-qmode="code">
              <i class="fa-solid fa-file-zipper"></i>
              <strong>Code &amp; Export ZIP</strong>
              <span>සම්පූර්ණ Project ZIP</span>
            </button>
          </div>` : ""}
        </div>`;
      messagesEl.querySelectorAll(".wai-quick-card").forEach((c) => {
        c.onclick = () => {
          setMode(c.dataset.qmode);
          inputEl?.focus();
        };
      });
      return;
    }
    messagesEl.innerHTML = sess.messages.map(renderStoredMessageHtml).join("");
    bindCopyButtons(messagesEl);
    const lastRow = messagesEl.lastElementChild;
    if (lastRow) scrollToMessageStart(lastRow);
  }

  function createGeneratingCardHtml(isVideo, labelText) {
    return `
      <div class="wai-gen-box ${isVideo ? "is-video" : ""}">
        <div class="wai-gen-orb-wrap">
          <div class="wai-gen-ring"></div>
          <img src="./assets/wavely-logo.png" alt="Wavely AI" class="wai-gen-logo" />
        </div>
        <div class="wai-gen-brand">Wavely AI</div>
        <div class="wai-gen-pct">1%</div>
        <div class="wai-gen-bar-track"><div class="wai-gen-bar-fill"></div></div>
        <div class="wai-gen-status">${escapeHtml(labelText)}</div>
      </div>`;
  }

  function startProgressTicker(bodyEl, isVideo) {
    let pct = 1;
    const pctEl = bodyEl.querySelector(".wai-gen-pct");
    const barEl = bodyEl.querySelector(".wai-gen-bar-fill");
    const statusEl = bodyEl.querySelector(".wai-gen-status");
    const stepMs = isVideo ? 520 : 280;
    const timer = setInterval(() => {
      if (pct < 45) pct += Math.floor(Math.random() * 4) + 2;
      else if (pct < 78) pct += Math.floor(Math.random() * 3) + 1;
      else if (pct < 95) pct += 1;
      pct = Math.min(95, pct);
      if (pctEl) pctEl.textContent = `${pct}%`;
      if (barEl) barEl.style.width = `${pct}%`;
      if (statusEl) {
        if (pct < 35) statusEl.textContent = isVideo ? "වීඩියෝ දර්ශනය නිර්මාණය කරමින්..." : "HD ෆොටෝ එක නිර්මාණය කරමින්...";
        else if (pct < 75) statusEl.textContent = isVideo ? "AI ඇනිමේෂන් සකසමින්..." : "වර්ණ සහ රූපය ඔපමට්ටම් කරමින්...";
        else statusEl.textContent = "Wavely Logo එක්ක අවසන් කරමින්... ✨";
      }
    }, stepMs);
    return {
      finish() {
        clearInterval(timer);
        if (pctEl) pctEl.textContent = "100%";
        if (barEl) barEl.style.width = "100%";
      },
      stop() {
        clearInterval(timer);
      },
    };
  }

  async function handleSend(overridePrompt = null) {
    const rawText = (overridePrompt !== null ? overridePrompt : (inputEl?.value || "")).trim();
    const attachedPhoto = pendingPhoto ? { ...pendingPhoto } : null;
    const text = rawText || (attachedPhoto ? (activeMode === "photo" ? "Create a stunning cinematic portrait keeping my exact face" : "මේ ෆොටෝ එක බලලා මට විස්තර කියන්න") : "");
    if (!text) return;

    // Non-blocking chat while Photo/Video is currently generating!
    const isMediaMode = activeMode === "photo" || activeMode === "video";
    const effectiveMode = (isMediaMode && isMediaGenerating) ? "fast" : activeMode;

    if (effectiveMode !== "photo" && effectiveMode !== "video" && isChatBusy) return;

    if (!consumeQuota(effectiveMode)) {
      window.LuminaToast?.(`Daily ${effectiveMode.toUpperCase()} limit reached (5/day). Switch to Chat mode (Unlimited)!`);
      return;
    }

    const sess = getActiveSession(activeMode);
    const wasEmpty = sess.messages.length === 0;
    if (wasEmpty) sess.title = text.slice(0, 38);

    const userMsg = { role: "user", content: text, ts: Date.now() };
    if (attachedPhoto?.thumbUrl) userMsg.userImagePreview = attachedPhoto.thumbUrl;
    sess.messages.push(userMsg);

    if (inputEl && overridePrompt === null) {
      inputEl.value = "";
      inputEl.style.height = "auto";
    }
    if (attachedPhoto) clearPendingPhoto();
    saveSessions();

    // Preserve live generating card if media is currently rendering in this chat!
    if (isMediaGenerating && !wasEmpty && messagesEl) {
      messagesEl.insertAdjacentHTML("beforeend", renderStoredMessageHtml(userMsg));
    } else {
      renderMessages();
    }

    // Append live AI response container
    const row = document.createElement("div");
    row.className = "wai-msg-row assistant";
    const statusLabel = {
      fast: "හිතමින්...",
      pro: "Pro විශ්ලේෂණය කරමින්...",
      photo: "Generating HD Photo...",
      video: "Generating AI Video...",
      code: "Coding & Packaging ZIP...",
    }[effectiveMode] || "හිතමින්...";

    const initialInner = (effectiveMode === "photo" || effectiveMode === "video")
      ? createGeneratingCardHtml(effectiveMode === "video", statusLabel)
      : `<div class="wai-thinking"><i></i><i></i><i></i> <span>${statusLabel}</span></div>`;

    row.innerHTML = `
      <div class="wai-ai-wrap">
        <div class="wai-ai-icon"><img src="./assets/wavely-logo.png" alt="Wavely AI" style="width:100%;height:100%;object-fit:cover;border-radius:50%;" /></div>
        <div class="wai-ai-body">${initialInner}</div>
      </div>`;
    messagesEl.appendChild(row);
    scrollToMessageStart(row);
    const bodyEl = row.querySelector(".wai-ai-body");

    if (effectiveMode === "photo" || effectiveMode === "video") {
      isMediaGenerating = true;
      const ticker = startProgressTicker(bodyEl, effectiveMode === "video");
      try {
        if (effectiveMode === "photo") {
          const res = await callAiPhoto(text, attachedPhoto);
          ticker.finish();
          const msgObj = {
            role: "assistant",
            content: attachedPhoto
              ? `ඔයාගේ මූණේ හැඩය 100% ඒ විදියටම තියලා ඔයා ඉල්ලපු HD ෆොටෝ එක හැදුවා! ✨📸`
              : `ඔන්න ඔයා ඉල්ලපු HD ෆොටෝ එක හැදුවා! ✨🎨`,
            imageUrl: res.imageUrl,
            ts: Date.now(),
          };
          sess.messages.push(msgObj);
          saveSessions();
          setTimeout(() => {
            bodyEl.innerHTML = `
              <div>${renderMarkdown(msgObj.content)}</div>
              <div class="wai-media-card">
                <img src="${escapeHtml(res.imageUrl)}" alt="Wavely AI Photo" />
                <div class="wai-media-actions">
                  <a href="${escapeHtml(res.imageUrl)}" download="wavely_ai_photo.jpg" target="_blank" class="wai-btn-dl"><i class="fa-solid fa-download"></i> Save HD Photo</a>
                </div>
              </div>`;
            scrollChatToBottom();
          }, 260);
        } else {
          const res = await callAiVideo(text, attachedPhoto);
          ticker.finish();
          const msgObj = {
            role: "assistant",
            content: `ඔන්න ඔයා ඉල්ලපු AI වීඩියෝ එක සූදානම්! 🎬✨`,
            videoUrl: res.videoUrl,
            ts: Date.now(),
          };
          sess.messages.push(msgObj);
          saveSessions();
          setTimeout(() => {
            bodyEl.innerHTML = `
              <div>${renderMarkdown(msgObj.content)}</div>
              <div class="wai-media-card">
                <video src="${escapeHtml(res.videoUrl)}#t=0.1" controls autoplay loop muted playsinline preload="auto"></video>
                <div class="wai-media-actions">
                  <a href="${escapeHtml(res.videoUrl)}" download="wavely_ai_video.mp4" target="_blank" class="wai-btn-dl"><i class="fa-solid fa-download"></i> Download Video</a>
                </div>
              </div>`;
            scrollChatToBottom();
          }, 260);
        }
      } catch (err) {
        ticker.stop();
        refundQuota(effectiveMode);
        const errMsg = `සමාවෙන්න, දැන්ම ඒක හදන්න බැරි වුණා (${err?.message || "network error"}). ආයෙත් උත්සාහ කරන්න!`;
        bodyEl.innerHTML = `<span style="color:#fca5a5;">${escapeHtml(errMsg)}</span>`;
      } finally {
        isMediaGenerating = false;
      }
      return;
    }

    isChatBusy = true;
    try {
      if (effectiveMode === "code") {
        const res = await callAiBuildZip(text);
        const msgObj = { role: "assistant", content: res.summary || `Built **${res.zipName}**!`, zipData: res, ts: Date.now() };
        sess.messages.push(msgObj);
        saveSessions();
        animateFadeReveal(bodyEl, msgObj.content, () => {
          const dlHref = res.zipUrl || (res.zipBase64 ? `data:application/zip;base64,${res.zipBase64}` : "#");
          bodyEl.insertAdjacentHTML("beforeend", `
            <div class="wai-zip-card">
              <div style="font-weight:800;font-size:0.92rem;color:#5eead4;"><i class="fa-solid fa-file-zipper"></i> ${escapeHtml(res.zipName)} (${res.fileCount} files)</div>
              <div class="wai-zip-files">${(res.files || []).map((f) => `📄 ${escapeHtml(f)}`).join("<br>")}</div>
              <a href="${escapeHtml(dlHref)}" download="${escapeHtml(res.zipName)}" class="wai-btn-wavely"><i class="fa-solid fa-download"></i> Download ZIP</a>
            </div>`);
          scrollChatToBottom();
        });
      } else {
        const hist = sess.messages.slice(0, -1).map((m) => ({ role: m.role, content: m.content || "" }));
        let streamStarted = false;
        const res = await callAiChatStream(text, effectiveMode, hist, (partial) => {
          if (!streamStarted) {
            streamStarted = true;
            bodyEl.innerHTML = "";
          }
          bodyEl.innerHTML = `<div class="wai-fade-chunk">${renderMarkdown(partial)}</div>`;
          if (row.offsetHeight < (messagesEl?.clientHeight || 600) * 0.72) scrollToMessageStart(row);
        }, attachedPhoto);
        const msgObj = { role: "assistant", content: res.reply, showCreatorCard: !!res.showCreatorCard, ts: Date.now() };
        sess.messages.push(msgObj);
        saveSessions();
        bodyEl.innerHTML = renderMarkdown(res.reply);
        bindCopyButtons(bodyEl);
        if (res.showCreatorCard) {
          bodyEl.insertAdjacentHTML("beforeend", buildCreatorButtonsHtml());
        }
        scrollToMessageStart(row);
      }
    } catch (err) {
      refundQuota(effectiveMode);
      const errMsg = `සමාවෙන්න, දැන්ම උත්තර දෙන්න බැරි වුණා (${err?.message || "network error"}). ආයෙත් උත්සාහ කරන්න!`;
      bodyEl.innerHTML = `<span style="color:#fca5a5;">${escapeHtml(errMsg)}</span>`;
    } finally {
      isChatBusy = false;
    }
  }

  // ---- IN-CHAT @ai MENTION ENGINE (100% Live in EVERY DM & Group Chat!) ----
  async function handleInChatMention(roomId, promptText, senderProfile = null, recentHistory = []) {
    const db = window.LuminaFirebase?.db;
    if (!db || !roomId) return;
    const rawPrompt = String(promptText || "").replace(/@ai\b/ig, "").trim();
    const cleanPrompt = rawPrompt || "හලෝ Wavely AI! මොකද වෙන්නේ?";

    const wantsVideo = /\b(video|reel|clip|animation)\b|වීඩියෝ/i.test(cleanPrompt) && /\b(make|create|generate|hadanna|hadala|denna)\b|හදන්න|හදලා/i.test(cleanPrompt);
    const wantsPhoto = !wantsVideo && (/\b(photo|image|picture|pic|draw|art|logo|wallpaper)\b|ෆොටෝ|පින්තූර/i.test(cleanPrompt) && /\b(make|create|generate|draw|hadanna|hadala|denna)\b|හදන්න|හදලා|අඳින්න/i.test(cleanPrompt));

    const serverTs = window.firebase?.database?.ServerValue?.TIMESTAMP || Date.now();
    const fallbackUid = senderProfile?.uid || getActiveUid() || "wavely_ai";

    window.LuminaChat?.setAiTypingInRoom?.(roomId, true);
    const pushAiMessage = async (fields) => {
      window.LuminaChat?.setAiTypingInRoom?.(roomId, false);
      const now = Date.now();
      const baseMsg = {
        senderId: "wavely_ai",
        senderName: "Wavely AI",
        senderDp: "./assets/wavely-logo.png",
        ts: serverTs,
        isAiReply: true,
        ...fields,
      };
      try {
        await db.ref(`messages/${roomId}`).push(baseMsg);
      } catch (permErr) {
        // Automatic fallback if Firebase RTDB rules require senderId === auth.uid
        console.warn("[WavelyAI] Retrying in-chat push with auth uid fallback:", permErr?.message);
        await db.ref(`messages/${roomId}`).push({
          ...baseMsg,
          senderId: fallbackUid,
          isAiReply: true,
          senderName: "Wavely AI",
          senderDp: "./assets/wavely-logo.png",
        });
      }
      await db.ref(`rooms/${roomId}`).update({
        lastMessage: (fields.text || (fields.attachmentType?.startsWith("image") ? "🎨 AI Photo" : "🎬 AI Video")).slice(0, 160),
        lastMessageAt: serverTs,
        lastMessageTs: now,
        lastSenderId: "wavely_ai",
        lastSenderName: "Wavely AI",
        updatedAt: serverTs,
      }).catch(() => {});
    };

    try {
      if (wantsPhoto) {
        window.LuminaToast?.("Wavely AI HD ෆොටෝ එක හදනවා...");
        const res = await callAiPhoto(cleanPrompt);
        await pushAiMessage({
          text: `🎨 "${cleanPrompt}" සඳහා HD ෆොටෝ එක මෙන්න!`,
          attachmentUrl: res.imageUrl,
          attachmentType: "image/jpeg",
          attachmentName: "Wavely_AI_Photo.jpg",
        });
      } else if (wantsVideo) {
        window.LuminaToast?.("Wavely AI වීඩියෝ එක හදනවා...");
        const res = await callAiVideo(cleanPrompt);
        await pushAiMessage({
          text: `🎬 "${cleanPrompt}" සඳහා AI වීඩියෝ එක මෙන්න!`,
          attachmentUrl: res.videoUrl,
          attachmentType: "video/mp4",
          attachmentName: "Wavely_AI_Video.mp4",
        });
      } else {
        const hist = Array.isArray(recentHistory) ? recentHistory.slice(-8) : [];
        const res = await callAiChat(cleanPrompt, "fast", hist);
        await pushAiMessage({
          text: res.reply,
          aiCreatorCard: !!res.showCreatorCard,
        });
      }
    } catch (err) {
      window.LuminaChat?.setAiTypingInRoom?.(roomId, false);
      console.error("[WavelyAI] In-chat @ai reply failed:", err);
      await pushAiMessage({
        text: "Wavely AI දැනට ටිකක් busy — තත්පර කිහිපයකින් ආපහු `@ai` කියලා try කරන්න!",
      }).catch(() => {});
    }
  }

  function open() {
    warmUpAiServer();
    ensureDOM();
    loadSessions();
    updateQuotaBadge();
    renderMessages();
    overlayEl.classList.add("open");
    setTimeout(() => inputEl?.focus?.(), 120);
  }

  function close() {
    if (overlayEl) overlayEl.classList.remove("open");
  }

  function askAboutMessage(opts) {
    open();
    const txt = typeof opts === "string" ? opts : (opts?.text || opts?.caption || "");
    if (txt) {
      setMode("fast");
      handleSend(txt);
    }
  }

  function reloadForAccount() {
    loadSessions();
    if (overlayEl?.classList.contains("open")) {
      updateQuotaBadge();
      renderMessages();
    }
  }

  window.LuminaAI = {
    open,
    close,
    isOpen: () => !!overlayEl?.classList.contains("open"),
    askAboutMessage,
    handleInChatMention,
    reloadForAccount,
    clearSavedColorForThemePick: () => {},
    reapplySavedColor: () => {},
  };
})();
