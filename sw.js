const CACHE = "sortik-v2";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || (u.origin !== location.origin && u.host !== "cdnjs.cloudflare.com")) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const saved = await c.match(e.request);
    if (saved) return saved;
    const res = await fetch(e.request);
    if (res.ok) c.put(e.request, res.clone());
    return res;
  }));
});