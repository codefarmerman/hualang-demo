// 装到 iPhone 主屏幕：图标、全屏、断网能打开、记住演示进度
const base = require('@playwright/test').test;
const { test } = require('./helpers');
const http = require('http');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');
const { expect, tap, as, h1, led } = h;

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
// 主屏幕、离线缓存、保存进度都要用 http 打开，file:// 不行；这里起一个只读的本地服务
// slow：首页晚 6 秒才给；mark：在首页末尾加一个记号，模拟发布了新版
// bump：把脚本的版本号换掉，模拟演示页发了新版
// lose：这些文件返回 429（访问太频繁），模拟没取到；hold：这些文件先不给，等放行
// quick：把首页里等 15 秒改成等 1.5 秒
let lose = null, hold = null, quick = false;
let server, BASE, slow = 0, mark = '', bump = false;
test.beforeAll(async () => {
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
    if (!f.startsWith(ROOT) || f.includes('node_modules') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    // 模拟新版首页已经发了、新脚本还拿不到
    if (req.url.includes('?v=newer') && bump === 'half') { res.writeHead(503); res.end(); return; }
    if (lose?.test(req.url)) { res.writeHead(429); res.end(); return; }
    const send = () => {
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      if (!f.endsWith('index.html') || !(mark || bump || quick)) { fs.createReadStream(f).pipe(res); return; }
      const s = fs.readFileSync(f, 'utf8').replace(',15000)', quick ? ',1500)' : ',15000)').replace('</body>', mark ? `<i hidden id="ver">${mark}</i></body>` : '</body>');
      res.end(bump ? s.replace(/\?v=\w+/g, '?v=newer') : s);
    };
    if (hold?.re.test(req.url)) { hold.go.push(send); return; }
    if (f.endsWith('index.html') && slow) setTimeout(send, slow); else send();
  });
  // 系统可能分到浏览器禁用的端口（如 1719、1720）；从高位里随机挑，占用了就换一个
  for (let i = 0; !server.listening; i++) await new Promise((ok, no) => {
    server.once('error', e => (i < 20 ? ok() : no(e)));
    server.listen(20000 + Math.floor(Math.random() * 40000), '127.0.0.1', ok);
  });
  BASE = `http://127.0.0.1:${server.address().port}/`;
});
test.afterAll(() => new Promise(ok => server.close(ok)));

const openHttp = async (page, at = h.cst(h.TODAY, '22:30')) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date(at) });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await h.seen(page);
  await page.goto(BASE);
  await h.ready(page);
  return errors;
};
const reload = async page => { await h.saved(page); await page.reload(); await h.ready(page); };
const pngSize = f => { const b = fs.readFileSync(path.join(ROOT, f)); expect(b.subarray(1, 4).toString()).toBe('PNG'); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };

test.describe('主屏幕图标和全屏', () => {
  test('页头写好了图标、名称、全屏和刘海屏适配', async ({ page }) => {
    await h.open(page);
    const meta = n => page.locator(`meta[name="${n}"]`).getAttribute('content');
    expect(await meta('apple-mobile-web-app-capable')).toBe('yes');
    expect(await meta('mobile-web-app-capable')).toBe('yes');
    expect(await meta('apple-mobile-web-app-title')).toBe('华榔');
    expect(await meta('theme-color')).toBe('#1f5a36');
    expect(await meta('viewport')).toContain('viewport-fit=cover');
    expect(await page.locator('link[rel="manifest"]').getAttribute('href')).toBe('manifest.webmanifest');
    const icon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
    expect(pngSize(icon)).toEqual([180, 180]);
  });
  test('应用清单：中文名、全屏打开、图标齐全', async () => {
    const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
    expect(m).toMatchObject({ short_name: '华榔', display: 'standalone', start_url: './', scope: './', lang: 'zh-CN', theme_color: '#1f5a36' });
    expect(m.name).toContain('华榔');
    for (const i of m.icons) expect(pngSize(i.src)).toEqual(i.sizes.split('x').map(Number));
    expect(m.icons.map(i => i.sizes).sort()).toEqual(['192x192', '512x512']);
  });
  test('放到主屏幕打开时，底部按钮在屏幕里，并避开手机底部横条', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await h.open(page);
    const b = await page.locator('#dock').boundingBox();
    expect(b.y + b.height).toBeLessThanOrEqual(845);
    expect(fs.readFileSync(path.join(ROOT, 'css/base.css'), 'utf8')).toContain('safe-area-inset-bottom');
  });
});

test.describe('记住演示进度', () => {
  const count = page => page.locator('#cnt').textContent().then(Number);
  test('关掉再打开，接着上次的进度，并告诉用户', async ({ page }) => {
    await openHttp(page);
    await h.weigh(page);
    await reload(page);
    expect(await count(page)).toBe(7);
    await expect(h1(page)).toHaveText('磅上没有车');
    await expect(page.locator('#toast')).toContainText('接着上次');
  });
  test('称重录到一半关掉，再打开接着录，照片也还在', async ({ page }) => {
    await openHttp(page);
    await h.weigh(page, { gross: 1710, stop: 'form' });
    await reload(page);
    await expect(h1(page)).toHaveText('符明这车没录完');
    await tap(page, '#dock [data-a="resume"]');
    await expect(page.locator('#gross')).toHaveValue(/^1,?710(\.0)?$/);
    await tap(page, '#dock [data-a="submit"]');
    await h.sign(page);
    expect(await led(page, F => F.tickets()[0].gross)).toBe(1710);
  });
  test('装车录到一半关掉，再打开两次重量、司机都还在', async ({ page }) => {
    await openHttp(page);
    await as(page, 'wh');
    await h.loadUp(page, '湘潭', { full: 8700, driver: '李师傅' });
    await reload(page);
    await h.job(page, '湘潭');
    await expect(page.locator('#f-full')).toHaveValue('8700');
    await expect(page.locator('#f-driver')).toHaveValue('李师傅');
    await expect(page.locator('#dock .btn')).toHaveText('请司机签字');
  });
  test('留的签名、登录的账号和厂，再打开都还在，照样切不到另一个厂', async ({ page }) => {
    await openHttp(page);
    await as(page, 'wh', 1);
    await tap(page, '#who1');
    await h.sheet(page, '我的签名');
    await h.draw(page, '#mpad');
    await h.dock(page, '保存签名');
    await reload(page);
    await expect(page.locator('header')).toContainText('李建国');
    await expect(page.locator('header')).toContainText('二厂');
    expect(await page.evaluate(() => self.yard.sigOf('wh').img)).toMatch(/^data:image/);
    await tap(page, '#me');
    await expect(page.locator('#sheet [data-do^="ent:"]')).toHaveCount(0);
  });
  test('从头再看：先问一次，取消就不动，确认才清掉', async ({ page }) => {
    await openHttp(page);
    await h.weigh(page);
    await tap(page, '#who1');
    await h.sheet(page, '从头再看');
    await page.keyboard.press('Escape');
    expect(await count(page)).toBe(7);
    await tap(page, '#who1');
    await h.sheet(page, '从头再看');
    await h.sheet(page, '清掉重来');
    await expect(h1(page)).toHaveText('符明在等过磅');
    expect(await count(page)).toBe(6);
    await reload(page);
    expect(await count(page)).toBe(6);
  });
  test('换了一天再打开，用今天的初始数据，并说明原因', async ({ page }) => {
    await openHttp(page, '2026-12-17T20:00:00+08:00');
    await h.weigh(page);
    await h.saved(page);
    await page.clock.setSystemTime(new Date('2026-12-18T20:00:00+08:00'));
    await page.reload();
    await h.ready(page);
    expect(await count(page)).toBe(6);
    await expect(page.locator('#toast')).toContainText('换了一天');
  });
  test('演示页换了新版（版本号变了），从初始数据开始', async ({ page }) => {
    await openHttp(page);
    await h.weigh(page);
    await reload(page);
    expect(await count(page)).toBe(7);
    bump = true;
    try {
      await page.reload();
      await h.ready(page);
      expect(await count(page)).toBe(6);
      await expect(page.locator('#toast')).toContainText('更新');
    } finally { bump = false; }
  });
  for (const old of [false, true]) test(`同时开两个页面：后动的那页不会冲掉先办的，会换成最新的${old ? '（收不到通知的旧浏览器）' : ''}`, async ({ page, context }) => {
    if (old) await context.addInitScript(() => { delete window.BroadcastChannel; });
    await openHttp(page);
    const b = await context.newPage();
    await openHttp(b);
    await as(page, 'cash');
    await h.dock(page, '截单');
    await h.sheet(page, '确认截单');
    await h.saved(page);
    const n = await led(page, F => F.s().pays.length);
    await b.bringToFront();
    // 有的浏览器收不到另一页的通知，要等自己动一下、存的时候才发现；所以点到载入为止
    await expect(async () => {
      await b.locator('body').click({ position: { x: 5, y: 5 }, timeout: 2000 }).catch(() => {});
      expect(await b.evaluate(() => document.documentElement.dataset.ready === '1' && self.yard.flow.s().pays.length).catch(() => 0)).toBe(n);
    }).toPass({ timeout: 20000 });
    await h.saved(b);
    await page.bringToFront();
    // 另一页动过以后这一页也会自己载入，和手动刷新撞上不算错
    await page.reload().catch(() => page.waitForLoadState());
    await h.ready(page);
    expect(await led(page, F => F.s().pays.length)).toBe(n);
  });
  test('另一个窗口只是点一下，没改东西，这个窗口填到一半的不会丢', async ({ page, context }) => {
    await openHttp(page);
    const b = await context.newPage();
    await openHttp(b);
    await b.locator('body').click({ position: { x: 5, y: 5 } });
    await h.saved(b);
    await page.bringToFront();
    await page.evaluate(() => { self.same = 1; });
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await h.saved(page);
    expect(await page.evaluate(() => self.same)).toBe(1);
    await expect(page.locator('#toast')).not.toContainText('别的窗口');
  });
  for (const old of [false, true]) for (const did of [false, true]) test(`一个窗口只是换了账号，另一个不提示、不重新载入；真办了事才换成新的（${did ? '办过事' : '刚打开'}${old ? '，收不到通知的旧浏览器' : ''}）`, async ({ page, context }) => {
    if (old) await context.addInitScript(() => { delete window.BroadcastChannel; });
    await openHttp(page);
    if (did) await h.arrive(page, '王海');
    await h.saved(page);
    const b = await context.newPage();
    await openHttp(b);
    await b.evaluate(() => { self.same = 1; });
    await as(page, 'boss');
    await h.saved(page);
    await b.bringToFront();
    await b.locator('body').click({ position: { x: 5, y: 5 } });
    await h.saved(b);
    await b.waitForTimeout(300);
    expect(await b.evaluate(() => self.same)).toBe(1);
    await expect(b.locator('#toast')).not.toContainText('别的窗口');
    // 已知：收不到通知的旧浏览器，认不出同一个窗口第二次存的进度（原来就这样），这一组只测到这里
    if (old && did) return;
    await page.bringToFront();
    const d = await led(page, F => { const t = F.unpriced()[0]; F.setPrice(t.d, 18); return t.d; });
    await page.evaluate(() => self.yard.save());
    await h.saved(page);
    await b.bringToFront();
    await expect(async () => {
      await b.locator('body').click({ position: { x: 5, y: 5 }, timeout: 2000 }).catch(() => {});
      await b.evaluate(() => { if (self.same) { self.yard.setMe('kiln', 0); self.yard.save(); } }).catch(() => {});
      expect(await b.evaluate(d => document.documentElement.dataset.ready === '1' && self.yard.flow.s().prices[d]?.p, d).catch(() => 0)).toBe(18);
    }).toPass({ timeout: 20000 });
  });
  test('存下的东西坏了，也能从初始数据打开', async ({ page }) => {
    await openHttp(page);
    await h.weigh(page);
    await h.saved(page);
    await page.evaluate(() => new Promise(ok => { const r = indexedDB.open('hualang-demo'); r.onsuccess = () => { const tx = r.result.transaction('state', 'readwrite'), st = tx.objectStore('state'), g = st.get('now'); g.onsuccess = () => st.put({ ...g.result, S: { ...g.result.S, flow: [1] } }, 'now'); tx.oncomplete = () => { r.result.close(); ok(); }; }; }));
    await page.reload();
    await h.ready(page);
    expect(await count(page)).toBe(6);
  });
  test('浏览器不让存数据时照常能用，只是不记进度', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get: () => undefined }); });
    await openHttp(page);
    await h.weigh(page);
    expect(await count(page)).toBe(7);
    await page.reload();
    await h.ready(page);
    expect(await count(page)).toBe(6);
  });
});

test('更新到一半断了网：离线打开还是完整的上一版，不会白屏', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', '断网只能在 Chromium 里可靠模拟');
  await openHttp(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await h.ready(page);
  bump = 'half';
  try {
    await page.goto(BASE); // 新首页到了，新脚本一个都没拿到
    await context.setOffline(true);
    await page.goto(BASE);
    await h.ready(page);
    await expect(h1(page)).toHaveText('符明在等过磅');
  } finally { bump = false; await context.setOffline(false); }
});

test('开着过了零点又接着办的活，再打开还在；没动过的，第二天从头开始', async ({ page }) => {
  await openHttp(page, '2026-12-17T23:50:00+08:00');
  await h.weigh(page);
  await page.clock.setSystemTime(new Date('2026-12-18T08:00:00+08:00'));
  await h.arrive(page, '王海');
  await h.weigh(page);
  await reload(page);
  await expect(page.locator('#toast')).toContainText('接着上次');
  expect(await led(page, F => F.s().tickets.length)).toBe(15); // 开场 13 车，加两车
  await h.saved(page);
  await page.clock.setSystemTime(new Date('2026-12-19T08:00:00+08:00'));
  await page.reload();
  await h.ready(page);
  await expect(page.locator('#toast')).toContainText('换了一天');
});

test('离线清单里的文件都在，页面用到的脚本、样式、图片一个不漏', async () => {
  const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const files = [...sw.matchAll(/'([^'\s]+\.(?:js|css|webp|png|woff2|webmanifest)[^'\s]*)'/g)].map(m => m[1]);
  expect(files.length).toBeGreaterThan(90);
  for (const f of files) expect(fs.existsSync(path.join(ROOT, f.replace(/\?.*/, ''))), f).toBe(true);
  for (const [, f] of html.matchAll(/(?:src|href)="((?:js|css|img)\/[^"]+)"/g)) expect(files).toContain(f);
  for (const f of fs.readdirSync(path.join(ROOT, 'img'))) if (/webp$/.test(f)) expect(files).toContain('img/' + f);
});

test('装过一次以后断网也能打开', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', '离线缓存只在 Chromium 里测；iPhone 上要真机确认');
  const errs = await openHttp(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await h.ready(page);
  expect(await page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await h.ready(page);
  await expect(h1(page)).toHaveText('符明在等过磅');
  // 图片也都在，换到别的岗位、换夜里也打得开
  const pics = ['img/hall-night.webp', 'img/hall-day.webp', 'img/sig-kiln.webp'];
  expect(await page.evaluate(xs => Promise.all(xs.map(u => fetch(u).then(r => r.ok, () => false))), pics)).toEqual(pics.map(() => true));
  for (const f of ['manifest.webmanifest', 'icon-180.png']) expect(await page.evaluate(u => fetch(u).then(r => r.ok, () => false), f)).toBe(true);
  expect(errs).toEqual([]);
});

test('网很慢时先用存下的页面打开；新版晚到了也存起来，下次打开就是新版', async ({ page, context, browserName }) => {
  test.skip(browserName !== 'chromium', '离线缓存只在 Chromium 里测；iPhone 上要真机确认');
  test.setTimeout(60000);
  await openHttp(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await h.ready(page);
  slow = 6000; mark = '新版';
  try {
    const t0 = Date.now();
    await page.reload();
    await h.ready(page);
    expect(Date.now() - t0).toBeLessThan(5800);
    await expect(page.locator('#ver')).toHaveCount(0);
    await page.waitForTimeout(3000);
    await context.setOffline(true);
    await page.reload();
    await h.ready(page);
    await expect(page.locator('#ver')).toHaveText('新版');
  } finally { slow = 0; mark = ''; }
});

// 文件没取到时脚本本来就会报错，这里用不带“不能报错”检查的 test
base.describe('页面没有加载完整', () => {
  base.afterEach(() => { lose = null; quick = false; hold?.go.forEach(f => f()); hold = null; });
  const box = page => page.locator('#lost');
  for (const [what, re] of [['第一个脚本', /store\.js/], ['中间的脚本', /flow\.js/], ['最后一个脚本', /boot\.js/], ['样式', /base\.css/]]) base(`${what}没取到：有提示，底下的页面点不到；重新加载以后正常`, async ({ page }) => {
    lose = re;
    await page.goto(BASE);
    await expect(box(page)).toBeVisible();
    await expect(box(page)).toContainText('页面没有加载完整');
    await expect(page.locator('#me')).toBeHidden();
    const b = await box(page).boundingBox(), v = page.viewportSize();
    expect([b.x, b.y, b.width, b.height]).toEqual([0, 0, v.width, v.height]);
    lose = null;
    await page.getByRole('button', { name: '重新加载' }).click();
    await h.ready(page);
    await expect(box(page)).toBeHidden();
    await expect(h1(page)).toHaveText('符明在等过磅');
  });
  base('15 秒还没加载完也提示；后来加载完了，提示自己消失', async ({ page }) => {
    hold = { re: /flow\.js/, go: [] };
    await page.clock.install({ time: new Date(h.cst(h.TODAY, '22:30')) });
    await page.goto(BASE, { waitUntil: 'commit' });
    await expect.poll(() => hold.go.length).toBeGreaterThan(0);
    await expect(box(page)).toBeHidden();
    await page.clock.fastForward(16000);
    await expect(box(page)).toBeVisible();
    hold.go.forEach(f => f());
    hold = null;
    await h.ready(page);
    await expect(box(page)).toBeHidden();
    await expect(page.locator('#me')).toBeVisible();
  });
  for (const css of ['base', 'print']) base(`样式 ${css}.css 一直取不下来：提示真的画得出来，重新加载以后正常`, async ({ page }) => {
    // 要看浏览器真实的绘制记录，不能用假时钟；把 15 秒改短
    quick = true;
    hold = { re: new RegExp(`${css}\\.css`), go: [] };
    await page.goto(BASE, { waitUntil: 'commit' });
    await expect(box(page)).toBeVisible({ timeout: 10000 });
    // 样式没到时浏览器什么都不画，光看“可见”不够
    await expect.poll(() => page.evaluate(() => performance.getEntriesByType('paint').length)).toBeGreaterThan(0);
    quick = false;
    hold.go.forEach(f => f());
    hold = null;
    await page.getByRole('button', { name: '重新加载' }).click();
    await h.ready(page);
    await expect(box(page)).toBeHidden();
    await expect(h1(page)).toHaveCSS('font-size', '35px');
  });
  base('放在后台时不计时，切回来重新数 15 秒', async ({ page }) => {
    hold = { re: /flow\.js/, go: [] };
    await page.addInitScript(() => { self.away = true; Object.defineProperty(document, 'hidden', { get: () => self.away }); });
    await page.clock.install({ time: new Date(h.cst(h.TODAY, '22:30')) });
    await page.goto(BASE, { waitUntil: 'commit' });
    await expect.poll(() => hold.go.length).toBeGreaterThan(0);
    await page.clock.fastForward(60000);
    await expect(box(page)).toBeHidden();
    await page.evaluate(() => { self.away = false; document.dispatchEvent(new Event('visibilitychange')); });
    await page.clock.fastForward(5000);
    await expect(box(page)).toBeHidden();
    await page.clock.fastForward(11000);
    await expect(box(page)).toBeVisible();
  });
  base('打开过一次以后，服务器一时拒绝访问，照样用存下的页面打开', async ({ page, browserName }) => {
    base.skip(browserName !== 'chromium', '离线缓存只在 Chromium 里测；iPhone 上要真机确认');
    await page.goto(BASE);
    await h.ready(page);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.reload();
    await h.ready(page);
    lose = /./;
    await page.reload();
    await h.ready(page);
    await expect(h1(page)).toHaveText('符明在等过磅');
    await expect(box(page)).toBeHidden();
  });
  base('图片没取到不算，页面照常能用', async ({ page }) => {
    lose = /palm|truck/;
    await page.goto(BASE);
    await h.ready(page);
    await page.waitForLoadState();
    await expect(box(page)).toBeHidden();
  });
});
