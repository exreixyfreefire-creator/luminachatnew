/* ==========================================================================
   NEXT-LEVEL CHAT ENGINE UPGRADES (js/chat-nextlevel.js)
   Implements:
   1. Telegram-style Media Picker + Quality Selector (360p, 480p, 720p, Original)
   2. 1 GB Video limit (Trim prompt) + Unlimited GB Documents
   3. In-chat Telegram circular SVG upload progress ring + live MB + cancel
   4. Exact Last Seen formatting ("last seen at 10.13 AM")
   5. Animated Connecting... / Updating... / Chats / Status header
   6. 5-line auto-expanding Liquid Glass composer
   7. Per-chat & Chat-list Wallpapers + Opacity sliders
   8. Saved Messages (Self-chat)
   9. Privacy-first contacts (username search + clickable blue phone numbers in chat)
   10. Rich Contact Profile Modal (Media / Voices / Links / Groups / Starred)
   11. Starred Messages + Up to 10 Pinned Messages (24h/3d/7d/30d/Forever + Remove Oldest)
   12. Granular Privacy & Security (Everyone / My Contacts / Never Share With) + WhatsApp-style Blocking
   13. Multi-select Delete (dimmed trash icon if Delete for Everyone includes other's message)
   14. Unread Chats count badge (not message count) + Instant Double-Tick (✓✓) delivery
   15. Admin-only @all mention in Groups/Channels
   ========================================================================== */
(() => {
  const MAX_VIDEO_BYTES = 1024 * 1024 * 1024; // 1 GB strict video limit
  const $ = (id) => document.getElementById(id);

  let selectedMediaQuality = "original";
  let pendingMediaTarget = "chat"; // "chat" | "status" | "dp" | "cover" | "wallpaper" | "list-wallpaper"
  let pendingMediaFiles = [];
  let activeUploadXhrs = {};

  // Multi-select delete state
  let multiSelectMode = null; // null | "everyone" | "me"
  let selectedMsgIds = new Set();
  let selectedMsgMeta = {}; // msgId -> { senderId }

  // Pin state
  let pendingPinMsg = null;

  // Connection & sync dot animation
  let syncState = navigator.onLine ? "updating" : "connecting"; // "connecting" | "updating" | "ready"
  let dotCount = 1;

  function getDb() { return window.LuminaFirebase?.db || null; }
  function getMyUid() { return window.LuminaFirebase?.auth?.currentUser?.uid || window.LuminaFirebase?.getProfile?.()?.uid || ""; }
  function getMyProfile() { return window.LuminaFirebase?.profile || window.LuminaFirebase?.getProfile?.() || {}; }
  function getBackendBase() {
    return (window.LuminaApp?.getIntegrations?.()?.backendUrl || "https://luminachatnew.onrender.com").replace(/\/+$/, "");
  }

  // ---- 1. EXACT LAST SEEN FORMATTER ("last seen at 10.13 AM") ----
  function formatExactLastSeen(ts) {
    if (!ts) return "last seen recently";
    const d = new Date(Number(ts));
    if (isNaN(d.getTime())) return "last seen recently";
    let h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, "0");
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12;
    if (h === 0) h = 12;
    const timePart = `${h}.${m} ${ampm}`;
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const isYest = d.toDateString() === yest.toDateString();
    if (isToday) return `last seen at ${timePart}`;
    if (isYest) return `last seen yesterday at ${timePart}`;
    const mon = d.toLocaleString("en-US", { month: "short" });
    return `last seen ${mon} ${d.getDate()} at ${timePart}`;
  }
  window.LuminaFormatExactLastSeen = formatExactLastSeen;

  // ---- 2. ANIMATED CONNECTION / SYNC HEADER ----
  function getCurrentHeaderTitle() {
    return "Wavely";
  }

  function renderSyncHeader() {
    const titleEl = $("nl-top-sync-title");
    const spinEl = $("nl-top-sync-spinner");
    const statusHeaderEl = $("wa-updates-title");
    const dots = ".".repeat(dotCount);

    let text = "Wavely";
    let spinning = false;
    if (syncState === "connecting" || !navigator.onLine) {
      text = `Connecting To Wavely${dots}`;
      spinning = true;
    } else if (syncState === "updating") {
      text = `Connecting To Wavely${dots}`;
      spinning = true;
    }

    if (titleEl) titleEl.textContent = text;
    if (spinEl) spinEl.classList.toggle("hidden", !spinning);
    if (statusHeaderEl && document.getElementById("view-status")?.classList.contains("active")) {
      statusHeaderEl.textContent = syncState === "ready" ? "Status" : text;
    }
  }

  function initSyncMonitor() {
    setInterval(() => {
      if (syncState !== "ready") {
        dotCount = (dotCount % 3) + 1;
        renderSyncHeader();
      }
    }, 480);

    window.addEventListener("offline", () => {
      syncState = "connecting";
      renderSyncHeader();
    });
    window.addEventListener("online", () => {
      syncState = "updating";
      renderSyncHeader();
      setTimeout(() => { syncState = "ready"; renderSyncHeader(); }, 1400);
    });

    window.LuminaFirebase?.onReady?.(() => {
      const db = getDb();
      if (!db) {
        syncState = "ready";
        renderSyncHeader();
        return;
      }
      db.ref(".info/connected").on("value", (snap) => {
        if (snap.val() === true) {
          syncState = "updating";
          renderSyncHeader();
          setTimeout(() => { syncState = "ready"; renderSyncHeader(); }, 1200);
        } else {
          syncState = "connecting";
          renderSyncHeader();
        }
      });
    });
  }

  // ---- 3. 5-LINE AUTO-GROWING LIQUID GLASS COMPOSER ----
  function initComposerEnhancements() {
    const input = $("chat-message-input");
    const sendBtn = $("chat-send-btn");
    if (!input) return;
    const syncStateUI = () => {
      input.style.height = "auto";
      const nextH = Math.min(112, Math.max(24, input.scrollHeight)); // max ~5 lines, then scroll
      input.style.height = `${nextH}px`;
      const isEmpty = !input.value.trim();
      if (sendBtn) sendBtn.classList.toggle("is-empty-glass", isEmpty);
    };
    input.addEventListener("input", syncStateUI);
    syncStateUI();
  }

  // ---- 4. TELEGRAM-STYLE MEDIA PICKER & QUALITY SELECTOR ----
  function openTelegramMediaPicker(target = "chat") {
    pendingMediaTarget = target;
    $("nl-media-picker-sheet")?.classList.remove("hidden");
  }
  window.LuminaOpenMediaPicker = openTelegramMediaPicker;

  function formatMB(bytes) {
    const mb = bytes / (1024 * 1024);
    if (mb < 1) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${mb.toFixed(1)} MB`;
  }

  function showQualityModalForFiles(files) {
    if (!files || !files.length) return;
    pendingMediaFiles = Array.from(files);
    const first = pendingMediaFiles[0];
    const isVideo = first.type.startsWith("video/");
    const isImage = first.type.startsWith("image/");

    // Enforce 1 GB Video limit
    if (isVideo && first.size > MAX_VIDEO_BYTES) {
      window.LuminaToast?.("Video exceeds 1 GB limit! Please trim the video to send.");
      // Trigger existing video trim modal if available, otherwise alert cleanly
      const trimModal = $("media-caption-modal");
      if (trimModal) trimModal.classList.remove("hidden");
      return;
    }

    // Documents have UNLIMITED GB — upload directly without video/image quality compression
    if (!isVideo && !isImage && pendingMediaTarget === "chat") {
      uploadAndSendWithProgressRing(first, "original", "");
      return;
    }

    // For DP / Cover / Wallpaper -> route directly to cropper or wallpaper apply
    if (pendingMediaTarget === "dp" || pendingMediaTarget === "cover") {
      const targetInput = pendingMediaTarget === "dp" ? $("settings-dp-file") : $("settings-cover-file");
      if (targetInput) {
        const dt = new DataTransfer();
        dt.items.add(first);
        targetInput.files = dt.files;
        targetInput.dispatchEvent(new Event("change", { bubbles: true }));
      }
      return;
    }
    if (pendingMediaTarget === "wallpaper" || pendingMediaTarget === "list-wallpaper") {
      const reader = new FileReader();
      reader.onload = () => {
        if (pendingMediaTarget === "list-wallpaper") {
          setChatListWallpaper(reader.result);
        } else {
          const roomId = window.LuminaChat?.getActiveRoomId?.() || "global";
          setChatWallpaper(roomId, reader.result);
        }
      };
      reader.readAsDataURL(first);
      return;
    }

    // Show Quality Selector Modal (360p, 480p, 720p, Original) for Chat & Status photos/videos
    const modal = $("nl-quality-modal");
    const previewWrap = $("nl-quality-preview");
    const metaEl = $("nl-quality-meta");
    if (!modal || !previewWrap) return;

    const objUrl = URL.createObjectURL(first);
    previewWrap.innerHTML = isVideo
      ? `<video src="${objUrl}" controls muted playsinline style="width:100%;max-height:240px;border-radius:14px;background:#000;"></video>`
      : `<img src="${objUrl}" style="width:100%;max-height:240px;object-fit:contain;border-radius:14px;background:#000;" />`;
    if (metaEl) metaEl.textContent = `${first.name} • ${formatMB(first.size)}`;
    selectedMediaQuality = "original";
    document.querySelectorAll(".nl-quality-pill").forEach((p) => {
      p.classList.toggle("active", p.dataset.quality === "original");
    });
    modal.classList.remove("hidden");
  }

  // ---- 5. IN-CHAT TELEGRAM CIRCULAR SVG PROGRESS RING + LIVE MB UPLOAD ----
  async function compressImageClientSide(file, quality) {
    if (quality === "original" || !file.type.startsWith("image/")) return file;
    const maxDim = quality === "360p" ? 480 : quality === "480p" ? 640 : 1280;
    const jpegQ = quality === "360p" ? 0.65 : quality === "480p" ? 0.75 : 0.86;
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        let { width, height } = img;
        if (Math.max(width, height) > maxDim) {
          const ratio = maxDim / Math.max(width, height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        canvas.getContext("2d").drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          resolve(blob ? new File([blob], file.name.replace(/\.[^.]+$/, ".webp"), { type: "image/webp" }) : file);
        }, "image/webp", jpegQ);
      };
      img.onerror = () => resolve(file);
      img.src = url;
    });
  }

  async function uploadAndSendWithProgressRing(rawFile, quality, caption) {
    const file = await compressImageClientSide(rawFile, quality);
    const listEl = $("chat-messages-list");
    const uploadId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    const previewUrl = (isImage || isVideo) ? URL.createObjectURL(file) : "";
    const circumference = 2 * Math.PI * 22;

    // Insert optimistic Telegram-style progress bubble right into the chat!
    let tempRow = null;
    if (listEl) {
      tempRow = document.createElement("div");
      tempRow.className = "msg-row mine";
      tempRow.id = `nl-up-row-${uploadId}`;
      tempRow.innerHTML = `
        <div class="msg-bubble mine" style="padding:5px;">
          <div class="nl-upload-bubble-wrap">
            ${isVideo ? `<video src="${previewUrl}" muted playsinline></video>` : isImage ? `<img src="${previewUrl}" />` : `<div style="padding:28px 18px;color:#e2e8f0;font-weight:600;"><i class="fa-solid fa-file"></i> ${file.name}</div>`}
            <div class="nl-upload-mb-pill" id="nl-up-mb-${uploadId}">0.0 MB / ${formatMB(file.size)}</div>
            <button type="button" class="nl-upload-ring-btn" id="nl-up-cancel-${uploadId}" title="Cancel upload">
              <svg class="nl-upload-ring-svg" viewBox="0 0 54 54">
                <circle class="track" cx="27" cy="27" r="22"></circle>
                <circle class="prog" id="nl-up-arc-${uploadId}" cx="27" cy="27" r="22" stroke-dasharray="${circumference}" stroke-dashoffset="${circumference}"></circle>
              </svg>
              <i class="fa-solid fa-xmark" style="position:relative;z-index:2;font-size:1.1rem;"></i>
            </button>
          </div>
          ${caption ? `<div style="padding:6px 8px 2px;font-size:0.88rem;">${caption}</div>` : ""}
        </div>`;
      listEl.appendChild(tempRow);
      const scroller = $("chat-messages-scroll");
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("folder", "chat_media");
    formData.append("mode", isVideo ? "video_quality" : "raw");
    formData.append("quality", quality || "original");

    const xhr = new XMLHttpRequest();
    activeUploadXhrs[uploadId] = xhr;

    $(`nl-up-cancel-${uploadId}`)?.addEventListener("click", () => {
      xhr.abort();
      tempRow?.remove();
      delete activeUploadXhrs[uploadId];
      window.LuminaToast?.("Upload cancelled.");
    });

    xhr.upload.onprogress = (ev) => {
      if (!ev.lengthComputable) return;
      const pct = Math.min(1, ev.loaded / ev.total);
      const mbEl = $(`nl-up-mb-${uploadId}`);
      const arcEl = $(`nl-up-arc-${uploadId}`);
      if (mbEl) mbEl.textContent = `${formatMB(ev.loaded)} / ${formatMB(ev.total)}`;
      if (arcEl) arcEl.style.strokeDashoffset = String(circumference * (1 - pct));
    };

    xhr.onload = async () => {
      window.LuminaChat?.broadcastChatActivity?.(null);
      delete activeUploadXhrs[uploadId];
      tempRow?.remove();
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const data = JSON.parse(xhr.responseText);
          const db = getDb();
          const roomId = window.LuminaChat?.getActiveRoomId?.();
          const me = getMyProfile();
          if (db && roomId && data.url) {
            const msgPayload = {
              senderId: getMyUid(),
              senderName: me.name || "User",
              senderDp: me.dp || "",
              text: caption || "",
              attachmentUrl: data.url,
              attachmentName: data.name || file.name,
              attachmentType: isVideo ? (file.type || "video/mp4") : isImage ? (file.type || "image/webp") : (file.type || "application/octet-stream"),
              quality,
              ts: firebase.database.ServerValue.TIMESTAMP,
            };
            await db.ref(`messages/${roomId}`).push(msgPayload);
          }
        } catch (e) {
          window.LuminaToast?.("Upload completed, failed to save message.");
        }
      } else {
        window.LuminaToast?.(`Upload failed (${xhr.status})`);
      }
    };
    xhr.onerror = () => {
      window.LuminaChat?.broadcastChatActivity?.(null);
      delete activeUploadXhrs[uploadId];
      tempRow?.remove();
      window.LuminaToast?.("Network error while uploading media.");
    };

    window.LuminaChat?.broadcastChatActivity?.(isVideo ? "sending a video..." : isImage ? "sending a photo..." : "sending a file...");
    xhr.open("POST", `${getBackendBase()}/api/v1/upload/media`, true);
    xhr.send(formData);
  }

  // ---- 6. PER-CHAT & CHAT-LIST WALLPAPERS + OPACITY ----
  function getWpStore() {
    try { return JSON.parse(localStorage.getItem("nl_wallpapers_v2") || "{}"); } catch { return {}; }
  }
  function saveWpStore(obj) {
    try { localStorage.setItem("nl_wallpapers_v2", JSON.stringify(obj)); } catch {}
  }

  function applyWallpaperToPane(paneEl, bgUrl, opacityVal) {
    if (!paneEl) return;
    let layer = paneEl.querySelector(":scope > .nl-wallpaper-bg");
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "nl-wallpaper-bg";
      paneEl.prepend(layer);
    }
    layer.style.backgroundImage = bgUrl ? `url("${bgUrl}")` : "none";
    layer.style.opacity = String(opacityVal ?? 0.35);
  }

  function setChatWallpaper(roomId, dataUrl, opacity) {
    const store = getWpStore();
    const cur = store[roomId] || { url: "", opacity: 0.35 };
    store[roomId] = {
      url: dataUrl !== undefined ? dataUrl : cur.url,
      opacity: opacity !== undefined ? opacity : cur.opacity,
    };
    saveWpStore(store);
    applyWallpaperToPane($("chat-room-pane"), store[roomId].url, store[roomId].opacity);
  }

  function setChatListWallpaper(dataUrl, opacity) {
    const store = getWpStore();
    const cur = store.__chat_list__ || { url: "", opacity: 0.3 };
    store.__chat_list__ = {
      url: dataUrl !== undefined ? dataUrl : cur.url,
      opacity: opacity !== undefined ? opacity : cur.opacity,
    };
    saveWpStore(store);
    applyWallpaperToPane($("chat-sidebar"), store.__chat_list__.url, store.__chat_list__.opacity);
  }

  // ---- 7. SAVED MESSAGES (SELF-CHAT) ----
  async function openSavedMessages() {
    const db = getDb();
    const uid = getMyUid();
    const me = getMyProfile();
    if (!db || !uid) return;
    const roomId = `self_${uid}`;
    await db.ref(`rooms/${roomId}`).update({
      id: roomId,
      name: "Saved Messages",
      type: "self",
      dp: me.dp || "./assets/wavely-logo.png",
      members: { [uid]: true },
      updatedAt: Date.now(),
    });
    window.LuminaApp?.switchView?.("messages");
    window.LuminaChat?.openRoom?.(roomId);
  }
  window.LuminaOpenSavedMessages = openSavedMessages;

  // ---- 8. CLICKABLE BLUE PHONE NUMBERS -> PROFILE LOOKUP ----
  function linkifyPhoneNumbersInNode(root) {
    if (!root) return;
    const phoneRe = /(\+?94[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{4}|\b07\d[\s-]?\d{3}[\s-]?\d{4}\b)/g;
    root.querySelectorAll(".msg-text, .bubble-text").forEach((el) => {
      if (el.dataset.nlPhoneLinked) return;
      el.dataset.nlPhoneLinked = "1";
      // Highlight @all mentions cleanly too
      let html = el.innerHTML;
      html = html.replace(/@all\b/gi, '<span class="nl-mention-all">@all</span>');
      html = html.replace(phoneRe, (match) => {
        const clean = match.replace(/[^\d+]/g, "");
        return `<a href="javascript:void(0)" class="nl-phone-link" data-nl-phone="${clean}">${match}</a>`;
      });
      el.innerHTML = html;
    });
  }

  async function lookupAndOpenProfileByPhone(rawPhone) {
    const db = getDb();
    if (!db) return;
    const digits = rawPhone.replace(/\D/g, "").slice(-9);
    window.LuminaToast?.(`Searching user ${rawPhone}...`);
    const snap = await db.ref("users").once("value");
    const users = snap.val() || {};
    const hit = Object.entries(users).find(([, u]) => {
      const p = String(u?.phone || "").replace(/\D/g, "").slice(-9);
      return p && p === digits;
    });
    if (!hit) {
      window.LuminaToast?.("No registered user found with this phone number.");
      return;
    }
    const [uid, userObj] = hit;
    openRichContactProfile({ uid, ...userObj });
  }

  // ---- 9. RICH CONTACT PROFILE MODAL (Media / Voices / Links / Groups / Starred) ----
  async function openRichContactProfile(userObj, roomId = null) {
    const modal = $("nl-rich-profile-modal");
    if (!modal || !userObj) return;
    const db = getDb();
    const myUid = getMyUid();

    $("nl-rp-more-sheet")?.classList.add("hidden");

    let privacy = userObj.privacy || {};
    let isBlockedByTarget = false;
    if (db && userObj.uid && userObj.uid !== myUid) {
      try {
        const [uSnap, bSnap] = await Promise.all([
          db.ref(`users/${userObj.uid}`).once("value"),
          db.ref(`users/${userObj.uid}/blockedUsers/${myUid}`).once("value"),
        ]);
        if (uSnap.val()) userObj = { ...userObj, ...uSnap.val(), uid: userObj.uid };
        privacy = userObj.privacy || {};
        isBlockedByTarget = !!bSnap.val();
      } catch (_) {}
    }

    const canSee = (field) => {
      if (userObj.uid === myUid) return true;
      if (isBlockedByTarget) return false;
      if (typeof window.WavelyCanSeePrivacy === "function" && !window.WavelyCanSeePrivacy(userObj, field)) return false;
      const rule = privacy[field] || { scope: "everyone", neverShareWith: {} };
      if (rule.neverShareWith && rule.neverShareWith[myUid]) return false;
      return true;
    };

    const dispName = userObj.name || "Wavely User";
    const avatarSrc = canSee("profilePhoto")
      ? (window.WavelyAvatar ? window.WavelyAvatar(userObj.dp, dispName, userObj.uid) : (userObj.dp || "./assets/wavely-logo.png"))
      : (window.WavelyAvatar ? window.WavelyAvatar("", dispName, userObj.uid) : "./assets/wavely-logo.png");

    const coverEl = $("nl-rp-cover");
    const hasContactCover = !!(userObj.cover && String(userObj.cover).trim() && canSee("profilePhoto"));
    if (coverEl) {
      coverEl.src = hasContactCover ? userObj.cover : "";
      coverEl.classList.toggle("hidden", !hasContactCover);
      coverEl.onclick = () => { if (hasContactCover) window.LuminaLightbox?.open?.(userObj.cover); };
    }
    if ($("nl-rp-dp")) {
      $("nl-rp-dp").src = avatarSrc;
      $("nl-rp-dp").onclick = () => { if (canSee("profilePhoto") && userObj.dp) window.LuminaLightbox?.open?.(avatarSrc); };
    }
    if ($("nl-rp-name")) $("nl-rp-name").textContent = dispName;
    if ($("nl-rp-lastseen")) {
      if (canSee("lastSeen")) {
        const syncedPres = typeof window.WavelyFormatPresence === "function"
          ? window.WavelyFormatPresence(userObj.uid)
          : (userObj.online ? "Online" : formatExactLastSeen(userObj.lastSeen));
        $("nl-rp-lastseen").textContent = syncedPres === "Online" ? "online" : syncedPres;
      } else {
        $("nl-rp-lastseen").textContent = "";
      }
    }
    if ($("nl-rp-phone")) $("nl-rp-phone").textContent = userObj.hidePhone ? "Hidden" : (userObj.phone || "Not set");
    if ($("nl-rp-username")) $("nl-rp-username").textContent = userObj.username ? `@${userObj.username.replace(/^@/, "")}` : "Not set";
    const handleShareContact = () => {
      const uname = (userObj.username || "").replace(/^@+/, "").trim();
      const phone = (!userObj.hidePhone && userObj.phone) ? String(userObj.phone).replace(/[^0-9+]/g, "").trim() : "";
      const base = "https://exreixyfreefire-creator.github.io/luminachatnew/";
      const shortDisp = uname ? `wv.us/${uname}` : (phone ? `wv.me/${phone}` : "");
      const link = uname
        ? `${base}?wv=us/${encodeURIComponent(uname)}`
        : (phone ? `${base}?wv=me/${encodeURIComponent(phone)}` : base);
      const msg = shortDisp
        ? `Hey, "${dispName}" is on Wavely (${shortDisp})! Tap to chat: ${link}`
        : `Hey, "${dispName}" is on Wavely! Tap to chat: ${link}`;
      $("nl-rp-more-sheet")?.classList.add("hidden");
      window.WavelyShareText?.(dispName, msg, link);
    };
    if ($("nl-rp-share-btn")) $("nl-rp-share-btn").onclick = handleShareContact;
    if ($("nl-rp-share-tile-btn")) $("nl-rp-share-tile-btn").onclick = handleShareContact;

    if ($("nl-rp-bio")) {
      const cleanBio = (userObj.bio && !/A\/L/i.test(userObj.bio)) ? userObj.bio : "Hello, I'm feeling loved on Wavely.";
      $("nl-rp-bio").textContent = canSee("bio") ? cleanBio : "Hidden by privacy settings";
    }

    const targetRoomId = roomId || window.LuminaChat?.getActiveRoomId?.() || (myUid && userObj.uid ? (myUid === userObj.uid ? `dm_${myUid}_self` : ["dm", ...[myUid, userObj.uid].sort()].join("_")) : null);

    $("nl-rp-call-btn").onclick = () => { modal.classList.add("hidden"); window.LuminaCalls?.startCall(userObj, "voice"); };
    $("nl-rp-video-btn").onclick = () => { modal.classList.add("hidden"); window.LuminaCalls?.startCall(userObj, "video"); };
    $("nl-rp-mute-btn").onclick = () => {
      document.getElementById("chat-mute-btn")?.click();
      const lbl = $("nl-rp-mute-label");
      if (lbl) lbl.textContent = lbl.textContent === "mute" ? "unmute" : "mute";
    };
    $("nl-rp-search-btn").onclick = () => {
      modal.classList.add("hidden");
      const searchBtn = document.getElementById("chat-search-toggle-btn") || document.getElementById("chat-search-input");
      searchBtn?.click?.();
      searchBtn?.focus?.();
    };
    $("nl-rp-more-btn").onclick = () => $("nl-rp-more-sheet")?.classList.toggle("hidden");

    const editBtnEl = $("nl-rp-edit-contact-btn");
    if (editBtnEl) {
      const isMeProfile = userObj.uid === myUid;
      editBtnEl.classList.toggle("hidden", isMeProfile);
      const isAlreadySaved = !!window.LuminaChat?.isSavedContact?.(userObj.uid);
      editBtnEl.innerHTML = isAlreadySaved
        ? `<i class="fa-solid fa-pen"></i> Edit`
        : `<i class="fa-solid fa-user-plus"></i> Add`;
      editBtnEl.setAttribute("title", isAlreadySaved ? "Edit Contact" : "Add to Contacts");
      editBtnEl.onclick = () => window.LuminaChat?.openSaveContactModal?.(userObj);
    }
    const dmTileBtn = $("nl-rp-dm-tile-btn");
    if (dmTileBtn) {
      dmTileBtn.classList.toggle("hidden", userObj.uid === myUid);
      dmTileBtn.onclick = () => {
        modal.classList.add("hidden");
        window.LuminaChat?.sendDirectMessageToUser?.(userObj);
      };
    }
    if ($("nl-rp-send-msg-btn")) {
      $("nl-rp-send-msg-btn").onclick = () => { modal.classList.add("hidden"); window.LuminaChat?.sendDirectMessageToUser?.(userObj); };
    }
    if ($("nl-rp-wall-btn")) {
      $("nl-rp-wall-btn").onclick = () => { $("nl-rp-more-sheet")?.classList.add("hidden"); $("nl-wallpaper-modal")?.classList.remove("hidden"); };
    }
    if ($("nl-rp-clear-chat-btn")) {
      $("nl-rp-clear-chat-btn").onclick = () => {
        $("nl-rp-more-sheet")?.classList.add("hidden");
        document.getElementById("chat-clear-btn")?.click();
      };
    }
    if ($("nl-rp-block-btn")) {
      $("nl-rp-block-btn").onclick = () => toggleBlockUser(userObj, targetRoomId);
    }

    let msgs = [];
    if (db && targetRoomId) {
      try {
        const mSnap = await db.ref(`messages/${targetRoomId}`).limitToLast(300).once("value");
        msgs = Object.entries(mSnap.val() || {}).map(([id, m]) => ({ id, ...m })).reverse();
      } catch (_) {}
    }
    let starredMap = {};
    if (db && myUid && targetRoomId) {
      try {
        starredMap = (await db.ref(`users/${myUid}/starredMessages/${targetRoomId}`).once("value")).val() || {};
      } catch (_) {}
    }

    const isImg = (m) => {
      const t = String(m.attachmentType || "").toLowerCase();
      const n = String(m.attachmentName || m.attachmentUrl || "");
      return !!m.attachmentUrl && (t === "image" || t.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic|bmp)(\?|$)/i.test(n));
    };
    const isVid = (m) => {
      const t = String(m.attachmentType || "").toLowerCase();
      const n = String(m.attachmentName || m.attachmentUrl || "");
      return !!m.attachmentUrl && (t === "video" || t.startsWith("video/") || /\.(mp4|mov|webm|m4v|mkv)(\?|$)/i.test(n));
    };

    const renderTab = (tab) => {
      document.querySelectorAll(".tg-pill-tabs .nl-profile-tab").forEach((t) => t.classList.toggle("active", t.dataset.rptab === tab));
      const stage = $("nl-rp-tab-content");
      if (!stage) return;

      if (tab === "media") {
        const items = msgs.filter((m) => isImg(m) || isVid(m));
        if (!items.length) {
          stage.innerHTML = `<p class="muted" style="text-align:center;padding:34px 12px;font-size:0.86rem;">No shared media in this chat yet.</p>`;
          return;
        }
        stage.innerHTML = `<div class="tg-media-grid-3">${items.map((m, idx) => isVid(m)
          ? `<div class="tg-media-cell" data-tg-media-idx="${idx}"><video src="${m.attachmentUrl}#t=0.1" muted playsinline preload="metadata"></video><span class="tg-media-vid-badge"><i class="fa-solid fa-play"></i> Video</span></div>`
          : `<div class="tg-media-cell" data-tg-media-idx="${idx}"><img src="${m.attachmentUrl}" loading="lazy" alt="Media" /></div>`
        ).join("")}</div>`;
        stage.querySelectorAll("[data-tg-media-idx]").forEach((cell) => {
          cell.addEventListener("click", () => {
            const m = items[Number(cell.dataset.tgMediaIdx)];
            if (!m) return;
            window.LuminaLightbox?.open?.({
              items: [{ url: m.attachmentUrl, name: m.attachmentName || (isVid(m) ? "Wavely_Video.mp4" : "Wavely_Photo.jpg"), type: isVid(m) ? "video" : "image" }],
              index: 0,
              caption: m.text || "",
              msg: m
            });
          });
        });
      } else if (tab === "starred") {
        const items = Object.values(starredMap);
        stage.innerHTML = items.length
          ? items.map((s) => `
            <div class="wavely-pro-row" style="margin-bottom:8px;flex-direction:column;align-items:flex-start;gap:4px;">
              <div style="font-size:0.74rem;color:var(--accent);font-weight:700;"><i class="fa-solid fa-star" style="color:#fbbf24;"></i> ${(s.senderName || "Message").replace(/</g, "&lt;")}</div>
              <div style="font-size:0.88rem;color:#fff;word-break:break-word;">${(s.text || (s.attachmentUrl ? "Shared Media" : "Starred message")).replace(/</g, "&lt;")}</div>
            </div>`).join("")
          : `<p class="muted" style="text-align:center;padding:34px 12px;font-size:0.86rem;">No starred messages in this chat yet.</p>`;
      } else if (tab === "files") {
        const items = msgs.filter((m) => m.attachmentUrl && !isImg(m) && !isVid(m) && !m.audioUrl);
        stage.innerHTML = items.length
          ? items.map((m) => `
            <div class="wavely-pro-row" style="margin-bottom:8px;">
              <span style="display:flex;align-items:center;gap:10px;min-width:0;">
                <i class="fa-solid fa-file-lines" style="color:var(--accent);font-size:1.1rem;"></i>
                <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${(m.attachmentName || "Document").replace(/</g, "&lt;")}</span>
              </span>
              <button type="button" class="btn-glass sm" onclick="window.LuminaDirectSave?.('${m.attachmentUrl}','${(m.attachmentName || "Wavely_File").replace(/'/g, "")}','file')"><i class="fa-solid fa-download"></i></button>
            </div>`).join("")
          : `<p class="muted" style="text-align:center;padding:34px 12px;font-size:0.86rem;">No shared files in this chat yet.</p>`;
      } else if (tab === "voices") {
        const items = msgs.filter((m) => m.audioUrl || String(m.attachmentType || "").startsWith("audio/"));
        stage.innerHTML = items.length
          ? items.map((m) => `
            <div class="wavely-pro-row" style="margin-bottom:8px;flex-direction:column;align-items:stretch;gap:6px;">
              <div style="font-size:0.76rem;color:var(--accent);font-weight:600;">${(m.senderName || "Voice").replace(/</g, "&lt;")}</div>
              <audio controls src="${m.audioUrl || m.attachmentUrl}" style="width:100%;height:34px;"></audio>
            </div>`).join("")
          : `<p class="muted" style="text-align:center;padding:34px 12px;font-size:0.86rem;">No voice messages in this chat yet.</p>`;
      } else if (tab === "links") {
        const items = msgs.filter((m) => /(https?:\/\/[^\s]+|www\.[^\s]+)/i.test(m.text || ""));
        stage.innerHTML = items.length
          ? items.map((m) => {
              const match = (m.text || "").match(/(https?:\/\/[^\s]+|www\.[^\s]+)/i);
              const url = match ? (/^https?:\/\//i.test(match[0]) ? match[0] : "https://" + match[0]) : "#";
              return `<a class="wavely-pro-row" href="${url}" target="_blank" rel="noopener noreferrer" style="margin-bottom:8px;text-decoration:none;">
                <span style="display:flex;align-items:center;gap:10px;min-width:0;">
                  <i class="fa-solid fa-link" style="color:#38bdf8;"></i>
                  <span class="wavely-link" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${url}</span>
                </span>
              </a>`;
            }).join("")
          : `<p class="muted" style="text-align:center;padding:34px 12px;font-size:0.86rem;">No shared links in this chat yet.</p>`;
      }
    };

    document.querySelectorAll(".tg-pill-tabs .nl-profile-tab").forEach((t) => {
      t.onclick = () => renderTab(t.dataset.rptab);
    });
    renderTab("media");
    modal.classList.remove("hidden");
  }
  window.LuminaOpenRichProfile = openRichContactProfile;

  // ---- 10. WHATSAPP-STYLE BLOCKING & UNBLOCKING ----
  async function toggleBlockUser(targetUser, roomId) {
    const db = getDb();
    const myUid = getMyUid();
    if (!db || !myUid || !targetUser?.uid) return;
    const ref = db.ref(`users/${myUid}/blockedUsers/${targetUser.uid}`);
    const snap = await ref.once("value");
    const isBlocked = !!snap.val();
    const activeRoom = roomId || window.LuminaChat?.getActiveRoomId?.();

    if (isBlocked) {
      await ref.remove();
      window.LuminaToast?.(`${targetUser.name} unblocked.`);
      if (activeRoom) {
        insertSystemNoticePill(`${targetUser.name} Unblocked!`, false);
        await db.ref(`messages/${activeRoom}`).push({
          type: "system",
          systemOnlyFor: myUid,
          text: `${targetUser.name} Unblocked!`,
          ts: firebase.database.ServerValue.TIMESTAMP,
        });
      }
    } else {
      await ref.set({ uid: targetUser.uid, name: targetUser.name || "User", dp: targetUser.dp || "", ts: Date.now() });
      window.LuminaToast?.(`${targetUser.name} blocked.`);
      if (activeRoom) {
        insertSystemNoticePill(`${targetUser.name} blocked! Tap to Unblock`, true, () => toggleBlockUser(targetUser, activeRoom));
      }
    }
  }

  function insertSystemNoticePill(text, clickable = false, onClick = null) {
    const list = $("chat-messages-list");
    if (!list) return;
    const row = document.createElement("div");
    row.className = "nl-system-pill-row";
    row.innerHTML = `<span class="nl-system-pill ${clickable ? "clickable" : ""}">${text}</span>`;
    if (clickable && onClick) row.querySelector(".nl-system-pill").onclick = onClick;
    list.appendChild(row);
  }

  // ---- 11. STARRED MESSAGES & 10-PIN SYSTEM (5 DURATIONS + REMOVE OLDEST) ----
  async function toggleStarMessage(roomId, msgObj) {
    const db = getDb();
    const myUid = getMyUid();
    if (!db || !myUid || !roomId || !msgObj?.id) return;
    const ref = db.ref(`users/${myUid}/starredMessages/${roomId}/${msgObj.id}`);
    const snap = await ref.once("value");
    if (snap.val()) {
      await ref.remove();
      window.LuminaToast?.("Removed from Starred Messages");
    } else {
      await ref.set({
        id: msgObj.id,
        text: msgObj.text || msgObj.attachmentName || "Media",
        senderName: msgObj.senderName || "",
        ts: Date.now(),
      });
      window.LuminaToast?.("⭐ Saved to Starred Messages");
    }
  }

  function openPinDurationModal(roomId, msgObj) {
    pendingPinMsg = { roomId, msgObj };
    $("nl-pin-duration-modal")?.classList.remove("hidden");
  }

  async function commitPinWithDuration(hoursOrForever) {
    if (!pendingPinMsg) return;
    const { roomId, msgObj } = pendingPinMsg;
    const db = getDb();
    if (!db) return;

    $("nl-pin-duration-modal")?.classList.add("hidden");
    const pinsRef = db.ref(`rooms/${roomId}/pinnedMessages`);
    const snap = await pinsRef.once("value");
    const now = Date.now();
    const rawPins = snap.val() || {};
    // Prune expired pins first
    const activePins = [];
    for (const [k, v] of Object.entries(rawPins)) {
      if (v.expiresAt && v.expiresAt < now) {
        pinsRef.child(k).remove().catch(() => {});
      } else {
        activePins.push({ key: k, ...v });
      }
    }
    activePins.sort((a, b) => (a.pinnedAt || 0) - (b.pinnedAt || 0));

    const doPin = async (removeOldestKey = null) => {
      if (removeOldestKey) await pinsRef.child(removeOldestKey).remove();
      const expiresAt = hoursOrForever === "forever" ? null : now + Number(hoursOrForever) * 3600 * 1000;
      await pinsRef.child(msgObj.id).set({
        msgId: msgObj.id,
        text: (msgObj.text || msgObj.attachmentName || "Pinned message").slice(0, 140),
        pinnedAt: now,
        expiresAt,
      });
      window.LuminaToast?.("📌 Message pinned!");
      pendingPinMsg = null;
    };

    if (activePins.length >= 10) {
      // Show "Remove Oldest pinned message?" popup (Cancel / OK)
      const ov = $("nl-pin-overflow-modal");
      if (ov) {
        ov.classList.remove("hidden");
        $("nl-pin-overflow-ok").onclick = async () => {
          ov.classList.add("hidden");
          await doPin(activePins[0].key);
        };
        $("nl-pin-overflow-cancel").onclick = () => {
          ov.classList.add("hidden");
          pendingPinMsg = null;
        };
      }
    } else {
      await doPin(null);
    }
  }

  // ---- 12. MULTI-SELECT MESSAGE DELETION ----
  function enterMultiSelectDelete(mode, initialMsgId, initialSenderId) {
    multiSelectMode = mode; // "everyone" | "me"
    selectedMsgIds = new Set();
    selectedMsgMeta = {};
    if (initialMsgId) {
      selectedMsgIds.add(initialMsgId);
      selectedMsgMeta[initialMsgId] = { senderId: initialSenderId };
    }
    $("nl-multiselect-bar")?.classList.remove("hidden");
    document.querySelectorAll("#chat-messages-list .msg-row").forEach((row) => {
      row.classList.add("nl-selectable");
      const mid = row.dataset.msgId || row.id;
      if (mid && selectedMsgIds.has(mid)) row.classList.add("nl-selected");
    });
    updateMultiSelectHeaderState();
  }

  function exitMultiSelectDelete() {
    multiSelectMode = null;
    selectedMsgIds.clear();
    selectedMsgMeta = {};
    $("nl-multiselect-bar")?.classList.add("hidden");
    document.querySelectorAll("#chat-messages-list .msg-row").forEach((row) => {
      row.classList.remove("nl-selectable", "nl-selected");
    });
  }

  function updateMultiSelectHeaderState() {
    const countEl = $("nl-ms-count");
    const delBtn = $("nl-ms-delete-btn");
    if (countEl) countEl.textContent = `${selectedMsgIds.size} selected (${multiSelectMode === "everyone" ? "Everyone" : "Only Me"})`;

    const myUid = getMyUid();
    let hasOthersMsg = false;
    selectedMsgIds.forEach((id) => {
      const sender = selectedMsgMeta[id]?.senderId;
      if (sender && sender !== myUid) hasOthersMsg = true;
    });

    // If Delete for Everyone includes another person's message -> dim & disable trash button!
    const cannotDelete = selectedMsgIds.size === 0 || (multiSelectMode === "everyone" && hasOthersMsg);
    if (delBtn) {
      delBtn.disabled = cannotDelete;
      delBtn.classList.toggle("disabled", cannotDelete);
      delBtn.title = (multiSelectMode === "everyone" && hasOthersMsg)
        ? "Cannot delete other users' messages for everyone"
        : "Delete selected messages";
    }
  }

  async function executeMultiSelectDelete() {
    const db = getDb();
    const myUid = getMyUid();
    const roomId = window.LuminaChat?.getActiveRoomId?.();
    if (!db || !roomId || !selectedMsgIds.size) return;

    for (const mid of selectedMsgIds) {
      if (multiSelectMode === "everyone") {
        await db.ref(`messages/${roomId}/${mid}`).remove().catch(() => {});
      } else {
        await db.ref(`messages/${roomId}/${mid}/deletedFor/${myUid}`).set(true).catch(() => {});
      }
    }
    window.LuminaToast?.(`Deleted ${selectedMsgIds.size} message(s).`);
    exitMultiSelectDelete();
  }

  // ---- 13. INSTANT DOUBLE-TICK DELIVERY (✓✓) & UNREAD CHATS COUNT ----
  function initInstantDeliveryAndUnreadChats(uid) {
    const db = getDb();
    if (!db || !uid) return;

    // Watch all rooms user is in -> immediately ack delivery (✓✓) whenever online!
    db.ref("rooms").on("value", (snap) => {
      const rooms = snap.val() || {};
      let unreadChatsCount = 0;

      Object.entries(rooms).forEach(([rid, r]) => {
        if (!r?.members?.[uid]) return;
        const lastRead = Number(r.lastRead?.[uid] || 0);
        const lastMsgTs = Number(r.lastMessageTs || 0);
        if (lastMsgTs > lastRead && r.lastSenderId && r.lastSenderId !== uid) {
          unreadChatsCount += 1;
        }
        // Instant double-tick delivery ack on latest message if not blocked
        if (r.lastMessageId && r.lastSenderId && r.lastSenderId !== uid) {
          db.ref(`users/${uid}/blockedUsers/${r.lastSenderId}`).once("value").then((bSnap) => {
            if (!bSnap.val()) {
              db.ref(`messages/${rid}/${r.lastMessageId}/deliveredBy/${uid}`).set(
                firebase.database.ServerValue.TIMESTAMP
              ).catch(() => {});
            }
          });
        }
      });

      // Update BOTH bottom-nav Chats badge AND Back-button external badge with UNREAD CHATS COUNT (not message count!)
      const navBadge = $("nav-unread-badge");
      const backBadge = $("chat-back-unread-chats");
      [navBadge, backBadge].forEach((b) => {
        if (!b) return;
        b.textContent = String(unreadChatsCount);
        b.classList.toggle("hidden", unreadChatsCount <= 0);
      });
    });
  }

  // ---- 14. PRIVACY & SECURITY SETTINGS MODAL ----
  async function openPrivacySettingsModal() {
    const modal = $("nl-privacy-modal");
    if (!modal) return;
    const db = getDb();
    const myUid = getMyUid();
    if (db && myUid) {
      const snap = await db.ref(`users/${myUid}`).once("value");
      const u = snap.val() || {};
      const p = u.privacy || {};
      ["lastSeen", "profilePhoto", "coverPhoto", "bio"].forEach((field) => {
        const sel = $(`nl-priv-${field}`);
        if (sel) sel.value = p[field]?.scope || "everyone";
      });
      const udSel = $("nl-priv-usernameDiscoverability");
      if (udSel) {
        const udVal = (u.usernameDiscoverability === "nobody" || p.usernameDiscoverability === "nobody") ? "nobody" : "everyone";
        udSel.value = udVal;
      }
      const blockedListEl = $("nl-blocked-users-list");
      const blocked = u.blockedUsers || {};
      if (blockedListEl) {
        const entries = Object.values(blocked);
        blockedListEl.innerHTML = entries.length
          ? entries.map((b) => `<div class="tg-settings-item" style="padding:9px 4px;">
              <img src="${b.dp || "./assets/wavely-logo.png"}" style="width:32px;height:32px;border-radius:50%;object-fit:cover;" />
              <span style="flex:1;">${b.name || b.uid}</span>
              <button class="btn-glass sm" onclick="window.LuminaNextLevel.unblockFromList('${b.uid}','${String(b.name || "").replace(/'/g, "")}')">Unblock</button>
            </div>`).join("")
          : `<p class="muted" style="font-size:0.8rem;">No blocked users.</p>`;
      }
    }
    modal.classList.remove("hidden");
  }

  async function savePrivacySettings() {
    const db = getDb();
    const myUid = getMyUid();
    if (!db || !myUid) return;
    const updates = {};
    ["lastSeen", "profilePhoto", "coverPhoto", "bio"].forEach((field) => {
      const scope = $(`nl-priv-${field}`)?.value || "everyone";
      const neverInput = ($(`nl-priv-never-${field}`)?.value || "").trim();
      const neverMap = {};
      neverInput.split(",").map((s) => s.trim()).filter(Boolean).forEach((id) => { neverMap[id] = true; });
      updates[`privacy/${field}`] = { scope, neverShareWith: neverMap };
    });
    const udVal = $("nl-priv-usernameDiscoverability")?.value === "nobody" ? "nobody" : "everyone";
    updates.usernameDiscoverability = udVal;
    updates["privacy/usernameDiscoverability"] = udVal;
    await db.ref(`users/${myUid}`).update(updates);
    if (window.LuminaFirebase?.profile) {
      window.LuminaFirebase.profile.usernameDiscoverability = udVal;
      window.LuminaFirebase.setProfile(window.LuminaFirebase.profile);
    }
    if ($("privacy-username-discover")) $("privacy-username-discover").value = udVal;
    if ($("settings-username-discover")) $("settings-username-discover").value = udVal;
    window.LuminaToast?.("Privacy & Security settings saved!");
    $("nl-privacy-modal")?.classList.add("hidden");
  }

  // ---- WIRE ALL EVENTS ----
  function bindAll() {
    initSyncMonitor();
    initComposerEnhancements();

    // Restore chat-list wallpaper on boot
    const wpStore = getWpStore();
    if (wpStore.__chat_list__?.url) {
      applyWallpaperToPane($("chat-sidebar"), wpStore.__chat_list__.url, wpStore.__chat_list__.opacity);
    }

    // Intercept Chat Attach button to open Telegram-style Media Picker
    $("chat-attach-btn")?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      openTelegramMediaPicker("chat");
    }, true);

    // Telegram Media Picker Sheet buttons
    $("nl-pick-gallery-btn")?.addEventListener("click", () => {
      $("nl-media-picker-sheet")?.classList.add("hidden");
      const inp = $("nl-hidden-gallery-input");
      if (inp) { inp.value = ""; inp.click(); }
    });
    $("nl-pick-camera-btn")?.addEventListener("click", () => {
      $("nl-media-picker-sheet")?.classList.add("hidden");
      const inp = $("nl-hidden-camera-input");
      if (inp) { inp.value = ""; inp.click(); }
    });
    $("nl-pick-files-btn")?.addEventListener("click", () => {
      $("nl-media-picker-sheet")?.classList.add("hidden");
      const inp = $("nl-hidden-files-input");
      if (inp) { inp.value = ""; inp.click(); }
    });
    $("nl-close-media-sheet")?.addEventListener("click", () => $("nl-media-picker-sheet")?.classList.add("hidden"));

    ["nl-hidden-gallery-input", "nl-hidden-camera-input", "nl-hidden-files-input"].forEach((id) => {
      $(id)?.addEventListener("change", (e) => {
        if (e.target.files?.length) showQualityModalForFiles(e.target.files);
      });
    });

    // Quality Selector Modal buttons
    document.querySelectorAll(".nl-quality-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        selectedMediaQuality = pill.dataset.quality;
        document.querySelectorAll(".nl-quality-pill").forEach((p) => p.classList.toggle("active", p === pill));
      });
    });
    $("nl-quality-cancel")?.addEventListener("click", () => {
      $("nl-quality-modal")?.classList.add("hidden");
      pendingMediaFiles = [];
    });
    $("nl-quality-send")?.addEventListener("click", () => {
      const cap = ($("nl-quality-caption")?.value || "").trim();
      $("nl-quality-modal")?.classList.add("hidden");
      if ($("nl-quality-caption")) $("nl-quality-caption").value = "";
      pendingMediaFiles.forEach((f) => uploadAndSendWithProgressRing(f, selectedMediaQuality, cap));
      pendingMediaFiles = [];
    });

    // Chat Wallpaper + Opacity Modal
    $("chat-wallpaper-btn")?.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      $("nl-wallpaper-modal")?.classList.remove("hidden");
    }, true);
    $("close-nl-wallpaper-modal")?.addEventListener("click", () => $("nl-wallpaper-modal")?.classList.add("hidden"));
    $("nl-wp-pick-chat-btn")?.addEventListener("click", () => {
      $("nl-wallpaper-modal")?.classList.add("hidden");
      openTelegramMediaPicker("wallpaper");
    });
    $("nl-wp-pick-list-btn")?.addEventListener("click", () => {
      $("nl-wallpaper-modal")?.classList.add("hidden");
      openTelegramMediaPicker("list-wallpaper");
    });
    $("nl-wp-reset-chat-btn")?.addEventListener("click", () => {
      const roomId = window.LuminaChat?.getActiveRoomId?.() || "global";
      setChatWallpaper(roomId, "", 0.35);
      $("nl-wallpaper-modal")?.classList.add("hidden");
      window.LuminaToast?.("Chat wallpaper reset to default!");
    });
    $("nl-wp-reset-list-btn")?.addEventListener("click", () => {
      setChatListWallpaper("", 0.3);
      $("nl-wallpaper-modal")?.classList.add("hidden");
      window.LuminaToast?.("Chat list wallpaper reset to default!");
    });
    $("nl-wp-chat-opacity")?.addEventListener("input", (e) => {
      const v = Number(e.target.value) / 100;
      const roomId = window.LuminaChat?.getActiveRoomId?.() || "global";
      setChatWallpaper(roomId, undefined, v);
    });
    $("nl-wp-list-opacity")?.addEventListener("input", (e) => {
      const v = Number(e.target.value) / 100;
      setChatListWallpaper(undefined, v);
    });

    // Chat Room Header Voice & Video Call buttons (supports both 1-on-1 DMs AND Group Voice/Video Calls!)
    $("nl-header-voice-call-btn")?.addEventListener("click", () => {
      const activeRoom = window.LuminaChat?.getActiveRoom?.();
      if (activeRoom && activeRoom.type === "group") {
        window.LuminaCalls?.startGroupCall?.(activeRoom, "voice");
        return;
      }
      const peer = window.LuminaChat?.getActivePeerUser?.() || {
        uid: window.LuminaChat?.getActivePeerUid?.() || "",
        name: $("active-room-name")?.textContent || "User",
        dp: $("active-room-dp")?.src || "./assets/wavely-logo.png",
      };
      window.LuminaCalls?.startCall(peer, "voice");
    });
    $("nl-header-video-call-btn")?.addEventListener("click", () => {
      const activeRoom = window.LuminaChat?.getActiveRoom?.();
      if (activeRoom && activeRoom.type === "group") {
        window.LuminaCalls?.startGroupCall?.(activeRoom, "video");
        return;
      }
      const peer = window.LuminaChat?.getActivePeerUser?.() || {
        uid: window.LuminaChat?.getActivePeerUid?.() || "",
        name: $("active-room-name")?.textContent || "User",
        dp: $("active-room-dp")?.src || "./assets/wavely-logo.png",
      };
      window.LuminaCalls?.startCall(peer, "video");
    });

    // Pin Duration Options
    document.querySelectorAll("[data-pin-dur]").forEach((btn) => {
      btn.addEventListener("click", () => commitPinWithDuration(btn.dataset.pinDur));
    });
    $("close-nl-pin-modal")?.addEventListener("click", () => $("nl-pin-duration-modal")?.classList.add("hidden"));

    // Multi-Select Delete Bar
    $("nl-ms-cancel-btn")?.addEventListener("click", exitMultiSelectDelete);
    $("nl-ms-delete-btn")?.addEventListener("click", executeMultiSelectDelete);

    // Click handler inside messages list for Phone links & Multi-select checkboxes
    $("chat-messages-list")?.addEventListener("click", (e) => {
      const phoneLink = e.target.closest(".nl-phone-link");
      if (phoneLink) {
        e.preventDefault();
        lookupAndOpenProfileByPhone(phoneLink.dataset.nlPhone);
        return;
      }
      if (multiSelectMode) {
        const row = e.target.closest(".msg-row");
        if (!row) return;
        const mid = row.dataset.msgId || row.id;
        if (!mid) return;
        if (selectedMsgIds.has(mid)) {
          selectedMsgIds.delete(mid);
          row.classList.remove("nl-selected");
        } else {
          selectedMsgIds.add(mid);
          selectedMsgMeta[mid] = { senderId: row.dataset.senderId || (row.classList.contains("mine") ? getMyUid() : "other") };
          row.classList.add("nl-selected");
        }
        updateMultiSelectHeaderState();
      }
    });

    // Observe messages list to auto-linkify phone numbers & @all
    const msgList = $("chat-messages-list");
    if (msgList) {
      new MutationObserver(() => linkifyPhoneNumbersInNode(msgList)).observe(msgList, { childList: true, subtree: true });
    }

    // Settings Organized Shortcuts
    $("tg-set-saved-msgs")?.addEventListener("click", openSavedMessages);
    $("tg-set-recent-calls")?.addEventListener("click", () => window.LuminaApp?.switchView?.("calls"));
    $("tg-set-appearance")?.addEventListener("click", () => $("nl-wallpaper-modal")?.classList.remove("hidden"));
    $("tg-set-privacy")?.addEventListener("click", openPrivacySettingsModal);
    $("close-nl-privacy-modal")?.addEventListener("click", () => $("nl-privacy-modal")?.classList.add("hidden"));
    $("nl-save-privacy-btn")?.addEventListener("click", savePrivacySettings);
    $("close-nl-rich-profile")?.addEventListener("click", () => $("nl-rich-profile-modal")?.classList.add("hidden"));

    // Hook into Firebase ready for instant delivery & unread chats
    window.LuminaFirebase?.onReady?.((user) => {
      if (user?.uid) initInstantDeliveryAndUnreadChats(user.uid);
    });
  }

  document.addEventListener("DOMContentLoaded", bindAll);

  window.LuminaNextLevel = {
    openTelegramMediaPicker,
    formatExactLastSeen,
    openSavedMessages,
    openRichContactProfile,
    toggleStarMessage,
    openPinDurationModal,
    enterMultiSelectDelete,
    exitMultiSelectDelete,
    toggleBlockUser,
    renderSyncHeader,
    unblockFromList: async (uid, name) => {
      await toggleBlockUser({ uid, name }, null);
      openPrivacySettingsModal();
    },
  };
})();


// ============================================================
// WAVELY EXTENDED CONTROLLERS (Privacy Picker, Disappearing,
// 2-Step Group/Channel Creator, Edit Contact, Save Media, @Search)
// ============================================================
(function () {
  const $id = (id) => document.getElementById(id);

  function linkifyText(raw) {
    const esc = String(raw || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    return esc.replace(/(https?:\/\/[^\s<]+|www\.[^\s<]+)/gi, (u) => {
      const href = /^https?:\/\//i.test(u) ? u : "https://" + u;
      return `<a class="wavely-link" href="${href}" target="_blank" rel="noopener noreferrer">${u}</a>`;
    });
  }

  // --- 1. Full-Screen "Never Share With..." Contact Picker ---
  const neverShareState = { lastSeen: new Set(), profilePhoto: new Set(), coverPhoto: new Set(), bio: new Set() };
  const fieldInputMap = {
    lastSeen: "nl-priv-ls-never",
    profilePhoto: "nl-priv-dp-never",
    coverPhoto: "nl-priv-cover-never",
    bio: "nl-priv-bio-never",
  };

  function syncNeverShareBadges() {
    Object.entries(fieldInputMap).forEach(([field, inpId]) => {
      const set = neverShareState[field];
      const hidden = $id(inpId);
      const badge = $id(`${inpId}-count`);
      if (hidden) hidden.value = Array.from(set).join(",");
      if (badge) badge.textContent = `${set.size} selected`;
    });
  }

  function openNeverSharePicker(field) {
    const modal = $id("wavely-never-share-modal");
    const listEl = $id("wavely-ns-list");
    const searchEl = $id("wavely-ns-search");
    const titleEl = $id("wavely-ns-title");
    if (!modal || !listEl) return;

    const labels = { lastSeen: "Last Seen", profilePhoto: "Profile Photo", coverPhoto: "Cover Photo", bio: "Bio" };
    if (titleEl) titleEl.textContent = `Never Share ${labels[field] || ""} With`;

    // Sync from hidden input if pre-populated
    const hiddenVal = ($id(fieldInputMap[field])?.value || "").split(",").map((s) => s.trim()).filter(Boolean);
    hiddenVal.forEach((v) => neverShareState[field].add(v));

    const myUid = window.LuminaFirebase?.profile?.uid;
    const myContacts = window.LuminaChat?.getMyContacts?.() || {};
    const allUsers = window.LuminaChat?.getUsersDirectory?.() || {};
    const contactList = Object.keys(myContacts).length
      ? Object.keys(myContacts).map((uid) => ({ uid, ...(allUsers[uid] || {}), name: myContacts[uid]?.alias || allUsers[uid]?.name || "Contact" }))
      : Object.values(allUsers).filter((u) => u && u.uid && u.uid !== myUid);

    const renderList = (q = "") => {
      const ql = q.trim().toLowerCase().replace(/^@/, "");
      const filtered = contactList.filter((u) =>
        !ql || (u.name || "").toLowerCase().includes(ql) || (u.username || "").toLowerCase().includes(ql)
      );
      if (!filtered.length) {
        listEl.innerHTML = `<p class="muted" style="text-align:center;padding:28px;">No contacts found.</p>`;
        return;
      }
      listEl.innerHTML = filtered.map((u) => {
        const checked = neverShareState[field].has(u.uid) || (u.username && neverShareState[field].has(u.username));
        return `
          <label class="wavely-pro-row" style="margin-bottom:8px;cursor:pointer;">
            <span style="display:flex;align-items:center;gap:10px;">
              <img src="${u.dp || "./assets/wavely-logo.png"}" style="width:38px;height:38px;border-radius:50%;object-fit:cover;" />
              <span>
                <div style="font-weight:700;font-size:0.9rem;">${(u.name || "User").replace(/</g, "&lt;")}</div>
                <div class="muted" style="font-size:0.76rem;">@${(u.username || "user").replace(/^@/, "")}</div>
              </span>
            </span>
            <input type="checkbox" data-ns-uid="${u.uid}" ${checked ? "checked" : ""} style="width:19px;height:19px;accent-color:var(--accent);" />
          </label>`;
      }).join("");
      listEl.querySelectorAll("[data-ns-uid]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const uid = cb.dataset.nsUid;
          if (cb.checked) neverShareState[field].add(uid);
          else neverShareState[field].delete(uid);
        });
      });
    };

    renderList("");
    if (searchEl) {
      searchEl.value = "";
      searchEl.oninput = () => renderList(searchEl.value);
    }
    $id("close-wavely-never-share").onclick = () => modal.classList.add("hidden");
    $id("wavely-ns-ok-btn").onclick = () => {
      syncNeverShareBadges();
      modal.classList.add("hidden");
    };
    modal.classList.remove("hidden");
  }

  // Mutual Reciprocity Privacy Checker (My Contacts & Never Share With apply both ways!)
  window.WavelyCanSeePrivacy = function (targetUser, field = "lastSeen") {
    const me = window.LuminaFirebase?.profile;
    if (!me || !targetUser || targetUser.uid === me.uid) return true;
    const myPriv = (me.privacy || {})[field] || { scope: "everyone", neverShareWith: {} };
    const targetPriv = (targetUser.privacy || {})[field] || { scope: "everyone", neverShareWith: {} };
    const myContacts = window.LuminaChat?.getMyContacts?.() || {};

    // 1. Target hid from me
    if (targetPriv.neverShareWith && (targetPriv.neverShareWith[me.uid] || targetPriv.neverShareWith[me.username])) return false;
    // 2. Reciprocity: I hid from target -> I cannot see theirs either
    if (myPriv.neverShareWith && (myPriv.neverShareWith[targetUser.uid] || myPriv.neverShareWith[targetUser.username])) return false;
    // 3. My Contacts reciprocity
    if (myPriv.scope === "my_contacts" && !myContacts[targetUser.uid]) return false;
    if (targetPriv.scope === "my_contacts" && !(targetUser.contacts && targetUser.contacts[me.uid]) && !myContacts[targetUser.uid]) return false;
    return true;
  };

  // --- 2. Disappearing Messages Picker ---
  let disappearTargetRoomId = null;
  function openDisappearModal(roomId) {
    disappearTargetRoomId = roomId || window.LuminaChat?.getActiveRoomId?.();
    if (!disappearTargetRoomId) return;
    const modal = $id("wavely-disappear-modal");
    const room = window.LuminaChat?.getActiveRoom?.();
    const curDays = room?.disappearMs ? Math.round(Number(room.disappearMs) / 86400000) : 0;
    document.querySelectorAll('input[name="wavely_disappear_days"]').forEach((r) => {
      r.checked = Number(r.value) === curDays;
    });
    modal?.classList.remove("hidden");
  }

  // --- 3. Per-Chat Save Media to Gallery setting ---
  function getSaveGalleryKey(roomId) {
    const uid = window.LuminaFirebase?.profile?.uid || "anon";
    return `wavely_save_gallery_${uid}_${roomId}`;
  }
  window.WavelyShouldAutoSaveMedia = (roomId) => localStorage.getItem(getSaveGalleryKey(roomId)) === "1";

  // --- 4. 2-Step New Group / New Channel Modal ---
  let spaceMode = "group";
  function openCreateSpaceModal(mode) {
    spaceMode = mode === "channel" ? "channel" : "group";
    const modal = $id("wavely-create-space-modal");
    if (!modal) return;
    $id("new-chat-modal")?.classList.add("hidden");
    $id("wavely-space-title").textContent = spaceMode === "channel" ? "New Channel" : "New Group";
    $id("wavely-space-name-label").innerHTML = `${spaceMode === "channel" ? "Channel Name" : "Group Name"} <span class="req-star">*</span>`;
    $id("wavely-space-name").value = "";
    $id("wavely-space-desc").value = "";
    $id("wavely-space-desc-preview").innerHTML = "";
    $id("wavely-space-step-1").classList.remove("hidden");
    $id("wavely-space-step-2").classList.add("hidden");

    const memWrap = $id("wavely-space-members-wrap");
    const memList = $id("wavely-space-members-list");
    if (memWrap) memWrap.classList.toggle("hidden", spaceMode === "channel");
    if (memList && spaceMode === "group") {
      const myUid = window.LuminaFirebase?.profile?.uid;
      const contacts = window.LuminaChat?.getMyContacts?.() || {};
      const dir = window.LuminaChat?.getUsersDirectory?.() || {};
      const list = Object.keys(contacts).map((uid) => ({ uid, ...(dir[uid] || {}), name: contacts[uid]?.alias || dir[uid]?.name || "Contact" })).filter((u) => u.uid !== myUid);
      memList.innerHTML = list.length
        ? list.map((u) => `<label class="wavely-pro-row" style="cursor:pointer;"><span>${(u.name || "User").replace(/</g, "&lt;")} <small class="muted">@${(u.username || "").replace(/^@/, "")}</small></span><input type="checkbox" data-space-mem="${u.uid}" style="width:18px;height:18px;accent-color:var(--accent);" /></label>`).join("")
        : `<p class="muted" style="font-size:0.8rem;">You can add members anytime after creating the group.</p>`;
    }
    modal.classList.remove("hidden");
  }

  // --- 5. Global Event Bindings ---
  document.addEventListener("click", (e) => {
    const nsBtn = e.target.closest?.(".wavely-never-share-btn");
    if (nsBtn) {
      openNeverSharePicker(nsBtn.dataset.neverField);
      return;
    }
    if (e.target.closest?.("#btn-new-channel-from-modal")) {
      openCreateSpaceModal("channel");
      return;
    }
    if (e.target.closest?.("#btn-new-group-from-modal")) {
      e.preventDefault();
      e.stopImmediatePropagation();
      openCreateSpaceModal("group");
      return;
    }
    if (e.target.closest?.("#nl-rp-disappear-btn") || e.target.closest?.("#ri-disappear-btn")) {
      openDisappearModal(window.LuminaChat?.getActiveRoomId?.());
      return;
    }
    if (e.target.closest?.("#nl-rp-edit-contact-btn")) {
      const peer = window.LuminaChat?.getActivePeerUser?.();
      if (peer) window.LuminaChat?.openSaveContactModal?.(peer);
      return;
    }
    if (e.target.closest?.("#close-wavely-disappear")) {
      $id("wavely-disappear-modal")?.classList.add("hidden");
      return;
    }
    if (e.target.closest?.("#wavely-disappear-confirm-btn")) {
      const chosen = document.querySelector('input[name="wavely_disappear_days"]:checked');
      const days = Number(chosen?.value || 0);
      $id("wavely-disappear-modal")?.classList.add("hidden");
      window.LuminaChat?.setRoomDisappearing?.(disappearTargetRoomId, days);
      const valText = days > 0 ? `${days} ${days === 1 ? "Day" : "Days"}` : "Off";
      if ($id("nl-rp-disappear-val")) $id("nl-rp-disappear-val").textContent = valText;
      if ($id("ri-disappear-val")) $id("ri-disappear-val").textContent = valText;
      return;
    }
    if (e.target.closest?.("#close-wavely-space-modal")) {
      $id("wavely-create-space-modal")?.classList.add("hidden");
      return;
    }
    if (e.target.closest?.("#wavely-space-next-btn")) {
      const nm = ($id("wavely-space-name")?.value || "").trim();
      if (!nm) { window.LuminaToast?.("Please enter a name first."); return; }
      $id("wavely-space-step-1")?.classList.add("hidden");
      $id("wavely-space-step-2")?.classList.remove("hidden");
      return;
    }
    if (e.target.closest?.("#wavely-space-back-btn")) {
      $id("wavely-space-step-2")?.classList.add("hidden");
      $id("wavely-space-step-1")?.classList.remove("hidden");
      return;
    }
    if (e.target.closest?.("#wavely-space-create-btn")) {
      (async () => {
        const name = ($id("wavely-space-name")?.value || "").trim();
        const desc = ($id("wavely-space-desc")?.value || "").trim();
        const db = window.LuminaFirebase?.db;
        const me = window.LuminaFirebase?.profile;
        if (!name || !db || !me?.uid) return;
        const prefix = spaceMode === "channel" ? "ch_" : "grp_";
        const newId = `${prefix}${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const members = { [me.uid]: true };
        document.querySelectorAll("[data-space-mem]:checked").forEach((cb) => {
          members[cb.dataset.spaceMem] = true;
        });
        const roomObj = {
          id: newId,
          name,
          description: desc,
          type: spaceMode,
          dp: "./assets/wavely-logo.png",
          createdBy: me.uid,
          createdAt: Date.now(),
          admins: { [me.uid]: true },
          members
        };
        const updates = { [`rooms/${newId}`]: roomObj };
        Object.keys(members).forEach((u) => { updates[`userRooms/${u}/${newId}`] = true; });
        await db.ref().update(updates).catch(() => {});
        $id("wavely-create-space-modal")?.classList.add("hidden");
        window.LuminaToast?.(`${spaceMode === "channel" ? "Channel" : "Group"} "${name}" created!`);
        setTimeout(() => window.LuminaChat?.openRoom?.(newId), 200);
      })();
      return;
    }
  }, true);

  document.addEventListener("input", (e) => {
    if (e.target?.id === "wavely-space-desc") {
      const prev = $id("wavely-space-desc-preview");
      if (prev) prev.innerHTML = e.target.value.trim() ? `Preview: ${linkifyText(e.target.value)}` : "";
    }
  });

  document.addEventListener("change", (e) => {
    if (e.target?.id === "nl-rp-save-gallery-toggle" || e.target?.id === "ri-save-gallery-toggle") {
      const rid = window.LuminaChat?.getActiveRoomId?.();
      if (!rid) return;
      localStorage.setItem(getSaveGalleryKey(rid), e.target.checked ? "1" : "0");
      window.LuminaToast?.(e.target.checked ? "Save Media to Gallery enabled for this chat." : "Save Media to Gallery turned off.");
    }
  });
})();

// === Wavely @username Live Search in Chat List & New Chat Search Bars ===
(function () {
  async function findUsersByUsername(rawQuery) {
    const q = String(rawQuery || "").trim().toLowerCase();
    if (!q.startsWith("@") || q.length < 2) return [];
    const handle = q.slice(1).replace(/[^a-z0-9_]/g, "");
    if (!handle) return [];
    const myUid = window.LuminaFirebase?.profile?.uid;
    const dir = window.LuminaChat?.getUsersDirectory?.() || {};
    const canDiscoverByUsername = (u) => String(u?.usernameDiscoverability || u?.privacy?.usernameDiscoverability || "everyone").toLowerCase() !== "nobody";
    let matches = Object.values(dir).filter((u) =>
      u && u.uid && u.uid !== myUid && canDiscoverByUsername(u) && String(u.username || "").toLowerCase().replace(/^@/, "").includes(handle)
    );
    if (!matches.length && window.LuminaFirebase?.db) {
      try {
        const snap = await window.LuminaFirebase.db.ref("users").once("value");
        const all = snap.val() || {};
        matches = Object.entries(all)
          .map(([uid, u]) => ({ uid, ...u }))
          .filter((u) => u.uid !== myUid && canDiscoverByUsername(u) && String(u.username || "").toLowerCase().replace(/^@/, "").includes(handle));
      } catch (_) {}
    }
    return matches.slice(0, 15);
  }

  let searchTimer = null;
  document.addEventListener("input", (e) => {
    const id = e.target?.id;
    if (id !== "chat-search-input" && id !== "nc-search-input") return;
    const val = (e.target.value || "").trim();
    // chat-search-input is handled cleanly by chat-engine.js renderChatList(); only handle nc-search-input here!
    if (id !== "nc-search-input") return;
    const listEl = document.getElementById("nc-users-list");
    if (!listEl) return;

    if (!val.startsWith("@")) return;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      const users = await findUsersByUsername(val);
      if (!users.length) {
        listEl.innerHTML = `<div class="muted" style="text-align:center;padding:24px;font-size:0.86rem;">No Wavely user found for <strong>${val.replace(/</g, "&lt;")}</strong></div>`;
        return;
      }
      listEl.innerHTML = users.map((u) => `
        <div class="chat-item wavely-at-result" data-at-uid="${u.uid}" style="cursor:pointer;">
          <div class="chat-avatar-wrap">
            <img class="chat-avatar" src="${u.dp || "./assets/wavely-logo.png"}" alt="" />
          </div>
          <div class="chat-item-body">
            <div class="chat-item-top">
              <span class="chat-item-name">${(u.name || "Wavely User").replace(/</g, "&lt;")}</span>
            </div>
            <div class="chat-item-bottom">
              <span class="chat-item-preview" style="color:var(--accent);">@${String(u.username || "").replace(/^@/, "")}</span>
            </div>
          </div>
        </div>
      `).join("");
      listEl.querySelectorAll(".wavely-at-result").forEach((row) => {
        row.addEventListener("click", () => {
          const u = users.find((x) => x.uid === row.dataset.atUid);
          if (!u) return;
          document.getElementById("new-chat-modal")?.classList.add("hidden");
          window.LuminaChat?.sendDirectMessageToUser?.(u);
        });
      });
    }, 180);
  });
})();


// ============================================================
// WAVELY v3.0 — SHARE HELPER, 2-STEP CONTACT-ONLY GROUP/CHANNEL CREATOR & DEEP LINKS
// ============================================================
(function () {
  window.WavelyShareText = async function (title, text, url) {
    try {
      if (navigator.share) {
        await navigator.share({ title: title || "Wavely", text, url });
        return;
      }
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      window.LuminaToast?.("Share link copied to clipboard!");
    } catch (_) {
      prompt("Copy link to share:", text);
    }
  };

  // --- 2-Step Contact-Only Group / Channel Creator ---
  let wcrMode = "group";
  let wcrSelected = new Set();

  function escHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function renderWcrContacts() {
    const listEl = document.getElementById("wcr-contacts-list");
    const cntEl = document.getElementById("wcr-selected-count");
    if (!listEl) return;
    if (cntEl) cntEl.textContent = `${wcrSelected.size} selected`;

    const q = (document.getElementById("wcr-member-search")?.value || "").trim().toLowerCase();
    const cleanQ = q.replace(/^@/, "");
    const myUid = window.LuminaFirebase?.profile?.uid;
    const usersDir = window.LuminaChat?.getUsersDirectory?.() || {};
    const myContacts = window.LuminaChat?.getMyContacts?.() || {};

    // Default to ONLY saved contacts; allow @username search if user types a query
    const allUsers = Object.values(usersDir).filter((u) => u && u.uid && u.uid !== myUid && u.uid !== "u_admin");
    const savedOnly = allUsers.filter((u) => !!myContacts[u.uid]);
    const pool = q ? allUsers : savedOnly;

    const isAtQ = q.startsWith("@");
    const filtered = pool.filter((u) => {
      if (!q) return true;
      const canFindByUname = String(u?.usernameDiscoverability || u?.privacy?.usernameDiscoverability || "everyone").toLowerCase() !== "nobody";
      if (isAtQ && !canFindByUname) return false;
      const alias = (myContacts[u.uid]?.alias || "").toLowerCase();
      return (
        (!isAtQ && alias.includes(q)) ||
        (!isAtQ && (u.name || "").toLowerCase().includes(q)) ||
        (canFindByUname && (u.username || "").toLowerCase().includes(cleanQ)) ||
        (!isAtQ && !u.hidePhone && (u.phone || "").toLowerCase().includes(q))
      );
    }).sort((a, b) => (a.name || "").localeCompare(b.name || ""));

    if (!filtered.length) {
      listEl.innerHTML = `<div class="muted" style="text-align:center;padding:18px;font-size:0.84rem;">${
        q
          ? "No matching users found."
          : "No saved contacts yet. You can create with just yourself now, or type a <strong>@username</strong> above to add someone."
      }</div>`;
      return;
    }

    listEl.innerHTML = filtered.map((u) => {
      const disp = (myContacts[u.uid]?.alias) || u.name || "Wavely User";
      const av = window.WavelyAvatar ? window.WavelyAvatar(u.dp, disp, u.uid) : (u.dp || "./assets/wavely-logo.png");
      const sel = wcrSelected.has(u.uid);
      return `
        <div class="wcr-contact-row ${sel ? "selected" : ""}" data-wcr-uid="${u.uid}">
          <img src="${av}" alt="" />
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:0.9rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escHtml(disp)}</div>
            <div class="muted" style="font-size:0.75rem;">@${escHtml(u.username || "user")}</div>
          </div>
          <div class="wcr-check-circle"><i class="fa-solid fa-check"></i></div>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-wcr-uid]").forEach((row) => {
      row.addEventListener("click", () => {
        const uid = row.dataset.wcrUid;
        if (wcrSelected.has(uid)) wcrSelected.delete(uid);
        else wcrSelected.add(uid);
        renderWcrContacts();
      });
    });
  }

  function showWcrStep(step) {
    const s1 = document.getElementById("wcr-step-1");
    const s2 = document.getElementById("wcr-step-2");
    const p1 = document.getElementById("wcr-pill-1");
    const p2 = document.getElementById("wcr-pill-2");
    if (s1) s1.classList.toggle("hidden", step !== 1);
    if (s2) s2.classList.toggle("hidden", step !== 2);
    if (p1) p1.classList.toggle("active", step === 1);
    if (p2) p2.classList.toggle("active", step === 2);
    if (step === 2) renderWcrContacts();
  }

  window.WavelyOpenCreateRoom = function (mode) {
    wcrMode = mode === "channel" ? "channel" : "group";
    wcrSelected = new Set();
    const modal = document.getElementById("wavely-create-room-modal");
    if (!modal) return;
    const isCh = wcrMode === "channel";
    const titleEl = document.getElementById("wcr-title");
    const nameLbl = document.getElementById("wcr-name-label");
    const nameIn = document.getElementById("wcr-name-input");
    const descIn = document.getElementById("wcr-desc-input");
    const searchIn = document.getElementById("wcr-member-search");
    const createBtn = document.getElementById("wcr-create-btn");

    const uidWrap = document.getElementById("wcr-page-uid-wrap");
    const uidLbl = document.getElementById("wcr-uid-label");
    const uidPrefix = document.getElementById("wcr-uid-prefix");
    const uidIn = document.getElementById("wcr-page-uid-input");
    const uidStatus = document.getElementById("wcr-uid-status");
    const nextBtn = document.getElementById("wcr-next-btn");
    if (uidWrap) uidWrap.classList.remove("hidden");
    if (uidLbl) {
      uidLbl.innerHTML = isCh
        ? 'Page ID * <span class="muted" style="font-weight:400;font-size:0.75rem;">(unique link wv.pg/...)</span>'
        : 'Group ID <span class="muted" style="font-weight:400;font-size:0.75rem;">(optional custom link wv.gp/...)</span>';
    }
    if (uidPrefix) uidPrefix.textContent = isCh ? "wv.pg/" : "wv.gp/";
    if (uidIn) {
      uidIn.value = "";
      uidIn.placeholder = isCh ? "e.g. tech_daily_lk" : "e.g. my_squad_lk";
    }
    if (uidStatus) { uidStatus.classList.add("hidden"); uidStatus.innerHTML = ""; }
    if (nextBtn) nextBtn.innerHTML = isCh ? 'Next: Add Subscribers <i class="fa-solid fa-arrow-right"></i>' : 'Next: Select Members <i class="fa-solid fa-arrow-right"></i>';

    if (titleEl) titleEl.innerHTML = isCh ? '<i class="fa-solid fa-bullhorn"></i> Create New Wavely Page' : '<i class="fa-solid fa-users"></i> New Group';
    if (nameLbl) nameLbl.textContent = isCh ? "Page Name *" : "Group Name *";
    if (nameIn) { nameIn.value = ""; nameIn.placeholder = isCh ? "Enter Wavely Page name..." : "Enter group name..."; }
    if (descIn) { descIn.value = ""; descIn.placeholder = isCh ? "Describe your Wavely Page..." : "What is this group about?"; }
    if (searchIn) searchIn.value = "";
    if (createBtn) createBtn.innerHTML = isCh ? '<i class="fa-solid fa-check"></i> Create Wavely Page' : '<i class="fa-solid fa-check"></i> Create Group';

    showWcrStep(1);
    modal.classList.remove("hidden");
    setTimeout(() => nameIn?.focus(), 80);
  };

  function bindWcrEvents() {
    document.getElementById("wcr-close-btn")?.addEventListener("click", () => {
      document.getElementById("wavely-create-room-modal")?.classList.add("hidden");
    });
    document.getElementById("wcr-next-btn")?.addEventListener("click", async () => {
      const name = (document.getElementById("wcr-name-input")?.value || "").trim();
      if (!name) {
        window.LuminaToast?.(`Please enter a ${wcrMode === "channel" ? "Wavely Page" : "group"} name.`);
        document.getElementById("wcr-name-input")?.focus();
        return;
      }
      const isCh = wcrMode === "channel";
      const uidIn = document.getElementById("wcr-page-uid-input");
      const uidStatus = document.getElementById("wcr-uid-status");
      const rawUid = (uidIn?.value || "").trim().replace(/^@+/, "").replace(/^wv\.(?:pg|gp)\//i, "").toLowerCase();
      if (isCh || rawUid) {
        if (!rawUid || !/^[a-z0-9_.-]{3,32}$/.test(rawUid)) {
          if (uidStatus) {
            uidStatus.classList.remove("hidden");
            uidStatus.innerHTML = `<span class="wcr-uid-badge err"><i class="fa-solid fa-xmark"></i></span><span style="color:#f87171;">Enter a valid ${isCh ? "Page ID" : "Group ID"} (3–32 letters, numbers, or _).</span>`;
          }
          uidIn?.focus();
          return;
        }
        if (uidIn) uidIn.value = rawUid;
        if (uidStatus) {
          uidStatus.classList.remove("hidden");
          uidStatus.innerHTML = `<span class="wcr-uid-badge spin"><i class="fa-solid fa-spinner fa-spin"></i></span><span style="color:#38bdf8;">Checking availability...</span>`;
        }
        const nextBtn = document.getElementById("wcr-next-btn");
        if (nextBtn) nextBtn.disabled = true;
        try {
          const db = window.LuminaFirebase?.db;
          let taken = false;
          if (db) {
            const [uSnap, rSnap] = await Promise.all([
              db.ref("users").once("value"),
              db.ref("rooms").once("value"),
            ]);
            const allU = uSnap.val() || {};
            const allR = rSnap.val() || {};
            taken = Object.values(allU).some((u) => u && String(u.username || "").replace(/^@+/, "").toLowerCase() === rawUid)
              || Object.values(allR).some((r) => r && (
                String(r.pageUid || "").replace(/^@+/, "").toLowerCase() === rawUid ||
                String(r.groupId || "").replace(/^@+/, "").toLowerCase() === rawUid
              ));
          }
          if (taken) {
            if (uidStatus) {
              uidStatus.innerHTML = `<span class="wcr-uid-badge err"><i class="fa-solid fa-xmark"></i></span><span style="color:#f87171;">${isCh ? "This Page ID is already taken by another Page" : "This Group ID is already taken by another Group"}</span>`;
            }
            return;
          }
          if (uidStatus) {
            const previewLink = isCh ? `wv.pg/${rawUid}` : `wv.gp/${rawUid}`;
            uidStatus.innerHTML = `<span class="wcr-uid-badge ok"><i class="fa-solid fa-check"></i></span><span style="color:#4ade80;">Available! Your link: <strong>${previewLink}</strong></span>`;
          }
          setTimeout(() => showWcrStep(2), 380);
        } catch (_) {
          if (uidStatus) {
            uidStatus.innerHTML = `<span class="wcr-uid-badge err"><i class="fa-solid fa-xmark"></i></span><span style="color:#f87171;">Could not verify ID right now. Try again.</span>`;
          }
        } finally {
          if (nextBtn) nextBtn.disabled = false;
        }
        return;
      }
      showWcrStep(2);
    });
    document.getElementById("wcr-back-btn")?.addEventListener("click", () => showWcrStep(1));
    document.getElementById("wcr-member-search")?.addEventListener("input", renderWcrContacts);
    document.getElementById("wcr-create-btn")?.addEventListener("click", async () => {
      const name = (document.getElementById("wcr-name-input")?.value || "").trim();
      const desc = (document.getElementById("wcr-desc-input")?.value || "").trim();
      const myUid = window.LuminaFirebase?.profile?.uid;
      if (!name || !myUid) return;

      const btn = document.getElementById("wcr-create-btn");
      if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Creating...'; }

      try {
        const isCh = wcrMode === "channel";
        const id = (isCh ? "ch_" : "grp_") + Date.now();
        const membersMap = { [myUid]: true };
        wcrSelected.forEach((uid) => { if (uid) membersMap[uid] = true; });
        const adminsMap = { [myUid]: true };

        const typedId = (document.getElementById("wcr-page-uid-input")?.value || "").trim().replace(/^@+/, "").replace(/^wv\.(?:pg|gp)\//i, "").toLowerCase().replace(/[^a-z0-9_.-]/g, "");
        const autoSlug = name.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 18);
        const cleanPageUid = isCh ? (typedId || (autoSlug ? `${autoSlug}_${String(Date.now()).slice(-4)}` : id)) : "";
        const cleanGroupId = !isCh ? (typedId || (autoSlug ? `${autoSlug}_${String(Date.now()).slice(-4)}` : id)) : "";
        const roomData = {
          id,
          name,
          type: isCh ? "channel" : "group",
          readOnly: isCh,
          ...(isCh && cleanPageUid ? { pageUid: cleanPageUid } : {}),
          ...(!isCh && cleanGroupId ? { groupId: cleanGroupId } : {}),
          dp: "",
          cover: "",
          description: desc || (isCh ? "Wavely Page" : "Wavely Group"),
          createdBy: myUid,
          admins: adminsMap,
          members: membersMap,
          createdAt: Date.now(),
          lastMessage: "",
          lastMessageAt: Date.now()
        };

        if (window.LuminaFirebase?.isLive && window.LuminaFirebase?.db) {
          await window.LuminaFirebase.db.ref(`rooms/${id}`).set(roomData);
          if (isCh && cleanPageUid) {
            window.LuminaFirebase.db.ref(`pageIds/${cleanPageUid.replace(/[.#$\[\]]/g, "_")}`).set(id).catch(() => {});
          } else if (!isCh && cleanGroupId) {
            window.LuminaFirebase.db.ref(`groupIds/${cleanGroupId.replace(/[.#$\[\]]/g, "_")}`).set(id).catch(() => {});
          }
        }
        window.LuminaChat?.registerRoomLocal?.(roomData);
        document.getElementById("wavely-create-room-modal")?.classList.add("hidden");
        window.LuminaChat?.openRoomById?.(id);
        window.LuminaToast?.(`${isCh ? "Channel" : "Group"} "${name}" created!`);
      } catch (err) {
        window.LuminaToast?.(`Could not create: ${err?.message || "Please retry"}`);
      } finally {
        if (btn) {
          btn.disabled = false;
          btn.innerHTML = wcrMode === "channel" ? '<i class="fa-solid fa-check"></i> Create Channel' : '<i class="fa-solid fa-check"></i> Create Group';
        }
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bindWcrEvents);
  else bindWcrEvents();

  // --- Unified Deep-Link Handler: wv.me / wv.us / wv.pg / wv.gp + App/Web Prompt ---
  const PENDING_DL_KEY = "wavely_pending_deeplink_v52";

  function parseIncomingUrlDeepLink() {
    const params = new URLSearchParams(window.location.search);
    const wvParam = (params.get("wv") || "").trim();
    const chatParam = (params.get("chat") || "").trim();
    const chatUidParam = (params.get("chat_uid") || "").trim();
    const joinParam = (params.get("join") || "").trim();
    if (wvParam) {
      const parsed = window.WavelyLinks?.parse?.(wvParam);
      if (parsed) return parsed;
    }
    if (chatParam) {
      const u = chatParam.replace(/^@+/, "").trim();
      if (u) return { type: "us", val: u, display: `wv.us/${u}` };
    }
    if (chatUidParam) return { type: "uid", val: chatUidParam, display: "Wavely Direct Chat" };
    if (joinParam) return { type: "room", val: joinParam, display: "Wavely Invite" };
    return null;
  }

  async function executeDeepLinkTarget(target, prof) {
    if (!target || !prof?.uid) return;
    const db = window.LuminaFirebase?.db;
    if (!db) return;

    const joinRoomByObj = async (roomId, r) => {
      const alreadyMember = Array.isArray(r.members)
        ? r.members.includes(prof.uid)
        : !!(r.members && r.members[prof.uid]);
      if (Array.isArray(r.members)) {
        const nextMembers = alreadyMember ? r.members : [...r.members, prof.uid];
        await db.ref(`rooms/${roomId}/members`).set(nextMembers);
        r.members = nextMembers;
      } else {
        await db.ref(`rooms/${roomId}/members/${prof.uid}`).set(true);
        r.members = { ...(r.members || {}), [prof.uid]: true };
      }
      await db.ref(`userRooms/${prof.uid}/${roomId}`).set(true).catch(() => {});
      if (r.type !== "channel" && !alreadyMember) {
        const myName = prof.name || prof.username || "Member";
        await db.ref(`rooms/${roomId}/memberJoinedAt/${prof.uid}`).set(Date.now()).catch(() => {});
        await db.ref(`messages/${roomId}`).push({
          type: "system",
          subtype: "member_joined",
          text: `"${myName}" Joined Using Invite Link`,
          joinedUid: prof.uid,
          joinedName: myName,
          senderId: "system",
          senderName: "System",
          ts: Date.now(),
        }).catch(() => {});
      }
      const roomObj = { ...r, id: roomId };
      setTimeout(() => {
        window.LuminaChat?.registerRoomLocal?.(roomObj);
        window.LuminaChat?.openRoomById?.(roomId);
        window.LuminaToast?.(r.type === "channel" ? `Opened "${r.name || "Wavely Page"}"!` : `Opened "${r.name || "Wavely Group"}"!`);
      }, 350);
    };

    try {
      if (target.type === "me") {
        // wv.me/<phone>
        const qDigits = String(target.val || "").replace(/\D/g, "");
        const snap = await db.ref("users").once("value");
        const all = snap.val() || {};
        const hit = Object.entries(all).find(([, u]) => {
          if (!u) return false;
          const ud = String(u.phone || "").replace(/\D/g, "");
          return ud && qDigits && (ud === qDigits || (qDigits.length >= 9 && ud.slice(-9) === qDigits.slice(-9)));
        });
        if (hit) {
          const [uid, u] = hit;
          setTimeout(() => window.LuminaChat?.openDMWithUser?.({ uid, ...u }), 350);
        } else {
          window.LuminaToast?.(`No Wavely user found for ${target.display}`);
        }
      } else if (target.type === "us") {
        // wv.us/<username>
        const cleanU = String(target.val || "").replace(/^@+/, "").toLowerCase();
        const snap = await db.ref("users").once("value");
        const all = snap.val() || {};
        const hit = Object.entries(all).find(([, u]) => u && String(u.username || "").replace(/^@+/, "").toLowerCase() === cleanU);
        if (hit) {
          const [uid, u] = hit;
          setTimeout(() => window.LuminaChat?.openDMWithUser?.({ uid, ...u }), 350);
        } else {
          window.LuminaToast?.(`User ${target.display} not found on Wavely.`);
        }
      } else if (target.type === "pg") {
        // wv.pg/<pageid>
        const cleanPg = String(target.val || "").replace(/^@+/, "").toLowerCase();
        const snap = await db.ref("rooms").once("value");
        const all = snap.val() || {};
        const hit = Object.entries(all).find(([rid, r]) =>
          r && r.type === "channel" && (
            String(r.pageUid || "").replace(/^@+/, "").toLowerCase() === cleanPg ||
            String(rid).toLowerCase() === cleanPg
          )
        );
        if (hit) {
          await joinRoomByObj(hit[0], hit[1]);
        } else {
          window.LuminaToast?.(`Wavely Page ${target.display} not found.`);
        }
      } else if (target.type === "gp") {
        // wv.gp/<groupid>
        const cleanGp = String(target.val || "").replace(/^@+/, "").toLowerCase();
        const snap = await db.ref("rooms").once("value");
        const all = snap.val() || {};
        const hit = Object.entries(all).find(([rid, r]) =>
          r && r.type === "group" && (
            String(r.groupId || "").replace(/^@+/, "").toLowerCase() === cleanGp ||
            String(rid).toLowerCase() === cleanGp
          )
        );
        if (hit) {
          await joinRoomByObj(hit[0], hit[1]);
        } else {
          window.LuminaToast?.(`Wavely Group ${target.display} not found.`);
        }
      } else if (target.type === "uid") {
        const snap = await db.ref(`users/${target.val}`).once("value");
        const u = snap.val();
        if (u) setTimeout(() => window.LuminaChat?.openDMWithUser?.({ uid: target.val, ...u }), 350);
        else window.LuminaToast?.("User not found on Wavely.");
      } else if (target.type === "room") {
        const snap = await db.ref(`rooms/${target.val}`).once("value");
        const r = snap.val();
        if (r) await joinRoomByObj(target.val, r);
        else window.LuminaToast?.("Invite link is invalid or room no longer exists.");
      }
    } catch (_) {}
  }

  window.WavelyHandleShortLinkClick = (rawShort) => {
    const parsed = window.WavelyLinks?.parse?.(rawShort);
    const prof = window.LuminaFirebase?.profile;
    if (!parsed) return;
    if (prof?.uid) {
      executeDeepLinkTarget(parsed, prof);
    } else {
      try { sessionStorage.setItem(PENDING_DL_KEY, JSON.stringify(parsed)); } catch (_) {}
      window.LuminaToast?.("Please log in to open this Wavely link.");
    }
  };

  function showDeepLinkLandingModal(target, onContinueWeb) {
    const modal = document.getElementById("wavely-deeplink-modal");
    if (!modal) { onContinueWeb?.(); return; }
    const titleEl = document.getElementById("wdl-title");
    const badgeEl = document.getElementById("wdl-short-badge");
    const descEl = document.getElementById("wdl-desc");
    const openAppBtn = document.getElementById("wdl-open-app-btn");
    const webBtn = document.getElementById("wdl-continue-web-btn");
    const cancelBtn = document.getElementById("wdl-cancel-btn");

    const labelMap = {
      me: "Chat on Wavely",
      us: "Chat on Wavely",
      pg: "Open Wavely Page",
      gp: "Join Wavely Group",
      uid: "Chat on Wavely",
      room: "Join on Wavely",
    };
    const isLoggedIn = !!window.LuminaFirebase?.profile?.uid;
    if (titleEl) titleEl.textContent = labelMap[target.type] || "Open in Wavely";
    if (badgeEl) badgeEl.textContent = target.display || "Wavely";
    if (descEl) {
      descEl.textContent = isLoggedIn
        ? "Open this link in the installed Wavely app or continue right here on Wavely Web."
        : "Open in the Wavely app if installed, or log in on Wavely Web to open this link automatically.";
    }
    if (webBtn) {
      webBtn.innerHTML = isLoggedIn
        ? '<i class="fa-solid fa-globe"></i> Open on Wavely Web'
        : '<i class="fa-solid fa-right-to-bracket"></i> Log In on Wavely Web';
    }

    if (openAppBtn) {
      openAppBtn.onclick = () => {
        const protoUrl = `web+wavely://${target.type}/${encodeURIComponent(target.val)}`;
        try { window.location.href = protoUrl; } catch (_) {}
        window.LuminaToast?.("Opening Wavely App... If not installed, tap Continue on Web.");
      };
    }
    if (webBtn) {
      webBtn.onclick = () => {
        modal.classList.add("hidden");
        onContinueWeb?.();
      };
    }
    if (cancelBtn) {
      cancelBtn.onclick = () => {
        modal.classList.add("hidden");
        try { sessionStorage.removeItem(PENDING_DL_KEY); } catch (_) {}
      };
    }
    modal.classList.remove("hidden");
  }

  // Capture incoming URL deep-link immediately (even before login!)
  let deepLinkHandled = false;
  const incomingUrlTarget = parseIncomingUrlDeepLink();
  if (incomingUrlTarget) {
    try {
      sessionStorage.setItem(PENDING_DL_KEY, JSON.stringify(incomingUrlTarget));
      const cleanUrl = window.location.origin + window.location.pathname;
      window.history.replaceState({}, document.title, cleanUrl);
    } catch (_) {}

    const isStandalonePwa = window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator?.standalone === true;
    if (!isStandalonePwa) {
      const openPromptNow = () => {
        showDeepLinkLandingModal(incomingUrlTarget, () => {
          const prof = window.LuminaFirebase?.profile;
          if (prof?.uid && !deepLinkHandled) {
            deepLinkHandled = true;
            try { sessionStorage.removeItem(PENDING_DL_KEY); } catch (_) {}
            executeDeepLinkTarget(incomingUrlTarget, prof);
          }
        });
      };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", openPromptNow);
      else openPromptNow();
    }
  }

  window.LuminaFirebase?.onReady?.(async (user, prof) => {
    if (deepLinkHandled || !prof?.uid) return;
    let pending = null;
    try {
      const raw = sessionStorage.getItem(PENDING_DL_KEY);
      if (raw) pending = JSON.parse(raw);
    } catch (_) {}
    if (!pending) return;

    // If user is still looking at the App/Web modal, let their click trigger it; otherwise auto-open!
    const dlModal = document.getElementById("wavely-deeplink-modal");
    if (dlModal && !dlModal.classList.contains("hidden")) return;

    deepLinkHandled = true;
    try { sessionStorage.removeItem(PENDING_DL_KEY); } catch (_) {}
    await executeDeepLinkTarget(pending, prof);
  });
})();
