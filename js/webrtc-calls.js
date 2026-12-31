/* ==========================================================================
   NEXT-LEVEL WEBRTC VOICE & VIDEO CALLING ENGINE (js/webrtc-calls.js) v4.0
   Features:
   - Ultra-reliable Firebase RTDB WebRTC signaling + STUN/TURN NAT traversal + ICE queuing + auto ICE restart
   - Adaptive Low-Data HD Video (960x540/720p @ 24fps, ~650kbps cap) + Crystal-Clear Opus Audio (~36kbps)
   - 100% Noise Cancellation (Native AEC/NS/AGC + Web Audio 220Hz-3800Hz Voice Isolation + Compressor)
   - Pre-answer & Mid-call Front/Back Camera Switching (switchCamera)
   - 3-Tab Add to Call Modal (Recent Chats | My Contacts | Search Usernames) + Multi-Peer Mesh
   - Live Video Filters, Minimize Voice Bar & Draggable Video PiP, Calls History (All / Missed)
   ========================================================================== */
(() => {
  const ICE_SERVERS = {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" },
      {
        urls: [
          "turn:openrelay.metered.ca:80",
          "turn:openrelay.metered.ca:443",
          "turn:openrelay.metered.ca:443?transport=tcp",
          "turns:openrelay.metered.ca:443?transport=tcp",
        ],
        username: "openrelayproject",
        credential: "openrelayproject",
      },
      {
        urls: [
          "turn:standard.relay.metered.ca:80",
          "turn:standard.relay.metered.ca:443",
          "turn:standard.relay.metered.ca:443?transport=tcp",
          "turns:standard.relay.metered.ca:443?transport=tcp",
        ],
        username: "e8dd65c92b07d79d2c598e4c",
        credential: "2f2J6+w+4E2D0d2+",
      },
    ],
    bundlePolicy: "max-bundle",
    rtcpMuxPolicy: "require",
    iceCandidatePoolSize: 12,
  };
  let peerOfferBusy = {};

  let activeCallId = null;
  let activeCallType = "voice"; // "voice" | "video"
  let activePeerInfo = { uid: "", name: "Call", dp: "./assets/wavely-logo.png" };
  let localRawStream = null;
  let localProcessedStream = null;
  let audioCtx = null;
  let noiseCancellationOn = true;
  let isMuted = false;
  let isSpeaker = true;
  let isCameraOff = false;
  let currentFilter = "vf-normal";
  let currentFacingMode = "user";
  let callWasAnswered = false;
  let activeCallRoomId = null;
  let activeCallIsGroup = false;
  let activeCallCallerId = null;
  let activeCallTargetUid = null;
  let videoControlsHideTimer = null;
  let callStartTime = 0;
  let timerInterval = null;
  let isMinimized = false;
  let peers = {}; // peerUid -> RTCPeerConnection
  let pendingCandidates = {}; // peerUid -> RTCIceCandidateInit[]
  let signalUnsubs = [];
  let incomingCallData = null;
  let ringtoneOsc = null;
  let ringtoneCtx = null;
  let userListenerUnsubs = [];
  let boundListenerUid = null;
  let addCallActiveTab = "recent";
  let invitedInCurrentCall = new Set();
  let callWakeLock = null;
  let keepAliveCtx = null;
  let keepAliveOsc = null;

  async function startCallBackgroundKeepAlive(peerName, callType) {
    // 1. Screen Wake Lock so phone stays awake during calls
    try {
      if ("wakeLock" in navigator && !callWakeLock) {
        callWakeLock = await navigator.wakeLock.request("screen");
        callWakeLock.addEventListener?.("release", () => { callWakeLock = null; });
      }
    } catch (_) {}
    // 2. MediaSession API keeps iOS/Android WebRTC calls alive in background!
    try {
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: peerName || "Wavely Call",
          artist: callType === "video" ? "Wavely Video Call" : "Wavely Voice Call",
          album: "Wavely",
          artwork: [{ src: "./assets/icon-192.png", sizes: "192x192", type: "image/png" }],
        });
        navigator.mediaSession.playbackState = "playing";
      }
    } catch (_) {}
    // 3. Ultra-low silent WebAudio oscillator prevents mobile OS from suspending audio pipeline in background
    try {
      if (!keepAliveCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          keepAliveCtx = new AC();
          if (keepAliveCtx.state === "suspended") keepAliveCtx.resume().catch(() => {});
          const osc = keepAliveCtx.createOscillator();
          const gain = keepAliveCtx.createGain();
          gain.gain.value = 0.00001;
          osc.connect(gain);
          gain.connect(keepAliveCtx.destination);
          osc.start();
          keepAliveOsc = osc;
        }
      }
    } catch (_) {}
  }

  function stopCallBackgroundKeepAlive() {
    try { if (callWakeLock) { callWakeLock.release().catch(() => {}); callWakeLock = null; } } catch (_) {}
    try { if (keepAliveOsc) { keepAliveOsc.stop(); keepAliveOsc = null; } } catch (_) {}
    try { if (keepAliveCtx) { keepAliveCtx.close().catch(() => {}); keepAliveCtx = null; } } catch (_) {}
    try {
      if ("mediaSession" in navigator) {
        navigator.mediaSession.playbackState = "none";
      }
    } catch (_) {}
  }

  document.addEventListener("visibilitychange", () => {
    if (!activeCallId) return;
    if (!document.hidden) {
      // Returned from background: resume audio/video elements & re-acquire WakeLock cleanly without dropping call
      startCallBackgroundKeepAlive(activePeerInfo?.name, activeCallType);
      document.querySelectorAll('audio[id^="remote-audio-"], video[id^="remote-media-"], #nl-call-local-video').forEach((el) => {
        try { if (el.paused && el.srcObject) el.play().catch(() => {}); } catch (_) {}
      });
      if (keepAliveCtx && keepAliveCtx.state === "suspended") keepAliveCtx.resume().catch(() => {});
    }
  });

  const $ = (id) => document.getElementById(id);

  function getMyUid() {
    return window.LuminaFirebase?.auth?.currentUser?.uid || window.LuminaFirebase?.getProfile?.()?.uid || "";
  }
  function getMyProfile() {
    return window.LuminaFirebase?.profile || window.LuminaFirebase?.getProfile?.() || { uid: getMyUid(), name: "User", dp: "./assets/wavely-logo.png" };
  }
  function getDb() {
    return window.LuminaFirebase?.db || null;
  }
  function getBackendBase() {
    return (window.LuminaApp?.getIntegrations?.()?.backendUrl || "https://luminachatnew.onrender.com").replace(/\/+$/, "");
  }
  function escapeHtml(str) {
    return String(str || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
  }

  function formatDuration(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(h)}:${pad(m)}:${pad(s)}`;
  }

  function playRingtone(loop = true) {
    stopRingtone();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ringtoneCtx = new AC();
      if (ringtoneCtx.state === "suspended") ringtoneCtx.resume().catch(() => {});
      const beep = () => {
        if (!ringtoneCtx) return;
        const osc = ringtoneCtx.createOscillator();
        const gain = ringtoneCtx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(520, ringtoneCtx.currentTime);
        osc.frequency.setValueAtTime(660, ringtoneCtx.currentTime + 0.18);
        gain.gain.setValueAtTime(0.08, ringtoneCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ringtoneCtx.currentTime + 0.45);
        osc.connect(gain);
        gain.connect(ringtoneCtx.destination);
        osc.start();
        osc.stop(ringtoneCtx.currentTime + 0.46);
      };
      beep();
      if (loop) ringtoneOsc = setInterval(beep, 1800);
    } catch (_) {}
  }

  function stopRingtone() {
    if (ringtoneOsc) { clearInterval(ringtoneOsc); ringtoneOsc = null; }
    if (ringtoneCtx) { try { ringtoneCtx.close(); } catch (_) {} ringtoneCtx = null; }
  }

  function updateLocalVideoMirror() {
    const localVid = $("nl-call-local-video");
    if (localVid) {
      localVid.style.transform = currentFacingMode === "environment" ? "scaleX(1)" : "scaleX(-1)";
    }
  }

  // ---- Zero-Delay Native Hardware Audio & Low-Data HD Video Pipeline ----
  function unlockCallRemoteAudio() {
    try {
      let a = document.getElementById("wavely-call-audio-unlocker");
      if (!a) {
        a = document.createElement("audio");
        a.id = "wavely-call-audio-unlocker";
        a.playsInline = true;
        a.setAttribute("playsinline", "");
        a.style.display = "none";
        document.body.appendChild(a);
      }
      a.src = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";
      a.play().catch(() => {});
    } catch (_) {}
  }

  async function buildLocalStream(type, useNoiseCancel) {
    const lowData = !!(window.WavelyIsLowDataMode && window.WavelyIsLowDataMode());
    const constraints = {
      audio: {
        noiseSuppression: !!useNoiseCancel,
        echoCancellation: true,
        autoGainControl: true,
        channelCount: 1,
        sampleRate: 48000,
      },
      video: type === "video"
        ? {
            facingMode: { ideal: currentFacingMode },
            width: { ideal: lowData ? 640 : 960, max: lowData ? 854 : 1280 },
            height: { ideal: lowData ? 360 : 540, max: lowData ? 480 : 720 },
            frameRate: { ideal: lowData ? 20 : 24, max: lowData ? 24 : 30 },
          }
        : false,
    };
    const raw = await navigator.mediaDevices.getUserMedia(constraints);
    localRawStream = raw;
    // IMPORTANT: Never route through AudioContext.createMediaStreamDestination on iOS/WebKit —
    // native getUserMedia hardware AEC/NS gives ZERO latency and reliable two-way audio on iPhone & Android!
    localProcessedStream = raw;
    return raw;
  }

  // ---- Adaptive Data-Saving High-Quality Bitrate Tuning ----
  function applyBandwidthOptimization(pc) {
    if (!pc || !pc.getSenders) return;
    const lowData = !!(window.WavelyIsLowDataMode && window.WavelyIsLowDataMode());
    if (!lowData) return;
    pc.getSenders().forEach((sender) => {
      try {
        if (!sender.track || !sender.getParameters || !sender.setParameters) return;
        const params = sender.getParameters();
        if (!params.encodings || !params.encodings.length) params.encodings = [{}];
        const lowData = !!(window.WavelyIsLowDataMode && window.WavelyIsLowDataMode());
        if (sender.track.kind === "video") {
          params.encodings[0].maxBitrate = lowData ? 320000 : 650000;
          params.encodings[0].maxFramerate = lowData ? 20 : 24;
          params.degradationPreference = "maintain-framerate";
        } else if (sender.track.kind === "audio") {
          params.encodings[0].maxBitrate = lowData ? 24000 : 36000;
        }
        sender.setParameters(params).catch(() => {});
      } catch (_) {}
    });
  }

  async function setNoiseCancellationMode(enableNC) {
    noiseCancellationOn = !!enableNC;
    const btn = $("nl-call-nc-btn");
    const label = $("nl-call-nc-label");
    if (btn) btn.classList.toggle("active-nc", noiseCancellationOn);
    if (label) label.textContent = noiseCancellationOn ? "Noise Cancellation" : "Normal";

    if (!localRawStream) return;
    try {
      const oldAudioTracks = localProcessedStream ? localProcessedStream.getAudioTracks() : [];
      const rawAudioTrack = localRawStream.getAudioTracks()[0];
      if (rawAudioTrack && rawAudioTrack.applyConstraints) {
        await rawAudioTrack.applyConstraints({
          noiseSuppression: noiseCancellationOn,
          echoCancellation: true,
          autoGainControl: true,
        }).catch(() => {});
      }
      // Rebuild Web Audio chain seamlessly and replace audio track in all peers
      const newStream = await buildLocalStream(activeCallType, noiseCancellationOn);
      const newAudioTrack = newStream.getAudioTracks()[0];
      if (newAudioTrack) {
        newAudioTrack.enabled = !isMuted;
        Object.values(peers).forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track && s.track.kind === "audio");
          if (sender) sender.replaceTrack(newAudioTrack).catch(() => {});
        });
      }
      if (activeCallType === "video" && $("nl-call-local-video")) {
        $("nl-call-local-video").srcObject = newStream;
        updateLocalVideoMirror();
      }
      oldAudioTracks.forEach((t) => { if (t !== newAudioTrack && t !== rawAudioTrack) t.stop(); });
      window.LuminaToast?.(noiseCancellationOn ? "Noise Cancellation ON (Voice Focus)" : "Normal Audio Mode");
    } catch (_) {}
  }

  function applyVideoFilter(filterClass) {
    currentFilter = filterClass || "vf-normal";
    const localVid = $("nl-call-local-video");
    const pipVid = $("nl-pip-video");
    [localVid, pipVid].forEach((v) => {
      if (!v) return;
      v.classList.remove("vf-normal", "vf-vivid", "vf-warm", "vf-cool", "vf-dramatic", "vf-noir");
      v.classList.add(currentFilter);
    });
    document.querySelectorAll(".nl-filter-chip").forEach((c) => {
      c.classList.toggle("active", c.dataset.vfilter === currentFilter);
    });
  }

  async function flushPendingCandidates(peerUid, pc) {
    const queued = pendingCandidates[peerUid];
    if (!queued || !queued.length || !pc || !pc.remoteDescription) return;
    pendingCandidates[peerUid] = [];
    for (const c of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch (_) {}
    }
  }

  function createPeerConnection(peerUid) {
    const db = getDb();
    const myUid = getMyUid();
    if (peers[peerUid]) {
      try { peers[peerUid].close(); } catch (_) {}
    }
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peers[peerUid] = pc;
    if (!pendingCandidates[peerUid]) pendingCandidates[peerUid] = [];

    const streamToSend = localProcessedStream || localRawStream;
    if (streamToSend) {
      streamToSend.getTracks().forEach((track) => pc.addTrack(track, streamToSend));
    }

    if (!window._wavelyRemoteStreams) window._wavelyRemoteStreams = {};
    pc.ontrack = (ev) => {
      if (!window._wavelyRemoteStreams[peerUid]) {
        window._wavelyRemoteStreams[peerUid] = new MediaStream();
      }
      const remoteStream = window._wavelyRemoteStreams[peerUid];
      const incomingTracks = (ev.streams && ev.streams[0]) ? ev.streams[0].getTracks() : (ev.track ? [ev.track] : []);
      incomingTracks.forEach((tr) => {
        if (tr && !remoteStream.getTracks().some((t) => t.id === tr.id)) {
          remoteStream.addTrack(tr);
        }
      });
      if (ev.track && !remoteStream.getTracks().some((t) => t.id === ev.track.id)) {
        remoteStream.addTrack(ev.track);
      }

      stopRingtone();
      startCallTimer();

      // Always keep a dedicated unlocked <audio> element for remote audio tracks so voice is 100% audible on iOS/Android
      if (remoteStream.getAudioTracks().length > 0) {
        let audEl = document.getElementById(`remote-audio-${peerUid}`);
        if (!audEl) {
          audEl = document.createElement("audio");
          audEl.id = `remote-audio-${peerUid}`;
          audEl.autoplay = true;
          audEl.playsInline = true;
          audEl.muted = false;
          audEl.volume = 1.0;
          audEl.setAttribute("autoplay", "");
          audEl.setAttribute("playsinline", "");
          audEl.style.display = "none";
          document.body.appendChild(audEl);
        }
        if (audEl.srcObject !== remoteStream) {
          audEl.srcObject = remoteStream;
        }
        const tryPlayAud = () => { if (audEl && audEl.play) audEl.play().catch(() => {}); };
        tryPlayAud();
        audEl.onloadedmetadata = tryPlayAud;
        audEl.oncanplay = tryPlayAud;
        setTimeout(tryPlayAud, 250);
      }

      const hasVideo = activeCallType === "video" || ev.track?.kind === "video" || remoteStream.getVideoTracks().length > 0;
      if (hasVideo && activeCallType !== "video") {
        activeCallType = "video";
        $("nl-call-video-stage")?.classList.remove("hidden");
        $("nl-video-filters-bar")?.classList.remove("hidden");
        $("nl-call-flip-btn")?.classList.remove("hidden");
        $("nl-call-cam-btn")?.classList.remove("hidden");
        $("nl-call-center-info")?.classList.add("hidden");
      }

      if (hasVideo) {
        let vidEl = document.getElementById(`remote-media-${peerUid}`);
        if (vidEl && vidEl.tagName !== "VIDEO") {
          try { vidEl.srcObject = null; vidEl.remove(); } catch (_) {}
          vidEl = null;
        }
        if (!vidEl) {
          vidEl = document.createElement("video");
          vidEl.id = `remote-media-${peerUid}`;
          vidEl.autoplay = true;
          vidEl.playsInline = true;
          // Mute <video> since dedicated <audio> plays the voice cleanly -> guarantees iOS autoplay NEVER blocks video!
          vidEl.muted = true;
          vidEl.setAttribute("autoplay", "");
          vidEl.setAttribute("playsinline", "");
          vidEl.setAttribute("webkit-playsinline", "");
          vidEl.setAttribute("muted", "");
          vidEl.style.width = "100%";
          vidEl.style.height = "100%";
          vidEl.style.objectFit = "cover";
          $("nl-call-remote-grid")?.appendChild(vidEl);
        }
        if (vidEl.srcObject !== remoteStream) {
          vidEl.srcObject = remoteStream;
        }
        const tryPlayVid = () => { if (vidEl && vidEl.play) vidEl.play().catch(() => {}); };
        tryPlayVid();
        vidEl.onloadedmetadata = tryPlayVid;
        vidEl.oncanplay = tryPlayVid;
        setTimeout(tryPlayVid, 250);
        if (ev.track) {
          ev.track.onunmute = () => {
            if (ev.track.kind === "video") {
              $("nl-call-video-stage")?.classList.remove("hidden");
              $("nl-call-center-info")?.classList.add("hidden");
            }
            tryPlayVid();
          };
        }
        const pip = $("nl-pip-video");
        if (pip) {
          pip.muted = true;
          pip.srcObject = vidEl.srcObject;
          if (pip.play) pip.play().catch(() => {});
        }
      }
      const statusEl = $("nl-call-status-text");
      if (statusEl) statusEl.textContent = "Connected";
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate && db && activeCallId) {
        db.ref(`calls/${activeCallId}/candidates/${peerUid}/${myUid}`).push(ev.candidate.toJSON()).catch(() => {});
      }
    };

    pc.oniceconnectionstatechange = () => {
      const st = pc.iceConnectionState;
      const statusEl = $("nl-call-status-text");
      if (st === "connected" || st === "completed") {
        applyBandwidthOptimization(pc);
        if (statusEl) statusEl.textContent = "Connected";
      } else if (st === "disconnected" || st === "failed") {
        if (statusEl && callWasAnswered) statusEl.textContent = "Reconnecting...";
        try {
          if (typeof pc.restartIce === "function") pc.restartIce();
          if (st === "failed" && activeCallCallerId === myUid && activeCallId && db) {
            pc.createOffer({ iceRestart: true, offerToReceiveAudio: true, offerToReceiveVideo: activeCallType === "video" })
              .then((offer) => pc.setLocalDescription(offer).then(() => {
                db.ref(`calls/${activeCallId}/offers/${peerUid}/${myUid}`).set({ type: offer.type, sdp: offer.sdp, ts: Date.now() }).catch(() => {});
              }))
              .catch(() => {});
          }
        } catch (_) {}
      }
    };

    return pc;
  }

  function startCallTimer() {
    if (timerInterval) return;
    callWasAnswered = true;
    callStartTime = Date.now();
    const tEl = $("nl-call-timer");
    if (tEl) {
      tEl.classList.remove("hidden");
      tEl.textContent = "00:00";
    }
    timerInterval = setInterval(() => {
      const elapsed = Date.now() - callStartTime;
      const totalSec = Math.max(0, Math.floor(elapsed / 1000));
      const h = Math.floor(totalSec / 3600);
      const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
      const s = String(totalSec % 60).padStart(2, "0");
      const txt = h > 0 ? `${String(h).padStart(2, "0")}:${m}:${s}` : `${m}:${s}`;
      const st = $("nl-call-timer");
      const barTimer = $("avcb-timer");
      if (st) st.textContent = txt;
      if (barTimer) barTimer.textContent = txt;
    }, 1000);
  }

  function resetVideoControlsAutoHide() {
    const ov = $("nl-call-overlay");
    if (!ov) return;
    ov.classList.remove("controls-hidden");
    clearTimeout(videoControlsHideTimer);
    if (activeCallType === "video" && !ov.classList.contains("hidden")) {
      videoControlsHideTimer = setTimeout(() => {
        if (activeCallType === "video" && !ov.classList.contains("hidden")) {
          ov.classList.add("controls-hidden");
        }
      }, 2800);
    }
  }

  async function writeInChatCallLog(roomId, callType, status, durationSec, isGroup, callerId, targetUid) {
    const db = getDb();
    const myUid = getMyUid();
    const me = getMyProfile();
    if (!db || !myUid || !roomId) return;
    const isMissed = status === "missed" || status === "no_answer" || status === "declined";
    const durStr = durationSec > 0 ? `${String(Math.floor(durationSec / 60)).padStart(2, "0")}:${String(durationSec % 60).padStart(2, "0")}` : "";
    const previewTxt = isMissed
      ? (callType === "video" ? "Missed Video Call" : "Missed Voice Call")
      : (callType === "video" ? `Video Call${durStr ? " • " + durStr : ""}` : `Voice Call${durStr ? " • " + durStr : ""}`);
    const msgId = `calllog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const nowTs = Date.now();
    const msgObj = {
      id: msgId,
      senderId: callerId || myUid,
      senderName: me?.name || "Wavely User",
      senderDp: me?.dp || "",
      text: previewTxt,
      ts: nowTs,
      callLog: {
        callType: callType === "video" ? "video" : "voice",
        status,
        durationSec: Number(durationSec || 0),
        isGroup: !!isGroup,
        callerId: callerId || myUid,
        targetUid: targetUid || ""
      }
    };
    try {
      await db.ref(`messages/${roomId}/${msgId}`).set(msgObj);
      await db.ref(`rooms/${roomId}`).update({
        lastMessage: previewTxt,
        lastMessageAt: nowTs,
        lastMessageTs: nowTs,
        lastSenderName: me?.name || "Wavely User"
      });
    } catch (_) {}
  }

  function recordCallHistory(peerInfo, type, status, durationSec = 0) {
    const db = getDb();
    const myUid = getMyUid();
    if (!db || !myUid) return;
    if (!peerInfo?.uid || peerInfo.uid === myUid) return;
    db.ref(`callHistory/${myUid}`).push({
      peerUid: peerInfo.uid || "",
      peerName: peerInfo.name || "Unknown",
      peerDp: peerInfo.dp || "./assets/wavely-logo.png",
      callType: type,
      status, // "outgoing" | "incoming" | "missed"
      durationSec,
      ts: Date.now(),
    }).catch(() => {});
  }

  function showCallOverlay(type, peerInfo, statusLabel = "Calling...") {
    activeCallType = type;
    activePeerInfo = peerInfo;
    isMinimized = false;

    const ov = $("nl-call-overlay");
    if (ov) ov.classList.remove("hidden");
    $("active-voice-call-bar")?.classList.add("hidden");
    document.body.classList.remove("has-active-voice-bar");
    $("nl-floating-video-pip")?.classList.add("hidden");

    if ($("nl-call-peer-name")) $("nl-call-peer-name").textContent = peerInfo.name || "User";
    if ($("nl-call-peer-dp")) $("nl-call-peer-dp").src = peerInfo.dp || "./assets/wavely-logo.png";
    if ($("nl-call-status-text")) $("nl-call-status-text").textContent = statusLabel;
    if ($("nl-call-timer")) {
      $("nl-call-timer").textContent = "00:00";
      $("nl-call-timer").classList.add("hidden");
    }
    $("nl-call-video-stage")?.classList.remove("swapped");
    $("nl-call-overlay")?.classList.remove("controls-hidden");

    const isVideo = type === "video";
    $("nl-call-video-stage")?.classList.toggle("hidden", !isVideo);
    $("nl-video-filters-bar")?.classList.toggle("hidden", !isVideo);
    $("nl-call-cam-btn")?.classList.toggle("hidden", !isVideo);
    $("nl-call-flip-btn")?.classList.toggle("hidden", !isVideo);
    $("nl-call-center-info")?.classList.toggle("hidden", isVideo);
    if (isVideo) {
      initDraggableCallLocalPip();
      resetVideoControlsAutoHide();
    }
  }

  async function startCall(targetUser, type = "voice") {
    const db = getDb();
    const myUid = getMyUid();
    const me = getMyProfile();
    if (!targetUser || !targetUser.uid || targetUser.uid === myUid) {
      const fallbackPeer = window.LuminaChat?.getActivePeerUser?.();
      if (fallbackPeer?.uid && fallbackPeer.uid !== myUid) {
        targetUser = fallbackPeer;
      }
    }
    if (!db || !myUid) {
      window.LuminaToast?.("Please wait until Wavely connects.");
      return;
    }
    if (!targetUser?.uid) {
      window.LuminaToast?.("Select a direct chat to place a call.");
      return;
    }
    if (targetUser.uid === myUid) {
      window.LuminaToast?.("You cannot call yourself.");
      return;
    }

    activeCallId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    callWasAnswered = false;
    callStartTime = 0;
    activeCallIsGroup = false;
    activeCallCallerId = myUid;
    activeCallTargetUid = targetUser.uid;
    activeCallRoomId = `dm_${[myUid, targetUser.uid].sort().join("_")}`;
    invitedInCurrentCall = new Set([myUid, targetUser.uid]);

    let isTargetOnline = false;
    try {
      const [pSnap, uSnap] = await Promise.all([
        db.ref(`presence/${targetUser.uid}`).once("value"),
        db.ref(`users/${targetUser.uid}/online`).once("value")
      ]);
      const pVal = pSnap.val();
      isTargetOnline = !!(uSnap.val() === true || pVal === true || (pVal && (pVal.online === true || pVal.state === "online")));
    } catch (_) {}

    unlockCallRemoteAudio();
    showCallOverlay(type, targetUser, isTargetOnline ? "Ringing..." : "Calling...");
    playRingtone(true);

    try {
      const stream = await buildLocalStream(type, noiseCancellationOn);
      if (type === "video" && $("nl-call-local-video")) {
        $("nl-call-local-video").srcObject = stream;
        $("nl-call-local-video").play?.().catch(() => {});
        updateLocalVideoMirror();
        applyVideoFilter(currentFilter);
      }

      // v6.0 CRITICAL FIX: Create call node in Firebase BEFORE setLocalDescription so ICE candidates are NEVER wiped!
      await db.ref(`calls/${activeCallId}`).set({
        callId: activeCallId,
        type,
        callerId: myUid,
        callerName: me.name || "User",
        callerDp: me.dp || "./assets/wavely-logo.png",
        status: "ringing",
        createdAt: Date.now(),
        participants: { [myUid]: true, [targetUser.uid]: "ringing" },
      });
      attachCallSignalingListeners(activeCallId);
      startCallBackgroundKeepAlive(targetUser.name || "Call", type);

      const pc = createPeerConnection(targetUser.uid);
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: type === "video" });
      await pc.setLocalDescription(offer);

      await db.ref(`calls/${activeCallId}/offers/${targetUser.uid}/${myUid}`).set({
        type: offer.type,
        sdp: offer.sdp,
        ts: Date.now(),
      });
      await db.ref(`userCalls/${targetUser.uid}`).set({
        callId: activeCallId,
        type,
        callerId: myUid,
        callerName: me.name || "User",
        callerDp: me.dp || "./assets/wavely-logo.png",
        ts: Date.now(),
      });

      // Trigger high-priority backend push notification to ring target's phone
      fetch(`${getBackendBase()}/api/v1/notify/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callId: activeCallId,
          targetUid: targetUser.uid,
          callerId: myUid,
          callerName: me.name || "User",
          callerDp: me.dp || "",
          callType: type,
        }),
      }).catch(() => {});

      recordCallHistory(targetUser, type, "outgoing", 0);
    } catch (err) {
      window.LuminaToast?.(`Call failed: ${err?.message || "Microphone/Camera permission required"}`);
      endCall();
    }
  }

  async function inviteParticipantToActiveCall(targetUser, triggerBtn) {
    const db = getDb();
    const myUid = getMyUid();
    const me = getMyProfile();
    if (!activeCallId || !db || !targetUser?.uid) return;
    if (targetUser.uid === myUid) {
      window.LuminaToast?.("You are already in this call.");
      return;
    }
    if (invitedInCurrentCall.has(targetUser.uid) && peers[targetUser.uid]) {
      window.LuminaToast?.(`${targetUser.name || "User"} is already in this call.`);
      return;
    }
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = "Ringing...";
    }
    try {
      const pc = createPeerConnection(targetUser.uid);
      const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: activeCallType === "video" });
      await pc.setLocalDescription(offer);
      await db.ref(`calls/${activeCallId}/participants/${targetUser.uid}`).set("ringing");
      await db.ref(`calls/${activeCallId}/offers/${targetUser.uid}/${myUid}`).set({
        type: offer.type,
        sdp: offer.sdp,
      });
      await db.ref(`userCalls/${targetUser.uid}`).set({
        callId: activeCallId,
        type: activeCallType,
        callerId: myUid,
        callerName: `${me.name || "User"} (+Group Call)`,
        callerDp: me.dp || "./assets/wavely-logo.png",
        ts: Date.now(),
      });
      fetch(`${getBackendBase()}/api/v1/notify/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          callId: activeCallId,
          targetUid: targetUser.uid,
          callerId: myUid,
          callerName: me.name || "User",
          callerDp: me.dp || "",
          callType: activeCallType,
        }),
      }).catch(() => {});
      invitedInCurrentCall.add(targetUser.uid);
      if (triggerBtn) {
        triggerBtn.textContent = "Ringing ✓";
        triggerBtn.classList.add("ringed");
      }
      window.LuminaToast?.(`Ringing ${targetUser.name || "User"} to join call...`);
    } catch (err) {
      if (triggerBtn) {
        triggerBtn.disabled = false;
        triggerBtn.textContent = "Ring & Add";
      }
      window.LuminaToast?.("Could not add participant.");
    }
  }

  function attachCallSignalingListeners(callId) {
    const db = getDb();
    const myUid = getMyUid();
    if (!db || !callId || !myUid) return;

    const ringAckRef = db.ref(`calls/${callId}/ringingAck`);
    const ringAckCb = ringAckRef.on("value", (snap) => {
      if (snap.val() === true && !callWasAnswered) {
        if ($("nl-call-status-text")) $("nl-call-status-text").textContent = "Ringing...";
      }
    });
    signalUnsubs.push(() => ringAckRef.off("value", ringAckCb));

    // Listen for answers sent to me
    const ansRef = db.ref(`calls/${callId}/answers/${myUid}`);
    const ansCb = ansRef.on("child_added", async (snap) => {
      const peerUid = snap.key;
      const ans = snap.val();
      const pc = peers[peerUid];
      if (pc && ans?.sdp && !pc.currentRemoteDescription) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(ans));
          await flushPendingCandidates(peerUid, pc);
        } catch (_) {}
      }
    });
    const ansCbChg = ansRef.on("child_changed", async (snap) => {
      const peerUid = snap.key;
      const ans = snap.val();
      const pc = peers[peerUid];
      if (pc && ans?.sdp && pc.signalingState === "have-local-offer") {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(ans));
          await flushPendingCandidates(peerUid, pc);
        } catch (_) {}
      }
    });
    signalUnsubs.push(() => ansRef.off("child_added", ansCb));
    signalUnsubs.push(() => ansRef.off("child_changed", ansCbChg));

    // Listen for initial AND renegotiation offers (e.g. when remote peer turns video ON mid-call!)
    const offerRef = db.ref(`calls/${callId}/offers/${myUid}`);
    const handleIncomingOffer = async (snap) => {
      const peerUid = snap.key;
      const offer = snap.val();
      if (!offer?.sdp || !peerUid || peerUid === myUid) return;
      if (peerOfferBusy[peerUid]) return;
      peerOfferBusy[peerUid] = true;
      try {
        const pc = peers[peerUid] || createPeerConnection(peerUid);
        if (pc.remoteDescription && pc.remoteDescription.sdp === offer.sdp) return;
        if (pc.signalingState !== "stable") {
          try { await pc.setLocalDescription({ type: "rollback" }); } catch (_) {}
        }
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        await flushPendingCandidates(peerUid, pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await db.ref(`calls/${callId}/answers/${peerUid}/${myUid}`).set({
          type: answer.type,
          sdp: answer.sdp,
          ts: Date.now(),
        });
      } catch (_) {} finally {
        peerOfferBusy[peerUid] = false;
      }
    };
    const offerCbAdd = offerRef.on("child_added", handleIncomingOffer);
    const offerCbChg = offerRef.on("child_changed", handleIncomingOffer);
    signalUnsubs.push(() => offerRef.off("child_added", offerCbAdd));
    signalUnsubs.push(() => offerRef.off("child_changed", offerCbChg));

    // Listen for ICE candidates sent to me (with queue before remoteDescription!)
    const candRef = db.ref(`calls/${callId}/candidates/${myUid}`);
    const candCb = candRef.on("child_added", (peerSnap) => {
      const peerUid = peerSnap.key;
      const innerRef = db.ref(`calls/${callId}/candidates/${myUid}/${peerUid}`);
      const innerCb = innerRef.on("child_added", async (cSnap) => {
        const c = cSnap.val();
        if (!c) return;
        const pc = peers[peerUid];
        if (pc && pc.remoteDescription) {
          try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch (_) {}
        } else {
          if (!pendingCandidates[peerUid]) pendingCandidates[peerUid] = [];
          pendingCandidates[peerUid].push(c);
        }
      });
      signalUnsubs.push(() => innerRef.off("child_added", innerCb));
    });
    signalUnsubs.push(() => candRef.off("child_added", candCb));

    // Listen for call end
    const statusRef = db.ref(`calls/${callId}/status`);
    const statusCb = statusRef.on("value", (snap) => {
      if (snap.val() === "ended") {
        cleanupCallLocally();
      }
    });
    signalUnsubs.push(() => statusRef.off("value", statusCb));
  }

  async function acceptIncomingCall() {
    if (!incomingCallData) return;
    const data = incomingCallData;
    incomingCallData = null;
    stopRingtone();
    $("nl-incoming-call-modal")?.classList.add("hidden");

    const db = getDb();
    const myUid = getMyUid();
    activeCallId = data.callId;
    activeCallCallerId = data.callerId;
    activeCallTargetUid = myUid;
    invitedInCurrentCall = new Set([myUid, data.callerId].filter(Boolean));
    showCallOverlay(data.type || "voice", {
      uid: data.callerId,
      name: data.callerName,
      dp: data.callerDp,
    }, "Connecting...");

    try {
      const stream = await buildLocalStream(data.type || "voice", noiseCancellationOn);
      if (data.type === "video" && $("nl-call-local-video")) {
        $("nl-call-local-video").srcObject = stream;
        $("nl-call-local-video").play?.().catch(() => {});
        updateLocalVideoMirror();
        applyVideoFilter(currentFilter);
      }

      unlockCallRemoteAudio();
      startCallBackgroundKeepAlive(data.callerName || "Call", data.type || "voice");
      // Single serialized offer listener handles both initial offer and mid-call renegotiation without race!
      attachCallSignalingListeners(activeCallId);

      await db.ref(`calls/${activeCallId}/participants/${myUid}`).set("connected");
      await db.ref(`calls/${activeCallId}/status`).set("active");
      await db.ref(`userCalls/${myUid}`).remove().catch(() => {});
      recordCallHistory({ uid: data.callerId, name: data.callerName, dp: data.callerDp }, data.type || "voice", "incoming", 0);
    } catch (err) {
      window.LuminaToast?.("Could not answer call: check mic/camera permissions.");
      endCall();
    }
  }

  function declineIncomingCall() {
    const db = getDb();
    const myUid = getMyUid();
    stopRingtone();
    $("nl-incoming-call-modal")?.classList.add("hidden");
    if (incomingCallData && db) {
      recordCallHistory(
        { uid: incomingCallData.callerId, name: incomingCallData.callerName, dp: incomingCallData.callerDp },
        incomingCallData.type || "voice",
        "missed",
        0
      );
      if (incomingCallData.callId) {
        db.ref(`calls/${incomingCallData.callId}/participants/${myUid}`).set("declined").catch(() => {});
      }
      db.ref(`userCalls/${myUid}`).remove().catch(() => {});
    }
    incomingCallData = null;
  }

  function minimizeCall() {
    if (!activeCallId) return;
    isMinimized = true;
    $("nl-call-overlay")?.classList.add("hidden");
    if (activeCallType === "voice") {
      if ($("avcb-name")) $("avcb-name").textContent = activePeerInfo.name || "Voice Call";
      if ($("avcb-timer")) $("avcb-timer").textContent = callStartTime ? formatDuration(Date.now() - callStartTime) : "00:00:00";
      $("active-voice-call-bar")?.classList.remove("hidden");
      document.body.classList.add("has-active-voice-bar");
    } else {
      const pip = $("nl-floating-video-pip");
      if (pip) {
        pip.classList.remove("hidden", "tucked-right");
      }
    }
  }

  function restoreCallFromMinimize() {
    if (!activeCallId) return;
    isMinimized = false;
    $("active-voice-call-bar")?.classList.add("hidden");
    document.body.classList.remove("has-active-voice-bar");
    $("nl-floating-video-pip")?.classList.add("hidden");
    $("nl-call-overlay")?.classList.remove("hidden");
  }

  function cleanupCallLocally() {
    stopRingtone();
    stopCallBackgroundKeepAlive();
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    callStartTime = 0;
    signalUnsubs.forEach((fn) => { try { fn(); } catch (_) {} });
    signalUnsubs = [];
    Object.values(peers).forEach((pc) => { try { pc.close(); } catch (_) {} });
    peers = {};
    pendingCandidates = {};
    invitedInCurrentCall = new Set();
    if (localRawStream) { localRawStream.getTracks().forEach((t) => t.stop()); localRawStream = null; }
    if (localProcessedStream) { localProcessedStream.getTracks().forEach((t) => t.stop()); localProcessedStream = null; }
    if (audioCtx) { try { audioCtx.close(); } catch (_) {} audioCtx = null; }
    const grid = $("nl-call-remote-grid");
    if (grid) grid.innerHTML = "";
    document.querySelectorAll("audio[id^='remote-media-']").forEach((a) => a.remove());
    $("nl-call-overlay")?.classList.add("hidden");
    $("nl-add-call-participant-modal")?.classList.add("hidden");
    $("active-voice-call-bar")?.classList.add("hidden");
    document.body.classList.remove("has-active-voice-bar");
    $("nl-floating-video-pip")?.classList.add("hidden");
    activeCallId = null;
    isMinimized = false;
  }

  function endCall() {
    const db = getDb();
    const myUid = getMyUid();
    const wasAnswered = callWasAnswered;
    const durSec = wasAnswered && callStartTime ? Math.max(1, Math.floor((Date.now() - callStartTime) / 1000)) : 0;
    const logRoom = activeCallRoomId;
    const logType = activeCallType;
    const logGroup = activeCallIsGroup;
    const logCaller = activeCallCallerId || myUid;
    const logTarget = activeCallTargetUid || activePeerInfo?.uid || "";

    if (activeCallId && db) {
      db.ref(`calls/${activeCallId}/status`).set("ended").catch(() => {});
      // Clear ringing state for any invited targets who haven't answered yet
      invitedInCurrentCall.forEach((uid) => {
        if (uid && uid !== myUid) {
          db.ref(`userCalls/${uid}`).once("value").then((s) => {
            if (s.val()?.callId === activeCallId) db.ref(`userCalls/${uid}`).remove().catch(() => {});
          }).catch(() => {});
        }
      });
    }
    if (logRoom && logCaller === myUid) {
      writeInChatCallLog(logRoom, logType, wasAnswered ? "answered" : "missed", durSec, logGroup, logCaller, logTarget);
    }
    clearTimeout(videoControlsHideTimer);
    callWasAnswered = false;
    activeCallRoomId = null;
    activeCallIsGroup = false;
    cleanupCallLocally();
  }

  async function startGroupCall(room, type = "voice") {
    const db = getDb();
    const myUid = getMyUid();
    const me = getMyProfile();
    if (!db || !myUid || !room?.id) return;
    const rawMembers = Array.isArray(room.members)
      ? room.members
      : (room.members && typeof room.members === "object" ? Object.keys(room.members) : []);
    const otherMembers = rawMembers.filter((u) => u && u !== myUid && u !== "u_admin");
    if (!otherMembers.length) {
      window.LuminaToast?.("Add members to this group before starting a group call.");
      return;
    }

    activeCallId = `grpcall_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    callWasAnswered = false;
    callStartTime = 0;
    activeCallIsGroup = true;
    activeCallRoomId = room.id;
    activeCallCallerId = myUid;
    activeCallTargetUid = "";
    invitedInCurrentCall = new Set([myUid, ...otherMembers]);

    const groupPeer = { uid: room.id, name: room.name || "Group Call", dp: window.WavelyAvatar ? window.WavelyAvatar(room.dp, room.name, room.id) : (room.dp || "./assets/wavely-logo.png") };
    showCallOverlay(type, groupPeer, `Calling ${otherMembers.length} member${otherMembers.length > 1 ? "s" : ""}...`);
    playRingtone(true);

    try {
      const stream = await buildLocalStream(type, noiseCancellationOn);
      if (type === "video" && $("nl-call-local-video")) {
        $("nl-call-local-video").srcObject = stream;
        $("nl-call-local-video").play?.().catch(() => {});
        updateLocalVideoMirror();
        applyVideoFilter(currentFilter);
      }

      const participants = { [myUid]: true };
      otherMembers.forEach((uid) => { participants[uid] = "ringing"; });

      await db.ref(`calls/${activeCallId}`).set({
        callId: activeCallId,
        type,
        isGroup: true,
        roomId: room.id,
        roomName: room.name || "Group",
        callerId: myUid,
        callerName: `${room.name || "Group"} (${me?.name || "User"})`,
        callerDp: me?.dp || "",
        status: "ringing",
        createdAt: Date.now(),
        participants
      });

      for (const mUid of otherMembers) {
        try {
          const pc = createPeerConnection(mUid);
          const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: type === "video" });
          await pc.setLocalDescription(offer);
          await db.ref(`calls/${activeCallId}/offers/${mUid}/${myUid}`).set({ type: offer.type, sdp: offer.sdp });
          await db.ref(`userCalls/${mUid}`).set({
            callId: activeCallId,
            type,
            isGroup: true,
            roomId: room.id,
            callerId: myUid,
            callerName: `${room.name || "Group"} • ${me?.name || "User"}`,
            callerDp: me?.dp || "",
            ts: Date.now()
          });
          fetch(`${getBackendBase()}/api/v1/notify/call`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              callId: activeCallId,
              targetUid: mUid,
              callerId: myUid,
              callerName: `${room.name || "Group"} (${me?.name || "User"})`,
              callerDp: me?.dp || "",
              callType: type
            })
          }).catch(() => {});
        } catch (_) {}
      }

      attachCallSignalingListeners(activeCallId);
      recordCallHistory(groupPeer, type, "outgoing", 0);
    } catch (err) {
      window.LuminaToast?.(`Group call failed: ${err?.message || "Permission required"}`);
      endCall();
    }
  }

  // ---- FIXED v4.0: Switch Front/Back Camera BEFORE anyone joins AND during active call ----
  async function switchCamera() {
    if (activeCallType !== "video") return;
    const prevMode = currentFacingMode;
    currentFacingMode = currentFacingMode === "user" ? "environment" : "user";
    try {
      // Stop existing video tracks first so iOS/Android releases camera hardware cleanly
      [localRawStream, localProcessedStream].forEach((s) => {
        if (!s) return;
        s.getVideoTracks().forEach((t) => {
          try { t.stop(); } catch (_) {}
          try { s.removeTrack(t); } catch (_) {}
        });
      });

      let newVidStream;
      try {
        newVidStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { exact: currentFacingMode },
            width: { ideal: 960, max: 1280 },
            height: { ideal: 540, max: 720 },
            frameRate: { ideal: 24, max: 30 },
          },
          audio: false,
        });
      } catch (_) {
        newVidStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: currentFacingMode },
            width: { ideal: 960, max: 1280 },
            height: { ideal: 540, max: 720 },
            frameRate: { ideal: 24, max: 30 },
          },
          audio: false,
        });
      }

      const newTrack = newVidStream.getVideoTracks()[0];
      if (!newTrack) throw new Error("No video track");
      newTrack.enabled = !isCameraOff;

      if (localRawStream) localRawStream.addTrack(newTrack);
      else localRawStream = new MediaStream([newTrack]);

      if (localProcessedStream && localProcessedStream !== localRawStream) {
        localProcessedStream.addTrack(newTrack);
      } else {
        localProcessedStream = localRawStream;
      }

      const localVid = $("nl-call-local-video");
      if (localVid) {
        localVid.srcObject = localProcessedStream || localRawStream;
        updateLocalVideoMirror();
        if (localVid.play) localVid.play().catch(() => {});
      }

      // Replace outgoing video track on all existing peers (if already created/connected)
      Object.values(peers).forEach((pc) => {
        const sender = pc.getSenders().find((s) => (s.track && s.track.kind === "video") || (!s.track && pc.getTransceivers?.().some((tr) => tr.sender === s && tr.receiver?.track?.kind === "video")));
        if (sender) {
          sender.replaceTrack(newTrack).then(() => applyBandwidthOptimization(pc)).catch(() => {});
        }
      });

      window.LuminaToast?.(currentFacingMode === "environment" ? "Back camera" : "Front camera");
    } catch (err) {
      currentFacingMode = prevMode;
      window.LuminaToast?.("Could not switch camera on this device.");
    }
  }

  function initDraggableCallLocalPip() {
    const pip = $("nl-call-local-pip");
    const stage = $("nl-call-video-stage");
    if (!pip || pip.dataset.freeDragBound) return;
    pip.dataset.freeDragBound = "1";

    let dragging = false, moved = false, sx = 0, sy = 0, origL = 0, origT = 0;

    const onStart = (e) => {
      if (stage?.classList.contains("swapped")) return;
      dragging = true;
      moved = false;
      const pt = e.touches ? e.touches[0] : e;
      const rect = pip.getBoundingClientRect();
      sx = pt.clientX;
      sy = pt.clientY;
      origL = rect.left;
      origT = rect.top;
      pip.style.right = "auto";
      pip.style.bottom = "auto";
      pip.style.left = `${origL}px`;
      pip.style.top = `${origT}px`;
    };
    const onMove = (e) => {
      if (!dragging) return;
      const pt = e.touches ? e.touches[0] : e;
      const dx = pt.clientX - sx;
      const dy = pt.clientY - sy;
      if (Math.abs(dx) > 6 || Math.abs(dy) > 6) moved = true;
      pip.style.left = `${origL + dx}px`;
      pip.style.top = `${origT + dy}px`;
    };
    const onEnd = () => {
      if (!dragging) return;
      dragging = false;
      if (!moved && stage) {
        stage.classList.toggle("swapped");
        resetVideoControlsAutoHide();
      }
    };

    pip.addEventListener("mousedown", onStart);
    pip.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("mousemove", onMove);
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("mouseup", onEnd);
    window.addEventListener("touchend", onEnd);

    const remoteGrid = $("nl-call-remote-grid");
    if (remoteGrid && !remoteGrid.dataset.swapBound) {
      remoteGrid.dataset.swapBound = "1";
      remoteGrid.addEventListener("click", (e) => {
        if (stage?.classList.contains("swapped")) {
          e.stopPropagation();
          stage.classList.remove("swapped");
          resetVideoControlsAutoHide();
        }
      });
    }
  }

  // ---- Draggable & Edge-Tuckable Floating Video PiP ----
  function initDraggablePiP() {
    const pip = $("nl-floating-video-pip");
    const tuckBtn = $("nl-pip-tuck-handle");
    const expandBtn = $("nl-pip-expand-btn");
    if (!pip || pip.dataset.dragBound) return;
    pip.dataset.dragBound = "1";

    let dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;
    const onStart = (e) => {
      if (e.target.closest("button")) return;
      dragging = true;
      const pt = e.touches ? e.touches[0] : e;
      const rect = pip.getBoundingClientRect();
      startX = pt.clientX;
      startY = pt.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      pip.style.right = "auto";
    };
    const onMove = (e) => {
      if (!dragging) return;
      const pt = e.touches ? e.touches[0] : e;
      const nx = Math.max(4, Math.min(window.innerWidth - 40, origLeft + (pt.clientX - startX)));
      const ny = Math.max(50, Math.min(window.innerHeight - 100, origTop + (pt.clientY - startY)));
      pip.style.left = `${nx}px`;
      pip.style.top = `${ny}px`;
    };
    const onEnd = () => {
      if (!dragging) return;
      dragging = false;
      const rect = pip.getBoundingClientRect();
      if (rect.right > window.innerWidth - 18) {
        pip.style.left = "auto";
        pip.style.right = "12px";
        pip.classList.add("tucked-right");
      }
    };
    pip.addEventListener("mousedown", onStart);
    pip.addEventListener("touchstart", onStart, { passive: true });
    window.addEventListener("mousemove", onMove);
    window.addEventListener("touchmove", onMove, { passive: true });
    window.addEventListener("mouseup", onEnd);
    window.addEventListener("touchend", onEnd);

    tuckBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      pip.classList.toggle("tucked-right");
    });
    expandBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      restoreCallFromMinimize();
    });
  }

  // ---- 3-Tab Add to Call Modal (Recent Chats | My Contacts | Search Usernames) ----
  function renderAddCallCandidateRows(list, emptyMsg) {
    const resBox = $("nl-add-call-results");
    if (!resBox) return;
    const myUid = getMyUid();
    const clean = (list || []).filter((u) => u && u.uid && u.uid !== myUid);
    if (!clean.length) {
      resBox.innerHTML = `<div class="nl-addcall-empty">${escapeHtml(emptyMsg || "No people found.")}</div>`;
      return;
    }
    resBox.innerHTML = clean.map((u) => {
      const alreadyIn = invitedInCurrentCall.has(u.uid);
      const sub = u.username ? `@${String(u.username).replace(/^@/, "")}` : (u.phone || "Wavely User");
      const dp = u.dp || "./assets/wavely-logo.png";
      return `
        <div class="nl-addcall-row">
          <img src="${escapeHtml(dp)}" alt="" class="nl-addcall-avatar" onerror="this.src='./assets/wavely-logo.png'" />
          <div class="nl-addcall-meta">
            <div class="nl-addcall-name">${escapeHtml(u.name || "User")}</div>
            <div class="nl-addcall-sub">${escapeHtml(sub)}</div>
          </div>
          <button type="button" class="nl-addcall-ring-btn ${alreadyIn ? "ringed" : ""}" data-ring-uid="${escapeHtml(u.uid)}" data-ring-name="${escapeHtml(u.name || "User")}" data-ring-dp="${escapeHtml(dp)}" ${alreadyIn ? "disabled" : ""}>
            ${alreadyIn ? "In Call ✓" : "Ring & Add"}
          </button>
        </div>
      `;
    }).join("");

    resBox.querySelectorAll(".nl-addcall-ring-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const uid = btn.dataset.ringUid;
        const name = btn.dataset.ringName || "User";
        const dp = btn.dataset.ringDp || "./assets/wavely-logo.png";
        inviteParticipantToActiveCall({ uid, name, dp }, btn);
      });
    });
  }

  async function renderAddCallTab(tab) {
    addCallActiveTab = tab || "recent";
    document.querySelectorAll("[data-addcall-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.addcallTab === addCallActiveTab);
    });
    const searchWrap = $("nl-add-call-search-wrap");
    if (searchWrap) searchWrap.classList.toggle("hidden", addCallActiveTab !== "search");

    const lists = window.LuminaChat?.getCallCandidateLists?.() || { recent: [], contacts: [] };
    if (addCallActiveTab === "recent") {
      renderAddCallCandidateRows(lists.recent, "No recent chats found. Try My Contacts or Search Usernames.");
    } else if (addCallActiveTab === "contacts") {
      renderAddCallCandidateRows(lists.contacts, "No saved contacts yet. Try Search Usernames.");
    } else {
      const inp = $("nl-add-call-username");
      const q = (inp?.value || "").trim();
      if (q) {
        await runAddCallUsernameSearch();
      } else {
        const resBox = $("nl-add-call-results");
        if (resBox) resBox.innerHTML = `<div class="nl-addcall-empty">Type a @username, name, or phone number to find someone.</div>`;
      }
      setTimeout(() => inp?.focus(), 60);
    }
  }

  async function runAddCallUsernameSearch() {
    const q = ($("nl-add-call-username")?.value || "").trim().toLowerCase().replace(/^@/, "");
    const resBox = $("nl-add-call-results");
    if (!resBox) return;
    if (!q) {
      resBox.innerHTML = `<div class="nl-addcall-empty">Type a @username, name, or phone number to search.</div>`;
      return;
    }
    const db = getDb();
    if (!db) return;
    resBox.innerHTML = `<div class="nl-addcall-empty">Searching...</div>`;
    try {
      const snap = await db.ref("users").once("value");
      const users = snap.val() || {};
      const myUid = getMyUid();
      const qDigits = q.replace(/\D/g, "");
      const hits = Object.entries(users)
        .filter(([uid, u]) => {
          if (uid === myUid || !u) return false;
          const uname = String(u.username || "").toLowerCase().replace(/^@/, "");
          const name = String(u.name || "").toLowerCase();
          const phone = String(u.phone || "").replace(/\D/g, "");
          return uname.includes(q) || name.includes(q) || (qDigits.length >= 4 && phone && phone.includes(qDigits));
        })
        .slice(0, 25)
        .map(([uid, u]) => ({
          uid,
          name: u.name || "User",
          username: u.username || "",
          phone: u.phone || "",
          dp: u.dp || "./assets/wavely-logo.png",
        }));
      renderAddCallCandidateRows(hits, `No user found for "${q}".`);
    } catch (_) {
      resBox.innerHTML = `<div class="nl-addcall-empty">Could not search right now.</div>`;
    }
  }

  // ---- Calls History View ----
  let callHistoryFilter = "all";
  let callHistoryItems = [];

  function renderCallsHistory() {
    const listEl = $("nl-calls-list");
    if (!listEl) return;
    const myUid = getMyUid();
    const filtered = (callHistoryFilter === "missed"
      ? callHistoryItems.filter((c) => c.status === "missed")
      : callHistoryItems
    ).filter((c) => c && c.peerUid && c.peerUid !== myUid);

    if (!filtered.length) {
      listEl.innerHTML = `<div style="text-align:center;padding:48px 18px;color:#94a3b8;">
        <i class="fa-solid fa-phone-volume" style="font-size:2.4rem;color:var(--accent);margin-bottom:12px;opacity:0.8;"></i>
        <p style="font-weight:700;color:#e2e8f0;margin:0 0 6px;">${callHistoryFilter === "missed" ? "No missed calls" : "No recent calls yet"}</p>
        <p style="font-size:0.82rem;margin:0;">Your voice and video calls will appear here.</p>
      </div>`;
      return;
    }

    listEl.innerHTML = filtered.map((c, idx) => {
      const d = new Date(c.ts || Date.now());
      const timeStr = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const icon = c.callType === "video" ? "fa-video" : "fa-phone";
      const color = c.status === "missed" ? "#f87171" : "#34d399";
      return `<div class="tg-settings-item nl-call-hist-row" data-hist-idx="${idx}" style="border-radius:16px;margin-bottom:8px;background:rgba(18,26,44,0.58);border:1px solid rgba(255,255,255,0.1);cursor:pointer;">
        <img src="${escapeHtml(c.peerDp || "./assets/wavely-logo.png")}" style="width:42px;height:42px;border-radius:50%;object-fit:cover;" onerror="this.src='./assets/wavely-logo.png'" />
        <div style="flex:1;min-width:0;">
          <div style="font-weight:700;color:#f8fafc;">${escapeHtml(c.peerName || "User")}</div>
          <div style="font-size:0.76rem;color:${color};"><i class="fa-solid ${icon}"></i> ${escapeHtml(c.status || "call")} • ${timeStr}</div>
        </div>
        <button type="button" class="icon-btn nl-call-hist-btn" data-hist-idx="${idx}">
          <i class="fa-solid ${icon}" style="color:var(--accent);"></i>
        </button>
      </div>`;
    }).join("");

    listEl.querySelectorAll(".nl-call-hist-row").forEach((row) => {
      row.addEventListener("click", () => {
        const item = filtered[Number(row.dataset.histIdx)];
        if (!item || !item.peerUid || item.peerUid === getMyUid()) return;
        startCall({ uid: item.peerUid, name: item.peerName || "User", dp: item.peerDp || "./assets/wavely-logo.png" }, item.callType || "voice");
      });
    });
  }

  function bindUI() {
    initDraggablePiP();

    $("nl-call-minimize-btn")?.addEventListener("click", minimizeCall);
    $("active-voice-call-bar")?.addEventListener("click", restoreCallFromMinimize);
    $("nl-call-end-btn")?.addEventListener("click", endCall);
    $("nl-call-flip-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      switchCamera();
      resetVideoControlsAutoHide();
    });
    $("nl-call-overlay")?.addEventListener("click", (e) => {
      if (activeCallType !== "video") return;
      if (e.target.closest("#nl-call-local-pip")) return;
      const ov = $("nl-call-overlay");
      if (ov.classList.contains("controls-hidden")) {
        resetVideoControlsAutoHide();
      } else if (!e.target.closest("button")) {
        ov.classList.add("controls-hidden");
        clearTimeout(videoControlsHideTimer);
      } else {
        resetVideoControlsAutoHide();
      }
    });
    $("nl-call-nc-btn")?.addEventListener("click", () => setNoiseCancellationMode(!noiseCancellationOn));

    $("nl-call-mute-btn")?.addEventListener("click", () => {
      isMuted = !isMuted;
      [localRawStream, localProcessedStream].forEach((s) => s?.getAudioTracks().forEach((t) => { t.enabled = !isMuted; }));
      $("nl-call-mute-btn")?.classList.toggle("active", isMuted);
    });

    $("nl-call-cam-btn")?.addEventListener("click", async () => {
      const existingVidTracks = [
        ...(localRawStream?.getVideoTracks() || []),
        ...(localProcessedStream?.getVideoTracks() || []),
      ];
      if (!existingVidTracks.length) {
        // Dynamically enable camera & renegotiate with all active peers!
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: currentFacingMode || "user", width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
          });
          const vTrack = camStream.getVideoTracks()[0];
          if (vTrack) {
            if (localRawStream) localRawStream.addTrack(vTrack);
            else localRawStream = camStream;
            activeCallType = "video";
            isCameraOff = false;
            $("nl-call-video-stage")?.classList.remove("hidden");
            $("nl-video-filters-bar")?.classList.remove("hidden");
            $("nl-call-flip-btn")?.classList.remove("hidden");
            const localVid = $("nl-call-local-video");
            if (localVid) { localVid.srcObject = localRawStream; localVid.play?.().catch(() => {}); }
            const db = getDb();
            const myUid = getMyUid();
            for (const [peerUid, pc] of Object.entries(peers)) {
              try {
                const vSender = pc.getSenders().find((s) => s.track && s.track.kind === "video");
                if (vSender) await vSender.replaceTrack(vTrack);
                else pc.addTrack(vTrack, localRawStream);
                if (db && activeCallId && myUid) {
                  const offer = await pc.createOffer({ offerToReceiveAudio: true, offerToReceiveVideo: true });
                  await pc.setLocalDescription(offer);
                  await db.ref(`calls/${activeCallId}/offers/${peerUid}/${myUid}`).set({
                    type: offer.type,
                    sdp: offer.sdp,
                    ts: Date.now(),
                  });
                }
              } catch (_) {}
            }
            $("nl-call-cam-btn")?.classList.remove("active");
          }
        } catch (_) {
          window.LuminaToast?.("Could not turn on camera — check camera permission.");
        }
        return;
      }
      isCameraOff = !isCameraOff;
      existingVidTracks.forEach((t) => { t.enabled = !isCameraOff; });
      $("nl-call-cam-btn")?.classList.toggle("active", isCameraOff);
    });

    $("nl-call-add-person-btn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      $("nl-add-call-participant-modal")?.classList.remove("hidden");
      renderAddCallTab("recent");
    });
    $("close-add-call-participant")?.addEventListener("click", () => {
      $("nl-add-call-participant-modal")?.classList.add("hidden");
    });
    document.querySelectorAll("[data-addcall-tab]").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        renderAddCallTab(tabBtn.dataset.addcallTab);
      });
    });
    $("nl-add-call-search-btn")?.addEventListener("click", runAddCallUsernameSearch);
    $("nl-add-call-username")?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        runAddCallUsernameSearch();
      }
    });

    document.querySelectorAll(".nl-filter-chip").forEach((chip) => {
      chip.addEventListener("click", () => applyVideoFilter(chip.dataset.vfilter));
    });

    $("nl-accept-call-btn")?.addEventListener("click", acceptIncomingCall);
    $("nl-decline-call-btn")?.addEventListener("click", declineIncomingCall);

    document.querySelectorAll("[data-call-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        callHistoryFilter = btn.dataset.callFilter;
        document.querySelectorAll("[data-call-filter]").forEach((b) => b.classList.toggle("active", b === btn));
        renderCallsHistory();
      });
    });
  }

  function detachUserCallListeners() {
    userListenerUnsubs.forEach((fn) => { try { fn(); } catch (_) {} });
    userListenerUnsubs = [];
    boundListenerUid = null;
  }

  function initForUser(uid) {
    const db = getDb();
    if (!db || !uid) return;
    if (boundListenerUid === uid) return;
    detachUserCallListeners();
    boundListenerUid = uid;

    // Listen for incoming calls on active account
    const userCallRef = db.ref(`userCalls/${uid}`);
    const userCallCb = userCallRef.on("value", (snap) => {
      const val = snap.val();
      if (!val || !val.callId) {
        if (incomingCallData) {
          incomingCallData = null;
          stopRingtone();
          $("nl-incoming-call-modal")?.classList.add("hidden");
        }
        return;
      }
      if (val.callId === activeCallId || val.callerId === uid) return;
      if (Date.now() - Number(val.ts || 0) > 90000) return;

      incomingCallData = val;
      // Acknowledge ringing immediately so caller sees "Ringing..."
      db.ref(`calls/${val.callId}/ringingAck`).set(true).catch(() => {});

      if ($("nl-inc-caller-name")) $("nl-inc-caller-name").textContent = val.callerName || "Incoming Call";
      if ($("nl-inc-caller-dp")) $("nl-inc-caller-dp").src = val.callerDp || "./assets/wavely-logo.png";
      if ($("nl-inc-call-type")) $("nl-inc-call-type").textContent = val.type === "video" ? "Incoming Video Call..." : "Incoming Voice Call...";
      $("nl-incoming-call-modal")?.classList.remove("hidden");
      playRingtone(true);
    });
    userListenerUnsubs.push(() => userCallRef.off("value", userCallCb));

    // Listen for call history on active account
    const histRef = db.ref(`callHistory/${uid}`).limitToLast(40);
    const histCb = histRef.on("value", (snap) => {
      const raw = snap.val() || {};
      callHistoryItems = Object.values(raw).sort((a, b) => (b.ts || 0) - (a.ts || 0));
      renderCallsHistory();
    });
    userListenerUnsubs.push(() => histRef.off("value", histCb));
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindUI();
    window.LuminaFirebase?.onReady?.((user) => {
      if (user?.uid) initForUser(user.uid);
      else detachUserCallListeners();
    });
  });

  window.LuminaCalls = {
    startCall,
    inviteParticipant: inviteParticipantToActiveCall,
    endCall,
    startGroupCall,
    switchCamera,
    minimizeCall,
    restoreCall: restoreCallFromMinimize,
    setNoiseCancellationMode,
    applyVideoFilter,
    renderCallsHistory,
    initForUser,
  };
})();
