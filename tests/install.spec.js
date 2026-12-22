// 装到 iPhone 主屏幕：图标、全屏、断网能打开、记住演示进度
const { test } = require('./helpers');
const http = require('http');
const fs = require('fs');
const path = require('path');
const h = require('./helpers');
const { expect, act, scr, tab } = h;

const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
// 主屏幕、离线缓存、保存进度都要用 http 打开，file:// 不行；这里起一个只读的本地服务
// slow：首页晚 6 秒才给；mark：在首页末尾加一个记号，模拟发布了新版
// bump：把页面脚本改一个字，模拟演示页发了新版
let server, BASE, slow = 0, mark = '', bump = false;
test.beforeAll(async () => {
  server = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const f = path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p);
    if (!f.startsWith(ROOT) || f.includes('node_modules') || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
    const send = () => {
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      if (f.endsWith('index.html') && (mark || bump)) res.end(fs.readFileSync(f, 'utf8').replace('</body>', mark ? `<i hidden id="ver">${mark}</i></body>` : '</body>').replace('const LINE_N=8,', bump ? 'const  LINE_N=8,' : 'const LINE_N=8,')); else fs.createReadStream(f).pipe(res);
    };
    if (f.endsWith('index.html') && slow) setTimeout(send, slow); else send();
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  BASE = `http://127.0.0.1:${server.address().port}/`;
});
test.afterAll(() => new Promise(ok => server.close(ok)));

const openHttp = async (page, at) => {
  if (at) await page.clock.install({ time: new Date(at) });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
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
  test('从主屏幕打开时不显示页头页脚，一打开就是手机界面，底部标签避开手机底部横条', async ({ page }) => {
    await page.addInitScript(() => Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true }));
    await page.setViewportSize({ width: 390, height: 844 });
    await h.open(page);
    await expect(page.locator('header')).toBeHidden();
    await expect(page.locator('footer')).toBeHidden();
    expect((await page.locator('.phone').boundingBox()).y).toBeLessThan(4);
    const t = await page.locator('#tabs').boundingBox();
    expect(t.y + t.height).toBeLessThanOrEqual(844 + 1);
    expect(await page.locator('#tabs').evaluate(e => getComputedStyle(e).paddingBottom)).toMatch(/px$/);
    await expect(page.locator('aside')).toBeAttached();
  });
  test('在普通浏览器里打开，页头照常显示', async ({ page }) => {
    await h.open(page);
    await expect(page.locator('header')).toBeVisible();
  });
});

test.describe('记住演示进度', () => {
  test('关掉再打开，接着上次的进度，并告诉用户', async ({ page }) => {
    const errs = await openHttp(page);
    await h.weigh(page, '符明');
    await reload(page);
    await tab(page, 'buy');
    expect(await h.kpi(page, '今日车次')).toBe(7);
    await expect(scr(page)).not.toContainText('在场车辆');
    await expect(page.locator('#live')).toContainText('接着上次');
    expect(errs).toEqual([]);
  });
  test('称重录到一半关掉，再打开接着录，提交后这辆车离开在场车辆', async ({ page }) => {
    await openHttp(page);
    await h.openWeigh(page, '符明');
    await h.setVal(page, '#gross', 1710);
    await reload(page);
    await expect(page.locator('#gross')).toHaveValue('1710');
    await act(page, 'demoSettle').click();
    await act(page, 'submit').click();
    await h.draw(page);
    await act(page, 'sign').click();
    await tab(page, 'buy');
    await expect(scr(page)).not.toContainText('在场车辆');
    expect(await h.kpi(page, '今日车次')).toBe(7);
  });
  test('签了名、登录了账号，再打开还在', async ({ page }) => {
    await openHttp(page);
    await page.locator('#who [data-go="login"]').click();
    await act(page, 'login', '[data-k="scale"]').click();
    await page.locator('#who [data-go="mysign"]').click();
    await h.draw(page);
    await act(page, 'saveSig').click();
    await reload(page);
    await expect(page.locator('#who')).toContainText('林小东');
    await page.locator('#who [data-go="mysign"]').click();
    await expect(scr(page).locator('img[alt="林小东的电子签名"]')).toBeVisible();
  });
  test('恢复初始数据：先问一次，取消就不动，确认才清掉', async ({ page }) => {
    await openHttp(page);
    await h.weigh(page, '符明');
    await page.locator('#who [data-go="login"]').click();
    page.once('dialog', d => d.dismiss());
    await act(page, 'resetAll').click();
    await tab(page, 'buy');
    expect(await h.kpi(page, '今日车次')).toBe(7);
    await page.locator('#who [data-go="login"]').click();
    page.once('dialog', d => d.accept());
    await Promise.all([page.waitForEvent('load'), act(page, 'resetAll').click()]);
    await h.ready(page);
    await tab(page, 'buy');
    expect(await h.kpi(page, '今日车次')).toBe(6);
    await reload(page);
    expect(await h.kpi(page, '今日车次')).toBe(6);
  });
  test('关掉再打开，登录的账号和厂都还在，照样切不到另一个厂', async ({ page }) => {
    await openHttp(page);
    await page.locator('#who [data-go="login"]').click();
    await page.locator('#ent [data-ent="S2"]').click();
    await act(page, 'login', '[data-k="wh"]').click();
    await reload(page);
    await expect(page.locator('#who')).toContainText('李建国');
    await expect(page.locator('#ent [data-ent="S2"]')).toHaveAttribute('aria-pressed', 'true');
    await page.locator('#ent [data-ent="S1"]').click();
    await expect(page.locator('#scr [role="alert"]')).toContainText('只管');
    await expect(page.locator('#ent [data-ent="S2"]')).toHaveAttribute('aria-pressed', 'true');
    // 停在登录页切了厂就关掉：再打开还是进不去
    await page.locator('#who [data-go="login"]').click();
    await page.locator('#ent [data-ent="S1"]').click();
    await reload(page);
    await page.locator('#tabs button[data-tab="wh"]').click();
    await expect(page.locator('#scr h2')).toHaveText('选一个账号登录');
    await expect(page.locator('#scr [role="alert"]')).toContainText('进不了一厂');
  });
  test('换了一天再打开，用今天的初始数据，并说明原因', async ({ page }) => {
    await openHttp(page, '2026-12-17T20:00:00+08:00');
    await h.weigh(page, '符明');
    await h.saved(page);
    await page.clock.setSystemTime(new Date('2026-12-18T08:00:00+08:00'));
    await page.reload();
    await h.ready(page);
    expect(await h.kpi(page, '今日车次')).toBe(6);
    await expect(page.locator('#live')).toContainText('初始数据');
  });
  test('演示页更新以后，旧的进度不再用', async ({ page }) => {
    await openHttp(page);
    await h.weigh(page, '符明');
    await h.saved(page);
    await page.evaluate(() => new Promise(ok => { const r = indexedDB.open('hualang-demo'); r.onsuccess = () => { const tx = r.result.transaction('state', 'readwrite'); const st = tx.objectStore('state'); const g = st.get('S'); g.onsuccess = () => { st.put({ ...g.result, v: 'old' }, 'S'); }; tx.oncomplete = ok; }; }));
    await page.reload();
    await h.ready(page);
    expect(await h.kpi(page, '今日车次')).toBe(6);
  });
  test('演示页真的换了新版（脚本变了），刷新以后从初始数据开始', async ({ page }) => {
    await openHttp(page);
    await h.weigh(page, '符明');
    await h.saved(page);
    await page.reload();
    await h.ready(page);
    await tab(page, 'buy');
    expect(await h.kpi(page, '今日车次')).toBe(7);
    bump = true;
    try {
      await page.reload();
      await h.ready(page);
      await tab(page, 'buy');
      expect(await h.kpi(page, '今日车次')).toBe(6);
    } finally { bump = false; }
  });
  test('看演示路线里的预览时关掉，再打开不会停在预览里，示例数据也不会混进来', async ({ page }) => {
    await openHttp(page);
    await h.route(page, 'odoc');
    await expect(page.locator('#pvbar')).toBeVisible();
    await reload(page);
    await expect(page.locator('#pvbar')).toBeHidden();
    await tab(page, 'buy');
    expect(await h.kpi(page, '今日车次')).toBe(6);
  });
  test('浏览器不让存数据时照常能用，只是不记进度，也不显示恢复按钮', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get: () => undefined }); });
    const errs = await openHttp(page);
    await h.weigh(page, '符明');
    await page.locator('#who [data-go="login"]').click();
    await expect(act(page, 'resetAll')).toHaveCount(0);
    await page.reload();
    await h.ready(page);
    await tab(page, 'buy');
    expect(await h.kpi(page, '今日车次')).toBe(6);
    expect(errs).toEqual([]);
  });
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
  await expect(page.locator('#tabs button').first()).toBeVisible();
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
