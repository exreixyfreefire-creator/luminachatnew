/* ============================================================
   WAVELY v2.1 — MAIN APPLICATION CONTROLLER
   - Clean Paper Section Names + "Watch Discussion via YouTube" button
   - 1-Click 3-Account Switcher (Google select_account & Email) + Clean Reset
   - Instant real-time Firebase sync for Classes & Config
   - New User Onboarding, Splash Screen, Apple-style Back, Global Refresh
   ============================================================ */

window.LuminaToast = (message) => {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3400);
};

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

window.LuminaConfirmReplaceMedia = () => {
  return new Promise((resolve) => {
    const modal = document.getElementById("save-confirm-modal");
    const yesBtn = document.getElementById("save-confirm-yes");
    const noBtn = document.getElementById("save-confirm-no");
    if (!modal || !yesBtn || !noBtn) return resolve(true);
    const cleanup = (ans) => {
      modal.classList.add("hidden");
      yesBtn.onclick = null;
      noBtn.onclick = null;
      resolve(ans);
    };
    yesBtn.onclick = () => cleanup(true);
    noBtn.onclick = () => cleanup(false);
    modal.classList.remove("hidden");
  });
};

function getSavedMediaSet() {
  try { return new Set(JSON.parse(localStorage.getItem("lumina_saved_media_urls") || "[]")); }
  catch { return new Set(); }
}
function markMediaUrlSaved(url) {
  if (!url) return;
  const set = getSavedMediaSet();
  set.add(url);
  try { localStorage.setItem("lumina_saved_media_urls", JSON.stringify(Array.from(set).slice(-300))); } catch {}
}

window.LuminaDirectSave = async (url, filename = "lumina_media", kind = "File", silent = false, opts = {}) => {
  if (!url) return false;
  const labelMap = {
    image: "Image saved successfully",
    video: "Video saved successfully",
    album: "Album saved successfully",
    music: "Music saved successfully",
    audio: "Music saved successfully",
    file: "File saved successfully"
  };
  const toastMsg = labelMap[(kind || "file").toLowerCase()] || "File saved successfully";

  if (!opts.skipDupCheck && getSavedMediaSet().has(url)) {
    const ok = await window.LuminaConfirmReplaceMedia();
    if (!ok) return false;
  }

  try {
    let blob = null;
    if (url.startsWith("data:") || url.startsWith("blob:")) {
      const r = await fetch(url);
      blob = await r.blob();
    } else {
      try {
        const r = await fetch(url, { mode: "cors" });
        if (!r.ok) throw new Error("cors_failed");
        blob = await r.blob();
      } catch (_) {
        const proxyUrl = `https://luminachatnew.onrender.com/api/media/proxy-download?url=${encodeURIComponent(url)}&filename=${encodeURIComponent(filename || "Wavely_Media")}`;
        const pr = await fetch(proxyUrl);
        if (!pr.ok) throw new Error("proxy_failed");
        blob = await pr.blob();
      }
    }

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const isMediaForGallery = kind === "image" || kind === "video" || kind === "album";
    if (isIOS && isMediaForGallery && !opts.forceDownload && navigator.share && navigator.canShare) {
      try {
        const fileObj = new File([blob], filename || "lumina_media.jpg", { type: blob.type || (kind === "video" ? "video/mp4" : "image/jpeg") });
        if (navigator.canShare({ files: [fileObj] })) {
          await navigator.share({ files: [fileObj] });
          markMediaUrlSaved(url);
          if (!silent) window.LuminaToast?.(toastMsg);
          return true;
        }
      } catch (shareErr) {
        if (shareErr && shareErr.name === "AbortError") return false;
      }
    }

    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = filename || "lumina_media";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(objUrl), 4000);
    markMediaUrlSaved(url);
    if (!silent) window.LuminaToast?.(toastMsg);
    return true;
  } catch {
    if (!silent) window.LuminaToast?.("Could not save media. Please check your connection.");
    return false;
  }
};

window.LuminaDirectSaveAlbum = async (items = []) => {
  if (!items.length) return false;
  const savedSet = getSavedMediaSet();
  const hasAnySaved = items.some((it) => it?.url && savedSet.has(it.url));
  if (hasAnySaved) {
    const ok = await window.LuminaConfirmReplaceMedia();
    if (!ok) return false;
  }

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIOS && navigator.share && navigator.canShare) {
    try {
      const files = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const r = await fetch(it.url, { mode: "cors" });
        if (!r.ok) continue;
        const b = await r.blob();
        files.push(new File([b], it.name || `Wavely_Album_${i + 1}.jpg`, { type: b.type || "image/jpeg" }));
      }
      if (files.length && navigator.canShare({ files })) {
        await navigator.share({ files });
        items.forEach((it) => markMediaUrlSaved(it.url));
        window.LuminaToast?.("Album saved successfully");
        return true;
      }
    } catch (e) {
      if (e && e.name === "AbortError") return false;
    }
  }

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    await window.LuminaDirectSave(it.url, it.name || `Wavely_Album_${i + 1}.jpg`, "album", true, { skipDupCheck: true, forceDownload: true });
    await new Promise((r) => setTimeout(r, 220));
  }
  window.LuminaToast?.("Album saved successfully");
  return true;
};

window.LuminaLightbox = (() => {
  let state = { items: [], index: 0, caption: "", canDeleteEveryone: false, onDeleteMe: null, onDeleteEveryone: null };
  let bound = false;

  function hideMenu() {
    document.getElementById("lb-more-menu")?.classList.add("hidden");
  }

  function stepItem(delta) {
    if (state.items.length <= 1) return;
    state.index = (state.index + delta + state.items.length) % state.items.length;
    render();
  }

  function bindControls() {
    if (bound) return;
    bound = true;

    document.getElementById("lb-more-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      document.getElementById("lb-more-menu")?.classList.toggle("hidden");
    });

    document.getElementById("media-lightbox")?.addEventListener("click", (e) => {
      if (!e.target.closest(".lb-more-wrap")) hideMenu();
    });

    const swipeArea = document.getElementById("lightbox-swipe-area");
    if (swipeArea) {
      let sx = 0, sy = 0;
      swipeArea.addEventListener("touchstart", (e) => {
        sx = e.touches[0].clientX;
        sy = e.touches[0].clientY;
      }, { passive: true });
      swipeArea.addEventListener("touchend", (e) => {
        const dx = e.changedTouches[0].clientX - sx;
        const dyRaw = e.changedTouches[0].clientY - sy;
        const absX = Math.abs(dx);
        const absY = Math.abs(dyRaw);
        if (dyRaw > 48 && absY > absX * 1.1) {
          close();
          return;
        }
        if (absX > 40 && absY < 85 && state.items.length > 1) {
          stepItem(dx < 0 ? 1 : -1);
        }
      }, { passive: true });
    }

    document.addEventListener("keydown", (e) => {
      const lb = document.getElementById("media-lightbox");
      if (!lb || lb.classList.contains("hidden")) return;
      if (e.key === "ArrowRight") stepItem(1);
      else if (e.key === "ArrowLeft") stepItem(-1);
    });

    document.getElementById("lb-save-btn")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      hideMenu();
      const cur = state.items[state.index];
      if (!cur) return;
      const isVid = cur.type?.startsWith("video/") || /\.(mp4|mov|webm)$/i.test(cur.name || cur.url || "");
      await window.LuminaDirectSave(cur.url, cur.name || (isVid ? `Wavely_Video_${Date.now()}.mp4` : `Wavely_Photo_${Date.now()}.jpg`), isVid ? "video" : "image");
    });
    document.getElementById("lb-forward-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      closeMoreMenu();
      const cur = state.items[state.index];
      if (!cur) return;
      const isVid = cur.type === "video" || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(cur.url || "");
      const fwdMsg = state.msg || {
        text: state.caption || "",
        attachmentUrl: cur.url,
        attachmentName: cur.name || (isVid ? "Wavely_Video.mp4" : "Wavely_Photo.jpg"),
        attachmentType: isVid ? "video/mp4" : "image/jpeg"
      };
      close();
      window.LuminaChat?.openForwardModal?.(fwdMsg);
    });
    document.getElementById("lb-sticker-btn")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      closeMoreMenu();
      const cur = state.items[state.index];
      if (!cur) return;
      const isVid = cur.type === "video" || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(cur.url || "");
      if (isVid) {
        window.LuminaToast?.("Open a photo to create a sticker.");
        return;
      }
      await window.LuminaChat?.addCustomStickerFromUrl?.(cur.url);
    });
    document.getElementById("lb-save-all-btn")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      hideMenu();
      await window.LuminaDirectSaveAlbum(state.items);
    });
    document.getElementById("lb-del-me-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      hideMenu();
      const cb = state.onDeleteMe;
      close();
      cb?.();
    });
    document.getElementById("lb-del-all-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      hideMenu();
      const cb = state.onDeleteEveryone;
      close();
      cb?.();
    });
  }

  function render() {
    hideMenu();
    const cur = state.items[state.index];
    if (!cur) return;
    const isVid = cur.type?.startsWith("video/") || /\.(mp4|mov|webm)$/i.test(cur.name || cur.url || "");
    const imgEl = document.getElementById("lightbox-img");
    const vidEl = document.getElementById("lightbox-video");
    if (isVid) {
      imgEl?.classList.add("hidden");
      if (vidEl) {
        vidEl.classList.remove("hidden");
        vidEl.pause();
        vidEl.src = cur.blobUrl || cur.url;
        if (!cur.blobUrl && cur.url && !cur.url.startsWith("blob:") && !cur.url.startsWith("data:")) {
          fetch(cur.url).then((r) => r.blob()).then((b) => {
            const bu = URL.createObjectURL(b);
            cur.blobUrl = bu;
            if (!document.getElementById("media-lightbox")?.classList.contains("hidden")) {
              vidEl.src = bu;
            }
          }).catch(() => {});
        }
      }
    } else {
      if (vidEl) { vidEl.pause(); vidEl.classList.add("hidden"); }
      if (imgEl) { imgEl.classList.remove("hidden"); imgEl.src = cur.url; }
    }

    const isAlbum = state.items.length > 1;
    const counter = document.getElementById("lightbox-counter");
    if (counter) {
      counter.textContent = `${state.index + 1} / ${state.items.length}`;
      counter.classList.toggle("hidden", !isAlbum);
    }
    const saveLab = document.getElementById("lb-save-label");
    if (saveLab) saveLab.textContent = isVid ? "Save Video" : "Save Photo";
    document.getElementById("lb-save-btn")?.classList.remove("hidden");
    document.getElementById("lb-save-all-btn")?.classList.toggle("hidden", !isAlbum);
    document.getElementById("lb-del-me-btn")?.classList.toggle("hidden", !state.onDeleteMe);
    document.getElementById("lb-del-all-btn")?.classList.toggle("hidden", !(state.canDeleteEveryone && state.onDeleteEveryone));
    const capEl = document.getElementById("lightbox-caption");
    if (capEl) {
      capEl.textContent = state.caption || "";
      capEl.classList.toggle("hidden", !state.caption);
    }
  }

  function open(srcOrOpts) {
    if (!srcOrOpts) return;
    bindControls();
    if (typeof srcOrOpts === "string") {
      state = { items: [{ url: srcOrOpts, name: "Wavely_Photo.jpg" }], index: 0, caption: "", canDeleteEveryone: false, onDeleteMe: null, onDeleteEveryone: null };
    } else {
      state = {
        items: Array.isArray(srcOrOpts.items) && srcOrOpts.items.length ? srcOrOpts.items : [{ url: srcOrOpts.url, name: srcOrOpts.name || "Wavely_Photo.jpg", type: srcOrOpts.type || "" }],
        index: Number(srcOrOpts.index) || 0,
        caption: srcOrOpts.caption || "",
        canDeleteEveryone: !!srcOrOpts.canDeleteEveryone,
        onDeleteMe: srcOrOpts.onDeleteMe || null,
        onDeleteEveryone: srcOrOpts.onDeleteEveryone || null,
          msg: srcOrOpts.msg || null
      };
    }
    render();
    document.getElementById("media-lightbox").classList.remove("hidden");
  }

  function close() {
    hideMenu();
    const vidEl = document.getElementById("lightbox-video");
    if (vidEl) vidEl.pause();
    document.getElementById("media-lightbox")?.classList.add("hidden");
  }

  return { open, close };
})();

// Lightweight standalone PDF fallback for PDF attachments sent inside Chat
window.LuminaPDFViewer = {
  init: () => {},
  close: () => {},
  open: (url) => {
    if (url) window.open(url, "_blank", "noopener,noreferrer");
  },
};

window.LuminaApp = (() => {
  const DEFAULT_BACKEND_URL = "https://luminachatnew.onrender.com";
  let navState = { year: null, category: null, teacherId: null, paperSubtype: null, lessonId: null };
  let activeView = "messages";
  let liveResources = {};
  let liveLessonTutes = {};

  function normalizePaperSection(sec) {
    const raw = String(sec.label || "").toLowerCase();
    const isVideo = sec.kind === "video" || raw.includes("discussion") || raw.includes("video") || raw.includes("youtube");

    if (isVideo) {
      if (raw.includes("mcq") || raw.includes("cq") || raw.includes("q ")) {
        return { label: "MCQ DISCUSSION", order: 7, kind: "video" };
      }
      if (raw.includes("essay") || raw.includes("ssay") || raw.includes("structured") || raw.includes("y ")) {
        return { label: "ESSAY DISCUSSION", order: 8, kind: "video" };
      }
      return { label: "PAPER DISCUSSION", order: 9, kind: "video" };
    }

    const isMarking = raw.includes("marking") || raw.includes("scheme") || raw.includes("review") || raw.includes("answer");
    const isMcq = raw.includes("mcq") || raw.includes("cq") || /\bq\s+(review|marking|paper)/i.test(raw);
    const isEssay = raw.includes("essay") || raw.includes("ssay") || /\by\s+(marking|paper|review)/i.test(raw);

    if (isMcq && isMarking) return { label: "MCQ MARKINGS", order: 2, kind: "pdf" };
    if (isMcq) return { label: "MCQ PAPERS", order: 1, kind: "pdf" };
    if (isEssay && isMarking) return { label: "ESSAY MARKINGS", order: 4, kind: "pdf" };
    if (isEssay) return { label: "ESSAY PAPERS", order: 3, kind: "pdf" };
    if (isMarking) return { label: "FULL MARKINGS", order: 6, kind: "pdf" };
    return { label: "FULL PAPERS", order: 5, kind: "pdf" };
  }

  function getVisibilityConfig() {
    return JSON.parse(localStorage.getItem("lumina_visibility") || "{}");
  }
  function saveVisibilityConfig(cfg) {
    localStorage.setItem("lumina_visibility", JSON.stringify(cfg));
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref("config/visibility").set(cfg).catch(() => {});
    }
    renderClassesStage();
  }

  function getSyllabusForSubject(subjectId, includeHidden = false) {
    const custom = JSON.parse(localStorage.getItem("lumina_custom_syllabus") || "{}");
    const defaults = window.LuminaSyllabus.defaultSyllabus[subjectId] || [];
    const defaultById = Object.fromEntries(defaults.map((d) => [d.id, d]));
    const rawList = (custom[subjectId] || defaults).slice();
    const list = rawList.map((item) => {
      if (item && defaultById[item.id] && !String(item.title || "").includes("—")) {
        return { ...item, title: defaultById[item.id].title };
      }
      return item;
    }).sort((a, b) => (a.order || 0) - (b.order || 0));
    return includeHidden ? list : list.filter((l) => !l.hidden);
  }

  function getUiDesign() {
    return localStorage.getItem("lumina_user_ui_design") || localStorage.getItem("lumina_ui_design") || "liquid-glass";
  }

  function syncHomeThemeCircle(id) {
    const themes = window.LuminaSyllabus.uiThemes || [];
    const meta = themes.find((t) => t.id === id) || themes[0];
    const fill = document.getElementById("home-theme-circle-fill");
    if (fill && meta) fill.style.background = meta.swatch;
    document.querySelectorAll("#home-theme-popover .theme-dot-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.themeDot === id);
    });
  }

  function applyUiDesign(designId, isUserPick = false) {
    const id = designId || "liquid-glass";
    if (isUserPick) {
      localStorage.setItem("lumina_user_ui_design", id);
    }
    localStorage.setItem("lumina_ui_design", id);
    const html = document.documentElement;
    html.dataset.uiDesign = id;
    const themeMeta = (window.LuminaSyllabus.uiThemes || []).find((t) => t.id === id);
    if (themeMeta) {
      html.dataset.theme = themeMeta.mode === "light" ? "light" : "dark";
    }
    syncHomeThemeCircle(id);
    if (isUserPick) {
      window.LuminaAI?.clearSavedColorForThemePick?.();
    } else {
      window.LuminaAI?.reapplySavedColor?.();
    }
  }

  function initHomeThemePicker() {
    if (window.navigator.standalone === true || window.matchMedia?.("(display-mode: standalone)")?.matches) {
      document.documentElement.classList.add("ios-standalone");
    }
    const btn = document.getElementById("home-theme-circle-btn");
    const pop = document.getElementById("home-theme-popover");
    if (!btn || !pop) return;
    const themes = window.LuminaSyllabus.uiThemes || [];
    const currentId = getUiDesign();
    pop.innerHTML = themes.map((t) => `
      <button type="button" class="theme-dot-btn ${t.id === currentId ? "active" : ""}" data-theme-dot="${t.id}" title="${t.name}" aria-label="${t.name}" style="background:${t.swatch};"></button>
    `).join("");
    syncHomeThemeCircle(currentId);

    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      pop.classList.toggle("hidden");
    });
    pop.querySelectorAll(".theme-dot-btn").forEach((dot) => {
      dot.addEventListener("click", (e) => {
        e.stopPropagation();
        const picked = dot.dataset.themeDot;
        applyUiDesign(picked, true);
        pop.classList.add("hidden");
      });
    });
    document.addEventListener("click", (e) => {
      if (!e.target.closest("#home-theme-picker")) pop.classList.add("hidden");
    });
  }

  function applyUiColor(colorId) {
    const colors = window.LuminaSyllabus.uiColors || [];
    const meta = colors.find((c) => c.id === colorId);
    if (!meta) return;
    localStorage.setItem("lumina_ui_color", meta.id);
    document.documentElement.style.setProperty("--accent", meta.accent);
    document.documentElement.style.setProperty("--accent-2", meta.accent2);
  }

  function saveUiColor(colorId) {
    applyUiColor(colorId);
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref("config/uiColor").set(colorId).catch(() => {});
    }
  }

  function saveUiDesign(designId) {
    applyUiDesign(designId);
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref("config/uiDesign").set(designId).catch(() => {});
    }
  }

  const LEGACY_CARD_MAP = {
    "poster-vivid": "vivid-glass-poster",
    "blueprint-grid": "blueprint-studio",
    "neo-brutal": "liquid-prism",
    "split-banner": "obsidian-ribbon",
    "neon-cyber": "cyber-holo",
    "aurora-mesh": "aurora-silk",
    "editorial-mag": "editorial-luxe",
    "neumorph-soft": "sculpted-orb",
    "diagonal-slash": "diagonal-glass",
    "hologram-foil": "prism-foil"
  };

  function normalizeCardDesignId(id) {
    if (!id) return "classic";
    return LEGACY_CARD_MAP[id] || id;
  }

  function getUserCardStorageKey() {
    const uid = window.LuminaFirebase?.auth?.currentUser?.uid || "guest";
    return `lumina_user_card_design_${uid}`;
  }

  function readUserCardPref() {
    try {
      const raw = localStorage.getItem(getUserCardStorageKey());
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id) return { id: normalizeCardDesignId(parsed.id), updatedAt: Number(parsed.updatedAt || 0) };
    } catch {}
    return null;
  }

  function readAdminCardPref() {
    try {
      const raw = localStorage.getItem("lumina_admin_card_design_meta");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.id) return { id: normalizeCardDesignId(parsed.id), updatedAt: Number(parsed.updatedAt || 0) };
      }
    } catch {}
    return { id: normalizeCardDesignId(localStorage.getItem("lumina_card_design") || "classic"), updatedAt: 0 };
  }

  function getCardGraphicDesign() {
    const userPref = readUserCardPref();
    const adminPref = readAdminCardPref();
    if (userPref && userPref.updatedAt >= adminPref.updatedAt) return userPref.id;
    return adminPref.id || "classic";
  }

  function applyCardGraphicDesign(designId, isUserPick = false) {
    const id = normalizeCardDesignId(designId || "classic");
    if (isUserPick) {
      applyUserCardGraphicDesign(id);
      return;
    }
    localStorage.setItem("lumina_card_design", id);
    document.documentElement.dataset.cardDesign = id;
    renderSettingsCardDesignPicker();
  }

  function applyUserCardGraphicDesign(designId, opts = {}) {
    const uid = window.LuminaFirebase?.auth?.currentUser?.uid || null;
    const key = getUserCardStorageKey();
    if (!designId) {
      try { localStorage.removeItem(key); localStorage.removeItem("lumina_user_card_design"); } catch {}
      if (!opts.skipFirebase && uid && window.LuminaFirebase?.isLive && window.LuminaFirebase?.db) {
        window.LuminaFirebase.db.ref(`users/${uid}/cardGraphicDesign`).remove().catch(() => {});
      }
      const fallback = readAdminCardPref().id || "classic";
      document.documentElement.dataset.cardDesign = fallback;
      renderSettingsCardDesignPicker();
      return fallback;
    }
    const id = normalizeCardDesignId(designId);
    const payload = { id, updatedAt: Number(opts.updatedAt || Date.now()) };
    try { localStorage.setItem(key, JSON.stringify(payload)); } catch {}
    document.documentElement.dataset.cardDesign = id;
    renderSettingsCardDesignPicker();
    if (!opts.skipFirebase && uid && window.LuminaFirebase?.isLive && window.LuminaFirebase?.db) {
      window.LuminaFirebase.db.ref(`users/${uid}/cardGraphicDesign`).set(payload).catch(() => {});
    }
    return id;
  }

  function saveCardGraphicDesign(designId) {
    const id = normalizeCardDesignId(designId || "classic");
    const payload = { id, updatedAt: Date.now() };
    try {
      localStorage.setItem("lumina_card_design", id);
      localStorage.setItem("lumina_admin_card_design_meta", JSON.stringify(payload));
      localStorage.removeItem(getUserCardStorageKey());
      localStorage.removeItem("lumina_user_card_design");
    } catch {}
    document.documentElement.dataset.cardDesign = id;
    renderSettingsCardDesignPicker();
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref("config").update({
        cardGraphicDesign: id,
        cardGraphicDesignMeta: payload
      }).catch(() => {});
    }
  }

  function renderSettingsCardDesignPicker() { /* removed in standalone Chat+AI mode */ }

  function getSubjectGraphicSvg(kind) {
    if (kind === "physics") {
      return `<svg viewBox="0 0 180 120" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <ellipse cx="64" cy="60" rx="44" ry="18" transform="rotate(30 64 60)"/>
        <ellipse cx="64" cy="60" rx="44" ry="18" transform="rotate(-30 64 60)"/>
        <ellipse cx="64" cy="60" rx="44" ry="18" transform="rotate(90 64 60)"/>
        <circle cx="64" cy="60" r="8" fill="currentColor" stroke="none"/>
        <path d="M122 34 C132 14, 146 14, 152 34 C158 54, 170 54, 176 34"/>
        <path d="M124 88 L142 62 L152 80 L172 56"/>
      </svg>`;
    }
    if (kind === "chemistry") {
      return `<svg viewBox="0 0 180 120" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M48 20 H76 M54 20 V48 L30 92 C27 98 31 104 38 104 H86 C93 104 97 98 94 92 L70 48 V20"/>
        <path d="M40 76 H84" stroke-dasharray="6 6"/>
        <circle cx="54" cy="88" r="3" fill="currentColor" stroke="none"/>
        <circle cx="68" cy="92" r="2.5" fill="currentColor" stroke="none"/>
        <polygon points="140,22 164,36 164,62 140,76 116,62 116,36"/>
        <circle cx="140" cy="49" r="11"/>
        <line x1="118" y1="92" x2="152" y2="92"/>
        <circle cx="114" cy="92" r="4" fill="currentColor" stroke="none"/>
        <circle cx="158" cy="92" r="7"/>
      </svg>`;
    }
    if (kind === "biology") {
      return `<svg viewBox="0 0 180 120" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M42 18 C82 36, 82 54, 42 72 C24 80, 24 98, 42 106"/>
        <path d="M84 18 C44 36, 44 54, 84 72 C102 80, 102 98, 84 106"/>
        <line x1="52" y1="32" x2="74" y2="32"/>
        <line x1="54" y1="54" x2="72" y2="54"/>
        <line x1="46" y1="86" x2="80" y2="86"/>
        <path d="M118 98 C118 52, 140 24, 168 18 C166 56, 152 84, 118 98 Z"/>
        <path d="M118 98 L154 44"/>
      </svg>`;
    }
    if (kind === "combined_maths") {
      return `<svg viewBox="0 0 180 120" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M42 22 C30 22, 30 36, 30 60 C30 84, 30 98, 18 98"/>
        <path d="M92 26 H54 L76 60 L54 94 H92"/>
        <path d="M112 22 V96 H172"/>
        <path d="M118 88 Q144 16, 168 88"/>
      </svg>`;
    }
    if (kind === "theory" || kind === "revision" || kind === "rapid_revision" || kind === "papers") {
      if (kind === "papers") {
        return `<svg viewBox="0 0 180 120" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <rect x="34" y="18" width="66" height="84" rx="10"/>
          <line x1="50" y1="40" x2="84" y2="40"/><line x1="50" y1="56" x2="84" y2="56"/><line x1="50" y1="72" x2="72" y2="72"/>
          <circle cx="136" cy="68" r="24"/><path d="M126 68 L134 76 L148 58"/>
        </svg>`;
      }
      if (kind === "revision" || kind === "rapid_revision") {
        return `<svg viewBox="0 0 180 120" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <polygon points="88,14 40,68 78,68 68,106 122,50 84,50"/>
          <path d="M134 32 L156 32 M142 54 L166 54 M130 76 L154 76"/>
        </svg>`;
      }
      return `<svg viewBox="0 0 180 120" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M32 28 C58 20, 82 24, 92 36 V100 C82 88, 58 84, 32 92 Z"/>
        <path d="M152 28 C126 20, 102 24, 92 36 V100 C102 88, 126 84, 152 92 Z"/>
      </svg>`;
    }
    return `<svg viewBox="0 0 180 120" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <polygon points="90,18 158,48 90,78 22,48"/>
      <path d="M46 60 V88 C46 98, 134 98, 134 88 V60"/>
      <line x1="158" y1="48" x2="158" y2="86"/>
    </svg>`;
  }
  function saveSyllabusForSubject(subjectId, lessons) {
    const custom = JSON.parse(localStorage.getItem("lumina_custom_syllabus") || "{}");
    custom[subjectId] = lessons;
    localStorage.setItem("lumina_custom_syllabus", JSON.stringify(custom));
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref(`config/syllabus/${subjectId}`).set(lessons).catch(() => {});
    }
    renderClassesStage();
  }

  function getIntegrations() {
    const saved = JSON.parse(localStorage.getItem("lumina_integrations") || "{}");
    return { backendUrl: DEFAULT_BACKEND_URL, ...saved, backendUrl: saved.backendUrl || DEFAULT_BACKEND_URL };
  }
  function saveIntegrations(cfg) {
    localStorage.setItem("lumina_integrations", JSON.stringify(cfg));
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref("config/integrations").set(cfg).catch(() => {});
    }
  }

  function getSocialAndDownloadLinks() {
    const defaults = {
      android: "#download-android",
      ios: "#download-ios",
      windows: "https://apps.microsoft.com/detail/9P0393ZLCZ4G",
      tiktok: "https://tiktok.com",
      whatsapp: "https://whatsapp.com",
      telegram: "https://t.me",
      instagram: "https://instagram.com",
      facebook: "https://facebook.com"
    };
    return { ...defaults, ...JSON.parse(localStorage.getItem("lumina_links") || "{}") };
  }
  function saveSocialAndDownloadLinks(links) {
    localStorage.setItem("lumina_links", JSON.stringify(links));
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref("config/links").set(links).catch(() => {});
    }
    renderHomeFooterWidgets();
  }

  function getInfoBoxConfig() {
    const defaults = {
      title: "Welcome to Wavely",
      en: "Welcome to Wavely! Enjoy fast Liquid Glass messaging, voice & video calls, and Wavely AI.",
      si: "Wavely වෙත සාදරයෙන් පිළිගනිමු! වේගවත් messaging, voice & video calls සහ Wavely AI දැන් ඔබට භාවිතා කළ හැක.",
      ta: "Wavely-க்கு வரவேற்கிறோம்! வேகமான செய்தி, அழைப்புகள் மற்றும் Wavely AI இப்போது உங்களுக்காக.",
      enabled: true,
      version: 2
    };
    return { ...defaults, ...JSON.parse(localStorage.getItem("lumina_info_box") || "{}") };
  }
  function saveInfoBoxConfig(info) {
    localStorage.setItem("lumina_info_box", JSON.stringify(info));
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref("config/infoBox").set(info).catch(() => {});
    }
  }

  function openTrilingualInfoBox() {
    const info = getInfoBoxConfig();
    document.getElementById("info-box-title").textContent = info.title;
    document.getElementById("info-text-en").textContent = info.en;
    document.getElementById("info-text-si").textContent = info.si;
    document.getElementById("info-text-ta").textContent = info.ta;
    document.getElementById("trilingual-info-modal").classList.remove("hidden");
  }

  function openOnboardingModal(profile) {
    document.getElementById("ob-name").value = profile.name || "";
    document.getElementById("ob-username").value = profile.username || "";
    document.getElementById("ob-phone").value = profile.phone || "";
    if (document.getElementById("ob-hide-phone")) document.getElementById("ob-hide-phone").checked = !!profile.hidePhone;
    if (document.getElementById("ob-hide-email")) document.getElementById("ob-hide-email").checked = !!profile.hideEmail;
    if (document.getElementById("ob-username-discover")) document.getElementById("ob-username-discover").value = (profile.usernameDiscoverability === "nobody") ? "nobody" : "everyone";
    // batchYear removed in Wavely
    document.getElementById("onboarding-modal").classList.remove("hidden");
  }

  function syncAdminButtonVisibility(profile) {
    const target = profile !== undefined ? profile : window.LuminaFirebase?.profile;
    const isAdmin = !!window.LuminaFirebase?.isSuperAdmin?.(target);
    const adminBtn = document.getElementById("admin-quick-btn");
    if (adminBtn) {
      adminBtn.classList.toggle("hidden", !isAdmin);
      adminBtn.setAttribute("aria-hidden", String(!isAdmin));
    }
    return isAdmin;
  }

  function applyProfileToUI(profile) {
    document.getElementById("top-user-dp").src = profile.dp || "./assets/wavely-logo.png";
    document.getElementById("settings-dp-preview").src = profile.dp || "./assets/wavely-logo.png";
    if (profile.cover) document.getElementById("settings-cover-preview").src = profile.cover;
    document.getElementById("settings-display-name").value = profile.name || "";
    document.getElementById("settings-username").value = profile.username || "";
    if (document.getElementById("settings-phone")) document.getElementById("settings-phone").value = profile.phone || "";
    if (document.getElementById("settings-hide-phone")) document.getElementById("settings-hide-phone").checked = !!profile.hidePhone;
    if (document.getElementById("settings-hide-email")) document.getElementById("settings-hide-email").checked = !!profile.hideEmail;
    const udVal = (profile.usernameDiscoverability === "nobody") ? "nobody" : "everyone";
    if (document.getElementById("settings-username-discover")) document.getElementById("settings-username-discover").value = udVal;
    if (document.getElementById("privacy-username-discover")) document.getElementById("privacy-username-discover").value = udVal;
    if (document.getElementById("nl-priv-usernameDiscoverability")) document.getElementById("nl-priv-usernameDiscoverability").value = udVal;
    // batchYear removed in Wavely
    document.getElementById("settings-bio").value = profile.bio || "";
    syncAdminButtonVisibility(profile);
    renderAccountSwitcher();
  }

  function showSwitchSuccessPopup(profile) {
    const rawUname = (profile?.username || profile?.name || "user").replace(/^@/, "");
    const modal = document.getElementById("wavely-account-switched-modal");
    const unameEl = document.getElementById("wavely-switched-username");
    const okBtn = document.getElementById("wavely-switched-ok-btn");
    if (modal && unameEl) {
      unameEl.textContent = `To @${rawUname}`;
      modal.classList.remove("hidden");
      if (okBtn) okBtn.onclick = () => modal.classList.add("hidden");
      return;
    }
    window.LuminaToast?.(`Account Switched to @${rawUname}`);
  }

  function onAccountSwitched(profile) {
    window.LuminaAdmin?.handleAccountChanged?.(profile);
    applyProfileToUI(profile);
    window.LuminaFirebase.profile = profile;
    window.LuminaChat?.resetForAccount?.(profile);
    window.LuminaCalls?.initForUser?.(profile?.uid);
    window.LuminaAI?.reloadForAccount?.(profile);
    renderClassesStage();
    showSwitchSuccessPopup(profile);
  }

  function pushNavHistory() {
    try { history.pushState({ lumina: true, view: activeView, nav: { ...navState } }, ""); } catch {}
  }

  function updateBackButton() {
    const btn = document.getElementById("ios-back-btn");
    if (!btn) return;
    // Never show Back button on main bottom-nav tabs (Status, Chats, Calls, Settings)
    btn.classList.add("hidden");
  }

  function handleAppleBack() {
    if (!document.getElementById("media-lightbox").classList.contains("hidden")) {
      window.LuminaLightbox.close(); return;
    }
    if (!document.getElementById("pdf-viewer-modal").classList.contains("hidden")) {
      window.LuminaPDFViewer?.close?.(); return;
    }
    if (!document.getElementById("video-player-modal").classList.contains("hidden")) {
      window.LuminaVideoPlayer?.close?.(); return;
    }
    const aiShell = document.getElementById("lai-shell");
    if (aiShell && aiShell.classList.contains("open")) {
      document.getElementById("lai-back-lumina")?.click();
      return;
    }
    const openBackdrop = [
      "wavely-member-action-modal", "wavely-confirm-delete-modal", "wavely-exit-group-modal", "wavely-pin-duration-modal",
      "nl-pin-duration-modal", "nl-privacy-picker-modal", "wavely-create-room-modal",
      "nl-rich-profile-modal", "vpn-popup-modal", "room-info-modal", "msg-context-overlay",
      "chat-preview-overlay", "msg-info-modal", "forward-modal", "user-profile-modal",
      "status-viewer-modal", "status-composer-modal", "new-chat-modal", "admin-lock-modal",
      "trilingual-info-modal", "phy-books-modal", "lesson-tutes-modal"
    ].find((id) => !document.getElementById(id)?.classList.contains("hidden"));
    if (openBackdrop) {
      if (openBackdrop === "status-viewer-modal" && window.LuminaChat?.closeStatusViewerClean) {
        window.LuminaChat.closeStatusViewerClean();
      } else if (openBackdrop === "msg-info-modal" && window.LuminaChat?.closeMessageInfoModal) {
        window.LuminaChat.closeMessageInfoModal();
      } else {
        document.getElementById(openBackdrop).classList.add("hidden");
      }
      return;
    }

    if (activeView === "messages" && window.LuminaChat?.isRoomOpen?.()) {
      window.LuminaChat.closeRoom();
      return;
    }
    if (activeView !== "home") {
      switchView("home");
      return;
    }
    if (navState.lessonId) navState.lessonId = null;
    else if (navState.paperSubtype) navState.paperSubtype = null;
    else if (navState.teacherId) navState.teacherId = null;
    else if (navState.category) navState.category = null;
    else if (navState.year) navState.year = null;
    renderClassesStage();
  }

  function switchView(viewName) {
    if (viewName === "lumina-ai") {
      if (typeof window.LuminaAI?.open === "function") {
        window.LuminaAI.open();
      } else {
        window.LuminaToast?.("Wavely AI is loading...");
      }
      return;
    }
    if (viewName === "home" || viewName === "admin") {
      viewName = "messages";
    }
    document.body.classList.toggle("in-messages-view", viewName === "messages");
    if (viewName !== "messages") {
      window.LuminaChat?.closeStatusViewerClean?.();
      window.LuminaChat?.stopAllChatMedia?.();
      document.body.classList.remove("in-chat-room");
    } else if (viewName === "messages" && window.LuminaChat?.isRoomOpen?.()) {
      document.body.classList.add("in-chat-room");
    }
    activeView = viewName;
    document.querySelectorAll(".app-view").forEach((v) => v.classList.remove("active"));
    document.getElementById(`view-${viewName}`)?.classList.add("active");
    document.querySelectorAll(".nav-item").forEach((b) => {
      b.classList.toggle("active", b.dataset.nav === viewName);
    });
    window.WavelySyncNavSlider?.(viewName);
    if (viewName === "settings") { renderAccountSwitcher(); window.WavelyRefreshSettingsProfile?.(); }
    window.LuminaNextLevel?.renderSyncHeader?.();
    updateBackButton();
    pushNavHistory();
  }

  function formatCategoryLabel(catId) {
    const found = window.LuminaSyllabus?.categories?.find((c) => c.id === catId);
    if (found?.label) return found.label;
    return String(catId || "").replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
  }

  function renderBreadcrumb() { /* removed in standalone Chat+AI mode */ }

  function renderClassesStage() { /* removed in standalone Chat+AI mode */ }

  async function downloadTuteDirect(url, name) {
    const safeName = (name || "Wavely_File").replace(/[^a-zA-Z0-9 _.-]/g, "").trim() + ".pdf";
    window.LuminaToast?.(`Downloading ${safeName}...`);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error("Fetch blocked");
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 8000);
    } catch {
      window.open(url, "_blank", "noopener");
    }
  }

  function openLessonTutesModal() { /* removed in standalone Chat+AI mode */ }

  let activePhyBooksKey = "";
  let activePhyBooksTab = "shadow";

  function renderPhyBooksTab() { /* removed in standalone Chat+AI mode */ }

  function openPhyBooksModal() { /* removed in standalone Chat+AI mode */ }

  function bindGlobalSearch() { /* removed in standalone Chat+AI mode */ }

  function bindResourceTriggers(root) {
    root.querySelectorAll("[data-open-pdf]").forEach((btn) => {
      btn.addEventListener("click", () => window.LuminaPDFViewer.open(btn.dataset.openPdf, btn.dataset.resTitle));
    });
    root.querySelectorAll("[data-open-video]").forEach((btn) => {
      btn.addEventListener("click", () => window.LuminaVideoPlayer.open(btn.dataset.openVideo, btn.dataset.resTitle));
    });
  }

  function renderHomeFooterWidgets() { /* removed in standalone Chat+AI mode */ }

  function renderAccountSwitcher() {
    const box = document.getElementById("account-switcher-list");
    if (!box) return;
    const saved = window.LuminaFirebase.getSavedAccounts
      ? window.LuminaFirebase.getSavedAccounts()
      : JSON.parse(localStorage.getItem("lumina_saved_accounts") || "[]");
    const activeEmail = (window.LuminaFirebase.profile?.email || "").toLowerCase();
    const activeUid = window.LuminaFirebase.profile?.uid || "";

    if (!saved.length) {
      box.innerHTML = `<div class="muted" style="font-size:0.84rem;">Sign in with up to 3 accounts to switch between them quickly.</div>`;
      return;
    }

    box.innerHTML = saved.map((acc, idx) => {
      const isCurrent = (acc.uid && acc.uid === activeUid) || (acc.email && acc.email.toLowerCase() === activeEmail);
      const handleStr = acc.username ? `@${acc.username} • ` : "";
      return `
        <div class="account-switch-row" style="${isCurrent ? "border-color:rgba(10,132,255,0.45);background:rgba(10,132,255,0.08);" : ""}">
          <img src="${acc.dp || "./assets/wavely-logo.png"}" alt="" />
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${acc.name || "Wavely User"}</div>
            <div class="muted" style="font-size:0.75rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${handleStr}${acc.email || ""}</div>
          </div>
          ${isCurrent
            ? '<span class="paper-tag">Active</span>'
            : `<div style="display:flex;gap:6px;flex-shrink:0;">
                <button class="btn-primary sm" data-switch-idx="${idx}" style="padding:6px 12px;">Switch</button>
                <button class="icon-btn sm" data-remove-acc="${acc.email || acc.uid}" title="Remove"><i class="fa-solid fa-xmark"></i></button>
              </div>`}
        </div>
      `;
    }).join("");

    box.querySelectorAll("[data-switch-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const acc = saved[Number(btn.dataset.switchIdx)];
        if (acc) window.LuminaFirebase.switchToAccount(acc);
      });
    });
    box.querySelectorAll("[data-remove-acc]").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.LuminaFirebase.removeSavedAccount?.(btn.dataset.removeAcc);
      });
    });
  }

  async function globalRefresh() {
    const btn = document.getElementById("global-refresh-btn");
    const icon = btn?.querySelector("i");
    icon?.classList.add("fa-spin");

    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      try {
        const [resSnap, cfgSnap] = await Promise.all([
          window.LuminaFirebase.db.ref("resources").once("value"),
          window.LuminaFirebase.db.ref("config").once("value")
        ]);
        if (resSnap.val()) liveResources = { ...window.LuminaSyllabus.sampleResources, ...resSnap.val() };
        applyRemoteConfig(cfgSnap.val());
        renderClassesStage();
        renderHomeFooterWidgets();
        window.LuminaChat?.renderChatList?.();
        window.LuminaToast?.("Wavely refreshed!");
      } catch {
        window.LuminaToast?.("Refresh failed. Check your connection.");
      }
    } else {
      renderClassesStage();
      window.LuminaToast?.("Refreshed!");
    }

    setTimeout(() => icon?.classList.remove("fa-spin"), 600);
  }

  function applyRemoteConfig(cfg) {
    if (!cfg) return;
    if (cfg.visibility) localStorage.setItem("lumina_visibility", JSON.stringify(cfg.visibility));
    if (cfg.syllabus) localStorage.setItem("lumina_custom_syllabus", JSON.stringify(cfg.syllabus));
    if (cfg.links) localStorage.setItem("lumina_links", JSON.stringify(cfg.links));
    if (cfg.infoBox) localStorage.setItem("lumina_info_box", JSON.stringify(cfg.infoBox));
    if (cfg.integrations) localStorage.setItem("lumina_integrations", JSON.stringify(cfg.integrations));
    if (cfg.uiDesign && !localStorage.getItem("lumina_user_ui_design")) applyUiDesign(cfg.uiDesign);
    if (cfg.cardGraphicDesign || cfg.cardGraphicDesignMeta?.id) {
      const adminId = normalizeCardDesignId(cfg.cardGraphicDesignMeta?.id || cfg.cardGraphicDesign);
      const adminTs = Number(cfg.cardGraphicDesignMeta?.updatedAt || 1);
      try {
        localStorage.setItem("lumina_card_design", adminId);
        localStorage.setItem("lumina_admin_card_design_meta", JSON.stringify({ id: adminId, updatedAt: adminTs }));
      } catch {}
      const userPref = readUserCardPref();
      if (!userPref || adminTs >= userPref.updatedAt) {
        document.documentElement.dataset.cardDesign = adminId;
        renderSettingsCardDesignPicker();
      }
    }
    if (cfg.uiColor) applyUiColor(cfg.uiColor);
  }

  function initAnimations() {
    const glow = document.getElementById("cursor-glow");
    if (glow && window.matchMedia("(pointer: fine)").matches) {
      window.addEventListener("mousemove", (e) => {
        glow.style.transform = `translate(${e.clientX - 180}px, ${e.clientY - 180}px)`;
      }, { passive: true });
    }

    document.addEventListener("click", (e) => {
      const target = e.target.closest("button, .year-card, .class-action-card, .lesson-row, .chat-item, .resource-btn");
      if (!target) return;
      const rect = target.getBoundingClientRect();
      const ripple = document.createElement("span");
      ripple.className = "click-ripple";
      const size = Math.max(rect.width, rect.height);
      ripple.style.width = ripple.style.height = `${size}px`;
      ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
      ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
      if (getComputedStyle(target).position === "static") target.style.position = "relative";
      target.style.overflow = "hidden";
      target.appendChild(ripple);
      setTimeout(() => ripple.remove(), 550);
    });

    // Unified smooth swipe & back navigation handled by Wavely v3.2 Gesture Controller below.

    // Unified crash-free popstate handler registered in v5.8 Universal Back Controller below.
  }

  function bindGlobalUI() {
    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.nav));
    });
    document.getElementById("ios-back-btn")?.addEventListener("click", handleAppleBack);
    document.getElementById("global-refresh-btn")?.addEventListener("click", globalRefresh);

    document.getElementById("brand-home-trigger")?.addEventListener("click", () => {
      navState = { year: null, category: null, teacherId: null, paperSubtype: null, lessonId: null };
      switchView("home");
      renderClassesStage();
    });

    document.getElementById("open-info-btn")?.addEventListener("click", openTrilingualInfoBox);
    document.getElementById("close-lesson-tutes-modal")?.addEventListener("click", () => {
      document.getElementById("lesson-tutes-modal")?.classList.add("hidden");
    });
    document.getElementById("close-phy-books-modal")?.addEventListener("click", () => {
      document.getElementById("phy-books-modal")?.classList.add("hidden");
    });
    document.querySelectorAll("[data-phy-book-tab]").forEach((btn) => {
      btn.addEventListener("click", () => renderPhyBooksTab(btn.dataset.phyBookTab));
    });
    bindGlobalSearch();
    document.getElementById("close-info-modal")?.addEventListener("click", () => {
      document.getElementById("trilingual-info-modal").classList.add("hidden");
    });
    document.getElementById("ack-info-modal")?.addEventListener("click", () => {
      document.getElementById("trilingual-info-modal").classList.add("hidden");
    });

    document.getElementById("close-media-lightbox")?.addEventListener("click", () => window.LuminaLightbox.close());
    document.getElementById("media-lightbox")?.addEventListener("click", (e) => {
      if (e.target.id === "media-lightbox") window.LuminaLightbox.close();
    });

    document.querySelectorAll("[data-lang]").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll("[data-lang]").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const lang = tab.dataset.lang;
        document.querySelectorAll("[data-lang-block]").forEach((blk) => {
          blk.classList.toggle("hidden", lang !== "all" && blk.dataset.langBlock !== lang);
        });
      });
    });

    document.getElementById("admin-quick-btn")?.addEventListener("click", () => {
      if (!syncAdminButtonVisibility()) {
        window.LuminaToast?.("Access denied. Administrators only.");
        return;
      }
      window.LuminaAdmin?.requestOpenAdmin?.();
    });

    // Notification Bell Center (v6.0)
    function renderNotificationsModal() {
      const listEl = document.getElementById("notif-modal-list");
      const badge = document.getElementById("notif-badge");
      if (!listEl) return;
      const items = [];

      // 1. Unread / Offline Missed Chat Messages
      const unreadChats = window.LuminaChat?.getUnreadNotifications?.() || [];
      unreadChats.forEach((u) => {
        items.push({
          type: "chat",
          roomId: u.roomId,
          icon: "fa-comment-dots",
          title: `${u.roomName} (${u.count} new)`,
          body: u.lastText || "New message",
          time: u.lastTs ? new Date(u.lastTs).toLocaleString() : "",
        });
      });

      // 2. Active Official InfoBox Notice
      const info = getInfoBoxConfig();
      if (info && info.enabled && (info.title || info.si || info.en)) {
        items.push({
          type: "info",
          icon: "fa-bullhorn",
          title: info.title || "Official Notice",
          body: (info.si || info.en || "").slice(0, 140),
          time: "Announcement",
        });
      }

      if (badge) badge.classList.toggle("hidden", unreadChats.length === 0);

      if (!items.length) {
        listEl.innerHTML = `<div class="muted" style="text-align:center;padding:24px 10px;">🎉 අලුත් Notifications මොකුත් නැහැ!</div>`;
        return;
      }

      listEl.innerHTML = items.map((it, idx) => `
        <div class="notif-item-row" data-notif-idx="${idx}">
          <div style="width:34px;height:34px;border-radius:10px;background:var(--accent-grad);color:#fff;display:flex;align-items:center;justify-content:center;flex-shrink:0;">
            <i class="fa-solid ${it.icon}"></i>
          </div>
          <div style="min-width:0;flex:1;">
            <div style="font-size:0.9rem;font-weight:700;">${String(it.title).replace(/</g, "&lt;")}</div>
            <div class="muted" style="font-size:0.8rem;margin-top:2px;word-break:break-word;">${String(it.body).replace(/</g, "&lt;")}</div>
            <div style="font-size:0.7rem;opacity:0.6;margin-top:3px;">${it.time}</div>
          </div>
        </div>
      `).join("");

      listEl.querySelectorAll(".notif-item-row").forEach((row) => {
        row.addEventListener("click", () => {
          const it = items[Number(row.dataset.notifIdx)];
          document.getElementById("notifications-modal")?.classList.add("hidden");
          if (it?.type === "chat" && it.roomId) {
            switchView("messages");
            setTimeout(() => window.LuminaChat?.openRoom?.(it.roomId), 80);
          } else if (it?.type === "info") {
            openTrilingualInfoBox();
          }
        });
      });
    }

    document.getElementById("notif-bell-btn")?.addEventListener("click", () => {
      renderNotificationsModal();
      document.getElementById("notifications-modal")?.classList.remove("hidden");
    });
    document.getElementById("close-notif-modal")?.addEventListener("click", () => {
      document.getElementById("notifications-modal")?.classList.add("hidden");
    });
    document.getElementById("notifications-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "notifications-modal") e.currentTarget.classList.add("hidden");
    });
    document.getElementById("notif-enable-push-btn")?.addEventListener("click", async () => {
      const tok = await window.LuminaFirebase?.requestPushToken?.();
      window.LuminaToast?.(tok ? "Push notifications enabled!" : "Browser notification permission required.");
    });
    document.getElementById("notif-mark-read-btn")?.addEventListener("click", () => {
      document.getElementById("notif-badge")?.classList.add("hidden");
      document.getElementById("notifications-modal")?.classList.add("hidden");
      window.LuminaToast?.("Notifications marked as read.");
    });
    document.getElementById("top-profile-btn")?.addEventListener("click", () => switchView("settings"));

    document.getElementById("enable-push-btn")?.addEventListener("click", async () => {
      const tok = await window.LuminaFirebase.requestPushToken();
      window.LuminaToast?.(tok ? "Push notifications enabled!" : "Permission not granted.");
    });

    document.getElementById("toggle-theme-btn")?.addEventListener("click", (e) => {
      const html = document.documentElement;
      const next = html.dataset.theme === "dark" ? "light" : "dark";
      html.dataset.theme = next;
      e.currentTarget.innerHTML = next === "dark"
        ? `<i class="fa-solid fa-moon"></i> Dark`
        : `<i class="fa-solid fa-sun"></i> Light`;
    });

    document.getElementById("privacy-last-seen")?.addEventListener("change", (e) => {
      localStorage.setItem("lumina_privacy_last_seen", e.target.value);
      const p = window.LuminaFirebase.profile;
      if (p && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        window.LuminaFirebase.db.ref(`users/${p.uid}/privacy/lastSeen`).set(e.target.value).catch(() => {});
      }
      window.LuminaToast?.("Last Seen privacy updated.");
    });
    document.getElementById("privacy-username-discover")?.addEventListener("change", (e) => {
      const val = e.target.value === "nobody" ? "nobody" : "everyone";
      localStorage.setItem("lumina_privacy_username_discover", val);
      const p = window.LuminaFirebase.profile;
      if (p) {
        p.usernameDiscoverability = val;
        window.LuminaFirebase.setProfile(p);
        if (document.getElementById("settings-username-discover")) document.getElementById("settings-username-discover").value = val;
        if (document.getElementById("nl-priv-usernameDiscoverability")) document.getElementById("nl-priv-usernameDiscoverability").value = val;
        if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
          window.LuminaFirebase.db.ref(`users/${p.uid}`).update({
            usernameDiscoverability: val,
            "privacy/usernameDiscoverability": val
          }).catch(() => {});
        }
      }
      window.LuminaToast?.(val === "nobody" ? "Nobody can find you by @username now." : "Everyone can find you by @username now.");
    });
    document.getElementById("privacy-read-receipts")?.addEventListener("change", (e) => {
      localStorage.setItem("lumina_privacy_read_receipts", String(e.target.checked));
      const p = window.LuminaFirebase.profile;
      if (p && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        window.LuminaFirebase.db.ref(`users/${p.uid}/privacy/readReceipts`).set(e.target.checked).catch(() => {});
      }
    });

    document.getElementById("add-switch-account-btn")?.addEventListener("click", () => { window.LuminaOpenAddAccountModal?.(); });

    document.getElementById("save-profile-btn")?.addEventListener("click", async () => {
      const p = window.LuminaFirebase.profile;
      p.name = document.getElementById("settings-display-name").value.trim() || p.name;
      p.username = document.getElementById("settings-username").value.trim().replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "_") || p.username;
      p.phone = document.getElementById("settings-phone").value.trim();
      p.hidePhone = !!document.getElementById("settings-hide-phone")?.checked;
      p.hideEmail = !!document.getElementById("settings-hide-email")?.checked;
      p.usernameDiscoverability = (document.getElementById("settings-username-discover")?.value === "nobody") ? "nobody" : "everyone";
      if (document.getElementById("privacy-username-discover")) document.getElementById("privacy-username-discover").value = p.usernameDiscoverability;
      if (document.getElementById("nl-priv-usernameDiscoverability")) document.getElementById("nl-priv-usernameDiscoverability").value = p.usernameDiscoverability;
      p.batchYear = "";
      p.bio = document.getElementById("settings-bio").value.trim();
      window.LuminaFirebase.setProfile(p);
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref(`users/${p.uid}`).update({
          name: p.name, username: p.username, phone: p.phone, hidePhone: p.hidePhone, hideEmail: p.hideEmail, usernameDiscoverability: p.usernameDiscoverability, "privacy/usernameDiscoverability": p.usernameDiscoverability, batchYear: p.batchYear, bio: p.bio, dp: p.dp, cover: p.cover || ""
        });
      }
      window.LuminaToast?.("Profile updated!");
    });

    async function compressBlobToCompactDataUrl(blob, maxW, maxH, quality = 0.74) {
      return new Promise((resolve) => {
        try {
          const objUrl = URL.createObjectURL(blob);
          const img = new Image();
          img.onload = () => {
            try {
              const scale = Math.min(1, maxW / (img.naturalWidth || maxW), maxH / (img.naturalHeight || maxH));
              const w = Math.max(1, Math.round((img.naturalWidth || maxW) * scale));
              const h = Math.max(1, Math.round((img.naturalHeight || maxH) * scale));
              const c = document.createElement("canvas");
              c.width = w; c.height = h;
              const ctx = c.getContext("2d");
              ctx.drawImage(img, 0, 0, w, h);
              const dataUrl = c.toDataURL("image/jpeg", quality);
              URL.revokeObjectURL(objUrl);
              resolve(dataUrl);
            } catch (_) {
              URL.revokeObjectURL(objUrl);
              resolve(null);
            }
          };
          img.onerror = () => { URL.revokeObjectURL(objUrl); resolve(null); };
          img.src = objUrl;
        } catch (_) {
          resolve(null);
        }
      });
    }

    document.getElementById("settings-dp-file")?.addEventListener("change", async (e) => {
      const rawFile = e.target.files?.[0];
      e.target.value = "";
      if (!rawFile) return;
      let file = rawFile;
      let fallbackDataUrl = null;
      if (window.LuminaCropper?.open) {
        const cropped = await window.LuminaCropper.open({ file: rawFile, shape: "circle", title: "Move and scale" });
        if (!cropped) return;
        file = cropped instanceof Blob ? cropped : (cropped.file || rawFile);
        fallbackDataUrl = cropped?.dataUrl || null;
      }
      const p = window.LuminaFirebase.profile;
      if (!p?.uid) return window.LuminaToast?.("Please sign in first.");
      const compactFallback = await compressBlobToCompactDataUrl(file, 360, 360, 0.74) || fallbackDataUrl;
      window.LuminaToast?.("Uploading profile photo...");
      let finalUrl = null;
      try {
        const uploaded = await window.LuminaChat.uploadFileToR2(file, "avatars");
        if (uploaded && /^https?:\/\//i.test(uploaded)) {
          finalUrl = uploaded;
        } else {
          finalUrl = compactFallback || uploaded;
        }
      } catch (_) {
        finalUrl = compactFallback;
      }
      if (!finalUrl) return window.LuminaToast?.("Profile photo upload failed. Please try another photo.");
      p.dp = finalUrl;
      window.LuminaFirebase.setProfile(p);
      const dpPrev = document.getElementById("settings-dp-preview");
      const topDp = document.getElementById("top-user-dp");
      if (dpPrev) dpPrev.src = finalUrl;
      if (topDp) topDp.src = finalUrl;
      window.LuminaFirebase.saveAccountToSwitcher?.(p);
      let synced = false;
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        try {
          await window.LuminaFirebase.db.ref(`users/${p.uid}`).update({ dp: finalUrl, updatedAt: Date.now() });
          synced = true;
        } catch (err1) {
          // Retry with ultra-compact JPEG guaranteed to fit Firebase RTDB rules/size
          const tinyDp = await compressBlobToCompactDataUrl(file, 160, 160, 0.56);
          if (tinyDp) {
            try {
              await window.LuminaFirebase.db.ref(`users/${p.uid}`).update({ dp: tinyDp, updatedAt: Date.now() });
              finalUrl = tinyDp;
              p.dp = tinyDp;
              window.LuminaFirebase.setProfile(p);
              if (dpPrev) dpPrev.src = tinyDp;
              if (topDp) topDp.src = tinyDp;
              window.LuminaFirebase.saveAccountToSwitcher?.(p);
              synced = true;
            } catch (err2) {
              console.error("DP sync failed:", err2);
            }
          }
        }
      } else {
        synced = true;
      }
      window.LuminaChat?.syncMyAvatarToRooms?.("dp", finalUrl);
      renderAccountSwitcher();
      window.LuminaToast?.(synced ? "Profile photo updated for everyone!" : "Saved locally, but could not sync to server.");
    });

    document.getElementById("settings-cover-file")?.addEventListener("change", async (e) => {
      const rawFile = e.target.files?.[0];
      e.target.value = "";
      if (!rawFile) return;
      let file = rawFile;
      let fallbackDataUrl = null;
      if (window.LuminaCropper?.open) {
        const cropped = await window.LuminaCropper.open({ file: rawFile, shape: "cover", title: "Move and scale cover" });
        if (!cropped) return;
        file = cropped instanceof Blob ? cropped : (cropped.file || rawFile);
        fallbackDataUrl = cropped?.dataUrl || null;
      }
      const p = window.LuminaFirebase.profile;
      if (!p?.uid) return window.LuminaToast?.("Please sign in first.");
      const compactFallback = await compressBlobToCompactDataUrl(file, 768, 320, 0.72) || fallbackDataUrl;
      window.LuminaToast?.("Uploading cover photo...");
      let finalUrl = null;
      try {
        const uploaded = await window.LuminaChat.uploadFileToR2(file, "covers");
        if (uploaded && /^https?:\/\//i.test(uploaded)) {
          finalUrl = uploaded;
        } else {
          finalUrl = compactFallback || uploaded;
        }
      } catch (_) {
        finalUrl = compactFallback;
      }
      if (!finalUrl) return window.LuminaToast?.("Cover photo upload failed. Please try another photo.");
      p.cover = finalUrl;
      window.LuminaFirebase.setProfile(p);
      const covPrev = document.getElementById("settings-cover-preview");
      if (covPrev) covPrev.src = finalUrl;
      window.LuminaFirebase.saveAccountToSwitcher?.(p);
      let synced = false;
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        try {
          await window.LuminaFirebase.db.ref(`users/${p.uid}`).update({ cover: finalUrl, updatedAt: Date.now() });
          synced = true;
        } catch (err1) {
          const tinyCover = await compressBlobToCompactDataUrl(file, 420, 180, 0.52);
          if (tinyCover) {
            try {
              await window.LuminaFirebase.db.ref(`users/${p.uid}`).update({ cover: tinyCover, updatedAt: Date.now() });
              finalUrl = tinyCover;
              p.cover = tinyCover;
              window.LuminaFirebase.setProfile(p);
              if (covPrev) covPrev.src = tinyCover;
              window.LuminaFirebase.saveAccountToSwitcher?.(p);
              synced = true;
            } catch (err2) {
              console.error("Cover sync failed:", err2);
            }
          }
        }
      } else {
        synced = true;
      }
      window.LuminaChat?.syncMyAvatarToRooms?.("cover", finalUrl);
      window.LuminaToast?.(synced ? "Cover photo updated for everyone!" : "Saved locally, but could not sync to server.");
    });

    document.getElementById("settings-dp-preview")?.addEventListener("click", (e) => window.LuminaLightbox.open(e.target.src));
    document.getElementById("settings-cover-preview")?.addEventListener("click", (e) => window.LuminaLightbox.open(e.target.src));

    bindAuthModal();
    bindOnboardingModal();
  }

  function bindOnboardingModal() {
    document.getElementById("onboarding-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("ob-name").value.trim();
      const username = document.getElementById("ob-username").value.trim().replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "_");
      const phone = document.getElementById("ob-phone").value.trim();
      const hidePhone = !!document.getElementById("ob-hide-phone")?.checked;
      const hideEmail = !!document.getElementById("ob-hide-email")?.checked;
      const usernameDiscoverability = (document.getElementById("ob-username-discover")?.value === "nobody") ? "nobody" : "everyone";
      const batchYear = "";
      const errBox = document.getElementById("ob-error");
      errBox.classList.add("hidden");

      if (!name || !username || !phone) {
        errBox.textContent = "Please fill in your name, @username, and phone number.";
        errBox.classList.remove("hidden");
        return;
      }

      const p = window.LuminaFirebase.profile;
      const updates = { name, username, phone, hidePhone, hideEmail, usernameDiscoverability, batchYear: "", bio: "Hello, I'm feeling loved on Wavely." };
      window.LuminaFirebase.setProfile({ ...p, ...updates });
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref(`users/${p.uid}`).update(updates).catch(() => {});
      }
      applyProfileToUI({ ...p, ...updates });
      document.getElementById("onboarding-modal").classList.add("hidden");
      window.LuminaToast?.(`Welcome to Wavely, @${username}!`);
    });
  }

  function bindAuthModal() {
    let mode = "login";
    let pendingVerifyUser = null;
    let pendingVerifyProfile = null;
    let isSignupFlow = false;
    let resendCooldownTimer = null;
    let resetEmailTarget = "";
    let signupBioCredIdB64 = "";
    let signupChosenPin = "";
    let signupRawPassword = "";
    let bioSetupFromLogin = false;
    let lastDotComPopupEmail = "";

    const formStep = document.getElementById("auth-form-step");
    const verifyStep = document.getElementById("auth-verify-step");
    const quickSetupStep = document.getElementById("auth-quick-setup-step");
    const resetStep = document.getElementById("auth-reset-step");
    const quickLoginSection = document.getElementById("quick-login-section");
    const quickPinPanel = document.getElementById("quick-pin-panel");
    const errBox = document.getElementById("auth-error");
    const infoBox = document.getElementById("auth-info");
    const submitBtn = document.getElementById("auth-submit-btn");
    const submitLabel = document.getElementById("auth-submit-label");
    const submitIcon = document.getElementById("auth-submit-icon");

    const QUICK_VAULT_KEY = "lumina_quick_auth_vault_v11";
    const QUICK_ACCOUNTS_KEY = "lumina_quick_accounts_v11";
    const STAY_LOGGED_IN_KEY = "lumina_stay_logged_in_uid";
    const DEVICE_CREDS_KEY = "lumina_device_saved_creds_v11";
    let activeQuickVaultTarget = null;

    const getApiBase = () => {
      try {
        const cfg = typeof getIntegrationsConfig === "function" ? getIntegrationsConfig() : null;
        return String(cfg?.backendUrl || DEFAULT_BACKEND_URL || "https://luminachatnew.onrender.com").replace(/\/+$/, "");
      } catch (_) {
        return "https://luminachatnew.onrender.com";
      }
    };

    const showRedPopup = (msg) => {
      const pop = document.getElementById("red-alert-popup");
      const txt = document.getElementById("red-alert-popup-text");
      if (txt) txt.textContent = msg;
      pop?.classList.remove("hidden");
    };
    document.getElementById("close-red-alert-popup")?.addEventListener("click", () => {
      document.getElementById("red-alert-popup")?.classList.add("hidden");
    });

    const sha256Hex = async (str) => {
      const data = new TextEncoder().encode(String(str));
      if (window.crypto?.subtle?.digest) {
        const buf = await window.crypto.subtle.digest("SHA-256", data);
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
      }
      let h = 2166136261;
      for (let i = 0; i < data.length; i++) { h ^= data[i]; h = Math.imul(h, 16777619); }
      return (h >>> 0).toString(16).padStart(8, "0");
    };

    const bufToB64 = (buf) => {
      const bytes = new Uint8Array(buf);
      let bin = "";
      bytes.forEach((b) => { bin += String.fromCharCode(b); });
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    };

    const b64ToBuf = (b64) => {
      const pad = "=".repeat((4 - (b64.length % 4)) % 4);
      const bin = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + pad);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes.buffer;
    };

    const getDeviceId = () => {
      let id = localStorage.getItem("lumina_device_id");
      if (!id) {
        id = "dev_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem("lumina_device_id", id);
      }
      return id;
    };

    const loadQuickAccounts = () => {
      let list = [];
      try {
        const raw = localStorage.getItem(QUICK_ACCOUNTS_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) list = parsed.filter((a) => a && a.uid && a.quickSecret);
      } catch (_) {}
      // Auto-migrate legacy single-account vault if present
      try {
        const legRaw = localStorage.getItem(QUICK_VAULT_KEY);
        const leg = legRaw ? JSON.parse(legRaw) : null;
        if (leg && leg.uid && leg.quickSecret && !list.some((a) => a.uid === leg.uid)) {
          list.unshift(leg);
          localStorage.setItem(QUICK_ACCOUNTS_KEY, JSON.stringify(list));
        }
      } catch (_) {}
      list.sort((a, b) => (b.lastUsedAt || b.savedAt || 0) - (a.lastUsedAt || a.savedAt || 0));
      return list;
    };

    const upsertQuickAccount = (vaultObj) => {
      if (!vaultObj || !vaultObj.uid) return;
      const list = loadQuickAccounts();
      const idx = list.findIndex((a) => a.uid === vaultObj.uid);
      const prev = idx >= 0 ? list[idx] : {};
      const merged = {
        ...prev,
        ...vaultObj,
        credIdB64: vaultObj.credIdB64 || prev.credIdB64 || "",
        pinHash: vaultObj.pinHash || prev.pinHash || "",
        lastUsedAt: Date.now(),
      };
      if (idx >= 0) list[idx] = merged;
      else list.unshift(merged);
      try {
        localStorage.setItem(QUICK_ACCOUNTS_KEY, JSON.stringify(list));
        localStorage.setItem(QUICK_VAULT_KEY, JSON.stringify(merged));
      } catch (_) {}
    };

    const loadQuickVault = () => {
      const list = loadQuickAccounts();
      return list.length ? list[0] : null;
    };

    const saveQuickVault = (vaultObj) => {
      upsertQuickAccount(vaultObj);
    };

    // Device-local credential map (stays strictly on this user's own device)
    const loadDeviceCredsMap = () => {
      try { return JSON.parse(localStorage.getItem(DEVICE_CREDS_KEY) || "{}"); } catch (_) { return {}; }
    };
    const saveDeviceCreds = (email, password, pin) => {
      const em = String(email || "").trim().toLowerCase();
      if (!em) return;
      const map = loadDeviceCredsMap();
      const prev = map[em] || {};
      map[em] = {
        email: em,
        password: password ? String(password) : (prev.password || ""),
        pin: pin ? String(pin) : (prev.pin || ""),
        updatedAt: Date.now(),
      };
      try { localStorage.setItem(DEVICE_CREDS_KEY, JSON.stringify(map)); } catch (_) {}
    };

    const showOnlyStep = (stepEl) => {
      [formStep, verifyStep, quickSetupStep, resetStep].forEach((el) => {
        if (el) el.classList.toggle("hidden", el !== stepEl);
      });
    };

    const showErr = (msg) => {
      if (errBox) { errBox.textContent = msg; errBox.classList.remove("hidden"); }
      infoBox?.classList.add("hidden");
    };
    const showInfo = (msg) => {
      if (infoBox) { infoBox.textContent = msg; infoBox.classList.remove("hidden"); }
      errBox?.classList.add("hidden");
    };
    const clearAlerts = () => {
      errBox?.classList.add("hidden");
      infoBox?.classList.add("hidden");
    };

    const showLoggingInPopup = (name) => {
      const pop = document.getElementById("logging-in-popup");
      const sub = document.getElementById("logging-in-sub");
      if (sub) sub.textContent = name ? `Welcome back, ${name}!` : "Loading your classes and messages...";
      pop?.classList.remove("hidden");
    };
    const hideLoggingInPopup = () => {
      document.getElementById("logging-in-popup")?.classList.add("hidden");
    };

    const callAuthApi = async (endpoint, payload) => {
      const resp = await fetch(`${getApiBase()}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        throw new Error(data.detail || data.message || `Server error (${resp.status})`);
      }
      return data;
    };

    const setVerifyInlineStatus = (text, tone = "gold") => {
      const el = document.getElementById("verify-inline-status");
      if (!el) return;
      el.textContent = text || "";
      if (tone === "error") el.style.color = "#f87171";
      else if (tone === "ok") el.style.color = "#4ade80";
      else el.style.color = "#f5b942";
    };

    const registerQuickOnBackend = async (fbUser, modeName, extraVaultFields) => {
      const idToken = await fbUser.getIdToken(true);
      const deviceId = getDeviceId();
      const res = await callAuthApi("/api/auth/register-quick-login", {
        id_token: idToken,
        device_id: deviceId,
        mode: modeName,
        pin_hash: extraVaultFields.pinHash || null,
      });
      const prev = loadQuickVault() || {};
      const sameUser = prev.uid === fbUser.uid;
      saveQuickVault({
        uid: fbUser.uid,
        email: fbUser.email || "",
        name: extraVaultFields.name || pendingVerifyProfile?.name || fbUser.displayName || "Student",
        deviceId: res.device_id || deviceId,
        quickSecret: res.quick_secret,
        mode: modeName,
        credIdB64: extraVaultFields.credIdB64 || (sameUser ? prev.credIdB64 : ""),
        pinHash: extraVaultFields.pinHash || (sameUser ? prev.pinHash : ""),
        savedAt: Date.now(),
      });
    };

    const ensureNativeBiometricBridge = () => {
      if (window.LuminaNativeBiometric && typeof window.LuminaNativeBiometric.authenticate === "function") {
        return window.LuminaNativeBiometric;
      }
      // Direct fallback auto-wire for iOS WKWebView messageHandler
      if (window.webkit?.messageHandlers?.luminaBiometric) {
        const pending = {};
        let seq = 1;
        window.__luminaNativeBioResolve = (id, payload) => {
          const cb = pending[id];
          if (cb) { delete pending[id]; cb(payload); }
        };
        window.LuminaNativeBiometric = {
          platform: "ios",
          isAvailable: () => true,
          authenticate: (reason) => new Promise((resolve) => {
            const id = "ibio_" + (seq++);
            pending[id] = resolve;
            try {
              window.webkit.messageHandlers.luminaBiometric.postMessage({ id, reason: String(reason || "Unlock Wavely") });
            } catch (e) {
              delete pending[id];
              resolve({ success: false, error: e.message || "iOS Face ID bridge error" });
            }
          }),
        };
        return window.LuminaNativeBiometric;
      }
      // Direct fallback auto-wire for Android WebView JavascriptInterface
      if (window.LuminaAndroidBio && typeof window.LuminaAndroidBio.authenticate === "function") {
        const pending = {};
        let seq = 1;
        window.__luminaNativeBioResolve = (id, payload) => {
          const cb = pending[id];
          if (cb) { delete pending[id]; cb(payload); }
        };
        window.LuminaNativeBiometric = {
          platform: "android",
          isAvailable: () => true,
          authenticate: (reason) => new Promise((resolve) => {
            const id = "abio_" + (seq++);
            pending[id] = resolve;
            try {
              window.LuminaAndroidBio.authenticate(id, String(reason || "Unlock Wavely"));
            } catch (e) {
              delete pending[id];
              resolve({ success: false, error: e.message || "Android biometric bridge error" });
            }
          }),
        };
        return window.LuminaNativeBiometric;
      }
      return null;
    };

    const hasNativeBiometricBridge = () => !!ensureNativeBiometricBridge();

    const syncNativeNotificationSession = (uid) => {
      if (!uid) return;
      const apiBase = getApiBase();
      try { window.LuminaNativeNotifications?.syncSession?.(uid, apiBase); } catch (_) {}
      try { window.webkit?.messageHandlers?.luminaNotifications?.postMessage({ action: "syncSession", uid, apiBase }); } catch (_) {}
      try { window.LuminaAndroidNotif?.syncSession?.(uid, apiBase); } catch (_) {}
    };

    const createPlatformBiometric = async (uidSeed, emailLabel, displayLabel) => {
      // 1. Native iOS IPA (Face ID / Touch ID) & Android APK (BiometricPrompt) bridge
      if (hasNativeBiometricBridge()) {
        const res = await window.LuminaNativeBiometric.authenticate("Register Face ID / Fingerprint for Wavely");
        if (!res || !res.success) {
          throw new Error(res?.error || "Face ID / Fingerprint verification cancelled.");
        }
        return `native_bio_${res.platform || "app"}_${getDeviceId()}`;
      }

      // 2. Standard WebAuthn (Safari / Chrome browsers)
      if (!window.PublicKeyCredential || !navigator.credentials?.create) {
        throw new Error("Face ID / Fingerprint requires the latest Wavely app or a supported browser. You can also set a 4–6 digit PIN below.");
      }
      const challenge = new Uint8Array(32);
      window.crypto.getRandomValues(challenge);
      const userIdBytes = new TextEncoder().encode(String(uidSeed || ("user_" + Date.now())).slice(0, 48));
      try {
        const cred = await navigator.credentials.create({
          publicKey: {
            challenge,
            rp: { name: "Wavely", id: window.location.hostname },
            user: {
              id: userIdBytes,
              name: emailLabel || "user@wavely.app",
              displayName: displayLabel || "Wavely User",
            },
            pubKeyCredParams: [
              { type: "public-key", alg: -7 },
              { type: "public-key", alg: -257 },
            ],
            authenticatorSelection: {
              authenticatorAttachment: "platform",
              userVerification: "required",
              residentKey: "preferred",
            },
            timeout: 60000,
          },
        });
        if (!cred) throw new Error("Biometric scan cancelled.");
        return bufToB64(cred.rawId);
      } catch (err) {
        if (err?.name === "NotAllowedError" && /iphone|ipad|android/i.test(navigator.userAgent)) {
          throw new Error("WebView blocks WebAuthn. Please install the updated Wavely app for native Face ID / Fingerprint, or set a 4–6 digit PIN below.");
        }
        throw err;
      }
    };

    const finishAuthenticatedLogin = async (fbUser, profilePayload, isNewSignup) => {
      showLoggingInPopup(profilePayload.name || fbUser.displayName || "Student");
      try {
        localStorage.setItem("lumina_last_unlock_ts", String(Date.now()));
        const stayCheckbox = document.getElementById("auth-stay-logged-in");
        if (stayCheckbox?.checked) {
          localStorage.setItem(STAY_LOGGED_IN_KEY, fbUser.uid);
        } else if (localStorage.getItem(STAY_LOGGED_IN_KEY) !== fbUser.uid) {
          localStorage.removeItem(STAY_LOGGED_IN_KEY);
        }
        let localPend = {};
        try {
          const parsedP = JSON.parse(localStorage.getItem("lumina_pending_v10_profile") || "{}");
          if (parsedP && (!parsedP.email || parsedP.email.toLowerCase() === (fbUser.email || "").toLowerCase())) {
            localPend = parsedP;
          }
        } catch (_) {}
        let dbExisting = {};
        if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
          try {
            const s = await window.LuminaFirebase.db.ref(`users/${fbUser.uid}`).once("value");
            dbExisting = s.val() || {};
          } catch (_) {}
        }
        const merged = { ...dbExisting, ...localPend, ...profilePayload };
        const cleanName = (merged.name && merged.name !== "Wavely User")
          ? merged.name
          : (localPend.name || dbExisting.name || fbUser.displayName || (fbUser.email ? fbUser.email.split("@")[0] : "Student"));
        const cleanUsername = (merged.username || (fbUser.email || "student").split("@")[0]).replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "_");
        const finalProfile = {
          uid: fbUser.uid,
          email: fbUser.email || merged.email || "",
          name: cleanName,
          username: cleanUsername,
          phone: merged.phone || "",
          hidePhone: !!merged.hidePhone,
          hideEmail: !!merged.hideEmail,
          usernameDiscoverability: (merged.usernameDiscoverability === "nobody" || merged.privacy?.usernameDiscoverability === "nobody") ? "nobody" : "everyone",
          batchYear: "",
          bio: (merged.bio && !/A\/L/i.test(merged.bio)) ? merged.bio : "Hello, I'm feeling loved on Wavely.",
          dp: merged.dp || "./assets/wavely-logo.png",
          cover: merged.cover || "",
          emailVerified: true,
          online: true,
          lastSeen: window.firebase?.database?.ServerValue?.TIMESTAMP || Date.now()
        };
        try {
          localStorage.setItem(STAY_LOGGED_IN_KEY, fbUser.uid);
          localStorage.removeItem("lumina_pending_v10_profile");
        } catch (_) {}
        if (window.LuminaFirebase.isLive && window.LuminaFirebase.db && cleanUsername) {
          window.LuminaFirebase.db.ref(`usernames/${cleanUsername}`).set(fbUser.uid).catch(() => {});
        }

        if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
          await window.LuminaFirebase.db.ref(`users/${fbUser.uid}`).update(finalProfile);
          if (typeof window.LuminaFirebase.ensureDefaultChannelMembership === "function") {
            await window.LuminaFirebase.ensureDefaultChannelMembership(fbUser.uid, finalProfile.name).catch(() => {});
          }
          await window.LuminaLogLoginActivity?.(finalProfile, isNewSignup);
        }

        window.LuminaFirebase.setProfile(finalProfile);
        window.LuminaFirebase.saveAccountToSwitcher?.(finalProfile, "password");
        syncNativeNotificationSession(fbUser.uid);
        if (typeof window.LuminaFirebase.notifyVerifiedReady === "function") {
          window.LuminaFirebase.notifyVerifiedReady(fbUser, finalProfile);
        } else {
          applyProfileToUI(finalProfile);
          try { window.LuminaChat?.init?.(finalProfile); } catch (_) {}
        }

        await new Promise((r) => setTimeout(r, 650));
        hideLoggingInPopup();
        document.getElementById("auth-overlay")?.classList.add("hidden");
        showOnlyStep(formStep);
        window.LuminaToast?.(`Welcome, ${finalProfile.name}!`);
      } catch (err) {
        hideLoggingInPopup();
        showErr(err?.message || "Could not finish login. Please try again.");
      }
    };

    const enterVerifyStep = (fbUser, profilePayload, isNew, initialStatusText = "") => {
      pendingVerifyUser = fbUser;
      pendingVerifyProfile = profilePayload;
      isSignupFlow = !!isNew;
      document.getElementById("auth-overlay")?.classList.remove("hidden");
      const disp = document.getElementById("verify-email-display");
      if (disp) disp.textContent = fbUser?.email || profilePayload?.email || "";
      document.getElementById("verify-error")?.classList.add("hidden");
      setVerifyInlineStatus(initialStatusText, initialStatusText ? "ok" : "gold");
      const otpInput = document.getElementById("verify-otp-input");
      if (otpInput) { otpInput.value = ""; setTimeout(() => otpInput.focus(), 120); }
      showOnlyStep(verifyStep);
    };
    window.LuminaEnterVerifyStep = enterVerifyStep;

    const enterQuickSetupStep = (fbUser, profilePayload, isNew) => {
      pendingVerifyUser = fbUser;
      pendingVerifyProfile = profilePayload;
      isSignupFlow = !!isNew;
      document.getElementById("auth-overlay")?.classList.remove("hidden");
      document.getElementById("quick-setup-error")?.classList.add("hidden");
      showOnlyStep(quickSetupStep);
    };

    // === DELETE ACCOUNT (Settings Danger Zone — Full Auth + RTDB Wipe & Release Username) ===
    const delModal = document.getElementById("delete-account-modal");
    document.getElementById("delete-account-btn")?.addEventListener("click", () => {
      delModal?.classList.remove("hidden");
    });
    document.getElementById("cancel-delete-account-btn")?.addEventListener("click", () => {
      delModal?.classList.add("hidden");
    });
    document.getElementById("confirm-delete-account-btn")?.addEventListener("click", async () => {
      const btn = document.getElementById("confirm-delete-account-btn");
      if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Deleting...'; }
      try {
        const auth = window.LuminaFirebase?.auth;
        const db = window.LuminaFirebase?.db;
        const fbUser = auth?.currentUser;
        const prof = window.LuminaFirebase?.profile || {};
        const uid = fbUser?.uid || prof.uid;
        const uname = (prof.username || "").replace(/^@/, "").toLowerCase();

        // 1. Wipe ALL RTDB nodes owned by this account (using exact `rooms` & `messages` paths!)
        if (db && uid) {
          if (uname) await db.ref(`usernames/${uname}`).remove().catch(() => {});
          await Promise.all([
            db.ref(`users/${uid}`).remove().catch(() => {}),
            db.ref(`userRooms/${uid}`).remove().catch(() => {}),
            db.ref(`contacts/${uid}`).remove().catch(() => {}),
            db.ref(`blocks/${uid}`).remove().catch(() => {}),
            db.ref(`userReadState/${uid}`).remove().catch(() => {}),
            db.ref(`userFavoriteStickers/${uid}`).remove().catch(() => {}),
            db.ref(`presence/${uid}`).remove().catch(() => {}),
            db.ref(`loginActivity/${uid}`).remove().catch(() => {}),
            db.ref(`quickAuthTokens/${uid}`).remove().catch(() => {}),
          ]);
          // Wipe statuses owned by uid
          try {
            const stSnap = await db.ref("statuses").once("value");
            const stAll = stSnap.val() || {};
            const stOps = [];
            Object.entries(stAll).forEach(([sid, s]) => {
              if (s && s.uid === uid) stOps.push(db.ref(`statuses/${sid}`).remove().catch(() => {}));
            });
            await Promise.all(stOps);
          } catch (_) {}
          // Wipe all DM rooms & their messages in `rooms` and `messages`
          try {
            const roomsSnap = await db.ref("rooms").once("value");
            const allRooms = roomsSnap.val() || {};
            const wipeOps = [];
            Object.entries(allRooms).forEach(([rid, r]) => {
              if (!r) return;
              const isDm = r.type === "dm" || r.type === "self" || rid.startsWith("dm_") || rid.startsWith("self_") || rid.endsWith("_self");
              const membersArr = Array.isArray(r.members) ? r.members : (r.members && typeof r.members === "object" ? Object.keys(r.members) : []);
              const inDmId = rid.startsWith("dm_") && rid.slice(3).split("_").includes(uid);
              if (membersArr.includes(uid) || inDmId || r.createdBy === uid) {
                if (isDm) {
                  wipeOps.push(db.ref(`rooms/${rid}`).remove().catch(() => {}));
                  wipeOps.push(db.ref(`messages/${rid}`).remove().catch(() => {}));
                } else if (Array.isArray(r.members)) {
                  wipeOps.push(db.ref(`rooms/${rid}/members`).set(membersArr.filter((m) => m !== uid)).catch(() => {}));
                } else if (r.members && typeof r.members === "object") {
                  wipeOps.push(db.ref(`rooms/${rid}/members/${uid}`).remove().catch(() => {}));
                }
              }
            });
            await Promise.all(wipeOps);
          } catch (_) {}
        }

        // 2. Call Backend Firebase Admin /api/auth/delete-account (unconditionally deletes Firebase Auth user!)
        let authDeleted = false;
        if (fbUser) {
          try {
            const idToken = await fbUser.getIdToken(true);
            const delRes = await fetch("https://luminachatnew.onrender.com/api/auth/delete-account", {
              method: "POST",
              headers: { "Authorization": `Bearer ${idToken}` }
            });
            if (delRes.ok) authDeleted = true;
          } catch (_) {}
          if (!authDeleted) {
            try { await fbUser.delete(); authDeleted = true; } catch (_) {}
          }
          await auth.signOut().catch(() => {});
        }

        // 3. Reset chat engine & wipe ALL localStorage / sessionStorage
        window.LuminaChat?.resetForAccount?.(null);
        try {
          Object.keys(localStorage).forEach((k) => {
            if (k.startsWith("lumina_") || k.startsWith("lai_") || k.startsWith("wavely_")) localStorage.removeItem(k);
          });
          sessionStorage.clear();
        } catch (_) {}

        delModal?.classList.add("hidden");
        window.LuminaToast?.("Account & all chats permanently deleted. Email & username released!");
        setTimeout(() => window.location.reload(), 650);
      } catch (err) {
        window.LuminaToast?.(err?.message || "Could not delete account. Please try again.");
      } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-trash-can"></i> Yes, Delete'; }
      }
    });

    // === FIX SIGN OUT BUTTON & ADD ACCOUNT BUTTON ===
    document.getElementById("signout-btn")?.addEventListener("click", async () => {
      window.LuminaChat?.resetForAccount?.(null);
      await window.LuminaFirebase.signOut?.();
      lastDotComPopupEmail = "";
      showOnlyStep(formStep);
      clearAlerts();
    });

    window.LuminaOpenAddAccountModal = () => {
      lastDotComPopupEmail = "";
      try { localStorage.removeItem(STAY_LOGGED_IN_KEY); } catch (_) {}
      showOnlyStep(formStep);
      clearAlerts();
      document.getElementById("auth-overlay")?.classList.remove("hidden");
      const loginEmail = document.getElementById("login-email");
      const loginPwd = document.getElementById("login-password");
      if (loginEmail) loginEmail.value = "";
      if (loginPwd) loginPwd.value = "";
    };
    document.getElementById("add-switch-account-btn")?.addEventListener("click", () => {
      window.LuminaOpenAddAccountModal();
    });

    // === .com EMAIL DETECTION -> SAVED CREDENTIALS POPUP ===
    const copyTextSafe = async (txt) => {
      try {
        await navigator.clipboard.writeText(txt);
        window.LuminaToast?.("Copied!");
      } catch (_) {
        const ta = document.createElement("textarea");
        ta.value = txt;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        window.LuminaToast?.("Copied!");
      }
    };

    let activePopupCreds = null;
    const maybeShowSavedCredsPopup = (rawEmail) => {
      const em = String(rawEmail || "").trim().toLowerCase();
      if (!em.endsWith(".com") || em === lastDotComPopupEmail) return;
      const map = loadDeviceCredsMap();
      const entry = map[em];
      if (!entry || (!entry.password && !entry.pin)) return;
      lastDotComPopupEmail = em;
      activePopupCreds = entry;
      const emailLbl = document.getElementById("saved-creds-email-label");
      const pwdVal = document.getElementById("saved-creds-pwd-val");
      const pinVal = document.getElementById("saved-creds-pin-val");
      if (emailLbl) emailLbl.textContent = em;
      if (pwdVal) pwdVal.textContent = entry.password || "Not saved";
      if (pinVal) pinVal.textContent = entry.pin || "Not set";
      document.getElementById("saved-creds-popup")?.classList.remove("hidden");
    };

    document.getElementById("login-email")?.addEventListener("input", (e) => {
      maybeShowSavedCredsPopup(e.target.value);
    });
    document.getElementById("btn-copy-saved-pwd")?.addEventListener("click", () => {
      if (activePopupCreds?.password) copyTextSafe(activePopupCreds.password);
    });
    document.getElementById("btn-copy-saved-pin")?.addEventListener("click", () => {
      if (activePopupCreds?.pin) copyTextSafe(activePopupCreds.pin);
    });
    document.getElementById("btn-copy-saved-both")?.addEventListener("click", () => {
      if (!activePopupCreds) return;
      const parts = [];
      if (activePopupCreds.password) parts.push(`Password: ${activePopupCreds.password}`);
      if (activePopupCreds.pin) parts.push(`PIN: ${activePopupCreds.pin}`);
      if (parts.length) copyTextSafe(parts.join(" | "));
    });
    document.getElementById("btn-okay-lumina")?.addEventListener("click", () => {
      document.getElementById("saved-creds-popup")?.classList.add("hidden");
    });

    // === BIOMETRICS & PIN MANAGER (Settings + Unauthenticated Login Redirect) ===
    const openBiometricsManager = ({ fromLogin }) => {
      bioSetupFromLogin = !!fromLogin;
      const overlay = document.getElementById("biometrics-setup-overlay");
      const unauthBox = document.getElementById("bio-unauth-creds-box");
      const statusEl = document.getElementById("bio-mgr-status");
      const bottomNav = document.querySelector(".bottom-nav, nav.mobile-nav, #bottom-nav");
      if (statusEl) {
        if (hasNativeBiometricBridge()) {
          statusEl.style.color = "#4ade80";
          statusEl.textContent = "✓ Native Face ID / Fingerprint Bridge Ready";
        } else {
          statusEl.textContent = "";
          statusEl.style.color = "#f5b942";
        }
      }
      ["bio-mgr-pin1", "bio-mgr-pin2", "bio-setup-password"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = "";
      });

      if (bioSetupFromLogin) {
        // Hide bottom nav ONLY for unauthenticated setup from Login page
        if (bottomNav) bottomNav.style.display = "none";
        document.getElementById("auth-overlay")?.classList.add("hidden");
        unauthBox?.classList.remove("hidden");
      } else {
        unauthBox?.classList.add("hidden");
      }
      overlay?.classList.remove("hidden");
    };

    const closeBiometricsManager = () => {
      const overlay = document.getElementById("biometrics-setup-overlay");
      const bottomNav = document.querySelector(".bottom-nav, nav.mobile-nav, #bottom-nav");
      overlay?.classList.add("hidden");
      if (bottomNav) bottomNav.style.display = "";
      if (bioSetupFromLogin) {
        // Return straight back to Login page (unauthenticated flow ONLY)
        document.getElementById("auth-overlay")?.classList.remove("hidden");
        showOnlyStep(formStep);
      }
      // When logged in (from Settings), stays on Settings — NEVER goes to Login!
    };

    document.getElementById("open-biometrics-settings-btn")?.addEventListener("click", () => {
      openBiometricsManager({ fromLogin: false });
    });
    document.getElementById("bio-setup-back-btn")?.addEventListener("click", closeBiometricsManager);

    document.getElementById("btn-go-add-biometrics")?.addEventListener("click", () => {
      document.getElementById("no-bio-redirect-popup")?.classList.add("hidden");
      openBiometricsManager({ fromLogin: true });
    });
    document.getElementById("btn-close-no-bio-popup")?.addEventListener("click", () => {
      document.getElementById("no-bio-redirect-popup")?.classList.add("hidden");
    });

    const resolveBiometricsTargetUser = async () => {
      if (!bioSetupFromLogin && window.LuminaFirebase.auth?.currentUser) {
        return { user: window.LuminaFirebase.auth.currentUser, rawPwd: "" };
      }
      const em = (document.getElementById("bio-setup-email")?.value || "").trim().toLowerCase();
      const pw = document.getElementById("bio-setup-password")?.value || "";
      if (!em || !pw) throw new Error("Please enter your account email and password first.");
      const cred = await window.LuminaFirebase.auth.signInWithEmailAndPassword(em, pw);
      saveDeviceCreds(em, pw, "");
      return { user: cred.user, rawPwd: pw };
    };

    document.getElementById("bio-mgr-scan-btn")?.addEventListener("click", async () => {
      const st = document.getElementById("bio-mgr-status");
      const btn = document.getElementById("bio-mgr-scan-btn");
      if (st) { st.style.color = "#f5b942"; st.textContent = "Waiting for Face ID / Fingerprint..."; }
      if (btn) btn.disabled = true;
      try {
        const { user } = await resolveBiometricsTargetUser();
        const credIdB64 = await createPlatformBiometric(user.uid, user.email, user.displayName || "Wavely User");
        await registerQuickOnBackend(user, "biometric", { credIdB64, name: user.displayName || "Wavely User" });
        if (st) { st.style.color = "#4ade80"; st.textContent = "✓ Face ID / Fingerprint saved successfully!"; }
        window.LuminaToast?.("Face ID / Fingerprint saved!");
        if (bioSetupFromLogin) {
          bioSetupFromLogin = false;
          const bottomNav = document.querySelector(".bottom-nav, nav.mobile-nav, #bottom-nav");
          if (bottomNav) bottomNav.style.display = "";
          document.getElementById("biometrics-setup-overlay")?.classList.add("hidden");
          await finishAuthenticatedLogin(user, { email: user.email, name: user.displayName || "Wavely User" }, false);
        }
      } catch (err) {
        if (st) { st.style.color = "#f87171"; st.textContent = err?.message || "Could not register biometrics."; }
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById("bio-mgr-save-pin-btn")?.addEventListener("click", async () => {
      const st = document.getElementById("bio-mgr-status");
      const btn = document.getElementById("bio-mgr-save-pin-btn");
      const p1 = (document.getElementById("bio-mgr-pin1")?.value || "").replace(/\D/g, "");
      const p2 = (document.getElementById("bio-mgr-pin2")?.value || "").replace(/\D/g, "");
      if (p1.length < 4 || p1.length > 6) {
        if (st) { st.style.color = "#f87171"; st.textContent = "Please enter a 4 to 6 digit PIN."; }
        return;
      }
      if (p1 !== p2) {
        if (st) { st.style.color = "#f87171"; st.textContent = "PIN numbers do not match."; }
        return;
      }
      if (st) { st.style.color = "#f5b942"; st.textContent = "Saving PIN..."; }
      if (btn) btn.disabled = true;
      try {
        const { user, rawPwd } = await resolveBiometricsTargetUser();
        const pinHash = await sha256Hex(`${user.uid}:${p1}`);
        await registerQuickOnBackend(user, "pin", { pinHash, name: user.displayName || "Wavely User" });
        saveDeviceCreds(user.email, rawPwd, p1);
        if (st) { st.style.color = "#4ade80"; st.textContent = "✓ PIN saved successfully!"; }
        window.LuminaToast?.("PIN saved for 1-tap login!");
        if (bioSetupFromLogin) {
          bioSetupFromLogin = false;
          const bottomNav = document.querySelector(".bottom-nav, nav.mobile-nav, #bottom-nav");
          if (bottomNav) bottomNav.style.display = "";
          document.getElementById("biometrics-setup-overlay")?.classList.add("hidden");
          await finishAuthenticatedLogin(user, { email: user.email, name: user.displayName || "Wavely User" }, false);
        }
      } catch (err) {
        if (st) { st.style.color = "#f87171"; st.textContent = err?.message || "Could not save PIN."; }
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    // Mandatory Biometric button INSIDE Sign Up form
    document.getElementById("signup-bio-register-btn")?.addEventListener("click", async () => {
      clearAlerts();
      const email = (document.getElementById("auth-email")?.value || "").trim().toLowerCase() || "user@wavely.app";
      const name = (document.getElementById("auth-name")?.value || "").trim() || "Wavely User";
      const statusEl = document.getElementById("signup-bio-status");
      try {
        signupBioCredIdB64 = await createPlatformBiometric("signup_" + email, email, name);
        if (statusEl) {
          statusEl.textContent = "✓ Face ID / Fingerprint scanned & ready!";
          statusEl.style.display = "block";
        }
        window.LuminaToast?.("Face ID / Fingerprint scanned!");
      } catch (err) {
        showErr(err?.message || "Biometric scan failed. You can enter a 4–6 digit PIN instead.");
      }
    });

    // Tab switching
    document.querySelectorAll("[data-auth-mode]").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll("[data-auth-mode]").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        mode = tab.dataset.authMode;
        document.getElementById("login-fields")?.classList.toggle("hidden", mode !== "login");
        document.getElementById("signup-fields")?.classList.toggle("hidden", mode !== "signup");
        quickLoginSection?.classList.toggle("hidden", mode !== "login");
        quickPinPanel?.classList.add("hidden");
        clearAlerts();
        if (mode === "signup") {
          if (submitLabel) submitLabel.textContent = "Send 6-Digit Verification Code";
          if (submitIcon) submitIcon.className = "fa-solid fa-paper-plane";
        } else {
          if (submitLabel) submitLabel.textContent = "Log In";
          if (submitIcon) submitIcon.className = "fa-solid fa-right-to-bracket";
        }
      });
    });

    // Main submit (Login / Sign Up)
    document.getElementById("auth-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      clearAlerts();
      if (!window.LuminaFirebase.isLive || !window.LuminaFirebase.auth) {
        return showErr("Firebase Authentication is not configured yet.");
      }
      const auth = window.LuminaFirebase.auth;

      if (mode === "signup") {
        const name = (document.getElementById("auth-name")?.value || "").trim();
        const username = (document.getElementById("auth-username")?.value || "").trim().replace(/^@/, "").toLowerCase().replace(/[^a-z0-9_]/g, "_");
        const phone = (document.getElementById("auth-phone")?.value || "").trim();
        const batchYear = (document.getElementById("auth-batch-year")?.value || "").trim();
        const email = (document.getElementById("auth-email")?.value || "").trim().toLowerCase();
        const password = document.getElementById("auth-password")?.value || "";
        const confirmPassword = document.getElementById("auth-password-confirm")?.value || "";
        const hidePhone = !!document.getElementById("auth-hide-phone")?.checked;
        const hideEmail = !!document.getElementById("auth-hide-email")?.checked;
        const usernameDiscoverability = (document.getElementById("auth-username-discover")?.value === "nobody") ? "nobody" : "everyone";
        const pinVal = (document.getElementById("signup-pin-input")?.value || "").replace(/\D/g, "");

        if (!name || !username || !phone || !email || !password || !confirmPassword) {
          return showErr("Please fill in all required fields.");
        }
        if (!/^07\d{8}$/.test(phone)) {
          showInvalidPhonePopup();
          return;
        }
        if (password.length < 6) {
          return showErr("Password must be at least 6 characters.");
        }
        if (password !== confirmPassword) {
          return showErr("Passwords do not match. Please re-enter.");
        }
        // Strict unique @username check in Firebase RTDB
        try {
          const db = window.LuminaFirebase?.db;
          if (db) {
            const idxSnap = await db.ref(`usernames/${username}`).once("value");
            if (idxSnap.exists()) {
              return showErr(`@${username} is already taken. Please choose another username.`);
            }
            const usersSnap = await db.ref("users").orderByChild("username").equalTo(username).once("value");
            if (usersSnap.exists()) {
              return showErr(`@${username} is already taken. Please choose another username.`);
            }
          }
        } catch (_) {}
        signupChosenPin = "";
        signupRawPassword = password;

        if (submitBtn) submitBtn.disabled = true;
        if (submitLabel) submitLabel.textContent = "Creating account...";
        try {
          if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
            const unameSnap = await window.LuminaFirebase.db.ref(`usernames/${username}`).once("value").catch(() => null);
            if (unameSnap && unameSnap.exists()) {
              throw new Error(`Username "@${username}" is already taken. Please choose another username.`);
            }
          }
          // CRITICAL FIX: Save pending profile BEFORE createUser so onAuthStateChanged never falls back to "Wavely User"!
          const pendingProf = { name, username, phone, hidePhone, hideEmail, usernameDiscoverability, batchYear: "", email, bio: "Hello, I'm feeling loved on Wavely." };
          localStorage.setItem("lumina_pending_v10_profile", JSON.stringify(pendingProf));

          await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
          const cred = await auth.createUserWithEmailAndPassword(email, password);
          const user = cred.user;
          try { await user.updateProfile({ displayName: name }); } catch (_) {}
          if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
            await window.LuminaFirebase.db.ref(`users/${user.uid}`).update({
              uid: user.uid, ...pendingProf, emailVerified: false, lastSeen: window.firebase?.database?.ServerValue?.TIMESTAMP || Date.now()
            }).catch(() => {});
            await window.LuminaFirebase.db.ref(`usernames/${username}`).set(user.uid).catch(() => {});
          }

          await callAuthApi("/api/auth/send-otp", { email, name, purpose: "signup", uid: user.uid });
          enterVerifyStep(user, pendingProf, true, "Verification Code Sent, Please Check Your Emails");
        } catch (err) {
          if (err?.code === "auth/email-already-in-use") {
            showErr("This email already has an account. Switch to the Log In tab.");
          } else {
            showErr(err?.message || "Could not create account.");
          }
        } finally {
          if (submitBtn) submitBtn.disabled = false;
          if (submitLabel) submitLabel.textContent = mode === "signup" ? "Send 6-Digit Verification Code" : "Log In";
        }
      } else {
        const email = (document.getElementById("login-email")?.value || "").trim().toLowerCase();
        const password = document.getElementById("login-password")?.value || "";
        if (!email || !password) {
          return showErr("Please enter your email address and password.");
        }
        if (submitBtn) submitBtn.disabled = true;
        if (submitLabel) submitLabel.textContent = "Checking account...";
        try {
          const cred = await auth.signInWithEmailAndPassword(email, password);
          const user = cred.user;
          saveDeviceCreds(email, password, "");
          let savedProf = {};
          try {
            const snap = await window.LuminaFirebase.db.ref(`users/${user.uid}`).once("value");
            savedProf = snap.val() || {};
          } catch (_) {}
          if (!savedProf.name) {
            try { savedProf = { ...JSON.parse(localStorage.getItem("lumina_pending_v10_profile") || "{}"), ...savedProf }; } catch (_) {}
          }
          if (!user.emailVerified) {
            await callAuthApi("/api/auth/send-otp", { email: user.email, name: savedProf.name || user.displayName || "Student", purpose: "signup", uid: user.uid });
            enterVerifyStep(user, { ...savedProf, email: user.email, name: savedProf.name || user.displayName || "Wavely User" }, false, "Verification Code Sent, Please Check Your Emails");
          } else {
            await finishAuthenticatedLogin(user, { ...savedProf, email: user.email, name: savedProf.name || user.displayName || "Wavely User" }, false);
          }
        } catch (err) {
          showErr(err?.code === "auth/invalid-credential" || err?.code === "auth/wrong-password"
            ? "Incorrect email or password. Try again or tap Forgot password?."
            : (err?.message || "Could not sign in."));
        } finally {
          if (submitBtn) submitBtn.disabled = false;
          if (submitLabel) submitLabel.textContent = "Log In";
        }
      }
    });

    // STEP 2: Verify 6-Digit Email OTP
    document.getElementById("verify-check-btn")?.addEventListener("click", async () => {
      const vErr = document.getElementById("verify-error");
      const btn = document.getElementById("verify-check-btn");
      vErr?.classList.add("hidden");
      const code = (document.getElementById("verify-otp-input")?.value || "").replace(/\D/g, "");
      if (code.length !== 6) {
        setVerifyInlineStatus("Code invalid", "error");
        return;
      }
      if (!pendingVerifyUser) return;
      if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Verifying...'; }
      try {
        await callAuthApi("/api/auth/verify-otp", {
          email: pendingVerifyUser.email || pendingVerifyProfile?.email || "",
          code,
          uid: pendingVerifyUser.uid,
        });
        setVerifyInlineStatus("Code verified!", "ok");
        try { await pendingVerifyUser.reload(); } catch (_) {}
        try { await pendingVerifyUser.getIdToken(true); } catch (_) {}

        // Auto-register the Biometric / PIN chosen during Sign Up!
        if (signupBioCredIdB64) {
          try {
            await registerQuickOnBackend(pendingVerifyUser, "biometric", { credIdB64: signupBioCredIdB64 });
          } catch (_) {}
        }
        if (signupChosenPin && signupChosenPin.length >= 4) {
          try {
            const pinHash = await sha256Hex(`${pendingVerifyUser.uid}:${signupChosenPin}`);
            await registerQuickOnBackend(pendingVerifyUser, signupBioCredIdB64 ? "biometric" : "pin", {
              credIdB64: signupBioCredIdB64,
              pinHash,
            });
            saveDeviceCreds(pendingVerifyUser.email, signupRawPassword, signupChosenPin);
          } catch (_) {}
        }

        await finishAuthenticatedLogin(pendingVerifyUser, pendingVerifyProfile, isSignupFlow);
      } catch (err) {
        setVerifyInlineStatus("Code invalid", "error");
      } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-check-double"></i> Verify 6-Digit Code'; }
      }
    });

    document.getElementById("verify-resend-btn")?.addEventListener("click", async () => {
      if (!pendingVerifyUser || resendCooldownTimer) return;
      const btn = document.getElementById("verify-resend-btn");
      const vErr = document.getElementById("verify-error");
      vErr?.classList.add("hidden");
      setVerifyInlineStatus("Resending verification code...", "gold");
      if (btn) btn.disabled = true;
      try {
        await callAuthApi("/api/auth/send-otp", {
          email: pendingVerifyUser.email || pendingVerifyProfile?.email || "",
          name: pendingVerifyProfile?.name || pendingVerifyUser.displayName || "Student",
          purpose: "signup",
          uid: pendingVerifyUser.uid,
        });
        setVerifyInlineStatus("Verification Code Sent, Please Check Your Emails", "ok");
        let secs = 45;
        if (btn) { btn.disabled = true; btn.textContent = `Resend (${secs}s)`; }
        resendCooldownTimer = setInterval(() => {
          secs -= 1;
          if (secs <= 0) {
            clearInterval(resendCooldownTimer);
            resendCooldownTimer = null;
            if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Resend Code'; }
          } else if (btn) {
            btn.textContent = `Resend (${secs}s)`;
          }
        }, 1000);
      } catch (err) {
        setVerifyInlineStatus(err?.message || "Could not resend code.", "error");
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-rotate-right"></i> Resend Code'; }
      }
    });

    document.getElementById("verify-back-btn")?.addEventListener("click", () => {
      showOnlyStep(formStep);
    });

    // STEP 3 fallback handlers (if user reached quickSetupStep)
    document.getElementById("btn-register-biometric")?.addEventListener("click", async () => {
      const qErr = document.getElementById("quick-setup-error");
      const btn = document.getElementById("btn-register-biometric");
      qErr?.classList.add("hidden");
      if (!pendingVerifyUser) return;
      if (btn) btn.disabled = true;
      try {
        const credIdB64 = await createPlatformBiometric(pendingVerifyUser.uid, pendingVerifyUser.email, pendingVerifyProfile?.name);
        await registerQuickOnBackend(pendingVerifyUser, "biometric", { credIdB64 });
        await finishAuthenticatedLogin(pendingVerifyUser, pendingVerifyProfile, isSignupFlow);
      } catch (err) {
        if (qErr) { qErr.textContent = err?.message || "Could not register biometrics."; qErr.classList.remove("hidden"); }
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById("btn-register-pin")?.addEventListener("click", async () => {
      const qErr = document.getElementById("quick-setup-error");
      const btn = document.getElementById("btn-register-pin");
      qErr?.classList.add("hidden");
      if (!pendingVerifyUser) return;
      const pin1 = (document.getElementById("setup-pin-input")?.value || "").replace(/\D/g, "");
      const pin2 = (document.getElementById("setup-pin-confirm")?.value || "").replace(/\D/g, "");
      if (pin1.length < 4 || pin1.length > 6) {
        if (qErr) { qErr.textContent = "Please enter a 4 to 6 digit PIN number."; qErr.classList.remove("hidden"); }
        return;
      }
      if (pin1 !== pin2) {
        if (qErr) { qErr.textContent = "PIN numbers do not match."; qErr.classList.remove("hidden"); }
        return;
      }
      if (btn) btn.disabled = true;
      try {
        const pinHash = await sha256Hex(`${pendingVerifyUser.uid}:${pin1}`);
        await registerQuickOnBackend(pendingVerifyUser, "pin", { pinHash });
        saveDeviceCreds(pendingVerifyUser.email, signupRawPassword, pin1);
        await finishAuthenticatedLogin(pendingVerifyUser, pendingVerifyProfile, isSignupFlow);
      } catch (err) {
        if (qErr) { qErr.textContent = err?.message || "Could not save PIN."; qErr.classList.remove("hidden"); }
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    // QUICK LOGIN (Returning Users — Zero Email Typing Needed!)
    const executeQuickFirebaseLogin = async (vault, pinHashOverride = null) => {
      showLoggingInPopup(vault.name || "Student");
      try {
        const res = await callAuthApi("/api/auth/quick-login-token", {
          uid: vault.uid,
          device_id: vault.deviceId,
          quick_secret: vault.quickSecret,
          pin_hash: pinHashOverride || undefined,
        });
        const cred = await window.LuminaFirebase.auth.signInWithCustomToken(res.custom_token);
        const user = cred.user;
        let savedProf = {};
        try {
          const snap = await window.LuminaFirebase.db.ref(`users/${user.uid}`).once("value");
          savedProf = snap.val() || {};
        } catch (_) {}
        await finishAuthenticatedLogin(user, { ...savedProf, email: user.email || vault.email, name: savedProf.name || vault.name || "Wavely User" }, false);
      } catch (err) {
        hideLoggingInPopup();
        showErr(err?.message || "Quick login failed. Please log in with Email & Password.");
      }
    };

    const openQuickPinForVault = (vault) => {
      activeQuickVaultTarget = vault;
      const lbl = document.getElementById("quick-pin-account-label");
      if (lbl) {
        lbl.textContent = vault?.name ? `Enter PIN for ${vault.name}` : "Enter your saved PIN (no email needed)";
      }
      quickPinPanel?.classList.remove("hidden");
      const pIn = document.getElementById("quick-pin-login-input");
      if (pIn) { pIn.value = ""; setTimeout(() => pIn.focus(), 80); }
    };

    const unlockSelectedVault = async (vault) => {
      activeQuickVaultTarget = vault;
      clearAlerts();
      if (!vault || !vault.uid || !vault.quickSecret) {
        document.getElementById("no-bio-redirect-popup")?.classList.remove("hidden");
        return;
      }
      // If account only has PIN registered
      if ((vault.mode === "pin" && !vault.credIdB64) || !vault.credIdB64) {
        openQuickPinForVault(vault);
        return;
      }
      // 1. Native iOS IPA (Face ID / Touch ID) or Android APK (BiometricPrompt)
      if (hasNativeBiometricBridge()) {
        try {
          const res = await window.LuminaNativeBiometric.authenticate(`Unlock ${vault.name || "Wavely"}`);
          if (!res || !res.success) throw new Error(res?.error || "Face ID / Fingerprint scan cancelled.");
          upsertQuickAccount(vault);
          await executeQuickFirebaseLogin(vault);
          return;
        } catch (err) {
          if (vault.pinHash) {
            openQuickPinForVault(vault);
          } else {
            showErr(err?.message || "Biometric verification cancelled.");
          }
          return;
        }
      }
      // 2. If saved via native app but opened in a web browser, fall back to PIN if available
      if (String(vault.credIdB64).startsWith("native_bio_")) {
        if (vault.pinHash) {
          openQuickPinForVault(vault);
          return;
        }
        showErr("Please unlock inside the Wavely app or add a PIN in Settings.");
        return;
      }
      // 3. Standard WebAuthn browser verification
      if (!window.PublicKeyCredential || !navigator.credentials?.get) {
        if (vault.pinHash) {
          openQuickPinForVault(vault);
          return;
        }
        document.getElementById("no-bio-redirect-popup")?.classList.remove("hidden");
        return;
      }
      try {
        const challenge = new Uint8Array(32);
        window.crypto.getRandomValues(challenge);
        const assertion = await navigator.credentials.get({
          publicKey: {
            challenge,
            rpId: window.location.hostname,
            allowCredentials: [{ type: "public-key", id: b64ToBuf(vault.credIdB64) }],
            userVerification: "required",
            timeout: 60000,
          },
        });
        if (!assertion) throw new Error("Scan cancelled.");
        upsertQuickAccount(vault);
        await executeQuickFirebaseLogin(vault);
      } catch (err) {
        if (vault.pinHash) {
          openQuickPinForVault(vault);
        } else {
          showErr(err?.name === "NotAllowedError" ? "Face ID / Fingerprint scan cancelled." : (err?.message || "Biometric verification failed."));
        }
      }
    };

    const showQuickAccountPicker = (accounts) => {
      const modal = document.getElementById("quick-account-picker-modal");
      const listEl = document.getElementById("quick-account-picker-list");
      if (!modal || !listEl) return unlockSelectedVault(accounts[0]);
      listEl.innerHTML = "";
      accounts.forEach((acc) => {
        const initial = String(acc.name || acc.email || "L").trim().charAt(0).toUpperCase();
        const badges = [];
        if (acc.credIdB64) badges.push("Face ID / Fingerprint");
        if (acc.pinHash) badges.push("PIN");
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn-glass";
        btn.style.cssText = "width:100%;display:flex;align-items:center;gap:12px;padding:11px 13px;border-radius:14px;text-align:left;border:1px solid rgba(255,255,255,0.12);";
        btn.innerHTML = `
          <div style="width:40px;height:40px;border-radius:50%;background:linear-gradient(135deg,var(--accent),#f59e0b);color:#111;font-weight:800;font-size:1rem;display:flex;align-items:center;justify-content:center;flex-shrink:0;">${initial}</div>
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:0.92rem;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${String(acc.name || "Wavely User").replace(/</g, "&lt;")}</div>
            <div style="font-size:0.76rem;color:var(--text-secondary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${String(acc.email || "").replace(/</g, "&lt;")}</div>
            <div style="font-size:0.7rem;color:var(--accent);font-weight:700;margin-top:2px;">${badges.join(" • ") || "Quick Login"}</div>
          </div>
          <i class="fa-solid fa-chevron-right" style="color:var(--text-secondary);font-size:0.85rem;"></i>
        `;
        btn.onclick = () => {
          modal.classList.add("hidden");
          unlockSelectedVault(acc);
        };
        listEl.appendChild(btn);
      });
      modal.classList.remove("hidden");
    };

    document.getElementById("close-quick-account-picker")?.addEventListener("click", () => {
      document.getElementById("quick-account-picker-modal")?.classList.add("hidden");
    });

    document.getElementById("btn-quick-login-trigger")?.addEventListener("click", async () => {
      clearAlerts();
      const accounts = loadQuickAccounts();
      if (!accounts.length) {
        document.getElementById("no-bio-redirect-popup")?.classList.remove("hidden");
        return;
      }
      if (accounts.length === 1) {
        await unlockSelectedVault(accounts[0]);
      } else {
        showQuickAccountPicker(accounts);
      }
    });

    document.getElementById("btn-quick-pin-cancel")?.addEventListener("click", () => {
      quickPinPanel?.classList.add("hidden");
    });

    document.getElementById("btn-quick-pin-submit")?.addEventListener("click", async () => {
      clearAlerts();
      const vault = activeQuickVaultTarget || loadQuickVault();
      if (!vault) {
        document.getElementById("no-bio-redirect-popup")?.classList.remove("hidden");
        return;
      }
      const pin = (document.getElementById("quick-pin-login-input")?.value || "").replace(/\D/g, "");
      if (pin.length < 4) return showErr("Please enter your PIN.");
      const pinHash = await sha256Hex(`${vault.uid}:${pin}`);
      if (vault.pinHash && pinHash !== vault.pinHash) {
        return showRedPopup("Incorrect PIN. Please try again.");
      }
      quickPinPanel?.classList.add("hidden");
      upsertQuickAccount(vault);
      await executeQuickFirebaseLogin(vault, pinHash);
    });

    // STEP 4: Forgot Password with 6-Digit Email Code + Red Popup if Email Empty
    document.getElementById("auth-forgot-pwd-btn")?.addEventListener("click", async () => {
      clearAlerts();
      const email = (document.getElementById("login-email")?.value || "").trim().toLowerCase();
      if (!email) {
        showRedPopup("Please Type Your Email Address");
        document.getElementById("login-email")?.focus();
        return;
      }
      const btn = document.getElementById("auth-forgot-pwd-btn");
      if (btn) btn.disabled = true;
      showInfo("Sending 6-digit password reset code...");
      try {
        await callAuthApi("/api/auth/send-otp", { email, purpose: "reset" });
        resetEmailTarget = email;
        const disp = document.getElementById("reset-email-display");
        if (disp) disp.textContent = email;
        document.getElementById("reset-error")?.classList.add("hidden");
        ["reset-otp-input", "reset-new-password", "reset-confirm-password"].forEach((id) => {
          const el = document.getElementById(id);
          if (el) el.value = "";
        });
        clearAlerts();
        showOnlyStep(resetStep);
      } catch (err) {
        try {
          await window.LuminaFirebase.auth.sendPasswordResetEmail(email);
          clearAlerts();
          showInfo("Password reset verification email sent! Please check your inbox (and Spam folder) to change your password.");
        } catch (fbErr) {
          showErr(fbErr?.message || err?.message || "Could not send password reset email.");
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById("btn-reset-confirm")?.addEventListener("click", async () => {
      const rErr = document.getElementById("reset-error");
      const btn = document.getElementById("btn-reset-confirm");
      rErr?.classList.add("hidden");
      const code = (document.getElementById("reset-otp-input")?.value || "").replace(/\D/g, "");
      const p1 = document.getElementById("reset-new-password")?.value || "";
      const p2 = document.getElementById("reset-confirm-password")?.value || "";
      if (code.length !== 6) {
        if (rErr) { rErr.textContent = "Code invalid"; rErr.classList.remove("hidden"); }
        return;
      }
      if (p1.length < 6) {
        if (rErr) { rErr.textContent = "New password must be at least 6 characters."; rErr.classList.remove("hidden"); }
        return;
      }
      if (p1 !== p2) {
        if (rErr) { rErr.textContent = "Passwords do not match."; rErr.classList.remove("hidden"); }
        return;
      }
      if (btn) btn.disabled = true;
      try {
        await callAuthApi("/api/auth/reset-password", { email: resetEmailTarget, code, new_password: p1 });
        saveDeviceCreds(resetEmailTarget, p1, "");
        showOnlyStep(formStep);
        const loginEmailEl = document.getElementById("login-email");
        if (loginEmailEl) loginEmailEl.value = resetEmailTarget;
        showInfo("Password updated! Log in with your new password.");
        window.LuminaToast?.("Password reset successfully!");
      } catch (err) {
        if (rErr) { rErr.textContent = "Code invalid"; rErr.classList.remove("hidden"); }
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    document.getElementById("btn-reset-resend")?.addEventListener("click", async () => {
      if (!resetEmailTarget) return;
      const rErr = document.getElementById("reset-error");
      rErr?.classList.add("hidden");
      try {
        await callAuthApi("/api/auth/send-otp", { email: resetEmailTarget, purpose: "reset" });
        window.LuminaToast?.("Verification Code Sent, Please Check Your Emails");
      } catch (err) {
        if (rErr) { rErr.textContent = err?.message || "Could not resend code."; rErr.classList.remove("hidden"); }
      }
    });

    document.getElementById("btn-reset-back")?.addEventListener("click", () => {
      showOnlyStep(formStep);
    });
  }

  function hideSplash() {
    document.body.classList.remove("wavely-splashing");
    const splash = document.getElementById("lumina-splash");
    if (splash) {
      splash.classList.add("fade-out");
      setTimeout(() => splash.remove(), 450);
    }
  }

  function boot() {
    try { applyUiDesign(getUiDesign());
    applyCardGraphicDesign(getCardGraphicDesign());
    initHomeThemePicker(); } catch (e) { console.error(e); }
    try { syncAdminButtonVisibility(null); } catch (e) { console.error(e); }
    
    
    try { bindGlobalUI(); } catch (e) { console.error(e); }
    try { initAnimations(); } catch (e) { console.error(e); }
    // Render Classes & Footer immediately in 0ms so Home screen is NEVER blank!
    try { renderClassesStage(); } catch (e) { console.error(e); }
    try { renderHomeFooterWidgets(); } catch (e) { console.error(e); }
    setTimeout(hideSplash, 2200);

    window.LuminaFirebase.init();
    window.LuminaFirebase.onReady((user, profile) => {
      applyProfileToUI(profile);

      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        /* standalone chat mode: LMS resources listener removed */
        /* standalone chat mode: LMS tutes listener removed */
        window.LuminaFirebase.db.ref("config").on("value", (snap) => {
          applyRemoteConfig(snap.val());
          renderClassesStage();
          renderHomeFooterWidgets();
        });
        const uidNow = window.LuminaFirebase.auth?.currentUser?.uid;
        if (uidNow) {
          window.LuminaFirebase.db.ref(`users/${uidNow}/cardGraphicDesign`).on("value", (snap) => {
            const val = snap.val();
            const adminPref = readAdminCardPref();
            if (val && val.id && Number(val.updatedAt || 0) >= adminPref.updatedAt) {
              applyUserCardGraphicDesign(val.id, { skipFirebase: true, updatedAt: val.updatedAt });
            } else {
              document.documentElement.dataset.cardDesign = getCardGraphicDesign();
              renderSettingsCardDesignPicker();
            }
          });
        }
        try {
          if (localStorage.getItem("lumina_app_ver") !== "13.1") {
            localStorage.setItem("lumina_app_ver", "13.1");
            if ("caches" in window) caches.keys().then((ks) => ks.forEach((k) => caches.delete(k))).catch(() => {});
          }
        } catch {}
      }

      renderClassesStage();
      renderHomeFooterWidgets();
      window.LuminaChat.init(profile);
      switchView("messages");
      /* standalone chat mode: admin panel removed */
      hideSplash();

      const info = getInfoBoxConfig();
      const seenVersion = localStorage.getItem("lumina_seen_info_v");
      if (info.enabled && String(info.version) !== seenVersion) {
        openTrilingualInfoBox();
        localStorage.setItem("lumina_seen_info_v", String(info.version));
      }
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./firebase-messaging-sw.js").catch(() => {});
    }
  }

  document.addEventListener("DOMContentLoaded", boot);

  function navigateToLesson({ subject, teacherId, lessonId, lessonName, year, category } = {}) {
    const teachers = window.LuminaSyllabus?.teachers || [];
    let resolvedTeacher = teachers.find((t) => t.id === teacherId);
    if (!resolvedTeacher && subject) {
      const subLower = String(subject).toLowerCase();
      resolvedTeacher = teachers.find((t) =>
        t.subjectId === subLower || t.subjectName.toLowerCase().includes(subLower)
      );
    }
    const resolvedTeacherId = resolvedTeacher?.id || teachers[0]?.id || "phy_anuradha";
    const resolvedSubject = resolvedTeacher?.subjectId || subject || "physics";
    let resolvedLessonId = lessonId || null;
    if (!resolvedLessonId && lessonName) {
      const syl = getSyllabusForSubject(resolvedSubject) || [];
      const q = String(lessonName).toLowerCase();
      const hit = syl.find((l) => l.title.toLowerCase().includes(q) || l.id.toLowerCase() === q);
      if (hit) resolvedLessonId = hit.id;
    }
    const cleanCat = String(category || "theory").toLowerCase().replace(/\s+/g, "_");
    const resolvedCategory = ["theory", "revision", "rapid_revision", "papers"].includes(cleanCat) ? cleanCat : "theory";
    navState = {
      year: year || "2026",
      category: resolvedCategory,
      teacherId: resolvedTeacherId,
      paperSubtype: null,
      lessonId: resolvedLessonId
    };
    switchView("home");
    renderClassesStage();
    updateBackButton();
  }

  return {
    navigateToLesson,
    getVisibilityConfig,
    saveVisibilityConfig,
    getSyllabusForSubject,
    saveSyllabusForSubject,
    getIntegrations,
    saveIntegrations,
    getSocialAndDownloadLinks,
    saveSocialAndDownloadLinks,
    getInfoBoxConfig,
    saveInfoBoxConfig,
    getUiDesign,
    saveUiDesign,
    applyUiDesign,
    getCardGraphicDesign,
    saveCardGraphicDesign,
    applyCardGraphicDesign,
    applyUserCardGraphicDesign,
    applyUiColor,
    saveUiColor,
    switchView,
    updateBackButton,
    handleAppleBack,
    openOnboardingModal,
    onAccountSwitched,
    renderAccountSwitcher,
    showSwitchSuccessPopup,
    pushModalHistory: pushNavHistory
  };
})();

// ---- v7.2 Native App Browser OAuth Handoff (?native_login=sid) ----
(function initNativeLoginHandoff() {
  try {
    const params = new URLSearchParams(window.location.search);
    const sid = params.get("native_login");
    if (!sid || window.LuminaNative?.isElectron) return;
    const renderHandoffOverlay = () => {
      if (document.getElementById("lumina-native-handoff")) return;
      const ov = document.createElement("div");
      ov.id = "lumina-native-handoff";
      ov.style.cssText = "position:fixed;inset:0;z-index:999999;background:radial-gradient(circle at top,#0b1d3a,#040814 75%);display:flex;align-items:center;justify-content:center;padding:20px;font-family:system-ui,-apple-system,sans-serif;color:#f8fafc;";
      ov.innerHTML = `
        <div style="width:100%;max-width:400px;background:rgba(15,23,42,0.86);border:1px solid rgba(56,189,248,0.35);border-radius:26px;padding:28px 24px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,0.6);backdrop-filter:blur(20px);">
          <img src="./assets/wavely-logo.png" alt="Wavely" style="width:68px;height:68px;border-radius:18px;margin-bottom:14px;box-shadow:0 10px 28px rgba(56,189,248,0.35);" />
          <h2 style="margin:0 0 8px;font-size:1.35rem;">Wavely Sign-In</h2>
          <p id="nh-status" style="margin:0 0 20px;font-size:0.9rem;color:#cbd5e1;line-height:1.5;">
            ඔයාගේ Google account එක select කරලා Wavely Desktop App එකට ආරක්ෂිතව log වෙන්න.
          </p>
          <button id="nh-google-btn" type="button" style="width:100%;padding:13px 18px;border-radius:999px;border:none;background:linear-gradient(135deg,#0ea5e9,#2563eb);color:#fff;font-weight:700;font-size:0.95rem;cursor:pointer;box-shadow:0 10px 26px rgba(14,165,233,0.4);">
            Continue with Google
          </button>
        </div>
      `;
      document.body.appendChild(ov);
      const btn = document.getElementById("nh-google-btn");
      const status = document.getElementById("nh-status");
      btn.onclick = async () => {
        btn.disabled = true;
        btn.textContent = "Signing in...";
        try {
          if (!window.LuminaFirebase?.auth) window.LuminaFirebase?.init?.();
          const provider = new firebase.auth.GoogleAuthProvider();
          provider.setCustomParameters({ prompt: "select_account" });
          const res = await window.LuminaFirebase.auth.signInWithPopup(provider);
          const idToken = res?.credential?.idToken || null;
          const accessToken = res?.credential?.accessToken || null;
          if (!idToken && !accessToken) throw new Error("Could not read Google credential.");
          btn.textContent = "Connecting to App...";
          let r = null;
          for (let attempt = 0; attempt < 4; attempt++) {
            try {
              r = await fetch("https://luminachatnew.onrender.com/api/auth/native-relay", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ sid, id_token: idToken, access_token: accessToken }),
              });
              if (r.ok) break;
            } catch (_) {}
            btn.textContent = `Waking server (${attempt + 2}/4)...`;
            await new Promise((res) => setTimeout(res, 2500));
          }
          if (!r || !r.ok) throw new Error("Could not reach Wavely server. Please try again.");
          status.innerHTML = `<span style="color:#4ade80;font-weight:700;">✅ Successfully signed in!</span><br/>දැන් මේ tab එක close කරලා Wavely App එකට යන්න.`;
          btn.textContent = "Done — Close Tab";
          btn.disabled = false;
          btn.onclick = () => window.close();
          setTimeout(() => { try { window.close(); } catch (_) {} }, 1800);
        } catch (err) {
          status.innerHTML = `<span style="color:#fca5a5;">${String(err?.message || err)}</span>`;
          btn.disabled = false;
          btn.textContent = "Try Again with Google";
        }
      };
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", renderHandoffOverlay);
    else renderHandoffOverlay();
  } catch (_) {}
})();

  // --- Pull-down-to-reveal Liquid Glass Search Bar ---
  window.LuminaBindPullDownSearch = function bindPullDownSearch(scrollEl, wrapEl, inputEl, secondWrapEl = null) {
    if (!scrollEl || !wrapEl || wrapEl.dataset.pdBound) return;
    wrapEl.dataset.pdBound = "1";
    let startY = 0;
    let tracking = false;
    let wheelAccum = 0;
    let wheelResetTimer = null;

    const triggerPullStage = () => {
      if (!wrapEl.classList.contains("revealed")) {
        wrapEl.classList.add("revealed");
      } else if (secondWrapEl && !secondWrapEl.classList.contains("revealed")) {
        secondWrapEl.classList.add("revealed");
      }
    };
    const hideIfEmpty = () => {
      if (!inputEl || !inputEl.value.trim()) {
        wrapEl.classList.remove("revealed");
      }
      if (secondWrapEl && !secondWrapEl.querySelector(".active")) {
        secondWrapEl.classList.remove("revealed");
      }
    };

    scrollEl.addEventListener("touchstart", (e) => {
      if (scrollEl.scrollTop <= 2 && e.touches?.length === 1) {
        startY = e.touches[0].clientY;
        tracking = true;
      } else {
        tracking = false;
      }
    }, { passive: true });

    scrollEl.addEventListener("touchmove", (e) => {
      if (!tracking || !e.touches?.length) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 42 && scrollEl.scrollTop <= 2) {
        triggerPullStage();
        tracking = false;
      }
    }, { passive: true });

    scrollEl.addEventListener("touchend", () => { tracking = false; }, { passive: true });

    scrollEl.addEventListener("wheel", (e) => {
      if (scrollEl.scrollTop <= 2 && e.deltaY < -8) {
        wheelAccum += Math.abs(e.deltaY);
        if (wheelAccum >= 32) {
          triggerPullStage();
          wheelAccum = 0;
        }
        clearTimeout(wheelResetTimer);
        wheelResetTimer = setTimeout(() => { wheelAccum = 0; }, 350);
      } else if (e.deltaY > 24 && scrollEl.scrollTop > 40) {
        hideIfEmpty();
      }
    }, { passive: true });

    scrollEl.addEventListener("scroll", () => {
      if (scrollEl.scrollTop > 90) {
        hideIfEmpty();
      }
    }, { passive: true });

    inputEl?.addEventListener("blur", () => {
      setTimeout(() => {
        if (!inputEl.value.trim()) wrapEl.classList.remove("revealed");
      }, 180);
    });
  };

  function initClassesPullDownSearch() {
    const view = document.getElementById("view-classes");
    const wrap = document.getElementById("global-search-wrap");
    const input = document.getElementById("global-search-input");
    if (view && wrap && input) {
      window.LuminaBindPullDownSearch(view, wrap, input);
    }
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initClassesPullDownSearch);
  } else {
    initClassesPullDownSearch();
  }


// === Wavely Password Visibility Toggle (FontAwesome Icons) ===
document.addEventListener("click", (e) => {
  const btn = e.target.closest?.(".wavely-pwd-toggle");
  if (!btn) return;
  const targetId = btn.getAttribute("data-pwd-target");
  const input = targetId ? document.getElementById(targetId) : null;
  if (!input) return;
  const isHidden = input.type === "password";
  input.type = isHidden ? "text" : "password";
  const icon = btn.querySelector("i");
  if (icon) {
    icon.classList.toggle("fa-eye", !isHidden);
    icon.classList.toggle("fa-eye-slash", isHidden);
  }
  btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
  btn.setAttribute("title", isHidden ? "Hide password" : "Show password");
});

// === Wavely Theme Color Per-User Persistence & Bottom-Nav Sync ===
(function () {
  const origSetColor = window.LuminaApp?.applyUiColor;
  document.addEventListener("click", (e) => {
    const sw = e.target.closest?.("[data-color-id], .theme-color-swatch, .home-theme-option");
    if (!sw) return;
    setTimeout(() => {
      const saved = localStorage.getItem("lumina_ui_color");
      const uid = window.LuminaFirebase?.profile?.uid || window.LuminaFirebase?.user?.uid;
      if (saved && uid && window.LuminaFirebase?.db) {
        localStorage.setItem(`wavely_ui_color_${uid}`, saved);
        window.LuminaFirebase.db.ref(`users/${uid}/uiColor`).set(saved).catch(() => {});
      }
    }, 120);
  });

  window.LuminaFirebase?.onReady?.(async (user, prof) => {
    const uid = prof?.uid || user?.uid;
    if (!uid) return;
    let color = localStorage.getItem(`wavely_ui_color_${uid}`) || localStorage.getItem("lumina_ui_color");
    if (!color && window.LuminaFirebase?.db) {
      try {
        const snap = await window.LuminaFirebase.db.ref(`users/${uid}/uiColor`).once("value");
        if (snap.val()) color = snap.val();
      } catch (_) {}
    }
    if (color && window.LuminaApp?.applyUiColor) {
      window.LuminaApp.applyUiColor(color);
    }
  });
})();

// === Wavely v3.5 WhatsApp-Smooth Swipe Navigation & Universal Smooth Back Gesture ===
(function () {
  // Exact bottom-nav order left -> right:
  // Status | Chats (messages) | Calls | Settings | Wavely AI (lumina-ai)
  const TAB_ORDER = ["status", "messages", "calls", "settings", "lumina-ai"];
  let sx = 0, sy = 0, st = 0, tracking = false, lockedDir = null, startedOnMsgBubble = false;

  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1) { tracking = false; return; }
    // Never hijack drags on video call PiP, sliders, inputs, or horizontal chip bars
    if (e.target.closest?.("#nl-call-overlay, #nl-floating-video-pip, .chat-filter-pills, .chat-filters, .nl-profile-tabs, .wa-album-strip, .tg-tabs-bar, .tg-emoji-cat-bar, input, textarea, select, [contenteditable]")) {
      tracking = false;
      return;
    }
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
    st = Date.now();
    lockedDir = null;
    startedOnMsgBubble = !!e.target.closest?.(".msg-bubble");
    tracking = true;
  }, { passive: true });

  document.addEventListener("touchmove", (e) => {
    if (!tracking || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - sx;
    const dy = e.touches[0].clientY - sy;
    if (!lockedDir && (Math.abs(dx) > 14 || Math.abs(dy) > 14)) {
      if (Math.abs(dx) > Math.abs(dy) * 1.25) {
        lockedDir = "x";
      } else {
        lockedDir = "y";
        tracking = false; // Vertical scroll — release cleanly
      }
    }
  }, { passive: true });

  document.addEventListener("touchcancel", () => {
    tracking = false;
    lockedDir = null;
  }, { passive: true });

  document.addEventListener("touchend", (e) => {
    if (!tracking) return;
    const dir = lockedDir;
    tracking = false;
    lockedDir = null;
    const t = e.changedTouches?.[0];
    if (!t) return;
    const dx = t.clientX - sx;
    const dy = t.clientY - sy;
    const dt = Date.now() - st;
    if (dt > 850) return;
    if (dir === "y") return;
    if (Math.abs(dx) < 42 || Math.abs(dy) > Math.abs(dx) * 0.72) return;

    const aiShell = document.getElementById("lai-shell");
    const isAiOpen = !!(aiShell && aiShell.classList.contains("open"));
    const hasOpenModal = !!document.querySelector(".modal-backdrop:not(.hidden), .lightbox-overlay:not(.hidden), .ios-context-overlay:not(.hidden)");
    const isRoomOpen = !!window.LuminaChat?.isRoomOpen?.();

    // 1. UNIVERSAL SMOOTH BACK GESTURE (Swipe Left -> Right, dx > 0)
    if (dx > 0) {
      if (hasOpenModal) {
        const topModal = Array.from(document.querySelectorAll(".ios-context-overlay:not(.hidden), .lightbox-overlay:not(.hidden), .modal-backdrop:not(.hidden)")).pop();
        if (topModal) {
          topModal.classList.add("hidden");
          return;
        }
      }
      if (isRoomOpen && !isAiOpen) {
        // Inside an open chat: swipe right from anywhere (except quick reply swipe on a bubble unless started near left edge)
        if (!startedOnMsgBubble || sx < 76) {
          window.LuminaChat?.closeRoom?.();
          return;
        }
      }
    }

    // Never switch main tabs if a chat room or modal is open (except Wavely AI which IS the rightmost tab)
    if ((isRoomOpen || hasOpenModal) && !isAiOpen) return;

    // 2. MAIN TAB HORIZONTAL SWIPE (1 tab per swipe, WhatsApp-smooth)
    let curTab = "messages";
    if (isAiOpen) {
      curTab = "lumina-ai";
    } else {
      const activeBtn = document.querySelector("#liquid-glass-nav .nav-item.active, .liquid-glass-nav .nav-item.active");
      curTab = activeBtn?.dataset?.nav || "messages";
    }
    const idx = TAB_ORDER.indexOf(curTab);
    if (idx < 0) return;

    const nextIdx = dx < 0 ? idx + 1 : idx - 1;
    if (nextIdx < 0 || nextIdx >= TAB_ORDER.length) return;
    const nextTab = TAB_ORDER[nextIdx];

    if (isAiOpen && nextTab !== "lumina-ai") {
      document.getElementById("lai-back-lumina")?.click();
    }
    if (nextTab === "lumina-ai") {
      window.LuminaAI?.open?.();
    } else {
      window.LuminaApp?.switchView?.(nextTab);
    }
  }, { passive: true });
})();

// === Wavely v3.6 Smooth Liquid Glass Bottom Nav Slider ===
(function () {
  function syncNavSlider(targetNav) {
    const nav = document.getElementById("liquid-glass-nav");
    const slider = document.getElementById("nav-glass-slider");
    if (!nav || !slider) return;
    const activeBtn = targetNav
      ? nav.querySelector(`.nav-item[data-nav="${targetNav}"]`)
      : nav.querySelector(".nav-item.active");
    if (!activeBtn) return;
    const navRect = nav.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();
    if (!btnRect.width) return;
    const left = btnRect.left - navRect.left;
    slider.style.width = `${btnRect.width}px`;
    slider.style.transform = `translate3d(${left}px, 0, 0)`;
    slider.style.opacity = "1";
  }
  window.WavelySyncNavSlider = syncNavSlider;
  window.addEventListener("resize", () => syncNavSlider());
  window.addEventListener("orientationchange", () => setTimeout(() => syncNavSlider(), 160));
  document.addEventListener("DOMContentLoaded", () => {
    requestAnimationFrame(() => syncNavSlider());
    setTimeout(() => syncNavSlider(), 250);
    setTimeout(() => syncNavSlider(), 800);
  });
})();

// === Wavely v3.7: WhatsApp Settings Redesign, Live Route Search, Permanent QR Code & Contacts Permission ===
(function () {
  const BASE_CHAT_URL = "https://exreixyfreefire-creator.github.io/luminachatnew/";

  function refreshSettingsProfileCard(prof) {
    const p = prof || window.LuminaFirebase?.profile;
    if (!p) return;
    const dpEl = document.getElementById("settings-card-dp");
    const nameEl = document.getElementById("settings-card-name");
    const handleEl = document.getElementById("settings-card-handle");
    const dispName = p.name || "Wavely User";
    const resolvedDp = window.WavelyAvatar ? window.WavelyAvatar(p.dp, dispName, p.uid) : (p.dp || "./assets/wavely-logo.png");
    if (dpEl) dpEl.src = resolvedDp;
    if (nameEl) nameEl.textContent = dispName;
    if (handleEl) {
      const cleanU = String(p.username || "").replace(/^@+/, "");
      handleEl.textContent = cleanU ? `@${cleanU}` : (p.email || "Tap to edit profile");
    }
    const perm = localStorage.getItem("wavely_contacts_perm");
    const cStat = document.getElementById("tg-set-contacts-status");
    if (cStat) {
      cStat.innerHTML = perm === "granted"
        ? '<span style="color:#4ade80;font-weight:700;">Allowed</span> <i class="fa-solid fa-chevron-right"></i>'
        : 'Not Allowed <i class="fa-solid fa-chevron-right"></i>';
    }
  }
  window.WavelyRefreshSettingsProfile = refreshSettingsProfileCard;

  // --- Wavely Official Short Links Helper (wv.me / wv.us / wv.pg / wv.gp) ---
  const WavelyLinks = {
    base: BASE_CHAT_URL,
    cleanPhone(raw) {
      return String(raw || "").replace(/[^0-9+]/g, "").trim();
    },
    cleanId(raw) {
      return String(raw || "").trim().replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_.-]/g, "");
    },
    phoneDisplay(phone) {
      const p = this.cleanPhone(phone);
      return p ? `wv.me/${p}` : "";
    },
    phoneUrl(phone) {
      const p = this.cleanPhone(phone);
      return p ? `${BASE_CHAT_URL}?wv=me/${encodeURIComponent(p)}` : BASE_CHAT_URL;
    },
    usernameDisplay(uname) {
      const u = this.cleanId(uname);
      return u ? `wv.us/${u}` : "";
    },
    usernameUrl(uname) {
      const u = this.cleanId(uname);
      return u ? `${BASE_CHAT_URL}?wv=us/${encodeURIComponent(u)}` : BASE_CHAT_URL;
    },
    pageDisplay(pageId) {
      const id = this.cleanId(pageId);
      return id ? `wv.pg/${id}` : "";
    },
    pageUrl(pageId) {
      const id = this.cleanId(pageId);
      return id ? `${BASE_CHAT_URL}?wv=pg/${encodeURIComponent(id)}` : BASE_CHAT_URL;
    },
    groupDisplay(groupId) {
      const id = this.cleanId(groupId);
      return id ? `wv.gp/${id}` : "";
    },
    groupUrl(groupId) {
      const id = this.cleanId(groupId);
      return id ? `${BASE_CHAT_URL}?wv=gp/${encodeURIComponent(id)}` : BASE_CHAT_URL;
    },
    parse(raw) {
      const s = String(raw || "").trim();
      if (!s) return null;
      const cleaned = s.replace(/^web\+wavely:\/\//i, "").replace(/^https?:\/\//i, "");
      const mShort = cleaned.match(/^(?:wv\.)?(me|us|pg|gp)\/([^\s?#&]+)/i);
      if (mShort) {
        const type = mShort[1].toLowerCase();
        const val = decodeURIComponent(mShort[2]).replace(/^@+/, "").trim();
        if (val) return { type, val, display: `wv.${type}/${val}` };
      }
      return null;
    }
  };
  window.WavelyLinks = WavelyLinks;

  // --- Permanent Personal Chat QR Code Generator (Level H + Colored Wavely Logo Center) ---
  let activeQrMode = "us"; // "us" (wv.us/username) | "me" (wv.me/phone)
  function getPermanentChatLink(mode = activeQrMode) {
    const p = window.LuminaFirebase?.profile || {};
    const cleanU = WavelyLinks.cleanId(p.username);
    const cleanP = WavelyLinks.cleanPhone(p.phone);
    if (mode === "me" && cleanP) return WavelyLinks.phoneUrl(cleanP);
    if (cleanU) return WavelyLinks.usernameUrl(cleanU);
    if (cleanP) return WavelyLinks.phoneUrl(cleanP);
    if (p.uid) return `${BASE_CHAT_URL}?chat_uid=${encodeURIComponent(p.uid)}`;
    return BASE_CHAT_URL;
  }
  function getPermanentShortDisplay(mode = activeQrMode) {
    const p = window.LuminaFirebase?.profile || {};
    const cleanU = WavelyLinks.cleanId(p.username);
    const cleanP = WavelyLinks.cleanPhone(p.phone);
    if (mode === "me" && cleanP) return WavelyLinks.phoneDisplay(cleanP);
    if (cleanU) return WavelyLinks.usernameDisplay(cleanU);
    if (cleanP) return WavelyLinks.phoneDisplay(cleanP);
    return "wv.us/wavely";
  }

  function renderPermanentQrCode() {
    const canvas = document.getElementById("wavely-qr-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const p = window.LuminaFirebase?.profile || {};
    const dispName = p.name || "Wavely User";
    const cleanU = WavelyLinks.cleanId(p.username);
    const cleanP = WavelyLinks.cleanPhone(p.phone);
    if (activeQrMode === "me" && !cleanP) activeQrMode = "us";
    if (activeQrMode === "us" && !cleanU && cleanP) activeQrMode = "me";
    const link = getPermanentChatLink(activeQrMode);
    const shortDisp = getPermanentShortDisplay(activeQrMode);

    const dpEl = document.getElementById("wqr-user-dp");
    const nameEl = document.getElementById("wqr-user-name");
    const handleEl = document.getElementById("wqr-user-handle");
    const usBtn = document.getElementById("wqr-mode-us");
    const meBtn = document.getElementById("wqr-mode-me");
    if (dpEl) dpEl.src = window.WavelyAvatar ? window.WavelyAvatar(p.dp, dispName, p.uid) : (p.dp || "./assets/wavely-logo.png");
    if (nameEl) nameEl.textContent = dispName;
    if (handleEl) handleEl.textContent = shortDisp;
    if (usBtn) {
      usBtn.classList.toggle("active", activeQrMode === "us");
      usBtn.classList.toggle("hidden", !cleanU);
    }
    if (meBtn) {
      meBtn.classList.toggle("active", activeQrMode === "me");
      meBtn.classList.toggle("hidden", !cleanP);
    }

    const size = 280;
    canvas.width = size;
    canvas.height = size;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);

    if (typeof window.qrcode === "function") {
      try {
        const qr = window.qrcode(0, "H");
        qr.addData(link);
        qr.make();
        const count = qr.getModuleCount();
        const pad = 16;
        const cell = (size - pad * 2) / count;

        // Crisp dark-teal gradient modules for Wavely aesthetic + 100% camera contrast
        const grad = ctx.createLinearGradient(0, 0, size, size);
        grad.addColorStop(0, "#0b132b");
        grad.addColorStop(0.55, "#0f172a");
        grad.addColorStop(1, "#064e3b");
        ctx.fillStyle = grad;

        for (let r = 0; r < count; r++) {
          for (let c = 0; c < count; c++) {
            if (!qr.isDark(r, c)) continue;
            const x = pad + c * cell;
            const y = pad + r * cell;
            const w = Math.ceil(cell);
            const h = Math.ceil(cell);
            const rad = Math.min(2.2, cell * 0.28);
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(x, y, w, h, rad);
            else ctx.rect(x, y, w, h);
            ctx.fill();
          }
        }
      } catch (e) {
        console.warn("QR draw error:", e);
      }
    }

    // Centered Colored Wavely Icon Badge (sized cleanly inside Level-H 30% safe zone)
    const drawCenterLogo = (img) => {
      const box = 62;
      const bx = (size - box) / 2;
      const by = (size - box) / 2;
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx - 5, by - 5, box + 10, box + 10, 18);
      else ctx.rect(bx - 5, by - 5, box + 10, box + 10);
      ctx.fill();
      if (img) {
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, box, box, 14);
        else ctx.rect(bx, by, box, box);
        ctx.clip();
        ctx.drawImage(img, bx, by, box, box);
      } else {
        const lg = ctx.createLinearGradient(bx, by, bx + box, by + box);
        lg.addColorStop(0, "#00e5a8");
        lg.addColorStop(1, "#0ea5e9");
        ctx.fillStyle = lg;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, box, box, 14);
        else ctx.rect(bx, by, box, box);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.font = "900 34px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("W", size / 2, size / 2 + 2);
      }
      ctx.restore();
    };

    const logoImg = new Image();
    logoImg.crossOrigin = "anonymous";
    logoImg.onload = () => drawCenterLogo(logoImg);
    logoImg.onerror = () => drawCenterLogo(null);
    logoImg.src = "./assets/wavely-logo.png";
  }

  function openQrModal() {
    renderPermanentQrCode();
    document.getElementById("wavely-qr-modal")?.classList.remove("hidden");
  }

  // --- Phone Contacts Access Permission Popup ---
  let pendingAfterContactsAllow = null;
  function showContactsPermissionModal(onDone) {
    pendingAfterContactsAllow = typeof onDone === "function" ? onDone : null;
    document.getElementById("wavely-contacts-perm-modal")?.classList.remove("hidden");
  }
  window.WavelyPromptContactsPermission = showContactsPermissionModal;

  async function handleAllowContacts() {
    document.getElementById("wavely-contacts-perm-modal")?.classList.add("hidden");
    try {
      if (navigator.contacts && typeof navigator.contacts.select === "function") {
        const picked = await navigator.contacts.select(["name", "tel"], { multiple: true });
        if (Array.isArray(picked) && picked.length) {
          localStorage.setItem("wavely_phone_contacts_cache", JSON.stringify(picked.slice(0, 200)));
        }
      }
    } catch (_) {
      // iOS Safari / desktop browsers without Contact Picker API still record user's Wavely permission cleanly
    }
    localStorage.setItem("wavely_contacts_perm", "granted");
    refreshSettingsProfileCard();
    window.LuminaToast?.("Contacts access allowed!");
    if (pendingAfterContactsAllow) {
      const cb = pendingAfterContactsAllow;
      pendingAfterContactsAllow = null;
      cb();
    }
  }

  function handleDenyContacts() {
    document.getElementById("wavely-contacts-perm-modal")?.classList.add("hidden");
    localStorage.setItem("wavely_contacts_perm", "denied");
    refreshSettingsProfileCard();
    if (pendingAfterContactsAllow) {
      const cb = pendingAfterContactsAllow;
      pendingAfterContactsAllow = null;
      cb();
    }
  }

  // --- Live Settings Route Search Index ---
  const SETTINGS_INDEX = [
    { title: "Edit Profile", route: "Settings › Profile › Edit Profile", keys: "profile name username handle bio cover dp photo avatar phone", action: () => document.getElementById("wavely-edit-profile-modal")?.classList.remove("hidden") },
    { title: "My QR Code & Chat Link", route: "Settings › Account › My QR Code", keys: "qr code share link scan chat url", action: () => openQrModal() },
    { title: "Switch / Add Account", route: "Settings › Accounts › Account Switcher", keys: "account switch add multiple login", scrollTo: "wset-accounts-card" },
    { title: "Saved Messages", route: "Settings › Chats › Saved Messages", keys: "saved notes self chat bookmarks", clickId: "tg-set-saved-msgs" },
    { title: "Recent Calls", route: "Settings › Calls › Recent Calls", keys: "calls voice video history", clickId: "tg-set-recent-calls" },
    { title: "Wallpapers & Appearance", route: "Settings › Appearance › Wallpapers & Themes", keys: "wallpaper theme color accent dark light opacity appearance", clickId: "tg-set-appearance" },
    { title: "Privacy and Security", route: "Settings › Privacy › Privacy & Security", keys: "privacy security blocked users hide phone email dp bio", clickId: "tg-set-privacy" },
    { title: "Phone Contacts Access", route: "Settings › Contacts › Phone Contacts Permission", keys: "contacts phone sync permission allow", action: () => showContactsPermissionModal() },
    { title: "Last Seen & Online Privacy", route: "Settings › Privacy › Last Seen", keys: "last seen online status visibility", scrollTo: "wset-row-lastseen" },
    { title: "Read Receipts", route: "Settings › Privacy › Read Receipts", keys: "read receipts blue ticks seen", scrollTo: "wset-row-receipts" },
    { title: "Push Notifications", route: "Settings › Notifications › Push Alerts", keys: "push notifications sound alerts", scrollTo: "wset-row-push" },
    { title: "Theme Mode (Dark / Light)", route: "Settings › Appearance › Theme Mode", keys: "dark light mode theme", scrollTo: "wset-row-theme" },
    { title: "Data and Storage", route: "Settings › Storage › Data & Storage", keys: "data storage video cache media", scrollTo: "wset-storage-row" },
    { title: "Sign Out", route: "Settings › Account › Sign Out", keys: "sign out logout exit", scrollTo: "wset-row-signout" },
    { title: "Delete Account", route: "Settings › Account › Delete Account", keys: "delete remove erase account permanently", scrollTo: "wset-row-delete-acc" },
  ];

  function bindSettingsV37() {
    // Profile Card -> Open Edit Profile Modal
    document.getElementById("settings-profile-card")?.addEventListener("click", () => {
      document.getElementById("wavely-edit-profile-modal")?.classList.remove("hidden");
    });
    document.getElementById("close-edit-profile-modal")?.addEventListener("click", () => {
      document.getElementById("wavely-edit-profile-modal")?.classList.add("hidden");
    });
    document.getElementById("save-profile-btn")?.addEventListener("click", () => {
      setTimeout(() => refreshSettingsProfileCard(), 350);
    });

    // QR Code Triggers
    document.getElementById("settings-qr-trigger")?.addEventListener("click", openQrModal);
    document.getElementById("tg-set-qr-row")?.addEventListener("click", openQrModal);
    document.getElementById("close-wavely-qr-modal")?.addEventListener("click", () => {
      document.getElementById("wavely-qr-modal")?.classList.add("hidden");
    });
    document.querySelectorAll("[data-wqr-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        activeQrMode = btn.dataset.wqrMode === "me" ? "me" : "us";
        renderPermanentQrCode();
      });
    });
    document.getElementById("wqr-share-btn")?.addEventListener("click", () => {
      const link = getPermanentChatLink(activeQrMode);
      const shortDisp = getPermanentShortDisplay(activeQrMode);
      const name = window.LuminaFirebase?.profile?.name || "Wavely";
      window.WavelyShareText?.(name, `Chat with me on Wavely (${shortDisp}): ${link}`, link);
    });
    document.getElementById("wqr-download-btn")?.addEventListener("click", () => {
      const canvas = document.getElementById("wavely-qr-canvas");
      if (!canvas) return;
      const a = document.createElement("a");
      a.download = `Wavely_QR_${(window.LuminaFirebase?.profile?.username || "me").replace(/^@/, "")}.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
      window.LuminaToast?.("QR Code saved!");
    });

    // Expandable Settings Live Search Bar
    const sTrigger = document.getElementById("settings-search-trigger");
    const sWrap = document.getElementById("settings-search-wrap");
    const sInput = document.getElementById("settings-search-input");
    const sClose = document.getElementById("settings-search-close");
    const sResults = document.getElementById("settings-search-results");

    const closeSearch = () => {
      sWrap?.classList.add("hidden");
      sResults?.classList.add("hidden");
      if (sInput) sInput.value = "";
    };
    sTrigger?.addEventListener("click", () => {
      if (!sWrap) return;
      const opening = sWrap.classList.contains("hidden");
      sWrap.classList.toggle("hidden", !opening);
      if (opening) setTimeout(() => sInput?.focus(), 60);
      else closeSearch();
    });
    sClose?.addEventListener("click", closeSearch);

    sInput?.addEventListener("input", () => {
      const q = (sInput.value || "").trim().toLowerCase();
      if (!q || !sResults) {
        sResults?.classList.add("hidden");
        return;
      }
      const hits = SETTINGS_INDEX.filter((item) =>
        item.title.toLowerCase().includes(q) ||
        item.route.toLowerCase().includes(q) ||
        item.keys.includes(q)
      );
      if (!hits.length) {
        sResults.innerHTML = `<div class="muted" style="padding:12px 14px;font-size:0.84rem;">No matching settings found.</div>`;
        sResults.classList.remove("hidden");
        return;
      }
      sResults.innerHTML = hits.map((h, idx) => `
        <button type="button" class="wset-search-hit" data-wset-hit="${idx}">
          <div>
            <div class="wset-hit-title">${h.title}</div>
            <div class="wset-hit-route">${h.route}</div>
          </div>
          <i class="fa-solid fa-chevron-right" style="opacity:0.5;font-size:0.8rem;"></i>
        </button>
      `).join("");
      sResults.classList.remove("hidden");
      sResults.querySelectorAll("[data-wset-hit]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const item = hits[Number(btn.dataset.wsetHit)];
          closeSearch();
          if (!item) return;
          if (item.action) {
            item.action();
          } else if (item.clickId) {
            document.getElementById(item.clickId)?.click();
          } else if (item.scrollTo) {
            const target = document.getElementById(item.scrollTo);
            if (target) {
              target.scrollIntoView({ behavior: "smooth", block: "center" });
              target.classList.remove("wset-highlight-flash");
              void target.offsetWidth;
              target.classList.add("wset-highlight-flash");
            }
          }
        });
      });
    });

    // Phone Contacts Permission Triggers
    document.getElementById("tg-set-contacts-sync")?.addEventListener("click", () => showContactsPermissionModal());
    document.getElementById("wcp-allow-btn")?.addEventListener("click", handleAllowContacts);
    document.getElementById("wcp-deny-btn")?.addEventListener("click", handleDenyContacts);

    // Re-prompt on '+' (New Chat) if contacts permission has not been granted yet
    document.addEventListener("click", (e) => {
      const plusBtn = e.target.closest?.("#new-chat-btn, #fab-new-chat");
      if (!plusBtn) return;
      if (localStorage.getItem("wavely_contacts_perm") !== "granted") {
        setTimeout(() => showContactsPermissionModal(), 220);
      }
    }, true);

    // Prompt once on first login if never asked before
    setTimeout(() => {
      const prof = window.LuminaFirebase?.profile;
      const perm = localStorage.getItem("wavely_contacts_perm");
      if (prof?.uid && !perm) {
        showContactsPermissionModal();
      }
      refreshSettingsProfileCard();
    }, 2400);
  }

  document.addEventListener("DOMContentLoaded", bindSettingsV37);
})();

// === Wavely v3.9: Contact Joined Popup + Exclusive Biometric/PIN (0308) Admin Panel ===
(function () {
  const ADMIN_PIN = "0308";
  const BIO_CRED_KEY = "wavely_admin_bio_cred_v1";

  function isAuthorizedWavelyAdmin(prof) {
    const p = prof || window.LuminaFirebase?.profile;
    const em = String(p?.email || "").trim().toLowerCase();
    if (!em) return false;
    return em === "rajithathejan21@gmail.com" || em.startsWith("exreixyfreefire");
  }

  function syncAdminButtonVisibility(prof) {
    const btn = document.getElementById("tg-set-admin-panel");
    if (!btn) return;
    btn.classList.toggle("hidden", !isAuthorizedWavelyAdmin(prof));
  }

  // Hook into existing WavelyRefreshSettingsProfile so Admin Panel button shows/hides immediately on login or account switch
  const origRefresh = window.WavelyRefreshSettingsProfile;
  window.WavelyRefreshSettingsProfile = function (prof) {
    if (typeof origRefresh === "function") origRefresh(prof);
    syncAdminButtonVisibility(prof);
  };

  // --- 1. Contact Joined Wavely Top Popup ---
  let activeJoinedUser = null;
  function normalizePhoneDigits(p) {
    return String(p || "").replace(/\D/g, "").slice(-9);
  }
  function showContactJoinedPopup(u) {
    if (!u || !u.uid) return;
    activeJoinedUser = u;
    const pop = document.getElementById("wavely-contact-joined-popup");
    if (!pop) return;
    const nameEl = document.getElementById("wcj-name");
    const avEl = document.getElementById("wcj-avatar");
    const dispName = u.name || u.username || "Wavely Friend";
    if (nameEl) nameEl.textContent = dispName;
    if (avEl) avEl.src = window.WavelyAvatar ? window.WavelyAvatar(u.dp, dispName, u.uid) : (u.dp || "./assets/wavely-logo.png");
    pop.classList.remove("hidden");
  }

  window.WavelyCheckNewlyJoinedContacts = function (usersDir, myContactsMap) {
    const me = window.LuminaFirebase?.profile;
    if (!me?.uid || !usersDir) return;
    const seenKey = `wavely_joined_notified_${me.uid}`;
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem(seenKey) || "{}"); } catch (_) {}

    // Collect normalized phone numbers from device contacts cache + saved Wavely contacts
    const phoneSet = new Set();
    try {
      const devContacts = JSON.parse(localStorage.getItem("wavely_phone_contacts_cache") || "[]");
      devContacts.forEach((c) => {
        (c.tel || []).forEach((t) => {
          const d = normalizePhoneDigits(t);
          if (d.length >= 7) phoneSet.add(d);
        });
      });
    } catch (_) {}
    Object.values(myContactsMap || {}).forEach((c) => {
      const d = normalizePhoneDigits(c?.phone);
      if (d.length >= 7) phoneSet.add(d);
    });

    if (!phoneSet.size) return;
    const now = Date.now();
    const match = Object.values(usersDir).find((u) => {
      if (!u || !u.uid || u.uid === me.uid || seen[u.uid]) return false;
      const d = normalizePhoneDigits(u.phone);
      if (!d || !phoneSet.has(d)) return false;
      // Show for newly joined contacts (or first time detected after adding contacts)
      const joinedRecent = !u.createdAt || (now - Number(u.createdAt)) < 7 * 86400000;
      return joinedRecent;
    });

    if (match) {
      seen[match.uid] = now;
      try { localStorage.setItem(seenKey, JSON.stringify(seen)); } catch (_) {}
      showContactJoinedPopup(match);
    }
  };

  // --- 2. Local Device Biometric (Face ID / Fingerprint ONLY — NO Cloud Passkeys) ---
  function bufToB64(buf) {
    return btoa(String.fromCharCode(...new Uint8Array(buf)));
  }
  function b64ToBuf(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr.buffer;
  }

  async function registerDeviceBiometric() {
    if (!window.PublicKeyCredential || !navigator.credentials) {
      window.LuminaToast?.("Device biometrics not supported here. Use PIN 0308.");
      return false;
    }
    try {
      const avail = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      if (!avail) {
        window.LuminaToast?.("No Face ID / Fingerprint sensor detected. Use PIN 0308.");
        return false;
      }
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const userId = new TextEncoder().encode(window.LuminaFirebase?.profile?.uid || "wavely_admin");
      const cred = await navigator.credentials.create({
        publicKey: {
          challenge,
          rp: { name: "Wavely Device Lock" },
          user: { id: userId, name: "wavely-admin", displayName: "Wavely Admin" },
          pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
          authenticatorSelection: {
            authenticatorAttachment: "platform",
            residentKey: "discouraged",
            requireResidentKey: false,
            userVerification: "required",
          },
          timeout: 60000,
          attestation: "none",
        },
      });
      if (cred?.rawId) {
        localStorage.setItem(BIO_CRED_KEY, bufToB64(cred.rawId));
        window.LuminaToast?.("Device Face ID / Fingerprint registered!");
        return true;
      }
    } catch (e) {
      window.LuminaToast?.("Biometric setup cancelled. You can use PIN 0308.");
    }
    return false;
  }

  async function verifyDeviceBiometric() {
    const savedId = localStorage.getItem(BIO_CRED_KEY);
    if (!savedId) {
      const okReg = await registerDeviceBiometric();
      return okReg;
    }
    if (!window.PublicKeyCredential || !navigator.credentials) {
      window.LuminaToast?.("Biometrics unavailable. Enter PIN 0308.");
      return false;
    }
    try {
      const challenge = crypto.getRandomValues(new Uint8Array(32));
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge,
          allowCredentials: [{ type: "public-key", id: b64ToBuf(savedId), transports: ["internal"] }],
          userVerification: "required",
          timeout: 60000,
        },
      });
      return !!assertion;
    } catch (_) {
      window.LuminaToast?.("Biometric scan failed. Enter PIN 0308.");
      return false;
    }
  }

  // --- 3. Live Admin Panel Dashboard ---
  let adminUsersCache = [];
  let adminActiveTab = "all";

  function fmtAdminDate(ts) {
    if (!ts) return "—";
    const d = new Date(Number(ts));
    return d.toLocaleString([], { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function renderAdminUsersList() {
    const listEl = document.getElementById("wap-users-list");
    if (!listEl) return;
    const q = (document.getElementById("wap-search-input")?.value || "").trim().toLowerCase();
    let rows = [...adminUsersCache];
    if (adminActiveTab === "returnings") {
      rows = rows.filter((u) => Number(u.loginCount || 0) >= 2)
        .sort((a, b) => Number(b.lastLoginAt || b.lastSeen || 0) - Number(a.lastLoginAt || a.lastSeen || 0));
    } else {
      rows.sort((a, b) => Number(b.createdAt || b.lastLoginAt || b.lastSeen || 0) - Number(a.createdAt || a.lastLoginAt || a.lastSeen || 0));
    }
    if (q) {
      rows = rows.filter((u) =>
        String(u.name || "").toLowerCase().includes(q) ||
        String(u.email || "").toLowerCase().includes(q) ||
        String(u.phone || "").toLowerCase().includes(q) ||
        String(u.username || "").toLowerCase().includes(q)
      );
    }
    if (!rows.length) {
      listEl.innerHTML = `<div class="muted" style="text-align:center;padding:24px;font-size:0.86rem;">No matching users found.</div>`;
      return;
    }
    listEl.innerHTML = rows.map((u) => {
      const disp = u.name || "Wavely User";
      const dp = window.WavelyAvatar ? window.WavelyAvatar(u.dp, disp, u.uid) : (u.dp || "./assets/wavely-logo.png");
      const visits = Number(u.loginCount || 1);
      const isRet = visits >= 2;
      const onlineNow = typeof window.WavelyIsUserOnline === "function" ? window.WavelyIsUserOnline(u.uid) : !!u.online;
      return `
        <div class="wap-user-card">
          <img class="wap-user-dp" src="${dp}" alt="" />
          <div class="wap-user-info">
            <div class="wap-user-name">
              <span>${disp.replace(/</g, "&lt;")}</span>
              ${onlineNow ? '<span class="wap-badge">Online</span>' : ""}
              ${isRet ? `<span class="wap-badge ret">Returning &bull; ${visits}x</span>` : '<span class="wap-badge" style="background:rgba(251,191,36,0.18);color:#fbbf24;">New</span>'}
            </div>
            <div class="wap-user-line"><i class="fa-solid fa-at"></i> ${String(u.username || "not_set").replace(/^@/, "")}</div>
            <div class="wap-user-line"><i class="fa-solid fa-envelope"></i> ${u.email || "No email"}</div>
            <div class="wap-user-line"><i class="fa-solid fa-phone"></i> ${u.phone || "No phone"}</div>
            <div class="wap-user-line">Joined: ${fmtAdminDate(u.createdAt)} &bull; Last Active: ${fmtAdminDate(u.lastLoginAt || u.lastSeen)}</div>
          </div>
        </div>
      `;
    }).join("");
  }

  async function openAdminDashboard() {
    if (!isAuthorizedWavelyAdmin()) {
      window.LuminaToast?.("Access denied.");
      return;
    }
    document.getElementById("wavely-admin-gate-modal")?.classList.add("hidden");
    document.getElementById("wavely-admin-panel-modal")?.classList.remove("hidden");
    const listEl = document.getElementById("wap-users-list");
    if (listEl) listEl.innerHTML = `<div class="muted" style="text-align:center;padding:24px;"><i class="fa-solid fa-spinner fa-spin"></i> Loading live user analytics...</div>`;

    const db = window.LuminaFirebase?.db;
    if (!db) return;
    try {
      const snap = await db.ref("users").once("value");
      const val = snap.val() || {};
      adminUsersCache = Object.entries(val)
        .filter(([uid, u]) => u && uid !== "u_admin")
        .map(([uid, u]) => ({ uid, ...u }));

      const now = Date.now();
      const total = adminUsersCache.length;
      const new7d = adminUsersCache.filter((u) => u.createdAt && (now - Number(u.createdAt)) <= 7 * 86400000).length;
      const retCnt = adminUsersCache.filter((u) => Number(u.loginCount || 0) >= 2).length;
      const onlineCnt = adminUsersCache.filter((u) =>
        typeof window.WavelyIsUserOnline === "function" ? window.WavelyIsUserOnline(u.uid) : !!u.online
      ).length;

      const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
      setTxt("wap-kpi-total", total);
      setTxt("wap-kpi-new", new7d);
      setTxt("wap-kpi-return", retCnt);
      setTxt("wap-kpi-online", onlineCnt);
      renderAdminUsersList();
    } catch (_) {
      if (listEl) listEl.innerHTML = `<div class="muted" style="text-align:center;padding:24px;">Could not load users. Tap refresh.</div>`;
    }
  }

  function openAdminGate() {
    if (!isAuthorizedWavelyAdmin()) {
      window.LuminaToast?.("Admin Panel is restricted.");
      return;
    }
    const pinIn = document.getElementById("wag-pin-input");
    const errEl = document.getElementById("wag-pin-err");
    if (pinIn) pinIn.value = "";
    errEl?.classList.add("hidden");
    const hasBio = !!localStorage.getItem(BIO_CRED_KEY);
    const unlockBtn = document.getElementById("wag-bio-unlock-btn");
    if (unlockBtn) {
      unlockBtn.innerHTML = hasBio
        ? '<i class="fa-solid fa-face-smile"></i> Unlock with Face ID / Fingerprint'
        : '<i class="fa-solid fa-fingerprint"></i> Setup &amp; Unlock with Face ID / Fingerprint';
    }
    document.getElementById("wavely-admin-gate-modal")?.classList.remove("hidden");
  }

  document.addEventListener("DOMContentLoaded", () => {
    // Contact Joined Popup buttons
    document.getElementById("wcj-close-btn")?.addEventListener("click", () => {
      document.getElementById("wavely-contact-joined-popup")?.classList.add("hidden");
    });
    document.getElementById("wcj-message-btn")?.addEventListener("click", () => {
      document.getElementById("wavely-contact-joined-popup")?.classList.add("hidden");
      if (activeJoinedUser) {
        window.LuminaApp?.switchView?.("messages");
        setTimeout(() => window.LuminaChat?.openDMWithUser?.(activeJoinedUser), 120);
      }
    });

    // Admin Panel Gate & Dashboard controls
    document.getElementById("tg-set-admin-panel")?.addEventListener("click", openAdminGate);
    document.getElementById("close-admin-gate-modal")?.addEventListener("click", () => {
      document.getElementById("wavely-admin-gate-modal")?.classList.add("hidden");
    });
    document.getElementById("wag-bio-register-btn")?.addEventListener("click", async () => {
      const ok = await registerDeviceBiometric();
      if (ok) openAdminDashboard();
    });
    document.getElementById("wag-bio-unlock-btn")?.addEventListener("click", async () => {
      const ok = await verifyDeviceBiometric();
      if (ok) openAdminDashboard();
    });
    const tryPinUnlock = () => {
      const val = (document.getElementById("wag-pin-input")?.value || "").trim();
      if (val === ADMIN_PIN) {
        document.getElementById("wag-pin-err")?.classList.add("hidden");
        openAdminDashboard();
      } else {
        document.getElementById("wag-pin-err")?.classList.remove("hidden");
      }
    };
    document.getElementById("wag-pin-submit-btn")?.addEventListener("click", tryPinUnlock);
    document.getElementById("wag-pin-input")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") tryPinUnlock();
    });
    document.getElementById("close-admin-panel-modal")?.addEventListener("click", () => {
      document.getElementById("wavely-admin-panel-modal")?.classList.add("hidden");
    });
    document.getElementById("wap-refresh-btn")?.addEventListener("click", openAdminDashboard);
    document.getElementById("wap-search-input")?.addEventListener("input", renderAdminUsersList);
    document.querySelectorAll("[data-wap-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        adminActiveTab = btn.dataset.wapTab || "all";
        document.querySelectorAll("[data-wap-tab]").forEach((b) => b.classList.toggle("active", b === btn));
        renderAdminUsersList();
      });
    });

    setTimeout(() => syncAdminButtonVisibility(), 900);
    setTimeout(() => syncAdminButtonVisibility(), 2500);
  });
})();

// ============================================================
// WAVELY v5.3: 18-COLOR UI PICKER, REDUCE ANIMATIONS & SMOOTH BACK NAV
// ============================================================
(function () {
  const COLOR_STORAGE_KEY = "wavely_ui_accent_color_v53";
  const REDUCE_ANIM_KEY = "wavely_reduce_animations_v53";

  const WAVELY_UI_COLORS = [
    { id: "emerald", name: "Emerald Mint", c1: "#00e5a8", c2: "#0ea5e9" },
    { id: "ocean", name: "Ocean Blue", c1: "#38bdf8", c2: "#2563eb" },
    { id: "purple", name: "Electric Purple", c1: "#a855f7", c2: "#6366f1" },
    { id: "rose", name: "Rose Pink", c1: "#f43f5e", c2: "#ec4899" },
    { id: "sunset", name: "Sunset Orange", c1: "#fb923c", c2: "#f97316" },
    { id: "cyan", name: "Cyber Cyan", c1: "#06b6d4", c2: "#3b82f6" },
    { id: "crimson", name: "Crimson Red", c1: "#ef4444", c2: "#dc2626" },
    { id: "indigo", name: "Royal Indigo", c1: "#6366f1", c2: "#4f46e5" },
    { id: "amber", name: "Golden Amber", c1: "#fbbf24", c2: "#f59e0b" },
    { id: "lime", name: "Neon Lime", c1: "#84cc16", c2: "#22c55e" },
    { id: "lavender", name: "Lavender Dream", c1: "#c084fc", c2: "#818cf8" },
    { id: "coral", name: "Coral Peach", c1: "#fb7185", c2: "#fb923c" },
    { id: "teal", name: "Midnight Teal", c1: "#14b8a6", c2: "#0d9488" },
    { id: "magenta", name: "Magenta Pulse", c1: "#e879f9", c2: "#d946ef" },
    { id: "azure", name: "Sky Azure", c1: "#60a5fa", c2: "#0284c7" },
    { id: "jade", name: "Forest Jade", c1: "#34d399", c2: "#059669" },
    { id: "berry", name: "Berry Violet", c1: "#f472b6", c2: "#9333ea" },
    { id: "silver", name: "Silver Ice", c1: "#cbd5e1", c2: "#64748b" },
  ];

  function applyWavelyUiColor(colorId, persist = true) {
    const preset = WAVELY_UI_COLORS.find((c) => c.id === colorId) || WAVELY_UI_COLORS[0];
    const root = document.documentElement;
    const grad = `linear-gradient(135deg, ${preset.c1} 0%, ${preset.c2} 100%)`;
    root.style.setProperty("--accent", preset.c1);
    root.style.setProperty("--accent-2", preset.c2);
    root.style.setProperty("--accent-grad", grad);
    root.style.setProperty("--nav-active-bg", grad);
    root.style.setProperty("--nav-active-glow", `${preset.c1}66`);
    const circleFill = document.getElementById("home-theme-circle-fill");
    if (circleFill) circleFill.style.background = grad;
    if (persist) {
      try { localStorage.setItem(COLOR_STORAGE_KEY, preset.id); } catch (_) {}
    }
    document.querySelectorAll(".wavely-color-card").forEach((el) => {
      el.classList.toggle("active", el.dataset.colorId === preset.id);
    });
  }

  function openWavelyColorPicker() {
    const modal = document.getElementById("wavely-color-theme-modal");
    const grid = document.getElementById("wavely-color-swatch-grid");
    if (!modal || !grid) return;
    let savedId = "emerald";
    try { savedId = localStorage.getItem(COLOR_STORAGE_KEY) || "emerald"; } catch (_) {}
    grid.innerHTML = WAVELY_UI_COLORS.map((c) => `
      <button type="button" class="wavely-color-card ${c.id === savedId ? "active" : ""}" data-color-id="${c.id}">
        <span class="wavely-color-dot" style="background:linear-gradient(135deg,${c.c1},${c.c2});"></span>
        <span class="wavely-color-name">${c.name}</span>
      </button>
    `).join("");
    grid.querySelectorAll(".wavely-color-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyWavelyUiColor(btn.dataset.colorId, true);
        window.LuminaToast?.(`UI color changed to ${btn.querySelector(".wavely-color-name")?.textContent || "Custom"}!`);
      });
    });
    modal.classList.remove("hidden");
    try { history.pushState({ wavelyLayer: "color-picker" }, ""); } catch (_) {}
  }
  window.WavelyOpenColorPicker = openWavelyColorPicker;
  window.WavelyApplyUiColor = applyWavelyUiColor;
  window.WAVELY_UI_COLORS_LIST = WAVELY_UI_COLORS;

  function applyReduceAnimations(enabled) {
    document.body.classList.toggle("wavely-reduce-animations", !!enabled);
    const chk = document.getElementById("toggle-reduce-animations");
    if (chk) chk.checked = !!enabled;
    try { localStorage.setItem(REDUCE_ANIM_KEY, enabled ? "1" : "0"); } catch (_) {}
  }

  function initV53Enhancements() {
    // 1. Restore saved UI accent color
    try {
      const savedColor = localStorage.getItem(COLOR_STORAGE_KEY);
      if (savedColor) applyWavelyUiColor(savedColor, false);
    } catch (_) {}

    // 2. Restore Reduce Animations preference
    try {
      const savedRA = localStorage.getItem(REDUCE_ANIM_KEY) === "1";
      applyReduceAnimations(savedRA);
    } catch (_) {}

    document.getElementById("open-wavely-colors-btn")?.addEventListener("click", openWavelyColorPicker);
    document.getElementById("close-wavely-color-modal")?.addEventListener("click", () => {
      document.getElementById("wavely-color-theme-modal")?.classList.add("hidden");
    });
    document.getElementById("toggle-reduce-animations")?.addEventListener("change", (e) => {
      applyReduceAnimations(!!e.target.checked);
      window.LuminaToast?.(e.target.checked ? "Reduce Animations ON — smoother performance!" : "Full animations restored.");
    });

    // 3. Smooth Crash-Free & Lag-Free Universal Back Navigation (v5.8)
    const viewHistory = ["messages"];
    let _handlingPopState = false;
    let _lastPushAt = 0;

    window.WavelyPushBackLayer = function (tag) {
      if (_handlingPopState) return;
      const now = Date.now();
      if (now - _lastPushAt < 120) return;
      _lastPushAt = now;
      try { history.pushState({ wavelyLayer: tag || "layer", ts: now }, ""); } catch (_) {}
    };

    document.querySelectorAll(".nav-item[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (_handlingPopState) return;
        const target = btn.dataset.nav;
        if (target && viewHistory[viewHistory.length - 1] !== target) {
          viewHistory.push(target);
          if (viewHistory.length > 20) viewHistory.shift();
          window.WavelyPushBackLayer(`tab:${target}`);
        }
      });
    });

    const closeTopmostLayer = () => {
      // 0. Ignore while hiding spinner popup is active
      const hidingPop = document.getElementById("wavely-hiding-popup");
      if (hidingPop && !hidingPop.classList.contains("hidden")) {
        return true;
      }
      // 1. Chat long-press preview menu
      const previewOv = document.getElementById("chat-preview-overlay");
      if (previewOv && !previewOv.classList.contains("hidden")) {
        previewOv.classList.add("hidden");
        return true;
      }
      // 2. Status viewer overlay
      const statusModal = document.getElementById("status-viewer-modal");
      if (statusModal && !statusModal.classList.contains("hidden")) {
        const closeSt = document.getElementById("close-status-viewer");
        if (closeSt) closeSt.click();
        else statusModal.classList.add("hidden");
        return true;
      }
      // 3. Wavely AI Live Voice overlay
      const liveOv = document.querySelector("#wai-live-overlay.open");
      if (liveOv) {
        document.querySelector("#wai-live-end-btn")?.click();
        return true;
      }
      // 4. Wavely AI full overlay
      const aiOv = document.getElementById("lai-overlay");
      if (aiOv && aiOv.classList.contains("open")) {
        window.LuminaAI?.close?.();
        return true;
      }
      // 5. Fullscreen Secret Chats screen
      const secScr = document.getElementById("wavely-secret-chats-screen");
      if (secScr && !secScr.classList.contains("hidden")) {
        secScr.classList.add("hidden");
        return true;
      }
      // 6. Any open modal backdrop (highest z-index first)
      const openModals = Array.from(document.querySelectorAll(".modal-backdrop:not(.hidden)"))
        .filter((m) => m.id !== "auth-modal" && m.id !== "onboarding-modal")
        .sort((a, b) => (parseInt(getComputedStyle(b).zIndex, 10) || 0) - (parseInt(getComputedStyle(a).zIndex, 10) || 0));
      if (openModals.length) {
        openModals[0].classList.add("hidden");
        return true;
      }
      // 7. Open chat room on mobile
      if (document.body.classList.contains("in-chat-room")) {
        document.getElementById("chat-back-btn")?.click();
        return true;
      }
      // 8. Previous main tab
      if (viewHistory.length > 1) {
        viewHistory.pop();
        const prev = viewHistory[viewHistory.length - 1];
        document.querySelector(`.nav-item[data-nav="${prev}"]`)?.click();
        return true;
      }
      return false;
    };

    window.addEventListener("popstate", () => {
      if (_handlingPopState) return;
      _handlingPopState = true;
      try {
        closeTopmostLayer();
      } catch (err) {
        console.warn("Back navigation recovered:", err);
      } finally {
        setTimeout(() => { _handlingPopState = false; }, 60);
      }
    });

    // Push a history entry whenever a chat room or modal opens so hardware/swipe Back never crashes or exits the app
    document.addEventListener("click", (e) => {
      if (_handlingPopState) return;
      if (
        e.target.closest(".chat-item[data-room-id]") ||
        e.target.closest("#wset-row-ui-colors") ||
        e.target.closest("#settings-profile-card") ||
        e.target.closest("#tg-set-privacy") ||
        e.target.closest("#wset-storage-row") ||
        e.target.closest("#nl-open-secret-setup-btn")
      ) {
        window.WavelyPushBackLayer("ui");
      }
    }, true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initV53Enhancements);
  else initV53Enhancements();
})();

// ============================================================
// WAVELY v5.4 — REMOVE PROFILE PHOTO / COVER RESET HANDLERS
// ============================================================
(function () {
  function bindProfilePhotoResets() {
    document.getElementById("settings-remove-dp-btn")?.addEventListener("click", async () => {
      const uid = window.LuminaFirebase?.profile?.uid;
      const defaultDp = "./assets/wavely-logo.png";
      const dpPrev = document.getElementById("settings-dp-preview");
      if (dpPrev) dpPrev.src = defaultDp;
      const topDp = document.getElementById("top-user-dp");
      if (topDp) topDp.src = defaultDp;
      const setDp = document.getElementById("settings-profile-dp");
      if (setDp) setDp.src = defaultDp;
      if (window.LuminaFirebase?.profile) window.LuminaFirebase.profile.dp = defaultDp;
      if (uid && window.LuminaFirebase?.db) {
        try {
          await window.LuminaFirebase.db.ref(`users/${uid}`).update({ dp: defaultDp });
        } catch (_) {}
      }
      window.LuminaToast?.("Profile picture reset to default!");
    });

    document.getElementById("settings-remove-cover-btn")?.addEventListener("click", async () => {
      const uid = window.LuminaFirebase?.profile?.uid;
      const covPrev = document.getElementById("settings-cover-preview");
      if (covPrev) covPrev.src = "";
      if (window.LuminaFirebase?.profile) window.LuminaFirebase.profile.cover = "";
      if (uid && window.LuminaFirebase?.db) {
        try {
          await window.LuminaFirebase.db.ref(`users/${uid}`).update({ cover: "" });
        } catch (_) {}
      }
      window.LuminaToast?.("Cover photo removed!");
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindProfilePhotoResets);
  } else {
    bindProfilePhotoResets();
  }
})();

// ============================================================
// WAVELY v5.6 — LOW DATA MODE & SECRET CHATS VAULT (PIN + EMAIL OTP + RECOVERY)
// ============================================================
(function () {
  const LOW_DATA_KEY = "wavely_low_data_mode_v56";
  const SECRET_VAULT_KEY = "wavely_secret_vault_v56";

  function isLowDataMode() {
    try { return localStorage.getItem(LOW_DATA_KEY) === "1"; } catch (_) { return false; }
  }
  window.WavelyIsLowDataMode = isLowDataMode;

  function applyLowDataModeUI(enabled) {
    document.body.classList.toggle("wavely-low-data-mode", !!enabled);
    const chk = document.getElementById("toggle-low-data-mode");
    if (chk) chk.checked = !!enabled;
    const badge = document.getElementById("wset-low-data-badge");
    if (badge) badge.innerHTML = (enabled ? "Low Data ON" : "Standard") + ' <i class="fa-solid fa-chevron-right"></i>';
    const ad = document.getElementById("storage-autodl-status");
    if (ad) ad.textContent = enabled ? "Off (Tap to download media)" : "On (Standard)";
    const cd = document.getElementById("storage-calldata-status");
    if (cd) cd.textContent = enabled ? "Low Data Optimized (Crisp Quality)" : "Standard HD";
    try { localStorage.setItem(LOW_DATA_KEY, enabled ? "1" : "0"); } catch (_) {}
  }

  async function sha256Hex(str) {
    const data = new TextEncoder().encode(String(str));
    const buf = await crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function getVaultStorageKey() {
    const uid = window.LuminaFirebase?.profile?.uid || "guest";
    return `${SECRET_VAULT_KEY}_${uid}`;
  }

  function readLocalVault() {
    try { return JSON.parse(localStorage.getItem(getVaultStorageKey()) || "null"); } catch (_) { return null; }
  }

  function writeLocalVault(v) {
    try { localStorage.setItem(getVaultStorageKey(), JSON.stringify(v)); } catch (_) {}
  }

  async function syncVaultFromFirebase() {
    const uid = window.LuminaFirebase?.profile?.uid;
    if (!uid || !window.LuminaFirebase?.db) return readLocalVault();
    try {
      const snap = await window.LuminaFirebase.db.ref(`users/${uid}/secretVault`).once("value");
      const val = snap.val();
      if (val) {
        if (typeof val.hideMenuOption === "boolean") {
          setStealthMenuHidden(val.hideMenuOption, false);
        }
        if (val.pinHash) {
          writeLocalVault(val);
          return val;
        }
      }
    } catch (_) {}
    return readLocalVault();
  }

  function getStealthMenuKey() {
    const uid = window.LuminaFirebase?.profile?.uid || "guest";
    return `wavely_stealth_hide_menu_${uid}`;
  }

  window.WavelyIsStealthMenuHidden = function () {
    try { return localStorage.getItem(getStealthMenuKey()) === "1"; } catch (_) { return false; }
  };

  function setStealthMenuHidden(on, syncCloud = true) {
    try { localStorage.setItem(getStealthMenuKey(), on ? "1" : "0"); } catch (_) {}
    const tg = document.getElementById("toggle-stealth-hide-menu");
    if (tg) tg.checked = !!on;
    if (syncCloud) {
      const uid = window.LuminaFirebase?.profile?.uid;
      if (uid && window.LuminaFirebase?.db) {
        window.LuminaFirebase.db.ref(`users/${uid}/secretVault/hideMenuOption`).set(!!on).catch(() => {});
      }
    }
  }

  window.WavelySyncSecretVault = syncVaultFromFirebase;

  window.WavelyHasSecretPin = function () {
    const v = readLocalVault();
    return !!(v && v.pinHash);
  };

  window.WavelyVerifySecretPin = async function (candidatePin) {
    const clean = String(candidatePin || "").trim();
    if (!/^\d{4,7}$/.test(clean)) return false;
    let v = readLocalVault();
    if (!v || !v.pinHash) v = await syncVaultFromFirebase();
    if (!v || !v.pinHash) return false;
    const h = await sha256Hex(`wavely_secret_v56:${clean}`);
    return h === v.pinHash;
  };

  function getApiBase() {
    return (window.LuminaApp?.getIntegrations?.()?.backendUrl || "https://luminachatnew.onrender.com").replace(/\/+$/, "");
  }

  function initV56Controls() {
    // 1. Low Data Mode Modal
    applyLowDataModeUI(isLowDataMode());
    document.getElementById("wset-storage-row")?.addEventListener("click", () => {
      applyLowDataModeUI(isLowDataMode());
      document.getElementById("wavely-storage-modal")?.classList.remove("hidden");
    });
    document.getElementById("close-wavely-storage-modal")?.addEventListener("click", () => {
      document.getElementById("wavely-storage-modal")?.classList.add("hidden");
    });
    document.getElementById("toggle-low-data-mode")?.addEventListener("change", (e) => {
      const on = !!e.target.checked;
      applyLowDataModeUI(on);
      window.LuminaToast?.(on ? "Low Data Mode enabled! Auto-download paused & call data optimized." : "Low Data Mode turned off.");
    });

    // 2. Secret Chats PIN Setup & Recovery Modal (v5.8 Zero-Trace Stealth & Bulletproof Save)
    let setupEmailVerified = false;
    let verifiedRecoveryEmail = "";
    let recCodeVerified = false;
    let recEmailConfirmed = "";

    const setSecretInlineStatus = (msg, kind = "info") => {
      const box = document.getElementById("secret-inline-status");
      if (!box) return;
      if (!msg) {
        box.classList.add("hidden");
        box.textContent = "";
        return;
      }
      box.textContent = msg;
      box.style.color = kind === "err" ? "#fda4af" : kind === "ok" ? "#4ade80" : "#e2e8f0";
      box.style.borderColor = kind === "err" ? "rgba(251,113,133,0.45)" : kind === "ok" ? "rgba(74,222,128,0.45)" : "rgba(255,255,255,0.16)";
      box.classList.remove("hidden");
    };

    const wipeSecretSetupInputs = () => {
      ["secret-pin-1", "secret-pin-2", "secret-recovery-email", "secret-verify-code"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.value = "";
      });
      document.getElementById("secret-status-banner")?.classList.add("hidden");
      document.getElementById("secret-email-verified-badge")?.classList.add("hidden");
      document.getElementById("secret-verify-code-wrap")?.classList.add("hidden");
      setSecretInlineStatus("");
      setupEmailVerified = false;
      verifiedRecoveryEmail = "";
    };

    const verifySecretCodeNow = async (email, code) => {
      const resp = await fetch(`${getApiBase()}/api/auth/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code, uid: window.LuminaFirebase?.profile?.uid || "" }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data.detail || "Invalid or expired verification code.");
      setupEmailVerified = true;
      verifiedRecoveryEmail = email;
      document.getElementById("secret-verify-code-wrap")?.classList.add("hidden");
      document.getElementById("secret-email-verified-badge")?.classList.remove("hidden");
      return true;
    };

    const openSecretSetupModal = async () => {
      document.getElementById("nl-privacy-modal")?.classList.add("hidden");
      await syncVaultFromFirebase();
      // ZERO-TRACE STEALTH: Always show blank inputs & NEVER reveal PIN dots or recovery email!
      wipeSecretSetupInputs();
      const stealthTg = document.getElementById("toggle-stealth-hide-menu");
      if (stealthTg) stealthTg.checked = window.WavelyIsStealthMenuHidden();
      const saveBtn = document.getElementById("secret-save-pin-btn");
      if (saveBtn) saveBtn.disabled = false;
      window.WavelyPushBackLayer?.("secret-setup");
      document.getElementById("wavely-secret-setup-modal")?.classList.remove("hidden");
    };
    window.WavelyOpenSecretSetupModal = openSecretSetupModal;
    document.getElementById("nl-open-secret-setup-btn")?.addEventListener("click", openSecretSetupModal);
    document.getElementById("toggle-stealth-hide-menu")?.addEventListener("change", (e) => {
      const on = !!e.target.checked;
      setStealthMenuHidden(on, true);
      window.LuminaToast?.(on
        ? '"Move to Secrets" is now hidden from all chat menus.'
        : '"Move to Secrets" is now visible in chat long-press menus.');
    });

    document.getElementById("close-secret-setup-modal")?.addEventListener("click", () => {
      wipeSecretSetupInputs();
      window._wavelyPendingSecretRoomId = null;
      document.getElementById("wavely-secret-setup-modal")?.classList.add("hidden");
    });

    // Sub-tabs: Setup vs Recovery
    document.getElementById("secret-tab-setup")?.addEventListener("click", () => {
      document.getElementById("secret-tab-setup")?.classList.add("active");
      document.getElementById("secret-tab-recovery")?.classList.remove("active");
      document.getElementById("secret-panel-setup")?.classList.remove("hidden");
      document.getElementById("secret-panel-recovery")?.classList.add("hidden");
    });
    document.getElementById("secret-tab-recovery")?.addEventListener("click", () => {
      document.getElementById("secret-tab-recovery")?.classList.add("active");
      document.getElementById("secret-tab-setup")?.classList.remove("active");
      document.getElementById("secret-panel-recovery")?.classList.remove("hidden");
      document.getElementById("secret-panel-setup")?.classList.add("hidden");
    });

    document.getElementById("secret-recovery-email")?.addEventListener("input", (e) => {
      const val = String(e.target.value || "").trim().toLowerCase();
      if (val !== verifiedRecoveryEmail) {
        setupEmailVerified = false;
        document.getElementById("secret-email-verified-badge")?.classList.add("hidden");
      }
    });

    // Send 6-digit verification code to Recovery Email (Setup)
    document.getElementById("secret-send-verify-btn")?.addEventListener("click", async () => {
      const email = String(document.getElementById("secret-recovery-email")?.value || "").trim().toLowerCase();
      if (!email || !email.includes("@")) {
        setSecretInlineStatus("Please enter a valid recovery email address.", "err");
        window.LuminaToast?.("Please enter a valid recovery email address.");
        return;
      }
      const btn = document.getElementById("secret-send-verify-btn");
      if (btn) { btn.disabled = true; btn.textContent = "Sending..."; }
      setSecretInlineStatus("Sending 6-digit verification code...", "info");
      try {
        const resp = await fetch(`${getApiBase()}/api/auth/send-otp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            name: window.LuminaFirebase?.profile?.name || "Wavely User",
            purpose: "secret_setup",
            uid: window.LuminaFirebase?.profile?.uid || "",
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.detail || "Could not send code");
        document.getElementById("secret-verify-code-wrap")?.classList.remove("hidden");
        setSecretInlineStatus("Code sent! Enter the 6-digit code from your email.", "ok");
        window.LuminaToast?.("Verification code sent to your recovery email!");
      } catch (err) {
        const msg = err?.message || "Please retry";
        setSecretInlineStatus(`Failed to send code: ${msg}`, "err");
        window.LuminaToast?.(`Failed to send code: ${msg}`);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Send Code"; }
      }
    });

    // Confirm 6-digit verification code (Setup)
    document.getElementById("secret-confirm-verify-btn")?.addEventListener("click", async () => {
      const email = String(document.getElementById("secret-recovery-email")?.value || "").trim().toLowerCase();
      const code = String(document.getElementById("secret-verify-code")?.value || "").replace(/\D/g, "").trim();
      if (!email || !email.includes("@")) {
        setSecretInlineStatus("Enter your recovery email first.", "err");
        return;
      }
      if (code.length !== 6) {
        setSecretInlineStatus("Enter the 6-digit code sent to your email.", "err");
        window.LuminaToast?.("Enter the 6-digit code sent to your email.");
        return;
      }
      const btn = document.getElementById("secret-confirm-verify-btn");
      if (btn) { btn.disabled = true; btn.textContent = "Checking..."; }
      setSecretInlineStatus("Verifying code...", "info");
      try {
        await verifySecretCodeNow(email, code);
        setSecretInlineStatus("Recovery email verified! Now tap Save Secret PIN.", "ok");
        window.LuminaToast?.("Recovery email verified! Now tap Save Secret PIN.");
      } catch (err) {
        const msg = err?.message || "Invalid or expired code.";
        setSecretInlineStatus(msg, "err");
        window.LuminaToast?.(msg);
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Verify"; }
      }
    });

    // Save Secret PIN (4 to 7 digits, confirmed twice; auto-verifies entered 6-digit code if not yet clicked!)
    document.getElementById("secret-save-pin-btn")?.addEventListener("click", async () => {
      const p1 = String(document.getElementById("secret-pin-1")?.value || "").trim();
      const p2 = String(document.getElementById("secret-pin-2")?.value || "").trim();
      const email = String(document.getElementById("secret-recovery-email")?.value || "").trim().toLowerCase();
      const code = String(document.getElementById("secret-verify-code")?.value || "").replace(/\D/g, "").trim();

      if (!/^\d{4,7}$/.test(p1)) {
        setSecretInlineStatus("PIN must be 4 to 7 digits (numbers only).", "err");
        window.LuminaToast?.("PIN must be 4 to 7 digits (numbers only).");
        return;
      }
      if (p1 !== p2) {
        setSecretInlineStatus("PINs do not match. Enter the same PIN twice.", "err");
        window.LuminaToast?.("PINs do not match. Enter the same PIN twice.");
        return;
      }
      if (!email || !email.includes("@")) {
        setSecretInlineStatus("Please enter your recovery email and tap Send Code.", "err");
        window.LuminaToast?.("Please enter your recovery email first.");
        return;
      }

      const saveBtn = document.getElementById("secret-save-pin-btn");
      if (saveBtn) { saveBtn.disabled = true; saveBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...'; }
      try {
        if (!setupEmailVerified || verifiedRecoveryEmail !== email) {
          if (code.length === 6) {
            setSecretInlineStatus("Verifying code & saving PIN...", "info");
            await verifySecretCodeNow(email, code);
          } else {
            setSecretInlineStatus("Tap Send Code and enter the 6-digit code from your email first.", "err");
            window.LuminaToast?.("Please verify your recovery email first.");
            return;
          }
        }
        const pinHash = await sha256Hex(`wavely_secret_v56:${p1}`);
        const vaultObj = {
          pinHash,
          recoveryEmail: verifiedRecoveryEmail,
          recoveryEmailVerified: true,
          hideMenuOption: window.WavelyIsStealthMenuHidden(),
          updatedAt: Date.now(),
        };
        writeLocalVault(vaultObj);
        const uid = window.LuminaFirebase?.profile?.uid;
        if (uid && window.LuminaFirebase?.db) {
          await window.LuminaFirebase.db.ref(`users/${uid}/secretVault`).set(vaultObj).catch(() => {});
        }
        // Wipe all fields immediately so zero trace remains!
        wipeSecretSetupInputs();
        document.getElementById("wavely-secret-setup-modal")?.classList.add("hidden");

        const pendingRid = window._wavelyPendingSecretRoomId;
        window._wavelyPendingSecretRoomId = null;
        if (pendingRid && typeof window.WavelyHideRoomWithAnimation === "function") {
          window.WavelyHideRoomWithAnimation(pendingRid);
        } else {
          window.LuminaToast?.("Secret PIN saved! Type your PIN in Saved Messages anytime.");
        }
      } catch (err) {
        const msg = err?.message || "Could not save Secret PIN. Please try again.";
        setSecretInlineStatus(msg, "err");
        window.LuminaToast?.(msg);
      } finally {
        if (saveBtn) { saveBtn.disabled = false; saveBtn.innerHTML = '<i class="fa-solid fa-lock"></i> Save Secret PIN'; }
      }
    });

    // Recovery Flow: Send Recovery Code
    document.getElementById("secret-rec-send-btn")?.addEventListener("click", async () => {
      const email = String(document.getElementById("secret-rec-email-input")?.value || "").trim().toLowerCase();
      const v = await syncVaultFromFirebase();
      if (!v || !v.recoveryEmail) {
        window.LuminaToast?.("No Secret Chats recovery email is registered yet.");
        return;
      }
      if (email !== String(v.recoveryEmail).trim().toLowerCase()) {
        window.LuminaToast?.("This email does not match your registered recovery email.");
        return;
      }
      const btn = document.getElementById("secret-rec-send-btn");
      if (btn) { btn.disabled = true; btn.textContent = "Sending..."; }
      try {
        const resp = await fetch(`${getApiBase()}/api/auth/send-otp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            name: window.LuminaFirebase?.profile?.name || "Wavely User",
            purpose: "secret_recovery",
            uid: window.LuminaFirebase?.profile?.uid || "",
          }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.detail || "Could not send recovery code");
        document.getElementById("secret-rec-code-wrap")?.classList.remove("hidden");
        window.LuminaToast?.("Recovery code sent to your email!");
      } catch (err) {
        window.LuminaToast?.(err?.message || "Failed to send recovery code.");
      } finally {
        if (btn) { btn.disabled = false; btn.textContent = "Send Code"; }
      }
    });

    // Recovery Flow: Verify Code
    document.getElementById("secret-rec-verify-btn")?.addEventListener("click", async () => {
      const email = String(document.getElementById("secret-rec-email-input")?.value || "").trim().toLowerCase();
      const code = String(document.getElementById("secret-rec-code-input")?.value || "").trim();
      if (!code || code.length < 6) {
        window.LuminaToast?.("Enter the 6-digit recovery code.");
        return;
      }
      try {
        const resp = await fetch(`${getApiBase()}/api/auth/verify-otp`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, code, uid: window.LuminaFirebase?.profile?.uid || "" }),
        });
        const data = await resp.json().catch(() => ({}));
        if (!resp.ok) throw new Error(data.detail || "Invalid code");
        recCodeVerified = true;
        recEmailConfirmed = email;
        document.getElementById("secret-rec-code-wrap")?.classList.add("hidden");
        document.getElementById("secret-rec-newpin-wrap")?.classList.remove("hidden");
        window.LuminaToast?.("Verified! Enter your new Secret PIN below.");
      } catch (err) {
        window.LuminaToast?.(err?.message || "Invalid or expired code.");
      }
    });

    // Recovery Flow: Replace PIN
    document.getElementById("secret-rec-save-btn")?.addEventListener("click", async () => {
      if (!recCodeVerified) return;
      const p1 = String(document.getElementById("secret-rec-newpin-1")?.value || "").trim();
      const p2 = String(document.getElementById("secret-rec-newpin-2")?.value || "").trim();
      if (!/^\d{4,7}$/.test(p1)) {
        window.LuminaToast?.("New PIN must be 4 to 7 digits.");
        return;
      }
      if (p1 !== p2) {
        window.LuminaToast?.("PINs do not match.");
        return;
      }
      const pinHash = await sha256Hex(`wavely_secret_v56:${p1}`);
      const vaultObj = {
        pinHash,
        recoveryEmail: recEmailConfirmed,
        recoveryEmailVerified: true,
        hideMenuOption: window.WavelyIsStealthMenuHidden(),
        updatedAt: Date.now(),
      };
      writeLocalVault(vaultObj);
      const uid = window.LuminaFirebase?.profile?.uid;
      if (uid && window.LuminaFirebase?.db) {
        await window.LuminaFirebase.db.ref(`users/${uid}/secretVault`).set(vaultObj).catch(() => {});
      }
      recCodeVerified = false;
      document.getElementById("secret-rec-newpin-wrap")?.classList.add("hidden");
      document.getElementById("wavely-secret-setup-modal")?.classList.add("hidden");
      window.LuminaToast?.("Your Secret Chats PIN has been replaced!");
    });

    // Reliably sync vault from Firebase as soon as auth uid is ready
    let _vaultSyncTries = 0;
    const _vaultSyncTimer = setInterval(() => {
      _vaultSyncTries++;
      if (window.LuminaFirebase?.profile?.uid && window.LuminaFirebase?.db) {
        clearInterval(_vaultSyncTimer);
        syncVaultFromFirebase().catch(() => {});
      } else if (_vaultSyncTries >= 25) {
        clearInterval(_vaultSyncTimer);
      }
    }, 1000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initV56Controls);
  } else {
    initV56Controls();
  }
})();
