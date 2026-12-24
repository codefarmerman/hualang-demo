// 装到主屏幕以后断网也能打开。打开页面时先上网取最新版；4 秒取不到、断网或者服务器一时拒绝，先用上次存下的，
// 发了新版时，整套文件都存好了才换过去
const CACHE = 'hualang-a6e4d68bf4';
const VER = CACHE.split('-')[1];
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-180.png',
  'icon-192.png',
  'icon-512.png',
  'js/arrive.js?v=a6e4d68bf4',
  'js/back.js?v=a6e4d68bf4',
  'js/boot.js?v=a6e4d68bf4',
  'js/cars.js?v=a6e4d68bf4',
  'js/day.js?v=a6e4d68bf4',
  'js/flow.js?v=a6e4d68bf4',
  'js/guide.js?v=a6e4d68bf4',
  'js/history.js?v=a6e4d68bf4',
  'js/ink.js?v=a6e4d68bf4',
  'js/mine.js?v=a6e4d68bf4',
  'js/page.js?v=a6e4d68bf4',
  'js/people.js?v=a6e4d68bf4',
  'js/post-books.js?v=a6e4d68bf4',
  'js/post-boss.js?v=a6e4d68bf4',
  'js/post-make.js?v=a6e4d68bf4',
  'js/post-office.js?v=a6e4d68bf4',
  'js/post-report.js?v=a6e4d68bf4',
  'js/post.js?v=a6e4d68bf4',
  'js/seed.js?v=a6e4d68bf4',
  'js/settle.js?v=a6e4d68bf4',
  'js/sign.js?v=a6e4d68bf4',
  'js/staff.js?v=a6e4d68bf4',
  'js/store.js?v=a6e4d68bf4',
  'js/voucher.js?v=a6e4d68bf4',
  'css/base.css?v=a6e4d68bf4',
  'css/more.css?v=a6e4d68bf4',
  'css/print.css?v=a6e4d68bf4',
  'css/yard.woff2?v=a6e4d68bf4',
  'img/acct-day.webp',
  'img/acct-night.webp',
  'img/bay-due-day.webp',
  'img/bay-due-night.webp',
  'img/bay-due-s-day.webp',
  'img/bay-due-s-night.webp',
  'img/bay-idle-day.webp',
  'img/bay-idle-night.webp',
  'img/bay-idle-s-day.webp',
  'img/bay-idle-s-night.webp',
  'img/bay-load-day.webp',
  'img/bay-load-night.webp',
  'img/bay-load-s-day.webp',
  'img/bay-load-s-night.webp',
  'img/bay-run-day.webp',
  'img/bay-run-night.webp',
  'img/bay-run-s-day.webp',
  'img/bay-run-s-night.webp',
  'img/bg-day.webp',
  'img/bg-night.webp',
  'img/cash-day.webp',
  'img/cash-night.webp',
  'img/empty-day.webp',
  'img/empty-night.webp',
  'img/hall-day.webp',
  'img/hall-night.webp',
  'img/hub-day.webp',
  'img/hub-night.webp',
  'img/mid-empty-day.webp',
  'img/mid-empty-night.webp',
  'img/mid-full-day.webp',
  'img/mid-full-night.webp',
  'img/mid-photo-day.webp',
  'img/mid-photo-night.webp',
  'img/mid-sh-day.webp',
  'img/mid-sh-night.webp',
  'img/pallet-day.webp',
  'img/pallet-night.webp',
  'img/pallet-s-day.webp',
  'img/pallet-s-night.webp',
  'img/palm-day.webp',
  'img/plant-day.webp',
  'img/plant-night.webp',
  'img/sacks-day.webp',
  'img/sacks-night.webp',
  'img/sample.webp',
  'img/shadow-day.webp',
  'img/shadow-night.webp',
  'img/sig-boss.webp',
  'img/sig-d1.webp',
  'img/sig-d2.webp',
  'img/sig-kiln.webp',
  'img/sig-s1.webp',
  'img/sig-s2.webp',
  'img/sig-s3.webp',
  'img/sig-s4.webp',
  'img/sig-s5.webp',
  'img/sig-s6.webp',
  'img/sig-sale.webp',
  'img/sig-wh.webp',
  'img/store-day.webp',
  'img/store-night.webp',
  'img/tray-day.webp',
  'img/tray-night.webp',
  'img/truck-day.webp',
  'img/truck-night.webp',
  'img/truck-photo-day.webp',
  'img/truck-photo-night.webp',
  'img/wheels-day.webp',
  'img/wheels-night.webp',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const keep = (key, res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE).then(x => x.put(key, c)); } return res; };
// 首页只存和这一版配套的：新版首页要等整套新脚本都存好，跟着新的缓存一起换，免得断网时首页是新的、脚本却没有
const keepPage = res => res.ok && res.text().then(t => t.includes(`?v=${VER}`) && caches.open(CACHE).then(x => x.put('index.html', new Response(t, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))));
const late = (p, ms) => new Promise((ok, no) => { setTimeout(() => no(new Error('网络太慢')), ms); p.then(ok, no); });
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  if (r.mode === 'navigate') {
    const net = fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' });
    e.waitUntil(net.then(res => keepPage(res.clone())).catch(() => {}));
    e.respondWith(late(net.then(res => { if (res.status === 429 || res.status >= 500) throw new Error('服务器暂时不给'); return res.clone(); }), 4000).catch(() => caches.match('index.html').then(hit => hit || net)));
    return;
  }
  // 图片、脚本、样式存过的就不再上网取；换了新版，版本号变了，会整套重新存
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => keep(r, res))));
});
