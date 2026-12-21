// 代码审查时发现的边界情况
const { test } = require('./helpers');
const h = require('./helpers');
const { expect, act, scr, tab, setVal } = h;

test('D18 收工页开着过了零点，点收工仍然收的是页面上那一天', async ({ page }) => {
  await h.open(page, '2026-12-15T23:50:00+08:00');
  await h.priceSeed(page);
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
  await tab(page, 'lines');
  const c = page.locator('#scr .line[data-line="1号线"]');
  await c.locator('input').fill('1000');
  await c.locator('[data-act="out"]').click();
  await page.clock.runFor('03:00');
  await tab(page, 'wh');
  await act(page, 'recv').click();
  await h.shipForm(page);
  await h.signShip(page);
  const ls = await h.lots(page);
  expect(ls[0][0]).toBe('3号线');
  expect(ls.at(-1)).toEqual(['1号线', 1000]);
});

test('两个厂现有的销售单都能按默认装车签字出库', async ({ page }) => {
  await h.open(page);
  for (const ent of ['S1', 'S2']) {
    await page.locator(`#ent [data-ent="${ent}"]`).click();
    await h.shipForm(page);
    await expect(page.locator('#shipErr')).toHaveText('');
    await h.signShip(page);
    await expect(page.locator('#v')).toContainText('干果销售出库单');
    await h.stock(page);
    await expect(scr(page)).toContainText('✓ 和逐批库存合计一致');
  }
});
