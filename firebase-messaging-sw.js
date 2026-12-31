/* ============================================================
   WAVELY v3.3 — SERVICE WORKER (PWA + FCM PUSH + BACKGROUND DELIVERY/RING ACK)
   ============================================================ */

importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js");

const CACHE_NAME = "wavely-v4.9-shell";
const BACKEND_API = "https://luminachatnew.onrender.com";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./css/style.css",
  "./manifest.json",
  "./assets/wavely-logo.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});

const SW_FIREBASE_CONFIG = {
  apiKey: "AIzaSyAAt77-RKW1kFuPcf51S9SbHgiTrvdcUEU",
  authDomain: "lumina-chat-app-691eb.firebaseapp.com",
  databaseURL: "https://lumina-chat-app-691eb-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "lumina-chat-app-691eb",
  storageBucket: "lumina-chat-app-691eb.firebasestorage.app",
  messagingSenderId: "1045454812141",
  appId: "1:1045454812141:web:423f79a5d8020f0aed2de4",
  measurementId: "G-VCNWQQKRZQ"
};

function sendBackgroundAck(data) {
  if (!data) return Promise.resolve();
  // 1. Incoming Call Push received over mobile data -> flip caller UI from "Calling..." to "Ringing..."
  if ((data.pushType === "incoming_call" || data.callId) && data.callId) {
    return fetch(`${BACKEND_API}/api/v1/call/ring-ack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callId: String(data.callId),
        recipientUid: String(data.recipientUid || "")
      })
    }).catch(() => {});
  }
  // 2. Chat Message Push received over mobile data -> flip sender message from 1 tick to 2 grey ticks (✓✓ Delivered)
  if (data.roomId && data.messageId && data.recipientUid) {
    return fetch(`${BACKEND_API}/api/v1/delivery/ack`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        roomId: String(data.roomId),
        messageId: String(data.messageId),
        recipientUid: String(data.recipientUid)
      })
    }).catch(() => {});
  }
  return Promise.resolve();
}

try {
  if (!firebase.apps.length) firebase.initializeApp(SW_FIREBASE_CONFIG);
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage((payload) => {
    const data = payload.data || {};
    const notif = payload.notification || {};
    const isCall = data.pushType === "incoming_call" || !!data.callId;
    const title = notif.title || data.title || (isCall ? "Incoming Wavely Call" : "Wavely");
    const body = notif.body || data.body || (isCall ? "Tap to answer call" : "New message");
    const icon = data.senderDp || notif.icon || "./assets/icon-192.png";

    // Immediately acknowledge delivery / ringing back to backend AND keep SW alive until both complete!
    return Promise.all([
      sendBackgroundAck(data),
      self.registration.showNotification(title, {
      body,
      icon,
      badge: "./assets/icon-192.png",
      tag: isCall ? ("call_" + data.callId) : (data.roomId || "wavely_alert"),
      renotify: true,
      requireInteraction: isCall,
      vibrate: isCall ? [300, 150, 300, 150, 300] : [120, 60, 120],
      data: { url: data.clickUrl || "./" }
      })
    ]);
  });
} catch {}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || "./";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const client of list) {
        if ("focus" in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(targetUrl);
    })
  );
});
