const V = "pulse-v24", SHELL = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "app.js"];
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const cache = await caches.open(V);
  await cache.addAll(SHELL);
  await cache.add(new Request("data.json", { cache: "no-cache" })).catch(() => {});
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => /^pulse-v\d+$/.test(x) && x !== V).map((x) => caches.delete(x)))).then(() => clients.claim())));
async function fromCache(request) {
  const cache = await caches.open(V);
  return (await cache.match(request)) || (request.mode === "navigate" ? cache.match("./") : null);
}
// data.json immer zuerst aus dem Netz, damit Kurse frisch bleiben.
// Die Seitendateien kommen aus dem Cache und werden im Hintergrund erneuert.
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  const data = new URL(r.url).pathname.endsWith("/data.json");
  if (!data) {
    const cachedPromise = fromCache(r);
    const update = (async () => {
      try {
        const cached = await cachedPromise;
        const res = await fetch(r).catch(() => null);
        if (!res || !res.ok) return;
        const path = new URL(r.url).pathname;
        if (cached && (r.mode === "navigate" || path.endsWith("/app.js") || path.endsWith("/index.html"))) {
          const fresh = await res.clone().text();
          const previous = await cached.clone().text();
          if (fresh !== previous) {
            const open = await self.clients.matchAll({ type: "window" });
            open.forEach((client) => client.postMessage({ type: "pulse-update" }));
          }
        }
        const cache = await caches.open(V);
        try { await cache.put(r, res.clone()); } catch { /* ein voller Cache darf die Antwort nicht verwerfen */ }
      } catch { /* Hintergrund-Update bleibt folgenlos */ }
    })();
    e.waitUntil(update);
    e.respondWith((async () => (await cachedPromise) || (await update, await fromCache(r)) || Response.error())());
    return;
  }
  const network = fetch(r).then((res) => ({ res, copy: res.clone() })).catch(() => null);
  e.waitUntil((async () => {
    const got = await network;
    if (!got || !got.res.ok) return;
    try {
      const cache = await caches.open(V);
      await cache.put(r, got.copy);
    } catch { /* Offline-Kopie ist optional */ }
  })());
  e.respondWith((async () => {
    const got = await network;
    if (got) return got.res;
    const cache = await caches.open(V);
    const cached = await cache.match(r);
    if (!cached) return Response.error();
    const headers = new Headers(cached.headers);
    headers.set("X-Pulse-Cache", "offline");
    return new Response(cached.body, { status: cached.status, headers });
  })());
});
