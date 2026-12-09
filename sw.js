const CACHE_NAME = 'tsunami-id-v4';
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

// Simpan aset non-redirect ke cache agar tidak memicu ERR_FAILED saat navigasi
async function cacheSafe(cache, url) {
  try {
    const res = await fetch(url, { cache: 'no-cache' });
    if (res && res.ok && !res.redirected) {
      await cache.put(url, res);
    }
  } catch (err) {}
}

// Cache aset statis saat instalasi Service Worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.all(STATIC_ASSETS.map((url) => cacheSafe(cache, url))))
      .then(() => self.skipWaiting())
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

// Strategi fetch: network-first untuk /api/* dan navigasi HTML, cache-first untuk aset statis
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const requestUrl = new URL(event.request.url);

  // Endpoint API: utamakan jaringan lalu simpan ke cache
  if (requestUrl.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200 && !response.redirected) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
          }
          return response;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  // Navigasi halaman HTML: network-first dan hindari respons redirect dari cache
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && !networkResponse.redirected) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          if (cached && !cached.redirected) return cached;
          const fallback = await caches.match('/index.html');
          return (fallback && !fallback.redirected) ? fallback : Response.error();
        })
    );
    return;
  }

  // Aset statis: pakai cache dulu sambil update di background
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse && !cachedResponse.redirected) {
        fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200 && !networkResponse.redirected) {
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, networkResponse));
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      return fetch(event.request).then((networkResponse) => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.redirected || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const responseClone = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, responseClone));
        return networkResponse;
      });
    })
  );
});