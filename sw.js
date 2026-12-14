const V = "pulse-v7", SHELL = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "app.js"];
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const cache = await caches.open(V);
  await cache.addAll(SHELL);
  await cache.add(new Request("data.json", { cache: "no-cache" })).catch(() => {});
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => /^pulse-v\d+$/.test(x) && x !== V).map((x) => caches.delete(x)))).then(() => clients.claim())));
// Network-first (frische data.json), Cache als Offline-Fallback
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(r);
      if (res.ok) { const copy = res.clone(); await caches.open(V).then((c) => c.put(r, copy)).catch(() => {}); }
      return res;
    } catch {
      const cache = await caches.open(V);
      const cached = await cache.match(r) || (r.mode === "navigate" ? await cache.match("./") : null);
      if (!cached) return Response.error();
      if (new URL(r.url).pathname.endsWith("/data.json")) {
        const headers = new Headers(cached.headers);
        headers.set("X-Pulse-Cache", "offline");
        return new Response(cached.body, { status: cached.status, headers });
      }
      return cached;
    }
  })());
});
