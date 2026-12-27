const CACHE = "sortik-v4";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    try {
      const res = await fetch(e.request, { cache: "no-cache" });
      if (res.ok) c.put(e.request, res.clone());
      return res;
    } catch (err) {
      return (await c.match(e.request)) || Response.error();
    }
  }));
});
