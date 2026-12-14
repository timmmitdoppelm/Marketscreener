const V = "pulse-v12", SHELL = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "app.js"];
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
  e.respondWith((async () => {
    const cache = await caches.open(V);
    if (!data) {
      const cached = await fromCache(r);
      const update = fetch(r).then((res) => { if (res.ok) cache.put(r, res.clone()); return res; }).catch(() => null);
      if (cached) return cached;
      return (await update) || Response.error();
    }
    try {
      const res = await fetch(r);
      if (res.ok) cache.put(r, res.clone()).catch(() => {});
      return res;
    } catch {
      const cached = await cache.match(r);
      if (!cached) return Response.error();
      const headers = new Headers(cached.headers);
      headers.set("X-Pulse-Cache", "offline");
      return new Response(cached.body, { status: cached.status, headers });
    }
  })());
});
