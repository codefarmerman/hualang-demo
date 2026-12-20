const { test } = require('@playwright/test');
const h = require('./helpers');
const { expect, act, scr, tab } = h;
const axe = require.resolve('axe-core/axe.min.js');

test.describe('D14 图片读不出来', () => {
  const pick = async page => {
    await tab(page, 'buy');
    await act(page, 'new').click();
    await page.locator('#q').fill('林');
    await act(page, 'seller').filter({ hasText: '林春' }).click();
  };
  test('坏图有提示、卖货人保留，换好图（含同一文件重选）可以登记', async ({ page }) => {
    await h.open(page);
    await pick(page);
    const f = page.locator('input[data-photo="车货"]');
    await f.setInputFiles(h.BROKEN);
    await expect(page.locator('#scr [role="alert"]')).toContainText('重新选');
    await expect(act(page, 'arrive')).toBeDisabled();
    expect(await f.evaluate(e => e.value)).toBe('');
    await expect(act(page, 'seller', '[aria-pressed="true"]')).toContainText('林春');
    await f.setInputFiles([]);
    await f.setInputFiles(h.PNG);
    await expect(page.locator('#scr img[alt="车货照片"]')).toBeVisible();
    // 换一张坏图，原来的好照片还在
    await f.setInputFiles(h.BROKEN);
    await expect(page.locator('#scr [role="alert"]')).toBeVisible();
    await expect(page.locator('#scr img[alt="车货照片"]')).toBeVisible();
    await act(page, 'arrive').click();
    await expect(scr(page)).toContainText('在场车辆（2）');
  });
  test('回单、出库磅单、签收单的坏图也有提示', async ({ page }) => {
    await h.open(page);
    await tab(page, 'pay');
    await act(page, 'cut').click();
    await page.locator('input[data-rcpt]').first().setInputFiles(h.BROKEN);
    await expect(page.locator('#scr [role="alert"]')).toContainText('重新选');
    await tab(page, 'acc');
    await page.locator('input[data-accept]').setInputFiles(h.BROKEN);
    await expect(page.locator('#scr [role="alert"]')).toContainText('重新选');
    await tab(page, 'out');
    await act(page, 'ship').first().click();
    await page.locator('input[data-shipphoto]').setInputFiles(h.BROKEN);
    await expect(page.locator('#scr [role="alert"]')).toContainText('重新选');
  });
  test('大图能缩小保存', async ({ page }) => {
    await h.open(page);
    await pick(page);
    const url = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; c.getContext('2d').fillRect(0, 0, 4000, 3000); return c.toDataURL('image/jpeg', 0.5); });
    await page.locator('input[data-photo="车货"]').setInputFiles({ name: 'big.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(url.split(',')[1], 'base64') });
    const img = page.locator('#scr img[alt="车货照片"]');
    await expect(img).toBeVisible();
    expect(await img.evaluate(e => e.naturalWidth)).toBe(900);
  });
  test('手机竖拍（带旋转标记）的照片按正的方向保存', async ({ page }) => {
    await h.open(page);
    await pick(page);
    const url = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 200; c.getContext('2d').fillRect(0, 0, 400, 200); return c.toDataURL('image/jpeg', 0.8); });
    const jpg = Buffer.from(url.split(',')[1], 'base64');
    // APP1：Exif 方向 = 6，显示时要转 90 度
    const exif = Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000', 'hex');
    await page.locator('input[data-photo="车货"]').setInputFiles({ name: 'rot.jpg', mimeType: 'image/jpeg', buffer: Buffer.concat([jpg.subarray(0, 2), exif, jpg.subarray(2)]) });
    const img = page.locator('#scr img[alt="车货照片"]');
    await expect(img).toBeVisible();
    expect(await img.evaluate(e => [e.naturalWidth, e.naturalHeight])).toEqual([200, 400]);
  });
});

test.describe('D17 可访问性', () => {
  for (const scheme of ['light', 'dark']) {
    test(`各页面没有对比度、标签、ARIA 告警（${scheme}）`, async ({ page }) => {
      test.setTimeout(90000);
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await h.open(page);
      await page.addScriptTag({ path: axe });
      const scan = async name => {
        const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map(x => `${x.id}: ${x.nodes.slice(0, 3).map(n => n.html.slice(0, 120) + ' ' + (n.any[0]?.message || '').slice(0, 120)).join(' | ')}`));
        expect.soft(v, name).toEqual([]);
      };
      for (const k of ['buy', 'prod', 'lines', 'gst', 'wh', 'out', 'wst', 'sale', 'acc', 'price', 'fsign', 'pay', 'print', 'boss']) { await tab(page, k); await scan(k); }
      await act(page, 'repM', '[data-k="month"]').click(); await scan('月报');
      await tab(page, 'buy'); await act(page, 'new').click(); await scan('到场');
      await h.openWeigh(page, '符明'); await scan('称重');
      await act(page, 'demoSettle').click(); await act(page, 'submit').click(); await scan('签字');
      await h.draw(page); await act(page, 'sign').click(); await scan('过磅确认单');
      await h.route(page, 'sopen'); await act(page, 'soAdd').click(); await scan('开销售单');
      await h.shipForm(page); await scan('装车过磅');
      await page.locator('#scr [data-go="osign"]').click(); await scan('司机签字');
      await h.route(page, 'close'); await scan('收工');
      await h.route(page, 'odoc'); await scan('预览出库单');
      await h.route(page, 'login'); await scan('账号');
      await act(page, 'login', '[data-k="boss"]').click(); await scan('厂长登录后');
      await h.route(page, 'mysign'); await scan('我的签名');
      await h.route(page, 'fsign'); await scan('厂长签字');
      await h.route(page, 'print'); await scan('财务打印');
      await act(page, 'prAll').click(); await act(page, 'prView').click(); await scan('打印预览');
    });
  }
  test('只用键盘选人后，焦点到下一个控件，能接着拍照登记', async ({ page, browserName }) => {
    await h.open(page);
    await act(page, 'new').click();
    await page.locator('#q').focus();
    await page.keyboard.type('林');
    await expect(page.locator('#q')).toBeFocused();
    const target = act(page, 'seller').filter({ hasText: '林春' });
    if (browserName === 'webkit') await target.focus();
    else for (let i = 0; i < 4 && !(await target.evaluate(e => e === document.activeElement)); i++) await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(page.locator('#plot')).toBeFocused();
    if (browserName === 'webkit') await act(page, 'sample').focus();
    else { await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); }
    await expect(act(page, 'sample')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(act(page, 'sample')).toBeFocused();
    await act(page, 'arrive').focus();
    await page.keyboard.press('Enter');
    await expect(scr(page)).toContainText('在场车辆（2）');
  });
  test('中文输入法组字时不打断', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', '组字事件用 CDP 模拟，只在 Chromium 跑');
    await h.open(page);
    await act(page, 'new').click();
    await page.locator('#q').focus();
    const cdp = await page.context().newCDPSession(page);
    await page.locator('#q').evaluate(e => { e.dataset.probe = '1'; });
    await cdp.send('Input.imeSetComposition', { text: 'lin', selectionStart: 3, selectionEnd: 3 });
    expect(await page.locator('#q').getAttribute('data-probe')).toBe('1');
    await cdp.send('Input.insertText', { text: '林' });
    await expect(page.locator('#q')).toHaveValue('林');
    await expect(act(page, 'seller')).toHaveCount(1);
  });
});
