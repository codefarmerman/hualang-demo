// 装到主屏幕以后断网也能打开。打开页面时先上网取最新版；4 秒取不到或者断网，先用上次存下的，
// 网上那份晚到了照样存起来，下次打开就是新版。图标和清单先用存下的，同时在后台更新
const CACHE = 'hualang-v1';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const keep = (key, res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return res; };
const late = (p, ms) => new Promise((ok, no) => { setTimeout(() => no(new Error('网络太慢')), ms); p.then(ok, no); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    const net = fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => keep('index.html', res));
    e.waitUntil(net.catch(() => {}));
    e.respondWith(late(net, 4000).catch(() => caches.match('index.html').then(hit => hit || net)));
    return;
  }
  const net = fetch(r).then(res => keep(r, res));
  e.waitUntil(net.catch(() => {}));
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || net));
});
