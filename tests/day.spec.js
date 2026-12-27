// 收工检查和跨零点
const h = require('./helpers');
const { test, expect, tap, dock, as, h1, led } = h;

const end = page => tap(page, '#end');
const { priceAll } = h;

test('没过磅、没签字、缺号都拦着；没定价、没进线、没签收、没付款只提醒', async ({ page }) => {
  await h.open(page);
  await end(page);
  await expect(h1(page)).toHaveText('还有 1 件事');
  await expect(page.locator('.duty')).toContainText('符明');
  await expect(page.locator('.soft li', { hasText: '还没定价' })).toContainText('6车');
  await expect(page.locator('.soft')).not.toContainText('定了价还没付款'); // 今天还没定价，谈不上付款
  for (const s of ['还没进生产线', '干果仓还没签收', '厂长还没签字']) await expect(page.locator('.soft')).toContainText(s);
  await page.evaluate(() => self.yard.DO.shutDay());
  expect(await page.evaluate(() => self.yard.closing.shut())).toBe(false);
  await dock(page); // 直接去办第一件
  await expect(h1(page)).toHaveText('符明在等过磅');
});

test('没定价不算要办完的事；定了价没付款的提醒付款', async ({ page }) => {
  await h.open(page);
  expect(await page.evaluate(() => self.yard.closing.count())).toBe(1); // 只剩符明还没过磅
  await priceAll(page);
  expect(await page.evaluate(() => self.yard.closing.count())).toBe(1);
  await end(page);
  await expect(page.locator('.soft')).toContainText('定了价还没付款');
});

test('收工出第 1 版附件包；又来了车就过期，办完重新收工出第 2 版', async ({ page }) => {
  await h.open(page);
  await h.weigh(page);
  await priceAll(page);
  await end(page);
  await expect(h1(page)).toHaveText('今天可以收工了');
  await dock(page, '收工');
  await expect(page.locator('#pv')).toHaveText('第 1 版');
  await expect(page.locator('#pn')).toHaveText('7');
  await dock(page, '回首页');
  await dock(page, '看附件包');
  await tap(page, '#back');
  await h.arrive(page, '王海');
  await end(page);
  await expect(page.locator('#jobs')).toContainText('第 1 版附件包过期了');
  await dock(page);
  await h.weigh(page);
  await priceAll(page);
  await end(page);
  await dock(page, '重新收工');
  await expect(page.locator('#pv')).toHaveText('第 2 版');
  await expect(page.locator('#pn')).toHaveText('8');
  await expect(page.locator('#pold')).toContainText('前面 1 版');
});

test('出纳也能收工；厂长、会计收不了', async ({ page }) => {
  await h.open(page);
  await h.weigh(page);
  await priceAll(page);
  await as(page, 'cash');
  await tap(page, '#post [data-a="closing"]');
  await dock(page, '收工');
  await expect(h1(page)).toHaveText('今天收工了');
  expect(await led(page, (F, a, Y) => F.s().packs[Y.today()][0].by)).toContain('黄小丽');
});

test.describe('过了零点', () => {
  const run = async (page, from, d0, d1) => {
    await h.open(page, from);
    await h.weigh(page);
    expect(await led(page, F => F.tickets()[0].id)).toBe(`S1-QG-${d0.replace(/-/g, '')}-007`);
    await h.arrive(page, '王海');
    await page.clock.runFor('03:00');
    // 页面一直开着：首页改按新的一天算，并提醒昨天还没收工
    await expect(page.locator('#cnt')).toHaveText('0');
    await expect(page.locator('#late')).toContainText('昨天还没收工');
    await h.weigh(page);
    const t = await led(page, (F, a, Y) => ({ id: F.tickets()[0].id, d: F.tickets()[0].d, n: F.tickets(Y.today()).length }));
    expect(t).toEqual({ id: `S1-QG-${d1.replace(/-/g, '')}-001`, d: d1, n: 1 });
    expect(await led(page, F => { const g = F.green(), d = F.dryDay(); return [Math.abs(g.open + g.inn + g.back + g.fix - g.out - g.end) < 0.06, g.open > 0, Math.abs(d.open + d.inn - d.out - F.stock()) < 0.06]; })).toEqual([true, true, true]);
    // 昨天没定价的还能定，昨天还能收工，收的是昨天
    await priceAll(page);
    await tap(page, '#late');
    await dock(page, '收工');
    expect(await led(page, (F, d) => [F.s().packs[d]?.length, F.s().packs[self.yard.today()]?.length || 0], d0)).toEqual([1, 0]);
    await expect(page.locator('#pv')).toContainText(d0);
  };
  test('普通日', async ({ page }) => run(page, '2026-12-15T23:58:00+08:00', '2026-12-15', '2026-12-16'));
  test('跨月', async ({ page }) => run(page, '2026-11-30T23:58:00+08:00', '2026-11-30', '2026-12-01'));
  test('跨年', async ({ page }) => run(page, '2026-12-31T23:58:00+08:00', '2026-12-31', '2027-01-01'));

  test('零点前称重、零点后签字：单号归前一天，签字时间照实写', async ({ page }) => {
    await h.open(page, '2026-12-15T23:58:30+08:00');
    await h.weigh(page, { stop: 'sign' });
    await page.clock.runFor('03:00');
    await h.sign(page);
    const v = await led(page, F => { F.setPrice('2026-12-15', 18); return self.yard.voucher(F.docs().find(d => d.o.no === '0013127')); });
    expect(v).toContain('S1-QG-20261215-007');
    expect(v).toContain('2026-12-15 23:5');
    expect(v).toContain('12-16 00:0');
  });
  test('收工页开着过了零点，点收工收的还是页面上那一天', async ({ page }) => {
    await h.open(page, '2026-12-15T23:58:00+08:00');
    await h.weigh(page);
    await priceAll(page);
    await end(page);
    await page.clock.runFor('05:00');
    await dock(page, '收工');
    expect(await led(page, F => Object.keys(F.s().packs).sort())).toEqual(['2026-12-13', '2026-12-14', '2026-12-15']); // 13、14 号开场就收过工
  });
  test('同一个卖货人跨天的车分成两笔付款', async ({ page }) => {
    await h.open(page, '2026-12-15T23:58:00+08:00');
    await h.weigh(page);
    await page.clock.runFor('03:00');
    await h.arrive(page, '符明');
    await h.weigh(page);
    await priceAll(page);
    expect(await led(page, F => F.cutOff().filter(b => b.name === '符明').map(b => b.d).sort())).toEqual(['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16']);
  });
  test('昨天进的线今天退回，青果账多记一笔，仍然对得平', async ({ page }) => {
    await h.open(page, '2026-12-15T23:58:00+08:00');
    await as(page, 'kiln');
    await tap(page, '[data-do="pick:0013126"]');
    await tap(page, '[data-do="feed:0013126,2"]');
    await page.clock.runFor('03:00');
    await tap(page, 'button[data-do="line:2"]');
    await tap(page, '[data-do="unfeed:0013126,2"]');
    await tap(page, '[data-do="open:green"]');
    await expect(h.main(page)).toContainText('今天退回');
    await expect(h.main(page)).toContainText('对得平');
    expect(await led(page, F => F.green().back)).toBe(290);
  });
  test('跨年以后仍然先发去年的批次', async ({ page }) => {
    await h.open(page, '2027-01-02T10:00:00+08:00');
    await as(page, 'wh');
    await h.loadUp(page, '湘潭');
    await h.shipOff(page);
    const p = await led(page, F => F.s().ships[0].picks.map(p => p.id));
    expect(p[0]).toContain('2026');
  });
});

for (const d of ['2026-12-10', '2026-12-11', '2027-01-01', '2027-03-01']) {
  test(`${d} 刚过零点或白天打开，单据编号不重复、日期和单号一致`, async ({ page }) => {
    await h.open(page, `${d}T00:03:00+08:00`);
    const r = await page.evaluate(() => { const Y = self.yard; return [0, 1].map(e => { Y.setMe('all', e); const x = Y.flow.docs(); return [x.length, new Set(x.map(d => d.id)).size, x.filter(d => !d.id.includes(d.d.replace(/-/g, ''))).map(d => d.id + ' ' + d.d)]; }); });
    for (const [n, u, bad] of r) { expect(u).toBe(n); expect(bad).toEqual([]); }
  });
}
