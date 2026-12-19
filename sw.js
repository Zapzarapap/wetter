/* Service Worker: hält die App-Dateien offline bereit.
 * Wetterdaten werden NICHT hier, sondern in app.js (localStorage) zwischengespeichert.
 * Strategie: erst Netzwerk (damit Updates sofort ankommen), bei Offline, Fehlerantwort oder langsamer
 * Verbindung (> 8 s) die zuletzt gespeicherte Version.
 * Der Cache-Name hängt an der Versionsnummer aus der Registrierung (sw.js?v=VERSION in app.js).
 */
const CACHE = 'wetter-v' + (new URL(self.location.href).searchParams.get('v') || '0');
const SHELL = [
  './', 'index.html', 'style.css', 'app.js', 'radarmap.js', 'vendor/leaflet/leaflet.js', 'vendor/leaflet/leaflet.css', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache-Schlüssel ohne Query (?v=12, ?_=...): sonst legt jede Variante einen eigenen Eintrag an und der Cache wächst
const cacheKey = (req) => { const u = new URL(req.url); u.search = ''; return u.href; };

function networkFirst(req) {
  const key = cacheKey(req);
  const fromCache = () => caches.match(key);
  return new Promise((resolve) => {
    let done = false;
    const finish = (res) => { if (!done && res) { done = true; resolve(res); } };
    const timer = setTimeout(() => fromCache().then(finish), 8000);
    fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) // GitHub Pages cached sonst ~10 min im Browser
      .then((res) => {
        clearTimeout(timer);
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(key, copy));
          finish(res);
        } else {
          // Fehlerantwort (404, 500): lieber die gespeicherte Version, sonst die Fehlerantwort weitergeben
          fromCache().then((r) => finish(r || res));
        }
      })
      .catch(() => {
        clearTimeout(timer);
        fromCache().then((r) => finish(r || Response.error()));
      });
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API-Aufrufe nie abfangen
  if (url.searchParams.has('_')) return;            // Versionsprüfung aus app.js: immer direkt ans Netz, nie cachen
  e.respondWith(networkFirst(req));
});
