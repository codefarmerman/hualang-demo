// 代码审查时发现的边界情况
const { test } = require('@playwright/test');
const h = require('./helpers');
const { expect, act, scr, tab, setVal } = h;

test('D04 提交核准以后账面变了，核准时拦下，要求重新过磅', async ({ page }) => {
  await h.open(page);
  await tab(page, 'gout');
  await setVal(page, '#reqJin', 3100);
  await act(page, 'req').click();
  await page.locator('#reqWhy').selectOption({ index: 1 });
  await act(page, 'reqAsk').click();
  await setVal(page, '#reqJin', 2696.6);
  await act(page, 'req').click();
  await act(page, 'reqOk').click();
  await expect(page.locator('#scr [role="alert"]')).toContainText('账面');
  await expect(scr(page)).toContainText('待厂长核准');
  expect((await h.stock(page)).green).toBe(0);
  await tab(page, 'gst');
  await expect(scr(page)).not.toContainText('青果仓储溢余');
});

test('D18 收工页开着过了零点，点收工仍然收的是页面上那一天', async ({ page }) => {
  await h.open(page, '2026-12-15T23:50:00+08:00');
  await h.weigh(page, '符明');
  await h.price(page, '符明', 8.6);
  await tab(page, 'buy');
  await page.locator('#scr [data-go="close"]').click();
  await page.clock.runFor('15:00');
  await act(page, 'closeDay').click();
  await expect(scr(page).locator('h2')).toContainText('2026-12-15');
  await expect(scr(page)).toContainText('7 张结算单');
  await expect(page.locator('#daybar')).toBeHidden();
});

test('D11 比指令多发要先勾选确认', async ({ page }) => {
  await h.open(page);
  await h.shipForm(page);
  await setVal(page, '#need-一级', 42);
  await expect(page.locator('#shipErr')).toContainText('多发');
  await page.locator('#moreOk').check();
  await expect(page.locator('#scr [data-go="osign"]')).toBeEnabled();
  await setVal(page, '#need-一级', 43);
  await expect(page.locator('#scr [data-go="osign"]')).toBeDisabled();
});

test('D02 只发一部分、重量却差很多，也要写原因', async ({ page }) => {
  await h.open(page);
  await h.shipForm(page, 'direct');
  await setVal(page, '#need-一级', 10);
  await setVal(page, '#emp', 8200);
  await setVal(page, '#ful', 9050);
  await expect(page.locator('#shipErr')).toContainText('差异原因');
  await setVal(page, '#ful', 8602);
  await expect(page.locator('#scr [data-go="osign"]')).toBeEnabled();
});

test('D12 磅单号一下子跳很多，要核对确认；改号后重新确认', async ({ page }) => {
  await h.open(page);
  await h.weigh(page, '符明', { no: 9999999, stop: 'settle' });
  await expect(act(page, 'submit')).toBeDisabled();
  await page.locator('#noOk').check();
  await expect(act(page, 'submit')).toBeEnabled();
  await setVal(page, '#no', 9999998);
  await expect(act(page, 'submit')).toBeDisabled();
  await setVal(page, '#no', 13130);
  await expect(act(page, 'submit')).toBeEnabled();
});

test('D18 跨年以后仍然先发去年的批次', async ({ page }) => {
  await h.open(page, '2026-12-31T23:58:00+08:00');
  await tab(page, 'prod');
  await page.clock.runFor('03:00');
  await act(page, 'lot').click();
  await tab(page, 'wh');
  await act(page, 'recv').click();
  await h.shipForm(page, 'direct');
  await setVal(page, '#need-次果', 6);
  await expect(page.locator('#scr .card', { hasText: '次果' }).locator('[data-pk]').first()).toHaveValue('6');
  await expect(page.locator('#scr .card', { hasText: '次果' })).toContainText(/12-11 批[\s\S]*01-01 批/);
});

test('每张销售指令按默认配货都能直接签字出库', async ({ page }) => {
  await h.open(page);
  for (const [ent, n] of [['S1', 2], ['S2', 1]]) {
    await page.locator(`#ent [data-ent="${ent}"]`).click();
    for (let i = 0; i < n; i++) {
      await h.shipForm(page);
      await expect(page.locator('#shipErr')).toHaveText('');
      await h.signShip(page);
      await expect(page.locator('#v')).toContainText('干果销售出库单');
    }
    await h.stock(page);
    await expect(scr(page)).toContainText('✓ 与库存明细合计一致');
  }
});
