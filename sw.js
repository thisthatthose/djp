const CACHE_NAME = 'daijou-pwa-v3';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './DJ.png',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => Promise.allSettled(ASSETS.map(a => cache.add(a)))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k.startsWith('daijou-pwa-') && k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method === 'POST' && new URL(req.url).pathname.endsWith('/share-target')) {
    event.respondWith(saveShared(req));
    return;
  }
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put('./index.html', copy));
        }
        return res;
      }).catch(() => caches.match('./index.html'))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => cached || fetch(req).then(res => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, copy));
      }
      return res;
    }))
  );
});

async function saveShared(req) {
  try {
    const files = (await req.formData()).getAll('media');
    const cache = await caches.open('daijou-share');
    await Promise.all((await cache.keys()).map(k => cache.delete(k)));
    await Promise.all(files.map((f, i) => cache.put('./shared/' + i, new Response(f, {
      headers: {
        'Content-Type': f.type,
        'x-name': encodeURIComponent(f.name),
        'x-time': String(f.lastModified || Date.now())
      }
    }))));
  } catch (e) {}
  return Response.redirect('./?shared=1', 303);
}
