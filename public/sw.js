/* Only the door page works offline. Everything else goes straight to the network and is never cached here. */
const CACHE = "door-v1";
const isDoor = (u) => /^\/work\/[^/]+\/door$/.test(u.pathname), isStatic = (u) => u.pathname.startsWith("/_next/static/") || u.pathname.startsWith("/logos/");
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (isStatic(u)) e.respondWith((async () => { const c = await caches.open(CACHE), hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); const from = e.clientId ? await self.clients.get(e.clientId) : null; if (r.ok && from && isDoor(new URL(from.url))) c.put(e.request, r.clone()); return r; })());
  else if (e.request.mode === "navigate" && isDoor(u)) e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try { const r = await fetch(e.request, { signal: AbortSignal.timeout(6000) }); if (r.ok && !r.redirected) c.put(u.pathname, r.clone()); return r; }
    catch { return (await c.match(u.pathname)) ?? new Response("<h1>Offline</h1><p>Open this page once with internet, then it works without.</p>", { status: 503, headers: { "Content-Type": "text/html" } }); }
  })());
});
/* The page sends the files it already loaded, because the first visit happens before this worker is in control. */
self.addEventListener("message", (e) => {
  if (e.data?.type === "keep") e.waitUntil((async () => { const c = await caches.open(CACHE); await Promise.all(e.data.urls.map(async (url) => { try { if (!(await c.match(url))) await c.add(url); } catch { /* one missing file must not stop the rest */ } })); e.source?.postMessage({ type: "kept" }); })());
  if (e.data?.type === "forget") e.waitUntil(caches.delete(CACHE));
});
