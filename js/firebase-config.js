
// === Wavely v3.0 One-Time Clean Slate Reset (100% isolated fresh login, clears legacy Lumina sessions) ===
try {
  if (!localStorage.getItem("wavely_clean_reset_v3")) {
    try { localStorage.clear(); } catch (_) {}
    try { sessionStorage.clear(); } catch (_) {}
    localStorage.setItem("wavely_clean_reset_v3", "1");
    window.__WAVELY_FORCE_FRESH_SIGNOUT__ = true;
  }
} catch (_) {}


// === Wavely First-Letter Colored Circle Avatar (No default logo DP, no default cover photo) ===
window.WavelyAvatar = function (dp, name, seed) {
  const s = String(dp || "").trim();
  if (s && !s.includes("wavely-logo.png") && !s.includes("lumina-logo.png") && !s.includes("icon-192.png") && !s.includes("icon-512.png")) {
    return s;
  }
  const cleanName = String(name || "W").trim();
  const initial = (cleanName.replace(/^@/, "").match(/[A-Za-z0-9\u0D80-\u0DFF\u0B80-\u0BFF]/) || ["W"])[0].toUpperCase();
  const palettes = [
    ["#10b981", "#059669"],
    ["#3b82f6", "#2563eb"],
    ["#8b5cf6", "#6d28d9"],
    ["#ec4899", "#db2777"],
    ["#f59e0b", "#d97706"],
    ["#06b6d4", "#0891b2"],
    ["#ef4444", "#dc2626"],
    ["#6366f1", "#4f46e5"]
  ];
  const key = String(seed || cleanName || "W");
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = ((hash << 5) - hash) + key.charCodeAt(i);
  const [c1, c2] = palettes[Math.abs(hash) % palettes.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient></defs><rect width="128" height="128" rx="64" fill="url(#g)"/><text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#ffffff" font-family="Outfit,Plus Jakarta Sans,Inter,sans-serif" font-size="58" font-weight="800">${initial}</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
};


// === v10.0 One-time clean slate: clear cached data from previous Firebase project ===
try {
  if (!localStorage.getItem("lumina_v10_clean_slate_done")) {
    const keepKeys = ["lumina_theme", "lumina_accent"];
    const toRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("lumina_") && !keepKeys.includes(k)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem("lumina_v10_clean_slate_done", "1");
  }
} catch (_) {}

// === v10.0 Admin Login Activity Recorder (New Logins + Again & Again Login) ===
window.LuminaLogLoginActivity = async function (userProfile, isNewSignup) {
  try {
    if (!window.LuminaFirebase?.isLive || !window.LuminaFirebase?.db || !userProfile?.uid) return;
    const db = window.LuminaFirebase.db;
    const uid = userProfile.uid;
    const now = Date.now();
    const baseData = {
      uid,
      name: userProfile.name || "Wavely User",
      username: userProfile.username || "user",
      email: userProfile.email || "",
      phone: userProfile.phone || "",
      batchYear: ""
    };

    if (isNewSignup) {
      await db.ref(`adminLoginLogs/newLogins/${uid}`).set({
        ...baseData,
        createdAt: now
      });
    } else {
      const newSnap = await db.ref(`adminLoginLogs/newLogins/${uid}`).once("value");
      if (!newSnap.exists()) {
        await db.ref(`adminLoginLogs/newLogins/${uid}`).set({
          ...baseData,
          createdAt: now
        });
      }
    }

    const repRef = db.ref(`adminLoginLogs/repeatLogins/${uid}`);
    const repSnap = await repRef.once("value");
    const prev = repSnap.val() || { count: 0, history: [] };
    const history = Array.isArray(prev.history) ? prev.history.slice(-19) : [];
    history.push(now);
    await repRef.set({
      ...baseData,
      count: (prev.count || 0) + 1,
      lastLoginAt: now,
      history
    });
  } catch (err) {
    console.warn("Login activity log skipped:", err);
  }
};

/* ============================================================
   WAVELY v2.1 — FIREBASE CONFIG, PRESENCE & 3-ACCOUNT SWITCHER
   - Real-time Online / Last Seen via .info/connected + onDisconnect()
   - Bulletproof 3-Account Switcher (always shows BOTH active + added accounts,
     Google select_account popup with mobile redirect fallback, 1s switch popup)
   - Strict Super Admin Allowlist: rajithathejan21@gmail.com, exreixyfreefire@gmail.com
   - Clean standalone Wavely messaging (no legacy auto-channels)
   ============================================================ */

const LUMINA_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAAt77-RKW1kFuPcf51S9SbHgiTrvdcUEU",
  authDomain: "lumina-chat-app-691eb.firebaseapp.com",
  databaseURL: "https://lumina-chat-app-691eb-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "lumina-chat-app-691eb",
  storageBucket: "lumina-chat-app-691eb.firebasestorage.app",
  messagingSenderId: "1045454812141",
  appId: "1:1045454812141:web:423f79a5d8020f0aed2de4",
  measurementId: "G-VCNWQQKRZQ"
};

const LUMINA_VAPID_KEY = "BLPyrQcmsx8NZaRiJWn56aLXPUTWwurRmFDszmJ6zQAuOoiE33VJGMFw6pHsSq-hR1KWry7rvNBfqcxEHaUeKoY";
const LUMINA_SUPER_ADMIN_EMAILS = [
  "rajithathejan21@gmail.com",
  "exreixyfreefire@gmail.com"
];
const LUMINA_SUPER_ADMIN_EMAIL = LUMINA_SUPER_ADMIN_EMAILS[0];

window.LuminaFirebase = (() => {
  let app = null;
  let auth = null;
  let db = null;
  let messaging = null;
  let isLive = false;
  let currentUser = null;
  let currentProfile = null;
  let serverTimeOffset = 0;
  let presenceUid = null;
  let presenceHeartbeatTimer = null;
  let presenceLifecycleBound = false;
  const sessionConnId = `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  let lastActiveUid = null;
  let pendingSignupData = null;
  const authReadyListeners = [];

  function isSuperAdmin(profileOrEmail) {
    let email = "";
    if (profileOrEmail !== undefined) {
      email = typeof profileOrEmail === "string"
        ? profileOrEmail
        : (profileOrEmail?.email || "");
    } else {
      email = currentProfile?.email || currentUser?.email || "";
    }
    const normalized = String(email || "").trim().toLowerCase();
    return !!normalized && LUMINA_SUPER_ADMIN_EMAILS.includes(normalized);
  }

  function init() {
    const configured =
      LUMINA_FIREBASE_CONFIG.apiKey &&
      LUMINA_FIREBASE_CONFIG.apiKey !== "YOUR_FIREBASE_API_KEY" &&
      typeof firebase !== "undefined";

    if (!configured) {
      isLive = false;
      currentUser = { uid: "local_01", email: LUMINA_SUPER_ADMIN_EMAIL, displayName: "Wavely Admin", photoURL: "./assets/wavely-logo.png" };
      currentProfile = { uid: "local_01", name: "Wavely Admin", username: "januzz", phone: "", batchYear: "", email: LUMINA_SUPER_ADMIN_EMAIL, dp: "./assets/wavely-logo.png", cover: "", bio: "Wavely", isAdmin: true };
      saveAccountToSwitcher(currentProfile, "google");
      notifyReady(currentUser, currentProfile);
      return;
    }

    app = firebase.apps.length ? firebase.app() : firebase.initializeApp(LUMINA_FIREBASE_CONFIG);
    auth = firebase.auth();
    db = firebase.database();
    isLive = true;

    try { messaging = firebase.messaging(); } catch {}

    auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
    auth.getRedirectResult().catch((err) => {
      if (err && err.code && err.code !== "auth/popup-closed-by-user") {
        const errBox = document.getElementById("auth-error");
        if (errBox) {
          errBox.textContent = err.message || "Google sign-in failed. Please try again.";
          errBox.classList.remove("hidden");
        }
        window.LuminaToast?.(err.message || "Google sign-in failed.");
      }
    });

    if (db) {
      db.ref(".info/serverTimeOffset").on("value", (snap) => {
        serverTimeOffset = Number(snap.val() || 0);
      });
    }

    if (!presenceLifecycleBound) {
      presenceLifecycleBound = true;
      const markVisibleOnline = () => {
        const activeUid = currentProfile?.uid || auth?.currentUser?.uid || presenceUid;
        if (!activeUid || !db) return;
        try { db.goOnline(); } catch {}
        try { auth?.currentUser?.getIdToken?.(true)?.catch?.(() => {}); } catch {}
        setPresence(activeUid, true);
      };
      const markHiddenOffline = () => {
        const activeUid = currentProfile?.uid || auth?.currentUser?.uid || presenceUid;
        if (!activeUid || !db) return;
        setPresence(activeUid, false);
      };
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") {
          markVisibleOnline();
        } else {
          markHiddenOffline();
        }
      });
      window.addEventListener("focus", markVisibleOnline);
      window.addEventListener("pageshow", markVisibleOnline);
      window.addEventListener("online", markVisibleOnline);
      window.addEventListener("pagehide", markHiddenOffline);
      window.addEventListener("beforeunload", markHiddenOffline);
    }

    auth.onAuthStateChanged(async (user) => {
      if (!user) {
        currentUser = null;
        currentProfile = null;
        lastActiveUid = null;
        window.LuminaChat?.resetForAccount?.(null);
        window.LuminaAdmin?.lockSession?.({ silent: true, switchHome: true });
        document.getElementById("admin-quick-btn")?.classList.add("hidden");
        document.getElementById("lumina-splash")?.classList.add("fade-out");
        document.getElementById("auth-overlay")?.classList.remove("hidden");
        return;
      }

      // v12.8 Lifetime Persistent Session — once logged in, stay logged in permanently (never auto-signout!)
      try { localStorage.setItem("lumina_stay_logged_in_uid", user.uid); } catch (_) {}

      // v11.2 Strict Email Verification Gate: block unverified Email/Password users from entering the site
      const isPasswordUser = Array.isArray(user.providerData) &&
        user.providerData.some((p) => p && p.providerId === "password");
      if (isPasswordUser && !user.emailVerified) {
        currentUser = user;
        currentProfile = null;
        document.getElementById("lumina-splash")?.classList.add("fade-out");
        document.getElementById("auth-overlay")?.classList.remove("hidden");
        if (typeof window.LuminaEnterVerifyStep === "function") {
          let pendingProf = {};
          try { pendingProf = JSON.parse(localStorage.getItem("lumina_pending_v10_profile") || "{}"); } catch (_) {}
          window.LuminaEnterVerifyStep(user, { ...pendingProf, email: user.email, name: pendingProf.name || user.displayName || (user.email ? user.email.split("@")[0] : "Student") }, !!pendingProf.name);
        }
        return;
      }

      const flowMode = sessionStorage.getItem("lumina_auth_flow_mode") || "";
      if (flowMode === "login") {
        const regSnap = await db.ref(`users/${user.uid}`).once("value").catch(() => null);
        if (!regSnap || !regSnap.exists()) {
          sessionStorage.removeItem("lumina_auth_flow_mode");
          sessionStorage.removeItem("lumina_pending_switch");
          await auth.signOut().catch(() => {});
          const errBox = document.getElementById("auth-error");
          if (errBox) {
            errBox.textContent = "User Not Found! Please Create A NEW ACCOUNT";
            errBox.classList.remove("hidden");
          }
          document.getElementById("auth-overlay")?.classList.remove("hidden");
          window.LuminaToast?.("User Not Found! Please Create A NEW ACCOUNT");
          return;
        }
      }
      sessionStorage.removeItem("lumina_auth_flow_mode");

      if (!pendingSignupData) {
        try {
          const savedPending = sessionStorage.getItem("lumina_pending_signup");
          if (savedPending) pendingSignupData = JSON.parse(savedPending);
        } catch {}
      }
      sessionStorage.removeItem("lumina_pending_signup");

      document.getElementById("auth-overlay")?.classList.add("hidden");
      const hadPendingSwitch = sessionStorage.getItem("lumina_pending_switch") === "1";
      const hadJustLoggedIn = sessionStorage.getItem("lumina_just_logged_in") === "1";
      const switchedAccount = (lastActiveUid && lastActiveUid !== user.uid) || hadPendingSwitch;
      if (hadPendingSwitch) sessionStorage.removeItem("lumina_pending_switch");
      if (hadJustLoggedIn) sessionStorage.removeItem("lumina_just_logged_in");

      const prevUid = lastActiveUid;
      lastActiveUid = user.uid;
      currentUser = user;

      let profile;
      let needsOnboarding = false;
      try {
        const res = await Promise.race([
          syncOrMigrateUserProfile(user),
          new Promise((resolve) => setTimeout(() => resolve({
            profile: {
              uid: user.uid,
              name: user.displayName || (user.email ? user.email.split("@")[0] : "Wavely User"),
              username: (user.displayName || "student").toLowerCase().replace(/[^a-z0-9_]/g, "_") + "_" + user.uid.slice(0, 4),
              email: user.email || "",
              dp: user.photoURL || "",
              cover: "",
              bio: "Hello, I'm feeling loved on Wavely.",
              isAdmin: isSuperAdmin(user.email)
            },
            needsOnboarding: false
          }), 4000))
        ]);
        profile = res.profile;
        needsOnboarding = res.needsOnboarding;
      } catch {
        profile = {
          uid: user.uid,
          name: user.displayName || (user.email ? user.email.split("@")[0] : "Wavely User"),
          username: "student_" + user.uid.slice(0, 4),
          email: user.email || "",
          dp: user.photoURL || "",
          cover: "",
          bio: "Hello, I'm feeling loved on Wavely.",
          isAdmin: isSuperAdmin(user.email)
        };
      }
      saveAccountToSwitcher(profile, "google");
      let activeProfile = profile;
      try {
        const switchedUid = localStorage.getItem("lumina_active_switch_uid");
        if (switchedUid && switchedUid !== profile.uid) {
          const savedList = JSON.parse(localStorage.getItem("lumina_saved_accounts") || "[]");
          const matched = savedList.find((a) => a && a.uid === switchedUid);
          if (matched) {
            let merged = {
              uid: matched.uid,
              name: matched.name || "Wavely User",
              username: matched.username || "",
              email: matched.email || "",
              dp: matched.dp || "",
              cover: matched.cover || "",
              bio: (matched.bio && !/A\/L/i.test(matched.bio)) ? matched.bio : "Hello, I'm feeling loved on Wavely.",
              isAdmin: isSuperAdmin(matched.email)
            };
            if (db) {
              try {
                const sSnap = await Promise.race([
                  db.ref(`users/${switchedUid}`).once("value"),
                  new Promise((resolve) => setTimeout(() => resolve(null), 2200))
                ]);
                const sRemote = sSnap && sSnap.val ? sSnap.val() : null;
                if (sRemote) merged = { ...merged, ...sRemote, uid: switchedUid, isAdmin: isSuperAdmin(sRemote.email || matched.email) };
              } catch (_) {}
            }
            activeProfile = merged;
          }
        }
      } catch (_) {}
      currentProfile = activeProfile;
      saveAccountToSwitcher(currentProfile, "google");
      setupRealtimePresence(user.uid);
      ensureDefaultChannelMembership(user.uid).catch(() => {});

      if (switchedAccount && prevUid && prevUid !== user.uid) {
        window.LuminaApp?.onAccountSwitched?.(currentProfile);
      } else {
        notifyReady(currentUser, currentProfile);
        if (hadPendingSwitch || hadJustLoggedIn) {
          window.LuminaApp?.showSwitchSuccessPopup?.(currentProfile);
        }
      }

      if (needsOnboarding && !user.isAnonymous) {
        window.LuminaApp?.openOnboardingModal?.(currentProfile);
      }
    });
  }

  function stopPresenceHeartbeat() {
    if (presenceHeartbeatTimer) {
      clearInterval(presenceHeartbeatTimer);
      presenceHeartbeatTimer = null;
    }
  }

  function writeOnlinePresence(uid) {
    if (!db || !uid) return;
    const ts = firebase.database.ServerValue.TIMESTAMP;
    const presRef = db.ref(`presence/${uid}`);
    const connRef = presRef.child(`connections/${sessionConnId}`);
    const userRef = db.ref(`users/${uid}`);
    // On abrupt disconnect, ONLY remove THIS device's connection + update lastSeen (never clobber other active devices!)
    try {
      connRef.onDisconnect().remove().catch(() => {});
      presRef.child("lastSeen").onDisconnect().set(ts).catch(() => {});
      userRef.child("lastSeen").onDisconnect().set(ts).catch(() => {});
    } catch {}
    try {
      connRef.set({ ts }).catch(() => {});
      presRef.update({ online: true, lastSeen: ts, heartbeatAt: ts }).catch(() => {});
      userRef.update({ online: true, lastSeen: ts }).catch(() => {});
    } catch {}
  }

  function writeOfflinePresence(uid) {
    if (!db || !uid) return;
    const ts = firebase.database.ServerValue.TIMESTAMP;
    const presRef = db.ref(`presence/${uid}`);
    const connRef = presRef.child(`connections/${sessionConnId}`);
    const userRef = db.ref(`users/${uid}`);
    try { connRef.onDisconnect().cancel().catch(() => {}); } catch {}
    try { connRef.remove().catch(() => {}); } catch {}
    // Check if any OTHER device still has an active connection before flipping online:false
    presRef.child("connections").once("value").then((snap) => {
      const conns = snap.val() || {};
      delete conns[sessionConnId];
      const nowSrv = Date.now() + serverTimeOffset;
      const hasOtherLiveConn = Object.values(conns).some((c) => {
        const cts = Number(c?.ts || 0);
        return cts > 0 && (nowSrv - cts) < 95000;
      });
      if (!hasOtherLiveConn) {
        presRef.update({ online: false, lastSeen: ts }).catch(() => {});
        userRef.update({ online: false, lastSeen: ts }).catch(() => {});
      } else {
        presRef.update({ lastSeen: ts }).catch(() => {});
      }
    }).catch(() => {
      presRef.update({ online: false, lastSeen: ts }).catch(() => {});
      userRef.update({ online: false, lastSeen: ts }).catch(() => {});
    });
  }

  const _trackedSessionUids = new Set();
  function recordUserLoginAnalytics(uid) {
    if (!uid || !isLive || !db || _trackedSessionUids.has(uid)) return;
    _trackedSessionUids.add(uid);
    const uRef = db.ref(`users/${uid}`);
    uRef.once("value").then((snap) => {
      const u = snap.val() || {};
      const now = Date.now();
      const prevCount = Number(u.loginCount || 0);
      const patch = {
        lastLoginAt: now,
        loginCount: prevCount + 1,
      };
      if (!u.createdAt) patch.createdAt = now;
      uRef.update(patch).catch(() => {});
    }).catch(() => {});
  }

  function setupRealtimePresence(uid) {
    recordUserLoginAnalytics(uid);
    if (!db || !uid) return;
    if (presenceUid && presenceUid !== uid) {
      writeOfflinePresence(presenceUid);
    }
    presenceUid = uid;
    stopPresenceHeartbeat();
    const connectedRef = db.ref(".info/connected");
    connectedRef.off();
    connectedRef.on("value", (snap) => {
      if (snap.val() === true) {
        if (document.visibilityState === "visible") {
          writeOnlinePresence(uid);
        } else {
          writeOfflinePresence(uid);
        }
      }
    });
    // Immediate write if already connected & visible
    if (document.visibilityState === "visible") {
      writeOnlinePresence(uid);
    }
    // Periodic 25s heartbeat while app is visible so online status NEVER goes stale or drops
    presenceHeartbeatTimer = setInterval(() => {
      if (presenceUid === uid && document.visibilityState === "visible") {
        writeOnlinePresence(uid);
      }
    }, 25000);
  }

  function setPresence(uid, online) {
    if (!db || !uid) return;
    if (online) {
      writeOnlinePresence(uid);
    } else {
      writeOfflinePresence(uid);
    }
  }

  function setPendingSignupData(data) {
    pendingSignupData = data;
    try {
      if (data) sessionStorage.setItem("lumina_pending_signup", JSON.stringify(data));
      else sessionStorage.removeItem("lumina_pending_signup");
    } catch {}
  }

  function setAuthFlowMode(mode) {
    try {
      if (mode) sessionStorage.setItem("lumina_auth_flow_mode", mode);
      else sessionStorage.removeItem("lumina_auth_flow_mode");
    } catch {}
  }

  async function syncOrMigrateUserProfile(user) {
    const userRef = db.ref(`users/${user.uid}`);
    const snap = await userRef.once("value");
    const existing = snap.val();

    if (existing) {
      const updates = { lastSeen: firebase.database.ServerValue.TIMESTAMP, online: true, email: user.email || existing.email || "" };
      if (!existing.username) {
        updates.username = (existing.name || user.displayName || "student")
          .toLowerCase().replace(/[^a-z0-9_]/g, "_") + "_" + user.uid.slice(0, 4);
      }
      if (pendingSignupData) {
        if (pendingSignupData.name) updates.name = pendingSignupData.name;
        if (pendingSignupData.username) updates.username = pendingSignupData.username;
        if (pendingSignupData.phone) updates.phone = pendingSignupData.phone;
        if (typeof pendingSignupData.hidePhone === "boolean") updates.hidePhone = pendingSignupData.hidePhone;
        if (typeof pendingSignupData.hideEmail === "boolean") updates.hideEmail = pendingSignupData.hideEmail;
        if (pendingSignupData.usernameDiscoverability) updates.usernameDiscoverability = pendingSignupData.usernameDiscoverability;
        if (pendingSignupData.batchYear) updates.batchYear = pendingSignupData.batchYear;
        pendingSignupData = null;
      }
      await userRef.update(updates).catch(() => {});
      const unameIdx = (updates.username || existing.username || "").toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_]/g, "");
      if (unameIdx) db.ref(`usernames/${unameIdx}`).set(user.uid).catch(() => {});
      return {
        profile: { ...existing, ...updates, uid: user.uid, isAdmin: isSuperAdmin(user.email || existing.email) },
        needsOnboarding: false
      };
    }

    const p = pendingSignupData || {};
    pendingSignupData = null;
    const fallbackName = p.name || user.displayName || (user.email ? user.email.split("@")[0] : "Wavely User");
    const cleanUsername = (p.username || fallbackName)
      .toLowerCase().replace(/^@/, "").replace(/[^a-z0-9_]/g, "_") + (p.username ? "" : "_" + user.uid.slice(0, 4));

    const newProfile = {
      uid: user.uid,
      name: fallbackName,
      username: cleanUsername,
      phone: p.phone || "",
      hidePhone: !!p.hidePhone,
      hideEmail: !!p.hideEmail,
      usernameDiscoverability: p.usernameDiscoverability === "nobody" ? "nobody" : "everyone",
      batchYear: p.batchYear || "",
      email: user.email || "",
      dp: user.photoURL || "",
      cover: "",
      bio: "Hello, I'm feeling loved on Wavely.",
      createdAt: Date.now(),
      lastSeen: firebase.database.ServerValue.TIMESTAMP,
      online: true,
      isAdmin: isSuperAdmin(user.email)
    };
    await userRef.set(newProfile).catch(() => {});
    if (cleanUsername) await db.ref(`usernames/${cleanUsername.toLowerCase()}`).set(user.uid).catch(() => {});
    const needsOnboarding = !p.phone && !p.batchYear;
    return { profile: newProfile, needsOnboarding };
  }

  function saveAccountToSwitcher(profile, provider = "password") {
    if (!profile || (!profile.email && !profile.uid)) return;
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem("lumina_saved_accounts") || "[]"); } catch { saved = []; }
    const key = (profile.email || profile.uid).toLowerCase();
    const existing = saved.find((a) => (a.email || a.uid || "").toLowerCase() === key);
    saved = saved.filter((a) => (a.email || a.uid || "").toLowerCase() !== key);
    saved.unshift({
      uid: profile.uid,
      name: profile.name || existing?.name || "Wavely User",
      username: profile.username || existing?.username || "",
      email: profile.email || existing?.email || "",
      dp: profile.dp || existing?.dp || "",
      provider: provider || existing?.provider || "google"
    });
    localStorage.setItem("lumina_saved_accounts", JSON.stringify(saved.slice(0, 3)));
  }

  function getSavedAccounts() {
    let saved = [];
    try { saved = JSON.parse(localStorage.getItem("lumina_saved_accounts") || "[]"); } catch { saved = []; }
    if (currentProfile && (currentProfile.email || currentProfile.uid)) {
      const key = (currentProfile.email || currentProfile.uid).toLowerCase();
      const idx = saved.findIndex((a) => (a.email || a.uid || "").toLowerCase() === key);
      const isGoogle = (currentUser?.providerData || []).some((p) => p.providerId === "google.com");
      const entry = {
        uid: currentProfile.uid,
        name: currentProfile.name || "Wavely User",
        username: currentProfile.username || "",
        email: currentProfile.email || "",
        dp: currentProfile.dp || "",
        provider: isGoogle ? "google" : (saved[idx]?.provider || "password")
      };
      if (idx >= 0) saved[idx] = { ...saved[idx], ...entry };
      else saved.unshift(entry);
      localStorage.setItem("lumina_saved_accounts", JSON.stringify(saved.slice(0, 3)));
    }
    return saved;
  }

  function removeSavedAccount(emailOrUid) {
    let saved = getSavedAccounts();
    const key = (emailOrUid || "").toLowerCase();
    saved = saved.filter((a) => (a.email || a.uid || "").toLowerCase() !== key);
    localStorage.setItem("lumina_saved_accounts", JSON.stringify(saved));
    window.LuminaApp?.renderAccountSwitcher?.();
  }

  async function addAnotherAccount() {
    if (currentProfile) {
      saveAccountToSwitcher(currentProfile, "password");
    }
    const saved = getSavedAccounts();
    if (saved.length >= 3) {
      window.LuminaToast?.("You can save up to 3 accounts. Remove one to add another.");
      return;
    }
    if (typeof window.LuminaOpenAddAccountModal === "function") {
      window.LuminaOpenAddAccountModal();
    } else {
      document.getElementById("auth-overlay")?.classList.remove("hidden");
    }
  }

  let _googlePopupBusy = false;
  async function switchToAccount(acc) {
    if (!acc || _googlePopupBusy) return;
    if (currentProfile && currentProfile.uid === acc.uid) return;
    _googlePopupBusy = true;
    try {
      if (currentProfile) {
        saveAccountToSwitcher(currentProfile, "google");
        setPresence(currentProfile.uid, false);
      }
      let nextProfile = {
        uid: acc.uid,
        name: acc.name || "Wavely User",
        username: acc.username || "",
        email: acc.email || "",
        dp: acc.dp || "",
        cover: acc.cover || "",
        bio: (acc.bio && !/A\/L/i.test(acc.bio)) ? acc.bio : "Hello, I'm feeling loved on Wavely.",
        batchYear: acc.batchYear || "",
        phone: acc.phone || "",
        hidePhone: !!acc.hidePhone,
        hideEmail: !!acc.hideEmail,
        usernameDiscoverability: acc.usernameDiscoverability === "nobody" ? "nobody" : "everyone",
        isAdmin: isSuperAdmin(acc.email)
      };
      // v4.2: Show sleek "Switching Account..." overlay so chats hydrate cleanly with 0 mixing!
      const swOv = document.getElementById("wavely-account-switch-overlay");
      const swName = document.getElementById("wavely-sw-name");
      const swAvatar = document.getElementById("wavely-sw-avatar");
      if (swName) swName.textContent = nextProfile.name || "Account";
      if (swAvatar) swAvatar.src = nextProfile.dp || "./assets/wavely-logo.png";
      if (swOv) swOv.classList.remove("hidden");

      const swStartTs = Date.now();
      currentProfile = nextProfile;
      try { localStorage.setItem("lumina_active_switch_uid", nextProfile.uid); } catch (_) {}
      saveAccountToSwitcher(currentProfile, "google");
      setupRealtimePresence(currentProfile.uid);
      window.LuminaApp?.onAccountSwitched?.(currentProfile);
      window.LuminaCalls?.initForUser?.(currentProfile.uid);

      await new Promise((res) => setTimeout(res, Math.max(1200, 1400 - (Date.now() - swStartTs))));
      if (swOv) swOv.classList.add("hidden");

      // Silently refresh remote profile metadata in the background without blocking UI
      if (isLive && db && acc.uid) {
        db.ref(`users/${acc.uid}`).once("value").then((snap) => {
          const remote = snap && snap.val ? snap.val() : null;
          if (remote && currentProfile && currentProfile.uid === acc.uid) {
            currentProfile = {
              ...currentProfile,
              ...remote,
              uid: acc.uid,
              isAdmin: isSuperAdmin(remote.email || acc.email)
            };
            saveAccountToSwitcher(currentProfile, "google");
            window.WavelyRefreshSettingsProfile?.(currentProfile);
          }
        }).catch(() => {});
      }
    } finally {
      _googlePopupBusy = false;
    }
  }

  async function ensureDefaultChannelMembership(uid) {
    // Wavely standalone: no default legacy channels auto-joined
    return;
  }

  function onReady(cb) {
    if (currentUser && currentProfile) cb(currentUser, currentProfile);
    else authReadyListeners.push(cb);
  }

  function notifyReady(user, profile) {
    while (authReadyListeners.length) {
      const fn = authReadyListeners.shift();
      try { fn(user, profile); } catch (e) { console.error(e); }
    }
  }

  async function enablePushNotifications() {
    if (!("Notification" in window)) {
      window.LuminaToast?.("Browser does not support push notifications.");
      return false;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      window.LuminaToast?.("Notification permission denied.");
      return false;
    }
    if (messaging && LUMINA_VAPID_KEY && !LUMINA_VAPID_KEY.startsWith("YOUR_")) {
      try {
        const reg = await navigator.serviceWorker.ready;
        const token = await messaging.getToken({ vapidKey: LUMINA_VAPID_KEY, serviceWorkerRegistration: reg });
        if (token && currentUser && db) {
          await db.ref(`users/${currentUser.uid}/fcmTokens/${token.replace(/[.#$\[\]]/g, "_")}`).set({ token, ts: Date.now() });
        }
      } catch (e) {
        console.warn("FCM token fetch skipped:", e);
      }
    }
    window.LuminaToast?.("Notifications enabled!");
    return true;
  }

  function setProfile(p) { currentProfile = p; }
  function syncNativeSessionFromFB(uid) {
    if (!uid) return;
    const apiBase = "https://luminachatnew.onrender.com";
    try { window.LuminaNativeNotifications?.syncSession?.(uid, apiBase); } catch (_) {}
    try { window.webkit?.messageHandlers?.luminaNotifications?.postMessage({ action: "syncSession", uid, apiBase }); } catch (_) {}
    try { window.LuminaAndroidNotif?.syncSession?.(uid, apiBase); } catch (_) {}
  }

  function notifyVerifiedReady(user, prof) {
    currentUser = user;
    currentProfile = prof;
    syncNativeSessionFromFB(user?.uid || prof?.uid);
    notifyReady(user, prof);
  }

  async function signOutUser() {
    try {
      stopPresenceHeartbeat();
      if (currentProfile?.uid) setPresence(currentProfile.uid, false);
      presenceUid = null;
    } catch (_) {}
    try { localStorage.removeItem("lumina_last_unlock_ts"); } catch (_) {}
    try { localStorage.removeItem("lumina_active_switch_uid"); } catch (_) {}
    try { localStorage.removeItem("lumina_stay_logged_in_uid"); } catch (_) {}
    try { window.LuminaAdmin?.lockSession?.({ silent: true, switchHome: true }); } catch (_) {}
    try {
      if (auth) await auth.signOut();
    } catch (_) {}
    currentUser = null;
    currentProfile = null;
    document.getElementById("admin-quick-btn")?.classList.add("hidden");
    document.getElementById("auth-overlay")?.classList.remove("hidden");
    window.LuminaToast?.("Signed out successfully.");
  }

  return {
    init,
    onReady,
    enablePushNotifications,
    requestPushToken: enablePushNotifications,
    setProfile,
    notifyVerifiedReady,
    setPendingSignupData,
    setAuthFlowMode,
    setPresence,
    getServerNow: () => Date.now() + serverTimeOffset,
    getServerTimeOffset: () => serverTimeOffset,
    saveAccountToSwitcher,
    signOut: signOutUser,
    getSavedAccounts,
    removeSavedAccount,
    addAnotherAccount,
    switchToAccount,
    isSuperAdmin,
    SUPER_ADMIN_EMAILS: LUMINA_SUPER_ADMIN_EMAILS,
    SUPER_ADMIN_EMAIL: LUMINA_SUPER_ADMIN_EMAIL,
    get isLive() { return isLive; },
    get auth() { return auth; },
    get db() { return db; },
    get user() { return currentUser; },
    get profile() { return currentProfile; },
    getProfile: () => currentProfile,
    set profile(p) { currentProfile = p; }
  };
})();
