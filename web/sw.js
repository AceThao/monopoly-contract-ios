const CACHE = "monopoly-contract-10";
const FILES = [
  "./",
  "index.html",
  "styles.css",
  "game.js",
  "sync.js",
  "app.js",
  "manifest.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
  "favicon.ico",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const path = new URL(event.request.url).pathname;
  if (path.indexOf("/api/") !== -1) {
    event.respondWith(fetch(event.request));
    return;
  }
  if (event.request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(event.request);
        const type = (response.headers.get("content-type") || "").toLowerCase();
        if (response.ok && type.indexOf("text/html") !== -1) {
          cache.put("./", response.clone());
          return response;
        }
      } catch (error) { /* use the saved game page */ }
      const home = (await cache.match("./")) || (await cache.match("index.html"));
      if (home) return home;
      return fetch("./");
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(event.request);
      if (response.ok) cache.put(event.request, response.clone());
      return response;
    } catch (error) {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      if (event.request.mode === "navigate") {
        const home = await cache.match("index.html");
        if (home) return home;
      }
      throw error;
    }
  })());
});
