const { test } = require('@playwright/test');
const h = require('./helpers');
const { expect, act, scr, tab, setVal } = h;

test.describe('正常流程', () => {
  for (const ded of [{ mode: 'pct', v: 2 }, { mode: 'jin', v: 20 }]) {
    test(`收购 980 斤、8,330 元，拆分后合计不变（扣杂${ded.mode === 'pct' ? ' 2%' : ' 20 斤'}）`, async ({ page }) => {
      await h.open(page);
      await h.weigh(page, '符明', { gross: 1710, tare: 1210, ded });
      await expect(page.locator('#v')).toContainText('980 斤');
      await tab(page, 'gwh');
      const car = page.locator('#scr .card.hot', { hasText: '符明' });
      await car.locator('details').evaluate(d => { d.open = true; });
      await car.locator('input').fill('180');
      await car.locator('[data-act="gdir"]').click();
      await tab(page, 'buy');
      const row = page.locator('#scr li', { hasText: '符明' }).first();
      await expect(row).toContainText('800 斤（估）');
      await expect(row).toContainText('180 斤（估）');
      await h.price(page, '符明', 8.5);
      await expect(scr(page)).toContainText('¥ 8,330.00');
      await act(page, 'viewDoc').first().click();
      await expect(page.locator('#v')).toContainText('收购结算单');
      await expect(page.locator('#v')).toContainText('捌仟叁佰叁拾元整');
    });
  }
  test('截单、回单、发票；户名非本人进不了批次', async ({ page }) => {
    await h.open(page);
    await tab(page, 'pay');
    await act(page, 'cut').click();
    const card = page.locator('#scr .card.hot', { hasText: '7,830.20' });
    await card.locator('input[type="file"]').setInputFiles(h.PNG);
    await card.locator('input[id^="ramt-"]').fill('7830.2');
    await card.locator('[data-act="paid"]').click();
    await expect(scr(page)).toContainText('回单金额核对一致');
    await expect(scr(page)).toContainText('不是卖货人本人');
    await page.locator('input[id^="inv-"]').first().fill('示例 001');
    await act(page, 'inv').first().click();
    await expect(scr(page)).toContainText('示例 001');
  });
  test('封炉、出库、验收、追溯、发票', async ({ page }) => {
    await h.open(page);
    await tab(page, 'prod');
    await act(page, 'seal').click();
    await expect(scr(page)).toContainText('2号已封炉');
    await h.shipForm(page);
    await h.signShip(page);
    await page.locator('#scr [data-go="trace"]').click();
    await expect(scr(page)).toContainText('司机已签字');
    await tab(page, 'out');
    const c = page.locator('#scr .card.hot').first();
    await c.locator('input[data-accept]').setInputFiles(h.PNG);
    await expect(c).toContainText('签收单已拍');
    await c.locator('[data-act="accept"]').click();
    await page.locator('input[id^="sinv-"]').fill('示例 002');
    await act(page, 'sinv').click();
    await expect(scr(page)).toContainText('示例 002');
  });
  test('两个厂互不影响', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, '符明');
    await page.locator('#ent [data-ent="S2"]').click();
    await tab(page, 'buy');
    expect(await h.kpi(page, '今日车次')).toBe(2);
    await h.arrive(page, '王秀英');
    await h.openWeigh(page, '王秀英');
    await expect(page.locator('#no')).toHaveValue('2051');
    await page.locator('#ent [data-ent="S1"]').click();
    await tab(page, 'buy');
    expect(await h.kpi(page, '今日车次')).toBe(7);
  });
  test('刷新以后接着上次的进度', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, '符明');
    await h.saved(page);
    await page.reload();
    await h.ready(page);
    await tab(page, 'buy');
    expect(await h.kpi(page, '今日车次')).toBe(7);
    await expect(scr(page)).not.toContainText('在场车辆');
  });
  test('两个厂所有页面：没有脚本错误、不横向溢出，月报和年报合计对得上', async ({ page }) => {
    test.setTimeout(90000);
    const errs = await h.open(page);
    for (const e of ['S1', 'S2']) {
      await page.locator(`#ent [data-ent="${e}"]`).click();
      for (const v of ['home', 'pick', 'settle', 'sign', 'price', 'doc', 'pay', 'close', 'gwh', 'gout', 'gst', 'prod', 'wh', 'wst', 'trace', 'oopen', 'osign', 'odoc', 'out', 'login', 'mysign', 'fsign', 'print', 'boss']) {
        if (v === 'home') await tab(page, 'buy'); else await h.route(page, v);
        const o = await page.evaluate(() => { const s = document.querySelector('#scr'); return [s.scrollWidth - s.clientWidth, document.documentElement.scrollWidth - innerWidth]; });
        expect(Math.max(...o), `${e} ${v}`).toBeLessThanOrEqual(0);
        expect((await scr(page).innerText()).match(/NaN|undefined|Infinity/), `${e} ${v}`).toBeNull();
      }
      for (const m of ['month', 'year']) {
        await act(page, 'repM', `[data-k="${m}"]`).click();
        const n = await page.locator('#scr details .tbl tbody tr').evaluateAll(rs => rs.map(r => Number(r.cells[1].textContent.replace(/,/g, ''))));
        expect(n.slice(0, -1).reduce((a, b) => a + b, 0)).toBe(n[n.length - 1]);
      }
      await act(page, 'repM', '[data-k="day"]').click();
    }
    expect(errs).toEqual([]);
  });
});
