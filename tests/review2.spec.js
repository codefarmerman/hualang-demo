// 第二轮独立复核：三路复核发现的问题和测试没守住的规则
const h = require('./helpers');
const { test, expect, act, scr, tab, setVal, route } = h;

const login = async (page, k) => { await page.locator('#who [data-go="login"]').click(); await act(page, 'login', `[data-k="${k}"]`).click(); };
const ent = (page, e) => page.locator(`#ent [data-ent="${e}"]`).click();
const line = (page, k) => page.locator(`#scr .line[data-line="${k}"]`);
const alert = page => page.locator('#scr [role="alert"]');
const msg = page => page.locator('#scr .msg');
const car = (page, name) => page.locator('#scr .card.hot', { hasText: name }).filter({ has: page.locator('[data-act="feed"]') });
const openOut = async (page, k) => { await tab(page, 'lines'); await line(page, k).locator('details').first().evaluate(d => { d.open = true; }); };
const out = async (page, k, w) => { await openOut(page, k); await line(page, k).locator('input').fill(String(w)); await line(page, k).locator('[data-act="out"]').click(); };
const srcs = async (page, k) => { await tab(page, 'lines'); await line(page, k).locator('details').last().evaluate(d => { d.open = true; }); };
const balanced = async page => {
  await tab(page, 'gst');
  await expect(scr(page)).toContainText('✓ 和等进线的车合计一致');
  await tab(page, 'wst');
  await expect(scr(page)).toContainText('✓ 和逐批库存合计一致');
};
const fits = async (page, w) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);

test.describe('手机上看得见、看得懂', () => {
  test('往下滑着办事，填错了、办成了的提示都钉在屏幕里', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await h.open(page);
    await openOut(page, '5号线');
    const go = line(page, '5号线').locator('[data-act="out"]');
    await go.evaluate(b => b.scrollIntoView({ block: 'center' }));
    await go.click();
    await expect(alert(page)).toContainText('出料重量');
    await expect(alert(page)).toBeInViewport({ ratio: 0.9 });
    await openOut(page, '1号线');
    await line(page, '1号线').locator('input').fill('1000');
    const go1 = line(page, '1号线').locator('[data-act="out"]');
    await go1.evaluate(b => b.scrollIntoView({ block: 'center' }));
    await go1.click();
    await expect(msg(page)).toContainText('已送干果仓');
    await expect(msg(page)).toBeInViewport({ ratio: 0.9 });
  });
  test('刚办成一件事、接着又填错：错误提示不被上一条成功提示盖住；点一下提示就收起', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await h.open(page);
    await out(page, '1号线', 1000);
    await expect(msg(page)).toContainText('已送干果仓');
    await line(page, '5号线').locator('details').first().evaluate(d => { d.open = true; });
    const go = line(page, '5号线').locator('[data-act="out"]');
    await go.evaluate(b => b.scrollIntoView({ block: 'center' }));
    await go.click();
    await expect(alert(page)).toBeInViewport({ ratio: 0.9 });
    await expect(msg(page)).toHaveCount(0);
    expect(await alert(page).evaluate(n => { const r = n.getBoundingClientRect(); return n.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); })).toBe(true);
    await alert(page).click();
    await expect(alert(page)).toHaveCount(0);
  });
  test('开场只有一句话，说明收起来，手机第一屏就看到操作界面', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await h.open(page);
    await expect(page.locator('header details')).not.toHaveAttribute('open', '');
    expect((await page.locator('#scr').boundingBox()).y).toBeLessThan(400);
    await page.locator('header summary').click();
    await expect(page.locator('header details')).toContainText('添加到主屏幕');
  });
  test('生产的数字不重复算：正在生产 4 条，可以出料 1 条，和一览表一致', async ({ page }) => {
    await h.open(page);
    await tab(page, 'lines');
    expect(await h.kpi(page, '正在生产')).toBe(4);
    expect(await h.kpi(page, '可以出料')).toBe(1);
    const st = await page.locator('#lineTbl tbody tr').evaluateAll(rs => rs.map(r => r.cells[1].textContent));
    expect(st.filter(x => x === '生产中').length).toBe(4);
    expect(st.filter(x => x === '可以出料').length).toBe(1);
    await tab(page, 'prod');
    await expect(scr(page)).toContainText('虚拟青果仓：过了磅、还没进线的青果');
    await expect(scr(page)).toContainText('其余 5 条在生产或等出料');
  });
  test('老板看板的"需要关注"只列现在有的事', async ({ page }) => {
    await h.open(page);
    await tab(page, 'boss');
    const c = page.locator('#scr .card', { hasText: '需要关注' });
    await expect(c.locator('li', { hasText: '签了过磅确认，待定价' }).locator('b')).toHaveText('1');
    await expect(c.locator('li', { hasText: '用预置皮重' }).locator('b')).toHaveText('4 / 6 车');
    for (const t of ['回单金额待核对', '抽查有疑问', '按的手印', '磅单缺号']) await expect(c).not.toContainText(t);
    expect(await c.locator('li b').evaluateAll(bs => bs.every(b => parseFloat(b.textContent) > 0))).toBe(true);
  });
  test('名字很长也不把手机页面撑破', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await h.open(page);
    const long = 'W'.repeat(40);
    await h.sell(page, long, [['白上', 100, 46]]);
    await expect(page.locator('#socust')).toHaveAttribute('maxlength', '40');
    await act(page, 'soSave').click();
    await fits(page, 390);
    await h.shipForm(page, long);
    await setVal(page, '#drv', 'D'.repeat(20));
    await setVal(page, '#plt', 'P'.repeat(12));
    await fits(page, 390);
    await h.signShip(page);
    await fits(page, 390);
    for (const v of ['out', 'wst', 'acc']) { await tab(page, v); await fits(page, 390); }
    const c = page.locator('#scr .card.hot', { hasText: long });
    await c.locator('input[data-accept]').setInputFiles(h.PNG);
    await c.locator('[data-act="accept"]').click();
    await fits(page, 390);
    await tab(page, 'inv');
    const d = page.locator('#scr .card', { hasText: long });
    await d.locator('input').fill('9'.repeat(30));
    await d.locator('[data-act="sinv"]').click();
    await fits(page, 390);
    for (const v of ['acc', 'print', 'boss', 'fsign']) { await tab(page, v); await fits(page, 390); }
    await route(page, 'trace');
    await fits(page, 390);
  });
  test('手机上金额、按钮、状态标签都不折成两行', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await h.open(page);
    await h.weigh(page, '符明', { stop: 'sign' });
    for (const v of ['buy', 'pay', 'boss']) {
      await tab(page, v);
      // 标签、按钮、右边一栏的金额都只占一行；右边一栏不能被挤出卡片
      const bad = await page.locator('#scr .chip, #scr li .btn, #scr li > div:last-child').evaluateAll(es => es.filter(e => {
        const r = document.createRange(); r.selectNodeContents(e.matches('li > div') ? e.firstChild : e);
        const rows = new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top))).size;
        return rows > 1 || e.getBoundingClientRect().right > e.closest('li, .card, #scr').getBoundingClientRect().right + 1;
      }).map(e => e.textContent));
      expect(bad, v).toEqual([]);
    }
  });
  test('很窄的屏幕（260 像素）上，数字卡不溢出', async ({ page }) => {
    await page.setViewportSize({ width: 260, height: 700 });
    await h.open(page);
    for (const v of ['buy', 'prod', 'wst', 'sale', 'boss']) {
      await tab(page, v);
      const bad = await page.locator('#scr .kpi > div').evaluateAll(ds => ds.filter(d => d.scrollWidth > d.clientWidth + 1).map(d => d.textContent));
      expect(bad, v).toEqual([]);
    }
  });
});

test.describe('老板和财务', () => {
  test('老板一登录就有事可办：一车待定价，两张单待签字；办完就清空', async ({ page }) => {
    await h.open(page);
    await login(page, 'boss');
    await expect(scr(page)).toContainText('等厂长签字：2 张');
    await tab(page, 'price');
    await expect(page.locator('#scr input[id^="pr-"]')).toHaveCount(1);
    await expect(page.locator('#scr .card.hot')).toContainText('林春');
    await h.price(page, '林春', 8.6);
    await expect(msg(page)).toContainText('¥ 2,494.00');
    await expect(scr(page)).toContainText('现在没有待定价的车');
    await tab(page, 'fsign');
    await expect(page.locator('#scr input[data-fs]')).toHaveCount(2);
    await act(page, 'fsSign').click();
    await expect(scr(page)).toContainText('没有等签字的单据');
  });
  test('发票号在财务页回填：只有会计能填，出纳页不再有输入框', async ({ page }) => {
    await h.open(page);
    await tab(page, 'pay');
    await act(page, 'cut').click();
    await page.locator('#scr .card.hot', { hasText: '7,830.20' }).locator('[data-act="payDemo"]').click();
    await expect(page.locator('#scr input[id^="inv-"]')).toHaveCount(0);
    await expect(scr(page)).toContainText('发票号由会计在"财务"里回填');
    await login(page, 'cash');
    await expect(page.locator('#tabs [data-tab="print"]')).toHaveCount(0);
    await login(page, 'boss');
    await tab(page, 'inv');
    const card = page.locator('#scr .card', { hasText: '符明' });
    await card.locator('input').fill('示例 001');
    await card.locator('[data-act="inv"]').click();
    await expect(alert(page)).toContainText('吴静');
    await expect(card).toContainText('待回填');
    await login(page, 'acct');
    await expect(page.locator('#scr .wseg [data-go="inv"] i')).toHaveText('1');
    await tab(page, 'inv');
    await card.locator('input').fill('   ');
    await card.locator('[data-act="inv"]').click();
    await expect(alert(page)).toContainText('先填发票号');
    await expect(page.locator('#scr .card', { hasText: '王海' })).toContainText('示例票号 00371526');
    await card.locator('input').fill('示例 001');
    await card.locator('[data-act="inv"]').click();
    await expect(msg(page)).toContainText('发票号已回填');
    await expect(card).toContainText('示例 001');
    await expect(card.locator('input')).toHaveCount(0);
    await expect(page.locator('#scr .wseg [data-go="inv"] i')).toHaveCount(0);
  });
  test('销售发票号也在财务页回填，验收页只显示状态', async ({ page }) => {
    await h.open(page);
    await tab(page, 'acc');
    await act(page, 'accept').click();
    await expect(page.locator('#scr input[id^="sinv-"]')).toHaveCount(0);
    await expect(scr(page)).toContainText('由会计在"财务"里回填');
    await login(page, 'acct');
    await tab(page, 'inv');
    const card = page.locator('#scr .card', { hasText: '湖南某槟榔加工厂' });
    await card.locator('input').fill('示例 002');
    await card.locator('[data-act="sinv"]').click();
    await expect(card).toContainText('示例 002');
    await page.locator('#tabs button[data-tab="sale"]').click(); // 会计的销售标签下只有验收这一块
    await expect(scr(page)).toContainText('销售发票 示例 002');
  });
});

test.describe('重量和金额', () => {
  for (const [name, gross, ded, jin, amt] of [['王海', 255.5, 1.5, '306.3', '2,634.18'], ['王秀英', 343, 2.5, '454.4', '3,907.84']]) {
    test(`结算重量取到 0.1 斤，单据上的重量乘单价就是金额（${name}）`, async ({ page }) => {
      await h.open(page);
      await h.arrive(page, name);
      await h.weigh(page, name, { gross, ded: { mode: 'pct', v: ded } });
      await expect(page.locator('#v')).toContainText(`${jin} 斤`);
      await h.price(page, name, 8.6);
      await expect(msg(page)).toContainText(`¥ ${amt}`);
      await act(page, 'viewDoc').first().click();
      await expect(page.locator('#v')).toContainText(`${jin} 斤`);
      await expect(page.locator('#v')).toContainText(`¥ ${amt}`);
      expect(Math.round(h.num(jin) * 8.6 * 100) / 100).toBe(h.num(amt));
    });
  }
  test('卖货人签字页：大数字标明是结算重量，只用斤', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, '符明', { gross: 1710, tare: 1210, stop: 'sign' });
    const c = page.locator('#scr .card', { hasText: '卖货人' });
    await expect(c).toContainText('结算重量（1 公斤 = 2 斤）');
    await expect(c.locator('.big')).toHaveText('1,000 斤');
  });
  test('全额验收时，结算金额和销售单金额一分不差', async ({ page }) => {
    await h.open(page);
    await tab(page, 'sale');
    await act(page, 'soEdit').click();
    for (const [i, j, p] of [[0, 1200.5, 46.55], [1, 150.5, 42.55], [2, 100.5, 22.25]]) { await setVal(page, `#so-j-${i}`, j); await setVal(page, `#so-p-${i}`, p); }
    await act(page, 'soSave').click();
    await expect(msg(page)).toContainText('¥ 64,523.19');
    await h.shipForm(page);
    await setVal(page, '#emp', 8200);
    await setVal(page, '#ful', 8925.75);
    await h.signShip(page);
    await tab(page, 'acc');
    const card = page.locator('#scr .card.hot').first();
    await card.locator('[data-act="accept"]').click();
    await expect(page.locator('#scr .card', { hasText: '1,451.5 斤' }).first().locator('dl')).toContainText('¥ 64,523.19');
  });
  test('验收扣重按各等级占比分摊：每个等级的斤数、占比、均价都对', async ({ page }) => {
    await h.open(page);
    await tab(page, 'acc');
    await page.locator('input[id^="ded-"]').fill('12');
    await act(page, 'accept').click();
    await tab(page, 'boss');
    const rows = await page.locator('#scr .card', { hasText: '今日验收的销售，按等级' }).locator('tbody tr').evaluateAll(rs => rs.map(r => [...r.cells].map(c => c.textContent)));
    expect(rows).toEqual([['白上', '1,290.3', '81%', '45.50'], ['中条', '111.2', '7%', '40.00'], ['三开', '198.5', '12%', '30.00']]);
  });
});

test.describe('防误点：再点一次才算数', () => {
  test('未成交离场要点两次；中间点了别的，要重新确认', async ({ page }) => {
    await h.open(page);
    await act(page, 'leave').click();
    await expect(alert(page)).toContainText('再点一次');
    await expect(scr(page)).toContainText('在场车辆（1）');
    await page.locator('#scr [data-go="close"]').click();
    await tab(page, 'buy');
    await act(page, 'leave').click();
    await expect(alert(page)).toContainText('再点一次');
    await act(page, 'leave').click(); // 手一抖连点了两下：不算
    await expect(scr(page)).toContainText('在场车辆（1）');
    await expect(alert(page)).toContainText('再点一次');
    await h.beat(page);
    await act(page, 'leave').click();
    await expect(msg(page)).toContainText('未成交离场');
    await expect(page.locator('#scr h3', { hasText: '在场车辆' })).toHaveCount(0);
  });
  test('撤销销售单要点两次', async ({ page }) => {
    await h.open(page);
    await tab(page, 'sale');
    await act(page, 'soDel').click();
    await expect(alert(page)).toContainText('1,450 斤');
    await act(page, 'soDel').dblclick(); // 双击也不算确认
    expect(await h.kpi(page, '等装车（单）')).toBe(1);
    await h.beat(page);
    await act(page, 'soDel').click();
    expect(await h.kpi(page, '等装车（单）')).toBe(0);
    expect(await h.kpi(page, '能卖的统货（斤）')).toBe(5055);
  });
  test('出料的二次确认，离开页面再回来就作废', async ({ page }) => {
    await h.open(page);
    await out(page, '1号线', 300);
    await expect(alert(page)).toContainText('和平常差得多');
    await tab(page, 'gst');
    await out(page, '1号线', 300);
    await expect(alert(page)).toContainText('和平常差得多');
    await expect(line(page, '1号线')).toContainText('可以出料');
    await h.beat(page);
    await line(page, '1号线').locator('[data-act="out"]').click();
    await expect(msg(page)).toContainText('已送干果仓');
  });
});

test.describe('出料和装车的界线', () => {
  // 1 号线入料 3,980 斤：15% 是 597 斤，40% 是 1,592 斤
  for (const [w, odd] of [[596, true], [597, false], [1592, false], [1593, true]]) {
    test(`出干率界线：出料 ${w} 斤${odd ? '要再确认' : '直接通过'}`, async ({ page }) => {
      await h.open(page);
      await out(page, '1号线', w);
      if (odd) { await expect(alert(page)).toContainText('和平常差得多'); await expect(line(page, '1号线')).toContainText('可以出料'); }
      else { await expect(alert(page)).toHaveCount(0); await expect(msg(page)).toContainText('已送干果仓'); }
    });
  }
  test('装车差 2%：刚好 2% 不用写原因；多装、少装超过 2% 都要写，原因记进流水', async ({ page }) => {
    await h.open(page);
    await h.shipForm(page);
    const next = page.locator('#scr [data-go="osign"]');
    for (const full of [8939.5, 8910.5]) { // 1,479 斤是 +2%，1,421 斤是 −2%
      await setVal(page, '#ful', full);
      await expect(page.locator('#shipWhy')).toHaveCount(0);
      await expect(next).toBeEnabled();
    }
    await setVal(page, '#ful', 8940);
    await expect(page.locator('#shipErr')).toContainText('重量差异的原因');
    await setVal(page, '#ful', 8910); // 少装 30 斤，−2.1%
    await expect(page.locator('#shipErr')).toContainText('重量差异的原因');
    await expect(next).toBeDisabled();
    await page.locator('#shipWhy').selectOption({ label: '客户临时减货' });
    await h.signShip(page);
    await tab(page, 'wst');
    await expect(page.locator('#scr .card', { hasText: '干果流水' })).toContainText('重量差异原因：客户临时减货');
  });
  test('容许的差以内多装，占了别的销售单的货：销售页提醒，能卖的数不会变成负数', async ({ page }) => {
    await h.open(page);
    await h.sell(page, '示例客户庚', [['白上', 3605, 46]]);
    await act(page, 'soSave').click();
    await expect(scr(page)).not.toContainText('比等装车的销售单少');
    await h.shipForm(page, '湖南某食品厂');
    await setVal(page, '#ful', 8939.5);
    await h.signShip(page);
    await tab(page, 'sale');
    expect(await h.kpi(page, '能卖的统货（斤）')).toBe(0);
    await expect(page.locator('#scr .note.r')).toContainText('少 29 斤');
  });
});

test.describe('生产线', () => {
  test('一条线进了几车，退回其中一车：线还在进料，别的车不动，账是平的', async ({ page }) => {
    await h.open(page);
    await srcs(page, '2号线');
    await act(page, 'unfeed', '[aria-label*="符明"]').click();
    await expect(line(page, '2号线')).toContainText('进料中');
    await expect(line(page, '2号线')).toContainText('入料 610 斤 · 2 车');
    expect(await h.kpi(page, '虚拟青果仓（斤）')).toBe(3907.8);
    await balanced(page);
  });
  test('开始生产以后，就算页面上还留着"退回"按钮也退不了', async ({ page }) => {
    await h.open(page, '2026-12-15T20:00:00+08:00');
    await tab(page, 'lines');
    await line(page, '2号线').locator('[data-act="start"]').click();
    await page.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'unfeed'; b.dataset.id = 'S1-QG-20261215-002'; b.id = 'stale'; b.textContent = '退回'; document.querySelector('#scr').append(b); });
    await page.locator('#stale').click();
    await tab(page, 'lines');
    await expect(line(page, '2号线')).toContainText('入料 1,531.2 斤 · 3 车');
    expect(await h.kpi(page, '虚拟青果仓（斤）')).toBe(2986.6);
  });
  test('过了零点才退回昨天进的线：青果账多记一笔"今天退回"，仍然对得上', async ({ page }) => {
    await h.open(page, '2026-12-15T22:00:00+08:00');
    await tab(page, 'prod');
    await car(page, '陈建').locator('select').selectOption('6号线');
    await car(page, '陈建').locator('[data-act="feed"]').click();
    await page.clock.fastForward('03:00:00');
    await srcs(page, '6号线');
    await act(page, 'unfeed', '[aria-label*="陈建"]').click();
    await tab(page, 'gst');
    await expect(scr(page)).toContainText('以前进的线，今天退回2,316.6');
    await expect(scr(page)).toContainText('✓ 和等进线的车合计一致');
    await tab(page, 'prod');
    await car(page, '陈建').locator('[data-act="feed"]').click();
    await balanced(page);
  });
  test('昨天开始生产的线，过了 3 天半照常出料入库，两本账都对得上', async ({ page }) => {
    await h.open(page, '2026-12-15T23:50:00+08:00');
    await tab(page, 'lines');
    await line(page, '2号线').locator('[data-act="start"]').click();
    await page.clock.fastForward(85 * 3600 * 1000); // 3 天半多一小时
    await tab(page, 'lines');
    await expect(line(page, '2号线')).toContainText('可以出料');
    await out(page, '2号线', 400);
    await expect(alert(page)).toHaveCount(0);
    await tab(page, 'wh');
    await page.locator('#scr .card.hot', { hasText: '2号线' }).locator('[data-act="recv"]').click();
    expect((await h.lots(page)).at(-1)).toEqual(['2号线', 400]);
    await balanced(page);
  });
});

test.describe('预览和两个厂', () => {
  test('在预览里真的签了字、出了库，退出以后自己的数据一点没变', async ({ page }) => {
    await h.open(page);
    const before = await h.stock(page);
    await route(page, 'sign');
    await expect(page.locator('#pvbar')).toBeVisible();
    await h.draw(page);
    await act(page, 'sign').click();
    await expect(page.locator('#v')).toBeVisible();
    await route(page, 'osign');
    await expect(page.locator('#pvbar')).toBeVisible();
    await h.draw(page);
    await act(page, 'osign').click();
    await expect(page.locator('#v')).toContainText('销售出库单');
    await page.locator('#pvbar [data-act="pvExit"]').click();
    await expect(page.locator('#pvbar')).toBeHidden();
    expect(await h.stock(page)).toEqual(before);
    await tab(page, 'buy');
    expect(await h.kpi(page, '今日车次')).toBe(6);
    await expect(scr(page)).toContainText('在场车辆（1）');
    await tab(page, 'out');
    await expect(scr(page)).toContainText('等装车的销售单（1）');
    await expect(page.locator('#scr .card', { hasText: '最近的出库' }).locator('li')).toHaveCount(1);
  });
  const snap = async page => {
    const s = await h.stock(page);
    await tab(page, 'sale');
    const sell = await h.kpi(page, '能卖的统货（斤）'), orders = await h.kpi(page, '等装车（单）');
    await tab(page, 'lines');
    const lines = await page.locator('#lineTbl tbody tr').evaluateAll(rs => rs.map(r => r.cells[1].textContent + r.cells[2].textContent));
    return { ...s, sell, orders, lines, lots: await h.lots(page) };
  };
  test('一厂进线、开单、装车、退回，二厂的青果、生产线、库存、销售单都不动', async ({ page }) => {
    await h.open(page);
    await ent(page, 'S2');
    const s2 = await snap(page);
    expect(s2).toMatchObject({ green: 1009.8, dry: 2605, sell: 1905, orders: 1 });
    await ent(page, 'S1');
    await tab(page, 'prod');
    await act(page, 'feedAll').click();
    await h.sell(page, '示例客户辛', [['白上', 500, 46]]);
    await act(page, 'soSave').click();
    await h.shipForm(page, '湖南某食品厂');
    await h.signShip(page);
    await srcs(page, '2号线');
    await act(page, 'unfeed', '[aria-label*="陈建"]').click();
    const s1 = await snap(page);
    expect(s1).toMatchObject({ green: 2316.6, dry: 3601, sell: 3101, orders: 1 });
    await ent(page, 'S2');
    expect(await snap(page)).toEqual(s2);
    await ent(page, 'S1');
    expect(await snap(page)).toEqual(s1);
  });
  test('二厂从过磅到装车走一遍，两本账都对得上，一厂不受影响', async ({ page }) => {
    await h.open(page);
    await ent(page, 'S2');
    await h.arrive(page, '王秀英');
    await h.weigh(page, '王秀英');
    await tab(page, 'prod');
    await act(page, 'feedAll').click();
    await tab(page, 'lines');
    await line(page, '2号线').locator('[data-act="start"]').click();
    await out(page, '3号线', 880);
    await tab(page, 'wh');
    await act(page, 'recv').click();
    await h.sell(page, '示例客户壬', [['白上', 300, 46]]);
    await act(page, 'soSave').click();
    await h.shipForm(page, '示例客户壬');
    await h.signShip(page);
    await balanced(page);
    expect(await h.stock(page)).toMatchObject({ green: 0 });
    await ent(page, 'S1');
    expect(await h.stock(page)).toEqual({ dry: 5055, green: 2986.6 });
    await balanced(page);
  });
});
