// Lets the app open without a connection. Network first, so updates show at once; cache as fallback.
const CACHE = 'geo-tagger-v6';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'src/index.js', 'src/element.js', 'src/geotagger.js',
  'src/geolocation.js', 'src/camera.js', 'src/address.js', 'src/map.js', 'src/stamp.js', 'src/exif.js', 'src/time.js',
  'src/geofence.js', 'src/coords.js', 'src/track.js', 'src/export.js', 'src/hash.js', 'src/queue.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // map, address and font requests go straight to the network
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request)));
});
