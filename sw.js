/* SMART PREP P.1 + MEP — Service worker (self-hosted deployment only).
   Precaches the whole app so lessons, exercises, exams, timer and scoring work with no internet. */
const VERSION = 'smartprep-v1.0.0';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'js/content-core.js', 'js/content-lang.js', 'js/content-extra.js', 'js/engine.js', 'js/app.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // app shell: cache first, refresh in background
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => { const net = fetch(req).then(res => { if (res.ok) caches.open(VERSION).then(c => c.put(req, res.clone())); return res; }).catch(() => hit || caches.match('index.html')); return hit || net; }));
  } else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    // fonts: cache when seen, fall back to system fonts offline
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => { caches.open(VERSION).then(c => c.put(req, res.clone())); return res; }).catch(() => new Response('', { status: 504 }))));
  }
});
