// Tiene lo strumento nel telefono: si apre subito e funziona anche senza rete.
// A ogni modifica del sito alzare CACHE (es. bp-v2), se no i telefoni tengono la copia vecchia.
const CACHE = "bp-v2";
const FILE = ["./", "index.html", "manifest.webmanifest", "icona-180.png", "icona-192.png", "icona-512.png",
  "../stile.css", "../calcolo.js", "../ui.js", "../jspdf.umd.min.js", "../logo.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILE.map(f => new Request(f, {cache: "reload"}))))); self.skipWaiting(); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CACHE).map(x => caches.delete(x)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const salvata = await c.match(e.request, {ignoreSearch: true});
    const nuova = fetch(e.request, {cache: "no-cache"}).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => salvata);
    return salvata || nuova;
  }));
});
