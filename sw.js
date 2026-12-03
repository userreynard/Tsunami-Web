const CACHE_NAME = 'tsunami-id-v3';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/peta.html',
  '/katalog.html',
  '/mitigasi.html',
  '/kontak.html',
  '/css/style.css',
  '/js/api.js',
  '/js/app.js',
  '/js/map.js',
  '/data/tsunamis.js',
  '/data/hazard-zones.js',
  '/manifest.json',
  '/assets/icon-wave.svg',
  '/assets/icon-192.png',
  '/assets/icon-512.png'
];

// Cache aset statis saat instalasi Service Worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    }).then(() => self.skipWaiting())
  );
});

// Hapus cache versi lama saat aktivasi
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// Strategi fetch: network-first untuk /api/* dan cache-first untuk aset statis
self.addEventListener('fetch', (event) => {
  const requestUrl = new URL(event.request.url);

  // Endpoint API: utamakan jaringan lalu simpan ke cache
  if (requestUrl.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Aset statis: pakai cache dulu sambil update di background
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
        return networkResponse;
      }).catch(() => {
        // Fallback ke index.html saat navigasi offline
        if (event.request.mode === 'navigate') {
          return caches.match('/index.html');
        }
      });
    })
  );
});