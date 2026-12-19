// Offline működés: az app fájljai a készüléken maradnak, így internet nélkül is betölt.
// Az oldal mindig a hálózatról jön, ha van internet (így a frissítés azonnal megérkezik), különben a tárolt példány.
const CACHE = 'haccp-v10';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const CDN = [
  'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    // a böngésző saját gyorsítótárát megkerülve, hogy biztosan a legfrissebb kerüljön a tárolóba
    await c.addAll(SHELL.map(u => new Request(u, {cache: 'reload'})));
    await Promise.all(CDN.map(u => fetch(u, {mode: 'no-cors'}).then(r => c.put(u, r)).catch(() => {})));
  }));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;                       // a szinkron POST-ot soha nem tároljuk
  const url = new URL(req.url);
  if (/(^|\.)script\.google(usercontent)?\.com$/.test(url.hostname)) return;

  if (req.mode === 'navigate') {
    // az oldal mindig a szerverről jön (a GitHub 10 perces gyorsítótárát is megkerülve), offline a tárolt példány
    e.respondWith(fetch(req, {cache: 'no-cache'})
      .then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put('./index.html', cp)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
    if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
    return r;
  })));
});
