/* ============================================================
   WAVELY v2.1 — FULL WHATSAPP iOS PARITY MESSAGING ENGINE
   - Fixed DM Names & Official Channel Names (NEVER shows own name or "Chat")
   - Universal Cross-Platform 16kHz Mono WAV Voice Recorder (works on iPhone, Android & PC!)
   - Custom Blob / AudioContext Voice Note Player (bypasses iOS Safari 206 Range errors!)
   - Channel & Group Info Modal: Full Member List + Admin-Only Name/Description/DP Edit
   - Long-Press Message Toolbox, Swipe-Left Message Info, 3-State Ticks, Presence
   - Long-Press Chat Preview (Unread/Archive/Mute/Disappearing/Clear/Delete/Block)
   ============================================================ */

window.LuminaChat = (() => {
  const DEFAULT_COVER = "";
  const STICKERS = ["🔥", "🎉", "❤️", "😂", "👏", "📚", "🏆", "💯", "🧠", "✨", "🚀", "🙌", "😍", "🤯", "💪", "🎓"];
  const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏", "👏"];
  const RECENT_EMOJI_KEY = "lumina_recent_emojis_v1";
  const EMOJI_CATALOG = [
    {
      id: "smileys",
      icon: "😀",
      title: "Smileys & Emotion",
      keywords: "smile happy laugh grin cry sad love kiss wink blush angry devil ghost skull cat face",
      emojis: [
        "😀","😃","😄","😁","😆","🥹","😅","😂","🤣","🥲","☺️","😊","😇","🙂","🙃","😉",
        "😌","😍","🥰","😘","😗","😙","😚","😋","😛","😝","😜","🤪","🤨","🧐","🤓","😎",
        "🥸","🤩","🥳","😏","😒","😞","😔","😟","😕","🙁","☹️","😣","😖","😫","😩","🥺",
        "😢","😭","😤","😠","😡","🤬","🤯","😳","🥵","🥶","😱","😨","😰","😥","😓","🤗",
        "🤔","🫣","🤭","🫢","🫡","🤫","🫠","🤥","😶","🫥","😐","🫤","😑","😬","🙄","😯",
        "😦","😧","😮","😲","🥱","😴","🤤","😪","😵","😵‍💫","🤐","🥴","🤢","🤮","🤧","😷",
        "🤒","🤕","🤑","🤠","😈","👿","👹","👺","🤡","💩","👻","💀","☠️","👽","👾","🤖",
        "🎃","😺","😸","😹","😻","😼","😽","🙀","😿","😾"
      ]
    },
    {
      id: "gestures",
      icon: "👋",
      title: "Gestures & People",
      keywords: "hand wave clap thumbs up down ok peace pray heart hands muscle finger hug dance person",
      emojis: [
        "🫶","🤲","👐","🙌","👏","🤝","👍","👎","👊","✊","🤛","🤜","🤞","✌️","🫰","🤟",
        "🤘","👌","🤌","🤏","👈","👉","👆","👇","☝️","✋","🤚","🖐️","🖖","👋","🤙","🫲",
        "🫱","💪","🙏","✍️","💅","🤳","👀","👁️","👅","👄","🫦","🧠","🫀","🫁","🫂","👶",
        "👧","🧒","👦","👩","🧑","👨","👵","🧓","👴","🙋","🙆","🙅","🤷","🤦","🙇","💃",
        "🕺","🏃","🚶","🧘","👫","👬","👭","💏","💑","👨‍🎓","👩‍🎓","👨‍🏫","👩‍🏫","🧑‍💻"
      ]
    },
    {
      id: "hearts",
      icon: "❤️",
      title: "Hearts & Love",
      keywords: "heart love kiss romance sparkles fire star 100 party red pink blue purple black white",
      emojis: [
        "❤️","🩷","🧡","💛","💚","🩵","💙","💜","🖤","🩶","🤍","🤎","💔","❤️‍🔥","❤️‍🩹","❣️",
        "💕","💞","💓","💗","💖","💘","💝","💟","💋","💌","💐","🌹","🥀","🌷","🌺","🌸",
        "✨","💫","🌟","⭐","🔥","💥","💯","💢","💦","💨","🎉","🎊","🎈","🎁","🎀","🥂"
      ]
    },
    {
      id: "animals",
      icon: "🐶",
      title: "Animals & Nature",
      keywords: "dog cat puppy bear lion tiger monkey bird butterfly flower sun moon earth world rain rainbow",
      emojis: [
        "🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐻‍❄️","🐨","🐯","🦁","🐮","🐷","🐸","🐵",
        "🙈","🙉","🙊","🐔","🐧","🐦","🐤","🦆","🦅","🦉","🦇","🐺","🐗","🐴","🦄","🐝",
        "🦋","🐌","🐞","🐢","🐍","🦎","🦖","🦕","🐙","🦑","🐬","🐳","🐋","🦈","🐊","🐘",
        "🦒","🦓","🐎","🐕","🐈","🐓","🦚","🦜","🦢","🦩","🌿","☘️","🍀","🌱","🌴","🌳",
        "🌵","🌻","🌼","🌾","🌍","🌎","🌏","🌕","🌖","🌗","🌘","🌑","🌙","☀️","🌤️","⛅",
        "🌧️","⛈️","🌩️","❄️","☃️","🌈","🌊","⚡"
      ]
    },
    {
      id: "food",
      icon: "🍕",
      title: "Food & Drink",
      keywords: "food fruit pizza burger cake coffee tea chocolate ice cream drink apple mango rice curry",
      emojis: [
        "🍎","🍐","🍊","🍋","🍌","🍉","🍇","🍓","🫐","🍈","🍒","🍑","🥭","🍍","🥥","🥝",
        "🍅","🥑","🌶️","🌽","🥕","🥔","🍞","🥐","🥖","🧀","🥚","🍳","🥞","🧇","🥓","🥩",
        "🍗","🍖","🌭","🍔","🍟","🍕","🥪","🌮","🌯","🥗","🍝","🍜","🍲","🍛","🍣","🍱",
        "🥟","🍤","🍙","🍚","🍦","🍧","🍨","🍩","🍪","🎂","🍰","🧁","🥧","🍫","🍬","🍭",
        "🍮","🍯","🍼","🥛","☕","🫖","🍵","🧃","🥤","🧋","🍺","🍻","🥂","🍷","🍸","🍹"
      ]
    },
    {
      id: "activities",
      icon: "⚽",
      title: "Activities & Sports",
      keywords: "sport cricket football basketball game trophy medal music guitar movie art party",
      emojis: [
        "⚽","🏀","🏈","⚾","🥎","🎾","🏐","🏉","🏏","🏑","🏓","🏸","🥊","🥋","⛳","⛸️",
        "🎣","🏊","🚴","🏋️","🤸","🏆","🥇","🥈","🥉","🏅","🎖️","🎗️","🎫","🎟️","🎪","🎭",
        "🎨","🎬","🎤","🎧","🎼","🎹","🥁","🎷","🎺","🎸","🎻","🎲","♟️","🎯","🎳","🎮",
        "🎰","🧩"
      ]
    },
    {
      id: "travel",
      icon: "🚗",
      title: "Travel & Places",
      keywords: "car bus train plane rocket ship bike home school beach mountain city sunset night",
      emojis: [
        "🚗","🚕","🚙","🚌","🚎","🏎️","🚓","🚑","🚒","🚐","🚚","🚜","🏍️","🛵","🚲","🛴",
        "🚨","🚔","🚆","🚄","🚅","🚈","✈️","🛫","🛬","🚀","🛸","🚁","⛵","🚤","🚢","⚓",
        "⛽","🚦","🚧","🗺️","🗿","🗽","🗼","🏰","🏯","🏟️","🎡","🎢","🏖️","🏝️","🏜️","🌋",
        "⛰️","🏔️","🏕️","🏠","🏡","🏢","🏫","🏥","🏛️","⛪","🕌","🛕","🌅","🌄","🌆","🌃"
      ]
    },
    {
      id: "objects",
      icon: "📚",
      title: "Objects & Study",
      keywords: "book study notebook pen pencil laptop phone computer clock watch camera bulb money lock key",
      emojis: [
        "⌚","📱","📲","💻","⌨️","🖥️","🖨️","🖱️","💾","💿","📷","📸","📹","🎥","📞","☎️",
        "📺","📻","🎙️","⏰","⏱️","⏲️","🕰️","⏳","🔋","🔌","💡","🔦","🕯️","💸","💵","💰",
        "💳","💎","⚖️","🔧","🔨","🛠️","⚙️","🔗","🧲","🧪","🧫","🧬","🔬","🔭","📡","💉",
        "💊","🩹","🩺","🚪","🛏️","🛋️","🪑","🎁","🎀","🛍️","🎒","🎓","👑","🧢","👓","🕶️",
        "📚","📖","📗","📘","📙","📓","📔","📒","📃","📄","📑","🔖","🏷️","📝","✏️","✒️",
        "🖊️","🖍️","📌","📍","📎","📏","📐","✂️","📁","📂","📅","📆","📊","📈","📉","🔒",
        "🔓","🔑","🗝️","🔔","🔕","📢","📣"
      ]
    },
    {
      id: "symbols",
      icon: "✅",
      title: "Symbols & Flags",
      keywords: "check tick cross warning arrow math plus minus music note question exclamation sri lanka flag",
      emojis: [
        "✅","☑️","✔️","❌","❎","➕","➖","➗","✖️","♾️","‼️","⁉️","❓","❔","❕","❗",
        "〰️","©️","®️","™️","🔴","🟠","🟡","🟢","🔵","🟣","⚫","⚪","🟤","🔺","🔻","🔸",
        "🔹","🔶","🔷","▪️","▫️","◼️","◻️","🔊","🔉","🔈","🔇","🎵","🎶","♻️","⚜️","🔱",
        "🔰","⭕","⚠️","🚫","⛔","🔞","📵","⬆️","↗️","➡️","↘️","⬇️","↙️","⬅️","↖️","↕️",
        "↔️","↩️","↪️","🔄","🔀","🔁","▶️","⏩","⏭️","⏯️","◀️","⏪","⏮️","🔼","🔽","⏸️",
        "⏹️","⏺️","🇱🇰","🇮🇳","🇬🇧","🇺🇸","🇦🇺","🇨🇦","🇯🇵","🇰🇷","🇩🇪","🇫🇷","🇮🇹","🇧🇷",
        "🇦🇪","🇸🇬","🇲🇾","🇵🇰","🇧🇩","🇳🇿","🏁","🚩","🏳️‍🌈"
      ]
    }
  ];
  const ACTIVITY_LABELS = {
    typing: "typing",
    creating_sticker: "creating a sticker",
    choosing_sticker: "choosing a sticker",
    sending_photo: "sending a photo",
    sending_video: "sending a video",
    sending_file: "sending a file",
    recording_voice: "recording a voice message"
  };

  let rooms = {};
  let messagesByRoom = {};
  let usersDirectory = {};
  let discoverableChannels = {};
  let presenceMap = {};
  let blockedUsers = {};
  let statusesList = [];

  let activeRoomId = null;
  let activeStatusId = null;
  let activeStatusQueue = [];
  let activeStatusIdx = 0;
  let statusProgressTimer = null;
  let statusVoiceRecorder = null;
  let favoriteStickers = [];
  let activeStickerTab = "emoji";
  let activeEmojiCategory = "all";
  let emojiSearchQuery = "";
  let recentEmojis = (() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(RECENT_EMOJI_KEY) || "[]");
      return Array.isArray(parsed) ? parsed.slice(0, 24) : [];
    } catch { return []; }
  })();
  let chatActivityByRoom = {};
  let myActiveActivity = null; // { roomId, action, ref }
  let myActivityExpireTimer = null;
  let myActivityHeartbeatTimer = null;
  let activitySweepTimer = null;
  let presenceUiRefreshTimer = null;
  let lastActivityWriteAt = 0;
  let pendingMediaFiles = [];
  let pendingMediaMode = "media"; // "media" | "sticker"
  let pendingMediaQuality = "high"; // "standard" | "high"
  let pendingTrimStart = 0;
  let pendingTrimEnd = 0;
  let pendingTrimDuration = 0;
  let pendingTrimObjectUrl = null;
  let failedUploadsByRoom = {};
  let contextFavStickerUrl = null;
  let liveNotifTimer = null;
  let editingRoomId = null;
  let contextMsg = null;
  let contextRoomId = null;
  let forwardMsg = null;
  let replyingTo = null;
  let currentFilter = "all";
  let uiBound = false;
  let listenersAttached = false;

  // Custom WAV Voice Recorder state
  let isRecordingWav = false;
  let wavAudioCtx = null;
  let wavStream = null;
  let wavProcessor = null;
  let wavSource = null;
  let wavSamples = [];
  let wavSampleRate = 16000;

  // Custom Audio Player state
  let activeAudioEl = null;
  let activePlayBtn = null;
  let activeBlobCache = {};

  let currentAccountUid = null;
  let accountSwitchEpoch = 0;
  let roomMsgRefs = {};

  let mutedRooms = {};
  let archivedRooms = {};
  let hiddenRooms = {};

  function getHiddenUserUidsSet() {
    const set = new Set();
    Object.keys(hiddenRooms || {}).forEach((rid) => {
      if (!hiddenRooms[rid]) return;
      const r = rooms[rid];
      if (r) {
        const other = getOtherUserIdInDM(r);
        if (other) set.add(other);
      } else if (String(rid).startsWith("dm_")) {
        const meUid = window.LuminaFirebase?.profile?.uid || "";
        const parts = String(rid).slice(3).split("_");
        parts.forEach((p) => { if (p && p !== meUid && p !== "self") set.add(p); });
      }
    });
    return set;
  }


  if (!window._wavelyLowDataClickBound) {
    window._wavelyLowDataClickBound = true;
    window._wavelyManualMediaLoaded = window._wavelyManualMediaLoaded || {};
    document.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ld-load-msg]");
      if (!btn) return;
      const mid = btn.dataset.ldLoadMsg;
      const url = btn.dataset.ldUrl;
      if (!mid || !url) return;
      window._wavelyManualMediaLoaded[mid] = true;
      const wrap = document.createElement("div");
      wrap.className = "wavely-media-card";
      wrap.dataset.openPhotoMsg = mid;
      wrap.innerHTML = `<img src="${url}" class="clickable-zoom" alt="Photo" />`;
      btn.replaceWith(wrap);
    });
  }

  function isSavedMessagesRoom(roomId, roomObj) {
    const r = roomObj || rooms[roomId];
    const myUid = window.LuminaFirebase?.profile?.uid || "";
    const rid = String(roomId || "").toLowerCase();
    const nm = String(r?.name || "").trim().toLowerCase();
    if (r?.type === "self") return true;
    if (rid.endsWith("_self") || rid.startsWith("self_")) return true;
    if (nm === "saved messages" || nm === "my notes" || nm === "my notes (you)") return true;
    if (r && r.members && myUid) {
      const activeMembers = Array.isArray(r.members)
        ? r.members.filter(Boolean)
        : Object.keys(r.members).filter((k) => r.members[k]);
      if (activeMembers.length === 1 && activeMembers[0] === myUid) return true;
    }
    return false;
  }

  function showWavelyHidingPopup(onDone) {
    const ov = document.getElementById("wavely-hiding-popup");
    const sp = document.getElementById("wavely-hiding-spinner");
    const chk = document.getElementById("wavely-hiding-check");
    const txt = document.getElementById("wavely-hiding-text");
    if (!ov || !sp || !chk || !txt) {
      if (typeof onDone === "function") onDone();
      return;
    }
    sp.classList.remove("hidden");
    chk.classList.add("hidden");
    txt.textContent = "Hiding chat...";
    ov.classList.remove("hidden");
    setTimeout(() => {
      sp.classList.add("hidden");
      chk.classList.remove("hidden");
      txt.textContent = "Chat Hidden Successfully";
      setTimeout(() => {
        ov.classList.add("hidden");
        if (typeof onDone === "function") onDone();
      }, 1050);
    }, 1000);
  }

  function saveHiddenRoomsState() {
    // Safety net: Saved Messages / My Notes can NEVER be hidden
    Object.keys(hiddenRooms || {}).forEach((rid) => {
      if (isSavedMessagesRoom(rid)) delete hiddenRooms[rid];
    });
    try { localStorage.setItem(lsKey("wavely_hidden_rooms_v56"), JSON.stringify(hiddenRooms)); } catch (_) {}
    const uid = window.LuminaFirebase?.profile?.uid;
    if (uid && window.LuminaFirebase?.db) {
      window.LuminaFirebase.db.ref(`users/${uid}/hiddenRooms`).set(hiddenRooms).catch(() => {});
    }
  }

  window.WavelyHideRoomWithAnimation = function (rId) {
    if (!rId || isSavedMessagesRoom(rId)) return;
    hiddenRooms[rId] = true;
    saveHiddenRoomsState();
    renderChatList();
    renderStatusFeed();
    showWavelyHidingPopup();
  };

  function renderSecretChatsList() {
    const listEl = document.getElementById("wavely-secret-list");
    if (!listEl) return;
    const secretItems = Object.values(rooms || {}).filter((r) => r && r.id && !deletedRooms[r.id] && !!hiddenRooms[r.id]);
    if (!secretItems.length) {
      listEl.innerHTML = `<div style="text-align:center;padding:48px 20px;color:rgba(203,213,225,0.72);font-size:0.88rem;line-height:1.6;">
        <i class="fa-solid fa-user-secret" style="font-size:2rem;color:var(--accent);margin-bottom:10px;display:block;"></i>
        No Secret Chats yet.<br/>Long-press any chat in Messages and tap <strong>Hide to Secret Chats</strong> to move it here invisibly.
      </div>`;
      return;
    }
    listEl.innerHTML = secretItems.map((r) => {
      const disp = getRoomDisplayInfo(r);
      const unread = getUnreadCount(r.id);
      const preview = r.lastMessage || "Tap to open secret chat";
      return `
        <div class="wavely-secret-row" data-secret-open-room="${escapeHtml(r.id)}">
          <img src="${escapeHtml(disp?.dp || "./assets/wavely-logo.png")}" alt="" />
          <div class="wavely-secret-row-meta">
            <div class="wavely-secret-row-name">${escapeHtml(disp?.name || "Secret Chat")}</div>
            <div class="wavely-secret-row-sub">${escapeHtml(preview)}</div>
          </div>
          ${unread > 0 ? `<span class="wavely-arch-badge">${unread}</span>` : ""}
          <button type="button" class="btn-glass" data-secret-unhide-room="${escapeHtml(r.id)}" style="padding:6px 10px;font-size:0.74rem;white-space:nowrap;">Unhide</button>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-secret-open-room]").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.closest("[data-secret-unhide-room]")) return;
        const rid = row.dataset.secretOpenRoom;
        document.getElementById("wavely-secret-chats-screen")?.classList.add("hidden");
        openRoom(rid);
      });
    });
    listEl.querySelectorAll("[data-secret-unhide-room]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const rid = btn.dataset.secretUnhideRoom;
        delete hiddenRooms[rid];
        saveHiddenRoomsState();
        renderSecretChatsList();
        renderChatList();
        renderStatusFeed();
        window.LuminaToast?.("Chat moved back to Messages!");
      });
    });
  }

  function playSecretPinDustAnimation(pinText, onDone) {
    try {
      const existing = document.getElementById("wavely-pin-dust-stage");
      if (existing) existing.remove();
      const stage = document.createElement("div");
      stage.id = "wavely-pin-dust-stage";
      stage.className = "wavely-pin-dust-stage";
      const codeEl = document.createElement("div");
      codeEl.className = "wavely-pin-dust-code";
      codeEl.textContent = String(pinText || "");
      stage.appendChild(codeEl);

      const colors = ["#00e5a8", "#38bdf8", "#e2e8f0", "#7dd3fc", "#ffffff"];
      for (let i = 0; i < 30; i++) {
        const p = document.createElement("span");
        p.className = "wavely-dust-particle";
        const angle = (Math.PI * 2 * i) / 30 + (Math.random() - 0.5) * 0.5;
        const dist = 42 + Math.random() * 95;
        const dx = Math.cos(angle) * dist;
        const dy = Math.sin(angle) * dist - (18 + Math.random() * 32);
        const sz = 3 + Math.random() * 4.5;
        p.style.width = `${sz}px`;
        p.style.height = `${sz}px`;
        p.style.background = colors[i % colors.length];
        p.style.setProperty("--dx", `${dx.toFixed(1)}px`);
        p.style.setProperty("--dy", `${dy.toFixed(1)}px`);
        p.style.animationDelay = `${(Math.random() * 0.14).toFixed(2)}s`;
        stage.appendChild(p);
      }
      document.body.appendChild(stage);
      setTimeout(() => {
        try { stage.remove(); } catch (_) {}
        if (typeof onDone === "function") onDone();
      }, 620);
    } catch (_) {
      if (typeof onDone === "function") onDone();
    }
  }

  function openFullScreenSecretChats() {
    const scr = document.getElementById("wavely-secret-chats-screen");
    const splash = document.getElementById("wavely-secret-splash");
    const main = document.getElementById("wavely-secret-main");
    if (!scr || !splash || !main) return;
    window.WavelyPushBackLayer?.("secret-chats");
    scr.classList.remove("hidden");
    splash.classList.remove("hidden");
    main.classList.add("hidden");
    setTimeout(() => {
      renderSecretChatsList();
      splash.classList.add("hidden");
      main.classList.remove("hidden");
    }, 1700);
  }
  let pinnedRooms = [];
  let myContacts = {};
  let activeNewChatTab = "my";
  let statusPreloadCache = new Map();
  let saveContactTargetUser = null;
  const DEFAULT_PINNED_ROOMS = [];
  const MAX_USER_PINNED_CHATS = 5;
  let deletedRooms = {};
  let clearedAtByRoom = {};
  let hiddenMsgIds = {};
  let manualUnreadRooms = {};
  let lastReadByRoom = {};
  const sessionUnreadAnchorByRoom = {};

  let mentionQueryStart = -1;
  let initializedAt = Date.now();
  let notifiedMsgIds = new Set();

  function lsKey(base) {
    return `${base}_${currentAccountUid || "anon"}`;
  }

  function loadScopedLocalState(uid) {
    currentAccountUid = uid || "anon";
    const readJson = (k, fallback) => {
      try { return JSON.parse(localStorage.getItem(`${k}_${currentAccountUid}`) || fallback); }
      catch { return JSON.parse(fallback); }
    };
    mutedRooms = readJson("lumina_muted_rooms", "{}");
    archivedRooms = readJson("lumina_archived_rooms", "{}");
    hiddenRooms = readJson("wavely_hidden_rooms_v56", "{}");
    const _hUid = window.LuminaFirebase?.profile?.uid;
    if (_hUid && window.LuminaFirebase?.db) { window.LuminaFirebase.db.ref(`users/${_hUid}/hiddenRooms`).once("value").then((s) => { if (s.val()) { hiddenRooms = s.val(); try { localStorage.setItem(lsKey("wavely_hidden_rooms_v56"), JSON.stringify(hiddenRooms)); } catch(_){} renderChatList(); renderStatusFeed(); } }).catch(() => {}); }
    const rawPinned = readJson("lumina_pinned_chats", "[]");
    pinnedRooms = Array.isArray(rawPinned) ? rawPinned.slice(0, MAX_USER_PINNED_CHATS) : [];
    try { myContacts = JSON.parse(localStorage.getItem(lsKey("lumina_my_contacts")) || "{}"); } catch { myContacts = {}; }
    deletedRooms = readJson("lumina_deleted_rooms", "{}");
    clearedAtByRoom = readJson("lumina_cleared_at", "{}");
    hiddenMsgIds = readJson("lumina_hidden_msgs", "{}");
    manualUnreadRooms = readJson("lumina_manual_unread", "{}");
    lastReadByRoom = readJson("lumina_last_read", "{}");
    favoriteStickers = readJson("lumina_fav_stickers", "[]");

    // Instant 0ms hydration of cached rooms & older chat messages
    const cachedRooms = readJson("lumina_rooms_cache", "{}");
    const cachedMsgs = readJson("lumina_msg_cache", "{}");
    Object.entries(cachedRooms).forEach(([id, r]) => {
      if (isUserAllowedInRoom(r, currentAccountUid)) {
        rooms[id] = { ...rooms[id], ...r, id };
      }
    });
    Object.entries(cachedMsgs).forEach(([id, list]) => {
      if (Array.isArray(list) && rooms[id]) {
        messagesByRoom[id] = list;
      }
    });
  }

  let cacheSaveTimer = null;
  function scheduleCacheSave() {
    if (currentAccountUid) {
      try { localStorage.setItem(`wavely_instant_acct_${currentAccountUid}`, JSON.stringify({ rooms, messagesByRoom: {}, myContacts })); } catch (_) {}
    }
    if (!currentAccountUid) return;
    if (cacheSaveTimer) return;
    cacheSaveTimer = setTimeout(() => {
      cacheSaveTimer = null;
      try {
        localStorage.setItem(lsKey("lumina_rooms_cache"), JSON.stringify(rooms));
        const slimMsgs = {};
        Object.entries(messagesByRoom).forEach(([rid, list]) => {
          if (!rooms[rid] || !Array.isArray(list)) return;
          slimMsgs[rid] = list.slice(-50).map((m) => {
            const copy = { ...m };
            // Avoid blowing localStorage quota with huge base64 strings
            if (copy.attachmentUrl && copy.attachmentUrl.startsWith("data:") && copy.attachmentUrl.length > 60000) delete copy.attachmentUrl;
            if (copy.audioUrl && copy.audioUrl.startsWith("data:") && copy.audioUrl.length > 60000) delete copy.audioUrl;
            return copy;
          });
        });
        localStorage.setItem(lsKey("lumina_msg_cache"), JSON.stringify(slimMsgs));
      } catch {}
    }, 300);
  }

  function isSuperAdmin(profile) {
    return !!window.LuminaFirebase?.isSuperAdmin?.(profile || window.LuminaFirebase?.profile);
  }

  function isRoomAdmin(room, profile) {
    const p = profile || window.LuminaFirebase?.profile;
    if (!room || !p) return false;
    const isChannel = room.type === "channel";
    if (isChannel) {
      if (!p.uid) return false;
      return room.createdBy === p.uid || !!(room.admins && room.admins[p.uid] === true);
    }
    if (room.type === "group") {
      return room.createdBy === p.uid || !!(room.admins && p.uid && room.admins[p.uid] === true);
    }
    return isSuperAdmin(p);
  }

  function getStrictDmRoomId(uid1, uid2) {
    if (!uid1 || !uid2) return null;
    if (uid1 === uid2) return `dm_${uid1}_self`;
    return ["dm", ...[uid1, uid2].sort()].join("_");
  }

  function isDmRoom(room, roomId) {
    if (room?.type === "group" || room?.type === "channel") return false;
    const id = roomId || room?.id || "";
    return room?.type === "dm" || id.startsWith("dm_");
  }

  function isUserAllowedInRoom(room, uid) {
    if (!room || !uid) return false;
    const id = room.id || "";
    if (id === "lumina_edu_lk" || id === "lumina_note_sharing") return false;
    if (id === `dm_${uid}_self`) return true;
    const membersArr = Array.isArray(room.members)
      ? room.members
      : (room.members && typeof room.members === "object" ? Object.keys(room.members) : []);
    if (room.type === "channel") {
      return room.createdBy === uid || !!(room.admins && room.admins[uid] === true) || membersArr.includes(uid);
    }
    if (isDmRoom(room, id)) {
      if (id.endsWith("_self")) return id === `dm_${uid}_self`;
      // 100% strict DM isolation: uid MUST be an exact participant segment in dm_<uid1>_<uid2> AND in members if present
      if (id.startsWith("dm_")) {
        const parts = id.slice(3).split("_");
        const exactInId = parts.length === 2 && (parts[0] === uid || parts[1] === uid);
        if (!exactInId) return false;
        return !membersArr.length || membersArr.includes(uid);
      }
      return membersArr.includes(uid);
    }
    return membersArr.includes(uid);
  }

  function init(profile) {
    if (listenersAttached || (currentAccountUid && profile?.uid && currentAccountUid !== profile.uid)) {
      if (!uiBound) {
        bindUI();
        renderStickerGrid();
        renderQuickReactionBar();
        uiBound = true;
      }
      resetForAccount(profile);
      return;
    }
    initializedAt = Date.now();
    seedDefaultData(profile);
    loadScopedLocalState(profile?.uid);
    if (!uiBound) {
      bindUI();
      renderStickerGrid();
      renderQuickReactionBar();
      uiBound = true;
    }
    renderChatList();
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      attachFirebaseListeners();
    } else {
      renderStatusFeed();
    }
  }

  function detachAllFirebaseListeners() {
    if (!window.LuminaFirebase.isLive || !window.LuminaFirebase.db) return;
    const db = window.LuminaFirebase.db;
    try { db.ref("users").off(); } catch {}
    try { db.ref("presence").off(); } catch {}
    try { db.ref("chatActivity").off(); } catch {}
    try { db.ref("rooms").off(); } catch {}
    if (activitySweepTimer) { clearInterval(activitySweepTimer); activitySweepTimer = null; }
    if (presenceUiRefreshTimer) { clearInterval(presenceUiRefreshTimer); presenceUiRefreshTimer = null; }
    try { db.ref("statuses").off(); } catch {}
    if (currentAccountUid) {
      try { db.ref(`blocks/${currentAccountUid}`).off(); } catch {}
      try { db.ref(`userReadState/${currentAccountUid}`).off(); } catch {}
      try { db.ref(`userFavoriteStickers/${currentAccountUid}`).off(); } catch {}
      try { db.ref(`contacts/${currentAccountUid}`).off(); } catch {}
      try { db.ref(`userRooms/${currentAccountUid}`).off(); } catch {}
    }
    Object.values(roomMsgRefs).forEach((ref) => {
      try { ref.off(); } catch {}
    });
    roomMsgRefs = {};
    listenersAttached = false;
  }

  function resetForAccount(profile) {
    if (cacheSaveTimer) { clearTimeout(cacheSaveTimer); cacheSaveTimer = null; }
    accountSwitchEpoch += 1;
    const myEpoch = accountSwitchEpoch;
    closeStatusViewerClean();
    clearMyChatActivity();
    closeRoom();
    stopAllChatMedia();
    detachAllFirebaseListeners();
    chatActivityByRoom = {};
    rooms = {};
    messagesByRoom = {};
    blockedUsers = {};
    deletedRooms = {};
    archivedRooms = {};
    hiddenRooms = {};
    pinnedRooms = [];
    mutedRooms = {};
    lastReadByRoom = {};
    favoriteStickers = [];
    myContacts = {};
    statusesList = [];
    activeRoomId = null;
    currentFilter = "all";
    const searchInputEl = document.getElementById("chat-search-input");
    if (searchInputEl) searchInputEl.value = "";
    document.querySelectorAll("[data-chat-filter]").forEach((b) => {
      b.classList.toggle("active", (b.dataset.chatFilter || "").toLowerCase() === "all");
    });
    notifiedMsgIds = new Set();
    initializedAt = Date.now();

    const msgBox = document.getElementById("chat-messages-list");
    if (msgBox) msgBox.innerHTML = "";
    const listBox = document.getElementById("chat-list-container") || document.getElementById("chat-list");
    if (listBox) listBox.innerHTML = "";

    if (!profile?.uid) {
      currentAccountUid = null;
      renderStatusFeed();
      updateGlobalUnreadBadge();
      return;
    }

    window.LuminaFirebase.profile = profile;
    seedDefaultData(profile);
    loadScopedLocalState(profile.uid);

    // Millisecond Instant Account Switch: hydrate cached rooms, last messages, contacts & directory in <5ms!
    currentAccountUid = profile.uid;
    try {
      const snapRaw = localStorage.getItem(`wavely_instant_acct_${profile.uid}`);
      if (snapRaw) {
        const snap = JSON.parse(snapRaw);
        if (snap.usersDirectory && typeof snap.usersDirectory === "object") {
          usersDirectory = { ...usersDirectory, ...snap.usersDirectory };
        }
        if (snap.rooms && typeof snap.rooms === "object") rooms = snap.rooms;
        if (snap.messagesByRoom && typeof snap.messagesByRoom === "object") messagesByRoom = snap.messagesByRoom;
        if (snap.myContacts && typeof snap.myContacts === "object") myContacts = snap.myContacts;
      }
    } catch (_) {}

    renderStickerGrid();
    renderChatList();
    renderStatusFeed();
    updateGlobalUnreadBadge();
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      attachFirebaseListeners();
      // Fast parallel one-shot sync so fresh rooms for the switched account appear immediately!
      const db = window.LuminaFirebase.db;
      const targetUid = profile.uid;
      Promise.all([
        db.ref("rooms").once("value"),
        db.ref(`userContacts/${targetUid}`).once("value")
      ]).then(([rSnap, cSnap]) => {
        if (myEpoch !== accountSwitchEpoch || currentAccountUid !== targetUid) return;
        const rawC = cSnap.val();
        if (rawC && typeof rawC === "object") myContacts = rawC;
        const allRooms = rSnap.val() || {};
        const nextRooms = {};
        Object.entries(allRooms).forEach(([rid, r]) => {
          if (!r || rid === "lumina_edu_lk" || rid === "lumina_note_sharing") return;
          const isDm = r.type === "dm" || rid.startsWith("dm_");
          const membersObj = r.members || {};
          const isMem = Array.isArray(membersObj) ? membersObj.includes(targetUid) : !!membersObj[targetUid];
          const inDmId = isDm && rid.includes(targetUid);
          if (isMem || inDmId) nextRooms[rid] = { ...r, id: rid };
        });
        rooms = nextRooms;
        renderChatList();
        updateGlobalUnreadBadge();
        persistInstantAccountSnapshot(targetUid);
      }).catch(() => {});
    }
  }

  
  let _snapSaveTimer = null;
  function persistInstantAccountSnapshot(uidOverride) {
    const uid = uidOverride || window.LuminaFirebase?.profile?.uid;
    if (!uid) return;
    clearTimeout(_snapSaveTimer);
    _snapSaveTimer = setTimeout(() => {
      try {
        const compactMsgs = {};
        Object.entries(messagesByRoom || {}).forEach(([rid, arr]) => {
          if (!Array.isArray(arr) || !arr.length) return;
          compactMsgs[rid] = arr.slice(-5).map((m) => ({
            id: m.id,
            senderId: m.senderId,
            senderName: m.senderName,
            text: String(m.text || "").slice(0, 160),
            ts: m.ts,
            type: m.type,
            deliveredAt: m.deliveredAt,
            seenAt: m.seenAt,
            deletedForEveryone: !!m.deletedForEveryone,
            isSticker: !!m.isSticker,
            audioUrl: m.audioUrl ? "1" : "",
            attachmentName: m.attachmentName || "",
          }));
        });
        const compactUsers = {};
        Object.entries(usersDirectory || {}).forEach(([u, obj]) => {
          if (!obj) return;
          compactUsers[u] = {
            uid: u,
            name: obj.name || "",
            username: obj.username || "",
            dp: (obj.dp && !String(obj.dp).startsWith("data:")) ? obj.dp : "",
            online: !!obj.online,
            lastSeen: obj.lastSeen || 0,
          };
        });
        localStorage.setItem(`wavely_instant_acct_${uid}`, JSON.stringify({
          rooms,
          messagesByRoom: compactMsgs,
          myContacts,
          usersDirectory: compactUsers,
        }));
      } catch (_) {}
    }, 350);
  }

  function seedDefaultData(profile) {
    if (profile?.uid) usersDirectory[profile.uid] = profile;
    rooms = {};
    messagesByRoom = {};
  }

  // Always resolves the RIGHT name & DP for DMs (never shows your own name!) and channels (never shows "Chat"!)
  function isUserFindableByUsername(u) {
    if (!u) return false;
    const pref = String(u.usernameDiscoverability || u.privacy?.usernameDiscoverability || "everyone").toLowerCase();
    return pref !== "nobody";
  }

  function getContactDisplayName(uid, fallbackName) {
    if (!uid) return fallbackName || "Wavely User";
    const c = myContacts && myContacts[uid];
    if (c && c.alias && c.alias.trim()) return c.alias.trim();
    const u = usersDirectory[uid];
    return (u && u.name) || fallbackName || "Wavely User";
  }

  async function findUserByPhone(rawPhone) {
    const cleanDigits = String(rawPhone || "").replace(/\D/g, "");
    if (cleanDigits.length < 7) return null;
    const tail9 = cleanDigits.slice(-9);
    const myUid = window.LuminaFirebase?.profile?.uid || "";
    const matchUser = (u) => {
      if (!u || !u.uid || u.uid === myUid || u.uid === "u_admin") return false;
      const d = String(u.phone || "").replace(/\D/g, "");
      if (!d) return false;
      return d === cleanDigits || (tail9.length >= 9 && d.slice(-9) === tail9) || d.endsWith(cleanDigits);
    };
    const localHit = Object.values(usersDirectory || {}).find(matchUser);
    if (localHit) return localHit;
    const db = window.LuminaFirebase?.db;
    if (!db) return null;
    try {
      const snap = await db.ref("users").once("value");
      const allU = snap.val() || {};
      for (const [uid, u] of Object.entries(allU)) {
        const candidate = { ...u, uid };
        if (matchUser(candidate)) {
          usersDirectory[uid] = candidate;
          return candidate;
        }
      }
    } catch (_) {}
    return null;
  }

  function openSaveContactModal(user) {
    if (!user || !user.uid) return;
    saveContactTargetUser = user;
    const modal = document.getElementById("save-contact-modal");
    const existing = myContacts[user.uid];
    document.getElementById("save-contact-title").textContent = existing ? "Edit Contact" : "Save Contact";
    document.getElementById("sc-avatar").src = user.dp || "./assets/wavely-logo.png";
    document.getElementById("sc-orig-name").textContent = user.name || "Wavely User";
    document.getElementById("sc-orig-handle").textContent = `@${user.username || "student"}`;
    const input = document.getElementById("sc-alias-input");
    input.value = existing?.alias || user.name || "";
    const removeBtn = document.getElementById("sc-remove-btn");
    removeBtn?.classList.toggle("hidden", !existing);
    modal?.classList.remove("hidden");
    setTimeout(() => { input.focus(); input.select(); }, 90);
  }

  function bindSaveContactModal() {
    if (window._luminaSaveContactBound) return;
    window._luminaSaveContactBound = true;
    const modal = document.getElementById("save-contact-modal");
    document.getElementById("close-save-contact-modal")?.addEventListener("click", () => modal?.classList.add("hidden"));
    document.getElementById("sc-save-btn")?.addEventListener("click", async () => {
      if (!saveContactTargetUser?.uid) return;
      const uid = saveContactTargetUser.uid;
      const alias = (document.getElementById("sc-alias-input")?.value || "").trim() || saveContactTargetUser.name || "Wavely Contact";
      const entry = { alias, savedAt: Date.now() };
      myContacts[uid] = entry;
      localStorage.setItem(lsKey("lumina_my_contacts"), JSON.stringify(myContacts));
      const myUid = window.LuminaFirebase.profile?.uid;
      if (myUid && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref(`contacts/${myUid}/${uid}`).set(entry).catch(() => {});
      }
      modal?.classList.add("hidden");
      renderChatList();
      renderNewChatUsersList();
      renderStatusFeed();
      if (activeRoomId) refreshActiveRoomHeader();
      const popupName = document.getElementById("popup-user-name");
      if (popupName && !document.getElementById("user-profile-modal")?.classList.contains("hidden")) {
        popupName.textContent = alias;
      }
      const contactBtn = document.getElementById("popup-add-contact-btn");
      if (contactBtn && !document.getElementById("user-profile-modal")?.classList.contains("hidden")) {
        contactBtn.innerHTML = `<i class="fa-solid fa-pen"></i> Edit Contact`;
      }
      const rpName = document.getElementById("nl-rp-name");
      if (rpName && !document.getElementById("nl-rich-profile-modal")?.classList.contains("hidden")) {
        rpName.textContent = alias;
      }
      const rpEditBtn = document.getElementById("nl-rp-edit-contact-btn");
      if (rpEditBtn && !document.getElementById("nl-rich-profile-modal")?.classList.contains("hidden")) {
        rpEditBtn.innerHTML = `<i class="fa-solid fa-pen"></i> Edit`;
      }
      // Save directly to user's phone contacts via native .vcf vCard when phone number is available
      const phoneToSave = String(saveContactTargetUser.phone || usersDirectory[uid]?.phone || "").trim();
      if (phoneToSave) {
        try {
          const safeFn = alias.replace(/[\r\n;]/g, " ");
          const safeTel = phoneToSave.replace(/[^\d+]/g, "");
          const vcf = [
            "BEGIN:VCARD",
            "VERSION:3.0",
            `FN:${safeFn}`,
            `N:;${safeFn};;;`,
            `TEL;TYPE=CELL:${safeTel}`,
            `NOTE:Saved from Wavely`,
            "END:VCARD"
          ].join("\r\n");
          const blob = new Blob([vcf], { type: "text/vcard;charset=utf-8" });
          const vUrl = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = vUrl;
          a.download = `${safeFn.replace(/[^a-zA-Z0-9_-]/g, "_") || "Wavely_Contact"}.vcf`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(vUrl), 4000);
        } catch (_) {}
      }
      window.LuminaToast?.(phoneToSave ? `Saved "${alias}" & exported to Phone Contacts!` : `Saved as "${alias}"!`);
    });
    document.getElementById("sc-remove-btn")?.addEventListener("click", async () => {
      if (!saveContactTargetUser?.uid) return;
      const uid = saveContactTargetUser.uid;
      delete myContacts[uid];
      localStorage.setItem(lsKey("lumina_my_contacts"), JSON.stringify(myContacts));
      const myUid = window.LuminaFirebase.profile?.uid;
      if (myUid && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref(`contacts/${myUid}/${uid}`).remove().catch(() => {});
      }
      modal?.classList.add("hidden");
      renderChatList();
      renderNewChatUsersList();
      renderStatusFeed();
      if (activeRoomId) refreshActiveRoomHeader();
      window.LuminaToast?.("Removed from My Contacts.");
    });
  }

  function getRoomDisplayInfo(room) {
    if (!room) return { name: "Chat", dp: "./assets/wavely-logo.png" };
    const myUid = window.LuminaFirebase.profile?.uid;
    if (isDmRoom(room, room.id) && myUid) {
      if (room.id === `dm_${myUid}_self` || ((room.members || []).length === 1 && room.members[0] === myUid)) {
        return { name: "My Notes (You)", dp: window.WavelyAvatar ? window.WavelyAvatar(window.LuminaFirebase.profile?.dp, window.LuminaFirebase.profile?.name || "You", myUid) : "./assets/wavely-logo.png" };
      }
      const otherUid = getOtherUserIdInDM(room);
      if (otherUid) {
        const u = usersDirectory[otherUid];
        const lastPeerMsg = (messagesByRoom[room.id] || []).slice().reverse().find((m) => m && m.senderId === otherUid && m.senderName);
        const fallbackName = room.memberNames?.[otherUid] || lastPeerMsg?.senderName || (room.name && room.name !== window.LuminaFirebase.profile?.name ? room.name : "Wavely User");
        const fallbackDp = room.memberDps?.[otherUid] || "./assets/wavely-logo.png";
        return {
          name: getContactDisplayName(otherUid, (u && u.name) || fallbackName || "Wavely Member"),
          dp: window.WavelyAvatar ? window.WavelyAvatar((u && u.dp) || fallbackDp, (u && u.name) || fallbackName, otherUid) : ((u && u.dp) || fallbackDp)
        };
      }
    }
    return { name: room.name || "Group", dp: room.dp || "./assets/wavely-logo.png" };
  }

  function ensureRoomMessageListener(roomId, forceReattach = false) {
    if (!roomId) return;
    if (roomMsgRefs[roomId]) {
      if (!forceReattach) return;
      try { roomMsgRefs[roomId].off(); } catch (_) {}
      delete roomMsgRefs[roomId];
    }
    const db = window.LuminaFirebase.db;
    const myUid = window.LuminaFirebase.profile?.uid;
    if (!db || !myUid) return;
    const room = rooms[roomId];
    if (!isUserAllowedInRoom(room, myUid)) return;

    const ref = db.ref(`messages/${roomId}`).limitToLast(150);
    roomMsgRefs[roomId] = ref;

    ref.on("value", (snap) => {
      const activeUid = window.LuminaFirebase.profile?.uid;
      if (!activeUid || activeUid !== myUid) return;
      const curRoom = rooms[roomId];
      if (!isUserAllowedInRoom(curRoom, activeUid)) return;

      const msgsObj = snap.val() || {};
      const prevLen = (messagesByRoom[roomId] || []).length;
      const isPushKey = (k) => typeof k === "string" && k.startsWith("-") && k.length >= 16;
      const compareChrono = (a, b) => {
        if (isPushKey(a.id) && isPushKey(b.id)) {
          return a.id < b.id ? -1 : (a.id > b.id ? 1 : 0);
        }
        return (a.ts || 0) - (b.ts || 0);
      };
      const serverList = Object.entries(msgsObj)
        .map(([id, m]) => ({ ...m, id }))
        .sort(compareChrono);

      // Keep any in-flight optimistic media/text uploads not yet echoed from server
      const serverIds = new Set(serverList.map((m) => m.id));
      const pendingLocal = (messagesByRoom[roomId] || []).filter((m) => m._optimistic && !serverIds.has(m.id));
      const list = [...serverList, ...pendingLocal].sort(compareChrono);
      messagesByRoom[roomId] = list;
      scheduleCacheSave();

      // Mark per-member deliveredBy / seenBy (plus legacy deliveredAt / seenAt) strictly for this room
      const nowReceiptTs = Date.now();
      serverList.forEach((m) => {
        if (!m.senderId || m.senderId === activeUid) return;
        const alreadyDeliveredMe = !!(m.deliveredBy && m.deliveredBy[activeUid]);
        const alreadySeenMe = !!(m.seenBy && m.seenBy[activeUid]);
        const shouldMarkSeen = activeRoomId === roomId && shouldSendReadReceipts() && !alreadySeenMe;
        if (!alreadyDeliveredMe || shouldMarkSeen || !m.deliveredAt || (activeRoomId === roomId && shouldSendReadReceipts() && !m.seenAt)) {
          const rUpdates = {};
          if (!alreadyDeliveredMe) rUpdates[`deliveredBy/${activeUid}`] = nowReceiptTs;
          if (!m.deliveredAt) rUpdates.deliveredAt = nowReceiptTs;
          if (shouldMarkSeen) {
            rUpdates[`seenBy/${activeUid}`] = nowReceiptTs;
            rUpdates[`deliveredBy/${activeUid}`] = (m.deliveredBy && m.deliveredBy[activeUid]) || nowReceiptTs;
            if (!m.seenAt) rUpdates.seenAt = nowReceiptTs;
          }
          if (Object.keys(rUpdates).length) {
            db.ref(`messages/${roomId}/${m.id}`).update(rUpdates).catch(() => {});
          }
        }
      });

      const myHandle = (window.LuminaFirebase.profile?.username || "").toLowerCase();
      const latest = serverList[serverList.length - 1];
      if (latest && latest.ts > initializedAt && latest.senderId !== activeUid && !notifiedMsgIds.has(latest.id)) {
        notifiedMsgIds.add(latest.id);
        if (!blockedUsers[latest.senderId]) {
          delete deletedRooms[roomId];
          localStorage.setItem(lsKey("lumina_deleted_rooms"), JSON.stringify(deletedRooms));
          if (hiddenRooms[roomId]) return;
          const isMentioned = (latest.mentions || []).some((h) => h.toLowerCase() === myHandle);
          const isMuted = !!mutedRooms[roomId];
          if ((!isMuted || isMentioned) && (document.hidden || activeRoomId !== roomId)) {
            showIncomingNotification(roomId, latest, isMentioned);
          }
        }
      }

      // Catch-up for offline/returning accounts: surface unread chats received while offline
      const lastReadTs = lastReadByRoom[roomId] || 0;
      const offlineUnread = serverList.filter((m) => (m.ts || 0) > lastReadTs && m.senderId && m.senderId !== activeUid && !blockedUsers[m.senderId]);
      if (offlineUnread.length > 0) {
        if (deletedRooms[roomId]) {
          delete deletedRooms[roomId];
          localStorage.setItem(lsKey("lumina_deleted_rooms"), JSON.stringify(deletedRooms));
        }
        const badge = document.getElementById("notif-badge");
        if (badge) badge.classList.remove("hidden");
        if (!window._luminaOfflineToastShown) {
          window._luminaOfflineToastShown = true;
          setTimeout(() => {
            const totalMissed = getUnreadNotifications().reduce((sum, x) => sum + x.count, 0);
            if (totalMissed > 0) {
              /* offline missed-messages toast removed per user request */
            }
          }, 1800);
        }
      }

      if (activeRoomId === roomId) {
        renderMessages(roomId, false);
        if (list.length > prevLen) scrollToBottom(true);
      }
      renderChatList();
      updateGlobalUnreadBadge();
    });
  }

  function attachFirebaseListeners() {
    if (listenersAttached) return;
    const db = window.LuminaFirebase.db;
    const myUid = window.LuminaFirebase.profile?.uid;
    if (!db || !myUid) return;
    listenersAttached = true;

    // v4.1: One-time global purge of ALL existing legacy channels & their members (never touches channels created after purge)
    (async () => {
      try {
        const migRef = db.ref("system/migrations/purgeAllLegacyChannels_v41");
        const migSnap = await migRef.once("value");
        let migVal = migSnap.val();
        if (!migVal) {
          const allSnap = await db.ref("rooms").once("value");
          const allRooms = allSnap.val() || {};
          const purgedIds = [];
          const updates = {};
          Object.entries(allRooms).forEach(([rid, r]) => {
            const isLegacyCh = (r && r.type === "channel") || rid === "announcements" || rid === "lumina_edu_lk" || rid === "lumina_note_sharing";
            if (!isLegacyCh) return;
            purgedIds.push(rid);
            updates[`rooms/${rid}`] = null;
            updates[`messages/${rid}`] = null;
            updates[`pinnedMessages/${rid}`] = null;
            updates[`chatActivity/${rid}`] = null;
            const mList = Array.isArray(r?.members)
              ? r.members
              : (r?.members && typeof r.members === "object" ? Object.keys(r.members) : []);
            mList.forEach((mUid) => {
              if (mUid) updates[`userRooms/${mUid}/${rid}`] = null;
            });
            if (r?.createdBy) updates[`userRooms/${r.createdBy}/${rid}`] = null;
            if (r?.admins && typeof r.admins === "object") {
              Object.keys(r.admins).forEach((aUid) => {
                if (aUid) updates[`userRooms/${aUid}/${rid}`] = null;
              });
            }
          });
          if (Object.keys(updates).length) {
            await db.ref().update(updates).catch(() => {});
          }
          migVal = { purgedAt: Date.now(), purgedCount: purgedIds.length, purgedIds };
          await migRef.set(migVal).catch(() => {});
        }
        // Clean local cached legacy channels once per device
        const localPurgeKey = "wavely_purged_legacy_ch_v41";
        if (localStorage.getItem(localPurgeKey) !== "1") {
          const purgedSet = new Set(Array.isArray(migVal?.purgedIds) ? migVal.purgedIds : []);
          const purgedAt = Number(migVal?.purgedAt || 0);
          Object.keys(rooms).forEach((rid) => {
            const r = rooms[rid];
            if (purgedSet.has(rid) || (r && r.type === "channel" && (!r.createdAt || Number(r.createdAt) <= purgedAt))) {
              delete rooms[rid];
              delete messagesByRoom[rid];
            }
          });
          for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (!k || (!k.includes("lumina_rooms") && !k.startsWith("wavely_acct_snap_v1_"))) continue;
            try {
              const parsed = JSON.parse(localStorage.getItem(k) || "null");
              if (!parsed || typeof parsed !== "object") continue;
              const targetRooms = parsed.rooms && typeof parsed.rooms === "object" ? parsed.rooms : parsed;
              let mutated = false;
              Object.keys(targetRooms).forEach((rid) => {
                const r = targetRooms[rid];
                if (purgedSet.has(rid) || (r && r.type === "channel" && (!r.createdAt || Number(r.createdAt) <= purgedAt))) {
                  delete targetRooms[rid];
                  mutated = true;
                }
              });
              if (mutated) localStorage.setItem(k, JSON.stringify(parsed));
            } catch (_) {}
          }
          localStorage.setItem(localPurgeKey, "1");
          renderChatList();
        }
      } catch (_) {}
    })();

    db.ref("users").on("value", (snap) => {
      const val = snap.val() || {};
      const freshDir = {};
      Object.entries(val).forEach(([uid, u]) => {
        if (u && typeof u === "object") {
          freshDir[uid] = { ...u, uid, dp: u.dp || "./assets/wavely-logo.png", cover: u.cover || DEFAULT_COVER };
        }
      });
      usersDirectory = freshDir;
      renderNewChatUsersList();
      refreshActiveRoomHeader();
      renderChatList();
      window.WavelyCheckNewlyJoinedContacts?.(usersDirectory, myContacts);
    });

    db.ref("presence").on("value", (snap) => {
      presenceMap = snap.val() || {};
      refreshActiveRoomHeader();
      renderNewChatUsersList();
    });

    db.ref("chatActivity").on("value", (snap) => {
      chatActivityByRoom = snap.val() || {};
      refreshActiveRoomHeader();
      renderChatList();
    });

    if (!activitySweepTimer) {
      activitySweepTimer = setInterval(() => {
        if (chatActivityByRoom && Object.keys(chatActivityByRoom).length > 0) {
          refreshActiveRoomHeader();
          renderChatList();
        }
      }, 3500);
    }
    if (!presenceUiRefreshTimer) {
      presenceUiRefreshTimer = setInterval(() => {
        if (activeRoomId) refreshActiveRoomHeader();
      }, 15000);
    }
    if (!window._wavelyLiveSyncBound) {
      window._wavelyLiveSyncBound = true;
      const resyncActiveRoom = () => {
        if (document.visibilityState === "hidden") return;
        if (activeRoomId && rooms[activeRoomId]) {
          ensureRoomMessageListener(activeRoomId, true);
          refreshActiveRoomHeader();
        }
      };
      document.addEventListener("visibilitychange", resyncActiveRoom);
      window.addEventListener("online", resyncActiveRoom);
    }

    db.ref(`blocks/${myUid}`).on("value", (snap) => {
      blockedUsers = snap.val() || {};
      updateBlockedUI();
    });

    db.ref(`userReadState/${myUid}`).on("value", (snap) => {
      const remoteReads = snap.val() || {};
      let changed = false;
      Object.entries(remoteReads).forEach(([rId, ts]) => {
        const num = Number(ts) || 0;
        if (num > (lastReadByRoom[rId] || 0)) {
          lastReadByRoom[rId] = num;
          changed = true;
        }
      });
      if (changed) {
        localStorage.setItem(lsKey("lumina_last_read"), JSON.stringify(lastReadByRoom));
        renderChatList();
        updateGlobalUnreadBadge();
      }
    });

    db.ref("rooms").on("value", (snap) => {
      const val = snap.val() || {};
      const uid = window.LuminaFirebase.profile?.uid;
      if (!uid || uid !== myUid) return;

      const allowedIds = new Set();
      discoverableChannels = {};
      Object.entries(val).forEach(([id, r]) => {
        if (!r || typeof r !== "object") return;
        const membersArr = Array.isArray(r.members) ? r.members : (r.members && typeof r.members === 'object' ? Object.keys(r.members) : []);
        const inferredType = r.type || (id.startsWith("dm_") ? "dm" : "group");
        const candidate = { ...r, id, type: inferredType, members: membersArr };
        // Index channels (Pages) & groups for exact @groupId / @pageId search-to-join discovery (NEVER auto-added!)
        if (inferredType === "channel" || inferredType === "group") {
          discoverableChannels[id] = candidate;
        }
        if (!isUserAllowedInRoom(candidate, uid)) return;

        allowedIds.add(id);
        const existing = rooms[id] || {};
        rooms[id] = {
          ...existing,
          ...r,
          id,
          type: inferredType,
          name: r.name || existing.name || "Group",
          dp: r.dp || existing.dp || "./assets/wavely-logo.png",
          description: r.description || existing.description || existing.pinnedText || "",
          members: membersArr.length ? membersArr : (existing.members || []),
          admins: r.admins || existing.admins || {}
        };
        // Preload messages immediately for EVERY allowed room -> 0ms open!
        ensureRoomMessageListener(id);
      });

      // Prune any room deleted from Firebase or that this account is NOT allowed in
      Object.keys(rooms).forEach((id) => {
        if (id === `dm_${uid}_self`) return;
        if (!allowedIds.has(id)) {
          delete rooms[id];
          if (roomMsgRefs[id]) {
            try { roomMsgRefs[id].off(); } catch {}
            delete roomMsgRefs[id];
          }
          if (activeRoomId === id) {
            closeRoom();
          }
        }
      });

      scheduleCacheSave();
      renderChatList();
      refreshActiveRoomHeader();
    });

    db.ref(`userFavoriteStickers/${myUid}`).on("value", (snap) => {
      const val = snap.val();
      if (val && typeof val === "object") {
        const list = Array.isArray(val) ? val.filter(Boolean) : Object.values(val).filter(Boolean);
        favoriteStickers = dedupeFavoriteStickers(list);
        localStorage.setItem(lsKey("lumina_fav_stickers"), JSON.stringify(favoriteStickers));
        renderStickerGrid();
      }
    });

    // Sync saved custom contacts from Firebase
    if (myUid) {
      db.ref(`contacts/${myUid}`).on("value", (snap) => {
        myContacts = snap.val() || {};
        localStorage.setItem(lsKey("lumina_my_contacts"), JSON.stringify(myContacts));
        renderChatList();
        renderNewChatUsersList();
        if (activeRoomId) refreshActiveRoomHeader();
        renderStatusFeed();
      });
    }

    db.ref("statuses").on("value", (snap) => {
      const val = snap.val() || {};
      const cutoff = Date.now() - 24 * 60 * 60 * 1000;
      const fresh = [];
      Object.entries(val).forEach(([id, s]) => {
        if (!s) return;
        if ((s.ts || 0) <= cutoff) {
          // Auto-delete expired (>24h) status from Firebase
          db.ref(`statuses/${id}`).remove().catch(() => {});
        } else {
          fresh.push({ ...s, id });
        }
      });
      statusesList = fresh.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      renderStatusFeed();
      preloadAllStatuses(statusesList);
      if (activeStatusId) updateOpenStatusViewer();
    });
  }

  function shouldSendReadReceipts() {
    return localStorage.getItem("lumina_privacy_read_receipts") !== "false";
  }

  function getServerNow() {
    return window.LuminaFirebase?.getServerNow?.() || Date.now();
  }

  function isUserOnlineNow(uid) {
    if (!uid) return false;
    const nowSrv = getServerNow();
    const p = presenceMap[uid];
    const u = usersDirectory[uid];

    // 1. Check live multi-device connections node (v13.3+)
    if (p && p.connections && typeof p.connections === "object") {
      const hasLiveConn = Object.values(p.connections).some((c) => {
        const cts = Number(c?.ts || 0);
        return cts > 0 && (nowSrv - cts) < 95000;
      });
      if (hasLiveConn) return true;
    }

    // 2. Check presence/{uid} online flag with heartbeat freshness guard
    if (p && p.online === true) {
      const hb = Number(p.heartbeatAt || p.lastSeen || 0);
      if (hb > 0 && (nowSrv - hb) < 95000) return true;
    }

    // 3. Fallback for legacy clients without presenceMap entry yet
    if (!p && u && u.online === true) {
      const ls = Number(u.lastSeen || 0);
      if (ls > 0 && (nowSrv - ls) < 95000) return true;
    }

    return false;
  }

  window.WavelyIsUserOnline = (uid) => isUserOnlineNow(uid);
  window.WavelyFormatPresence = (uid) => formatPresence(uid);

  function formatPresence(uid) {
    const u = usersDirectory[uid];
    const p = presenceMap[uid] || u;
    if (!p && !u) return "Offline";
    const myPrivacy = localStorage.getItem("lumina_privacy_last_seen")
      || window.LuminaFirebase.profile?.privacy?.lastSeen
      || "everyone";
    const targetPrivacy = u?.privacy?.lastSeen || "everyone";
    const isSavedInMyContacts = !!(myContacts && myContacts[uid]);

    // Strict reciprocal WhatsApp rule
    if (myPrivacy === "nobody" || targetPrivacy === "nobody") {
      return "Tap name to view profile";
    }
    if (myPrivacy === "contacts" && !isSavedInMyContacts) {
      return "Tap name to view profile";
    }
    if (targetPrivacy === "contacts" && !isSavedInMyContacts) {
      return "Tap name to view profile";
    }

    if (isUserOnlineNow(uid)) return "Online";

    const nowSrv = getServerNow();
    const candidates = [Number(presenceMap[uid]?.lastSeen || 0), Number(presenceMap[uid]?.heartbeatAt || 0), Number(u?.lastSeen || 0)]
      .filter((t) => Number.isFinite(t) && t > 1577836800000 && t <= nowSrv + 60000);
    const bestTs = candidates.length ? Math.max(...candidates) : 0;
    if (!bestTs) return "Offline";

    const diffMs = Math.max(0, nowSrv - bestTs);
    if (diffMs < 60000) return window.LuminaFormatExactLastSeen ? window.LuminaFormatExactLastSeen(ts) : "last seen just now";
    if (diffMs < 3600000) {
      const mins = Math.max(1, Math.floor(diffMs / 60000));
      return `Last seen ${mins} min ago`;
    }

    // Shift server timestamp to viewer's accurate local wall clock using offset
    const offset = window.LuminaFirebase?.getServerTimeOffset?.() || 0;
    const localBestMs = bestTs - offset;
    const d = new Date(localBestMs);
    const now = new Date();
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const timeStr = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    if (d.toDateString() === now.toDateString()) return `Last seen today at ${timeStr}`;
    if (d.toDateString() === yesterday.toDateString()) return `Last seen yesterday at ${timeStr}`;
    return `Last seen ${d.toLocaleDateString([], { day: "numeric", month: "short" })} at ${timeStr}`;
  }

  function getOtherUserIdInDM(room) {
    const myUid = window.LuminaFirebase.profile?.uid;
    if (!room || !myUid || !isDmRoom(room, room.id)) return null;
    if (room.id === `dm_${myUid}_self`) return null;
    const members = Array.isArray(room.members) ? room.members : Object.keys(room.members || {});
    const found = members.find((u) => u && u !== myUid && u !== "self");
    if (found) return found;
    // Fallback: parse deterministic dm_<uid1>_<uid2>
    if (room.id && room.id.startsWith("dm_")) {
      const rest = room.id.slice(3);
      if (rest.startsWith(myUid + "_")) return rest.slice(myUid.length + 1);
      if (rest.endsWith("_" + myUid)) return rest.slice(0, rest.length - myUid.length - 1);
    }
    return null;
  }

  function setMyChatActivity(action, ttlMs = 0, roomIdOverride = null) {
    const targetRoomId = roomIdOverride || activeRoomId;
    const me = window.LuminaFirebase?.profile;
    const db = window.LuminaFirebase?.db;
    if (!targetRoomId || !me?.uid || !window.LuminaFirebase?.isLive || !db) return;
    const room = rooms[targetRoomId];
    if (!room || !isUserAllowedInRoom(room, me.uid)) return;
    if (targetRoomId === `dm_${me.uid}_self`) return;

    const now = Date.now();
    // If switching rooms, clear old room activity first
    if (myActiveActivity && myActiveActivity.roomId !== targetRoomId) {
      clearMyChatActivity();
    }
    // Throttle redundant writes of the same action within 2s (unless TTL reset needed)
    const sameAction = myActiveActivity && myActiveActivity.roomId === targetRoomId && myActiveActivity.action === action;
    if (sameAction && (now - lastActivityWriteAt) < 2000) {
      if (ttlMs > 0) {
        if (myActivityExpireTimer) clearTimeout(myActivityExpireTimer);
        myActivityExpireTimer = setTimeout(() => clearMyChatActivity(action, targetRoomId), ttlMs);
      }
      return;
    }

    const ref = db.ref(`chatActivity/${targetRoomId}/${me.uid}`);
    const writePayload = () => {
      lastActivityWriteAt = Date.now();
      try {
        ref.onDisconnect().remove();
        ref.set({
          action,
          name: me.name || "User",
          updatedAt: window.firebase?.database?.ServerValue?.TIMESTAMP || Date.now()
        }).catch(() => {});
      } catch {}
    };

    writePayload();
    myActiveActivity = { roomId: targetRoomId, action, ref };

    if (myActivityExpireTimer) { clearTimeout(myActivityExpireTimer); myActivityExpireTimer = null; }
    if (myActivityHeartbeatTimer) { clearInterval(myActivityHeartbeatTimer); myActivityHeartbeatTimer = null; }

    if (ttlMs > 0) {
      myActivityExpireTimer = setTimeout(() => clearMyChatActivity(action, targetRoomId), ttlMs);
    } else {
      // Keep long-running actions (choosing/creating sticker, sending photo/video, recording voice) alive
      myActivityHeartbeatTimer = setInterval(() => {
        if (myActiveActivity && myActiveActivity.roomId === targetRoomId && myActiveActivity.action === action) {
          writePayload();
        } else {
          clearInterval(myActivityHeartbeatTimer);
          myActivityHeartbeatTimer = null;
        }
      }, 6000);
    }
  }

  function clearMyChatActivity(onlyIfAction = null, roomIdOverride = null) {
    if (!myActiveActivity) return;
    if (onlyIfAction && myActiveActivity.action !== onlyIfAction) return;
    if (roomIdOverride && myActiveActivity.roomId !== roomIdOverride) return;

    const prev = myActiveActivity;
    myActiveActivity = null;
    lastActivityWriteAt = 0;
    if (myActivityExpireTimer) { clearTimeout(myActivityExpireTimer); myActivityExpireTimer = null; }
    if (myActivityHeartbeatTimer) { clearInterval(myActivityHeartbeatTimer); myActivityHeartbeatTimer = null; }
    try { prev.ref?.remove()?.catch?.(() => {}); } catch {}
  }

  function getActiveRemoteActivities(roomId) {
    const roomMap = chatActivityByRoom?.[roomId];
    if (!roomMap || typeof roomMap !== "object") return [];
    const myUid = window.LuminaFirebase?.profile?.uid;
    const now = getServerNow();
    const out = [];
    Object.entries(roomMap).forEach(([uid, data]) => {
      if (!data || uid === myUid) return;
      const action = String(data.action || "");
      const label = ACTIVITY_LABELS[action];
      if (!label) return;
      const ts = Number(data.updatedAt || 0);
      // Ignore stale activities older than 14 seconds
      if (ts > 0 && Math.abs(now - ts) > 14000 && now > ts) return;
      const name = getContactDisplayName(uid, data.name || usersDirectory[uid]?.name || "Someone");
      out.push({ uid, name, action, label, updatedAt: ts });
    });
    return out;
  }

  function formatGroupActivityText(activities) {
    if (!activities.length) return "";
    if (activities.length === 1) {
      const a = activities[0];
      const shortName = String(a.name || "Someone").split(" ")[0];
      return `${shortName} is ${a.label}`;
    }
    const first = String(activities[0].name || "Someone").split(" ")[0];
    return `${first} & ${activities.length - 1} more active`;
  }

  function refreshActiveRoomHeader() {
    if (!activeRoomId || !rooms[activeRoomId]) return;
    const room = rooms[activeRoomId];
    const disp = getRoomDisplayInfo(room);
    document.getElementById("active-room-dp").src = disp.dp;
    document.getElementById("active-room-name").textContent = disp.name;

    const subEl = document.getElementById("active-room-sub");
    if (!subEl) return;

    const disappearTag = room.disappearMs ? ` • ${Math.round(Number(room.disappearMs) / 86400000)}d timer` : "";
    const remoteActs = getActiveRemoteActivities(activeRoomId);
    const dotsHtml = `<span class="tg-activity-dots"><i></i><i></i><i></i></span>`;

    const callMenuWrap = document.getElementById("chat-header-calls");
    if (callMenuWrap) {
      callMenuWrap.classList.toggle("hidden", room.type === "channel");
    }
    const composerEl = document.getElementById("chat-composer");
    if (composerEl) {
      const hideForPageSubscriber = room.type === "channel" && !isRoomAdmin(room, window.LuminaFirebase.profile);
      composerEl.classList.toggle("hidden", hideForPageSubscriber);
    }

    const myUidHdr = window.LuminaFirebase?.profile?.uid || "";
    const isSelfNotesRoom = room.id === `dm_${myUidHdr}_self` || String(room.id || "").endsWith("_self");
    if (isSelfNotesRoom) {
      subEl.textContent = `Personal Cloud Notes${disappearTag}`;
    } else if (room.type === "channel") {
      const subList = Array.isArray(room.members) ? room.members : Object.keys(room.members || {});
      const subCnt = subList.filter((u) => u && u !== "u_admin").length;
      subEl.textContent = `${subCnt} ${subCnt === 1 ? "subscriber" : "subscribers"}${disappearTag}`;
    } else if (room.type === "group") {
      if (remoteActs.length) {
        subEl.innerHTML = `<span class="tg-activity-badge">${dotsHtml} ${escapeHtml(formatGroupActivityText(remoteActs))}</span>${disappearTag}`;
      } else {
        const memList = (Array.isArray(room.members) ? room.members : Object.keys(room.members || {})).filter((u) => u && u !== "u_admin");
        const onlineCnt = memList.filter((u) => formatPresence(u) === "Online").length;
        const memWord = memList.length === 1 ? "member" : "members";
        subEl.textContent = onlineCnt > 0
          ? `${memList.length} ${memWord}, ${onlineCnt} online${disappearTag}`
          : `${memList.length} ${memWord}${disappearTag}`;
      }
    } else if (isDmRoom(room, room.id)) {
      const otherUid = getOtherUserIdInDM(room);
      if (!otherUid || otherUid === myUidHdr) {
        subEl.textContent = `Personal Cloud Notes${disappearTag}`;
      } else {
        const statusStr = formatPresence(otherUid);
        const otherAct = remoteActs.find((a) => a.uid === otherUid) || remoteActs[0];
        if (otherAct) {
          subEl.innerHTML = `<span style="color:#4ade80;font-weight:700;">● Online</span><span class="tg-activity-sep">•</span><span class="tg-activity-badge">${dotsHtml} ${escapeHtml(otherAct.label)}</span>${disappearTag}`;
        } else {
          subEl.innerHTML = statusStr === "Online"
            ? `<span style="color:#4ade80;font-weight:700;">● Online</span>${disappearTag}`
            : `${escapeHtml(statusStr)}${disappearTag}`;
        }
      }
    } else {
      const memList = (Array.isArray(room.members) ? room.members : Object.keys(room.members || {})).filter((u) => u && u !== "u_admin");
      subEl.textContent = `${memList.length} ${memList.length === 1 ? "member" : "members"}${disappearTag}`;
    }
    updateBlockedUI();
  }

  function updateBlockedUI() {
    if (!activeRoomId) return;
    const room = rooms[activeRoomId];
    const otherUid = getOtherUserIdInDM(room);
    const isBlocked = !!(otherUid && blockedUsers[otherUid]);
    const isPageRoom = room?.type === "channel";
    const amRoomAdmin = isRoomAdmin(room, window.LuminaFirebase.profile);
    const canPost = (isPageRoom ? amRoomAdmin : (!room?.readOnly || amRoomAdmin)) && !isBlocked;
    document.getElementById("chat-blocked-banner")?.classList.toggle("hidden", !isBlocked);
    document.getElementById("chat-composer")?.classList.toggle("hidden", !canPost);
    const roBanner = document.getElementById("chat-readonly-banner");
    if (roBanner) {
      roBanner.classList.toggle("hidden", isBlocked || canPost);
      if (isPageRoom && !canPost) {
        const isMutedNow = !!(mutedRooms && mutedRooms[activeRoomId]);
        roBanner.classList.add("wavely-page-mute-footer");
        roBanner.innerHTML = `
          <button type="button" class="wavely-page-bottom-mute-btn" id="wavely-page-bottom-mute-btn">
            <i class="fa-solid ${isMutedNow ? "fa-bell" : "fa-bell-slash"}"></i>
            <span>${isMutedNow ? "Unmute" : "Mute"}</span>
          </button>
        `;
        const mb = document.getElementById("wavely-page-bottom-mute-btn");
        if (mb) {
          mb.onclick = () => {
            document.getElementById("chat-mute-btn")?.click();
            setTimeout(() => updateBlockedUI(), 40);
          };
        }
      } else {
        roBanner.classList.remove("wavely-page-mute-footer");
      }
    }
  }

  function showIncomingNotification(roomId, msg, isMentioned) {
    if (hiddenRooms[roomId]) return;
    const room = rooms[roomId];
    const disp = getRoomDisplayInfo(room);
    const isDm = isDmRoom(room, roomId);
    const savedAlias = msg.senderId && myContacts[msg.senderId]?.alias ? String(myContacts[msg.senderId].alias).trim() : "";
    const senderDisplay = savedAlias || msg.senderName || disp.name || "Wavely";
    const title = isMentioned
      ? `${senderDisplay} mentioned you in ${disp.name}`
      : (isDm ? senderDisplay : `${senderDisplay} • ${disp.name}`);
    const body = msg.stickerUrl
      ? (msg.stickerType === "video" ? "🎬 Video Sticker" : "🖼️ Sticker")
      : (msg.isSticker ? `Sent a sticker ${msg.text}` : (msg.album?.length ? `📷 Photo Album (${msg.album.length})${msg.text ? " — " + msg.text : ""}` : (msg.text || (msg.audioUrl ? "🎤 Voice message" : (msg.attachmentType?.startsWith("audio/") ? `🎵 ${msg.attachmentName || "Music"}` : (msg.attachmentName || "📎 Media"))))));
    const dp = msg.senderDp || usersDirectory[msg.senderId]?.dp || "./assets/icon-192.png";

    // Gorgeous Top Slide-Down Live Notification Banner with Circular Sender DP
    const banner = document.getElementById("live-chat-notif-banner");
    if (banner) {
      banner.innerHTML = `
        <img class="live-notif-dp" src="${dp}" alt="" />
        <div class="live-notif-body">
          <div class="live-notif-title">${escapeHtml(title)}</div>
          <div class="live-notif-text">${escapeHtml(body.slice(0, 95))}</div>
        </div>
      `;
      banner.classList.remove("hidden");
      banner.onclick = () => {
        banner.classList.add("hidden");
        window.LuminaApp?.switchView?.("messages");
        openRoom(roomId);
      };
      if (liveNotifTimer) clearTimeout(liveNotifTimer);
      liveNotifTimer = setTimeout(() => banner.classList.add("hidden"), 4200);
    }

    // Native OS / Background Notification with Sender DP
    if ("Notification" in window && Notification.permission === "granted") {
      const opts = {
        body: body.slice(0, 140),
        icon: dp,
        badge: "./assets/icon-192.png",
        tag: roomId,
        renotify: true
      };
      if (navigator.serviceWorker?.controller) {
        navigator.serviceWorker.ready.then((reg) => reg.showNotification(title, opts)).catch(() => {
          try { new Notification(title, opts); } catch {}
        });
      } else {
        try { new Notification(title, opts); } catch {}
      }
    }
  }

  // ---- CHANNEL / GROUP INFO MODAL (Members List + Strict Admin Edit + Super Admin Promotion) ----
  async function toggleRoomAdmin(roomId, targetUid, makeAdmin) {
    const room = rooms[roomId];
    if (!room) return;
    const isChannel = room.type === "channel";
    const me = window.LuminaFirebase.profile;
    if (isChannel && !isSuperAdmin(me)) {
      window.LuminaToast?.("Only the Channel Owner can manage channel admins.");
      return;
    }
    if (!isChannel && !isRoomAdmin(room, me)) {
      window.LuminaToast?.("Only Group Admins can promote or remove admins.");
      return;
    }
    if (!isChannel && targetUid === room.createdBy) {
      window.LuminaToast?.("Group Creator cannot be demoted.");
      return;
    }
    room.admins = room.admins || {};
    if (makeAdmin) room.admins[targetUid] = true;
    else delete room.admins[targetUid];

    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      if (makeAdmin) {
        await window.LuminaFirebase.db.ref(`rooms/${roomId}/admins/${targetUid}`).set(true).catch(() => {});
      } else {
        await window.LuminaFirebase.db.ref(`rooms/${roomId}/admins/${targetUid}`).remove().catch(() => {});
      }
    }
    openRoomInfoModal(room);
    window.LuminaToast?.(makeAdmin ? "Member promoted to Admin!" : "Admin role removed.");
  }

  async function addMemberToGroup(roomId, targetUid) {
    const room = rooms[roomId];
    const me = window.LuminaFirebase.profile;
    if (!room || !me?.uid) return;
    if (room.type === "channel" && !isRoomAdmin(room, me)) {
      window.LuminaToast?.("Only Wavely Page Admins can add subscribers.");
      return;
    }
    const existingArr = Array.isArray(room.members)
      ? [...room.members]
      : (room.members && typeof room.members === "object" ? Object.keys(room.members) : []);
    if (!existingArr.includes(targetUid)) existingArr.push(targetUid);
    room.members = existingArr;
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      const joinedUser = usersDirectory[targetUid];
      const joinedName = joinedUser?.name || joinedUser?.username || "New Member";
      const adderName = me.name || me.username || "Member";
      await window.LuminaFirebase.db.ref(`rooms/${roomId}/members`).set(existingArr).catch(() => {});
      await window.LuminaFirebase.db.ref(`userRooms/${targetUid}/${roomId}`).set(true).catch(() => {});
      if (room.type !== "channel") {
        await window.LuminaFirebase.db.ref(`rooms/${roomId}/memberJoinedAt/${targetUid}`).set(Date.now()).catch(() => {});
        await window.LuminaFirebase.db.ref(`messages/${roomId}`).push({
          type: "system",
          subtype: "member_joined",
          text: `"${adderName}" Added New Member "${joinedName}"`,
          joinedUid: targetUid,
          joinedName,
          senderId: "system",
          senderName: "System",
          ts: Date.now(),
        }).catch(() => {});
      }
    }
    openRoomInfoModal(room);
    window.LuminaToast?.(room.type === "channel" ? "Subscriber added to Wavely Page!" : "Member added to group!");
  }

  function openRoomInfoModal(room) {
    editingRoomId = room.id;
    const disp = getRoomDisplayInfo(room);
    const coverEl = document.getElementById("ri-cover");
    const hasCustomCover = !!(room.cover && String(room.cover).trim() && !String(room.cover).includes("unsplash.com/photo-1518709268805"));
    if (coverEl) {
      coverEl.src = hasCustomCover ? room.cover : "";
      coverEl.style.display = hasCustomCover ? "block" : "none";
      coverEl.onclick = () => { if (hasCustomCover) window.LuminaLightbox?.open(coverEl.src); };
    }
    const dpEl = document.getElementById("ri-dp");
    const resolvedRoomDp = window.WavelyAvatar ? window.WavelyAvatar(room.dp || disp.dp, disp.name, room.id) : disp.dp;
    dpEl.src = resolvedRoomDp;
    dpEl.style.marginTop = hasCustomCover ? "-42px" : "6px";
    dpEl.onclick = () => { if (room.dp && !String(room.dp).includes("wavely-logo.png")) window.LuminaLightbox?.open(resolvedRoomDp); };
    const doShareRoom = () => {
      const base = "https://exreixyfreefire-creator.github.io/luminachatnew/";
      let shortDisp = "";
      let link = `${base}?join=${encodeURIComponent(room.id)}`;
      if (room.type === "channel") {
        const pgId = String(room.pageUid || room.id || "").replace(/^@+/, "").trim();
        shortDisp = pgId ? `wv.pg/${pgId}` : "";
        link = pgId ? `${base}?wv=pg/${encodeURIComponent(pgId)}` : link;
      } else {
        const gpId = String(room.groupId || room.id || "").replace(/^@+/, "").trim();
        shortDisp = gpId ? `wv.gp/${gpId}` : "";
        link = gpId ? `${base}?wv=gp/${encodeURIComponent(gpId)}` : link;
      }
      const msg = room.type === "channel"
        ? `Hey, check out "${disp.name}" on Wavely Pages (${shortDisp})! Tap to open: ${link}`
        : `Hey, join "${disp.name}" group on Wavely (${shortDisp})! Tap to join: ${link}`;
      window.WavelyShareText?.(disp.name, msg, link);
    };
    const shareBtn = document.getElementById("ri-share-btn");
    const shareLabel = document.getElementById("ri-share-label");
    if (shareLabel) shareLabel.textContent = room.type === "channel" ? "Share Wavely Page" : "Share Group";
    if (shareBtn) shareBtn.onclick = doShareRoom;
    document.getElementById("ri-name").textContent = disp.name;
    const _riDescEl = document.getElementById("ri-desc");
    if (_riDescEl) {
      const _rawDesc = room.description || room.pinnedText || "No description yet.";
      _riDescEl.innerHTML = escapeHtml(_rawDesc).replace(/(https?:\/\/[^\s<]+|www\.[^\s<]+)/gi, (u) => {
        const href = /^https?:\/\//i.test(u) ? u : "https://" + u;
        return `<a class="wavely-link" href="${href}" target="_blank" rel="noopener noreferrer">${u}</a>`;
      });
    }

    const me = window.LuminaFirebase.profile;
    const canEdit = isRoomAdmin(room, me);
    const isChannel = room.type === "channel";
    const iAmSuper = isSuperAdmin(me);
    const editBox = document.getElementById("ri-admin-edit-box");
    const adminToggleBtn = document.getElementById("ri-admin-toggle-btn");
    const adminChevron = document.getElementById("ri-admin-chevron");
    if (editBox) editBox.classList.add("hidden");
    if (adminChevron) adminChevron.style.transform = "rotate(0deg)";
    if (adminToggleBtn) {
      adminToggleBtn.classList.toggle("hidden", !canEdit);
      adminToggleBtn.onclick = () => {
        if (!editBox) return;
        const willOpen = editBox.classList.contains("hidden");
        editBox.classList.toggle("hidden", !willOpen);
        if (adminChevron) adminChevron.style.transform = willOpen ? "rotate(180deg)" : "rotate(0deg)";
      };
    }
    if (canEdit) {
      document.getElementById("ri-edit-name").value = disp.name;
      const gidWrap = document.getElementById("ri-edit-groupid-wrap");
      const gidIn = document.getElementById("ri-edit-groupid");
      if (gidWrap && gidIn) {
        const isGrp = room.type === "group";
        gidWrap.classList.toggle("hidden", !isGrp);
        gidIn.value = isGrp ? String(room.groupId || "").replace(/^@+/, "") : "";
      }
      document.getElementById("ri-edit-desc").value = room.description || room.pinnedText || "";
    }

    // Leave Group / Leave Wavely Page Button (visible for BOTH regular members AND admins!)
    const exitBtn = document.getElementById("ri-exit-group-btn");
    const exitLbl = document.getElementById("ri-exit-group-label");
    if (exitBtn) {
      const isGrpOrCh = room.type === "group" || room.type === "channel";
      const canExit = isGrpOrCh && !!me?.uid;
      if (exitLbl) exitLbl.textContent = isChannel ? "Leave Wavely Page" : "Leave Group";
      exitBtn.classList.toggle("hidden", !canExit);
      exitBtn.onclick = () => openExitGroupModal(room.id, disp.name, isChannel);
    }

    const rawMembers = Array.isArray(room.members)
      ? room.members
      : (room.members && typeof room.members === "object" ? Object.keys(room.members) : []);
    const memberIds = Array.from(new Set(rawMembers))
      .filter((u) => u && u !== "u_admin");

    // Wavely Page vs Group Info Modal layout & privacy
    const modalTitleEl = document.getElementById("ri-modal-title");
    if (modalTitleEl) {
      modalTitleEl.innerHTML = isChannel
        ? '<i class="fa-solid fa-bullhorn"></i> Wavely Page Info'
        : '<i class="fa-solid fa-users"></i> Group Info';
    }
    const subMetaEl = document.getElementById("ri-sub-meta");
    if (subMetaEl) {
      subMetaEl.textContent = isChannel
        ? `${memberIds.length} ${memberIds.length === 1 ? "subscriber" : "subscribers"}`
        : `${memberIds.length} ${memberIds.length === 1 ? "member" : "members"}`;
    }
    const pageTiles = document.getElementById("ri-page-action-tiles");
    const pageUidRow = document.getElementById("ri-page-uid-row");
    const pageUidVal = document.getElementById("ri-page-uid-val");
    const groupRows = document.getElementById("ri-group-action-rows");
    const membersSection = document.getElementById("ri-members-section");
    const membersHeading = document.getElementById("ri-members-heading");

    if (pageTiles) pageTiles.classList.toggle("hidden", !isChannel);
    const pageUidLbl = document.getElementById("ri-page-uid-label");
    const cleanRoomShortId = isChannel
      ? String(room.pageUid || room.id || "wavely").replace(/^@+/, "")
      : String(room.groupId || room.id || "").replace(/^@+/, "");
    const showShortCard = isChannel || !!cleanRoomShortId;
    if (pageUidRow) {
      pageUidRow.classList.toggle("hidden", !showShortCard);
      pageUidRow.onclick = () => {
        if (showShortCard) doShareRoom();
      };
    }
    if (pageUidLbl) pageUidLbl.textContent = isChannel ? "Wavely Page Link" : "Wavely Group Link";
    if (pageUidVal && showShortCard) {
      pageUidVal.textContent = isChannel ? `wv.pg/${cleanRoomShortId}` : `wv.gp/${cleanRoomShortId}`;
    }
    if (groupRows) groupRows.classList.toggle("hidden", isChannel);
    if (isChannel) {
      const pMuteBtn = document.getElementById("ri-page-mute-btn");
      const pMuteLbl = document.getElementById("ri-page-mute-label");
      const isMuted = !!(mutedRooms && mutedRooms[room.id]);
      if (pMuteLbl) pMuteLbl.textContent = isMuted ? "Unmute" : "Mute";
      if (pMuteBtn) {
        pMuteBtn.onclick = () => {
          document.getElementById("chat-mute-btn")?.click();
          const nowMuted = !!(mutedRooms && mutedRooms[room.id]);
          if (pMuteLbl) pMuteLbl.textContent = nowMuted ? "Unmute" : "Mute";
        };
      }
      const pSearchBtn = document.getElementById("ri-page-search-btn");
      if (pSearchBtn) {
        pSearchBtn.onclick = () => {
          document.getElementById("room-info-modal")?.classList.add("hidden");
          const sIn = document.getElementById("chat-search-input");
          sIn?.focus?.();
        };
      }
      const pShareBtn = document.getElementById("ri-page-share-btn");
      if (pShareBtn) pShareBtn.onclick = doShareRoom;
      const pLeaveBtn = document.getElementById("ri-page-leave-btn");
      if (pLeaveBtn) pLeaveBtn.onclick = () => openExitGroupModal(room.id, disp.name, true);
    }
    if (membersHeading) membersHeading.textContent = isChannel ? "Subscribers" : "Members";
    if (membersSection) {
      // Wavely Page Privacy: ONLY Page Admins can see the subscriber list & admin badges!
      membersSection.classList.toggle("hidden", isChannel && !canEdit);
    }

    // Admin Add Members UI (for both Groups & Channels — defaults to saved contacts, supports @username search)
    const addWrap = document.getElementById("ri-add-member-wrap");
    if (addWrap) {
      const showAdd = (room.type === "group" && !!me?.uid) || (canEdit && room.type === "channel");
      addWrap.classList.toggle("hidden", !showAdd);
      if (showAdd) {
        const searchIn = document.getElementById("ri-add-member-search");
        const resEl = document.getElementById("ri-add-member-results");
        const renderAddCandidates = () => {
          const q = (searchIn?.value || "").trim().toLowerCase();
          const cleanQ = q.replace(/^@/, "");
          const pool = q ? Object.values(usersDirectory) : Object.values(usersDirectory).filter((u) => u && myContacts && myContacts[u.uid]);
          const isAtQuery = q.startsWith("@");
          const candidates = pool.filter((u) => {
            if (!u || !u.uid || u.uid === "u_admin" || memberIds.includes(u.uid)) return false;
            if (!q) return true;
            const canFindByUname = isUserFindableByUsername(u);
            if (isAtQuery && !canFindByUname) return false;
            const unameMatch = canFindByUname && (u.username || "").toLowerCase().includes(cleanQ);
            const nameMatch = !isAtQuery && (u.name || "").toLowerCase().includes(q);
            if (u.hidePhone) return unameMatch || nameMatch;
            return nameMatch || unameMatch || (!isAtQuery && (u.phone || "").toLowerCase().includes(q));
          }).slice(0, 15);
          resEl.innerHTML = candidates.length
            ? candidates.map((u) => {
                const av = window.WavelyAvatar ? window.WavelyAvatar(u.dp, u.name, u.uid) : (u.dp || "./assets/wavely-logo.png");
                return `
                <div class="new-chat-user-row" style="display:flex;align-items:center;gap:8px;padding:6px;">
                  <img src="${av}" style="width:30px;height:30px;border-radius:50%;object-fit:cover;" />
                  <div style="flex:1;min-width:0;">
                    <div style="font-weight:700;font-size:0.82rem;">${escapeHtml(u.name || "Wavely User")}</div>
                    <div class="muted" style="font-size:0.7rem;">@${escapeHtml(u.username || "user")}</div>
                  </div>
                  <button type="button" class="btn-primary sm" data-add-grp-uid="${u.uid}" style="padding:4px 10px;font-size:0.72rem;">+ Add</button>
                </div>
              `;
              }).join("")
            : `<div class="muted" style="font-size:0.76rem;padding:4px;">${q ? "No matching users found." : "No saved contacts left to add. Type @username to search."}</div>`;
          resEl.querySelectorAll("[data-add-grp-uid]").forEach((b) => {
            b.addEventListener("click", (ev) => {
              ev.stopPropagation();
              addMemberToGroup(room.id, b.dataset.addGrpUid);
            });
          });
        };
        if (searchIn) searchIn.oninput = renderAddCandidates;
        renderAddCandidates();
      }
    }

    document.getElementById("ri-members-count").textContent = isChannel ? `${memberIds.length} subscribers` : `${memberIds.length} members`;
    const listEl = document.getElementById("ri-members-list");
    listEl.innerHTML = memberIds.map((uid) => {
      const u = usersDirectory[uid] || { uid, name: "Wavely User", username: "student", dp: "./assets/wavely-logo.png" };
      const isOnline = isUserOnlineNow(uid);
      const isCreator = room.createdBy ? (room.createdBy === uid) : (isChannel && isSuperAdmin(u));
      const isAddedAdmin = !!(room.admins && room.admins[uid] === true);
      const badgeHtml = isCreator
        ? '<span class="paper-tag" style="font-size:0.64rem;padding:2px 6px;background:rgba(255,204,0,0.2);color:#ffd60a;">Creator</span>'
        : isAddedAdmin
          ? '<span class="paper-tag" style="font-size:0.64rem;padding:2px 6px;">Admin</span>'
          : "";
      const canPromoteThis = canEdit && !isCreator && uid !== me?.uid;
      const promoteBtn = canPromoteThis
        ? `<button type="button" class="btn-glass sm" data-toggle-admin="${uid}" data-make-admin="${isAddedAdmin ? "0" : "1"}" style="font-size:0.72rem;padding:4px 8px;flex-shrink:0;">${isAddedAdmin ? "Remove Admin" : "+ Make Admin"}</button>`
        : "";
      const mAvatar = window.WavelyAvatar ? window.WavelyAvatar(u.dp, u.name || "Wavely User", uid) : (u.dp || "./assets/wavely-logo.png");
      return `
        <div class="new-chat-user-row" data-ri-member="${uid}" style="display:flex;align-items:center;gap:10px;">
          <div class="new-chat-avatar-wrap">
            <img src="${mAvatar}" alt="" />
            ${isOnline ? '<span class="online-dot-badge"></span>' : ""}
          </div>
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:0.88rem;">${escapeHtml(u.name || "Wavely User")} ${badgeHtml}</div>
            <div class="muted" style="font-size:0.74rem;">@${escapeHtml(u.username || "user")}</div>
          </div>
          
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-toggle-admin]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleRoomAdmin(room.id, btn.dataset.toggleAdmin, btn.dataset.makeAdmin === "1");
      });
    });

    listEl.querySelectorAll("[data-ri-member]").forEach((row) => {
      row.addEventListener("click", () => {
        const targetUid = row.dataset.riMember;
        if (!targetUid || targetUid === me?.uid) return;
        openGroupMemberActionModal(room, targetUid, canEdit);
      });
    });

    document.getElementById("room-info-modal").classList.remove("hidden");
  }

  async function kickMemberFromGroup(roomId, targetUid, memberName) {
    const room = rooms[roomId];
    if (!room || !targetUid) return;
    if (!isRoomAdmin(room, window.LuminaFirebase.profile)) {
      window.LuminaToast?.("Only group admins can remove members.");
      return;
    }
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      await window.LuminaFirebase.db.ref(`rooms/${roomId}/members/${targetUid}`).remove().catch(() => {});
      await window.LuminaFirebase.db.ref(`rooms/${roomId}/admins/${targetUid}`).remove().catch(() => {});
    }
    if (Array.isArray(room.members)) {
      room.members = room.members.filter((u) => u !== targetUid);
    } else if (room.members && typeof room.members === "object") {
      delete room.members[targetUid];
    }
    if (room.admins) delete room.admins[targetUid];
    window.LuminaToast?.(`${memberName || "Member"} removed from "${room.name || "group"}".`);
    openRoomInfoModal(room);
  }

  function openGroupMemberActionModal(room, targetUid, iAmAdmin) {
    const modal = document.getElementById("wavely-member-action-modal");
    if (!modal || !room || !targetUid) return;
    const u = usersDirectory[targetUid] || { uid: targetUid, name: "Wavely User", username: "user", dp: "" };
    const dispName = getContactDisplayName(targetUid, u.name || "Wavely User");
    const av = window.WavelyAvatar ? window.WavelyAvatar(u.dp, dispName, targetUid) : (u.dp || "./assets/wavely-logo.png");
    const isSaved = !!(myContacts && myContacts[targetUid]);
    const isCreator = room.createdBy === targetUid;
    const isTargetAdmin = !!(room.admins && room.admins[targetUid] === true);

    if (document.getElementById("wma-avatar")) document.getElementById("wma-avatar").src = av;
    if (document.getElementById("wma-name")) document.getElementById("wma-name").textContent = dispName;
    if (document.getElementById("wma-handle")) document.getElementById("wma-handle").textContent = `@${(u.username || "user").replace(/^@/, "")}`;
    if (document.getElementById("wma-contact-label")) document.getElementById("wma-contact-label").textContent = isSaved ? "Edit Saved Contact" : "Add to Contacts";

    const closeAll = () => modal.classList.add("hidden");
    document.getElementById("wma-cancel").onclick = closeAll;

    document.getElementById("wma-add-contact").onclick = () => {
      closeAll();
      openSaveContactModal({ ...u, uid: targetUid });
    };
    document.getElementById("wma-send-dm").onclick = () => {
      closeAll();
      document.getElementById("room-info-modal")?.classList.add("hidden");
      openOrCreateDM({ ...u, uid: targetUid });
    };
    document.getElementById("wma-voice-call").onclick = () => {
      closeAll();
      document.getElementById("room-info-modal")?.classList.add("hidden");
      window.LuminaCalls?.startCall?.({ uid: targetUid, name: dispName, dp: av }, "voice");
    };
    document.getElementById("wma-video-call").onclick = () => {
      closeAll();
      document.getElementById("room-info-modal")?.classList.add("hidden");
      window.LuminaCalls?.startCall?.({ uid: targetUid, name: dispName, dp: av }, "video");
    };

    const promoteBtn = document.getElementById("wma-promote-admin");
    const adminLbl = document.getElementById("wma-admin-label");
    if (promoteBtn) {
      const canPromote = iAmAdmin && !isCreator;
      promoteBtn.classList.toggle("hidden", !canPromote);
      if (adminLbl) adminLbl.textContent = isTargetAdmin ? "Remove Admin" : "Promote as an Admin";
      promoteBtn.onclick = () => {
        closeAll();
        toggleRoomAdmin(room.id, targetUid, !isTargetAdmin);
      };
    }

    const kickBtn = document.getElementById("wma-kick-member");
    const kickLbl = document.getElementById("wma-kick-label");
    if (kickBtn) {
      const canKick = iAmAdmin && !isCreator;
      kickBtn.classList.toggle("hidden", !canKick);
      if (kickLbl) kickLbl.textContent = `Kick Out From "${room.name || "Group"}"`;
      kickBtn.onclick = () => {
        closeAll();
        kickMemberFromGroup(room.id, targetUid, dispName);
      };
    }

    modal.classList.remove("hidden");
  }

  async function saveRoomAdminEdits() {
    if (!editingRoomId || !rooms[editingRoomId]) return;
    if (!isRoomAdmin(rooms[editingRoomId], window.LuminaFirebase.profile)) {
      window.LuminaToast?.("Only Group / Channel Admins can edit details.");
      return;
    }
    const saveBtn = document.getElementById("ri-save-btn");
    const newName = document.getElementById("ri-edit-name").value.trim();
    const newDesc = document.getElementById("ri-edit-desc").value.trim();
    const dpFile = document.getElementById("ri-edit-dp-file")?.files?.[0];
    const coverFile = document.getElementById("ri-edit-cover-file")?.files?.[0];

    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Saving...`;
    }
    try {
      const updates = {};
      if (newName) updates.name = newName;
      updates.description = newDesc;
      updates.pinnedText = newDesc;

      // Admin Edit Group ID (wv.gp/<groupid>) with uniqueness verification!
      const curRoom = rooms[editingRoomId];
      if (curRoom && curRoom.type === "group") {
        const rawGid = (document.getElementById("ri-edit-groupid")?.value || "").trim().replace(/^@+/, "").replace(/^wv\.gp\//i, "").toLowerCase().replace(/[^a-z0-9_.-]/g, "");
        const prevGid = String(curRoom.groupId || "").trim().toLowerCase();
        if (rawGid && rawGid !== prevGid) {
          if (!/^[a-z0-9_.-]{3,32}$/.test(rawGid)) {
            window.LuminaToast?.("Group ID must be 3–32 letters, numbers, or _");
            return;
          }
          if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
            const [uSnap, rSnap] = await Promise.all([
              window.LuminaFirebase.db.ref("users").once("value"),
              window.LuminaFirebase.db.ref("rooms").once("value"),
            ]);
            const allU = uSnap.val() || {};
            const allR = rSnap.val() || {};
            const taken = Object.values(allU).some((u) => u && String(u.username || "").replace(/^@+/, "").toLowerCase() === rawGid)
              || Object.entries(allR).some(([rid, r]) => rid !== editingRoomId && r && (
                String(r.pageUid || "").replace(/^@+/, "").toLowerCase() === rawGid ||
                String(r.groupId || "").replace(/^@+/, "").toLowerCase() === rawGid
              ));
            if (taken) {
              window.LuminaToast?.("That Group ID is already taken by another group or user.");
              return;
            }
            if (prevGid) {
              window.LuminaFirebase.db.ref(`groupIds/${prevGid.replace(/[.#$\[\]]/g, "_")}`).remove().catch(() => {});
            }
            window.LuminaFirebase.db.ref(`groupIds/${rawGid.replace(/[.#$\[\]]/g, "_")}`).set(editingRoomId).catch(() => {});
          }
          updates.groupId = rawGid;
        }
      }

      if (dpFile) {
        window.LuminaToast?.("Uploading profile photo...");
        updates.dp = await uploadFileToR2(dpFile, "group_avatars");
      }
      if (coverFile) {
        window.LuminaToast?.("Uploading cover photo...");
        updates.cover = await uploadFileToR2(coverFile, "group_covers");
      }

      rooms[editingRoomId] = { ...rooms[editingRoomId], ...updates };
      if (updates.dp && document.getElementById("ri-dp")) document.getElementById("ri-dp").src = updates.dp;
      if (updates.cover && document.getElementById("ri-cover")) document.getElementById("ri-cover").src = updates.cover;
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref(`rooms/${editingRoomId}`).update(updates);
      }
      if (document.getElementById("ri-edit-dp-file")) document.getElementById("ri-edit-dp-file").value = "";
      if (document.getElementById("ri-edit-cover-file")) document.getElementById("ri-edit-cover-file").value = "";
      refreshActiveRoomHeader();
      renderChatList();
      document.getElementById("room-info-modal").classList.add("hidden");
      window.LuminaToast?.("Channel / Group info updated!");
    } catch (err) {
      window.LuminaToast?.(`Failed to update info: ${err?.message || "Please retry"}`);
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Save Changes`;
      }
    }
  }

  function bindUI() {
    const chatSearchIn = document.getElementById("chat-search-input");
    const chatSearchClearBtn = document.getElementById("chat-search-clear-btn");
    const syncChatSearchClearBtn = () => {
      if (!chatSearchClearBtn || !chatSearchIn) return;
      chatSearchClearBtn.classList.toggle("hidden", !chatSearchIn.value.trim());
    };
    chatSearchIn?.addEventListener("input", () => {
      syncChatSearchClearBtn();
      renderChatList();
    });
    chatSearchClearBtn?.addEventListener("click", () => {
      if (chatSearchIn) {
        chatSearchIn.value = "";
        chatSearchIn.blur();
      }
      syncChatSearchClearBtn();
      renderChatList();
    });
    chatSearchIn?.addEventListener("keydown", async (e) => {
      if (e.key !== "Enter") return;
      const raw = (chatSearchIn.value || "").trim();
      const digits = raw.replace(/\D/g, "");
      if (digits.length >= 7) {
        e.preventDefault();
        const found = await findUserByPhone(raw);
        if (found) {
          chatSearchIn.value = "";
          renderChatList();
          openOrCreateDM(found);
        } else {
          window.LuminaToast?.("No Wavely user found for that phone number.");
        }
      }
    });
    document.querySelectorAll("[data-chat-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("chat-archived-glass-btn")?.classList.remove("active");
        const archLbl = document.getElementById("chat-archived-btn-label");
        if (archLbl) archLbl.textContent = "Archived";
        document.querySelectorAll("[data-chat-filter]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        currentFilter = (btn.dataset.chatFilter || "all").trim().toLowerCase();
        if (chatSearchIn && chatSearchIn.value.trim()) {
          chatSearchIn.value = "";
        }
        syncChatSearchClearBtn();
        renderChatList();
        const listBox = document.getElementById("chat-list-container");
        if (listBox) listBox.scrollTop = 0;
      });
    });

    document.getElementById("chat-back-btn")?.addEventListener("click", closeRoom);
    document.getElementById("chat-send-btn")?.addEventListener("click", () => sendMessage());

    const input = document.getElementById("chat-message-input");
    const autoResizeChatInput = () => {
      if (!input) return;
      input.style.height = "auto";
      input.style.height = Math.min(136, Math.max(38, input.scrollHeight)) + "px";
    };
    window._resetChatInputHeight = () => {
      if (!input) return;
      input.style.height = "38px";
    };
    input?.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
        const isMobileTouch = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "")
          || (window.matchMedia && window.matchMedia("(pointer: coarse)").matches && window.innerWidth <= 900);
        if (!isMobileTouch) {
          e.preventDefault();
          sendMessage();
        }
      }
    });
    input?.addEventListener("input", (e) => {
      autoResizeChatInput();
      handleMentionInput(e);
      if (activeRoomId) {
        if ((input.value || "").trim().length > 0) {
          setMyChatActivity("typing", 3800);
        } else {
          clearMyChatActivity("typing");
        }
      }
    });

    window.addEventListener("beforeunload", () => clearMyChatActivity());

    document.getElementById("chat-sticker-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const pop = document.getElementById("sticker-popover");
      if (!pop) return;
      const willOpen = pop.classList.contains("hidden");
      pop.classList.toggle("hidden");
      if (willOpen) {
        renderStickerGrid();
        if (activeStickerTab === "favorites") {
          setMyChatActivity("choosing_sticker", 0);
        }
      } else {
        clearMyChatActivity("choosing_sticker");
      }
    });
    document.addEventListener("click", (e) => {
      const pop = document.getElementById("sticker-popover");
      if (pop && !pop.classList.contains("hidden") && !pop.contains(e.target) && !e.target.closest?.("#chat-sticker-btn")) {
        pop.classList.add("hidden");
        clearMyChatActivity("choosing_sticker");
      }
    });

    const openActiveRoomProfile = () => {
      if (!activeRoomId) return;
      const room = rooms[activeRoomId];
      if (!room) return;
      if (room.type === "dm") {
        const otherUid = getOtherUserIdInDM(room);
        if (otherUid && usersDirectory[otherUid]) {
          showProfileModal(usersDirectory[otherUid]);
          return;
        }
        showProfileModal(window.LuminaFirebase.profile);
        return;
      }
      openRoomInfoModal(room);
    };
    document.getElementById("active-room-meta-trigger")?.addEventListener("click", openActiveRoomProfile);
    document.getElementById("active-room-dp")?.addEventListener("click", openActiveRoomProfile);

    document.getElementById("close-room-info-modal")?.addEventListener("click", () => {
      document.getElementById("room-info-modal").classList.add("hidden");
    });
    document.getElementById("ri-save-btn")?.addEventListener("click", saveRoomAdminEdits);

    document.getElementById("chat-unblock-inline-btn")?.addEventListener("click", () => {
      const otherUid = getOtherUserIdInDM(rooms[activeRoomId]);
      if (otherUid) toggleBlockUser(otherUid);
    });

    document.getElementById("cancel-reply-btn")?.addEventListener("click", () => {
      replyingTo = null;
      document.getElementById("reply-preview-bar").classList.add("hidden");
    });

    document.getElementById("chat-mute-btn")?.addEventListener("click", () => {
      if (!activeRoomId) return;
      toggleMuteRoom(activeRoomId);
    });

    document.getElementById("chat-wallpaper-btn")?.addEventListener("click", () => {
      if (!activeRoomId) return;
      const existing = getRoomWallpaper(activeRoomId);
      if (existing) {
        openWallpaperActionSheet(activeRoomId);
      } else {
        document.getElementById("chat-wallpaper-file")?.click();
      }
    });

    document.getElementById("chat-wallpaper-file")?.addEventListener("change", async (e) => {
      const rawFile = e.target.files?.[0];
      e.target.value = "";
      if (!rawFile || !activeRoomId) return;
      let file = rawFile;
      let readyDataUrl = null;
      if (window.LuminaCropper?.open) {
        const cropped = await window.LuminaCropper.open({
          file: rawFile,
          shape: "wallpaper",
          title: "Move and scale wallpaper",
        });
        if (!cropped) return;
        file = cropped instanceof Blob ? cropped : (cropped.file || rawFile);
        readyDataUrl = cropped?.dataUrl || null;
      }
      try {
        const dataUrl = readyDataUrl || await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        saveRoomWallpaper(activeRoomId, dataUrl);
        applyRoomWallpaper(activeRoomId);
        window.LuminaToast?.("Chat wallpaper updated!");
      } catch (err) {
        window.LuminaToast?.("Wallpaper save failed (image too large)");
      }
    });

    document.getElementById("chat-attach-btn")?.addEventListener("click", () => {
      document.getElementById("chat-file-input")?.click();
    });
    document.getElementById("chat-file-input")?.addEventListener("change", handleFileAttachment);
    document.getElementById("chat-voice-btn")?.addEventListener("click", toggleVoiceRecording);

    const scroller = document.getElementById("chat-messages-scroll");
    const scrollBtn = document.getElementById("scroll-bottom-btn");
    scroller?.addEventListener("scroll", () => {
      const distFromBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight;
      scrollBtn.classList.toggle("hidden", distFromBottom < 140);
    });
    scrollBtn?.addEventListener("click", () => {
      scrollToBottom(true);
      if (activeRoomId) markRoomAsRead(activeRoomId);
    });

    document.getElementById("close-user-profile-modal")?.addEventListener("click", () => {
      document.getElementById("user-profile-modal").classList.add("hidden");
    });

    document.getElementById("new-dm-btn")?.addEventListener("click", () => {
      renderNewChatUsersList();
      document.getElementById("new-chat-modal").classList.remove("hidden");
      document.getElementById("new-chat-user-search")?.focus();
    });
    document.getElementById("close-new-chat-modal")?.addEventListener("click", () => {
      document.getElementById("new-chat-modal").classList.add("hidden");
    });
    document.getElementById("new-chat-user-search")?.addEventListener("input", renderNewChatUsersList);
    document.getElementById("nc-tab-my-contacts")?.addEventListener("click", () => {
      activeNewChatTab = "my";
      document.getElementById("nc-tab-my-contacts")?.classList.add("active");
      document.getElementById("nc-tab-all-users")?.classList.remove("active");
      renderNewChatUsersList();
    });
    document.getElementById("nc-tab-all-users")?.addEventListener("click", () => {
      activeNewChatTab = "all";
      document.getElementById("nc-tab-all-users")?.classList.add("active");
      document.getElementById("nc-tab-my-contacts")?.classList.remove("active");
      renderNewChatUsersList();
    });
    bindSaveContactModal();
    if (window.LuminaBindPullDownSearch) {
      window.LuminaBindPullDownSearch(
        document.getElementById("chat-list-container"),
        document.getElementById("chat-pulldown-search"),
        document.getElementById("chat-search-input"),
        document.getElementById("chat-pulldown-archived")
      );
    }
    document.getElementById("chat-archived-glass-btn")?.addEventListener("click", () => {
      const btn = document.getElementById("chat-archived-glass-btn");
      const label = document.getElementById("chat-archived-btn-label");
      if (currentFilter === "archived") {
        currentFilter = "all";
        btn?.classList.remove("active");
        if (label) label.textContent = "Archived";
        document.querySelectorAll("[data-chat-filter]").forEach((b) => {
          b.classList.toggle("active", b.dataset.chatFilter === "all");
        });
      } else {
        currentFilter = "archived";
        btn?.classList.add("active");
        if (label) label.textContent = "Back to Messages";
        document.querySelectorAll("[data-chat-filter]").forEach((b) => b.classList.remove("active"));
      }
      renderChatList();
    });
    document.getElementById("ri-remove-dp-btn")?.addEventListener("click", async () => {
      if (!editingRoomId || !rooms[editingRoomId]) return;
      if (!isRoomAdmin(rooms[editingRoomId], window.LuminaFirebase.profile)) {
        window.LuminaToast?.("Only Admins can remove the profile photo.");
        return;
      }
      const defaultDp = "./assets/wavely-logo.png";
      rooms[editingRoomId].dp = defaultDp;
      if (document.getElementById("ri-dp")) document.getElementById("ri-dp").src = defaultDp;
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref(`rooms/${editingRoomId}`).update({ dp: defaultDp }).catch(() => {});
      }
      refreshActiveRoomHeader();
      renderChatList();
      window.LuminaToast?.("Profile photo reset to default!");
    });
    document.getElementById("ri-remove-cover-btn")?.addEventListener("click", async () => {
      if (!editingRoomId || !rooms[editingRoomId]) return;
      if (!isRoomAdmin(rooms[editingRoomId], window.LuminaFirebase.profile)) {
        window.LuminaToast?.("Only Admins can remove the cover photo.");
        return;
      }
      rooms[editingRoomId].cover = "";
      if (document.getElementById("ri-cover")) document.getElementById("ri-cover").src = "";
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref(`rooms/${editingRoomId}`).update({ cover: "" }).catch(() => {});
      }
      refreshActiveRoomHeader();
      window.LuminaToast?.("Cover photo removed!");
    });
    document.getElementById("nc-new-group-btn")?.addEventListener("click", () => {
      document.getElementById("new-chat-modal").classList.add("hidden");
      window.WavelyOpenCreateRoom?.("group");
    });
    document.getElementById("nc-new-channel-btn")?.addEventListener("click", () => {
      document.getElementById("new-chat-modal").classList.add("hidden");
      window.WavelyOpenCreateRoom?.("channel");
    });
    document.getElementById("nc-self-chat-btn")?.addEventListener("click", () => {
      document.getElementById("new-chat-modal").classList.add("hidden");
      openSelfNotesChat();
    });
    document.getElementById("new-group-btn")?.addEventListener("click", createNewGroup);

    // Message Long-Press Context Menu Actions
    const msgOverlay = document.getElementById("msg-context-overlay");
    msgOverlay?.addEventListener("click", (e) => {
      if (e.target === msgOverlay) closeMsgContextMenu();
    });
    document.getElementById("msg-ctx-fav-sticker")?.addEventListener("click", () => {
      const m = contextMsg;
      closeMsgContextMenu();
      if (m && m.stickerUrl) {
        if (isStickerFavorited(m.stickerUrl)) {
          removeFavoriteSticker(m.stickerUrl);
        } else {
          saveFavoriteSticker(m.stickerUrl, m.stickerType || "image");
        }
      }
    });
    document.getElementById("msg-ctx-add-pack")?.addEventListener("click", () => {
      const m = contextMsg;
      closeMsgContextMenu();
      if (!m || !m.stickerUrl) return;
      if (m.stickerPackId) {
        try {
          const cur = JSON.parse(localStorage.getItem("wavely_saved_packs_v1") || '["duck","buddy_bear"]');
          const next = Array.from(new Set([...cur, m.stickerPackId]));
          localStorage.setItem("wavely_saved_packs_v1", JSON.stringify(next));
          const uid = window.LuminaFirebase?.profile?.uid;
          if (uid && window.LuminaFirebase?.db) {
            window.LuminaFirebase.db.ref(`users/${uid}/savedStickerPacks`).set(next).catch(() => {});
          }
        } catch {}
        window.LuminaToast?.(`Saved "${m.stickerPackName || "Sticker Pack"}" to your Sticker Packs!`);
      } else {
        if (!favoriteStickers.some((s) => s.url === m.stickerUrl)) {
          saveFavoriteSticker(m.stickerUrl, m.stickerType || "image");
        }
        window.LuminaToast?.("Sticker saved to your Sticker Collection!");
      }
    });
    document.getElementById("msg-ctx-reply")?.addEventListener("click", () => {
      if (contextMsg) startReplyTo(contextMsg);
      closeMsgContextMenu();
    });
    document.getElementById("msg-ctx-copy")?.addEventListener("click", () => {
      if (contextMsg?.text) {
        navigator.clipboard?.writeText(contextMsg.text).catch(() => {});
        window.LuminaToast?.("Message copied!");
      }
      closeMsgContextMenu();
    });
    document.getElementById("msg-ctx-ask-ai")?.addEventListener("click", () => {
      const m = contextMsg;
      closeMsgContextMenu();
      if (!m || !activeRoomId) return;
      const room = rooms[activeRoomId];
      const roomName = room ? getRoomDisplayInfo(room).name : "Wavely";
      const snippet = m.text || (m.audioUrl ? "🎤 Voice message" : m.attachmentName ? `📎 ${m.attachmentName}` : "Media");
      window.LuminaAI?.askAboutMessage?.({
        sender: m.senderName || "Member",
        text: snippet,
        roomName,
        mediaUrl: m.attachmentUrl || "",
      });
    });
    document.getElementById("msg-ctx-info")?.addEventListener("click", () => {
      const m = contextMsg;
      closeMsgContextMenu();
      if (m) openMessageInfoModal(m);
    });
    document.getElementById("msg-ctx-star")?.addEventListener("click", () => {
      const m = contextMsg;
      closeMsgContextMenu();
      if (m && activeRoomId) window.LuminaNextLevel?.toggleStarMessage?.(activeRoomId, m);
    });
    document.getElementById("msg-ctx-forward")?.addEventListener("click", () => {
      const m = contextMsg;
      closeMsgContextMenu();
      if (m) openForwardModal(m);
    });
    document.getElementById("msg-ctx-delete")?.addEventListener("click", () => {
      const m = contextMsg;
      closeMsgContextMenu();
      if (m) openDeleteConfirmModal(activeRoomId, m);
    });

    const delModal = document.getElementById("delete-msg-confirm-modal");
    const closeDelModal = () => {
      pendingDeleteTarget = null;
      delModal?.classList.add("hidden");
    };
    document.getElementById("close-delete-confirm")?.addEventListener("click", closeDelModal);
    document.getElementById("btn-delete-cancel")?.addEventListener("click", closeDelModal);
    delModal?.addEventListener("click", (e) => { if (e.target === delModal) closeDelModal(); });
    document.getElementById("btn-delete-for-me")?.addEventListener("click", () => {
      const target = pendingDeleteTarget;
      closeDelModal();
      if (target) deleteMessage(target.roomId, target.msg, "me");
    });
    document.getElementById("btn-delete-for-everyone")?.addEventListener("click", () => {
      const target = pendingDeleteTarget;
      closeDelModal();
      if (target) deleteMessage(target.roomId, target.msg, "everyone");
    });

    // Chat List Long-Press Preview & Actions
    const cpOverlay = document.getElementById("chat-preview-overlay");
    cpOverlay?.addEventListener("click", (e) => {
      if (e.target === cpOverlay) closeChatPreviewMenu();
    });
    document.getElementById("cp-pin")?.addEventListener("click", () => {
      const rId = contextRoomId;
      closeChatPreviewMenu();
      if (!rId) return;
      
      const idx = pinnedRooms.indexOf(rId);
      if (idx >= 0) {
        pinnedRooms.splice(idx, 1);
        window.LuminaToast?.("Chat unpinned");
      } else {
        if (pinnedRooms.length >= MAX_USER_PINNED_CHATS) {
          window.LuminaToast?.(`You can pin up to ${MAX_USER_PINNED_CHATS} chats`);
          return;
        }
        pinnedRooms.unshift(rId);
        window.LuminaToast?.("Chat pinned to top!");
      }
      localStorage.setItem(lsKey("lumina_pinned_chats"), JSON.stringify(pinnedRooms));
      const myUid = window.LuminaFirebase.profile?.uid;
      if (myUid && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        window.LuminaFirebase.db.ref(`users/${myUid}/pinnedChats`).set(pinnedRooms).catch(() => {});
      }
      renderChatList();
    });
    document.getElementById("cp-unread")?.addEventListener("click", () => {
      const rId = contextRoomId;
      closeChatPreviewMenu();
      if (!rId) return;
      manualUnreadRooms[rId] = !manualUnreadRooms[rId];
      localStorage.setItem(lsKey("lumina_manual_unread"), JSON.stringify(manualUnreadRooms));
      renderChatList();
    });
    document.getElementById("wavely-secret-exit-btn")?.addEventListener("click", () => {
      document.getElementById("wavely-secret-chats-screen")?.classList.add("hidden");
    });
    document.getElementById("wavely-secret-lock-btn")?.addEventListener("click", () => {
      document.getElementById("wavely-secret-chats-screen")?.classList.add("hidden");
      window.LuminaToast?.("Secret Chats locked.");
    });
    document.getElementById("cp-hide-secret")?.addEventListener("click", async () => {
      const rId = contextRoomId;
      closeChatPreviewMenu();
      if (!rId || isSavedMessagesRoom(rId)) return;
      if (!window.WavelyHasSecretPin?.()) {
        await window.WavelySyncSecretVault?.();
      }
      if (!window.WavelyHasSecretPin?.()) {
        window._wavelyPendingSecretRoomId = rId;
        window.LuminaToast?.("Set your Secret PIN & Recovery Email once to move chats to Secrets.");
        window.WavelyOpenSecretSetupModal?.();
        return;
      }
      if (hiddenRooms[rId]) {
        delete hiddenRooms[rId];
        saveHiddenRoomsState();
        renderChatList();
        renderStatusFeed();
        window.LuminaToast?.("Chat moved back to main list.");
      } else {
        window.WavelyHideRoomWithAnimation(rId);
      }
    });
    document.getElementById("cp-archive")?.addEventListener("click", () => {
      const rId = contextRoomId;
      closeChatPreviewMenu();
      if (!rId) return;
      archivedRooms[rId] = !archivedRooms[rId];
      localStorage.setItem(lsKey("lumina_archived_rooms"), JSON.stringify(archivedRooms));
      renderChatList();
      window.LuminaToast?.(archivedRooms[rId] ? "Chat archived" : "Chat unarchived");
    });
    document.getElementById("cp-mute")?.addEventListener("click", () => {
      const rId = contextRoomId;
      closeChatPreviewMenu();
      if (rId) toggleMuteRoom(rId);
    });
    document.getElementById("cp-disappear")?.addEventListener("click", () => {
      const rId = contextRoomId;
      closeChatPreviewMenu();
      if (rId) cycleDisappearingMessages(rId);
    });
    document.getElementById("cp-clear")?.addEventListener("click", () => {
      const rId = contextRoomId;
      closeChatPreviewMenu();
      if (rId) clearChatMessages(rId);
    });
    document.getElementById("cp-block")?.addEventListener("click", () => {
      const rId = contextRoomId;
      closeChatPreviewMenu();
      const otherUid = getOtherUserIdInDM(rooms[rId]);
      if (otherUid) toggleBlockUser(otherUid);
    });
    // Wavely v3.2: Confirm Delete Chat, Exit Group (2 options), and Pin Message Duration (1d/7d/30d/Forever)
    document.getElementById("wcd-cancel")?.addEventListener("click", () => {
      pendingDeleteRoomId = null;
      document.getElementById("wavely-confirm-delete-modal")?.classList.add("hidden");
    });
    document.getElementById("wcd-confirm")?.addEventListener("click", () => {
      const rid = pendingDeleteRoomId;
      pendingDeleteRoomId = null;
      document.getElementById("wavely-confirm-delete-modal")?.classList.add("hidden");
      if (rid) performDeleteChatRoom(rid);
    });
    document.getElementById("weg-cancel")?.addEventListener("click", () => {
      pendingExitRoomId = null;
      document.getElementById("wavely-exit-group-modal")?.classList.add("hidden");
    });
    document.getElementById("weg-exit-only")?.addEventListener("click", () => executeExitGroup(false));
    document.getElementById("weg-exit-delete")?.addEventListener("click", () => executeExitGroup(true));

    let pendingPinMsg = null;
    document.getElementById("msg-ctx-pin")?.addEventListener("click", () => {
      const m = contextMsg;
      closeMsgContextMenu();
      if (!m || !activeRoomId) return;
      pendingPinMsg = m;
      document.getElementById("wavely-pin-duration-modal")?.classList.remove("hidden");
    });
    document.getElementById("wpin-cancel")?.addEventListener("click", () => {
      pendingPinMsg = null;
      document.getElementById("wavely-pin-duration-modal")?.classList.add("hidden");
    });
    document.querySelectorAll("[data-wpin-days]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const days = Number(btn.dataset.wpinDays || 0);
        const m = pendingPinMsg;
        pendingPinMsg = null;
        document.getElementById("wavely-pin-duration-modal")?.classList.add("hidden");
        if (!m || !activeRoomId || !rooms[activeRoomId]) return;
        const pinObj = {
          msgId: m.id,
          text: m.text || (m.audioUrl ? "Voice message" : m.attachmentName || "Media"),
          senderName: m.senderName || "User",
          pinnedAt: Date.now(),
          expiresAt: days > 0 ? Date.now() + days * 86400000 : null,
          durationLabel: days > 0 ? `${days} day${days > 1 ? "s" : ""}` : "Forever"
        };
        rooms[activeRoomId].pinnedMessage = pinObj;
        if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
          await window.LuminaFirebase.db.ref(`rooms/${activeRoomId}/pinnedMessage`).set(pinObj).catch(() => {});
        }
        renderPinnedMessageBanner(activeRoomId);
        window.LuminaToast?.(`Message pinned (${pinObj.durationLabel})!`);
      });
    });

    document.getElementById("cp-delete")?.addEventListener("click", () => {
      const rId = contextRoomId;
      closeChatPreviewMenu();
      if (rId) deleteChatRoom(rId);
    });

    document.getElementById("close-msg-info")?.addEventListener("click", closeMessageInfoModal);
    document.getElementById("msg-info-modal")?.addEventListener("click", (e) => {
      if (e.target.id === "msg-info-modal") closeMessageInfoModal();
    });
    document.getElementById("close-forward-modal")?.addEventListener("click", () => {
      document.getElementById("forward-modal").classList.add("hidden");
    });

    document.getElementById("add-status-btn")?.addEventListener("click", () => {
      document.getElementById("status-composer-modal").classList.remove("hidden");
    });
    document.getElementById("close-status-composer")?.addEventListener("click", () => {
      document.getElementById("status-composer-modal").classList.add("hidden");
    });
    document.getElementById("publish-status-btn")?.addEventListener("click", publishRichStatus);
    document.getElementById("close-status-viewer")?.addEventListener("click", () => {
      activeStatusId = null;
      document.getElementById("status-viewer-modal").classList.add("hidden");
    });
    document.getElementById("sv-reply-send")?.addEventListener("click", sendStatusReply);
  }

  function persistFavoriteStickers() {
    // Keep only compact entries in localStorage so iOS Safari never throws QuotaExceededError
    const compactFavs = favoriteStickers.filter((s) => s?.url && (!String(s.url).startsWith("data:") || String(s.url).length < 180000)).slice(0, 40);
    try {
      localStorage.setItem(lsKey("lumina_fav_stickers"), JSON.stringify(compactFavs));
    } catch (_) {
      try {
        const httpOnly = compactFavs.filter((s) => !String(s.url).startsWith("data:")).slice(0, 25);
        localStorage.setItem(lsKey("lumina_fav_stickers"), JSON.stringify(httpOnly));
      } catch (_) {}
    }
    const myUid = window.LuminaFirebase.profile?.uid;
    if (myUid && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref(`userFavoriteStickers/${myUid}`).set(compactFavs).catch(() => {});
    }
    try { renderStickerGrid(); } catch (_) {}
  }

  function normalizeStickerUrl(u) {
    return String(u || "").trim().replace(/[?#].*$/, "");
  }

  function isStickerFavorited(url) {
    const norm = normalizeStickerUrl(url);
    if (!norm) return false;
    return (favoriteStickers || []).some((s) => s && normalizeStickerUrl(s.url) === norm);
  }

  function dedupeFavoriteStickers(list) {
    const seen = new Set();
    const out = [];
    (list || []).forEach((s) => {
      if (!s || !s.url) return;
      const norm = normalizeStickerUrl(s.url);
      if (!norm || seen.has(norm)) return;
      seen.add(norm);
      out.push(s);
    });
    return out;
  }

  function saveFavoriteSticker(url, type = "image") {
    if (!url) return false;
    const isSnd = String(type || "").toLowerCase() === "video" || String(type || "").toLowerCase() === "audio";
    window.__wavelyStickerSubTab = isSnd ? "sound" : "normal";
    window.__wavelyRecordRecentSticker?.(url, type);
    favoriteStickers = dedupeFavoriteStickers(favoriteStickers);
    if (!isStickerFavorited(url)) {
      favoriteStickers.unshift({ id: "stk_" + Date.now(), url: String(url).trim(), type });
      favoriteStickers = favoriteStickers.slice(0, 80);
      persistFavoriteStickers();
      window.LuminaToast?.("Added to Favourites!");
      return true;
    } else {
      window.LuminaToast?.("Already in Favourites.");
      return false;
    }
  }

  function removeFavoriteSticker(url) {
    if (!url) return;
    const norm = normalizeStickerUrl(url);
    favoriteStickers = (favoriteStickers || []).filter((s) => s && normalizeStickerUrl(s.url) !== norm);
    persistFavoriteStickers();
    window.LuminaToast?.("Removed from Favourites.");
  }

  function openFavStickerRemoveMenu(url) {
    contextFavStickerUrl = url;
    document.getElementById("fav-sticker-ctx-overlay")?.classList.remove("hidden");
  }

  function closeFavStickerRemoveMenu() {
    contextFavStickerUrl = null;
    document.getElementById("fav-sticker-ctx-overlay")?.classList.add("hidden");
  }

  function saveRecentEmoji(em) {
    if (!em) return;
    recentEmojis = [em, ...recentEmojis.filter((x) => x !== em)].slice(0, 24);
    try { localStorage.setItem(RECENT_EMOJI_KEY, JSON.stringify(recentEmojis)); } catch {}
  }

  function insertEmojiIntoInput(em) {
    const input = document.getElementById("chat-message-input");
    if (!input || !em) return;
    const start = typeof input.selectionStart === "number" ? input.selectionStart : input.value.length;
    const end = typeof input.selectionEnd === "number" ? input.selectionEnd : input.value.length;
    const before = input.value.slice(0, start);
    const after = input.value.slice(end);
    input.value = before + em + after;
    const nextPos = start + em.length;
    try {
      input.setSelectionRange(nextPos, nextPos);
    } catch {}
    input.dispatchEvent(new Event("input", { bubbles: true }));
    saveRecentEmoji(em);
  }

  function backspaceChatInput() {
    const input = document.getElementById("chat-message-input");
    if (!input || !input.value) return;
    const start = typeof input.selectionStart === "number" ? input.selectionStart : input.value.length;
    const end = typeof input.selectionEnd === "number" ? input.selectionEnd : input.value.length;
    if (start !== end) {
      input.value = input.value.slice(0, start) + input.value.slice(end);
      try { input.setSelectionRange(start, start); } catch {}
    } else if (start > 0) {
      const before = input.value.slice(0, start);
      const after = input.value.slice(start);
      let trimmed = "";
      if (typeof Intl !== "undefined" && Intl.Segmenter) {
        const segs = Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(before), (s) => s.segment);
        segs.pop();
        trimmed = segs.join("");
      } else {
        const chars = Array.from(before);
        chars.pop();
        trimmed = chars.join("");
      }
      input.value = trimmed + after;
      try { input.setSelectionRange(trimmed.length, trimmed.length); } catch {}
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function bindStickerDrawerControls() {
    if (window._luminaStickerDrawerBound) return;
    window._luminaStickerDrawerBound = true;
    document.querySelectorAll("[data-sticker-tab]").forEach((t) => {
      t.addEventListener("click", () => {
        activeStickerTab = t.dataset.stickerTab;
        document.querySelectorAll("[data-sticker-tab]").forEach((b) => b.classList.toggle("active", b === t));
        if (activeStickerTab === "favorites") {
          setMyChatActivity("choosing_sticker", 0);
        } else {
          clearMyChatActivity("choosing_sticker");
        }
        renderStickerGrid();
      });
    });
    document.getElementById("tg-emoji-backspace-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      backspaceChatInput();
    });
    document.getElementById("tg-emoji-search-input")?.addEventListener("input", (e) => {
      emojiSearchQuery = (e.target.value || "").trim().toLowerCase();
      renderStickerGrid();
    });
    document.getElementById("fav-stk-remove-btn")?.addEventListener("click", () => {
      const u = contextFavStickerUrl;
      closeFavStickerRemoveMenu();
      if (u) removeFavoriteSticker(u);
    });
    document.getElementById("fav-stk-cancel-btn")?.addEventListener("click", closeFavStickerRemoveMenu);
    document.getElementById("fav-sticker-ctx-overlay")?.addEventListener("click", (e) => {
      if (e.target.id === "fav-sticker-ctx-overlay") closeFavStickerRemoveMenu();
    });
    document.getElementById("create-media-sticker-btn")?.addEventListener("click", () => {
      setMyChatActivity("creating_sticker", 25000);
      document.getElementById("sticker-media-input")?.click();
    });
    document.getElementById("sticker-media-input")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file || !activeRoomId) {
        clearMyChatActivity("creating_sticker");
        return;
      }
      const isVid = file.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv)$/i.test(file.name || "");
      document.getElementById("sticker-popover")?.classList.add("hidden");
      clearMyChatActivity("choosing_sticker");
      if (isVid) {
        openMediaCaptionModal([file], "sticker");
      } else {
        await createAndSendSticker(file, false, null, null, activeRoomId);
      }
    });
  }

  async function createAndSendSticker(file, isVid, startSec, endSec, lockedRoomId) {
    if (!file || !lockedRoomId) return;
    setMyChatActivity("creating_sticker", 0, lockedRoomId);
    const progressEl = document.getElementById("chat-upload-progress");
    const labelEl = document.getElementById("chat-upload-label");
    const prefix = isVid ? "Creating your video sticker" : "Creating your photo sticker";
    if (labelEl) labelEl.textContent = `${prefix}... 0%`;
    progressEl?.classList.remove("hidden");

    try {
      const uploadFile = isVid ? file : await compressPhotoToStandard(file, 720, 0.94);
      let url = "";
      try {
        url = await uploadFileToR2WithProgress(
          uploadFile,
          "stickers",
          {
            mode: isVid ? "sticker" : "raw",
            startSec: isVid ? startSec : null,
            endSec: isVid ? endSec : null
          },
          (pct) => {
            const disp = isVid ? Math.min(90, Math.round(pct * 0.85)) : pct;
            if (labelEl) labelEl.textContent = `${prefix}... ${disp}%`;
          },
          () => {
            if (isVid && labelEl) labelEl.textContent = `${prefix}... 92%`;
          }
        );
      } catch (primaryErr) {
        if (!isVid) throw primaryErr;
        // Fallback: if backend ffmpeg transcode stalls/fails at 92%, upload raw video directly to R2!
        if (labelEl) labelEl.textContent = `${prefix}... 95%`;
        url = await uploadFileToR2WithProgress(
          uploadFile,
          "stickers",
          { mode: "raw" },
          (pct) => {
            if (labelEl) labelEl.textContent = `${prefix}... ${Math.max(92, Math.min(99, pct))}%`;
          }
        );
      }
      if (labelEl) labelEl.textContent = `${prefix}... 100%`;
      const sType = isVid ? "video" : "image";
      try { saveFavoriteSticker(url, sType); } catch (_) {}
      sendMessage({ _targetRoomId: lockedRoomId, text: "", isSticker: true, stickerUrl: url, stickerType: sType });
    } catch (stkErr) {
      console.error("[Sticker] Creation/upload failed:", stkErr);
      window.LuminaToast?.(`Sticker failed: ${stkErr?.message || "Connection error"} — tap Retry.`);
      addFailedUploadBubble(lockedRoomId, {
        kind: isVid ? "video_sticker" : "photo_sticker",
        files: [file],
        caption: "",
        quality: "standard",
        startSec,
        endSec,
        previewName: isVid ? "Video Sticker" : "Photo Sticker"
      });
    } finally {
      progressEl?.classList.add("hidden");
      clearMyChatActivity("creating_sticker", lockedRoomId);
    }
  }

  function renderStickerGrid() {
    bindStickerDrawerControls();
    const grid = document.getElementById("sticker-grid");
    if (!grid) return;
    const isEmojiTab = activeStickerTab === "emoji";
    document.getElementById("tg-emoji-tools")?.classList.toggle("hidden", !isEmojiTab);
    document.getElementById("tg-emoji-backspace-btn")?.classList.toggle("hidden", !isEmojiTab);
    document.getElementById("create-media-sticker-btn")?.classList.toggle("hidden", isEmojiTab);
    document.querySelectorAll("[data-sticker-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.stickerTab === activeStickerTab);
    });
    if (activeStickerTab === "favorites") {
      grid.classList.remove("tg-emoji-mode");
      grid.classList.add("fav-mode");

      if (!window.__wavelyStickerSubTab) window.__wavelyStickerSubTab = "sound";
      const subTab = window.__wavelyStickerSubTab; // "sound" | "normal"

      const isSoundSticker = (st) => {
        const t = String(st?.type || "").toLowerCase();
        const u = String(st?.url || "").toLowerCase();
        return t === "video" || t === "audio" || u.endsWith(".mp4") || u.endsWith(".webm") || u.endsWith(".mov") || u.startsWith("data:video/");
      };

      const readRecentStickers = () => {
        try {
          const parsed = JSON.parse(localStorage.getItem(lsKey("wavely_recent_stickers_v54")) || "{}");
          return {
            sound: Array.isArray(parsed.sound) ? parsed.sound : [],
            normal: Array.isArray(parsed.normal) ? parsed.normal : [],
          };
        } catch (_) {
          return { sound: [], normal: [] };
        }
      };
      const recordRecentSticker = (url, type, packId = "", packName = "") => {
        if (!url) return;
        const bucket = isSoundSticker({ url, type }) ? "sound" : "normal";
        const store = readRecentStickers();
        store[bucket] = [{ url, type: type || (bucket === "sound" ? "video" : "image"), packId, packName }, ...store[bucket].filter((x) => x && x.url !== url)].slice(0, 15);
        try { localStorage.setItem(lsKey("wavely_recent_stickers_v54"), JSON.stringify(store)); } catch (_) {}
      };
      window.__wavelyRecordRecentSticker = recordRecentSticker;

      const allIndexed = (favoriteStickers || []).map((s, idx) => ({ ...s, idx })).filter((s) => s && s.url);
      const soundStickers = allIndexed.filter(isSoundSticker);
      const normalStickers = allIndexed.filter((s) => !isSoundSticker(s));

      const recentStore = readRecentStickers();
      const recentList = (subTab === "sound" ? recentStore.sound : recentStore.normal).slice(0, 15);
      const recentUrls = new Set(recentList.map((x) => x.url));

      const savedPackIds = (() => {
        try { return JSON.parse(localStorage.getItem("wavely_saved_packs_v1") || '["duck","buddy_bear"]'); }
        catch { return ["duck", "buddy_bear"]; }
      })();
      const savePackIdList = (arr) => {
        const uniq = Array.from(new Set(arr));
        try { localStorage.setItem("wavely_saved_packs_v1", JSON.stringify(uniq)); } catch {}
        const uid = window.LuminaFirebase?.profile?.uid;
        if (uid && window.LuminaFirebase?.db) {
          window.LuminaFirebase.db.ref(`users/${uid}/savedStickerPacks`).set(uniq).catch(() => {});
        }
        return uniq;
      };
      const WAVELY_CHAR_PACKS = window.WavelyGetCharacterStickerPacks ? window.WavelyGetCharacterStickerPacks() : [];
      const savedPacks = WAVELY_CHAR_PACKS.filter((p) => savedPackIds.includes(p.id));
      const storePacks = WAVELY_CHAR_PACKS.filter((p) => !savedPackIds.includes(p.id));

      const sectionsHtml = [];
      sectionsHtml.push(`
        <div class="wavely-stk-subtabs">
          <button type="button" class="wavely-stk-subtab ${subTab === "sound" ? "active" : ""}" data-stk-subtab="sound">
            <i class="fa-solid fa-volume-high"></i> Sound Stickers (${soundStickers.length})
          </button>
          <button type="button" class="wavely-stk-subtab ${subTab === "normal" ? "active" : ""}" data-stk-subtab="normal">
            <i class="fa-regular fa-note-sticky"></i> Normal Stickers (${normalStickers.length})
          </button>
        </div>
      `);

      const renderStickerBtn = (st, isSound, favIdx = -1) => `
        <button type="button" class="sticker-fav-item" data-stk-send-url="${escapeHtml(st.url)}" data-stk-send-type="${isSound ? "video" : "image"}" ${favIdx >= 0 ? `data-fav-idx="${favIdx}"` : ""} title="Tap to send • Hold to remove">
          ${isSound
            ? `<video data-blob-video="${st.url}" muted loop autoplay playsinline webkit-playsinline preload="auto"></video>`
            : `<img src="${st.url}" alt="Sticker" loading="lazy" />`}
        </button>
      `;

      if (recentList.length) {
        sectionsHtml.push(`
          <div class="sticker-fav-section">
            <div class="sticker-section-label"><i class="fa-regular fa-clock" style="color:var(--accent);"></i> Recently Used (${recentList.length}/15)</div>
            <div class="sticker-section-grid">
              ${recentList.map((r) => {
                const matchIdx = favoriteStickers.findIndex((f) => f && f.url === r.url);
                return renderStickerBtn(r, subTab === "sound", matchIdx);
              }).join("")}
            </div>
          </div>
        `);
      }

      if (subTab === "sound") {
        const restSound = soundStickers.filter((s) => !recentUrls.has(s.url));
        const listToShow = recentList.length ? restSound : soundStickers;
        if (listToShow.length) {
          sectionsHtml.push(`
            <div class="sticker-fav-section">
              <div class="sticker-section-label"><i class="fa-solid fa-volume-high" style="color:var(--accent);"></i> All Sound Stickers (${soundStickers.length})</div>
              <div class="sticker-section-grid">
                ${listToShow.map((s) => renderStickerBtn(s, true, s.idx)).join("")}
              </div>
            </div>
          `);
        } else if (!recentList.length) {
          sectionsHtml.push(`<div class="wavely-stk-empty"><i class="fa-solid fa-volume-high" style="font-size:1.6rem;opacity:0.5;margin-bottom:8px;display:block;"></i>No Sound Stickers yet.<br/>Tap <strong>+ Photo / Video</strong> above and pick a short video to create one!</div>`);
        }
      } else {
        const restNormal = normalStickers.filter((s) => !recentUrls.has(s.url));
        const listToShow = recentList.length ? restNormal : normalStickers;
        if (listToShow.length) {
          sectionsHtml.push(`
            <div class="sticker-fav-section">
              <div class="sticker-section-label"><i class="fa-regular fa-star" style="color:#fbbf24;"></i> Saved Normal Stickers (${normalStickers.length})</div>
              <div class="sticker-section-grid">
                ${listToShow.map((s) => renderStickerBtn(s, false, s.idx)).join("")}
              </div>
            </div>
          `);
        }
        const renderPackCard = (pack, isAdded) => `
          <div class="tg-stk-pack-card" data-pack-card="${pack.id}">
            <div class="tg-stk-pack-head">
              <div>
                <div class="tg-stk-pack-title">${escapeHtml(pack.title)}</div>
                <div class="tg-stk-pack-sub">${pack.items.length} stickers</div>
              </div>
              <button type="button" class="tg-stk-add-btn ${isAdded ? "added" : ""}" data-toggle-pack="${pack.id}">
                ${isAdded ? '<i class="fa-solid fa-check"></i> ADDED' : 'ADD'}
              </button>
            </div>
            <div class="tg-stk-char-grid">
              ${pack.items.map((url, sIdx) => `
                <button type="button" class="tg-stk-char-btn" data-char-pack="${pack.id}" data-char-idx="${sIdx}" title="Tap to send">
                  <img src="${url}" alt="${escapeHtml(pack.title)}" loading="lazy" />
                </button>
              `).join("")}
            </div>
          </div>
        `;
        savedPacks.forEach((p) => sectionsHtml.push(renderPackCard(p, true)));
        storePacks.forEach((p) => sectionsHtml.push(renderPackCard(p, false)));
      }

      grid.innerHTML = sectionsHtml.join("");

      grid.querySelectorAll("[data-stk-subtab]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          window.__wavelyStickerSubTab = btn.dataset.stkSubtab;
          renderStickerGrid();
          grid.scrollTop = 0;
        });
      });

      grid.querySelectorAll("[data-toggle-pack]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          const pid = btn.dataset.togglePack;
          const pack = WAVELY_CHAR_PACKS.find((x) => x.id === pid);
          if (!pack) return;
          if (savedPackIds.includes(pid)) {
            savePackIdList(savedPackIds.filter((x) => x !== pid));
            window.LuminaToast?.(`Removed "${pack.title}" sticker pack.`);
          } else {
            savePackIdList([...savedPackIds, pid]);
            window.LuminaToast?.(`Added "${pack.title}" sticker pack!`);
          }
          renderStickerGrid();
        });
      });

      grid.querySelectorAll("[data-char-pack]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const pack = WAVELY_CHAR_PACKS.find((x) => x.id === btn.dataset.charPack);
          const url = pack?.items?.[Number(btn.dataset.charIdx)];
          if (!url) return;
          recordRecentSticker(url, "image", pack.id, pack.title);
          document.getElementById("sticker-popover")?.classList.add("hidden");
          clearMyChatActivity("choosing_sticker");
          sendMessage({
            text: "",
            isSticker: true,
            stickerUrl: url,
            stickerType: "image",
            stickerPackId: pack.id,
            stickerPackName: pack.title,
          });
        });
      });

      grid.querySelectorAll("[data-stk-send-url]").forEach((btn) => {
        let holdTimer = null;
        let longPressed = false;
        const url = btn.dataset.stkSendUrl;
        const stType = btn.dataset.stkSendType || "image";
        if (!url) return;

        btn.addEventListener("touchstart", () => {
          longPressed = false;
          holdTimer = setTimeout(() => {
            longPressed = true;
            openFavStickerRemoveMenu(url);
          }, 420);
        }, { passive: true });
        btn.addEventListener("touchmove", () => { clearTimeout(holdTimer); }, { passive: true });
        btn.addEventListener("touchend", () => { clearTimeout(holdTimer); });
        btn.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          openFavStickerRemoveMenu(url);
        });
        btn.addEventListener("click", (e) => {
          if (longPressed) {
            e.preventDefault();
            longPressed = false;
            return;
          }
          recordRecentSticker(url, stType);
          document.getElementById("sticker-popover")?.classList.add("hidden");
          clearMyChatActivity("choosing_sticker");
          sendMessage({ text: "", isSticker: true, stickerUrl: url, stickerType: stType });
        });
      });
      hydrateBlobVideos(grid);
      return;
    }

    grid.classList.remove("fav-mode");
    grid.classList.add("tg-emoji-mode");

    // Render Category Bar
    const catBar = document.getElementById("tg-emoji-cat-bar");
    if (catBar) {
      const catBtns = [
        { id: "all", icon: "🕒", title: "All & Recent" },
        ...EMOJI_CATALOG.map((c) => ({ id: c.id, icon: c.icon, title: c.title }))
      ];
      catBar.innerHTML = catBtns.map((c) => `
        <button type="button" class="tg-emoji-cat-btn ${activeEmojiCategory === c.id ? "active" : ""}" data-emoji-cat="${c.id}" title="${escapeHtml(c.title)}">${c.icon}</button>
      `).join("");
      catBar.querySelectorAll("[data-emoji-cat]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          activeEmojiCategory = btn.dataset.emojiCat;
          emojiSearchQuery = "";
          const sIn = document.getElementById("tg-emoji-search-input");
          if (sIn) sIn.value = "";
          renderStickerGrid();
          grid.scrollTop = 0;
        });
      });
    }

    const q = emojiSearchQuery;
    const sections = [];

    if (!q && (activeEmojiCategory === "all") && recentEmojis.length) {
      sections.push(`
        <div class="tg-emoji-section">
          <div class="tg-emoji-section-hdr">
            <span>Recently Used</span>
            <button type="button" class="tg-emoji-clear-recent" id="tg-clear-recent-emojis" title="Clear recent"><i class="fa-solid fa-xmark"></i></button>
          </div>
          <div class="tg-emoji-grid">
            ${recentEmojis.map((em) => `<button type="button" class="tg-emoji-btn" data-insert-emoji="${em}">${em}</button>`).join("")}
          </div>
        </div>
      `);
    }

    const visibleCats = q
      ? EMOJI_CATALOG.filter((c) =>
          c.title.toLowerCase().includes(q) ||
          c.keywords.toLowerCase().includes(q) ||
          c.emojis.some((em) => em.includes(q))
        )
      : (activeEmojiCategory === "all"
          ? EMOJI_CATALOG
          : EMOJI_CATALOG.filter((c) => c.id === activeEmojiCategory));

    visibleCats.forEach((cat) => {
      sections.push(`
        <div class="tg-emoji-section" data-emoji-sec="${cat.id}">
          <div class="tg-emoji-section-hdr"><span>${escapeHtml(cat.title)}</span></div>
          <div class="tg-emoji-grid">
            ${cat.emojis.map((em) => `<button type="button" class="tg-emoji-btn" data-insert-emoji="${em}">${em}</button>`).join("")}
          </div>
        </div>
      `);
    });

    if (!sections.length) {
      grid.innerHTML = `<div class="muted" style="text-align:center;padding:22px 10px;font-size:0.8rem;">No emojis found for "${escapeHtml(q)}"</div>`;
      return;
    }

    grid.innerHTML = sections.join("");
    grid.querySelector("#tg-clear-recent-emojis")?.addEventListener("click", (e) => {
      e.stopPropagation();
      recentEmojis = [];
      try { localStorage.removeItem(RECENT_EMOJI_KEY); } catch {}
      renderStickerGrid();
    });
    grid.querySelectorAll("[data-insert-emoji]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        insertEmojiIntoInput(btn.dataset.insertEmoji);
      });
    });
  }

  function renderQuickReactionBar() {
    const bar = document.getElementById("msg-ctx-reactions");
    if (!bar) return;
    bar.innerHTML = QUICK_REACTIONS.map((em) => `<button type="button" class="ios-reaction-btn" data-quick-react="${em}">${em}</button>`).join("");
    bar.querySelectorAll("[data-quick-react]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const m = contextMsg;
        closeMsgContextMenu();
        if (m && activeRoomId) toggleReaction(activeRoomId, m, btn.dataset.quickReact);
      });
    });
  }

  async function toggleReaction(roomId, msg, emoji) {
    const current = (msg.reactions && msg.reactions[emoji]) || 0;
    const next = current + 1;
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      await window.LuminaFirebase.db.ref(`messages/${roomId}/${msg.id}/reactions/${emoji}`).set(next).catch(() => {});
    } else {
      msg.reactions = msg.reactions || {};
      msg.reactions[emoji] = next;
      renderMessages(roomId, false);
    }
  }

  function getDeletedByDisplayName(m) {
    const uid = m?.deletedByUid || m?.senderId;
    const dirUser = uid ? usersDirectory[uid] : null;
    return dirUser?.name || m?.deletedByName || m?.senderName || "User";
  }

  function openMsgContextMenu(msg) {
    contextMsg = msg;
    const isDeleted = !!msg.deletedForEveryone;
    const preview = isDeleted
      ? `This Message Deleted By "${getDeletedByDisplayName(msg)}"`
      : (msg.stickerUrl
        ? (msg.stickerType === "video" ? "🎬 Video Sticker" : "🖼️ Photo Sticker")
        : (msg.text || (msg.audioUrl ? "🎤 Voice message" : msg.attachmentName || "📎 Media")));
    document.getElementById("msg-ctx-preview").textContent = preview;
    const myUid = window.LuminaFirebase.profile?.uid;
    const isMine = !!(myUid && msg.senderId === myUid);
    ["msg-ctx-reply", "msg-ctx-ask-ai", "msg-ctx-forward", "msg-ctx-copy", "msg-ctx-reactions"].forEach((id) => {
      document.getElementById(id)?.classList.toggle("hidden", isDeleted);
    });
    document.getElementById("msg-ctx-info")?.classList.toggle("hidden", isDeleted || !isMine);
    const favBtn = document.getElementById("msg-ctx-fav-sticker");
    if (favBtn) {
      if (!isDeleted && msg.stickerUrl) {
        const alreadyFav = isStickerFavorited(msg.stickerUrl);
        favBtn.innerHTML = alreadyFav
          ? '<span>Remove from Favourites</span><i class="fa-solid fa-star-half-stroke"></i>'
          : '<span>Add to Favourites</span><i class="fa-solid fa-star"></i>';
        favBtn.classList.remove("hidden");
      } else {
        favBtn.classList.add("hidden");
      }
    }
    const addPackBtn = document.getElementById("msg-ctx-add-pack");
    if (addPackBtn) {
      if (!isDeleted && msg.stickerUrl) {
        const packName = msg.stickerPackName || "Sticker Pack";
        addPackBtn.innerHTML = `<span>Add Sticker Pack${msg.stickerPackName ? ` (${escapeHtml(packName)})` : ""}</span><i class="fa-solid fa-layer-group" style="color:#38bdf8;"></i>`;
        addPackBtn.classList.remove("hidden");
      } else {
        addPackBtn.classList.add("hidden");
      }
    }
    document.getElementById("msg-context-overlay").classList.remove("hidden");
  }

  function closeMsgContextMenu() {
    contextMsg = null;
    document.getElementById("msg-context-overlay").classList.add("hidden");
  }

  let activeMsgInfoRef = null;
  let activeMsgInfoCb = null;

  function formatReceiptDatePill(ts) {
    if (!ts) return "Today";
    const d = new Date(ts);
    const now = new Date();
    const todayStr = now.toDateString();
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    if (d.toDateString() === todayStr) return "Today";
    if (d.toDateString() === yest.toDateString()) return "Yesterday";
    return d.toLocaleDateString([], { day: "numeric", month: "short", year: d.getFullYear() !== now.getFullYear() ? "numeric" : undefined });
  }

  function formatReceiptTime(ts) {
    if (!ts) return "";
    const d = new Date(ts);
    const now = new Date();
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    if (d.toDateString() === now.toDateString()) return `today ${hh}:${mm}`;
    if (d.toDateString() === yest.toDateString()) return `yesterday ${hh}:${mm}`;
    const dm = d.toLocaleDateString([], { day: "numeric", month: "short" });
    return `${dm} ${hh}:${mm}`;
  }

  function getReceiptAvatarHtml(uid) {
    const u = usersDirectory[uid] || {};
    const dp = u.dp || "";
    const hasCustomDp = dp && !dp.includes("lumina-logo.png");
    if (hasCustomDp) {
      return `<img class="msg-info-avatar" src="${escapeHtml(dp)}" alt="" />`;
    }
    const palettes = [
      ["rgba(244,63,94,0.22)", "#fb7185"],
      ["rgba(245,158,11,0.22)", "#fbbf24"],
      ["rgba(20,184,166,0.22)", "#2dd4bf"],
      ["rgba(99,102,241,0.24)", "#a5b4fc"],
      ["rgba(236,72,153,0.22)", "#f472b6"],
      ["rgba(56,189,248,0.22)", "#7dd3fc"]
    ];
    let hash = 0;
    const s = String(uid || "u");
    for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
    const [bg, fg] = palettes[hash % palettes.length];
    return `<span class="msg-info-avatar-ph" style="background:${bg};color:${fg};"><i class="fa-solid fa-user"></i></span>`;
  }

  function getReceiptDisplayName(uid) {
    const u = usersDirectory[uid];
    if (myContacts?.[uid]?.alias) return myContacts[uid].alias;
    if (u?.name) return u.name;
    if (u?.username) return `@${u.username}`;
    return "Wavely User";
  }

  function renderReceiptEntries(container, entries, emptyText) {
    if (!container) return;
    if (!entries.length) {
      container.innerHTML = `<div class="msg-info-empty-row">${escapeHtml(emptyText)}</div>`;
      return;
    }
    container.innerHTML = entries.map(({ uid, ts }) => `
      <div class="msg-info-member-row">
        ${getReceiptAvatarHtml(uid)}
        <span class="msg-info-member-name">${escapeHtml(getReceiptDisplayName(uid))}</span>
        <span class="msg-info-member-time">${escapeHtml(formatReceiptTime(ts))}</span>
      </div>
    `).join("");
  }

  function populateMessageInfoUI(msg, roomId) {
    const room = rooms[roomId] || rooms[activeRoomId] || {};
    const isGroupLike = room.type === "group" || room.type === "channel";
    const fmtLegacy = (ts) => (ts ? new Date(ts).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "Pending");

    const previewText = msg.stickerUrl
      ? (msg.stickerType === "video" ? "🎬 Video Sticker" : "🖼️ Photo Sticker")
      : (msg.text || (msg.audioUrl ? "🎤 Voice message" : msg.attachmentName || "📎 Media"));

    const datePill = document.getElementById("msg-info-date-pill");
    const previewEl = document.getElementById("msg-info-preview");
    const bubbleTimeEl = document.getElementById("msg-info-bubble-time");
    const bubbleTickEl = document.getElementById("msg-info-bubble-tick");
    if (datePill) datePill.textContent = formatReceiptDatePill(msg.ts);
    if (previewEl) previewEl.textContent = previewText;
    if (bubbleTimeEl && msg.ts) {
      const d = new Date(msg.ts);
      bubbleTimeEl.textContent = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    }
    if (bubbleTickEl) bubbleTickEl.innerHTML = renderTickIcon(msg, room);

    const groupSec = document.getElementById("msg-info-group-sections");
    const dmSec = document.getElementById("msg-info-dm-sections");

    if (isGroupLike) {
      groupSec?.classList.remove("hidden");
      dmSec?.classList.add("hidden");

      const seenMap = msg.seenBy && typeof msg.seenBy === "object" ? msg.seenBy : {};
      const deliveredMap = msg.deliveredBy && typeof msg.deliveredBy === "object" ? msg.deliveredBy : {};
      const senderId = msg.senderId || "";
      const myUid = window.LuminaFirebase.profile?.uid || "";

      const readEntries = Object.entries(seenMap)
        .filter(([uid, ts]) => uid && uid !== senderId && uid !== myUid && Number(ts) > 0)
        .map(([uid, ts]) => ({ uid, ts: Number(ts) }))
        .sort((a, b) => b.ts - a.ts);
      const readUidSet = new Set(readEntries.map((x) => x.uid));

      const deliveredEntries = Object.entries(deliveredMap)
        .filter(([uid, ts]) => uid && uid !== senderId && uid !== myUid && !readUidSet.has(uid) && Number(ts) > 0)
        .map(([uid, ts]) => ({ uid, ts: Number(ts) }))
        .sort((a, b) => b.ts - a.ts);

      const readCountEl = document.getElementById("msg-info-read-count");
      const delCountEl = document.getElementById("msg-info-delivered-count");
      if (readCountEl) readCountEl.textContent = String(readEntries.length);
      if (delCountEl) delCountEl.textContent = String(deliveredEntries.length);

      renderReceiptEntries(
        document.getElementById("msg-info-read-list"),
        readEntries,
        "No one has read this yet"
      );
      renderReceiptEntries(
        document.getElementById("msg-info-delivered-list"),
        deliveredEntries,
        readEntries.length > 0 ? "Everyone who received it has read it" : "Waiting for delivery..."
      );

      const legacyNote = document.getElementById("msg-info-legacy-note");
      if (legacyNote) {
        if (!readEntries.length && !deliveredEntries.length && (msg.seenAt || msg.deliveredAt)) {
          legacyNote.textContent = "This message was sent before per-member receipts were enabled.";
          legacyNote.classList.remove("hidden");
        } else {
          legacyNote.classList.add("hidden");
        }
      }

      // Lazy-fetch any missing member profiles so names/DPs populate accurately
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        const missingUids = [...readEntries, ...deliveredEntries]
          .map((e) => e.uid)
          .filter((uid) => !usersDirectory[uid]);
        if (missingUids.length) {
          Promise.all(missingUids.map(async (uid) => {
            try {
              const snap = await window.LuminaFirebase.db.ref(`users/${uid}`).once("value");
              if (snap.val()) usersDirectory[uid] = { ...snap.val(), uid };
            } catch {}
          })).then(() => {
            if (!document.getElementById("msg-info-modal")?.classList.contains("hidden")) {
              renderReceiptEntries(document.getElementById("msg-info-read-list"), readEntries, "No one has read this yet");
              renderReceiptEntries(document.getElementById("msg-info-delivered-list"), deliveredEntries, readEntries.length > 0 ? "Everyone who received it has read it" : "Waiting for delivery...");
            }
          });
        }
      }
    } else {
      groupSec?.classList.add("hidden");
      dmSec?.classList.remove("hidden");
      const otherUid = getOtherUserIdInDM(room);
      const dmSeenTs = (otherUid && msg.seenBy?.[otherUid]) || msg.seenAt || null;
      const dmDelTs = (otherUid && msg.deliveredBy?.[otherUid]) || msg.deliveredAt || null;
      document.getElementById("msg-info-sent").textContent = fmtLegacy(msg.ts);
      document.getElementById("msg-info-delivered").textContent = dmDelTs ? fmtLegacy(dmDelTs) : "Not delivered yet";
      document.getElementById("msg-info-seen").textContent = dmSeenTs ? fmtLegacy(dmSeenTs) : "Not read yet";
    }
  }

  function closeMessageInfoModal() {
    if (activeMsgInfoRef && activeMsgInfoCb) {
      try { activeMsgInfoRef.off("value", activeMsgInfoCb); } catch {}
    }
    activeMsgInfoRef = null;
    activeMsgInfoCb = null;
    document.getElementById("msg-info-modal")?.classList.add("hidden");
  }

  function openMessageInfoModal(msg) {
    closeMessageInfoModal();
    const roomId = activeRoomId;
    if (!msg || !roomId) return;
    populateMessageInfoUI(msg, roomId);
    document.getElementById("msg-info-modal")?.classList.remove("hidden");
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db && msg.id) {
      const ref = window.LuminaFirebase.db.ref(`messages/${roomId}/${msg.id}`);
      const cb = (snap) => {
        const val = snap.val();
        if (val) populateMessageInfoUI({ ...msg, ...val, id: msg.id }, roomId);
      };
      activeMsgInfoRef = ref;
      activeMsgInfoCb = cb;
      ref.on("value", cb, () => {});
    }
  }

  function openForwardModal(msg) {
    forwardMsg = msg;
    const listEl = document.getElementById("forward-rooms-list");
    const targets = Object.values(rooms).filter((r) => !deletedRooms[r.id]);
    listEl.innerHTML = targets.map((r) => {
      const disp = getRoomDisplayInfo(r);
      return `
        <div class="new-chat-user-row" data-fwd-room="${r.id}">
          <img src="${disp.dp}" alt="" />
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:0.88rem;">${escapeHtml(disp.name)}</div>
            <div class="muted" style="font-size:0.74rem;">${r.type.toUpperCase()}</div>
          </div>
          <i class="fa-solid fa-paper-plane" style="color:var(--accent);"></i>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-fwd-room]").forEach((row) => {
      row.addEventListener("click", async () => {
        const targetRoomId = row.dataset.fwdRoom;
        document.getElementById("forward-modal").classList.add("hidden");
        const prevRoom = activeRoomId;
        activeRoomId = targetRoomId;
        await sendMessage({
          text: forwardMsg.text || "",
          isSticker: !!forwardMsg.isSticker,
          audioUrl: forwardMsg.audioUrl || null,
          audioType: forwardMsg.audioType || null,
          audioDuration: forwardMsg.audioDuration || null,
          attachmentUrl: forwardMsg.attachmentUrl || null,
          attachmentName: forwardMsg.attachmentName || null,
          attachmentType: forwardMsg.attachmentType || null,
          forwarded: true
        });
        activeRoomId = prevRoom;
        forwardMsg = null;
        window.LuminaToast?.(`Forwarded to ${getRoomDisplayInfo(rooms[targetRoomId]).name}!`);
      });
    });
    document.getElementById("forward-modal").classList.remove("hidden");
  }

  let pendingDeleteTarget = null;

  function openDeleteConfirmModal(roomId, msg) {
    if (!roomId || !msg) return;
    pendingDeleteTarget = { roomId, msg };
    const myUid = window.LuminaFirebase.profile?.uid;
    const canDeleteEveryone = !!(myUid && msg.senderId === myUid && !msg.deletedForEveryone);
    const btnEveryone = document.getElementById("btn-delete-for-everyone");
    if (btnEveryone) btnEveryone.classList.toggle("hidden", !canDeleteEveryone);
    document.getElementById("delete-msg-confirm-modal")?.classList.remove("hidden");
  }

  async function deleteMessage(roomId, msg, mode = "me") {
    const myProfile = window.LuminaFirebase.profile || {};
    const myUid = myProfile.uid;
    if (mode === "everyone" && myUid && msg.senderId === myUid) {
      const deleterName = myProfile.name || myProfile.username || msg.senderName || "User";
      const tombstone = {
        deletedForEveryone: true,
        deletedByUid: myUid,
        deletedByName: deleterName,
        deletedAt: Date.now(),
        text: "",
        attachmentUrl: null,
        attachmentName: null,
        attachmentType: null,
        audioUrl: null,
        audioType: null,
        audioDuration: null,
        stickerUrl: null,
        stickerType: null,
        album: null,
        isSticker: false,
        reactions: null,
        replyTo: null,
        forwarded: false
      };
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref(`messages/${roomId}/${msg.id}`).update(tombstone).catch(() => {});
      }
      if (Array.isArray(messagesByRoom[roomId])) {
        const idx = messagesByRoom[roomId].findIndex((x) => x.id === msg.id);
        if (idx >= 0) messagesByRoom[roomId][idx] = { ...messagesByRoom[roomId][idx], ...tombstone };
      }
      renderMessages(roomId, false);
      renderChatList();
      window.LuminaToast?.("Deleted for everyone");
    } else {
      hiddenMsgIds[msg.id] = true;
      localStorage.setItem(lsKey("lumina_hidden_msgs"), JSON.stringify(hiddenMsgIds));
      renderMessages(roomId, false);
      renderChatList();
      window.LuminaToast?.("Deleted for me");
    }
  }

  function startReplyTo(msg) {
    replyingTo = {
      id: msg.id,
      senderName: msg.senderName,
      text: (msg.text || (msg.audioUrl ? "Voice message" : msg.attachmentName || "Media")).slice(0, 80)
    };
    document.getElementById("reply-preview-sender").textContent = replyingTo.senderName;
    document.getElementById("reply-preview-text").textContent = replyingTo.text;
    document.getElementById("reply-preview-bar").classList.remove("hidden");
    document.getElementById("chat-message-input")?.focus();
  }

  function openChatPreviewMenu(roomId) {
    const room = rooms[roomId];
    if (!room) return;
    contextRoomId = roomId;
    document.getElementById("cp-title").textContent = getRoomDisplayInfo(room).name;

    const myUid = window.LuminaFirebase.profile?.uid;
    const visibleMsgs = getVisibleMessages(roomId).slice(-5);
    const msgsBox = document.getElementById("cp-messages");
    msgsBox.innerHTML = visibleMsgs.length
      ? visibleMsgs.map((m) => `
          <div class="chat-preview-bubble ${m.senderId === myUid ? "mine" : ""}">
            <div style="font-size:0.7rem;opacity:0.75;font-weight:700;">${escapeHtml(m.senderName)}</div>
            <div>${escapeHtml(m.text || (m.audioUrl ? "🎤 Voice message" : m.attachmentName || "📎 Media"))}</div>
          </div>
        `).join("")
      : `<div class="muted" style="text-align:center;padding:18px;">No messages yet</div>`;

    const pinBtn = document.getElementById("cp-pin");
    if (pinBtn) {
      const isDefaultPin = DEFAULT_PINNED_ROOMS.includes(roomId);
      pinBtn.classList.toggle("hidden", isDefaultPin);
      if (!isDefaultPin) {
        const isPinned = pinnedRooms.includes(roomId);
        pinBtn.querySelector("span").textContent = isPinned ? "Unpin Chat" : "Pin Chat";
      }
    }
    document.querySelector("#cp-unread span").textContent = manualUnreadRooms[roomId] ? "Mark as Read" : "Mark as Unread";
    document.querySelector("#cp-archive span").textContent = archivedRooms[roomId] ? "Unarchive" : "Archive";
    const hideSecBtn = document.getElementById("cp-hide-secret");
    if (hideSecBtn) {
      const isSelfRoom = isSavedMessagesRoom(roomId, room);
      const stealthHidden = !!(window.WavelyIsStealthMenuHidden && window.WavelyIsStealthMenuHidden());
      const showSecOpt = !isSelfRoom && !stealthHidden;
      hideSecBtn.classList.toggle("hidden", !showSecOpt);
      const sp = hideSecBtn.querySelector("span");
      if (sp) sp.textContent = hiddenRooms[roomId] ? "Remove from Secrets" : "Move to Secrets";
    }
    document.querySelector("#cp-mute span").textContent = mutedRooms[roomId] ? "Unmute" : "Mute";
    const dMs = room.disappearMs || 0;
    document.querySelector("#cp-disappear span").textContent =
      dMs === 86400000 ? "Disappearing: 24h" : dMs === 604800000 ? "Disappearing: 7d" : "Disappearing: Off";

    const otherUid = getOtherUserIdInDM(room);
    const blockBtn = document.getElementById("cp-block");
    blockBtn.classList.toggle("hidden", !otherUid);
    if (otherUid) {
      document.querySelector("#cp-block span").textContent = blockedUsers[otherUid] ? "Unblock User" : "Block User";
    }

    document.getElementById("chat-preview-overlay").classList.remove("hidden");
  }

  function closeChatPreviewMenu() {
    contextRoomId = null;
    document.getElementById("chat-preview-overlay").classList.add("hidden");
  }

  function toggleMuteRoom(roomId) {
    mutedRooms[roomId] = !mutedRooms[roomId];
    localStorage.setItem(lsKey("lumina_muted_rooms"), JSON.stringify(mutedRooms));
    updateMuteIcon();
    window.LuminaToast?.(mutedRooms[roomId] ? "Chat muted (still notified on @mentions)" : "Chat unmuted");
  }

  async function cycleDisappearingMessages(roomId) {
    const room = rooms[roomId];
    if (!room) return;
    const current = room.disappearMs || 0;
    const next = current === 0 ? 86400000 : current === 86400000 ? 604800000 : 0;
    room.disappearMs = next;
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      await window.LuminaFirebase.db.ref(`rooms/${roomId}/disappearMs`).set(next).catch(() => {});
    }
    const label = next === 86400000 ? "24 hours" : next === 604800000 ? "7 days" : "Off";
    window.LuminaToast?.(`Disappearing messages set to: ${label}`);
    refreshActiveRoomHeader();
    if (activeRoomId === roomId) renderMessages(roomId, false);
  }

  function clearChatMessages(roomId) {
    const nowTs = Date.now();
    clearedAtByRoom[roomId] = nowTs;
    localStorage.setItem(lsKey("lumina_cleared_at"), JSON.stringify(clearedAtByRoom));
    const _cUid = window.LuminaFirebase.profile?.uid;
    if (_cUid && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref(`users/${_cUid}/clearedAt/${roomId}`).set(nowTs).catch(() => {});
    }
    if (rooms[roomId]) {
      rooms[roomId].lastMessage = "";
      rooms[roomId].lastSenderName = "";
      rooms[roomId].lastMessageTs = 0;
    }
    messagesByRoom[roomId] = [];
    scheduleCacheSave();
    if (activeRoomId === roomId) renderMessages(roomId, false);
    renderChatList();
    window.LuminaToast?.("Chat cleared!");
  }

  let pendingDeleteRoomId = null;
  let pendingExitRoomId = null;

  function performDeleteChatRoom(roomId, silent = false) {
    if (!roomId) return;
    const nowTs = Date.now();
    clearedAtByRoom[roomId] = nowTs;
    deletedRooms[roomId] = nowTs;
    localStorage.setItem(lsKey("lumina_cleared_at"), JSON.stringify(clearedAtByRoom));
    localStorage.setItem(lsKey("lumina_deleted_rooms"), JSON.stringify(deletedRooms));
    messagesByRoom[roomId] = [];
    if (rooms[roomId]) {
      rooms[roomId].lastMessage = "";
      rooms[roomId].lastSenderName = "";
      rooms[roomId].lastMessageTs = 0;
      rooms[roomId].lastMessageAt = 0;
    }
    const myUid = window.LuminaFirebase.profile?.uid;
    if (myUid && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref(`users/${myUid}/clearedAt/${roomId}`).set(nowTs).catch(() => {});
      window.LuminaFirebase.db.ref(`users/${myUid}/deletedRooms/${roomId}`).set(nowTs).catch(() => {});
    }
    scheduleCacheSave();
    if (activeRoomId === roomId) closeRoom();
    renderChatList();
    updateGlobalUnreadBadge();
    if (!silent) window.LuminaToast?.("Chat & all messages permanently deleted for you.");
  }

  function deleteChatRoom(roomId, skipConfirm = false) {
    if (!roomId) return;
    if (skipConfirm) {
      performDeleteChatRoom(roomId);
      return;
    }
    pendingDeleteRoomId = roomId;
    const r = rooms[roomId];
    const dispName = r ? getRoomDisplayInfo(r).name : "this chat";
    const sub = document.getElementById("wcd-subtitle");
    if (sub) sub.textContent = `Delete "${dispName}" and all its messages for you? Deleted messages will also be removed from search.`;
    document.getElementById("wavely-confirm-delete-modal")?.classList.remove("hidden");
  }

  function openExitGroupModal(roomId, groupName, isChannel = false) {
    pendingExitRoomId = roomId;
    const titleEl = document.getElementById("weg-title");
    const sub = document.getElementById("weg-subtitle");
    const b1 = document.getElementById("weg-exit-only");
    const b2 = document.getElementById("weg-exit-delete");
    const kind = isChannel ? "Channel" : "Group";
    if (titleEl) titleEl.textContent = `Leave ${kind}?`;
    if (sub) sub.textContent = `Choose how you want to leave "${groupName || "this " + kind.toLowerCase()}".`;
    if (b1) b1.textContent = `1. Leave ${kind}`;
    if (b2) b2.textContent = `2. Leave & Delete ${kind} for Me`;
    document.getElementById("wavely-exit-group-modal")?.classList.remove("hidden");
  }

  async function executeExitGroup(alsoDelete) {
    const roomId = pendingExitRoomId;
    pendingExitRoomId = null;
    document.getElementById("wavely-exit-group-modal")?.classList.add("hidden");
    document.getElementById("room-info-modal")?.classList.add("hidden");
    if (!roomId) return;
    const myUid = window.LuminaFirebase.profile?.uid;
    const r = rooms[roomId];
    if (myUid && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      await window.LuminaFirebase.db.ref(`rooms/${roomId}/members/${myUid}`).remove().catch(() => {});
      await window.LuminaFirebase.db.ref(`rooms/${roomId}/admins/${myUid}`).remove().catch(() => {});
      // If leaving user was the last admin and other members remain, auto-promote the next member to admin
      if (r) {
        const remMembers = (Array.isArray(r.members) ? r.members : Object.keys(r.members || {}))
          .filter((u) => u && u !== myUid && u !== "u_admin");
        const remAdmins = Object.keys(r.admins || {}).filter((u) => u && u !== myUid && r.admins[u] === true);
        if (remMembers.length > 0 && remAdmins.length === 0) {
          await window.LuminaFirebase.db.ref(`rooms/${roomId}/admins/${remMembers[0]}`).set(true).catch(() => {});
          if (r.createdBy === myUid) {
            await window.LuminaFirebase.db.ref(`rooms/${roomId}/createdBy`).set(remMembers[0]).catch(() => {});
          }
        }
      }
    }
    if (rooms[roomId]) {
      if (Array.isArray(rooms[roomId].members)) {
        rooms[roomId].members = rooms[roomId].members.filter((u) => u !== myUid);
      } else if (rooms[roomId].members && typeof rooms[roomId].members === "object") {
        delete rooms[roomId].members[myUid];
      }
      if (rooms[roomId].admins) delete rooms[roomId].admins[myUid];
    }
    if (alsoDelete) {
      performDeleteChatRoom(roomId, true);
      window.LuminaToast?.("Exited & deleted group for you.");
    } else {
      if (activeRoomId === roomId) closeRoom();
      renderChatList();
      window.LuminaToast?.("You exited the group.");
    }
  }

  async function toggleBlockUser(otherUid) {
    const myUid = window.LuminaFirebase.profile?.uid;
    if (!myUid || !otherUid) return;
    const nextBlocked = !blockedUsers[otherUid];
    if (nextBlocked) blockedUsers[otherUid] = true;
    else delete blockedUsers[otherUid];

    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      await window.LuminaFirebase.db.ref(`blocks/${myUid}/${otherUid}`).set(nextBlocked ? true : null).catch(() => {});
    }
    updateBlockedUI();
    window.LuminaToast?.(nextBlocked ? "User blocked." : "User unblocked.");
  }

  function renderNewChatUsersList() {
    const listEl = document.getElementById("new-chat-users-list");
    if (!listEl) return;
    const q = (document.getElementById("new-chat-user-search")?.value || "").toLowerCase();
    const myUid = window.LuminaFirebase.profile?.uid;
    const _hiddenUids = getHiddenUserUidsSet();
    const rawAll = Object.values(usersDirectory).filter((u) => u && u.uid !== myUid && u.uid !== "u_admin" && !_hiddenUids.has(u.uid));
    const rawMy = rawAll.filter((u) => !!(myContacts && myContacts[u.uid]));

    const myCntEl = document.getElementById("nc-my-count");
    const allCntEl = document.getElementById("nc-all-count");
    if (myCntEl) myCntEl.textContent = String(rawMy.length);
    if (allCntEl) allCntEl.textContent = String(rawAll.length);

    const cleanTrimQ = q.trim();
    const pool = cleanTrimQ ? rawAll : rawMy;
    const filtered = pool
      .filter((u) => {
        if (!cleanTrimQ) return true;
        const cleanQ = cleanTrimQ.replace(/^@+/, "");
        if (!cleanQ) return false;
        const isSaved = !!(myContacts && myContacts[u.uid]);
        const alias = (myContacts[u.uid]?.alias || "").toLowerCase();
        const uHandle = String(u.username || "").replace(/^@+/, "").toLowerCase();
        const canFindByUname = isUserFindableByUsername(u);
        // Saved contacts can still be filtered by their saved alias
        if (isSaved && !cleanTrimQ.startsWith("@") && alias.includes(cleanQ)) return true;
        // STRICT EXACT FULL USERNAME MATCH ONLY — never reveal non-contacts by partial username or display name!
        return !!(canFindByUname && uHandle && uHandle === cleanQ);
      })
      .sort((a, b) => getContactDisplayName(a.uid, a.name).localeCompare(getContactDisplayName(b.uid, b.name)));

    if (!filtered.length) {
      listEl.innerHTML = `<div class="muted" style="text-align:center;padding:18px;">${
        !q
          ? "No saved contacts yet. Search by <strong>@username</strong> or phone above to find friends!"
          : "No matching users found."
      }</div>`;
      return;
    }

    listEl.innerHTML = filtered.map((u) => {
      const dispName = getContactDisplayName(u.uid, u.name || "Wavely User");
      const isSaved = !!myContacts[u.uid];
      const isOnline = formatPresence(u.uid) === "Online";
      const subParts = [`@${u.username || "user"}`];
      if (!u.hidePhone && u.phone) subParts.push(u.phone);
      if (!u.hideEmail && u.email) subParts.push(u.email);
      const ncAvatar = window.WavelyAvatar ? window.WavelyAvatar(u.dp, dispName, u.uid) : (u.dp || "./assets/wavely-logo.png");
      return `
        <div class="new-chat-user-row" data-start-dm="${u.uid}">
          <div class="new-chat-avatar-wrap">
            <img src="${ncAvatar}" alt="" />
            ${isOnline ? '<span class="online-dot-badge"></span>' : ""}
          </div>
          <div style="flex:1;min-width:0;">
            <div style="font-weight:700;font-size:0.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(dispName)}</div>
            <div class="muted" style="font-size:0.75rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(subParts.join(" • "))}</div>
          </div>
          <button type="button" class="nc-edit-contact-btn" data-edit-contact="${u.uid}" title="${isSaved ? "Edit Contact" : "Save Contact"}">
            <i class="fa-solid ${isSaved ? "fa-pen" : "fa-user-plus"}"></i>
          </button>
        </div>
      `;
    }).join("");

    listEl.querySelectorAll("[data-edit-contact]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const target = usersDirectory[btn.dataset.editContact];
        if (target) openSaveContactModal(target);
      });
    });

    listEl.querySelectorAll("[data-start-dm]").forEach((row) => {
      row.addEventListener("click", () => {
        const target = usersDirectory[row.dataset.startDm];
        document.getElementById("new-chat-modal").classList.add("hidden");
        if (target) openOrCreateDM(target);
      });
    });
  }

  function getVisibleMessages(roomId) {
    const msgs = messagesByRoom[roomId] || [];
    const room = rooms[roomId];
    const myUid = window.LuminaFirebase.profile?.uid;
    const clearedAt = clearedAtByRoom[roomId] || 0;
    const disappearMs = room?.disappearMs || 0;
    const cutoff = disappearMs > 0 ? Date.now() - disappearMs : 0;

    let allowedSenders = null;
    if (room && isDmRoom(room, roomId) && myUid) {
      const otherUid = getOtherUserIdInDM(room);
      allowedSenders = new Set(otherUid ? [myUid, otherUid] : [myUid]);
    }

    return msgs.filter((m) =>
      !hiddenMsgIds[m.id] &&
      (m.ts || 0) > clearedAt &&
      (m.ts || 0) > cutoff &&
      (!allowedSenders || !m.senderId || allowedSenders.has(m.senderId))
    );
  }

  function getUnreadCount(roomId) {
    if (activeRoomId === roomId) return 0;
    const msgs = getVisibleMessages(roomId);
    const lastRead = lastReadByRoom[roomId] || 0;
    const myUid = window.LuminaFirebase.profile?.uid;
    const isGroupLike = rooms[roomId]?.type === "group" || rooms[roomId]?.type === "channel";
    const realUnread = msgs.filter((m) => {
      if (m.senderId === myUid || (m.ts || 0) <= lastRead) return false;
      const seenByMe = !!(myUid && m.seenBy && m.seenBy[myUid]);
      return isGroupLike ? !seenByMe : (!seenByMe && !m.seenAt);
    }).length;
    return manualUnreadRooms[roomId] ? Math.max(1, realUnread) : realUnread;
  }

  function markRoomAsRead(roomId) {
    const msgs = getVisibleMessages(roomId);
    const latestTs = msgs.length ? msgs[msgs.length - 1].ts : Date.now();
    lastReadByRoom[roomId] = Math.max(latestTs, Date.now());
    delete manualUnreadRooms[roomId];
    localStorage.setItem(lsKey("lumina_last_read"), JSON.stringify(lastReadByRoom));
    localStorage.setItem(lsKey("lumina_manual_unread"), JSON.stringify(manualUnreadRooms));

    const myUid = window.LuminaFirebase.profile?.uid;
    if (myUid && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      window.LuminaFirebase.db.ref(`userReadState/${myUid}/${roomId}`).set(lastReadByRoom[roomId]).catch(() => {});
    }
    if (myUid && shouldSendReadReceipts() && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      const db = window.LuminaFirebase.db;
      const nowTs = Date.now();
      msgs.forEach((m) => {
        if (!m.senderId || m.senderId === myUid) return;
        const seenByMe = !!(m.seenBy && m.seenBy[myUid]);
        const deliveredByMe = !!(m.deliveredBy && m.deliveredBy[myUid]);
        if (!seenByMe || !deliveredByMe || !m.seenAt) {
          const upd = {};
          if (!deliveredByMe) upd[`deliveredBy/${myUid}`] = nowTs;
          if (!seenByMe) upd[`seenBy/${myUid}`] = nowTs;
          if (!m.deliveredAt) upd.deliveredAt = nowTs;
          if (!m.seenAt) upd.seenAt = nowTs;
          if (Object.keys(upd).length) {
            db.ref(`messages/${roomId}/${m.id}`).update(upd).catch(() => {});
          }
        }
      });
    }

    renderChatList();
    updateGlobalUnreadBadge();
  }

  function updateGlobalUnreadBadge() {
    const total = Object.keys(rooms)
      .filter((id) => !deletedRooms[id] && !archivedRooms[id] && !hiddenRooms[id])
      .reduce((sum, id) => sum + getUnreadCount(id), 0);
    const badge = document.getElementById("nav-unread-badge");
    if (!badge) return;
    badge.textContent = String(total);
    badge.classList.toggle("hidden", total === 0);
  }

  let _rclRafId = 0;
  function renderChatList() {
    if (_rclRafId) return;
    _rclRafId = requestAnimationFrame(() => {
      _rclRafId = 0;
      _renderChatListNow();
    });
  }
  function _renderChatListNow() {
    persistInstantAccountSnapshot();
    const container = document.getElementById("chat-list-container");
    if (!container) return;
    const qRaw = (document.getElementById("chat-search-input")?.value || "").trim();
    const q = qRaw.toLowerCase();
    const clearBtnEl = document.getElementById("chat-search-clear-btn");
    if (clearBtnEl) clearBtnEl.classList.toggle("hidden", !qRaw);
    const unreadArchivedChatCount = Object.values(rooms || {}).filter((r) =>
      r && r.id && !deletedRooms[r.id] && !hiddenRooms[r.id] && !!archivedRooms[r.id] && getUnreadCount(r.id) > 0
    ).length;
    const archBadgeEl = document.getElementById("chat-archived-unread-badge");
    if (archBadgeEl) {
      archBadgeEl.textContent = String(unreadArchivedChatCount);
      archBadgeEl.classList.toggle("hidden", unreadArchivedChatCount <= 0);
    }

    const items = Object.values(rooms || {}).filter((r) => {
      try {
        if (!r || !r.id || deletedRooms[r.id] || hiddenRooms[r.id]) return false;
        const isArch = !!archivedRooms[r.id];
        if (currentFilter === "archived") return isArch;
        if (isArch) return false;
        const myUidFilter = window.LuminaFirebase.profile?.uid;
        const isDm = isDmRoom(r, r.id);
        if (currentFilter === "chats" && !isDm) return false;
        if (currentFilter === "channels" && r.type !== "channel") return false;
        if (currentFilter === "groups" && r.type !== "group") return false;
        if (currentFilter === "unread" && getUnreadCount(r.id) === 0) return false;
        // Show DM as soon as it has messages locally OR on Firebase (r.lastMessageAt > 0)
        if (isDm && r.id !== `dm_${myUidFilter}_self` && r.id !== activeRoomId) {
          if (getVisibleMessages(r.id).length === 0 && !r.lastMessageAt && !r.lastMessageTs && !r.lastMessage) return false;
        }
        const disp = getRoomDisplayInfo(r);
        if (q) {
          const nmMatch = !q.startsWith("@") && String(disp?.name || "").toLowerCase().includes(q);
          const qNoAt = q.replace(/^@+/, "");
          const pId = String(r.pageUid || "").replace(/^@+/, "").toLowerCase();
          const gId = String(r.groupId || "").replace(/^@+/, "").toLowerCase();
          const rId = String(r.id || "").replace(/^@+/, "").toLowerCase();
          const otherDmU = isDmRoom(r, r.id) ? usersDirectory[getOtherUserIdInDM(r)] : null;
          const dmHandle = String(otherDmU?.username || "").replace(/^@+/, "").toLowerCase();
          const exactIdMatch = q.startsWith("@") && qNoAt && (pId === qNoAt || gId === qNoAt || rId === qNoAt || dmHandle === qNoAt);
          if (!nmMatch && !exactIdMatch) return false;
        }
        return true;
      } catch (_) {
        return false;
      }
    });

    items.sort((a, b) => {
      const pa = pinnedRooms.indexOf(a.id);
      const pb = pinnedRooms.indexOf(b.id);
      if (pa !== -1 || pb !== -1) {
        if (pa !== -1 && pb !== -1) return pa - pb;
        return pa !== -1 ? -1 : 1;
      }
      const da = DEFAULT_PINNED_ROOMS.indexOf(a.id);
      const db = DEFAULT_PINNED_ROOMS.indexOf(b.id);
      if (da !== -1 || db !== -1) {
        if (da !== -1 && db !== -1) return da - db;
        return da !== -1 ? -1 : 1;
      }
      const la = Math.max(getVisibleMessages(a.id).slice(-1)[0]?.ts || 0, Number(a.lastMessageAt || 0));
      const lb = Math.max(getVisibleMessages(b.id).slice(-1)[0]?.ts || 0, Number(b.lastMessageAt || 0));
      return lb - la;
    });

    const qClean = q.trim().replace(/^@+/, "");
    const qDigits = qClean.replace(/\D/g, "");
    const myUidSearch = window.LuminaFirebase?.profile?.uid || "";
    const existingDmPeerUids = new Set(items.filter((r) => isDmRoom(r, r.id)).map((r) => getOtherUserIdInDM(r)).filter(Boolean));
    const isAtSearch = q.startsWith("@");
    const _hiddenSearchUids = getHiddenUserUidsSet();
    // v6.1 STRICT EXACT @username / @groupId / @pageId Search (zero partial name leaks!)
    const peopleSearchHits = (isAtSearch && qClean.length >= 1)
      ? Object.values(usersDirectory || {}).filter((u) => {
          if (u && _hiddenSearchUids.has(u.uid)) return false;
          if (!u || !u.uid || u.uid === myUidSearch || u.uid === "u_admin") return false;
          if (existingDmPeerUids.has(u.uid)) return false;
          if (!isUserFindableByUsername(u)) return false;
          const uHandle = String(u.username || "").replace(/^@+/, "").toLowerCase();
          return !!(uHandle && uHandle === qClean);
        }).slice(0, 8)
      : [];
    const discoverHits = (isAtSearch && qClean.length >= 1)
      ? Object.values(discoverableChannels || {}).filter((ch) => {
          if (!ch || !ch.id || rooms[ch.id]) return false;
          const pUid = String(ch.pageUid || "").replace(/^@+/, "").toLowerCase();
          const gId = String(ch.groupId || "").replace(/^@+/, "").toLowerCase();
          const rId = String(ch.id || "").replace(/^@+/, "").toLowerCase();
          return (pUid && pUid === qClean) || (gId && gId === qClean) || (rId && rId === qClean);
        }).slice(0, 12)
      : [];

    const renderDiscoverChannelsHtml = () => {
      let out = "";
      if (peopleSearchHits.length) {
        out += `
          <div style="padding:10px 14px 4px;font-size:0.74rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:rgba(203,213,225,0.68);">People on Wavely</div>
          ${peopleSearchHits.map((u) => {
            const dpUrl = window.WavelyAvatar ? window.WavelyAvatar(u.dp, u.name, u.uid) : (u.dp || "./assets/wavely-logo.png");
            const subTxt = u.phone && !u.hidePhone ? `${u.phone}${u.username ? " • @" + String(u.username).replace(/^@+/, "") : ""}` : (u.username ? "@" + String(u.username).replace(/^@+/, "") : "Wavely User");
            return `
              <div class="chat-item wavely-search-person-row" data-search-person-uid="${escapeHtml(u.uid)}">
                <div class="chat-avatar-wrap">
                  <img class="chat-avatar" src="${escapeHtml(dpUrl)}" alt="" onerror="this.src='./assets/wavely-logo.png'" />
                </div>
                <div class="chat-item-body">
                  <div class="chat-item-top"><span class="chat-item-name">${escapeHtml(getContactDisplayName(u.uid, u.name || "Wavely User"))}</span></div>
                  <div class="chat-item-bottom"><span class="chat-item-preview">${escapeHtml(subTxt)}</span></div>
                </div>
                <button type="button" class="btn-primary sm" style="flex-shrink:0;white-space:nowrap;border-radius:999px;padding:6px 14px;">Chat</button>
              </div>
            `;
          }).join("")}
        `;
      }
      if (!discoverHits.length) return out;
      return out + `
        <div style="padding:10px 14px 4px;font-size:0.74rem;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;color:rgba(203,213,225,0.68);">Groups &amp; Wavely Pages</div>
        ${discoverHits.map((ch) => {
          const dpUrl = window.WavelyAvatar ? window.WavelyAvatar(ch.dp, ch.name, ch.id) : (ch.dp || "./assets/wavely-logo.png");
          const rawHandle = ch.type === "channel" ? (ch.pageUid || ch.id) : (ch.groupId || ch.id); const handleTxt = rawHandle ? `@${String(rawHandle).replace(/^@+/, "")}` : (ch.type === "channel" ? "Wavely Page" : "Group");
          const subCnt = Array.isArray(ch.members) ? ch.members.length : (ch.members && typeof ch.members === "object" ? Object.keys(ch.members).length : 0);
          return `
            <div class="chat-item wavely-discover-ch-row" data-discover-ch-id="${escapeHtml(ch.id)}" style="cursor:default;">
              <div class="chat-avatar-wrap">
                <img class="chat-avatar" src="${escapeHtml(dpUrl)}" alt="" onerror="this.src='./assets/wavely-logo.png'" />
              </div>
              <div class="chat-item-body">
                <div class="chat-item-top">
                  <span class="chat-item-name">${escapeHtml(ch.name || "Wavely Page")}</span>
                </div>
                <div class="chat-item-bottom">
                  <span class="chat-item-preview">${escapeHtml(handleTxt)} • ${subCnt} ${subCnt === 1 ? "subscriber" : "subscribers"}</span>
                </div>
              </div>
              <button type="button" class="btn-primary sm wavely-join-ch-btn" data-join-ch-id="${escapeHtml(ch.id)}" style="flex-shrink:0;white-space:nowrap;border-radius:999px;padding:6px 14px;">Join</button>
            </div>
          `;
        }).join("")}
      `;
    };

    const bindDiscoverJoinButtons = () => {
      container.querySelectorAll(".wavely-search-person-row").forEach((row) => {
        row.addEventListener("click", () => {
          const uid = row.dataset.searchPersonUid;
          const u = usersDirectory[uid];
          if (!u) return;
          const sIn = document.getElementById("chat-search-input");
          if (sIn) sIn.value = "";
          renderChatList();
          openOrCreateDM(u);
        });
      });
      container.querySelectorAll(".wavely-join-ch-btn").forEach((btn) => {
        btn.addEventListener("click", async (e) => {
          e.stopPropagation();
          const chId = btn.dataset.joinChId;
          const ch = discoverableChannels[chId];
          const db = window.LuminaFirebase?.db;
          const me = window.LuminaFirebase?.profile;
          if (!ch || !db || !me?.uid) return;
          btn.disabled = true;
          btn.textContent = "Joining...";
          try {
            const snap = await db.ref(`rooms/${chId}`).once("value");
            const liveRoom = snap.val();
            if (!liveRoom) {
              window.LuminaToast?.("This Wavely Page no longer exists.");
              return;
            }
            if (Array.isArray(liveRoom.members)) {
              if (!liveRoom.members.includes(me.uid)) {
                await db.ref(`rooms/${chId}/members`).set([...liveRoom.members, me.uid]);
              }
            } else {
              await db.ref(`rooms/${chId}/members/${me.uid}`).set(true);
            }
            await db.ref(`userRooms/${me.uid}/${chId}`).set(true).catch(() => {});
            const searchIn = document.getElementById("chat-search-input");
            if (searchIn) searchIn.value = "";
            window.LuminaToast?.(`Subscribed to "${liveRoom.name || "Wavely Page"}"!`);
            setTimeout(() => openRoom(chId), 150);
          } catch (_) {
            btn.disabled = false;
            btn.textContent = "Join";
            window.LuminaToast?.("Could not join right now.");
          }
        });
      });
    };

    if (!items.length && !discoverHits.length && !peopleSearchHits.length) {
      container.innerHTML = `<div class="muted" style="text-align:center;padding:28px 14px;font-size:0.85rem;">No chats in this view.</div>`;
      updateGlobalUnreadBadge();
      return;
    }

    container.innerHTML = items.map((r) => {
      try {
      const disp = getRoomDisplayInfo(r);
      const msgs = getVisibleMessages(r.id);
      const last = msgs[msgs.length - 1];
      const unread = getUnreadCount(r.id);
      const timeStr = last ? new Date(last.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
      const myUid = window.LuminaFirebase.profile?.uid;
      const sentTickHtml = (last && myUid && last.senderId === myUid) ? `<span class="chat-list-tick">${renderTickIcon(last)}</span>` : "";
      const isDeletedLast = !!last?.deletedForEveryone;
      const isGroupOrChannel = r.type === "group" || r.type === "channel";
      let senderPrefix = "";
      if (last && isGroupOrChannel && !isDeletedLast && last.type !== "system") {
        if (myUid && last.senderId === myUid) {
          senderPrefix = "You: ";
        } else if (last.senderId) {
          const sName = getContactDisplayName(last.senderId, last.senderName || "Member");
          senderPrefix = `${sName}: `;
        } else if (last.senderName) {
          senderPrefix = `${last.senderName}: `;
        }
      }
      const formatMediaPreview = (mObj) => {
        if (!mObj) return "Media";
        if (mObj.isSticker || mObj.stickerUrl) return mObj.stickerType === "video" ? "Sound Sticker" : "Sticker";
        if (mObj.audioUrl) return "Voice message";
        if (Array.isArray(mObj.album) && mObj.album.length > 0) {
          const allVids = mObj.album.every((it) => String(it.type || "").startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv)(\?|$)/i.test(String(it.name || it.url || "")));
          return allVids ? `Video Album (${mObj.album.length})` : `Album (${mObj.album.length})`;
        }
        const aType = String(mObj.attachmentType || "").toLowerCase();
        const aName = String(mObj.attachmentName || mObj.attachmentUrl || "");
        if (aType.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv)(\?|$)/i.test(aName)) return "Video";
        if (aType.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic|bmp)(\?|$)/i.test(aName)) return "Photo";
        if (aType.startsWith("audio/") || /\.(mp3|m4a|wav|ogg|aac|flac)(\?|$)/i.test(aName)) return "Audio";
        return mObj.attachmentName || "File";
      };
      const rawPreview = last
        ? (isDeletedLast
          ? `This Message Deleted By "${getDeletedByDisplayName(last)}"`
          : (last.text || formatMediaPreview(last)))
        : ((clearedAtByRoom[r.id] && (!r.lastMessageTs || r.lastMessageTs <= clearedAtByRoom[r.id])) ? "Tap to start chatting" : (r.lastMessage || "Tap to start chatting"));
      const preview = senderPrefix ? `${senderPrefix}${rawPreview}` : rawPreview;
      const roomActs = getActiveRemoteActivities(r.id);
      const isRoomActiveNow = roomActs.length > 0;
      const activityPreviewHtml = isRoomActiveNow
        ? `<span class="tg-activity-dots"><i></i><i></i><i></i></span> ${escapeHtml(isGroupOrChannel ? formatGroupActivityText(roomActs) : roomActs[0].label)}`
        : `${isDeletedLast ? "" : sentTickHtml}${escapeHtml(preview)}`;
      return `
        <div class="chat-item ${activeRoomId === r.id ? "active" : ""}" data-room-id="${r.id}">
          <div class="chat-avatar-wrap ${(() => {
            if (!isDmRoom(r, r.id)) return "";
            const oUid = getOtherUserIdInDM(r);
            const myUidR = window.LuminaFirebase.profile?.uid;
            let viewedLocal = {};
            try { viewedLocal = JSON.parse(localStorage.getItem(lsKey("wavely_viewed_statuses")) || "{}"); } catch (_) {}
            const hasUnviewed = oUid && statusesList.some((s) => {
              if (s.uid !== oUid || (Date.now() - Number(s.ts || 0)) >= 86400000) return false;
              const viewedFb = !!((s.views && myUidR && s.views[myUidR]) || (s.viewers && myUidR && s.viewers[myUidR]));
              return !viewedFb && !viewedLocal[s.id];
            });
            return hasUnviewed ? "has-status-ring" : "";
          })()}" ${isDmRoom(r, r.id) ? `data-status-ring-uid="${getOtherUserIdInDM(r) || ""}"` : ""}>
            <img class="chat-avatar" src="${disp.dp}" alt="${escapeHtml(disp.name)}" />
            ${(() => {
              if (!isDmRoom(r, r.id)) return "";
              const oUid = getOtherUserIdInDM(r);
              if (!oUid) return "";
              const onlineNow = formatPresence(oUid) === "Online";
              return onlineNow ? '<span class="wavely-online-dot" title="Online"></span>' : "";
            })()}
            ${(r.disappearMs && Number(r.disappearMs) > 0) ? '<span class="wavely-disappear-badge" title="Disappearing messages on"><i class="fa-solid fa-clock-rotate-left"></i></span>' : ""}
          </div>
          <div class="chat-item-body">
            <div class="chat-item-top">
              <span class="chat-item-name">${escapeHtml(disp.name)} ${r.verified ? '<i class="fa-solid fa-circle-check" style="color:var(--accent);font-size:0.75rem;"></i>' : ""} ${mutedRooms[r.id] ? '<i class="fa-solid fa-bell-slash muted" style="font-size:0.72rem;"></i>' : ""}</span>
              <span class="chat-item-time">${(pinnedRooms.includes(r.id) || DEFAULT_PINNED_ROOMS.includes(r.id)) ? '<i class="fa-solid fa-thumbtack chat-pin-icon" title="Pinned"></i> ' : ""}${timeStr}</span>
            </div>
            <div class="chat-item-bottom">
              <span class="chat-item-preview ${isRoomActiveNow ? "tg-list-activity" : (isDeletedLast ? "deleted-preview" : "")}">${activityPreviewHtml}</span>
              ${unread > 0 ? `<span class="unread-pill">${unread}</span>` : ""}
            </div>
          </div>
        </div>
      `;
      } catch (_) {
        return "";
      }
    }).join("") + renderDiscoverChannelsHtml();
    bindDiscoverJoinButtons();

    container.querySelectorAll(".chat-avatar-wrap.has-status-ring[data-status-ring-uid]").forEach((ringEl) => {
      ringEl.addEventListener("click", (e) => {
        e.stopPropagation();
        const stUid = ringEl.dataset.statusRingUid;
        if (!stUid) return;
        const userStatuses = statusesList.filter((s) => s.uid === stUid && (Date.now() - Number(s.ts || 0)) < 86400000);
        if (userStatuses.length) {
          activeStatusGroups = [userStatuses];
          activeStatusGroupIdx = 0;
          activeStatusQueue = userStatuses;
          activeStatusIdx = 0;
          openStatusViewer(userStatuses[0].id);
        }
      });
    });

    container.querySelectorAll(".chat-item").forEach((el) => {
      const roomId = el.dataset.roomId;
      let pressTimer = null;
      let didLongPress = false;

      let downX = 0, downY = 0;
      el.addEventListener("touchstart", (e) => {
        didLongPress = false;
        downX = e.touches?.[0]?.clientX || 0;
        downY = e.touches?.[0]?.clientY || 0;
        pressTimer = setTimeout(() => {
          didLongPress = true;
          try { navigator.vibrate?.(12); } catch {}
          openChatPreviewMenu(roomId);
        }, 440);
      }, { passive: true });
      el.addEventListener("touchmove", (e) => {
        const dx = Math.abs((e.touches?.[0]?.clientX || 0) - downX);
        const dy = Math.abs((e.touches?.[0]?.clientY || 0) - downY);
        if (dx > 8 || dy > 8) clearTimeout(pressTimer);
      }, { passive: true });
      el.addEventListener("touchend", () => clearTimeout(pressTimer));
      // Laptop / Desktop left-mouse-button hold to open chat popup
      el.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        didLongPress = false;
        downX = e.clientX;
        downY = e.clientY;
        pressTimer = setTimeout(() => {
          didLongPress = true;
          openChatPreviewMenu(roomId);
        }, 520);
      });
      el.addEventListener("mousemove", (e) => {
        if (!pressTimer) return;
        if (Math.abs(e.clientX - downX) > 8 || Math.abs(e.clientY - downY) > 8) {
          clearTimeout(pressTimer);
          pressTimer = null;
        }
      });
      el.addEventListener("mouseup", () => { clearTimeout(pressTimer); pressTimer = null; });
      el.addEventListener("mouseleave", () => { clearTimeout(pressTimer); pressTimer = null; });
      el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        openChatPreviewMenu(roomId);
      });
      el.addEventListener("click", () => {
        if (didLongPress) { didLongPress = false; return; }
        openRoom(roomId);
      });
    });

    updateGlobalUnreadBadge();
  }

  function stopAllStatusMedia() {
    const mediaBox = document.getElementById("sv-media-box");
    if (mediaBox) {
      mediaBox.querySelectorAll("video, audio").forEach((el) => {
        try {
          el.onended = null;
          el.ontimeupdate = null;
          el.muted = true;
          el.volume = 0;
          el.pause();
          el.currentTime = 0;
          el.removeAttribute("src");
          el.load();
        } catch {}
      });
      mediaBox.innerHTML = "";
    }
  }

  function stopAllChatMedia(hardDetach = false) {
    document.querySelectorAll("#chat-messages-list video, #chat-messages-list audio, #sticker-grid video, .media-sticker-wrap video").forEach((v) => {
      try {
        v.muted = true;
        v.volume = 0;
        v.pause();
        v.currentTime = 0;
        const muteBtn = v.parentElement?.querySelector("[data-toggle-stk-mute]");
        if (muteBtn) muteBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
        if (hardDetach && v.closest("#chat-messages-list")) {
          v.removeAttribute("src");
          v.load();
        }
      } catch {}
    });
    if (activeAudioEl) {
      try { activeAudioEl.pause(); activeAudioEl.currentTime = 0; } catch {}
      if (activePlayBtn) activePlayBtn.innerHTML = `<i class="fa-solid fa-play"></i>`;
    }
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      stopAllChatMedia();
      if (activeStatusId) {
        const svVid = document.getElementById("sv-active-video");
        if (svVid) { try { svVid.pause(); } catch {} }
      }
    }
  });

  function getWallpaperStorageKey(roomId) {
    const uid = window.LuminaFirebase?.profile?.uid || "guest";
    return `lumina_chat_wp_${uid}_${roomId}`;
  }
  function getRoomWallpaper(roomId) {
    try { return localStorage.getItem(getWallpaperStorageKey(roomId)) || ""; } catch (_) { return ""; }
  }
  function saveRoomWallpaper(roomId, dataUrl) {
    try {
      if (dataUrl) localStorage.setItem(getWallpaperStorageKey(roomId), dataUrl);
      else localStorage.removeItem(getWallpaperStorageKey(roomId));
    } catch (_) {
      window.LuminaToast?.("Storage full — clearing older cached wallpaper...");
    }
  }
  function applyRoomWallpaper(roomId) {
    const scroller = document.getElementById("chat-messages-scroll");
    if (!scroller) return;
    const wp = getRoomWallpaper(roomId);
    if (wp) {
      scroller.style.setProperty("--chat-wp-url", `url("${wp}")`);
      scroller.classList.add("has-wallpaper");
    } else {
      scroller.style.removeProperty("--chat-wp-url");
      scroller.classList.remove("has-wallpaper");
    }
  }
  function openWallpaperActionSheet(roomId) {
    let sheet = document.getElementById("lumina-wp-sheet");
    if (sheet) sheet.remove();
    sheet = document.createElement("div");
    sheet.id = "lumina-wp-sheet";
    sheet.style.cssText = "position:fixed;inset:0;z-index:99990;background:rgba(2,6,18,0.68);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);display:flex;align-items:flex-end;justify-content:center;padding:18px;";
    sheet.innerHTML = `
      <div style="width:100%;max-width:380px;background:rgba(15,23,42,0.92);border:1px solid rgba(255,255,255,0.16);border-radius:22px;padding:16px;box-shadow:0 20px 50px rgba(0,0,0,0.55);display:flex;flex-direction:column;gap:10px;">
        <div style="font-size:14px;font-weight:700;color:#fff;text-align:center;margin-bottom:2px;">Chat Wallpaper</div>
        <button type="button" id="wp-change-btn" style="padding:12px;border-radius:14px;border:1px solid color-mix(in srgb, var(--accent, #38bdf8) 55%, transparent);background:color-mix(in srgb, var(--accent, #38bdf8) 18%, transparent);color:#fff;font-weight:600;cursor:pointer;">🖼️ Choose New Wallpaper</button>
        <button type="button" id="wp-reset-btn" style="padding:12px;border-radius:14px;border:1px solid rgba(248,113,113,0.4);background:rgba(239,68,68,0.15);color:#fca5a5;font-weight:600;cursor:pointer;">🗑️ Reset to Default</button>
        <button type="button" id="wp-cancel-btn" style="padding:11px;border-radius:14px;border:1px solid rgba(255,255,255,0.14);background:rgba(255,255,255,0.06);color:#cbd5e1;font-weight:600;cursor:pointer;">Cancel</button>
      </div>
    `;
    sheet.onclick = (ev) => { if (ev.target === sheet) sheet.remove(); };
    document.body.appendChild(sheet);
    document.getElementById("wp-change-btn").onclick = () => {
      sheet.remove();
      document.getElementById("chat-wallpaper-file")?.click();
    };
    document.getElementById("wp-reset-btn").onclick = () => {
      saveRoomWallpaper(roomId, "");
      applyRoomWallpaper(roomId);
      sheet.remove();
      window.LuminaToast?.("Chat wallpaper reset to default");
    };
    document.getElementById("wp-cancel-btn").onclick = () => sheet.remove();
  }

  function openRoom(roomId) {
    const room = rooms[roomId];
    const activeUid = window.LuminaFirebase?.profile?.uid;
    if (!room || !activeUid || !isUserAllowedInRoom(room, activeUid)) return;
    stopAllChatMedia();
    activeRoomId = roomId;
    applyRoomWallpaper(roomId);
    delete deletedRooms[roomId];
    document.querySelector(".chat-layout")?.classList.add("room-open");
    document.body.classList.add("in-chat-room");
    document.getElementById("chat-empty-state").classList.add("hidden");
    document.getElementById("chat-active-shell").classList.remove("hidden");

    document.getElementById("active-room-verified").classList.toggle("hidden", !room.verified);

    renderPinnedMessageBanner(roomId);

    const preOpenUnread = getUnreadCount(roomId);
    if (preOpenUnread > 0) {
      sessionUnreadAnchorByRoom[roomId] = {
        lastReadTs: lastReadByRoom[roomId] || 0,
        count: preOpenUnread,
      };
    } else {
      delete sessionUnreadAnchorByRoom[roomId];
    }

    // Guarantee messages NEVER disappear when backing out and re-entering any group/chat/page!
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      ensureRoomMessageListener(roomId);
      const openEpoch = accountSwitchEpoch;
      window.LuminaFirebase.db.ref(`messages/${roomId}`).limitToLast(150).once("value").then((snap) => {
        if (openEpoch !== accountSwitchEpoch) return;
        const val = snap.val() || {};
        const arr = Object.entries(val).map(([id, m]) => ({ ...m, id })).sort((a, b) => (a.ts || 0) - (b.ts || 0));
        const serverIds = new Set(arr.map((m) => m.id));
        const pendingLocal = (messagesByRoom[roomId] || []).filter((m) => m._optimistic && !serverIds.has(m.id));
        messagesByRoom[roomId] = [...arr, ...pendingLocal].sort((a, b) => (a.ts || 0) - (b.ts || 0));
        if (activeRoomId === roomId) renderMessages(roomId, false);
        renderChatList();
      }).catch(() => {});
    }

    refreshActiveRoomHeader();
    updateMuteIcon();
    renderMessages(roomId, true);
    markRoomAsRead(roomId);
    window.LuminaApp?.updateBackButton?.();
  }

  function renderPinnedMessageBanner(roomId) {
    const pinnedBar = document.getElementById("chat-pinned-bar");
    const pinnedTxt = document.getElementById("chat-pinned-text");
    if (!pinnedBar || !pinnedTxt) return;
    const room = rooms[roomId];
    if (!room) { pinnedBar.classList.add("hidden"); return; }

    let pm = room.pinnedMessage;
    if (pm && pm.expiresAt && Date.now() > Number(pm.expiresAt)) {
      pm = null;
      room.pinnedMessage = null;
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        window.LuminaFirebase.db.ref(`rooms/${roomId}/pinnedMessage`).remove().catch(() => {});
      }
    }

    if (pm) {
      const me = window.LuminaFirebase?.profile;
      const canUnpin = !!(me?.uid && (isRoomAdmin(room, me) || (pm.pinnedBy && pm.pinnedBy === me.uid) || room.type === "dm"));
      pinnedTxt.innerHTML = `<span class="chat-pinned-label">Pinned Message</span>${escapeHtml(pm.senderName ? pm.senderName + ": " : "")}${escapeHtml(pm.text || "Pinned message")}`;
      pinnedBar.classList.remove("hidden");
      pinnedBar.onclick = (e) => {
        if (e.target.closest(".chat-pinned-unpin-btn")) return;
        const el = document.querySelector(`.msg-bubble[data-msg-id="${pm.msgId}"]`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.style.outline = "2px solid var(--accent)";
          el.style.boxShadow = "0 0 0 6px rgba(0, 229, 168, 0.22)";
          setTimeout(() => { el.style.outline = ""; el.style.boxShadow = ""; }, 2000);
        } else {
          window.LuminaToast?.("Pinned message is earlier in chat.");
        }
      };
      let unpinBtn = pinnedBar.querySelector(".chat-pinned-unpin-btn");
      if (!unpinBtn) {
        unpinBtn = document.createElement("button");
        unpinBtn.type = "button";
        unpinBtn.className = "chat-pinned-unpin-btn";
        unpinBtn.title = "Unpin message";
        unpinBtn.innerHTML = '<i class="fa-solid fa-xmark"></i>';
        pinnedBar.appendChild(unpinBtn);
      }
      unpinBtn.style.display = canUnpin ? "inline-flex" : "none";
      unpinBtn.onclick = async (e) => {
        e.stopPropagation();
        if (!canUnpin) {
          window.LuminaToast?.("Only Admins or the person who pinned this can unpin it.");
          return;
        }
        room.pinnedMessage = null;
        if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
          await window.LuminaFirebase.db.ref(`rooms/${roomId}/pinnedMessage`).remove().catch(() => {});
        }
        renderPinnedMessageBanner(roomId);
        window.LuminaToast?.("Message unpinned.");
      };
    } else {
      // Never show fake default "Wavely Group" / "Wavely Page" pin banners!
      pinnedBar.classList.add("hidden");
    }
  }

  function closeRoom() {
    if (activeRoomId) delete sessionUnreadAnchorByRoom[activeRoomId];
    clearMyChatActivity();
    stopAllChatMedia(true);
    const listEl = document.getElementById("chat-messages-list");
    if (listEl) listEl.innerHTML = "";
    document.querySelector(".chat-layout")?.classList.remove("room-open");
    document.body.classList.remove("in-chat-room");
    activeRoomId = null;
    window.LuminaApp?.updateBackButton?.();
  }

  function updateMuteIcon() {
    const btn = document.getElementById("chat-mute-btn");
    if (!btn || !activeRoomId) return;
    const isMuted = !!mutedRooms[activeRoomId];
    btn.innerHTML = isMuted ? `<i class="fa-solid fa-bell-slash"></i>` : `<i class="fa-solid fa-bell"></i>`;
  }

  function renderTickIcon(m, roomOverride = null) {
    const room = roomOverride || rooms[activeRoomId];
    if (room && room.type === "group" && room.members && typeof room.members === "object") {
      const otherMembers = Object.keys(room.members).filter((uid) => uid !== m.senderId && room.members[uid]);
      const seenCount = m.seenBy ? otherMembers.filter((uid) => !!m.seenBy[uid]).length : 0;
      const deliveredCount = m.deliveredBy
        ? otherMembers.filter((uid) => !!m.deliveredBy[uid] || !!m.seenBy?.[uid]).length
        : 0;
      if (otherMembers.length > 0 && seenCount >= otherMembers.length) {
        return '<i class="fa-solid fa-check-double" title="Seen by everyone" style="color:#38bdf8;"></i>';
      }
      if (deliveredCount > 0 || m.deliveredAt || m.seenAt) {
        return '<i class="fa-solid fa-check-double" title="Delivered" style="color:rgba(255,255,255,0.65);"></i>';
      }
      return '<i class="fa-solid fa-check" title="Sent" style="color:rgba(255,255,255,0.52);"></i>';
    }
    if (m.seenAt || (m.seenBy && Object.keys(m.seenBy).some((u) => u !== m.senderId))) {
      return '<i class="fa-solid fa-check-double" title="Seen" style="color:#38bdf8;"></i>';
    }
    if (m.deliveredAt || (m.deliveredBy && Object.keys(m.deliveredBy).some((u) => u !== m.senderId))) {
      return '<i class="fa-solid fa-check-double" title="Delivered" style="color:rgba(255,255,255,0.62);"></i>';
    }
    return '<i class="fa-solid fa-check" title="Sent" style="color:rgba(255,255,255,0.52);"></i>';
  }

  // ---- BULLETPROOF CUSTOM VOICE NOTE PLAYER (Fetches as Blob -> Zero iOS Safari Error!) ----
  function hydrateBlobVideos(container) {
    if (!container) return;
    container.querySelectorAll("video[data-blob-video]").forEach((vid) => {
      const url = vid.dataset.blobVideo;
      if (!url) return;
      const applySrc = (src) => {
        if (vid.src === src) return;
        vid.src = src;
        vid.load();
        if (vid.dataset.stkMaxPlays && !vid._stkLimitBound) {
          vid._stkLimitBound = true;
          vid._stkPlayCount = 0;
          vid.loop = false;
          vid.addEventListener("ended", () => {
            vid._stkPlayCount = (vid._stkPlayCount || 0) + 1;
            const maxP = Number(vid.dataset.stkMaxPlays) || 3;
            if (vid._stkPlayCount < maxP && document.body.classList.contains("in-chat-room")) {
              vid.currentTime = 0;
              vid.play().catch(() => {});
            } else {
              vid.pause();
              vid.muted = true;
              vid.currentTime = 0;
              const muteBtn = vid.parentElement?.querySelector("[data-toggle-stk-mute]");
              if (muteBtn) muteBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
            }
          });
        }
        if (vid.hasAttribute("autoplay")) {
          vid.muted = true;
          vid._stkPlayCount = 0;
          vid.play().catch(() => {});
        }
      };
      if (url.startsWith("blob:") || url.startsWith("data:")) {
        applySrc(url);
        return;
      }
      if (activeBlobCache[url]) {
        applySrc(activeBlobCache[url]);
        return;
      }
      fetch(url)
        .then((res) => (res.ok ? res.blob() : Promise.reject(new Error("fetch failed"))))
        .then((blob) => {
          const typed = blob.type && blob.type.startsWith("video/") ? blob : new Blob([blob], { type: "video/mp4" });
          const blobUrl = URL.createObjectURL(typed);
          activeBlobCache[url] = blobUrl;
          applySrc(blobUrl);
        })
        .catch(() => {
          applySrc(url + "#t=0.001");
        });
    });
  }

  async function playCustomVoiceNote(btn, url) {
    const barFill = btn.parentElement.querySelector(".vn-progress-fill");
    const timeLabel = btn.parentElement.querySelector(".vn-time");

    if (activePlayBtn === btn && activeAudioEl) {
      if (!activeAudioEl.paused) {
        activeAudioEl.pause();
        btn.innerHTML = `<i class="fa-solid fa-play"></i>`;
      } else {
        activeAudioEl.play().catch(() => {});
        btn.innerHTML = `<i class="fa-solid fa-pause"></i>`;
      }
      return;
    }

    if (activeAudioEl) {
      activeAudioEl.pause();
      if (activePlayBtn) activePlayBtn.innerHTML = `<i class="fa-solid fa-play"></i>`;
    }

    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>`;
    try {
      let playSrc = url;
      if (!url.startsWith("data:") && !url.startsWith("blob:")) {
        if (!activeBlobCache[url]) {
          const res = await fetch(url);
          if (!res.ok) throw new Error("Fetch failed");
          const blob = await res.blob();
          activeBlobCache[url] = URL.createObjectURL(blob);
        }
        playSrc = activeBlobCache[url];
      }

      const audio = new Audio(playSrc);
      audio.playsInline = true;
      activeAudioEl = audio;
      activePlayBtn = btn;

      audio.addEventListener("timeupdate", () => {
        if (audio.duration && isFinite(audio.duration)) {
          const pct = (audio.currentTime / audio.duration) * 100;
          if (barFill) barFill.style.width = `${pct}%`;
          if (timeLabel) {
            const s = Math.floor(audio.currentTime);
            timeLabel.textContent = `0:${String(s).padStart(2, "0")}`;
          }
        }
      });
      audio.addEventListener("ended", () => {
        btn.innerHTML = `<i class="fa-solid fa-play"></i>`;
        if (barFill) barFill.style.width = "0%";
      });

      await audio.play();
      btn.innerHTML = `<i class="fa-solid fa-pause"></i>`;
    } catch {
      btn.innerHTML = `<i class="fa-solid fa-play"></i>`;
      window.LuminaToast?.("Could not play this older voice note. Record a new voice note to test!");
    }
  }

  function renderMessages(roomId, scrollInitial) {
    if (roomId !== activeRoomId) return;
    const listEl = document.getElementById("chat-messages-list");
    if (!listEl) return;
    const msgs = getVisibleMessages(roomId);
    const myUid = window.LuminaFirebase.profile?.uid;
    const unreadAnchor = sessionUnreadAnchorByRoom[roomId] || null;
    const lastRead = unreadAnchor ? unreadAnchor.lastReadTs : (lastReadByRoom[roomId] || 0);
    const unreadCount = unreadAnchor ? unreadAnchor.count : getUnreadCount(roomId);

    let unreadBannerInserted = false;
    const htmlParts = [];

    const curRoomObj = rooms[roomId] || {};
    const amRoomAdmin = isRoomAdmin(curRoomObj, window.LuminaFirebase.profile);
    const myJoinedAt = curRoomObj.memberJoinedAt && myUid ? Number(curRoomObj.memberJoinedAt[myUid] || 0) : 0;
    const myHistoryShared = !!(curRoomObj.historySharedWith && myUid && curRoomObj.historySharedWith[myUid]);

    const isDM = curRoomObj.type === "dm";
    const isPage = curRoomObj.type === "channel";
    const filteredMsgs = msgs.filter((m) => {
      // Wavely Pages always show full post history from Day 1 to every subscriber
      if (!isPage && myJoinedAt > 0 && !amRoomAdmin && !myHistoryShared && m.type !== "system" && (m.ts || 0) < (myJoinedAt - 2000)) {
        return false;
      }
      // Never render legacy "joined" system notices inside Wavely Pages
      if (isPage && m.type === "system" && m.subtype === "member_joined") return false;
      return true;
    });

    const isSameBurst = (a, b) => {
      if (!a || !b) return false;
      if (a.type === "system" || b.type === "system") return false;
      if (a.deletedForEveryone || b.deletedForEveryone) return false;
      if (!a.senderId || a.senderId !== b.senderId) return false;
      return Math.abs((Number(b.ts || 0)) - (Number(a.ts || 0))) <= 10 * 60 * 1000;
    };

    filteredMsgs.forEach((m, msgIdx) => {
      const prevMsg = msgIdx > 0 ? filteredMsgs[msgIdx - 1] : null;
      const nextMsg = msgIdx < filteredMsgs.length - 1 ? filteredMsgs[msgIdx + 1] : null;
      const sameAsPrev = isSameBurst(prevMsg, m);
      const sameAsNext = isSameBurst(m, nextMsg);
      if (m.type === "system") {
        const isJoinedEvent = m.subtype === "member_joined" && m.joinedUid;
        const alreadyShared = isJoinedEvent && !!(curRoomObj.historySharedWith && curRoomObj.historySharedWith[m.joinedUid]);
        const adminActionHtml = (isJoinedEvent && amRoomAdmin)
          ? (alreadyShared
              ? `<span class="sys-history-sent"><i class="fa-solid fa-check-double"></i> History sent</span>`
              : `<button type="button" class="sys-send-history-btn" data-share-history-uid="${escapeHtml(m.joinedUid)}" data-share-history-name="${escapeHtml(m.joinedName || "Member")}"><i class="fa-solid fa-clock-rotate-left"></i> Send message history</button>`)
          : "";
        htmlParts.push(`
          <div class="msg-system-wrap">
            <div class="msg-system-pill">
              <span>${escapeHtml(m.text || "System notice")}</span>
              ${adminActionHtml}
            </div>
          </div>
        `);
        return;
      }

      if (!unreadBannerInserted && unreadCount > 0 && (m.ts || 0) > lastRead && m.senderId !== myUid) {
        unreadBannerInserted = true;
        htmlParts.push(`<div class="unread-divider" id="unread-banner-anchor">Unread Messages (${unreadCount})</div>`);
      }

      const isAiMsg = !!(m.isAiReply || m.senderId === "wavely_ai");
      const mine = !isAiMsg && m.senderId === myUid;
      const timeStr = new Date(m.ts || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      if (m.deletedForEveryone) {
        const deletedByName = getDeletedByDisplayName(m);
        htmlParts.push(`
          <div class="msg-row ${mine ? "mine" : ""}">
            ${(!mine && !isDM && !isPage) ? `<img class="msg-avatar" src="${window.WavelyAvatar ? window.WavelyAvatar(m.senderDp, m.senderName, m.senderId) : (m.senderDp || "./assets/wavely-logo.png")}" data-profile-uid="${m.senderId}" alt="" />` : ""}
            <div class="msg-bubble" data-msg-id="${m.id}">
              <div class="msg-deleted-tombstone"><i class="fa-solid fa-ban" style="font-size:0.78rem;opacity:0.75;"></i><span>This Message Deleted By &ldquo;${escapeHtml(deletedByName)}&rdquo;</span></div>
              <div class="msg-meta"><span>${timeStr}</span></div>
            </div>
          </div>
        `);
        return;
      }
      const formattedText = (m.isSticker && !m.stickerUrl)
        ? `<div class="sticker-msg">${escapeHtml(m.text)}</div>`
        : formatMessageWithMentions(m.text || "");
      const reactionsHtml = m.reactions
        ? `<div class="msg-reactions">${Object.entries(m.reactions).map(([em, c]) => `<span class="reaction-chip" data-react="${m.id}" data-emoji="${em}">${em} ${c}</span>`).join("")}</div>`
        : "";

      let mediaHtml = "";
      if (m.stickerUrl) {
        if (m.stickerType === "video") {
          mediaHtml = `
            <div class="media-sticker-wrap">
              <video data-blob-video="${m.stickerUrl}" data-stk-max-plays="3" autoplay muted playsinline webkit-playsinline preload="auto"></video>
              <button type="button" class="sticker-mute-btn" data-toggle-stk-mute="1" title="Unmute / Mute"><i class="fa-solid fa-volume-xmark"></i></button>
            </div>`;
        } else {
          mediaHtml = `
            <div class="media-sticker-wrap">
              <img src="${m.stickerUrl}" alt="Sticker" />
            </div>`;
        }
      } else if (Array.isArray(m.album) && m.album.length > 0) {
        const showTiles = m.album.slice(0, 4);
        const extra = m.album.length - 4;
        mediaHtml = `
          <div class="chat-album-grid">
            ${showTiles.map((it, idx) => {
              const isVidTile = String(it.type || "").startsWith("video/") || /\.(mp4|mov|webm|m4v|mkv)(\?|$)/i.test(String(it.name || it.url || ""));
              return `
              <div class="chat-album-tile" data-open-album-msg="${m.id}" data-album-idx="${idx}">
                ${isVidTile
                  ? `<video data-blob-video="${it.url}" src="${it.url}#t=0.1" muted playsinline webkit-playsinline preload="metadata"></video><div class="wavely-album-play-badge"><i class="fa-solid fa-play"></i></div>`
                  : `<img src="${it.url}" alt="${escapeHtml(it.name || "Photo")}" />`}
                ${idx === 3 && extra > 0 ? `<div class="chat-album-more">+${extra}</div>` : ""}
              </div>`;
            }).join("")}
          </div>`;
      } else if (m.audioUrl) {
        const durStr = m.audioDuration ? `0:${String(Math.round(m.audioDuration)).padStart(2, "0")}` : "Voice";
        mediaHtml = `
          <div class="vn-custom-player">
            <button type="button" class="vn-play-btn" data-play-voice="${m.audioUrl}"><i class="fa-solid fa-play"></i></button>
            <div class="vn-track"><div class="vn-progress-fill"></div></div>
            <span class="vn-time">${durStr}</span>
          </div>`;
      } else if (m.attachmentUrl) {
        const _attType = String(m.attachmentType || "").toLowerCase();
        const _attName = String(m.attachmentName || m.attachmentUrl || "");
        const _isImgAtt = _attType === "image" || _attType.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic|bmp)(\?|$)/i.test(_attName);
        const _isVidAtt = _attType === "video" || _attType.startsWith("video/") || /\.(mp4|mov|webm|m4v|mkv)(\?|$)/i.test(_attName);
        if (_isImgAtt) {
          const _ldSkip = !!(window.WavelyIsLowDataMode && window.WavelyIsLowDataMode() && !window._wavelyManualMediaLoaded?.[m.id]);
          mediaHtml = _ldSkip
            ? `<button type="button" class="wavely-lowdata-media-btn" data-ld-load-msg="${m.id}" data-ld-kind="img" data-ld-url="${escapeHtml(m.attachmentUrl)}"><i class="fa-solid fa-cloud-arrow-down" style="color:var(--accent);"></i> Tap to load Photo (Low Data)</button>`
            : `<div class="wavely-media-card" data-open-photo-msg="${m.id}"><img src="${m.attachmentUrl}" class="clickable-zoom" loading="lazy" alt="Photo" /></div>`;
        } else if (_isVidAtt) {
          const vidSrc = String(m.attachmentUrl || "").startsWith("data:") ? m.attachmentUrl : `${m.attachmentUrl}#t=0.1`;
          mediaHtml = `
            <div class="wavely-media-card" data-open-video-msg="${m.id}">
              <video src="${vidSrc}" muted playsinline webkit-playsinline preload="metadata" style="width:100%;max-height:320px;object-fit:cover;display:block;border-radius:14px;background:#050811;"></video>
              <div class="wavely-video-play-badge"><span><i class="fa-solid fa-play"></i></span></div>
            </div>`;
        } else if (m.attachmentType?.startsWith("audio/") || /\.(mp3|m4a|wav|ogg|aac|flac)$/i.test(m.attachmentName || "")) {
          mediaHtml = `
            <div class="chat-music-card">
              <div style="font-size:0.8rem;font-weight:700;display:flex;align-items:center;gap:6px;"><i class="fa-solid fa-music" style="color:var(--accent);"></i> <span style="word-break:break-word;">${escapeHtml(m.attachmentName || "Music")}</span></div>
              <div class="chat-music-player">
                <button type="button" class="vn-play-btn" data-play-voice="${m.attachmentUrl}"><i class="fa-solid fa-play"></i></button>
                <div class="vn-track"><div class="vn-progress-fill"></div></div>
                <span class="vn-time">0:00</span>
              </div>
              <button type="button" class="btn-glass sm" data-direct-save="${m.attachmentUrl}" data-save-name="${escapeHtml(m.attachmentName || "Lumina_Music.mp3")}" data-save-kind="music" style="font-size:0.74rem;padding:4px 10px;align-self:flex-start;"><i class="fa-solid fa-download"></i> Save Music</button>
            </div>`;
        } else if (m.attachmentType === "application/pdf" || (m.attachmentName || "").toLowerCase().endsWith(".pdf")) {
          mediaHtml = `
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
              <button class="resource-btn" onclick="window.LuminaPDFViewer.open('${m.attachmentUrl}','${escapeHtml(m.attachmentName || "File.pdf")}')"><i class="fa-solid fa-file-pdf"></i> ${escapeHtml(m.attachmentName || "Open PDF")}</button>
              <button type="button" class="btn-glass sm" data-direct-save="${m.attachmentUrl}" data-save-name="${escapeHtml(m.attachmentName || "Document.pdf")}" data-save-kind="file" style="font-size:0.74rem;padding:6px 10px;"><i class="fa-solid fa-download"></i> Save</button>
            </div>`;
        } else {
          mediaHtml = `
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px;">
              <button type="button" class="resource-btn" data-direct-save="${m.attachmentUrl}" data-save-name="${escapeHtml(m.attachmentName || "File")}" data-save-kind="file"><i class="fa-solid fa-file-arrow-down"></i> ${escapeHtml(m.attachmentName || "Save File")}</button>
            </div>`;
        }
      }

      // Smart Sender Name & Avatar Grouping:
      // - 1-on-1 DMs & Wavely Pages: NEVER show sender name or repeated avatar
      // - Group Chats: show saved contact/display name ONLY on FIRST message of a burst,
      //   show circular profile photo ONLY next to LAST message of a burst (invisible spacer on earlier ones)
      const isGroupChat = !isDM && !isPage;
      const showSenderName = (isGroupChat || isAiMsg) && !mine && !sameAsPrev;
      const showGroupAvatar = (isGroupChat || isAiMsg) && !mine && !sameAsNext;
      const showAvatarSpacer = (isGroupChat || isAiMsg) && !mine && sameAsNext;
      const resolvedSenderName = isAiMsg
        ? "Wavely AI"
        : (() => {
            const u = usersDirectory[m.senderId];
            const saved = myContacts && myContacts[m.senderId];
            return (saved && saved.name) || (u && u.name) || m.senderName || "Wavely User";
          })();
      const resolvedSenderDp = isAiMsg
        ? "./assets/wavely-logo.png"
        : (() => {
            const u = usersDirectory[m.senderId];
            return window.WavelyAvatar
              ? window.WavelyAvatar((u && u.dp) || m.senderDp, resolvedSenderName, m.senderId)
              : ((u && u.dp) || m.senderDp || "./assets/wavely-logo.png");
          })();
      const burstCls = sameAsPrev ? "grouped-mid" : "grouped-start";

      htmlParts.push(`
        <div class="msg-row ${mine ? "mine" : ""} ${burstCls}">
          <span class="msg-swipe-reply-icon" aria-hidden="true"><i class="fa-solid fa-reply"></i></span>
          ${showGroupAvatar ? `<img class="msg-avatar" src="${resolvedSenderDp}" data-profile-uid="${m.senderId}" alt="" />` : (showAvatarSpacer ? `<span class="msg-avatar-spacer" aria-hidden="true"></span>` : "")}
          <div class="msg-bubble" data-msg-id="${m.id}">
            ${m.forwarded ? '<div class="forwarded-tag"><i class="fa-solid fa-share"></i> Forwarded</div>' : ""}
            ${showSenderName ? `<div class="msg-sender" data-profile-uid="${m.senderId}">${escapeHtml(resolvedSenderName)}</div>` : ""}
            ${m.replyTo ? `<div class="msg-reply-quote"><strong>${escapeHtml(m.replyTo.senderName)}</strong><div>${escapeHtml(m.replyTo.text)}</div></div>` : ""}
            ${m.callLog ? (() => {
              const cl = m.callLog;
              const isVid = cl.callType === "video";
              const isOutgoingCaller = cl.callerId === myUid;
              const rawMissed = cl.status === "missed" || cl.status === "no_answer" || cl.status === "declined";
              // Caller NEVER sees red "Missed Call" — only the receiver sees Missed Call!
              const showAsMissed = rawMissed && !isOutgoingCaller;
              const dur = Number(cl.durationSec || 0);
              const durStr = dur > 0 ? `${String(Math.floor(dur / 60)).padStart(2, "0")}:${String(dur % 60).padStart(2, "0")}` : "";
              const title = showAsMissed
                ? (isVid ? "Missed Video Call" : "Missed Voice Call")
                : (isVid ? "Video Call" : "Voice Call");
              const sub = showAsMissed
                ? "Tap to call back"
                : (durStr ? `Duration: ${durStr}` : (isOutgoingCaller && rawMissed ? "No answer" : "Tap to call again"));
              let cbUid = isOutgoingCaller ? (cl.targetUid || "") : (cl.callerId || ""); if (!cbUid || cbUid === myUid) cbUid = getOtherUserIdInDM(rooms[roomId]) || "";
              return `<div class="wavely-call-log-bubble ${showAsMissed ? "missed" : ""}" data-call-back-uid="${escapeHtml(cbUid)}" data-call-back-type="${isVid ? "video" : "voice"}" data-call-back-room="${escapeHtml(cl.isGroup ? roomId : "")}">
                <div class="wavely-call-log-icon"><i class="fa-solid ${isVid ? "fa-video" : "fa-phone"}"></i></div>
                <div>
                  <div class="wavely-call-log-title">${title}</div>
                  <div class="wavely-call-log-sub">${sub}</div>
                </div>
              </div>`;
            })() : (formattedText ? `<div class="msg-text">${formattedText}</div>` : "")}
            ${mediaHtml}
            ${m.aiCreatorCard ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px;">
              <button type="button" onclick="event.stopPropagation();window.WavelyOpenJanuzzChat?.();" style="border:none;border-radius:999px;padding:7px 12px;background:linear-gradient(135deg,#00e0a8,#0ea5e9);color:#04101f;font-weight:700;font-size:0.78rem;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><i class="fa-solid fa-comment-dots"></i> Chat Januzz on Wavely</button>
              <a href="https://wa.me/94762901453" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();" style="text-decoration:none;border-radius:999px;padding:7px 12px;background:linear-gradient(135deg,#25d366,#16a34a);color:#fff;font-weight:700;font-size:0.78rem;display:inline-flex;align-items:center;gap:6px;"><i class="fa-brands fa-whatsapp"></i> WhatsApp 0762901453</a>
            </div>` : ""}
            ${reactionsHtml}
            <div class="msg-meta">
              <span>${timeStr}</span>
              ${mine ? renderTickIcon(m) : ""}
            </div>
          </div>
        </div>
      `);
    });

    const failedList = failedUploadsByRoom[roomId] || [];
    failedList.forEach((fu) => {
      const fTime = new Date(fu.ts || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const thumbHtml = fu.thumbUrl
        ? `<img src="${fu.thumbUrl}" style="max-width:190px;max-height:160px;object-fit:cover;border-radius:10px;display:block;margin-top:6px;opacity:0.75;" />`
        : `<div class="muted" style="font-size:0.82rem;margin-top:4px;"><i class="fa-solid fa-file-circle-exclamation" style="color:#ff453a;"></i> ${escapeHtml(fu.previewName || "Media")}</div>`;
      htmlParts.push(`
        <div class="msg-row mine">
          <div class="msg-bubble msg-failed-bubble">
            <div class="msg-sender">${escapeHtml(window.LuminaFirebase.profile?.name || "You")}</div>
            ${fu.caption ? `<div class="msg-text">${escapeHtml(fu.caption)}</div>` : ""}
            ${thumbHtml}
            <button type="button" class="msg-retry-btn" data-retry-upload="${fu.id}">
              <i class="fa-solid fa-rotate-right"></i> Unable to upload, Retry
            </button>
            <div class="msg-meta"><span>${fTime}</span> <i class="fa-solid fa-circle-exclamation" style="color:#ff453a;"></i></div>
          </div>
        </div>
      `);
    });

    listEl.innerHTML = htmlParts.join("");
    listEl.querySelectorAll(".wavely-call-log-bubble").forEach((cb) => {
      cb.addEventListener("click", (e) => {
        e.stopPropagation();
        const cType = cb.dataset.callBackType || "voice";
        const gRoomId = cb.dataset.callBackRoom;
        if (gRoomId && rooms[gRoomId]) {
          window.LuminaCalls?.startGroupCall?.(rooms[gRoomId], cType);
          return;
        }
        let uid = cb.dataset.callBackUid || ""; const _curMyUid = window.LuminaFirebase?.auth?.currentUser?.uid || window.LuminaFirebase?.profile?.uid || ""; if (!uid || uid === _curMyUid) uid = getOtherUserIdInDM(rooms[roomId]) || "";
        const target = uid ? (usersDirectory[uid] || { uid, name: getRoomDisplayInfo(rooms[roomId]).name, dp: getRoomDisplayInfo(rooms[roomId]).dp }) : null;
        if (target?.uid) window.LuminaCalls?.startCall?.(target, cType);
      });
    });

    listEl.querySelectorAll("[data-retry-upload]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        retryFailedUpload(roomId, btn.dataset.retryUpload);
      });
    });

    listEl.querySelectorAll("[data-play-voice]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        playCustomVoiceNote(btn, btn.dataset.playVoice);
      });
    });
    listEl.querySelectorAll("[data-mention-handle]").forEach((el) => {
      el.addEventListener("click", (e) => { e.preventDefault(); openProfileByHandle(el.dataset.mentionHandle); });
    });
    listEl.querySelectorAll("[data-phone-chat]").forEach((el) => {
      el.addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const num = el.dataset.phoneChat || "";
        const found = await findUserByPhone(num);
        if (found) {
          openOrCreateDM(found);
        } else {
          window.LuminaToast?.(`No Wavely account found for ${num}.`);
        }
      });
    });
    listEl.querySelectorAll("[data-profile-uid]").forEach((el) => {
      el.addEventListener("click", () => openProfileByUid(el.dataset.profileUid));
    });
    const toggleStickerSound = (vid, btn) => {
      if (!vid) return;
      const willUnmute = vid.muted || vid.paused;
      if (willUnmute) {
        // Mute any other playing sound stickers so only one plays at a time
        listEl.querySelectorAll(".media-sticker-wrap video").forEach((other) => {
          if (other !== vid) {
            try {
              other.muted = true;
              const otherBtn = other.parentElement?.querySelector("[data-toggle-stk-mute]");
              if (otherBtn) otherBtn.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
            } catch {}
          }
        });
        vid.muted = false;
        vid.volume = 1.0;
        vid._stkPlayCount = 0;
        vid.currentTime = 0;
        vid.play().catch(() => {});
      } else {
        vid.muted = true;
      }
      if (btn) {
        btn.innerHTML = vid.muted
          ? '<i class="fa-solid fa-volume-xmark"></i>'
          : '<i class="fa-solid fa-volume-high"></i>';
      }
    };
    listEl.querySelectorAll("[data-toggle-stk-mute]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const vid = btn.parentElement?.querySelector("video");
        toggleStickerSound(vid, btn);
      });
    });
    listEl.querySelectorAll(".media-sticker-wrap video").forEach((vid) => {
      vid.addEventListener("click", (e) => {
        e.stopPropagation();
        const btn = vid.parentElement?.querySelector("[data-toggle-stk-mute]");
        toggleStickerSound(vid, btn);
      });
    });
    listEl.querySelectorAll("[data-fav-stk-url]").forEach((btn) => {
      const syncBtn = () => {
        const saved = isStickerFavorited(btn.dataset.favStkUrl);
        btn.title = saved ? "Remove from Favourites" : "Add to Favourites";
        btn.classList.toggle("is-fav", saved);
        btn.innerHTML = saved ? '<i class="fa-solid fa-star" style="color:#facc15;"></i>' : '<i class="fa-regular fa-star"></i>';
      };
      syncBtn();
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (isStickerFavorited(btn.dataset.favStkUrl)) {
          removeFavoriteSticker(btn.dataset.favStkUrl);
        } else {
          saveFavoriteSticker(btn.dataset.favStkUrl, btn.dataset.favStkType || "image");
        }
        syncBtn();
      });
    });
    listEl.querySelectorAll("[data-direct-save]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        window.LuminaDirectSave?.(btn.dataset.directSave, btn.dataset.saveName, btn.dataset.saveKind);
      });
    });
    const openMsgInLightbox = (msgObj, startIdx = 0) => {
      if (!msgObj) return;
      const items = Array.isArray(msgObj.album) && msgObj.album.length
        ? msgObj.album
        : [{ url: msgObj.attachmentUrl, name: msgObj.attachmentName || "Lumina_Photo.jpg" }];
      const isMine = msgObj.senderId === myUid;
      window.LuminaLightbox?.open({
        items,
        index: startIdx,
        caption: msgObj.text || "",
        canDeleteEveryone: isMine,
        onDeleteMe: () => {
          hiddenMsgIds[msgObj.id] = true;
          localStorage.setItem(lsKey("lumina_hidden_msgs"), JSON.stringify(hiddenMsgIds));
          renderMessages(roomId, false);
          renderChatList();
          window.LuminaToast?.("Deleted for me");
        },
        onDeleteEveryone: () => deleteMessage(roomId, msgObj, "everyone")
      });
    };
    listEl.querySelectorAll("[data-open-photo-msg]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const mObj = msgs.find((x) => x.id === el.dataset.openPhotoMsg);
        openMsgInLightbox(mObj, 0);
      });
    });
    listEl.querySelectorAll("[data-open-video-msg]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const mObj = msgs.find((x) => x.id === el.dataset.openVideoMsg);
        if (!mObj) return;
        const isMine = mObj.senderId === myUid;
        window.LuminaLightbox?.open({
          items: [{ url: mObj.attachmentUrl, blobUrl: activeBlobCache[mObj.attachmentUrl] || "", name: mObj.attachmentName || "Lumina_Video.mp4", type: mObj.attachmentType || "video/mp4" }],
          index: 0,
          caption: mObj.text || "",
          canDeleteEveryone: isMine,
          onDeleteMe: () => {
            hiddenMsgIds[mObj.id] = true;
            localStorage.setItem(lsKey("lumina_hidden_msgs"), JSON.stringify(hiddenMsgIds));
            renderMessages(roomId, false);
            renderChatList();
            window.LuminaToast?.("Deleted for me");
          },
          onDeleteEveryone: () => deleteMessage(roomId, mObj, "everyone")
        });
      });
    });
    hydrateBlobVideos(listEl);
    listEl.querySelectorAll("[data-open-album-msg]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        const mObj = msgs.find((x) => x.id === el.dataset.openAlbumMsg);
        openMsgInLightbox(mObj, Number(el.dataset.albumIdx) || 0);
      });
    });
    listEl.querySelectorAll("[data-zoom-src]").forEach((el) => {
      el.addEventListener("click", () => window.LuminaLightbox?.open(el.dataset.zoomSrc));
    });

    listEl.querySelectorAll(".msg-bubble").forEach((el) => {
      const msgObj = msgs.find((x) => x.id === el.dataset.msgId);
      if (!msgObj) return;
      const rowEl = el.closest(".msg-row");
      const replyIcon = rowEl?.querySelector(".msg-swipe-reply-icon");

      let holdTimer = null;
      let startX = 0;
      let startY = 0;
      let gestureMode = ""; // "" | "vertical" | "right" | "left"
      let lastDx = 0;
      let vibratedRight = false;

      const resetSwipeVisual = () => {
        el.style.transition = "transform 0.22s cubic-bezier(0.22, 1, 0.36, 1)";
        el.style.transform = "";
        if (replyIcon) {
          replyIcon.style.transition = "opacity 0.18s ease, transform 0.2s ease";
          replyIcon.style.opacity = "0";
          replyIcon.style.transform = "translateY(-50%) scale(0.55)";
          replyIcon.classList.remove("ready");
        }
        setTimeout(() => {
          el.style.transition = "";
          if (replyIcon) replyIcon.style.transition = "";
        }, 240);
      };

      el.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1) return;
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        gestureMode = "";
        lastDx = 0;
        vibratedRight = false;
        el.style.transition = "";
        holdTimer = setTimeout(() => openMsgContextMenu(msgObj), 420);
      }, { passive: true });

      el.addEventListener("touchmove", (e) => {
        if (e.touches.length !== 1) return;
        const dx = e.touches[0].clientX - startX;
        const dy = Math.abs(e.touches[0].clientY - startY);
        if (Math.abs(dx) > 10 || dy > 10) clearTimeout(holdTimer);

        if (!gestureMode) {
          if (dy > 12 && dy >= Math.abs(dx)) {
            gestureMode = "vertical";
            return;
          }
          if (dx > 10 && dx > dy * 1.15 && !msgObj.deletedForEveryone) {
            gestureMode = "right";
          } else if (dx < -10 && Math.abs(dx) > dy * 1.15) {
            gestureMode = "left";
          }
        }
        if (gestureMode === "vertical") return;

        lastDx = dx;
        if (gestureMode === "right") {
          e.stopPropagation();
          const shift = Math.min(Math.max(dx * 0.78, 0), 72);
          el.style.transform = `translateX(${shift}px)`;
          const pct = Math.min(1, shift / 42);
          if (replyIcon) {
            replyIcon.style.opacity = String(pct);
            replyIcon.style.transform = `translateY(-50%) scale(${(0.55 + pct * 0.45).toFixed(2)})`;
            replyIcon.classList.toggle("ready", shift >= 42);
          }
          if (shift >= 42 && !vibratedRight) {
            vibratedRight = true;
            try { navigator.vibrate?.(12); } catch {}
          }
        } else if (gestureMode === "left") {
          const shift = Math.max(Math.min(dx * 0.78, 0), -64);
          el.style.transform = `translateX(${shift}px)`;
        }
      }, { passive: true });

      el.addEventListener("touchend", (e) => {
        clearTimeout(holdTimer);
        const dx = e.changedTouches[0].clientX - startX;
        const dy = Math.abs(e.changedTouches[0].clientY - startY);
        const mode = gestureMode;
        gestureMode = "";
        resetSwipeVisual();
        if (mode === "right" && dx >= 50 && dy < 48 && !msgObj.deletedForEveryone) {
          e.stopPropagation();
          startReplyTo(msgObj);
        } else if (mode === "left" && dx <= -50 && dy < 48) {
          openMessageInfoModal(msgObj);
        }
      });

      el.addEventListener("touchcancel", () => {
        clearTimeout(holdTimer);
        gestureMode = "";
        resetSwipeVisual();
      });

      // Laptop / Desktop left-mouse-button hold on message bubble to open toolbox
      let mDownX = 0, mDownY = 0, mHoldTimer = null;
      el.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        mDownX = e.clientX;
        mDownY = e.clientY;
        mHoldTimer = setTimeout(() => openMsgContextMenu(msgObj), 520);
      });
      el.addEventListener("mousemove", (e) => {
        if (!mHoldTimer) return;
        if (Math.abs(e.clientX - mDownX) > 8 || Math.abs(e.clientY - mDownY) > 8) {
          clearTimeout(mHoldTimer);
          mHoldTimer = null;
        }
      });
      el.addEventListener("mouseup", () => { clearTimeout(mHoldTimer); mHoldTimer = null; });
      el.addEventListener("mouseleave", () => { clearTimeout(mHoldTimer); mHoldTimer = null; });

      el.addEventListener("contextmenu", (e) => {
        e.preventDefault();
        openMsgContextMenu(msgObj);
      });
    });

    listEl.querySelectorAll("[data-share-history-uid]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const targetUid = btn.dataset.shareHistoryUid;
        const targetName = btn.dataset.shareHistoryName || "Member";
        if (!targetUid || !activeRoomId) return;
        btn.disabled = true;
        btn.textContent = "Sending...";
        if (!rooms[activeRoomId].historySharedWith) rooms[activeRoomId].historySharedWith = {};
        rooms[activeRoomId].historySharedWith[targetUid] = true;
        if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
          await window.LuminaFirebase.db.ref(`rooms/${activeRoomId}/historySharedWith/${targetUid}`).set(true).catch(() => {});
        }
        window.LuminaToast?.(`Message history sent to ${targetName}!`);
        renderMessages(activeRoomId, false);
      });
    });

    const scrollUnread = document.getElementById("scroll-unread-count");
    if (scrollUnread) {
      scrollUnread.textContent = String(unreadCount);
      scrollUnread.classList.toggle("hidden", unreadCount === 0);
    }

    if (scrollInitial) {
      const anchor = document.getElementById("unread-banner-anchor");
      if (anchor) anchor.scrollIntoView({ behavior: "smooth", block: "center" });
      else scrollToBottom(false);
    }
  }

  function formatMessageWithMentions(text) {
    if (!text) return "";
    const safe = escapeHtml(text);
    // Auto-link URLs (https://, http://, www., t.me/, youtu.be/, etc.) first using placeholders so @mentions inside URLs stay intact
    const urlTokens = [];
    const withMdLinks = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      const idx = urlTokens.length;
      urlTokens.push(`<a href="${url}" target="_blank" rel="noopener noreferrer" class="wavely-chat-link" onclick="event.stopPropagation();">${label}</a>`);
      return `@@URLTOKEN${idx}@@`;
    });
    const withUrlPlaceholders = withMdLinks.replace(
      /((?:https?:\/\/|www\.|t\.me\/|youtu\.be\/)[^\s<]+)/gi,
      (rawUrl) => {
        // Trim trailing punctuation like .,!?;)
        let cleanUrl = rawUrl;
        let trail = "";
        while (/[.,!?;:)\]]$/.test(cleanUrl)) {
          trail = cleanUrl.slice(-1) + trail;
          cleanUrl = cleanUrl.slice(0, -1);
        }
        const href = /^https?:\/\//i.test(cleanUrl) ? cleanUrl : `https://${cleanUrl}`;
        const idx = urlTokens.length;
        urlTokens.push(`<a href="${href}" target="_blank" rel="noopener noreferrer" class="wavely-chat-link" onclick="event.stopPropagation();">${cleanUrl}</a>${trail}`);
        return `@@URLTOKEN${idx}@@`;
      }
    );
    const withMentions = withUrlPlaceholders.replace(/@([a-zA-Z0-9_]+)/g, (_, handle) => {
      return `<a href="#" class="mention-link" data-mention-handle="${handle}">@${handle}</a>`;
    });
    const withWavelyShort = withMentions.replace(/(^|[\s(>])(wv\.(?:me|us|pg|gp)\/[a-zA-Z0-9_.+-]+)/gi, (full, pre, shortLink) => {
      const clean = shortLink.replace(/[.,!?)]+$/, "");
      const trail = shortLink.slice(clean.length);
      return `${pre}<a href="#" class="wavely-chat-link wavely-short-deeplink" data-wavely-short="${escapeHtml(clean)}" onclick="event.preventDefault();event.stopPropagation();window.WavelyHandleShortLinkClick?.(this.dataset.wavelyShort);">${escapeHtml(clean)}</a>${trail}`;
    });
    const withPhones = withWavelyShort.replace(/(^|[\s(>])(\+?\d[\d\s-]{7,14}\d)(?=$|[\s)<.,!?])/g, (full, pre, num) => {
      const d = num.replace(/\D/g, "");
      if (d.length < 9 || d.length > 15) return full;
      return `${pre}<a href="#" class="wavely-chat-link wavely-phone-chat-link" data-phone-chat="${d}">${num}</a>`;
    });
    return withPhones.replace(/@@URLTOKEN(\d+)@@/g, (_, idx) => urlTokens[Number(idx)] || "");
  }

  function handleMentionInput(e) {
    const val = e.target.value;
    const caret = e.target.selectionStart || val.length;
    const before = val.slice(0, caret);
    const match = before.match(/@([a-zA-Z0-9_]*)$/);
    const popover = document.getElementById("mention-popover");

    if (!match || !activeRoomId) {
      popover.classList.add("hidden");
      mentionQueryStart = -1;
      return;
    }

    mentionQueryStart = caret - match[0].length;
    const query = match[1].toLowerCase();
    const room = rooms[activeRoomId];
    const myUid = window.LuminaFirebase.profile?.uid;
    let allowedUids = [];
    if (room) {
      if (isDmRoom(room, activeRoomId)) {
        const otherUid = getOtherUserIdInDM(room);
        if (otherUid && otherUid !== myUid) allowedUids = [otherUid];
      } else {
        const rawMembers = Array.isArray(room.members) ? room.members : Object.keys(room.members || {});
        allowedUids = rawMembers.filter((u) => u && u !== myUid && u !== "self");
      }
    }
    const candidates = allowedUids
      .map((uid) => usersDirectory[uid])
      .filter(Boolean)
      .filter((u) => (u.username || "").toLowerCase().includes(query) || (u.name || "").toLowerCase().includes(query));
    if (!query || "ai".includes(query) || "wavely".includes(query)) {
      candidates.unshift({
        uid: "wavely_ai",
        name: "Wavely AI ✨ (Ask, Photo, Video)",
        username: "ai",
        dp: "./assets/wavely-logo.png",
      });
    }

    if (!candidates.length) {
      popover.classList.add("hidden");
      return;
    }

    const list = document.getElementById("mention-list");
    list.innerHTML = candidates.map((u) => `
      <div class="mention-option" data-pick-handle="${escapeHtml(u.username)}">
        <img src="${u.dp || "./assets/wavely-logo.png"}" alt="" />
        <div>
          <div style="font-weight:700;font-size:0.86rem;">${escapeHtml(u.name)}</div>
          <div class="muted" style="font-size:0.75rem;">@${escapeHtml(u.username)}</div>
        </div>
      </div>
    `).join("");

    list.querySelectorAll(".mention-option").forEach((opt) => {
      opt.addEventListener("click", () => {
        const handle = opt.dataset.pickHandle;
        const input = document.getElementById("chat-message-input");
        const after = input.value.slice(caret);
        input.value = input.value.slice(0, mentionQueryStart) + `@${handle} ` + after;
        popover.classList.add("hidden");
        input.focus();
      });
    });

    popover.classList.remove("hidden");
  }

  function sendMessage(extraPayload = {}) {
    const payload = { ...extraPayload };
    const targetRoomId = payload._targetRoomId || activeRoomId;
    delete payload._targetRoomId;
    if (!targetRoomId) return;

    const room = rooms[targetRoomId];
    const me = window.LuminaFirebase.profile;
    if (!room || !me || !isUserAllowedInRoom(room, me.uid)) {
      window.LuminaToast?.("Cannot send message to this chat.");
      return;
    }
    if (room.type === "channel" && !isRoomAdmin(room, me)) {
      window.LuminaToast?.("Only Wavely Page Admins can post here. You can react to posts!");
      return;
    }

    const otherUid = getOtherUserIdInDM(room);
    if (isDmRoom(room, targetRoomId)) {
      const expectedDmId = otherUid ? getStrictDmRoomId(me.uid, otherUid) : `dm_${me.uid}_self`;
      if (targetRoomId !== expectedDmId) {
        window.LuminaToast?.("DM security check blocked cross-room send.");
        return;
      }
      if (otherUid && blockedUsers[otherUid]) {
        window.LuminaToast?.("Unblock this user to send a message.");
        return;
      }
    }

    const input = document.getElementById("chat-message-input");
    const text = payload.text !== undefined ? payload.text : (input?.value || "").trim();
    if (!text && !payload.attachmentUrl && !payload.audioUrl && !payload.stickerUrl && !(payload.album && payload.album.length)) return;

    const mentions = [...String(text).matchAll(/@([a-zA-Z0-9_]+)/g)].map((m) => m[1]);
    const recipientOnline = otherUid ? isUserOnlineNow(otherUid) : false;
    const isSelfChat = room.type === "self" || String(targetRoomId).startsWith("self_") || (isDmRoom(room, targetRoomId) && !otherUid);
    if (!payload._bypassSecretCheck && isSelfChat && text && !payload.attachmentUrl && !payload.audioUrl && !payload.stickerUrl && /^\d{4,7}$/.test(text) && window.WavelyHasSecretPin?.()) {
      if (input) { input.value = ""; window._resetChatInputHeight?.(); }
      window.WavelyVerifySecretPin(text).then((matched) => {
        if (matched) {
          playSecretPinDustAnimation(text, () => openFullScreenSecretChats());
        } else {
          // Not the secret PIN — send normally as a saved note
          sendMessage({ text, _bypassSecretCheck: true });
        }
      });
      return;
    }

    const safeSenderDp = (me.dp && !String(me.dp).startsWith("data:")) ? me.dp : "./assets/wavely-logo.png";
    const stripUndefined = (val) => {
      if (Array.isArray(val)) return val.map(stripUndefined).filter((v) => v !== undefined);
      if (val && typeof val === "object") {
        const out = {};
        Object.entries(val).forEach(([k, v]) => {
          if (v !== undefined) out[k] = stripUndefined(v);
        });
        return out;
      }
      return val;
    };

    const nowTs = Date.now();
    const msg = stripUndefined({
      senderId: me.uid,
      senderName: me.name || "Wavely User",
      senderDp: safeSenderDp,
      text: text || "",
      mentions,
      replyTo: replyingTo || null,
      ts: nowTs,
      deliveredAt: (recipientOnline || isSelfChat) ? nowTs : null,
      seenAt: isSelfChat ? nowTs : null,
      ...payload
    });

    if (sessionUnreadAnchorByRoom[targetRoomId]) {
      delete sessionUnreadAnchorByRoom[targetRoomId];
      document.getElementById("unread-banner-anchor")?.remove();
    }
    if (payload.text === undefined && input) input.value = ""; window._resetChatInputHeight?.();
    if (targetRoomId === activeRoomId) {
      requestAnimationFrame(() => scrollToBottom(true));
      setTimeout(() => scrollToBottom(true), 70);
    }
    clearMyChatActivity(null, targetRoomId);
    replyingTo = null;
    document.getElementById("reply-preview-bar")?.classList.add("hidden");
    document.getElementById("mention-popover")?.classList.add("hidden");

    // Preview text for room list & background notification poller
    const previewLabel = msg.text
      || (msg.isSticker || msg.stickerUrl ? (msg.stickerType === "video" ? "🔊 Sound Sticker" : "🎭 Sticker") : "")
      || (msg.audioUrl ? "🎤 Voice message" : "")
      || (msg.attachmentName ? `📎 ${msg.attachmentName}` : "Media");

    room.lastMessage = previewLabel.slice(0, 160);
    room.lastMessageAt = nowTs;
    room.lastSenderId = me.uid;
    room.lastSenderName = me.name || "Wavely User";

    // ZERO-DELAY OPTIMISTIC UI: render immediately in 0ms, sync room + message to Firebase reliably
    let msgId = "msg_" + nowTs + "_" + Math.random().toString(36).slice(2, 6);
    let pushRef = null;
    const db = window.LuminaFirebase.isLive ? window.LuminaFirebase.db : null;
    if (db) {
      pushRef = db.ref(`messages/${targetRoomId}`).push();
      msgId = pushRef.key;
    }

    messagesByRoom[targetRoomId] = messagesByRoom[targetRoomId] || [];
    messagesByRoom[targetRoomId].push({ ...msg, id: msgId, _optimistic: true });
    scheduleCacheSave();

    if (activeRoomId === targetRoomId) {
      renderMessages(targetRoomId, false);
      scrollToBottom(true);
    }
    renderChatList();

    if (db && pushRef) {
      (async () => {
        try {
          // 1. CRITICAL: Persist draft DM room to Firebase FIRST so recipient sees the chat immediately!
          await persistDraftRoomIfNeeded(targetRoomId);
          ensureRoomMessageListener(targetRoomId);

          // 2. Write the message with authoritative Firebase Server Timestamp (immune to wrong phone clocks!)
          const serverTs = window.firebase?.database?.ServerValue?.TIMESTAMP || nowTs;
          const dbMsg = { ...msg, ts: serverTs };
          await pushRef.set(dbMsg);

          // 3. Update room metadata + userRooms index for both sender & recipient
          const roomMetaUpdate = {
            lastMessage: room.lastMessage,
            lastMessageAt: serverTs,
            lastSenderId: me.uid,
            lastSenderName: me.name || "Wavely User",
            updatedAt: serverTs
          };
          if (isDmRoom(room, targetRoomId)) {
            roomMetaUpdate.type = "dm";
            const memObj = {};
            const rawMems = Array.isArray(room.members) ? room.members : Object.keys(room.members || {});
            rawMems.forEach((u) => { if (u) memObj[u] = true; });
            memObj[me.uid] = true;
            if (otherUid) memObj[otherUid] = true;
            roomMetaUpdate.members = memObj;
            Object.keys(memObj).forEach((u) => {
              db.ref(`userRooms/${u}/${targetRoomId}`).set(true).catch(() => {});
            });
          }
          const repliedToAi = !!(msg.replyTo && (msg.replyTo.senderId === "wavely_ai" || msg.replyTo.senderName === "Wavely AI" || msg.replyTo.senderName === "Wavely AI ✨"));
          if (msg.text && (/@ai\b/i.test(msg.text) || repliedToAi) && !msg.isAiReply && msg.senderId !== "wavely_ai") {
            const recentCtx = (messagesByRoom[targetRoomId] || []).slice(-9, -1).map((hm) => ({
              role: (hm.isAiReply || hm.senderId === "wavely_ai") ? "assistant" : "user",
              content: (hm.isAiReply || hm.senderId === "wavely_ai")
                ? String(hm.text || "")
                : `${hm.senderName || "User"}: ${hm.text || ""}`,
            })).filter((x) => x.content.trim());
            window.LuminaAI?.handleInChatMention?.(targetRoomId, msg.text, me, recentCtx);
          }
          await db.ref(`rooms/${targetRoomId}`).update(roomMetaUpdate).catch(() => {});
        } catch (err) {
          console.error("[LuminaChat] Send sync failed:", err);
          // Remove failed optimistic bubble so user knows it didn't send
          messagesByRoom[targetRoomId] = (messagesByRoom[targetRoomId] || []).filter((m) => m.id !== msgId);
          if (activeRoomId === targetRoomId) renderMessages(targetRoomId, false);
          renderChatList();
          window.LuminaToast?.(`Message failed to send: ${err?.message || "Check connection"}`);
        }
      })();
    }

    triggerChatPushNotification(targetRoomId, msg);
  }

  async function triggerChatPushNotification(roomId, msg) {
    const cfg = window.LuminaApp.getIntegrations();
    const disp = getRoomDisplayInfo(rooms[roomId]);
    if (cfg.backendUrl) {
      fetch(`${cfg.backendUrl.replace(/\/$/, "")}/api/v1/notify/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId,
          messageId: msg.id,
          roomName: disp.name,
          senderId: msg.senderId,
          senderName: msg.senderName,
          senderDp: msg.senderDp,
          text: msg.text || (msg.audioUrl ? "Voice message" : "Sent an attachment"),
          mentions: msg.mentions || [],
          bypassMuteForMentions: true
        })
      }).catch(() => {});
    }
  }

  function fmtSecTime(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, "0")}`;
  }

  function compressPhotoToStandard(file, maxDim = 1600, quality = 0.80) {
    return new Promise((resolve) => {
      try {
        const img = new Image();
        const objUrl = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(objUrl);
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          const canvas = document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          canvas.toBlob((blob) => {
            if (!blob) return resolve(file);
            const baseName = (file.name || "photo.jpg").replace(/\.[^.]+$/, "");
            resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }));
          }, "image/jpeg", quality);
        };
        img.onerror = () => { URL.revokeObjectURL(objUrl); resolve(file); };
        img.src = objUrl;
      } catch {
        resolve(file);
      }
    });
  }

  function blobToDataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ""));
      reader.onerror = () => reject(new Error("Failed to read media blob"));
      reader.readAsDataURL(blob);
    });
  }

  async function compressImageToDataUrl(blob, maxDim = 1024, quality = 0.78) {
    try {
      const compressed = await compressPhotoToStandard(blob, maxDim, quality);
      return await blobToDataUrl(compressed);
    } catch {
      return await blobToDataUrl(blob);
    }
  }

  function attemptXhrUploadToR2(backendBase, file, folder, opts, onProgress, onProcessing) {
    return new Promise((resolve, reject) => {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);
      if (opts.mode) fd.append("mode", opts.mode);
      if (typeof opts.startSec === "number" && !Number.isNaN(opts.startSec)) {
        fd.append("start_sec", String(opts.startSec));
      }
      if (typeof opts.endSec === "number" && !Number.isNaN(opts.endSec) && opts.endSec > (opts.startSec || 0)) {
        fd.append("end_sec", String(opts.endSec));
      }

      const xhr = new XMLHttpRequest();
      const isHeavyMedia = opts.mode === "sticker" || opts.mode === "video_high" || opts.mode === "video_standard" || (file.size && file.size > 2 * 1024 * 1024);
      xhr.timeout = isHeavyMedia ? 150000 : 65000;
      xhr.open("POST", `${backendBase}/api/v1/upload/media`, true);
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && typeof onProgress === "function") {
          const pct = Math.min(95, Math.max(0, Math.round((ev.loaded / ev.total) * 100)));
          onProgress(pct);
        }
      };
      xhr.upload.onload = () => {
        if (typeof onProcessing === "function") onProcessing();
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const data = JSON.parse(xhr.responseText || "{}");
            if (data.url) {
              if (typeof onProgress === "function") onProgress(100);
              return resolve(data.url);
            }
          } catch {}
        }
        reject(new Error(`Upload failed (${xhr.status})`));
      };
      xhr.onerror = () => reject(new Error("Network connection error"));
      xhr.ontimeout = () => reject(new Error("Upload timed out"));
      xhr.send(fd);
    });
  }

  async function uploadFileToR2WithProgress(file, folder = "chat_media", opts = {}, onProgress = null, onProcessing = null) {
    const cfg = window.LuminaApp?.getIntegrations?.() || {};
    const backendBase = String(cfg.backendUrl || "https://luminachatnew.onrender.com").replace(/\/+$/, "");

    // Tier 1: Primary Render R2 CDN Upload
    try {
      return await attemptXhrUploadToR2(backendBase, file, folder, opts, onProgress, onProcessing);
    } catch (firstErr) {
      // Tier 2: Wake Render backend (handles free-tier sleep) & retry once
      try {
        await Promise.race([
          fetch(`${backendBase}/health`, { mode: "cors", cache: "no-store" }).catch(() => {}),
          new Promise((r) => setTimeout(r, 12000)),
        ]);
        return await attemptXhrUploadToR2(backendBase, file, folder, opts, onProgress, onProcessing);
      } catch (secondErr) {
        // Tier 3: Zero-Failure Local Compressed Data-URI Fallback (Photos, Voice Notes, Short Videos & Files)
        const mime = String(file.type || "").toLowerCase();
        const nameLower = String(file.name || "").toLowerCase();
        const isImg = mime.startsWith("image/") || /\.(png|jpe?g|webp|gif|heic|bmp)$/i.test(nameLower);
        const isAudio = mime.startsWith("audio/") || /\.(wav|mp3|m4a|ogg|webm|aac)$/i.test(nameLower);
        const isVid = mime.startsWith("video/") || /\.(mp4|mov|webm|m4v)$/i.test(nameLower);

        if (isImg) {
          if (typeof onProgress === "function") onProgress(75);
          const dataUrl = await compressImageToDataUrl(file, 1280, 0.78);
          if (typeof onProgress === "function") onProgress(100);
          return dataUrl;
        }
        if (isAudio && file.size <= 4 * 1024 * 1024) {
          if (typeof onProgress === "function") onProgress(80);
          const dataUrl = await blobToDataUrl(file);
          if (typeof onProgress === "function") onProgress(100);
          return dataUrl;
        }
        if (isVid && file.size <= 8 * 1024 * 1024) {
          if (typeof onProgress === "function") onProgress(80);
          const dataUrl = await blobToDataUrl(file);
          if (typeof onProgress === "function") onProgress(100);
          return dataUrl;
        }
        if (!isVid && file.size <= 3.5 * 1024 * 1024) {
          const dataUrl = await blobToDataUrl(file);
          if (typeof onProgress === "function") onProgress(100);
          return dataUrl;
        }
        throw secondErr || firstErr;
      }
    }
  }

  async function uploadFileToR2(fileOrObj, folder = "chat_media") {
    const actualFile = fileOrObj instanceof Blob ? fileOrObj : (fileOrObj?.file || fileOrObj);
    if (!(actualFile instanceof Blob)) {
      const presetUrl = !(fileOrObj instanceof Blob) ? fileOrObj?.dataUrl : null;
      if (presetUrl && /^https?:\/\//i.test(presetUrl)) return presetUrl;
      throw new Error("Invalid file selected");
    }
    return await uploadFileToR2WithProgress(actualFile, folder);
  }

  function addFailedUploadBubble(roomId, item) {
    if (!roomId) return;
    failedUploadsByRoom[roomId] = failedUploadsByRoom[roomId] || [];
    let thumbUrl = null;
    try {
      const f0 = item.files?.[0];
      if (f0 && f0.type?.startsWith("image/")) thumbUrl = URL.createObjectURL(f0);
    } catch {}
    failedUploadsByRoom[roomId].push({
      id: "fail_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      ts: Date.now(),
      thumbUrl,
      ...item
    });
    if (activeRoomId === roomId) {
      renderMessages(roomId, false);
      scrollToBottom(true);
    }
  }

  async function retryFailedUpload(roomId, failId) {
    const list = failedUploadsByRoom[roomId] || [];
    const idx = list.findIndex((x) => x.id === failId);
    if (idx < 0) return;
    const item = list[idx];
    list.splice(idx, 1);
    renderMessages(roomId, false);
    if (item.kind === "video_sticker" || item.kind === "photo_sticker") {
      await createAndSendSticker(item.files[0], item.kind === "video_sticker", item.startSec, item.endSec, roomId);
    } else {
      await uploadAndSendMediaFiles(item.files, item.caption || "", {
        quality: item.quality || "high",
        startSec: item.startSec,
        endSec: item.endSec,
        targetRoomId: roomId
      });
    }
  }

  let composerItems = []; // [{ file, kind, objUrl, imgEl, cropIdx, texts: [{text,color,x,y}], stickers: [{emoji,x,y}], trimStart, trimEnd, duration }]
  let composerActiveIdx = 0;
  const CROP_RATIOS = [
    { label: "Original", ratio: null },
    { label: "1:1 Square", ratio: 1 },
    { label: "4:5 Portrait", ratio: 4 / 5 },
    { label: "16:9 Wide", ratio: 16 / 9 }
  ];

  function cleanupTrimPreview() {
    const vid = document.getElementById("mc-trim-video");
    if (vid) {
      vid.pause();
      vid.removeAttribute("src");
      vid.load();
    }
    composerItems.forEach((it) => {
      if (it.objUrl) { try { URL.revokeObjectURL(it.objUrl); } catch {} }
    });
    composerItems = [];
    composerActiveIdx = 0;
    if (pendingTrimObjectUrl) {
      try { URL.revokeObjectURL(pendingTrimObjectUrl); } catch {}
      pendingTrimObjectUrl = null;
    }
  }

  function updateWaTrimUI() {
    const item = composerItems[composerActiveIdx];
    if (!item || item.kind !== "video") return;
    const dur = Math.max(0.1, item.duration || 1);
    const leftPct = Math.max(0, Math.min(95, (item.trimStart / dur) * 100));
    const rightPct = Math.max(0, Math.min(95, ((dur - item.trimEnd) / dur) * 100));
    const maskL = document.getElementById("wa-trim-mask-left");
    const maskR = document.getElementById("wa-trim-mask-right");
    const win = document.getElementById("wa-trim-window");
    if (maskL) maskL.style.width = `${leftPct}%`;
    if (maskR) maskR.style.width = `${rightPct}%`;
    if (win) { win.style.left = `${leftPct}%`; win.style.right = `${rightPct}%`; }

    const selDur = Math.max(0.5, item.trimEnd - item.trimStart);
    const estMb = ((item.file.size * (selDur / dur)) / (1024 * 1024)).toFixed(1);
    const pill = document.getElementById("wa-trim-info-pill");
    if (pill) pill.textContent = `${fmtSecTime(selDur)} • ${estMb} MB`;
  }

  function extractFilmstripFrames(videoUrl, duration) {
    const framesEl = document.getElementById("wa-trim-frames");
    if (!framesEl) return;
    framesEl.innerHTML = "";
    const count = 8;
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = videoUrl;
    const c = document.createElement("canvas");
    c.width = 96;
    c.height = 64;
    const ctx = c.getContext("2d");
    let idx = 0;

    const captureNext = () => {
      if (idx >= count || !composerItems.length) {
        v.removeAttribute("src");
        v.load();
        return;
      }
      const t = Math.min(Math.max(0.05, (duration * idx) / count), Math.max(0.1, duration - 0.1));
      v.currentTime = t;
    };
    v.onseeked = () => {
      try {
        ctx.drawImage(v, 0, 0, c.width, c.height);
        const img = document.createElement("img");
        img.src = c.toDataURL("image/jpeg", 0.55);
        framesEl.appendChild(img);
      } catch {}
      idx++;
      captureNext();
    };
    v.onloadeddata = () => captureNext();
  }

  function drawPhotoEditorCanvas(item) {
    const canvas = document.getElementById("wa-mc-photo-canvas");
    if (!canvas || !item || !item.imgEl) return;
    const img = item.imgEl;
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    const ratio = CROP_RATIOS[item.cropIdx || 0]?.ratio || null;

    let sx = 0, sy = 0, sw = iw, sh = ih;
    if (ratio) {
      if (iw / ih > ratio) {
        sw = ih * ratio;
        sx = (iw - sw) / 2;
      } else {
        sh = iw / ratio;
        sy = (ih - sh) / 2;
      }
    }

    const maxPreview = 900;
    let cw = sw, ch = sh;
    if (cw > maxPreview || ch > maxPreview) {
      if (cw >= ch) { ch = Math.round((ch * maxPreview) / cw); cw = maxPreview; }
      else { cw = Math.round((cw * maxPreview) / ch); ch = maxPreview; }
    }
    canvas.width = Math.max(1, Math.round(cw));
    canvas.height = Math.max(1, Math.round(ch));
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);

    // Render draggable DOM overlays synced to this photo
    renderComposerOverlays(item);
  }

  function renderComposerOverlays(item) {
    const layer = document.getElementById("wa-mc-overlay-layer");
    if (!layer) return;
    layer.innerHTML = "";
    if (!item || item.kind !== "image") return;

    const makeDraggable = (el, obj) => {
      let dragging = false;
      const moveAt = (clientX, clientY) => {
        const rect = layer.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        obj.x = Math.max(0.08, Math.min(0.92, (clientX - rect.left) / rect.width));
        obj.y = Math.max(0.08, Math.min(0.92, (clientY - rect.top) / rect.height));
        el.style.left = `${obj.x * 100}%`;
        el.style.top = `${obj.y * 100}%`;
      };
      el.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        dragging = true;
        el.setPointerCapture?.(e.pointerId);
      });
      el.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        moveAt(e.clientX, e.clientY);
      });
      el.addEventListener("pointerup", () => { dragging = false; });
    };

    (item.texts || []).forEach((t) => {
      const el = document.createElement("div");
      el.className = "wa-drag-overlay-item";
      el.style.left = `${t.x * 100}%`;
      el.style.top = `${t.y * 100}%`;
      el.style.color = t.color || "#ffffff";
      el.style.fontSize = "1.35rem";
      el.textContent = t.text;
      makeDraggable(el, t);
      layer.appendChild(el);
    });

    (item.stickers || []).forEach((st) => {
      const el = document.createElement("div");
      el.className = "wa-drag-overlay-item";
      el.style.left = `${st.x * 100}%`;
      el.style.top = `${st.y * 100}%`;
      el.style.fontSize = "2.6rem";
      el.textContent = st.emoji;
      makeDraggable(el, st);
      layer.appendChild(el);
    });
  }

  function bakeEditedPhotoFile(item, quality = "high") {
    const hasEdits = (item.cropIdx || 0) > 0 || (item.texts && item.texts.length > 0) || (item.stickers && item.stickers.length > 0);
    if (!hasEdits) {
      return quality === "standard" ? compressPhotoToStandard(item.file) : Promise.resolve(item.file);
    }
    return new Promise((resolve) => {
      const img = item.imgEl;
      if (!img) return resolve(item.file);
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const ratio = CROP_RATIOS[item.cropIdx || 0]?.ratio || null;
      let sx = 0, sy = 0, sw = iw, sh = ih;
      if (ratio) {
        if (iw / ih > ratio) { sw = ih * ratio; sx = (iw - sw) / 2; }
        else { sh = iw / ratio; sy = (ih - sh) / 2; }
      }
      let outW = sw, outH = sh;
      if (quality === "standard") {
        const maxDim = 1600;
        if (outW > maxDim || outH > maxDim) {
          if (outW >= outH) { outH = Math.round((outH * maxDim) / outW); outW = maxDim; }
          else { outW = Math.round((outW * maxDim) / outH); outH = maxDim; }
        }
      }
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(outW));
      c.height = Math.max(1, Math.round(outH));
      const ctx = c.getContext("2d");
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const textPx = Math.max(24, Math.round(c.width * 0.065));
      (item.texts || []).forEach((t) => {
        ctx.font = `800 ${textPx}px system-ui, -apple-system, sans-serif`;
        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = Math.round(textPx * 0.25);
        ctx.fillStyle = t.color || "#ffffff";
        ctx.fillText(t.text, t.x * c.width, t.y * c.height);
      });
      const stkPx = Math.max(44, Math.round(c.width * 0.13));
      (item.stickers || []).forEach((st) => {
        ctx.shadowBlur = 0;
        ctx.font = `${stkPx}px system-ui, apple color emoji, segoe ui emoji, sans-serif`;
        ctx.fillText(st.emoji, st.x * c.width, st.y * c.height);
      });

      const q = quality === "high" ? 0.95 : 0.80;
      c.toBlob((blob) => {
        if (!blob) return resolve(item.file);
        const baseName = (item.file.name || "photo").replace(/\.[^.]+$/, "");
        resolve(new File([blob], `${baseName}.jpg`, { type: "image/jpeg" }));
      }, "image/jpeg", q);
    });
  }

  function renderComposerActiveItem() {
    const item = composerItems[composerActiveIdx];
    if (!item) return;

    const photoCanvas = document.getElementById("wa-mc-photo-canvas");
    const vidWrap = document.getElementById("wa-mc-video-wrap");
    const vidEl = document.getElementById("mc-trim-video");
    const docCard = document.getElementById("wa-mc-doc-card");
    const trimWrap = document.getElementById("wa-trim-wrap");
    const cropBtn = document.getElementById("wa-mc-crop-btn");
    const stkBtn = document.getElementById("wa-mc-sticker-btn");
    const txtBtn = document.getElementById("wa-mc-text-btn");
    const undoBtn = document.getElementById("wa-mc-undo-btn");
    const playBtn = document.getElementById("wa-mc-play-btn");
    const stickerBadge = document.getElementById("wa-trim-sticker-badge");

    document.getElementById("wa-text-editor-bar")?.classList.add("hidden");
    document.getElementById("wa-sticker-picker-bar")?.classList.add("hidden");

    if (item.kind === "image") {
      vidWrap?.classList.add("hidden");
      if (vidEl) vidEl.pause();
      docCard?.classList.add("hidden");
      trimWrap?.classList.add("hidden");
      photoCanvas?.classList.remove("hidden");
      cropBtn?.classList.remove("hidden");
      stkBtn?.classList.remove("hidden");
      txtBtn?.classList.remove("hidden");
      undoBtn?.classList.remove("hidden");

      if (!item.imgEl) {
        const img = new Image();
        img.onload = () => {
          item.imgEl = img;
          drawPhotoEditorCanvas(item);
        };
        img.src = item.objUrl;
      } else {
        drawPhotoEditorCanvas(item);
      }
    } else if (item.kind === "video") {
      photoCanvas?.classList.add("hidden");
      docCard?.classList.add("hidden");
      cropBtn?.classList.add("hidden");
      stkBtn?.classList.add("hidden");
      txtBtn?.classList.add("hidden");
      undoBtn?.classList.add("hidden");
      document.getElementById("wa-mc-overlay-layer").innerHTML = "";
      vidWrap?.classList.remove("hidden");
      trimWrap?.classList.remove("hidden");
      stickerBadge?.classList.toggle("hidden", pendingMediaMode !== "sticker");

      if (vidEl) {
        vidEl.pause();
        vidEl.src = item.objUrl;
        vidEl.muted = false;
        if (playBtn) playBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
        vidEl.onloadedmetadata = () => {
          const dur = Number.isFinite(vidEl.duration) && vidEl.duration > 0 ? vidEl.duration : 10;
          if (!item.duration) {
            item.duration = dur;
            item.trimStart = 0;
            item.trimEnd = dur;
          }
          updateWaTrimUI();
          extractFilmstripFrames(item.objUrl, dur);
        };
        vidEl.ontimeupdate = () => {
          if (item.trimEnd > 0 && vidEl.currentTime >= item.trimEnd) {
            vidEl.pause();
            vidEl.currentTime = item.trimStart || 0;
            if (playBtn) playBtn.innerHTML = '<i class="fa-solid fa-play"></i>';
          }
        };
      }
    } else {
      photoCanvas?.classList.add("hidden");
      vidWrap?.classList.add("hidden");
      trimWrap?.classList.add("hidden");
      cropBtn?.classList.add("hidden");
      stkBtn?.classList.add("hidden");
      txtBtn?.classList.add("hidden");
      undoBtn?.classList.add("hidden");
      document.getElementById("wa-mc-overlay-layer").innerHTML = "";
      if (docCard) {
        const isAud = item.file.type.startsWith("audio/") || /\.(mp3|m4a|wav|ogg|aac)$/i.test(item.file.name || "");
        const icon = isAud ? "fa-music" : "fa-file-lines";
        const mb = (item.file.size / (1024 * 1024)).toFixed(2);
        docCard.innerHTML = `<i class="fa-solid ${icon}" style="font-size:2.4rem;color:#25d366;display:block;margin-bottom:10px;"></i><div style="font-weight:700;font-size:0.95rem;word-break:break-word;">${escapeHtml(item.file.name)}</div><div class="muted" style="font-size:0.8rem;margin-top:4px;">${mb} MB • Lossless Original</div>`;
        docCard.classList.remove("hidden");
      }
    }

    // Highlight active thumbnail in album strip
    document.querySelectorAll(".wa-album-thumb").forEach((el, i) => {
      el.classList.toggle("active", i === composerActiveIdx);
    });
  }

  function bindMediaCaptionModal() {
    if (window._luminaMediaCapBound) return;
    window._luminaMediaCapBound = true;

    const updateQualityBadge = () => {
      const hdBtn = document.getElementById("wa-mc-hd-btn");
      const qLab = document.getElementById("wa-mc-quality-label");
      const isHigh = pendingMediaQuality === "high";
      hdBtn?.classList.toggle("active", isHigh);
      if (qLab) {
        if (pendingMediaMode === "sticker") {
          qLab.textContent = "Video Sticker (Fast H.264 + Sound)";
        } else if (composerItems.length > 1) {
          qLab.textContent = isHigh ? `Album: High Quality (Original) • ${composerItems.length} items` : `Album: Standard Quality • ${composerItems.length} items`;
        } else {
          qLab.textContent = isHigh ? "High Quality (Original)" : "Standard Quality";
        }
      }
    };

    document.getElementById("wa-mc-hd-btn")?.addEventListener("click", () => {
      pendingMediaQuality = pendingMediaQuality === "high" ? "standard" : "high";
      updateQualityBadge();
      window.LuminaToast?.(pendingMediaQuality === "high" ? "High Quality (Original) selected for all media" : "Standard Quality selected");
    });

    document.getElementById("wa-mc-crop-btn")?.addEventListener("click", () => {
      const item = composerItems[composerActiveIdx];
      if (!item || item.kind !== "image") return;
      item.cropIdx = ((item.cropIdx || 0) + 1) % CROP_RATIOS.length;
      drawPhotoEditorCanvas(item);
      window.LuminaToast?.(`Crop: ${CROP_RATIOS[item.cropIdx].label}`);
    });

    document.getElementById("wa-mc-text-btn")?.addEventListener("click", () => {
      document.getElementById("wa-sticker-picker-bar")?.classList.add("hidden");
      const bar = document.getElementById("wa-text-editor-bar");
      bar?.classList.toggle("hidden");
      if (bar && !bar.classList.contains("hidden")) document.getElementById("wa-text-input")?.focus();
    });

    document.getElementById("wa-text-add-cancel")?.addEventListener("click", () => {
      document.getElementById("wa-text-editor-bar")?.classList.add("hidden");
    });

    document.getElementById("wa-text-add-confirm")?.addEventListener("click", () => {
      const item = composerItems[composerActiveIdx];
      const txt = (document.getElementById("wa-text-input")?.value || "").trim();
      const color = document.getElementById("wa-text-color")?.value || "#ffffff";
      document.getElementById("wa-text-editor-bar")?.classList.add("hidden");
      if (!item || item.kind !== "image" || !txt) return;
      document.getElementById("wa-text-input").value = "";
      item.texts = item.texts || [];
      item.texts.push({ text: txt, color, x: 0.5, y: 0.5 });
      renderComposerOverlays(item);
    });

    document.getElementById("wa-mc-sticker-btn")?.addEventListener("click", () => {
      document.getElementById("wa-text-editor-bar")?.classList.add("hidden");
      const bar = document.getElementById("wa-sticker-picker-bar");
      if (!bar) return;
      if (bar.classList.contains("hidden")) {
        bar.innerHTML = STICKERS.map((em) => `<button type="button" class="sticker-btn" data-add-photo-stk="${em}" style="font-size:1.45rem;padding:4px;">${em}</button>`).join("");
        bar.querySelectorAll("[data-add-photo-stk]").forEach((b) => {
          b.addEventListener("click", () => {
            const item = composerItems[composerActiveIdx];
            bar.classList.add("hidden");
            if (!item || item.kind !== "image") return;
            item.stickers = item.stickers || [];
            item.stickers.push({ emoji: b.dataset.addPhotoStk, x: 0.5, y: 0.5 });
            renderComposerOverlays(item);
          });
        });
        bar.classList.remove("hidden");
      } else {
        bar.classList.add("hidden");
      }
    });

    document.getElementById("wa-mc-undo-btn")?.addEventListener("click", () => {
      const item = composerItems[composerActiveIdx];
      if (!item || item.kind !== "image") return;
      item.cropIdx = 0;
      item.texts = [];
      item.stickers = [];
      drawPhotoEditorCanvas(item);
      window.LuminaToast?.("Edits reset for this photo");
    });

    // Video preview play/pause & mute
    document.getElementById("wa-mc-play-btn")?.addEventListener("click", () => {
      const vid = document.getElementById("mc-trim-video");
      const btn = document.getElementById("wa-mc-play-btn");
      const item = composerItems[composerActiveIdx];
      if (!vid || !item) return;
      if (vid.paused) {
        if (vid.currentTime < (item.trimStart || 0) || vid.currentTime >= (item.trimEnd || vid.duration)) {
          vid.currentTime = item.trimStart || 0;
        }
        vid.play().catch(() => {});
        if (btn) btn.innerHTML = '<i class="fa-solid fa-pause"></i>';
      } else {
        vid.pause();
        if (btn) btn.innerHTML = '<i class="fa-solid fa-play"></i>';
      }
    });

    document.getElementById("wa-trim-mute-btn")?.addEventListener("click", (e) => {
      const vid = document.getElementById("mc-trim-video");
      if (!vid) return;
      vid.muted = !vid.muted;
      e.currentTarget.innerHTML = vid.muted
        ? '<i class="fa-solid fa-volume-xmark"></i>'
        : '<i class="fa-solid fa-volume-high"></i>';
    });

    // WhatsApp Yellow Filmstrip Drag Handles
    const track = document.getElementById("wa-trim-track");
    const bindTrimHandle = (handleId, side) => {
      const h = document.getElementById(handleId);
      if (!h || !track) return;
      let dragging = false;
      h.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        dragging = true;
        h.setPointerCapture?.(e.pointerId);
      });
      h.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const item = composerItems[composerActiveIdx];
        if (!item || item.kind !== "video" || !item.duration) return;
        const rect = track.getBoundingClientRect();
        const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const t = frac * item.duration;
        const vid = document.getElementById("mc-trim-video");
        if (side === "left") {
          item.trimStart = Math.max(0, Math.min(t, item.trimEnd - 0.5));
          if (vid) vid.currentTime = item.trimStart;
        } else {
          item.trimEnd = Math.min(item.duration, Math.max(t, item.trimStart + 0.5));
          if (vid) vid.currentTime = item.trimEnd;
        }
        updateWaTrimUI();
      });
      h.addEventListener("pointerup", () => { dragging = false; });
    };
    bindTrimHandle("wa-trim-handle-left", "left");
    bindTrimHandle("wa-trim-handle-right", "right");

    document.getElementById("close-media-caption-modal")?.addEventListener("click", () => {
      clearMyChatActivity();
      cleanupTrimPreview();
      pendingMediaFiles = [];
      document.getElementById("media-caption-modal")?.classList.add("hidden");
    });

    document.getElementById("mc-send-btn")?.addEventListener("click", async () => {
      const caption = (document.getElementById("mc-caption-input")?.value || "").trim();
      const mode = pendingMediaMode;
      const quality = pendingMediaQuality;
      const lockedRoomId = activeRoomId;
      const itemsSnapshot = [...composerItems];
      document.getElementById("media-caption-modal")?.classList.add("hidden");

      if (!itemsSnapshot.length || !lockedRoomId) {
        cleanupTrimPreview();
        return;
      }

      if (mode === "sticker") {
        const it = itemsSnapshot[0];
        const isTrimmed = it.duration > 0 && (it.trimStart > 0.1 || it.trimEnd < it.duration - 0.1);
        const startSec = isTrimmed ? it.trimStart : 0;
        const endSec = isTrimmed ? it.trimEnd : it.duration || null;
        const fileToSend = it.file;
        cleanupTrimPreview();
        createAndSendSticker(fileToSend, true, startSec, endSec, lockedRoomId);
        return;
      }

      // Bake per-item photo edits (each photo keeps its own crop/text/stickers; global quality applies to ALL!)
      const finalFiles = [];
      let singleStart = null;
      let singleEnd = null;
      for (let i = 0; i < itemsSnapshot.length; i++) {
        const it = itemsSnapshot[i];
        if (it.kind === "image") {
          finalFiles.push(await bakeEditedPhotoFile(it, quality));
        } else {
          finalFiles.push(it.file);
          if (itemsSnapshot.length === 1 && it.kind === "video" && it.duration > 0) {
            if (it.trimStart > 0.2 || it.trimEnd < it.duration - 0.2) {
              singleStart = it.trimStart;
              singleEnd = it.trimEnd;
            }
          }
        }
      }
      cleanupTrimPreview();
      uploadAndSendMediaFiles(finalFiles, caption, {
        quality,
        startSec: singleStart,
        endSec: singleEnd,
        targetRoomId: lockedRoomId,
        alreadyProcessedImages: true
      });
    });

    window._luminaUpdateComposerQualityBadge = updateQualityBadge;
  }

  function openMediaCaptionModal(files, mode = "media") {
    bindMediaCaptionModal();
    cleanupTrimPreview();
    pendingMediaFiles = files;
    pendingMediaMode = mode;
    pendingMediaQuality = "high";

    const isVideoFile = (f) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name || "");
    const isImageFile = (f) => f.type.startsWith("image/");

    composerItems = files.map((f) => ({
      file: f,
      kind: isImageFile(f) ? "image" : (isVideoFile(f) ? "video" : "other"),
      objUrl: URL.createObjectURL(f),
      imgEl: null,
      cropIdx: 0,
      texts: [],
      stickers: [],
      trimStart: 0,
      trimEnd: 0,
      duration: 0
    }));
    composerActiveIdx = 0;

    const capInput = document.getElementById("mc-caption-input");
    const capWrap = document.getElementById("mc-caption-wrap");
    const hdBtn = document.getElementById("wa-mc-hd-btn");
    const strip = document.getElementById("wa-album-strip");

    if (capInput) capInput.value = "";
    capWrap?.classList.toggle("hidden", mode === "sticker");

    const hasPhotoOrVideo = composerItems.some((it) => it.kind === "image" || it.kind === "video");
    hdBtn?.classList.toggle("hidden", mode === "sticker" || !hasPhotoOrVideo);

    if (strip) {
      if (composerItems.length > 1) {
        strip.innerHTML = composerItems.map((it, idx) => `
          <div class="wa-album-thumb ${idx === 0 ? "active" : ""}" data-composer-idx="${idx}">
            ${it.kind === "image"
              ? `<img src="${it.objUrl}" alt="" />`
              : (it.kind === "video"
                ? `<video src="${it.objUrl}#t=0.001" muted playsinline></video>`
                : `<i class="fa-solid fa-file" style="color:#fff;"></i>`)}
          </div>
        `).join("");
        strip.querySelectorAll("[data-composer-idx]").forEach((el) => {
          el.addEventListener("click", () => {
            composerActiveIdx = Number(el.dataset.composerIdx) || 0;
            renderComposerActiveItem();
          });
        });
        strip.classList.remove("hidden");
      } else {
        strip.innerHTML = "";
        strip.classList.add("hidden");
      }
    }

    window._luminaUpdateComposerQualityBadge?.();
    renderComposerActiveItem();
    document.getElementById("media-caption-modal")?.classList.remove("hidden");
    if (mode === "sticker") {
      setMyChatActivity("creating_sticker", 0);
    } else if (composerItems.some((it) => it.kind === "video")) {
      setMyChatActivity("sending_video", 0);
    } else if (composerItems.some((it) => it.kind === "image")) {
      setMyChatActivity("sending_photo", 0);
    } else {
      setMyChatActivity("sending_file", 0);
    }
  }

  async function handleFileAttachment(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length || !activeRoomId) return;
    const me = window.LuminaFirebase.profile;
    if (!isUserAllowedInRoom(rooms[activeRoomId], me?.uid)) return;
    openMediaCaptionModal(files, "media");
  }

  async function uploadAndSendMediaFiles(files, caption = "", options = {}) {
    const lockedRoomId = options.targetRoomId || activeRoomId;
    if (!files.length || !lockedRoomId) return;
    const quality = options.quality || "high";
    const startSec = options.startSec ?? null;
    const endSec = options.endSec ?? null;
    const progressEl = document.getElementById("chat-upload-progress");
    const labelEl = document.getElementById("chat-upload-label");
    progressEl?.classList.remove("hidden");

    const isVideoFile = (f) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name || "");
    const isImageFile = (f) => f.type.startsWith("image/");
    const uploadActivityKind = files.some(isVideoFile)
      ? "sending_video"
      : (files.some(isImageFile) ? "sending_photo" : "sending_file");
    setMyChatActivity(uploadActivityKind, 0, lockedRoomId);

    try {
      const allVisualMedia = files.every((f) => isImageFile(f) || isVideoFile(f));
      if (allVisualMedia && files.length > 1) {
        const uploaded = [];
        const pcts = new Array(files.length).fill(0);
        const updateAlbumPct = () => {
          const avg = Math.round(pcts.reduce((a, b) => a + b, 0) / files.length);
          if (labelEl) labelEl.textContent = `Uploading Album (${files.length} photos • ${quality === "high" ? "High" : "Standard"})... ${avg}%`;
        };
        updateAlbumPct();
        for (let i = 0; i < files.length; i++) {
          const orig = files[i];
          const toSend = (isImageFile(orig) && quality === "standard" && !options.alreadyProcessedImages) ? await compressPhotoToStandard(orig) : orig;
          const url = await uploadFileToR2WithProgress(toSend, "chat_albums", { mode: "raw" }, (p) => {
            pcts[i] = p;
            updateAlbumPct();
          });
          uploaded.push({ url, name: orig.name, type: toSend.type || orig.type });
        }
        sendMessage({
          _targetRoomId: lockedRoomId,
          album: uploaded,
          attachmentUrl: uploaded[0].url,
          attachmentName: `Album (${uploaded.length} items)`,
          attachmentType: "image/album",
          text: caption
        });
      } else {
        for (let i = 0; i < files.length; i++) {
          const orig = files[i];
          const isImg = isImageFile(orig);
          const isVid = isVideoFile(orig);
          const toSend = (isImg && quality === "standard" && !options.alreadyProcessedImages) ? await compressPhotoToStandard(orig) : orig;
          const vidMode = isVid ? (quality === "standard" ? "video_standard" : "video_high") : "raw";
          const useTrim = isVid && files.length === 1;
          if (labelEl) labelEl.textContent = `Uploading ${orig.name} (${i + 1}/${files.length})... 0%`;
          const url = await uploadFileToR2WithProgress(
            toSend,
            "chat_media",
            {
              mode: vidMode,
              startSec: useTrim ? startSec : null,
              endSec: useTrim ? endSec : null
            },
            (pct) => {
              if (labelEl) labelEl.textContent = `Uploading ${orig.name} (${i + 1}/${files.length})... ${pct}%`;
            },
            () => {
              if (isVid && labelEl) labelEl.textContent = `Processing ${orig.name}... 95%`;
            }
          );
          sendMessage({
            _targetRoomId: lockedRoomId,
            attachmentUrl: url,
            attachmentName: orig.name,
            attachmentType: isVid ? "video/mp4" : (toSend.type || orig.type || "application/octet-stream"),
            text: i === 0 ? caption : ""
          });
        }
      }
    } catch {
      addFailedUploadBubble(lockedRoomId, {
        kind: "media",
        files,
        caption,
        quality,
        startSec,
        endSec,
        previewName: files.length > 1 ? `Album (${files.length} files)` : (files[0]?.name || "Media")
      });
    } finally {
      progressEl?.classList.add("hidden");
          clearMyChatActivity(uploadActivityKind, lockedRoomId);
    }
  }

  // ---- UNIVERSAL 16kHz MONO WAV RECORDER (100% Compatible Across iOS Safari, Android & Desktop) ----
  function encodeWavBlob(floatChunks, srcRate, targetRate = 16000) {
    let totalLen = 0;
    floatChunks.forEach((c) => { totalLen += c.length; });
    const merged = new Float32Array(totalLen);
    let offset = 0;
    floatChunks.forEach((c) => { merged.set(c, offset); offset += c.length; });

    // Downsample to 16kHz mono for small, fast-loading voice notes
    const ratio = srcRate / targetRate;
    const newLen = Math.max(1, Math.floor(merged.length / ratio));
    const downsampled = new Int16Array(newLen);
    for (let i = 0; i < newLen; i++) {
      const s = Math.max(-1, Math.min(1, merged[Math.floor(i * ratio)] || 0));
      downsampled[i] = s < 0 ? s * 0x8000 : s * 0x7FFF;
    }

    const buffer = new ArrayBuffer(44 + downsampled.length * 2);
    const view = new DataView(buffer);
    const writeStr = (off, str) => { for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i)); };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + downsampled.length * 2, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeStr(36, "data");
    view.setUint32(40, downsampled.length * 2, true);

    let pos = 44;
    for (let i = 0; i < downsampled.length; i++, pos += 2) {
      view.setInt16(pos, downsampled[i], true);
    }
    const durationSec = newLen / targetRate;
    return { blob: new Blob([view], { type: "audio/wav" }), durationSec };
  }

  async function toggleVoiceRecording() {
    const btn = document.getElementById("chat-voice-btn");
    if (isRecordingWav) {
      isRecordingWav = false;
      btn.classList.remove("recording-pulse");
      try { wavProcessor?.disconnect(); wavSource?.disconnect(); } catch {}
      wavStream?.getTracks().forEach((t) => t.stop());
      const srcRate = wavAudioCtx?.sampleRate || 44100;
      try { await wavAudioCtx?.close(); } catch {}

      if (!wavSamples.length) {
        clearMyChatActivity("recording_voice");
        window.LuminaToast?.("Voice note too short.");
        return;
      }

      const progressEl = document.getElementById("chat-upload-progress");
      const labelEl = document.getElementById("chat-upload-label");
      if (labelEl) labelEl.textContent = "Uploading voice note...";
      progressEl?.classList.remove("hidden");

      const lockedRoomId = activeRoomId;
      try {
        const { blob, durationSec } = encodeWavBlob(wavSamples, srcRate, wavSampleRate);
        wavSamples = [];
        if (!lockedRoomId) return;
        const voiceFile = new File([blob], `voice_${Date.now()}.wav`, { type: "audio/wav" });
        const permanentUrl = await uploadFileToR2(voiceFile, "voice_notes");
        sendMessage({
          _targetRoomId: lockedRoomId,
          audioUrl: permanentUrl,
          audioType: "audio/wav",
          audioDuration: Math.max(1, Math.round(durationSec)),
          text: ""
        });
      } catch {
        window.LuminaToast?.("Voice note upload failed.");
      } finally {
        progressEl?.classList.add("hidden");
        clearMyChatActivity("recording_voice", lockedRoomId);
      }
      return;
    }

    try {
      wavStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      wavAudioCtx = new AudioCtx();
      wavSource = wavAudioCtx.createMediaStreamSource(wavStream);
      wavProcessor = wavAudioCtx.createScriptProcessor(4096, 1, 1);
      wavSamples = [];
      wavProcessor.onaudioprocess = (ev) => {
        if (!isRecordingWav) return;
        const ch = ev.inputBuffer.getChannelData(0);
        wavSamples.push(new Float32Array(ch));
      };
      wavSource.connect(wavProcessor);
      wavProcessor.connect(wavAudioCtx.destination);
      isRecordingWav = true;
      btn.classList.add("recording-pulse");
      setMyChatActivity("recording_voice", 0);
      window.LuminaToast?.("Recording voice note... Tap mic again to send.");
    } catch {
      window.LuminaToast?.("Microphone permission denied.");
    }
  }

  function openProfileByHandle(handle) {
    const user = Object.values(usersDirectory).find(
      (u) => (u.username || "").toLowerCase() === handle.toLowerCase()
    );
    if (user) showProfileModal(user);
    else window.LuminaToast?.(`User @${handle} not found`);
  }

  function openProfileByUid(uid, fallbackUser = null) {
    const user = usersDirectory[uid] || (fallbackUser ? {
      uid,
      name: fallbackUser.name || "Wavely User",
      dp: fallbackUser.dp || "./assets/wavely-logo.png",
      username: fallbackUser.username || "student",
      bio: (fallbackUser.bio && !/A\/L/i.test(fallbackUser.bio)) ? fallbackUser.bio : "Hello, I'm feeling loved on Wavely."
    } : null);
    if (user) showProfileModal(user);
  }

  function showProfileModal(user) {
    if (user && typeof window.LuminaOpenRichProfile === "function") {
      window.LuminaOpenRichProfile(user, activeRoomId);
      return;
    }
    const coverEl = document.getElementById("popup-user-cover");
    const dpEl = document.getElementById("popup-user-dp");
    coverEl.src = user.cover || DEFAULT_COVER;
    dpEl.src = user.dp || "./assets/wavely-logo.png";
    const savedAlias = !user.isRoom ? myContacts?.[user.uid]?.alias : "";
    document.getElementById("popup-user-name").textContent = savedAlias || user.name || "Wavely User";
    const metaParts = [`@${user.username || "student"}`];
    if (!user.isRoom && !user.hidePhone && user.phone) metaParts.push(user.phone);
    if (!user.isRoom && !user.hideEmail && user.email) metaParts.push(user.email);
    
    document.getElementById("popup-user-handle").textContent = metaParts.join(" • ");
    document.getElementById("popup-user-bio").textContent = (user.bio && !/A\/L/i.test(user.bio)) ? user.bio : "Hello, I'm feeling loved on Wavely.";

    coverEl.onclick = () => window.LuminaLightbox?.open(coverEl.src);
    dpEl.onclick = () => window.LuminaLightbox?.open(dpEl.src);

    const dmBtn = document.getElementById("popup-dm-user-btn");
    const isSelfOrRoom = !!user.isRoom || user.uid === window.LuminaFirebase.profile?.uid;
    dmBtn.classList.toggle("hidden", isSelfOrRoom);
    dmBtn.onclick = () => {
      document.getElementById("user-profile-modal").classList.add("hidden");
      openOrCreateDM(user);
    };

    const contactBtn = document.getElementById("popup-add-contact-btn");
    if (contactBtn) {
      contactBtn.classList.toggle("hidden", isSelfOrRoom);
      const isSaved = !!(user.uid && myContacts?.[user.uid]);
      contactBtn.innerHTML = isSaved
        ? `<i class="fa-solid fa-pen"></i> Edit Contact`
        : `<i class="fa-solid fa-address-book"></i> Add to Contacts`;
      contactBtn.onclick = () => {
        bindSaveContactModal();
        openSaveContactModal(user);
      };
    }
    document.getElementById("user-profile-modal").classList.remove("hidden");
  }

  async function openSelfNotesChat() {
    const me = window.LuminaFirebase.profile;
    const selfId = `dm_${me.uid}_self`;
    if (!rooms[selfId]) {
      rooms[selfId] = {
        id: selfId,
        name: "My Notes (You)",
        type: "dm",
        dp: me.dp || "./assets/wavely-logo.png",
        members: [me.uid]
      };
      messagesByRoom[selfId] = [];
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref(`rooms/${selfId}`).set({
          name: "My Notes (You)",
          type: "dm",
          dp: me.dp || "./assets/wavely-logo.png",
          members: { [me.uid]: true },
          createdAt: Date.now()
        }).catch(() => {});
      }
    }
    ensureRoomMessageListener(selfId);
    window.LuminaApp?.switchView("messages");
    openRoom(selfId);
  }

  async function openOrCreateDM(otherUser) {
    const me = window.LuminaFirebase.profile;
    const dmId = ["dm", ...[me.uid, otherUser.uid].sort()].join("_");
    delete deletedRooms[dmId];
    localStorage.setItem(lsKey("lumina_deleted_rooms"), JSON.stringify(deletedRooms));
    const memberNames = { [me.uid]: me.name, [otherUser.uid]: otherUser.name };
    const memberDps = { [me.uid]: me.dp || "./assets/wavely-logo.png", [otherUser.uid]: otherUser.dp || "./assets/wavely-logo.png" };
    if (!rooms[dmId]) {
      rooms[dmId] = {
        id: dmId,
        name: otherUser.name,
        type: "dm",
        dp: otherUser.dp || "./assets/wavely-logo.png",
        members: [me.uid, otherUser.uid],
        memberNames,
        memberDps,
        _draft: true
      };
      messagesByRoom[dmId] = [];
    }
    ensureRoomMessageListener(dmId);
    window.LuminaApp?.switchView("messages");
    openRoom(dmId);
  }

  async function createNewGroup() {
    if (typeof window.WavelyOpenCreateRoom === "function") {
      window.WavelyOpenCreateRoom("group");
      return;
    }
  }

  async function publishRichStatus() {
    const fileInput = document.getElementById("status-media-file");
    const caption = (document.getElementById("status-caption-input")?.value || "").trim();
    const privacy = document.getElementById("status-privacy-select")?.value || "everyone";
    const file = fileInput?.files?.[0];

    if (!caption && !file) {
      window.LuminaToast?.("Add a photo, video, or caption for your status.");
      return;
    }

    const btn = document.getElementById("publish-status-btn");
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Posting...`;

    try {
      let mediaUrl = "";
      let mediaType = "";
      if (file) {
        mediaUrl = await uploadFileToR2(file, "statuses");
        mediaType = file.type;
      }

      const me = window.LuminaFirebase.profile;
      const statusObj = {
        uid: me.uid,
        name: me.name,
        dp: me.dp || "./assets/wavely-logo.png",
        caption,
        mediaUrl,
        mediaType,
        privacy,
        ts: Date.now(),
        views: {}
      };

      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref("statuses").push(statusObj);
      } else {
        statusObj.id = "st_" + Date.now();
        statusesList.unshift(statusObj);
        renderStatusFeed();
      }

      document.getElementById("status-caption-input").value = "";
      if (fileInput) fileInput.value = "";
      document.getElementById("status-composer-modal").classList.add("hidden");
      window.LuminaToast?.("Status posted!");
    } catch {
      window.LuminaToast?.("Could not post status.");
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-paper-plane"></i> Post Status`;
    }
  }

  async function preloadAllStatuses(list) {
    if (!Array.isArray(list) || !list.length) return;
    let cache = null;
    try {
      if ("caches" in window) cache = await caches.open("lumina-status-cache-v1");
    } catch {}
    for (const s of list) {
      const url = s.mediaUrl;
      if (!url || statusPreloadCache.has(url)) continue;
      statusPreloadCache.set(url, { status: "loading", blobUrl: null });
      (async () => {
        try {
          if (cache) {
            let res = await cache.match(url);
            if (!res) {
              res = await fetch(url, { mode: "cors" });
              if (res.ok) await cache.put(url, res.clone()).catch(() => {});
            }
            if (res && res.ok) {
              const blob = await res.blob();
              const blobUrl = URL.createObjectURL(blob);
              statusPreloadCache.set(url, { status: "ready", blobUrl });
              return;
            }
          }
          // Fallback preload for non-CORS media
          if (s.mediaType?.startsWith("video/")) {
            const v = document.createElement("video");
            v.preload = "auto";
            v.muted = true;
            v.src = url;
            v.load();
          } else {
            const img = new Image();
            img.src = url;
          }
          statusPreloadCache.set(url, { status: "warm", blobUrl: null });
        } catch {
          statusPreloadCache.set(url, { status: "error", blobUrl: null });
        }
      })();
    }
  }

  function formatRelativeAgo(ts) {
    const diff = Math.max(0, Date.now() - (ts || Date.now()));
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return "Just now";
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    return `${hrs}h ago`;
  }

  function renderStatusFeed() {
    const me = window.LuminaFirebase.profile;
    const myUid = me?.uid;
    const myBox = document.getElementById("wa-my-status-row");
    const box = document.getElementById("status-list-container");
    const recentLbl = document.getElementById("wa-recent-label");
    if (!box) return;

    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    const _hiddenStatusUids = getHiddenUserUidsSet();
    const valid = statusesList.filter((s) => (s.ts || 0) > cutoff && !_hiddenStatusUids.has(s.uid));

    // Group statuses by user
    const byUser = {};
    valid.forEach((s) => {
      (byUser[s.uid] = byUser[s.uid] || []).push(s);
    });
    Object.values(byUser).forEach((arr) => arr.sort((a, b) => (a.ts || 0) - (b.ts || 0)));

    const myStatuses = myUid ? (byUser[myUid] || []) : [];
    if (myBox) {
      const latestMy = myStatuses[myStatuses.length - 1];
      const totalViews = latestMy ? Object.keys(latestMy.views || {}).length : 0;
      const myRing = myStatuses.length ? "ring-unseen" : "";
      myBox.innerHTML = `
        <div class="wa-status-row" id="wa-my-status-tap">
          <div class="wa-status-avatar-wrap ${myRing}">
            <img src="${me?.dp || "./assets/wavely-logo.png"}" alt="" />
            ${!myStatuses.length ? '<span class="wa-my-plus-badge">+</span>' : ""}
          </div>
          <div class="wa-status-info">
            <div class="wa-status-name">${myStatuses.length ? "My status" : "Add status"}</div>
            <div class="wa-status-sub">${myStatuses.length ? `${formatRelativeAgo(latestMy.ts)} • ${totalViews} views • ${myStatuses.length} update(s)` : "Disappears after 24 hours"}</div>
          </div>
          <div class="wa-status-quick-btns">
            <button type="button" class="icon-btn sm" id="wa-quick-cam-status" title="Photo / Video Status"><i class="fa-solid fa-camera"></i></button>
            <button type="button" class="icon-btn sm" id="wa-quick-text-status" title="Text Status"><i class="fa-solid fa-pen"></i></button>
          </div>
        </div>
      `;
      document.getElementById("wa-my-status-tap")?.addEventListener("click", () => {
        if (myStatuses.length) openUserStatusQueue(myStatuses, [myStatuses], 0);
        else document.getElementById("status-composer-modal")?.classList.remove("hidden");
      });
      document.getElementById("wa-quick-cam-status")?.addEventListener("click", (e) => {
        e.stopPropagation();
        document.getElementById("status-composer-modal")?.classList.remove("hidden");
        setTimeout(() => document.getElementById("status-media-file")?.click(), 80);
      });
      document.getElementById("wa-quick-text-status")?.addEventListener("click", (e) => {
        e.stopPropagation();
        document.getElementById("status-composer-modal")?.classList.remove("hidden");
        setTimeout(() => document.getElementById("status-caption-input")?.focus(), 80);
      });
    }

    const otherGroups = Object.entries(byUser)
      .filter(([uid]) => uid !== myUid)
      .map(([uid, arr]) => {
        const allSeen = arr.every((s) => myUid && s.views && s.views[myUid]);
        return { uid, arr, latest: arr[arr.length - 1], allSeen };
      })
      .sort((a, b) => {
        if (a.allSeen !== b.allSeen) return a.allSeen ? 1 : -1;
        return (b.latest.ts || 0) - (a.latest.ts || 0);
      });

    if (recentLbl) recentLbl.classList.toggle("hidden", !otherGroups.length);

    if (!otherGroups.length) {
      box.innerHTML = `<div class="muted" style="text-align:center;padding:22px 10px;font-size:0.84rem;">No recent status updates from others yet.</div>`;
      return;
    }

    box.innerHTML = otherGroups.map(({ uid, arr, latest, allSeen }) => {
      const dispName = getContactDisplayName(uid, latest.name || "Wavely User");
      return `
        <div class="wa-status-row" data-open-user-status="${uid}">
          <div class="wa-status-avatar-wrap ${allSeen ? "ring-seen" : "ring-unseen"}">
            <img src="${latest.dp || "./assets/wavely-logo.png"}" alt="" />
          </div>
          <div class="wa-status-info">
            <div class="wa-status-name">${escapeHtml(dispName)}</div>
            <div class="wa-status-sub">${formatRelativeAgo(latest.ts)}${arr.length > 1 ? ` • ${arr.length} updates` : ""}${allSeen ? " • Viewed" : ""}</div>
          </div>
        </div>
      `;
    }).join("");

    const allOtherQueues = otherGroups.map((g) => g.arr);
    box.querySelectorAll("[data-open-user-status]").forEach((row) => {
      row.addEventListener("click", () => {
        const uid = row.dataset.openUserStatus;
        const gIdx = otherGroups.findIndex((g) => g.uid === uid);
        const grp = byUser[uid];
        if (grp && grp.length) openUserStatusQueue(grp, allOtherQueues, gIdx >= 0 ? gIdx : 0);
      });
    });
  }

  let statusManuallyPaused = false;
  let statusGestureHudTimer = null;
  let activeStatusGroups = [];
  let activeStatusGroupIdx = 0;

  function showAllStatusesViewedPopup() {
    try {
      document.getElementById("sv-all-viewed-popup")?.remove();
      const pop = document.createElement("div");
      pop.id = "sv-all-viewed-popup";
      pop.className = "sv-all-viewed-popup";
      pop.innerHTML = '<i class="fa-solid fa-circle-check"></i><span>All statuses viewed</span>';
      document.body.appendChild(pop);
      requestAnimationFrame(() => pop.classList.add("show"));
      setTimeout(() => {
        pop.classList.remove("show");
        setTimeout(() => pop.remove(), 250);
      }, 2200);
    } catch {}
  }

  function formatStatusSeconds(sec) {
    const s = Math.max(0, Math.floor(Number(sec) || 0));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, "0")}`;
  }

  function formatStatusViewTime(ts) {
    if (!ts) return "Viewed";
    const d = new Date(ts);
    const now = new Date();
    const timeStr = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    if (d.toDateString() === now.toDateString()) return `Today, ${timeStr}`;
    if (d.toDateString() === yest.toDateString()) return `Yesterday, ${timeStr}`;
    const dm = d.toLocaleDateString([], { month: "short", day: "numeric" });
    return `${dm}, ${timeStr}`;
  }

  function showStatusGestureHud(htmlText, autoHideMs = 0) {
    const hud = document.getElementById("sv-gesture-hud");
    if (!hud) return;
    if (statusGestureHudTimer) {
      clearTimeout(statusGestureHudTimer);
      statusGestureHudTimer = null;
    }
    hud.innerHTML = htmlText;
    hud.classList.remove("hidden");
    if (autoHideMs > 0) {
      statusGestureHudTimer = setTimeout(() => {
        hud.classList.add("hidden");
      }, autoHideMs);
    }
  }

  function hideStatusGestureHud() {
    if (statusGestureHudTimer) {
      clearTimeout(statusGestureHudTimer);
      statusGestureHudTimer = null;
    }
    document.getElementById("sv-gesture-hud")?.classList.add("hidden");
  }

  function pauseStatusPlayback() {
    statusManuallyPaused = true;
    const vid = document.getElementById("sv-active-video");
    if (vid && !vid.paused) {
      try { vid.pause(); } catch {}
    }
  }

  function resumeStatusPlayback() {
    statusManuallyPaused = false;
    const guideOpen = !document.getElementById("sv-gesture-guide")?.classList.contains("hidden");
    const fwdOpen = !document.getElementById("forward-modal")?.classList.contains("hidden");
    const viewsOpen = !document.getElementById("sv-views-section")?.classList.contains("hidden");
    if (guideOpen || fwdOpen || viewsOpen || document.activeElement?.id === "sv-reply-input" || statusVoiceRecorder) return;
    const vid = document.getElementById("sv-active-video");
    if (vid && vid.paused && !vid.ended) {
      try { vid.play().catch(() => {}); } catch {}
    }
  }

  function isStatusPaused() {
    const guideOpen = !document.getElementById("sv-gesture-guide")?.classList.contains("hidden");
    const fwdOpen = !document.getElementById("forward-modal")?.classList.contains("hidden");
    const viewsOpen = !document.getElementById("sv-views-section")?.classList.contains("hidden");
    return statusManuallyPaused || guideOpen || fwdOpen || viewsOpen || document.activeElement?.id === "sv-reply-input" || !!statusVoiceRecorder;
  }

  function goPrevStatus() {
    if (activeStatusIdx > 0) {
      activeStatusIdx -= 1;
      openStatusViewer(activeStatusQueue[activeStatusIdx].id);
    } else if (activeStatusGroupIdx > 0 && activeStatusGroups[activeStatusGroupIdx - 1]?.length) {
      activeStatusGroupIdx -= 1;
      activeStatusQueue = activeStatusGroups[activeStatusGroupIdx];
      activeStatusIdx = activeStatusQueue.length - 1;
      openStatusViewer(activeStatusQueue[activeStatusIdx].id);
    }
  }

  let statusAdvanceGuard = false;
  function goNextStatus() {
    if (statusAdvanceGuard || !activeStatusId) return;
    statusAdvanceGuard = true;
    setTimeout(() => { statusAdvanceGuard = false; }, 220);
    if (activeStatusIdx + 1 < activeStatusQueue.length) {
      activeStatusIdx += 1;
      openStatusViewer(activeStatusQueue[activeStatusIdx].id);
    } else if (activeStatusGroupIdx + 1 < activeStatusGroups.length && activeStatusGroups[activeStatusGroupIdx + 1]?.length) {
      activeStatusGroupIdx += 1;
      activeStatusQueue = activeStatusGroups[activeStatusGroupIdx];
      activeStatusIdx = 0;
      openStatusViewer(activeStatusQueue[activeStatusIdx].id);
    } else {
      closeStatusViewerClean();
    }
  }

  function goNextUserStatus() {
    if (activeStatusGroupIdx + 1 < activeStatusGroups.length && activeStatusGroups[activeStatusGroupIdx + 1]?.length) {
      activeStatusGroupIdx += 1;
      activeStatusQueue = activeStatusGroups[activeStatusGroupIdx];
      activeStatusIdx = 0;
      openStatusViewer(activeStatusQueue[activeStatusIdx].id);
    } else {
      closeStatusViewerClean();
      showAllStatusesViewedPopup();
    }
  }

  function goPrevUserStatus() {
    if (activeStatusGroupIdx > 0 && activeStatusGroups[activeStatusGroupIdx - 1]?.length) {
      activeStatusGroupIdx -= 1;
      activeStatusQueue = activeStatusGroups[activeStatusGroupIdx];
      activeStatusIdx = 0;
      openStatusViewer(activeStatusQueue[activeStatusIdx].id);
    }
  }

  function stopStatusProgress() {
    if (statusProgressTimer) {
      clearInterval(statusProgressTimer);
      statusProgressTimer = null;
    }
  }

  function closeStatusViewerClean() {
    stopStatusProgress();
    stopAllStatusMedia();
    hideStatusGestureHud();
    statusManuallyPaused = false;
    activeStatusId = null;
    activeStatusQueue = [];
    activeStatusGroups = [];
    activeStatusGroupIdx = 0;
    const modal = document.getElementById("status-viewer-modal");
    if (modal) {
      modal.style.transform = "";
      modal.style.opacity = "";
      modal.classList.add("hidden");
    }
    document.getElementById("sv-views-section")?.classList.add("hidden");
    document.getElementById("sv-gesture-guide")?.classList.add("hidden");
    document.body.classList.remove("status-viewer-open");
  }

  function openStatusGestureGuide() {
    const guide = document.getElementById("sv-gesture-guide");
    if (!guide) return;
    pauseStatusPlayback();
    guide.classList.remove("hidden");
  }

  function dismissStatusGestureGuide() {
    try { localStorage.setItem("lumina_status_gestures_seen_v1", "1"); } catch {}
    document.getElementById("sv-gesture-guide")?.classList.add("hidden");
    resumeStatusPlayback();
  }

  function bindStatusViewerControls() {
    if (window._luminaWaSvBound) return;
    window._luminaWaSvBound = true;
    document.getElementById("close-status-viewer")?.addEventListener("click", closeStatusViewerClean);
    document.getElementById("sv-tap-prev")?.addEventListener("click", goPrevStatus);
    document.getElementById("sv-tap-next")?.addEventListener("click", goNextStatus);
    document.getElementById("sv-help-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openStatusGestureGuide();
    });
    document.getElementById("sv-guide-dismiss-btn")?.addEventListener("click", dismissStatusGestureGuide);
    document.getElementById("sv-gesture-guide")?.addEventListener("click", (e) => {
      if (e.target.id === "sv-gesture-guide") dismissStatusGestureGuide();
    });

    // Forward Status button
    document.getElementById("sv-forward-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      const s = statusesList.find((x) => x.id === activeStatusId);
      if (!s) return;
      pauseStatusPlayback();
      const isVid = !!(s.mediaUrl && s.mediaType?.startsWith("video/"));
      openForwardModal({
        text: s.caption || (s.mediaUrl ? "" : "Status Update"),
        attachmentUrl: s.mediaUrl || null,
        attachmentType: s.mediaType || null,
        attachmentName: s.mediaUrl ? (isVid ? "Status Video.mp4" : "Status Photo.jpg") : null,
        forwarded: true
      });
    });

    // Reply bar pause/resume + Enter to send
    const replyInput = document.getElementById("sv-reply-input");
    if (replyInput) {
      replyInput.addEventListener("focus", () => { statusManuallyPaused = true; pauseStatusPlayback(); });
      replyInput.addEventListener("input", () => { statusManuallyPaused = true; pauseStatusPlayback(); });
      replyInput.addEventListener("blur", () => { statusManuallyPaused = false; setTimeout(resumeStatusPlayback, 150); });
    }

    document.getElementById("sv-views-toggle-btn")?.addEventListener("click", () => {
      const drawer = document.getElementById("sv-views-section");
      if (!drawer) return;
      drawer.classList.toggle("hidden");
      if (!drawer.classList.contains("hidden")) pauseStatusPlayback();
      else resumeStatusPlayback();
    });
    document.getElementById("sv-delete-btn")?.addEventListener("click", async () => {
      if (!activeStatusId) return;
      const delId = activeStatusId;
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        await window.LuminaFirebase.db.ref(`statuses/${delId}`).remove().catch(() => {});
      }
      statusesList = statusesList.filter((x) => x.id !== delId);
      window.LuminaToast?.("Status deleted");
      closeStatusViewerClean();
      renderStatusFeed();
    });
    document.getElementById("sv-reply-voice-btn")?.addEventListener("click", toggleStatusVoiceReply);

    // Unified Touch + Pointer Gesture Controller on #sv-stage
    const stage = document.getElementById("sv-stage");
    const modal = document.getElementById("status-viewer-modal");
    if (stage) {
      let g = null;

      const clearHoldTimer = () => {
        if (g?.holdTimer) {
          clearTimeout(g.holdTimer);
          g.holdTimer = null;
        }
      };

      const startGesture = (clientX, clientY) => {
        if (!activeStatusId) return;
        const rect = stage.getBoundingClientRect();
        const xRatio = rect.width ? (clientX - rect.left) / rect.width : 0.5;
        const vid = document.getElementById("sv-active-video");
        g = {
          startX: clientX,
          startY: clientY,
          lastX: clientX,
          lastY: clientY,
          startTime: Date.now(),
          stageWidth: rect.width || window.innerWidth || 360,
          xRatio,
          zone: xRatio < 0.30 ? "left" : (xRatio > 0.70 ? "right" : "center"),
          mode: "pending", // pending | pause | speed2x | scrub | swipedown | swipeup
          vidStartTime: vid ? (vid.currentTime || 0) : 0,
          vidWasPaused: vid ? vid.paused : false,
          holdTimer: null
        };

        g.holdTimer = setTimeout(() => {
          if (!g || g.mode !== "pending") return;
          const activeVid = document.getElementById("sv-active-video");
          if (g.zone === "center") {
            g.mode = "pause";
            pauseStatusPlayback();
            showStatusGestureHud('<i class="fa-solid fa-pause"></i> Paused');
          } else if (g.zone === "right") {
            if (activeVid) {
              g.mode = "speed2x";
              try {
                activeVid.playbackRate = 2.0;
                if (activeVid.paused) activeVid.play().catch(() => {});
              } catch {}
              showStatusGestureHud('<i class="fa-solid fa-forward"></i> 2x Speed');
            } else {
              g.mode = "pause";
              pauseStatusPlayback();
              showStatusGestureHud('<i class="fa-solid fa-pause"></i> Paused');
            }
          } else if (g.zone === "left") {
            if (activeVid && activeVid.duration) {
              g.mode = "scrub";
              g.vidStartTime = activeVid.currentTime || 0;
              pauseStatusPlayback();
              showStatusGestureHud(`<i class="fa-solid fa-arrows-left-right"></i> ${formatStatusSeconds(activeVid.currentTime)} / ${formatStatusSeconds(activeVid.duration)}`);
            } else {
              g.mode = "pause";
              pauseStatusPlayback();
              showStatusGestureHud('<i class="fa-solid fa-pause"></i> Paused');
            }
          }
        }, 180);
      };

      const moveGesture = (clientX, clientY) => {
        if (!g) return;
        g.lastX = clientX;
        g.lastY = clientY;
        const dx = clientX - g.startX;
        const dy = clientY - g.startY;
        const absX = Math.abs(dx);
        const absY = Math.abs(dy);
        const activeVid = document.getElementById("sv-active-video");

        // Left-zone video scrub (active once left-edge hold enters scrub mode)
        if (g.mode === "scrub" && activeVid && activeVid.duration) {
          const scrubSpan = Math.max(activeVid.duration, 10);
          const deltaSec = (dx / Math.max(g.stageWidth * 0.75, 160)) * scrubSpan;
          const nextTime = Math.max(0, Math.min(activeVid.duration - 0.05, g.vidStartTime + deltaSec));
          try { activeVid.currentTime = nextTime; } catch {}
          const curFill = document.getElementById(`sv-seg-fill-${activeStatusIdx}`);
          if (curFill && activeVid.duration) {
            curFill.style.width = `${Math.min(100, (nextTime / activeVid.duration) * 100)}%`;
          }
          const icon = dx >= 0 ? '<i class="fa-solid fa-forward"></i>' : '<i class="fa-solid fa-backward"></i>';
          showStatusGestureHud(`${icon} ${formatStatusSeconds(nextTime)} / ${formatStatusSeconds(activeVid.duration)}`);
          return;
        }

        // Quick horizontal swipe -> switch to next/previous person's status
        if (g.mode === "pending" && absX > 26 && absX > absY * 1.25) {
          clearHoldTimer();
          g.mode = "swipeh";
        }
        if (g.mode === "swipeh" && modal) {
          modal.style.transition = "none";
          modal.style.transform = `translateX(${dx * 0.35}px)`;
          return;
        }

        // Vertical swipe detection (down to close, up to reply/views)
        if (g.mode === "pending" && absY > 18 && absY > absX * 1.2) {
          clearHoldTimer();
          g.mode = dy > 0 ? "swipedown" : "swipeup";
        }
        if (g.mode === "swipedown" && modal) {
          const offset = Math.max(0, dy);
          modal.style.transition = "none";
          modal.style.transform = `translateY(${offset}px)`;
          modal.style.opacity = String(Math.max(0.35, 1 - offset / 420));
        }
      };

      const endGesture = () => {
        if (!g) return;
        clearHoldTimer();
        const dx = g.lastX - g.startX;
        const dy = g.lastY - g.startY;
        const elapsed = Date.now() - g.startTime;
        const mode = g.mode;
        const xRatio = g.xRatio;
        g = null;

        if (modal) {
          modal.style.transition = "";
          modal.style.transform = "";
          modal.style.opacity = "";
        }

        if (mode === "swipeh") {
          if (dx < -55) {
            goNextUserStatus();
          } else if (dx > 55) {
            goPrevUserStatus();
          }
          return;
        }

        if (mode === "swipedown") {
          if (dy > 75) {
            closeStatusViewerClean();
          }
          return;
        }

        if (mode === "swipeup") {
          if (dy < -55) {
            const s = statusesList.find((x) => x.id === activeStatusId);
            const me = window.LuminaFirebase.profile;
            const isMine = !!(s && me && s.uid === me.uid);
            if (isMine) {
              const drawer = document.getElementById("sv-views-section");
              if (drawer) {
                drawer.classList.remove("hidden");
                pauseStatusPlayback();
              }
            } else {
              const inp = document.getElementById("sv-reply-input");
              if (inp) {
                pauseStatusPlayback();
                inp.focus();
              }
            }
          }
          return;
        }

        if (mode === "speed2x") {
          const activeVid = document.getElementById("sv-active-video");
          if (activeVid) {
            try { activeVid.playbackRate = 1.0; } catch {}
          }
          hideStatusGestureHud();
          return;
        }

        if (mode === "pause" || mode === "scrub") {
          hideStatusGestureHud();
          resumeStatusPlayback();
          return;
        }

        // Short tap -> Previous / Next status
        if (elapsed < 260 && Math.abs(dx) < 16 && Math.abs(dy) < 16) {
          if (xRatio < 0.35) goPrevStatus();
          else goNextStatus();
        }
      };

      stage.addEventListener("touchstart", (e) => {
        if (e.touches.length !== 1) return;
        startGesture(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      stage.addEventListener("touchmove", (e) => {
        if (!g || e.touches.length !== 1) return;
        moveGesture(e.touches[0].clientX, e.touches[0].clientY);
      }, { passive: true });
      stage.addEventListener("touchend", endGesture, { passive: true });
      stage.addEventListener("touchcancel", endGesture, { passive: true });

      // Mouse fallback for desktop testing
      let mouseDown = false;
      stage.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        mouseDown = true;
        startGesture(e.clientX, e.clientY);
      });
      window.addEventListener("mousemove", (e) => {
        if (!mouseDown) return;
        moveGesture(e.clientX, e.clientY);
      });
      window.addEventListener("mouseup", () => {
        if (!mouseDown) return;
        mouseDown = false;
        endGesture();
      });
    }
  }

  function openUserStatusQueue(queue, allGroups = null, groupIdx = 0) {
    bindStatusViewerControls();
    activeStatusGroups = Array.isArray(allGroups) && allGroups.length ? allGroups : [queue];
    activeStatusGroupIdx = Math.max(0, Math.min(groupIdx || 0, activeStatusGroups.length - 1));
    activeStatusQueue = activeStatusGroups[activeStatusGroupIdx] || queue;
    activeStatusIdx = 0;
    openStatusViewer(activeStatusQueue[0].id);
  }

  function openStatusViewer(statusId) {
    bindStatusViewerControls();
    stopAllChatMedia();
    activeStatusId = statusId;
    const s = statusesList.find((x) => x.id === statusId);
    if (!s) return;
    if (!activeStatusQueue.length || !activeStatusQueue.some((x) => x.id === statusId)) {
      activeStatusQueue = [s];
      activeStatusIdx = 0;
    }

    const me = window.LuminaFirebase.profile;
    if (me && s.uid !== me.uid) {
      try {
        const vk = lsKey("wavely_viewed_statuses");
        const vMap = JSON.parse(localStorage.getItem(vk) || "{}");
        vMap[statusId] = true;
        localStorage.setItem(vk, JSON.stringify(vMap));
      } catch (_) {}
      s.views = s.views || {};
      s.views[me.uid] = { name: me.name, dp: me.dp || "./assets/wavely-logo.png", ts: Date.now() };
      renderChatList();
      if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
        window.LuminaFirebase.db.ref(`statuses/${statusId}/views/${me.uid}`).set({
          name: me.name,
          dp: me.dp || "./assets/wavely-logo.png",
          ts: Date.now()
        }).catch(() => {});
      }
    }

    document.body.classList.add("status-viewer-open");
    document.getElementById("status-viewer-modal").classList.remove("hidden");
    updateOpenStatusViewer();

    // First-time status gesture preview guide
    let seenGuide = false;
    try { seenGuide = localStorage.getItem("lumina_status_gestures_seen_v1") === "1"; } catch {}
    if (!seenGuide) {
      openStatusGestureGuide();
    }
  }

  function updateOpenStatusViewer() {
    const s = statusesList.find((x) => x.id === activeStatusId);
    if (!s) return;
    stopStatusProgress();
    stopAllStatusMedia();
    hideStatusGestureHud();
    statusManuallyPaused = false;

    const me = window.LuminaFirebase.profile;
    const isMine = !!(me && s.uid === me.uid);

    // Segmented progress bars
    const barWrap = document.getElementById("sv-progress-bars");
    if (barWrap) {
      barWrap.innerHTML = activeStatusQueue.map((_, idx) => `
        <div class="wa-sv-seg ${idx < activeStatusIdx ? "done" : ""}">
          <div class="wa-sv-seg-fill" id="sv-seg-fill-${idx}"></div>
        </div>
      `).join("");
    }

    document.getElementById("sv-dp").src = s.dp || "./assets/wavely-logo.png";
    document.getElementById("sv-name").textContent = isMine ? "My status" : getContactDisplayName(s.uid, s.name || "Wavely User");
    document.getElementById("sv-time").textContent = formatRelativeAgo(s.ts);
    document.getElementById("sv-delete-btn")?.classList.toggle("hidden", !isMine);
    document.getElementById("sv-views-trigger-wrap")?.classList.toggle("hidden", !isMine);
    document.getElementById("sv-reply-bar")?.classList.toggle("hidden", isMine);
    document.getElementById("sv-swipe-up-hint")?.classList.toggle("hidden", isMine);
    document.getElementById("sv-views-section")?.classList.add("hidden");

    const mediaBox = document.getElementById("sv-media-box");
    const capEl = document.getElementById("sv-caption");
    const isVideo = !!(s.mediaUrl && s.mediaType?.startsWith("video/"));
    if (s.mediaUrl) {
      const cached = statusPreloadCache.get(s.mediaUrl);
      const srcToUse = cached?.blobUrl || s.mediaUrl;
      if (isVideo) {
        mediaBox.innerHTML = `
          <div class="sv-loading-spinner" id="sv-video-loader"><i class="fa-solid fa-spinner fa-spin"></i></div>
          <video autoplay playsinline webkit-playsinline preload="auto" id="sv-active-video" src="${srcToUse}"></video>
        `;
        const vEl = document.getElementById("sv-active-video");
        const loader = document.getElementById("sv-video-loader");
        if (vEl && loader) {
          const hideLoader = () => loader.classList.add("hidden");
          vEl.addEventListener("canplay", hideLoader, { once: true });
          vEl.addEventListener("playing", hideLoader, { once: true });
          vEl.addEventListener("loadeddata", hideLoader, { once: true });
          vEl.addEventListener("waiting", () => loader.classList.remove("hidden"));
          if (vEl.readyState >= 2) hideLoader();
        }
      } else {
        mediaBox.innerHTML = `<img src="${srcToUse}" alt="Status" />`;
      }
      if (capEl) {
        capEl.textContent = s.caption || "";
        capEl.classList.toggle("hidden", !s.caption);
      }
    } else {
      mediaBox.innerHTML = `<div class="wa-sv-text-canvas">${escapeHtml(s.caption || "")}</div>`;
      if (capEl) capEl.classList.add("hidden");
    }

    // Status Viewers List with Name + Exact View Time + Clickable Profile
    const viewerEntries = Object.entries(s.views || {}).sort((a, b) => (b[1]?.ts || 0) - (a[1]?.ts || 0));
    document.getElementById("sv-views-count").textContent = String(viewerEntries.length);
    const viewsListEl = document.getElementById("sv-views-list");
    if (viewsListEl) {
      viewsListEl.innerHTML = viewerEntries.length
        ? viewerEntries.map(([uid, v]) => {
            const dispName = getContactDisplayName(uid, v?.name || "Wavely User");
            const viewTime = formatStatusViewTime(v?.ts);
            const dp = v?.dp || usersDirectory[uid]?.dp || "./assets/wavely-logo.png";
            return `
              <button type="button" class="sv-viewer-row" data-sv-viewer-uid="${escapeHtml(uid)}">
                <img src="${escapeHtml(dp)}" alt="" />
                <div class="sv-viewer-meta">
                  <div class="sv-viewer-name">${escapeHtml(dispName)}</div>
                  <div class="sv-viewer-time">${escapeHtml(viewTime)}</div>
                </div>
                <i class="fa-solid fa-chevron-right" style="font-size:0.72rem;opacity:0.55;"></i>
              </button>
            `;
          }).join("")
        : `<span class="muted" style="font-size:0.78rem;">No views yet</span>`;

      viewsListEl.querySelectorAll("[data-sv-viewer-uid]").forEach((row) => {
        row.addEventListener("click", (e) => {
          e.stopPropagation();
          const uid = row.dataset.svViewerUid;
          const vObj = s.views?.[uid] || null;
          closeStatusViewerClean();
          openProfileByUid(uid, vObj);
        });
      });
    }

    // Progress animation
    const curFill = document.getElementById(`sv-seg-fill-${activeStatusIdx}`);
    if (isVideo) {
      const vid = document.getElementById("sv-active-video");
      if (vid) {
        vid.ontimeupdate = () => {
          if (curFill && vid.duration) curFill.style.width = `${Math.min(100, (vid.currentTime / vid.duration) * 100)}%`;
        };
        vid.onended = () => goNextStatus();
      }
    } else {
      let pct = 0;
      statusProgressTimer = setInterval(() => {
        if (isStatusPaused()) return;
        pct += 2;
        if (curFill) curFill.style.width = `${Math.min(100, pct)}%`;
        if (pct >= 100) {
          stopStatusProgress();
          goNextStatus();
        }
      }, 100);
    }
  }

  async function toggleStatusVoiceReply() {
    const btn = document.getElementById("sv-reply-voice-btn");
    const s = statusesList.find((x) => x.id === activeStatusId);
    if (!s) return;

    if (statusVoiceRecorder) {
      const rec = statusVoiceRecorder;
      statusVoiceRecorder = null;
      btn?.classList.remove("recording");
      try {
        rec.processor.disconnect();
        rec.source.disconnect();
        rec.stream.getTracks().forEach((t) => t.stop());
        const wavBlob = encodeWavBlob(rec.chunks, rec.ctx.sampleRate, 16000);
        const dur = Math.max(1, (Date.now() - rec.startedAt) / 1000);
        rec.ctx.close().catch(() => {});
        window.LuminaToast?.("Sending voice reply to status...");
        const file = new File([wavBlob], `status_voice_${Date.now()}.wav`, { type: "audio/wav" });
        const url = await uploadFileToR2(file, "voice_notes");
        const target = usersDirectory[s.uid] || { uid: s.uid, name: s.name, dp: s.dp };
        const me = window.LuminaFirebase.profile;
        const dmRoomId = getStrictDmRoomId(me.uid, target.uid);
        if (!rooms[dmRoomId]) {
          rooms[dmRoomId] = { id: dmRoomId, type: "dm", members: { [me.uid]: true, [target.uid]: true }, createdAt: Date.now(), updatedAt: Date.now() };
          if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
            await window.LuminaFirebase.db.ref(`rooms/${dmRoomId}`).update(rooms[dmRoomId]).catch(() => {});
          }
        }
        await sendMessage({
          _targetRoomId: dmRoomId,
          text: "",
          audioUrl: url,
          audioType: "audio/wav",
          audioDuration: dur,
          replyTo: { id: s.id, senderName: `${s.name} (Status)`, text: (s.caption || "Status Update").slice(0, 80) }
        });
        showStatusGestureHud('<i class="fa-solid fa-check"></i> Replied');
        setTimeout(hideStatusGestureHud, 1400);
        window.LuminaToast?.("Replied ✓");
        statusManuallyPaused = false;
        resumeStatusPlayback();
      } catch {
        window.LuminaToast?.("Could not send voice reply.");
      }
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const source = ctx.createMediaStreamSource(stream);
      const processor = ctx.createScriptProcessor(4096, 1, 1);
      const chunks = [];
      processor.onaudioprocess = (ev) => chunks.push(new Float32Array(ev.inputBuffer.getChannelData(0)));
      source.connect(processor);
      processor.connect(ctx.destination);
      statusVoiceRecorder = { stream, ctx, source, processor, chunks, startedAt: Date.now() };
      btn?.classList.add("recording");
      window.LuminaToast?.("Recording voice reply... Tap mic again to send.");
    } catch {
      window.LuminaToast?.("Microphone permission denied.");
    }
  }

  async function sendStatusReply() {
    const input = document.getElementById("sv-reply-input");
    const replyText = (input?.value || "").trim();
    const s = statusesList.find((x) => x.id === activeStatusId);
    const me = window.LuminaFirebase.profile;
    if (!replyText || !s || !me) return;

    const target = usersDirectory[s.uid] || { uid: s.uid, name: s.name, dp: s.dp };
    if (input) {
      input.value = "";
      input.blur();
    }
    try {
      const dmRoomId = getStrictDmRoomId(me.uid, target.uid);
      if (!rooms[dmRoomId]) {
        const dmObj = {
          id: dmRoomId,
          type: "dm",
          members: { [me.uid]: true, [target.uid]: true },
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        rooms[dmRoomId] = dmObj;
        if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
          await window.LuminaFirebase.db.ref(`rooms/${dmRoomId}`).update(dmObj).catch(() => {});
        }
      }
      await sendMessage({
        _targetRoomId: dmRoomId,
        text: replyText,
        replyTo: { id: s.id, senderName: `${s.name} (Status)`, text: (s.caption || "Status Update").slice(0, 80) }
      });
    } catch (_) {}
    // Stay right inside the Status Viewer, show "Replied ✓", and continue playing!
    showStatusGestureHud('<i class="fa-solid fa-check"></i> Replied');
    setTimeout(hideStatusGestureHud, 1400);
    window.LuminaToast?.("Replied ✓");
    statusManuallyPaused = false;
    resumeStatusPlayback();
  }

  function scrollToBottom(smooth) {
    const scroller = document.getElementById("chat-messages-scroll");
    if (!scroller) return;
    const rows = scroller.querySelectorAll(".msg-row");
    const lastRow = rows.length ? rows[rows.length - 1] : null;
    if (lastRow && lastRow.offsetHeight > scroller.clientHeight * 0.58) {
      const targetTop = Math.max(0, lastRow.offsetTop - 16);
      scroller.scrollTo({ top: targetTop, behavior: smooth ? "smooth" : "auto" });
    } else {
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    }
  }

  function setAiTypingInRoom(roomId, isTyping) {
    const scroller = document.getElementById("chat-messages-scroll");
    if (!scroller || activeRoomId !== roomId) return;
    const existing = document.getElementById("wavely-ai-live-typing");
    if (!isTyping) {
      if (existing) existing.remove();
      return;
    }
    if (existing) return;
    const el = document.createElement("div");
    el.id = "wavely-ai-live-typing";
    el.className = "msg-row grouped-start";
    el.innerHTML = `
      <img class="msg-avatar" src="./assets/wavely-logo.png" alt="Wavely AI" />
      <div class="msg-bubble" style="background:linear-gradient(135deg,rgba(0,224,168,0.16),rgba(14,165,233,0.16));border:1px solid rgba(0,224,168,0.35);">
        <div class="msg-sender" style="color:#5eead4;">Wavely AI</div>
        <div class="msg-text" style="font-size:0.86rem;opacity:0.9;">✨ Typing...</div>
      </div>`;
    scroller.appendChild(el);
    scrollToBottom(true);
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getRoomsSummary() {
    return Object.values(rooms || {}).map((r) => ({
      id: r.id,
      name: getRoomDisplayInfo(r).name,
      type: r.type || "dm"
    }));
  }

  function sendMessageByRecipient(recipientName, messageText) {
    const q = String(recipientName || "").trim().toLowerCase();
    const txt = String(messageText || "").trim();
    if (!q || !txt) return false;
    const all = Object.values(rooms || {});
    const match = all.find((r) => getRoomDisplayInfo(r).name.toLowerCase() === q)
      || all.find((r) => getRoomDisplayInfo(r).name.toLowerCase().includes(q));
    if (!match) return false;
    sendMessage({ _targetRoomId: match.id, text: txt });
    window.LuminaToast?.(`Message sent to ${getRoomDisplayInfo(match).name}!`);
    return true;
  }

  async function sendDirectMessageToUser(userOrQuery, messageText) {
    const txt = String(messageText || "").trim();
    if (!txt) return { ok: false, error: "Empty message" };

    const queryStr = typeof userOrQuery === "string"
      ? userOrQuery
      : (userOrQuery?.name || userOrQuery?.username || userOrQuery?.email || "");
    const q = String(queryStr || "").trim().toLowerCase();
    const targetUid = typeof userOrQuery === "object" ? (userOrQuery?.uid || userOrQuery?.id || "") : "";

    const allRooms = Object.values(rooms || {});
    let roomMatch = targetUid
      ? allRooms.find((r) => r.type === "dm" && r.members && r.members[targetUid])
      : null;
    if (!roomMatch && q) {
      roomMatch = allRooms.find((r) => getRoomDisplayInfo(r).name.toLowerCase() === q)
        || allRooms.find((r) => getRoomDisplayInfo(r).name.toLowerCase().includes(q));
    }

    if (roomMatch) {
      await sendMessage({ _targetRoomId: roomMatch.id, text: txt });
      const dispName = getRoomDisplayInfo(roomMatch).name;
      window.LuminaToast?.(`Message sent to ${dispName}!`);
      return { ok: true, name: dispName, roomId: roomMatch.id };
    }

    const allUsers = Object.values(usersDirectory || {});
    let userObj = targetUid ? allUsers.find((u) => (u.uid || u.id) === targetUid) : null;
    if (!userObj && q) {
      userObj = allUsers.find((u) =>
        String(u.username || "").toLowerCase() === q ||
        String(u.name || "").toLowerCase() === q ||
        String(u.username || "").toLowerCase().includes(q) ||
        String(u.name || "").toLowerCase().includes(q)
      );
    }
    if (!userObj && typeof userOrQuery === "object" && userOrQuery?.uid) {
      userObj = userOrQuery;
    }
    if (!userObj) return { ok: false, error: "User not found" };

    try {
      await openOrCreateDM(userObj);
      await sendMessage({ text: txt });
      const dispName = userObj.name || userObj.username || "User";
      window.LuminaToast?.(`Direct message sent to ${dispName}!`);
      return { ok: true, name: dispName, roomId: activeRoomId };
    } catch (err) {
      return { ok: false, error: err?.message || "Failed to send DM" };
    }
  }

  function getUnreadNotifications() {
    const myUid = window.LuminaFirebase.profile?.uid;
    if (!myUid) return [];
    const out = [];
    Object.values(rooms || {}).forEach((r) => {
      if (!r || !r.id || deletedRooms[r.id]) return;
      const msgs = messagesByRoom[r.id] || [];
      const lr = lastReadByRoom[r.id] || 0;
      const unread = msgs.filter((m) => (m.ts || 0) > lr && m.senderId && m.senderId !== myUid && !blockedUsers[m.senderId]);
      if (unread.length > 0) {
        const last = unread[unread.length - 1];
        out.push({
          roomId: r.id,
          roomName: getRoomDisplayInfo(r).name,
          count: unread.length,
          lastText: last.text || (last.mediaType ? `[${last.mediaType}]` : "New message"),
          lastTs: last.ts || 0,
        });
      }
    });
    return out.sort((a, b) => b.lastTs - a.lastTs);
  }

  async function persistDraftRoomIfNeeded(roomId) {
    const r = rooms[roomId];
    if (!r || !r._draft) return;
    delete r._draft;
    if (window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      const memObj = {};
      (Array.isArray(r.members) ? r.members : Object.keys(r.members || {})).forEach((u) => { if (u) memObj[u] = true; });
      const safeDps = {};
      Object.entries(r.memberDps || {}).forEach(([k, v]) => {
        safeDps[k] = (v && !String(v).startsWith("data:")) ? v : "./assets/wavely-logo.png";
      });
      await window.LuminaFirebase.db.ref(`rooms/${roomId}`).update({
        type: r.type || "dm",
        members: memObj,
        memberNames: r.memberNames || {},
        memberDps: safeDps,
        createdAt: Date.now()
      }).catch(() => {});
      Object.keys(memObj).forEach((u) => {
        window.LuminaFirebase.db.ref(`userRooms/${u}/${roomId}`).set(true).catch(() => {});
      });
    }
  }

  async function syncMyAvatarToRooms(field, url) {
    const myUid = window.LuminaFirebase.profile?.uid;
    if (!myUid || !url) return;
    if (usersDirectory[myUid]) usersDirectory[myUid][field] = url;
    renderChatList();
    renderNewChatUsersList();
    renderStatusFeed();
    if (activeRoomId) refreshActiveRoomHeader();
    if (field === "dp" && window.LuminaFirebase.isLive && window.LuminaFirebase.db) {
      const updates = {};
      Object.values(rooms).forEach((r) => {
        if (r && isDmRoom(r, r.id) && r.id !== `dm_${myUid}_self`) {
          updates[`rooms/${r.id}/memberDps/${myUid}`] = url;
        }
      });
      if (Object.keys(updates).length) {
        await window.LuminaFirebase.db.ref().update(updates).catch(() => {});
      }
    }
  }

  return {
    getRoomsSummary,
    getUnreadNotifications,
    sendDirectMessageToUser,
    sendMessageByRecipient,
    init,
    stopAllChatMedia,
    closeStatusViewerClean,
    resetForAccount,
    openRoom,
    closeRoom,
    getActiveRoomId: () => activeRoomId,
    isRoomOpen: () => !!activeRoomId,
    renderChatList,
    closeMessageInfoModal,
    uploadFileToR2,
    syncMyAvatarToRooms,
    getUsersDirectory: () => usersDirectory,
    getActiveRoom: () => (activeRoomId ? rooms[activeRoomId] : null),
    isRoomDeleted: (rid) => !!deletedRooms[rid],
    getMyContacts: () => myContacts,
    getActiveRoom: () => (activeRoomId ? rooms[activeRoomId] : null),
    getActivePeerUid: () => {
      const r = activeRoomId ? rooms[activeRoomId] : null;
      return (r && isDmRoom(r, r.id)) ? getOtherUserIdInDM(r) : null;
    },
    getActivePeerUser: () => {
      const r = activeRoomId ? rooms[activeRoomId] : null;
      if (!r || !isDmRoom(r, r.id)) return null;
      const oUid = getOtherUserIdInDM(r);
      if (!oUid) return null;
      const u = usersDirectory[oUid] || {};
      const disp = getRoomDisplayInfo(r);
      return { ...u, uid: oUid, name: u.name || disp.name || "User", dp: u.dp || disp.dp || "./assets/wavely-logo.png" };
    },
    openForwardModal: (m) => { if (typeof openForwardModal === "function") openForwardModal(m); },
    openSaveContactModal: (u) => { if (typeof openSaveContactModal === "function") openSaveContactModal(u); },
    broadcastChatActivity: (label) => {
      try {
        const db = window.LuminaFirebase?.db;
        const me = window.LuminaFirebase?.profile;
        if (!db || !me?.uid || !activeRoomId) return;
        if (label) {
          db.ref(`chatActivity/${activeRoomId}/${me.uid}`).set({ uid: me.uid, name: me.name || "User", label, ts: Date.now() }).catch(() => {});
        } else {
          db.ref(`chatActivity/${activeRoomId}/${me.uid}`).remove().catch(() => {});
        }
      } catch (_) {}
    },
    setRoomDisappearing: async (roomId, days) => {
      if (!roomId) return;
      const ms = Number(days || 0) * 86400000;
      if (rooms[roomId]) rooms[roomId].disappearMs = ms;
      const db = window.LuminaFirebase?.db;
      const me = window.LuminaFirebase?.profile;
      if (db) {
        await db.ref(`rooms/${roomId}/disappearMs`).set(ms).catch(() => {});
        const pillText = ms > 0
          ? `${me?.name || "You"} turned on disappearing messages (${days} ${Number(days) === 1 ? "day" : "days"})`
          : `${me?.name || "You"} turned off disappearing messages`;
        await db.ref(`messages/${roomId}`).push({
          type: "system",
          subtype: "disappearing",
          text: pillText,
          senderId: "system",
          senderName: "System",
          ts: Date.now()
        }).catch(() => {});
      }
      renderChatList();
      if (activeRoomId === roomId) refreshActiveRoomHeader();
    },
    isSavedContact: (uid) => !!(uid && myContacts && myContacts[uid]),
    findUserByPhone,
    getCallCandidateLists: () => {
      const meUid = window.LuminaFirebase?.auth?.currentUser?.uid || window.LuminaFirebase?.profile?.uid || "";
      const recentMap = new Map();
      const sortedRooms = Object.values(rooms || {})
        .filter((r) => r && r.type === "dm")
        .sort((a, b) => Number(b.lastMessageAt || b.lastMessageTs || 0) - Number(a.lastMessageAt || a.lastMessageTs || 0));
      sortedRooms.forEach((r) => {
        const otherUid = getOtherUserIdInDM(r);
        if (!otherUid || otherUid === meUid || recentMap.has(otherUid)) return;
        const u = usersDirectory[otherUid] || {};
        const info = getRoomDisplayInfo(r);
        recentMap.set(otherUid, {
          uid: otherUid,
          name: getContactDisplayName(otherUid, u.name || info.name || "User"),
          username: u.username || "",
          phone: u.phone || "",
          dp: u.dp || info.dp || "./assets/wavely-logo.png",
        });
      });

      const contactsMap = new Map();
      Object.keys(myContacts || {}).forEach((uid) => {
        if (!uid || uid === meUid || contactsMap.has(uid)) return;
        const u = usersDirectory[uid] || {};
        const c = myContacts[uid] || {};
        contactsMap.set(uid, {
          uid,
          name: getContactDisplayName(uid, c.name || u.name || "Contact"),
          username: u.username || c.username || "",
          phone: u.phone || c.phone || "",
          dp: u.dp || c.dp || "./assets/wavely-logo.png",
        });
      });

      return {
    setAiTypingInRoom,
        recent: Array.from(recentMap.values()),
        contacts: Array.from(contactsMap.values()).sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""))),
      };
    },
    addCustomStickerFromUrl: async (imgUrl) => {
      try {
        window.LuminaToast?.("Creating sticker...");
        let blob = null;
        try {
          const r = await fetch(imgUrl, { mode: "cors" });
          if (r.ok) blob = await r.blob();
        } catch (_) {}
        if (!blob) {
          const pr = await fetch(`https://luminachatnew.onrender.com/api/media/proxy-download?url=${encodeURIComponent(imgUrl)}&filename=sticker.png`);
          if (!pr.ok) throw new Error("fetch_fail");
          blob = await pr.blob();
        }
        const bmp = await createImageBitmap(blob);
        const canvas = document.createElement("canvas");
        canvas.width = 512; canvas.height = 512;
        const ctx = canvas.getContext("2d");
        const scale = Math.min(512 / bmp.width, 512 / bmp.height);
        const nw = bmp.width * scale, nh = bmp.height * scale;
        ctx.drawImage(bmp, (512 - nw) / 2, (512 - nh) / 2, nw, nh);
        const webpBlob = await new Promise((res) => canvas.toBlob(res, "image/webp", 0.9));
        const file = new File([webpBlob], `wavely_sticker_${Date.now()}.webp`, { type: "image/webp" });
        const uploadedUrl = await uploadFileToR2(file, "stickers");
        const uid = window.LuminaFirebase?.profile?.uid;
        if (uid && window.LuminaFirebase?.db && uploadedUrl) {
          await window.LuminaFirebase.db.ref(`users/${uid}/customStickers`).push({ url: uploadedUrl, ts: Date.now() });
        }
        saveFavoriteSticker(uploadedUrl, "image");
        renderStickerGrid();
        window.LuminaToast?.("Sticker created and added to your stickers!");
      } catch (e) {
        window.LuminaToast?.("Could not create sticker from this image.");
      }
    }
  };
})();

// === Wavely v3.5 Single Call Dropdown Controller ===
(function () {
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest?.("#wavely-call-menu-btn");
    const dd = document.getElementById("wavely-call-dropdown");
    if (!dd) return;
    if (trigger) {
      e.stopPropagation();
      dd.classList.toggle("hidden");
      return;
    }
    if (e.target.closest?.(".wavely-call-dd-item")) {
      dd.classList.add("hidden");
      return;
    }
    if (!e.target.closest?.("#wavely-call-dropdown")) {
      dd.classList.add("hidden");
    }
  });
})();
