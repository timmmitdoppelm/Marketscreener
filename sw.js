const V = "pulse-v34", DATA_WAIT_MS = 3500;
const SHELL = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "app.js?v=" + V];
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const cache = await caches.open(V);
  await cache.addAll(SHELL.map((url) => new Request(url, { cache: "reload" })));
  await cache.add(new Request("data.json", { cache: "reload" })).catch(() => {});
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => /^pulse-v\d+$/.test(x) && x !== V).map((x) => caches.delete(x)))).then(() => clients.claim())));
async function fromCache(request) {
  const cache = await caches.open(V);
  return (await cache.match(request)) || (request.mode === "navigate" ? cache.match("./") : null);
}
function offlineCopy(cached) {
  const headers = new Headers(cached.headers);
  headers.set("X-Pulse-Cache", "offline");
  return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers });
}
// data.json: Netz und Cache laufen gegeneinander. Nach 3,5 s gewinnt der gespeicherte Stand.
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  const data = new URL(r.url).pathname.endsWith("/data.json");
  if (!data) {
    const cachedPromise = fromCache(r);
    const update = (async () => {
      try {
        const cached = await cachedPromise;
        const res = await fetch(new Request(r, { cache: "reload" })).catch(() => null);
        if (!res || !res.ok) return;
        const path = new URL(r.url).pathname;
        const shellFile = r.mode === "navigate" || /\/(?:app\.js|index\.html)$/.test(path);
        if (cached && shellFile) {
          const fresh = await res.clone().text();
          const previous = await cached.clone().text();
          if (fresh !== previous) {
            const open = await self.clients.matchAll({ type: "window" });
            open.forEach((client) => client.postMessage({ type: "pulse-update" }));
          }
          return;
        }
        const cache = await caches.open(V);
        try { await cache.put(r, res.clone()); } catch { /* ein voller Cache darf die Antwort nicht verwerfen */ }
      } catch { /* Hintergrund-Update bleibt folgenlos */ }
    })();
    e.waitUntil(update);
    e.respondWith((async () => (await cachedPromise) || (await update, await fromCache(r)) || Response.error())());
    return;
  }
  const network = fetch(r).then((res) => ({ res, copy: res.ok ? res.clone() : null })).catch(() => null);
  e.waitUntil((async () => {
    const got = await network;
    if (!got || !got.copy) return;
    try {
      const cache = await caches.open(V);
      await cache.put(r, got.copy);
    } catch { /* Offline-Kopie ist optional */ }
  })());
  e.respondWith((async () => {
    let timer;
    const deadline = new Promise((resolve) => { timer = setTimeout(() => resolve(null), DATA_WAIT_MS); });
    const fresh = network.then((got) => (got && got.res.ok ? got.res : null));
    const winner = await Promise.race([fresh, deadline]);
    clearTimeout(timer);
    if (winner) return winner;
    const cache = await caches.open(V);
    const cached = await cache.match(r);
    if (cached) return offlineCopy(cached);
    const late = await fresh;
    return late || Response.error();
  })());
});
