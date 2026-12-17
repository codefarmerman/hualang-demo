const { test } = require('@playwright/test');
const h = require('./helpers');
const { expect, act, scr, tab, setVal, route } = h;

// 先仓库后生产：青果都先到青果仓库，仓管选"入青果仓库"或"直发生产"；烤完选好的干果进干果仓库
const login = async (page, k) => { await page.locator('#who [data-go="login"]').click(); await act(page, 'login', `[data-k="${k}"]`).click(); };
const car = (page, name) => page.locator('#scr .card.hot', { hasText: name }).filter({ has: page.locator('[data-act="gin"]') });
const balanced = page => expect(scr(page)).toContainText('✓ 与逐车结存合计一致');
// 符明来一车 1,000 斤
const fresh = async page => { await h.weigh(page, '符明', { gross: 1710, tare: 1210 }); await tab(page, 'gwh'); };
const kiln = (page, k) => page.locator('#scr .kiln .card', { hasText: k });

test('目录和标签：青果仓库在生产前，干果仓库在生产后', async ({ page }) => {
  await h.open(page);
  const vs = await page.locator('#route [data-route]').evaluateAll(xs => xs.map(x => x.dataset.route));
  expect(vs.indexOf('gwh')).toBeGreaterThan(vs.indexOf('settle'));
  expect(vs.indexOf('gwh')).toBeLessThan(vs.indexOf('prod'));
  expect(vs.indexOf('prod')).toBeLessThan(vs.indexOf('wh'));
  const ts = await page.locator('#tabs button').evaluateAll(xs => xs.map(x => x.dataset.tab));
  expect(ts.slice(0, 5)).toEqual(['buy', 'price', 'gwh', 'prod', 'wh']);
  await route(page, 'gwh');
  await expect(scr(page).locator('h2')).toHaveText('青果仓库');
  await route(page, 'wh');
  await expect(scr(page).locator('h2')).toHaveText('干果仓库');
});
test('两个仓库各管各的：干果页没有青果数，青果页没有干果数', async ({ page }) => {
  await h.open(page);
  await tab(page, 'gwh');
  expect(await h.kpi(page, '青果仓库（斤）')).toBe(2696.6);
  await expect(scr(page)).not.toContainText('干果成品');
  await expect(scr(page).locator('table', { hasText: '剩余' }).locator('tbody tr')).toHaveCount(2);
  await tab(page, 'wh');
  expect(await h.kpi(page, '干果成品（斤）')).toBe(8485);
  await expect(scr(page)).not.toContainText('青果');
});
test('称重页不选去向；提交后整车等仓管确认，确认前不算库存', async ({ page }) => {
  await h.open(page);
  await h.openWeigh(page, '符明');
  await expect(page.locator('#dest')).toHaveCount(0);
  await expect(scr(page)).toContainText('仓管');
  await fresh(page);
  await expect(car(page, '符明')).toContainText('1,000 斤');
  expect((await h.stock(page)).green).toBe(2696.6);
});
test('入青果仓库：库存增加整车结算重量，收发存平', async ({ page }) => {
  await h.open(page);
  await fresh(page);
  await car(page, '符明').locator('[data-act="gin"]').click();
  expect(await h.kpi(page, '青果仓库（斤）')).toBe(3696.6);
  await expect(car(page, '符明')).toHaveCount(0);
  await balanced(page);
});
test('直发生产：同时记入库和领用，库存不变；班长签收后进炉，追到这辆车', async ({ page }) => {
  await h.open(page);
  await fresh(page);
  await car(page, '符明').locator('select').selectOption('5号');
  await car(page, '符明').locator('[data-act="gdir"]').click();
  expect(await h.kpi(page, '青果仓库（斤）')).toBe(2696.6);
  await balanced(page);
  await tab(page, 'prod');
  await act(page, 'recvAll', '[data-k="5号"]').click();
  await expect(kiln(page, '5号')).toContainText('投料 1,000 斤');
  await kiln(page, '5号').locator('details').evaluate(d => { d.open = true; });
  await expect(kiln(page, '5号')).toContainText('符明');
  await expect(kiln(page, '5号')).toContainText('直接进炉');
  await tab(page, 'gwh');
  await balanced(page);
});
test('直发的车不参与先进先出：领料只用还在仓库里的车', async ({ page }) => {
  await h.open(page);
  await fresh(page);
  await car(page, '符明').locator('[data-act="gdir"]').click();
  await setVal(page, '#reqJin', '2696.6');
  await page.locator('#reqK').selectOption('5号');
  await act(page, 'req').click();
  await tab(page, 'prod');
  await act(page, 'recvAll', '[data-k="5号"]').click();
  await kiln(page, '5号').locator('details').evaluate(d => { d.open = true; });
  await expect(kiln(page, '5号')).toContainText('陈建');
  await expect(kiln(page, '5号')).toContainText('吉文');
  await expect(kiln(page, '5号')).not.toContainText('符明');
  expect((await h.stock(page)).green).toBe(0);
});
test.describe('拆开：一部分直发，其余入库', () => {
  const split = async (page, v) => {
    await car(page, '符明').locator('details').evaluate(d => { d.open = true; });
    await car(page, '符明').locator('input').fill(v);
    await car(page, '符明').locator('[data-act="gdir"]').click();
  };
  test('直发 180 斤，820 斤入库，合计不变', async ({ page }) => {
    await h.open(page);
    await fresh(page);
    await split(page, '180');
    expect(await h.kpi(page, '青果仓库（斤）')).toBe(3516.6);
    await balanced(page);
    await tab(page, 'buy');
    const row = page.locator('#scr li', { hasText: '符明' }).first();
    await expect(row).toContainText('180 斤（估）');
    await expect(row).toContainText('820 斤（估）');
  });
  for (const v of ['0', '0.04', '-5', 'abc', '1000.1']) {
    test(`直发重量「${v}」不能发出，库存和来货都不变`, async ({ page }) => {
      await h.open(page);
      await fresh(page);
      await split(page, v);
      await expect(page.locator('#scr [role="alert"]')).toContainText('直发');
      await expect(car(page, '符明')).toHaveCount(1);
      expect((await h.stock(page)).green).toBe(2696.6);
    });
  }
});
test.describe('仓管不在：班长先签收，仓管补确认', () => {
  const take = async page => {
    await tab(page, 'prod');
    const c = page.locator('#scr .card', { has: page.locator('[data-act="take"]') }).filter({ hasText: '符明' });
    await c.locator('select').selectOption('5号');
    await c.locator('[data-act="take"]').click();
  };
  test('先进炉；补确认前不能打印，收工检查有提醒；补确认后三个人的签名齐', async ({ page }) => {
    await h.open(page);
    await fresh(page);
    await take(page);
    await expect(kiln(page, '5号')).toContainText('投料 1,000 斤');
    await tab(page, 'gwh');
    await expect(car(page, '符明')).toHaveCount(0);
    await expect(scr(page)).toContainText('待补确认');
    expect(await h.kpi(page, '青果仓库（斤）')).toBe(2696.6);
    await balanced(page);
    await route(page, 'close');
    await expect(page.locator('#scr li', { hasText: '仓管还没补确认' }).locator('.chip')).toHaveText('1');
    await route(page, 'print');
    await act(page, 'prKind', '[data-k="jj"]').click();
    await expect(page.locator('#scr li', { hasText: '1,000 斤' })).toHaveCount(0);
    await tab(page, 'gwh');
    await act(page, 'lateOk').click();
    await expect(scr(page)).not.toContainText('待补确认');
    expect(await h.kpi(page, '青果仓库（斤）')).toBe(2696.6);
    await balanced(page);
    await route(page, 'print');
    const li = page.locator('#scr li', { hasText: '1,000 斤' });
    await expect(li).toHaveCount(1);
    await li.locator('[data-act="see"]').click();
    const v = page.locator('#scr .v');
    for (const s of ['林小东', '李建国', '王大成', '补确认', '5号烤房']) await expect(v).toContainText(s);
  });
  test('跨了零点再补确认，收发存还是平的', async ({ page }) => {
    await h.open(page, '2026-12-15T23:50:00+08:00');
    await fresh(page);
    await take(page);
    await page.clock.runFor('20:00');
    await tab(page, 'gwh');
    await act(page, 'lateOk').click();
    expect(await h.kpi(page, '青果仓库（斤）')).toBe(2696.6);
    await balanced(page);
  });
  test('仓管已经确认过的车，班长那里不再出现', async ({ page }) => {
    await h.open(page);
    await fresh(page);
    await act(page, 'ginAll').click();
    await tab(page, 'prod');
    await expect(act(page, 'take')).toHaveCount(0);
  });
});
test('直发的交接单只有一张，印三个人的签名；结算单上的去向是烤房', async ({ page }) => {
  await h.open(page);
  await fresh(page);
  await car(page, '符明').locator('[data-act="gdir"]').click();
  await tab(page, 'prod');
  await act(page, 'recvAll').first().click();
  await h.price(page, '符明', 8.5);
  await act(page, 'viewDoc').first().click();
  await expect(page.locator('#v')).toContainText('2号烤房');
  await route(page, 'print');
  await act(page, 'prKind', '[data-k="jj"]').click();
  const li = page.locator('#scr li', { hasText: '1,000 斤' });
  await expect(li).toHaveCount(1);
  await li.locator('[data-act="see"]').click();
  for (const s of ['林小东', '李建国', '王大成', '直发']) await expect(page.locator('#scr .v')).toContainText(s);
});
test('拆开直发以后把库存领空，期末结存显示 0，不显示 -0', async ({ page }) => {
  await h.open(page);
  await fresh(page);
  await car(page, '符明').locator('details').evaluate(d => { d.open = true; });
  await car(page, '符明').locator('input').fill('333.3');
  await car(page, '符明').locator('[data-act="gdir"]').click();
  await setVal(page, '#reqJin', '3363.3');
  await page.locator('#reqK').selectOption('5号');
  await act(page, 'req').click();
  expect(await h.kpi(page, '青果仓库（斤）')).toBe(0);
  await expect(page.locator('#scr .eq b.t')).toHaveText('0');
  await balanced(page);
});
test('收工检查里，进不了青果仓库的岗位看不到去那里的按钮', async ({ page }) => {
  await h.open(page);
  await tab(page, 'gwh');
  await setVal(page, '#reqJin', '9000');
  await act(page, 'req').click();
  await page.locator('#reqWhy').selectOption({ index: 1 });
  await act(page, 'reqAsk').click();
  await route(page, 'close');
  await expect(page.locator('#scr [data-tab="gwh"]')).toHaveCount(1);
  await login(page, 'scale');
  await route(page, 'close');
  await expect(scr(page)).toContainText('超差领料等厂长核准');
  await expect(page.locator('#scr [data-tab="gwh"]')).toHaveCount(0);
});
test('岗位：仓管登录先到青果仓库；收购经办进不去；厂长能看、不能代办', async ({ page }) => {
  await h.open(page);
  await login(page, 'wh');
  await expect(scr(page).locator('h2')).toHaveText('青果仓库');
  await expect(act(page, 'gin').first()).toBeVisible();
  await login(page, 'scale');
  await expect(page.locator('#tabs [data-tab="gwh"]')).toHaveCount(0);
  await login(page, 'boss');
  await tab(page, 'gwh');
  await act(page, 'gin').first().click();
  await expect(page.locator('#scr [role="alert"]')).toContainText('李建国');
});
test('还有来货没确认，不能清空青果仓库', async ({ page }) => {
  await h.open(page);
  await tab(page, 'gwh');
  await act(page, 'clearStore').click();
  await expect(page.locator('#scr [role="alert"]')).toContainText('没确认，先入库或直发');
});
test('二厂也能直发，两个厂不串', async ({ page }) => {
  await h.open(page);
  await page.locator('#ent [data-ent="S2"]').click();
  await h.arrive(page, '王秀英');
  await h.weigh(page, '王秀英');
  await tab(page, 'gwh');
  const was = await h.kpi(page, '青果仓库（斤）');
  await act(page, 'gdir').click();
  expect(await h.kpi(page, '青果仓库（斤）')).toBe(was);
  await balanced(page);
  await page.locator('#ent [data-ent="S1"]').click();
  expect(await h.kpi(page, '青果仓库（斤）')).toBe(2696.6);
});
for (const w of [390, 320]) {
  test(`九个标签在 ${w} 像素宽的手机上不换行、不溢出`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await h.open(page);
    const r = await page.locator('#tabs button').evaluateAll(xs => xs.map(x => [x.scrollWidth <= x.clientWidth + 1, x.getBoundingClientRect().height]));
    expect(r.length).toBe(9);
    expect(r.every(x => x[0])).toBe(true);
    expect(new Set(r.map(x => Math.round(x[1]))).size).toBe(1);
    expect(r[0][1]).toBeLessThan(70);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
  });
}
