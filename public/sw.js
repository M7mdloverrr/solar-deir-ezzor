// SOLAR DEIR EZZOR service worker: offline shell + cache-first static assets, network-first pages.
const VERSION = "sdz-v1";
const SHELL = ["/offline", "/icons/icon-192.png", "/icons/logo.svg"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // Never cache private/admin data.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/admin") || url.pathname.startsWith("/rep") || url.pathname.startsWith("/order")) return;
  const isStatic = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/files/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/fonts/");
  if (isStatic) {
    e.respondWith(caches.open(VERSION).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((res) => {
      if (res.ok && !url.search) caches.open(VERSION).then((c) => c.put(req, res.clone()));
      return res;
    }).catch(async () => (await caches.match(req)) || (await caches.match("/offline")) || Response.error()));
  }
});
