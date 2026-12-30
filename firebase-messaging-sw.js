/* ============================================================
   WAVELY v2.1 — SERVICE WORKER (PWA + FCM PUSH)
   ============================================================ */

importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js");

const CACHE_NAME = "wavely-v2.1-shell";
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

try {
  if (!firebase.apps.length) firebase.initializeApp(SW_FIREBASE_CONFIG);
  const messaging = firebase.messaging();
  messaging.onBackgroundMessage((payload) => {
    const data = payload.data || {};
    const notif = payload.notification || {};
    const title = notif.title || data.title || "Wavely";
    const body = notif.body || data.body || "New update available";
    const icon = data.senderDp || notif.icon || "./assets/icon-192.png";
    self.registration.showNotification(title, {
      body,
      icon,
      badge: "./assets/icon-192.png",
      tag: data.roomId || "lumina_alert",
      renotify: true,
      data: { url: data.clickUrl || "./" }
    });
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
