const cachePrefix = 'pakkom-lab-shell-';
const cacheName = cachePrefix + 'v1-alpha-2';
const appFiles = [
  './',
  './index.html',
  './lab/app.mjs',
  './lab/calibration-view.mjs',
  './lab/favicon.svg',
  './lab/icons/activity.svg',
  './lab/icons/camera.svg',
  './lab/icons/columns-2.svg',
  './lab/icons/file-text.svg',
  './lab/icons/grid-3x3.svg',
  './lab/icons/images.svg',
  './lab/live.mjs',
  './lab/media.mjs',
  './lab/storage.mjs',
  './lab/styles.css',
  './lab/template-editor.mjs',
  './lab/ui.mjs',
  './scanner/camera.mjs',
  './scanner/document.mjs',
  './scanner/engine.mjs',
  './scanner/enhancement.mjs',
  './scanner/foundation.mjs',
  './scanner/geometry.mjs',
  './scanner/legacy.mjs',
  './scanner/master-calibration.mjs',
  './scanner/omr.mjs',
  './scanner/opencv-runtime.mjs',
  './scanner/preview.mjs',
  './scanner/scan-worker.js',
  './scanner/template.mjs',
  './vendor/opencv.js',
  './vendor/pdfjs/pdf.min.mjs',
  './vendor/pdfjs/pdf.worker.min.mjs',
];
const appURLs = new Set(appFiles.map(path => new URL(path, self.registration.scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(
    appFiles.map(path => new Request(new URL(path, self.registration.scope), {cache: 'reload'})),
  )));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(cachePrefix) && key !== cacheName)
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
