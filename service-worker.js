// غيّر الرقم عند كل تحديث للكود
const VERSION = 'cop-v12';
const SHELL = ['./','index.html','offline.html','manifest.json','css/style.css','icons/icon-192.png','icons/icon-512.png',
  'js/app.js','js/firebase-config.js','js/core/categories.js','js/core/content.js','js/core/dates.js','js/core/firebase.js','js/core/i18n.js',
  'js/core/local.js','js/core/prefs.js','js/core/session.js','js/core/ui.js','js/views/pages.js','js/views/drawer.js','js/views/katameros.js','js/views/synaxarion.js','js/views/daypicker.js'];
const CDN = ['https://www.gstatic.com','https://fonts.googleapis.com','https://fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  const own = url.origin === location.origin;
  if (!own && !CDN.includes(url.origin)) return;
  const save = res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  };
  // ملفات الموقع: الشبكة أولًا لتصل التحديثات. ملفات CDN: الكاش أولًا.
  e.respondWith(own
    ? fetch(req, { cache: 'no-cache' }).then(save).catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? (await caches.match('index.html')) || caches.match('offline.html') : Response.error()))
    : caches.match(req).then(hit => hit || fetch(req).then(save)));
});
