// オフライン用キャッシュ。アプリを更新したら VERSION を変える
const VERSION = 'v4';
const CACHE = 'marathon-lap-' + VERSION;
const FILES = ['./', './index.html', './manifest.webmanifest',
  './icon-180.png', './icon-192.png', './icon-512.png', './icon-maskable-512.png'];
const OPT = {ignoreSearch: true, ignoreVary: true};   // iPad(Safari)でも確実に一致させる

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => Promise.all(FILES.map(f => fetch(f, {cache: 'reload'}).then(r => { if (r.ok) return c.put(f, r); }))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('marathon-lap-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// 画面を開くときは常に保存済みのアプリ本体を返す（即起動・オフライン可）。
// 通信できるときは裏で最新版を取得し、次回起動時に反映。
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const key = req.mode === 'navigate' ? './index.html' : req;
  const net = fetch(req).then(async res => {
    if (res && res.ok && !res.redirected) {
      const copy = res.clone();
      const c = await caches.open(CACHE); await c.put(key, copy);
    }
    return res;
  }).catch(() => null);
  e.waitUntil(net.then(() => {}));
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(key, OPT) || (req.mode === 'navigate' ? await c.match('./', OPT) : null);
    if (hit) return hit;
    const res = await net;
    return res || new Response('オフラインのため開けません。一度オンラインで起動してください。',
      {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}});
  })());
});
