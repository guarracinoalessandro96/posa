/* Guida Pose — service worker
   - App (index.html, icone): prima la rete (così vedi sempre l'ultima versione), copia salvata se sei offline.
   - Modelli AI e librerie dai CDN: salvati la prima volta, poi caricati dal telefono (più veloce, meno dati). */
const SHELL = "gp-shell-v5";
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
  // Il modello HD (decine di MB, huggingface) non lo salvo: lo gestisce già la cache del browser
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
  if (new URL(r.url).origin === self.location.origin) {
    e.respondWith(fetch(r).then(res => {
      if (res && res.ok) { const cl = res.clone(); caches.open(SHELL).then(c => c.put(r, cl)).catch(() => {}); }
      return res;
    }).catch(() => caches.match(r, { ignoreSearch: true }).then(h => h || caches.match("index.html"))));
  }
});
