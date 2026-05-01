// ═══════════════════════════════════════════════════════════════
//  SERVICE WORKER — Test A2 Moto DGT
//  Estrategia: Cache-First para todos los assets.
//  La app funciona completamente offline.
// ═══════════════════════════════════════════════════════════════

const CACHE_NAME = 'moto-a2-v1';

// Archivos a cachear en la instalación
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
];

// ── INSTALL: precachear todos los assets ─────────────────────
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Cachear lo que podamos; los iconos pueden faltar sin romper nada
      return Promise.allSettled(
        ASSETS.map(url => cache.add(url).catch(() => {}))
      );
    }).then(() => self.skipWaiting())
  );
});

// ── ACTIVATE: limpiar caches antiguas ────────────────────────
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

// ── FETCH: Cache-First con fallback a red ────────────────────
self.addEventListener('fetch', event => {
  // Ignorar peticiones no-GET y Chrome-extension
  if (event.request.method !== 'GET') return;
  if (event.request.url.startsWith('chrome-extension')) return;

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(cached => {
      if (cached) {
        // Tenemos la respuesta en caché → devolver inmediatamente (offline OK)
        // En segundo plano, intentar actualizar la caché si hay red
        const fetchUpdate = fetch(event.request)
          .then(response => {
            if (response && response.status === 200 && response.type !== 'opaque') {
              caches.open(CACHE_NAME).then(cache => {
                cache.put(event.request, response.clone());
              });
            }
            return response;
          })
          .catch(() => {});
        return cached;
      }

      // No está en caché → intentar red y guardar resultado
      return fetch(event.request)
        .then(response => {
          if (!response || response.status !== 200 || response.type === 'opaque') {
            return response;
          }
          const responseToCache = response.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(event.request, responseToCache);
          });
          return response;
        })
        .catch(() => {
          // Sin red y sin caché: devolver página principal como fallback
          return caches.match('./index.html');
        });
    })
  );
});
