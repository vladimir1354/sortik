const CACHE = "sortik-v3";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || (u.origin !== location.origin && u.host !== "cdnjs.cloudflare.com")) return;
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
