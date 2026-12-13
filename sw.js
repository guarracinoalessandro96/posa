/* Guida Pose — service worker
   - App (index.html, icone): prima la rete senza cache del browser (così vedi subito l'ultima versione);
     se la rete è lenta (>4 s) o assente usa la copia salvata.
   - Modelli AI e librerie dai CDN: salvati la prima volta, poi caricati dal telefono (più veloce, meno dati). */
const SHELL = "gp-shell-v13";
const CDN = "gp-cdn-v1";
const CDN_RE = /^https:\/\/(cdn\.jsdelivr\.net|unpkg\.com|storage\.googleapis\.com\/mediapipe-models)\//;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(["./", "index.html", "manifest.json", "icon-180.png", "icon-192.png", "icon-512.png"])).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("gp-") && k !== SHELL && k !== CDN).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  if (CDN_RE.test(r.url)) {
    e.respondWith(caches.open(CDN).then(async c => {
      const hit = await c.match(r.url);
      if (hit) return hit;
      const res = await fetch(r);
      if (res && res.ok) c.put(r.url, res.clone()).catch(() => {});
      return res;
    }));
    return;
  }
  const u = new URL(r.url);
  if (u.origin === self.location.origin) {
    const key = u.origin + u.pathname; // senza ?v=... per non duplicare
    // (una richiesta di navigazione non si può copiare con opzioni: ne creo una nuova dall'URL)
    const net = fetch(r.url, { cache: "no-cache", credentials: "same-origin" }).then(res => {
      if (res && res.ok) { const cl = res.clone(); caches.open(SHELL).then(c => c.put(key, cl)).catch(() => {}); }
      return res;
    });
    const fallback = () => caches.match(key).then(h => h || caches.match(r, { ignoreSearch: true })).then(h => h || caches.match("index.html"));
    const timeout = new Promise(res => setTimeout(res, 4000)).then(() => fallback()).then(h => h || net);
    e.respondWith(Promise.race([net.catch(() => fallback()), timeout]).then(res => res || fallback()));
  }
});
