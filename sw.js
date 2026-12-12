// Service worker: la app funciona sin conexión y se actualiza sola al subir cambios a GitHub.
const VERSION = "v10";
const SHELL = "aniol-shell-" + VERSION;
const IMGS = "aniol-imgs";
// Los archivos de /data se guardan solos la primera vez que se abren (ver "fetch").
const FILES = ["./", "index.html", "styles.css", "app.js", "config.js",
  "manifest.webmanifest", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png",
  "fonts/imfell.woff2", "fonts/imfell-sc.woff2", "fonts/alegreya.woff2"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith("aniol-shell-") && k !== SHELL).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Imágenes de los cuadros: primero caché (no cambian)
  if (url.hostname === "upload.wikimedia.org") {
    e.respondWith(caches.open(IMGS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === "opaque") c.put(req, res.clone());
      return res;
    }));
    return;
  }
  // Ficheros de la app: primero red (para recibir cambios), si no hay red, caché
  if (url.origin === location.origin) {
    e.respondWith(fetch(req).then(res => {
      const copy = res.clone();
      caches.open(SHELL).then(c => c.put(req, copy));
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
  }
});
