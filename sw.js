const cacheName = 'pakkom-pro-v221b-opencv410-pdf41038';
const appFiles = [
  './', './index.html', './scanner/opencv-runtime.mjs', './scanner/document.mjs',
  './scanner/geometry.mjs', './scanner/foundation.mjs', './vendor/opencv.js',
  './scanner/engine.mjs', './scanner/camera.mjs', './scanner/enhancement.mjs',
  './scanner/scan-worker.js', './scanner/template.mjs', './scanner/omr.mjs', './scanner/preview.mjs',
  './vendor/pdfjs/pdf.min.mjs', './vendor/pdfjs/pdf.worker.min.mjs',
];
const appURLs = new Set(appFiles.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(
    appFiles.map(path => new Request(new URL(path, self.registration.scope), {cache: 'reload'})),
  )));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('pakkom-pro-') && key !== cacheName)
      .map(key => caches.delete(key)),
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  const key = event.request.mode === 'navigate'
    ? new URL('./index.html', self.registration.scope).href
    : url.href;
  if (!appURLs.has(key)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    await cache.match(key) || fetch(event.request)));
});
