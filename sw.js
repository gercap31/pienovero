const CACHE_NAME = 'pienovero-hud-v2.3.12';
// Indispensabili: se uno manca, l'installazione fallisce e resta attiva la versione precedente
const CORE_REQUIRED = ['./', './index.html', './manifest.webmanifest'];
// Facoltativi: se mancano, l'app funziona lo stesso
const CORE_OPTIONAL = ['./icon-192.png', './icon-512.png', './icon-maskable-512.png',
  './lib/maplibre-gl.js', './lib/maplibre-gl.css',
  './lib/chakra-500.woff2', './lib/chakra-600.woff2', './lib/chakra-700.woff2', './lib/aggancio.mp3', './lib/porta.mp3'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      // cache: 'reload' scavalca la cache HTTP del browser e prende i file appena pubblicati
      await cache.addAll(CORE_REQUIRED.map((u) => new Request(u, { cache: 'reload' })));
      await Promise.allSettled(CORE_OPTIONAL.map((u) => cache.add(new Request(u, { cache: 'reload' }))));
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Tessere della mappa e altri siti: direttamente in rete, senza passare dalla memoria dell'app
  if (url.origin !== self.location.origin) return;
  // Logo e video della cartella media: li gestisce l'app (memoria locale), qui vanno sempre in rete
  if (url.pathname.includes('/media/')) return;

  // Pagina: prima la cache, così l'app si apre anche senza rete (galleria, modalità aereo)
  if (req.mode === 'navigate') {
    // Solo la pagina dell'app passa dalla memoria offline; altre pagine (es. anteprima-mappa.html) vanno in rete
    const isAppPage = url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
    if (!isAppPage) return;
    event.respondWith(
      caches.match('./index.html').then((cachedPage) => {
        if (cachedPage) return cachedPage;
        return fetch(req).then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          }
          return networkRes;
        });
      })
    );
    return;
  }

  // Altri file dello stesso sito: prima la cache, poi la rete
  event.respondWith(
    caches.match(req).then((cachedRes) => {
      if (cachedRes) return cachedRes;
      return fetch(req).then((networkRes) => {
        if (networkRes && networkRes.status === 200) {
          const copy = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        }
        return networkRes;
      });
    })
  );
});
