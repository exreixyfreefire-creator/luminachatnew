/* ==========================================================================
   INDEXEDDB LOCAL MEDIA CACHE (js/media-cache-idb.js)
   Caches viewed photos, voice notes & stickers locally on the user's device
   so media stays viewable offline and even after the server's 30-day TTL cleanup!
   ========================================================================== */
(() => {
  const DB_NAME = "LuminaChatMediaCacheV1";
  const STORE_NAME = "media_blobs";
  const MAX_CACHED_ITEMS = 500;
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) return resolve(null);
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "url" });
          store.createIndex("ts", "ts", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    });
    return dbPromise;
  }

  async function getCachedBlobUrl(url) {
    if (!url || !url.startsWith("http")) return url;
    const db = await openDB();
    if (!db) return url;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(url);
        req.onsuccess = () => {
          const rec = req.result;
          if (rec && rec.blob) {
            resolve(URL.createObjectURL(rec.blob));
          } else {
            resolve(null);
          }
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async function cacheMediaUrl(url) {
    if (!url || !url.startsWith("http")) return;
    const db = await openDB();
    if (!db) return;
    try {
      const existing = await getCachedBlobUrl(url);
      if (existing) return existing;
      const res = await fetch(url, { mode: "cors" });
      if (!res.ok) return null;
      const blob = await res.blob();
      // Skip caching huge >25MB videos in browser IndexedDB to preserve phone storage
      if (blob.size > 25 * 1024 * 1024) return null;
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put({ url, blob, ts: Date.now(), size: blob.size });
      pruneIfNeeded(db);
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }

  function pruneIfNeeded(db) {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const countReq = store.count();
      countReq.onsuccess = () => {
        if (countReq.result <= MAX_CACHED_ITEMS) return;
        const idx = store.index("ts");
        let toRemove = countReq.result - MAX_CACHED_ITEMS;
        idx.openCursor().onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (cursor && toRemove > 0) {
            cursor.delete();
            toRemove -= 1;
            cursor.continue();
          }
        };
      };
    } catch {}
  }

  // Auto-cache images inside chat messages & fallback to IndexedDB if server TTL expired
  function bindAutoCacheObserver() {
    const list = document.getElementById("chat-messages-list");
    if (!list) return;
    const processImages = () => {
      list.querySelectorAll("img[src^='http']").forEach((img) => {
        if (img.dataset.idbBound) return;
        img.dataset.idbBound = "1";
        const origUrl = img.src;
        img.addEventListener("load", () => {
          cacheMediaUrl(origUrl).catch(() => {});
        }, { once: true });
        img.addEventListener("error", async () => {
          const cached = await getCachedBlobUrl(origUrl);
          if (cached) img.src = cached;
        }, { once: true });
      });
    };
    new MutationObserver(processImages).observe(list, { childList: true, subtree: true });
    processImages();
  }

  document.addEventListener("DOMContentLoaded", bindAutoCacheObserver);

  window.LuminaMediaCache = {
    getCachedBlobUrl,
    cacheMediaUrl,
  };
})();
