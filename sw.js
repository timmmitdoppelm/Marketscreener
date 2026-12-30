const V = "pulse-d04413c4", DATA_WAIT_MS = 3500;
const SHELL = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "app.js?v=" + V, "chat.js?v=" + V, "playbooks.css", "playbooks.js", "playbook-martin.html", "playbook-qulla.html", "playbook-gcr.html"];
function retired(name) {
  return name !== V && (/^pulse-[0-9a-f]{8}$/.test(name) || /^pulse-v\d+$/.test(name));
}
self.addEventListener("install", (e) => e.waitUntil((async () => {
  const cache = await caches.open(V);
  await cache.addAll(SHELL.map((url) => new Request(url, { cache: "reload" })));
  await cache.add(new Request("data.json", { cache: "reload" })).catch(() => {});
  await self.skipWaiting();
})()));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter(retired).map((key) => caches.delete(key)))).then(() => clients.claim())));
async function fromCache(request) {
  const cache = await caches.open(V);
  return (await cache.match(request)) || (request.mode === "navigate" ? cache.match("./") : null);
}
function offlineCopy(cached) {
  const headers = new Headers(cached.headers);
  headers.set("X-Pulse-Cache", "offline");
  return new Response(cached.body, { status: cached.status, statusText: cached.statusText, headers });
}
function withFrameGuard(request, response) {
  if (!response || request.mode !== "navigate" || response.type === "opaque" || response.type === "error") return response;
  const headers = new Headers(response.headers);
  const csp = headers.get("Content-Security-Policy");
  if (csp && /(?:^|;)\s*frame-ancestors\b/i.test(csp)) return response;
  headers.set("Content-Security-Policy", csp ? csp + "; frame-ancestors 'none'" : "frame-ancestors 'none'");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
// data.json: Netz und Cache laufen gegeneinander. Nach 3,5 s gewinnt der gespeicherte Stand.
self.addEventListener("fetch", (e) => {
  const r = e.request;
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  const data = new URL(r.url).pathname.endsWith("/data.json");
  if (!data) {
    // Der Vergleichs-Klon entsteht, bevor respondWith den Body liest.
    const hitPromise = fromCache(r).then((response) => (response ? { response, compare: response.clone() } : null));
    const update = (async () => {
      try {
        const hit = await hitPromise;
        const res = await fetch(new Request(r, { cache: "no-cache" })).catch(() => null);
        if (!res || !res.ok || res.status === 304) return;
        const path = new URL(r.url).pathname;
        const shellFile = r.mode === "navigate" || /\/(?:app\.js|chat\.js|index\.html)$/.test(path);
        if (hit && shellFile) {
          const fresh = await res.clone().text();
          if (!fresh) return;
          const previous = await hit.compare.text();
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
    e.respondWith((async () => {
      const hit = await hitPromise;
      if (hit) return withFrameGuard(r, hit.response);
      await update;
      return withFrameGuard(r, (await fromCache(r)) || Response.error());
    })());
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
