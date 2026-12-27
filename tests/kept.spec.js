// 旧演示页有、搬进新画面后也要有的规则和内容，逐条守着
const h = require('./helpers');
const { test, expect, tap, dock, sheet, job, as, fill, h1, sub, main, led } = h;

test('过磅一提交，生产就看得到、能进线；没签字的不能定价，签完字才能', async ({ page }) => {
  await h.open(page);
  await h.weigh(page, { stop: 'sign' });
  await tap(page, '#back');
  await expect(page.locator('#sheet, #app').first()).toBeVisible();
  if (await page.locator('#sheet.on').count()) await page.locator('#sheet .btn', { hasText: '回首页' }).click();
  await expect(page.locator('[data-slip="0013127"]')).toContainText('待签字');
  const g = await led(page, F => F.green());
  expect(g.end).toBe(g.real);
  await as(page, 'boss');
  await dock(page, '去定价');
  await expect(main(page)).toContainText('1 辆车还没签过磅确认');
  await expect(main(page).locator('.cp', { hasText: '0013127' })).toHaveCount(0);
  // 先把今天的价定了，没签字的车也不带价
  expect(await led(page, (F, d) => [F.setPrice(d, 18), F.received().find(t => t.no === '0013127').price], h.TODAY)).toEqual([true, 0]);
  await as(page, 'kiln');
  await job(page, '符明');
  await tap(page, page.locator('#sheet [data-do^="feed:"], #post [data-do^="feed:"]').locator('visible=true').and(page.locator(':enabled')).first());
  expect(await led(page, F => F.s().tickets.find(t => t.no === '0013127').line)).toBeGreaterThan(0);
  await as(page, 'scale');
  await h.sign(page).catch(async () => { await tap(page, '#dock .btn.go'); await h.sign(page); });
  // 签完字，自动按当天的价
  expect(await led(page, F => [F.unpriced().length, F.tickets()[0].no, F.tickets()[0].price])).toEqual([2, '0013127', 18]);
});

for (const [where, go, back] of [['满车读数时', async p => { await tap(p, '#dock [data-a="weigh"]'); }, '1,630.0 公斤'], ['卸货时', async p => { await h.toForm(p); }, '符明在卸货']]) {
  test(`${where}也能未成交离场，撤销以后回到原来那一步`, async ({ page }) => {
    await h.open(page);
    await go(page);
    const form = await page.locator('#app').getAttribute('data-view') === 'settle';
    await tap(page, form ? '#form [data-a="leave"]' : '#sub [data-a="leave"]');
    await sheet(page, '确认离场');
    await expect(h1(page)).toHaveText('磅上没有车');
    await tap(page, '[data-a="undo"]');
    await expect(h1(page)).toHaveText(back);
  });
}
test('录称重时离场再撤销，填过的数还在', async ({ page }) => {
  await h.open(page);
  await h.weigh(page, { gross: 1700, stop: 'form' });
  await tap(page, '#form [data-a="leave"]');
  await sheet(page, '确认离场');
  await expect(h1(page)).toHaveText('磅上没有车');
  expect(await led(page, F => F.received().some(t => t.no === '0013127'))).toBe(false);
  await tap(page, '[data-a="undo"]');
  if (await page.locator('#app').getAttribute('data-view') !== 'settle') await tap(page, '#dock .btn.go');
  await expect(page.locator('#gross')).toHaveValue(/1,?700/);
});

test('照示例磅单填好：没填的补上，填过的不动', async ({ page }) => {
  await h.open(page);
  await h.toForm(page);
  await fill(page, '#gross', '1700');
  await tap(page, '[data-qc="ded"]');
  await tap(page, '[data-a="fillAll"]');
  await expect(page.locator('#gross')).toHaveValue(/1,?700/);
  await expect(page.locator('#dv')).toHaveValue('2');
  await expect(page.locator('#dock .btn.go')).toContainText('签字');
});

test('扣杂换单位要重新填；结算数取到 0.1 斤，刚好半分的往上取', async ({ page }) => {
  await h.open(page);
  await h.weigh(page, { gross: 1481, tare: 1210, ded: { mode: 'pct', v: 2.5 }, stop: 'form' });
  await expect(page.locator('#dock')).toContainText('528.5');
  await tap(page, '[data-dm="jin"]');
  await expect(page.locator('#dv')).toHaveValue('');
  await expect(page.locator('#dock .btn.go')).toContainText('扣杂数');
});

test('前面没有定过价时不给假参考价，也不拿它比三成', async ({ page }) => {
  await h.open(page);
  await as(page, 'boss');
  await page.evaluate(() => { self.yard.history.days = () => []; return self.yard.post('price', { p: {} }); });
  await expect(main(page).locator('[data-do^="same:"]')).toHaveCount(0);
  await page.getByLabel('今天的收购价').fill('40');
  await expect(main(page).locator('.dp .hint')).toHaveText(['', '']);
});

test('收发存按零点结存往下算：实物被动过就报对不平', async ({ page }) => {
  await h.open(page);
  await as(page, 'wh');
  await job(page, '干果收发存');
  await expect(main(page)).toContainText('对得平');
  await led(page, F => F.up({ lots: F.s().lots.map((l, i) => i ? l : { ...l, left: l.left - 100 }) }));
  await page.evaluate(() => self.yard.post('drybook'));
  await expect(main(page)).toContainText('对不平');
  await led(page, F => F.up({ tickets: F.s().tickets.map(t => t.no === '0013126' ? { ...t, line: 9 } : t) }));
  await as(page, 'kiln');
  await page.evaluate(() => self.yard.post('green'));
  await expect(main(page)).toContainText('对不平');
});

test('等得久的排前面：定价、进线、签收、付款都先办早来的', async ({ page }) => {
  await h.open(page);
  await h.weigh(page);
  const r = await led(page, F => { F.cutOff(); return [F.unpriced(), F.waiting()].map(x => x.map(t => t.at)); });
  for (const x of r) expect(x).toEqual([...x].sort((a, b) => a - b));
  await as(page, 'cash');
  const first = await led(page, F => F.s().pays.filter(b => b.st === 'open').at(-1).name);
  await expect(page.locator('#dock .btn.go')).toHaveText(`付给${first}`);
});

test('定价页列出当天每一车；点进单子再回来，填到一半的价还在', async ({ page }) => {
  await h.open(page);
  await h.weigh(page, { ded: { mode: 'pct', v: 3 } });
  await as(page, 'boss');
  await dock(page, '去定价');
  await expect(main(page).locator('.cp')).toHaveCount(9); // 昨天 2 车，今天 7 车
  const b = main(page).locator('.cp', { hasText: '0013127' });
  await expect(b).toContainText('扣杂');
  await expect(b.locator('img')).toHaveCount(1);
  await page.getByLabel('今天的收购价').fill('18.7');
  await tap(page, main(page).locator('.dp', { hasText: '今天的价' }).locator('summary'));
  await tap(page, b);
  await expect(h1(page)).toHaveText('符明这车');
  await tap(page, '#back');
  await expect(page.getByLabel('今天的收购价')).toHaveValue('18.7');
  await expect(b).toBeVisible(); // 展开的车还开着
  await expect(main(page)).toContainText('郑文海');
});

test('签字页写明货款付到哪个账户；身份证和账户只给经手的岗位看', async ({ page }) => {
  await h.open(page);
  await h.weigh(page, { stop: 'sign' });
  await expect(page.locator('#sign')).toContainText('尾号 7720，户名符明');
  const seen = async k => { await page.evaluate(k => { const Y = self.yard; Y.setMe(k, 0); Y.clearPages(); return Y.ACT.slip('0013122'); }, k); await h.idle(page); return main(page).innerText(); };
  for (const k of ['scale', 'boss', 'cash', 'acct']) expect(await seen(k), k).toMatch(/身份证[\s\S]*尾号/);
  for (const k of ['kiln', 'wh', 'sale']) expect(await seen(k), k).not.toMatch(/身份证|尾号/);
});

test('按等级列斤、占比、均价；占比加起来是一车', async ({ page }) => {
  await h.open(page);
  await as(page, 'sale');
  const rows = main(page).locator('.tb tbody tr');
  await expect(rows).toHaveCount(await led(page, F => F.byGrade(F.s().ships).length));
  await expect(rows.first().locator('td')).toHaveCount(4);
});

test('库存比等装车的单少时，销售页说清少多少', async ({ page }) => {
  await h.open(page);
  await led(page, F => F.up({ lots: F.s().lots.map((l, i) => ({ ...l, left: i ? 0 : 900 })) }));
  await as(page, 'sale');
  await expect(main(page).locator('.note')).toContainText('有 900 斤，比等装车的销售单少 100 斤');
});

test('仓管翻看出库单和入库单，单据上没有价格', async ({ page }) => {
  await h.open(page);
  await as(page, 'wh');
  for (const [k, t] of [['ck', '销售出库单'], ['rk', '干果入库单']]) {
    await tap(page, main(page).locator(`[data-do^="doc:${k}"]`).first());
    await expect(h1(page)).toHaveText(t);
    expect(await main(page).innerText()).not.toMatch(/¥|每斤|金额/);
    await dock(page, '返回');
  }
});

test('还有付不了的货款时，不说今天的款付完了', async ({ page }) => {
  await h.open(page);
  await led(page, F => { F.cutOff(); for (const b of F.s().pays.filter(b => b.st === 'open')) F.pay(b.id, b.amt, 'sample'); for (const d of new Set(F.unpriced().map(t => t.d))) F.setPrice(d, 18); F.cutOff(); for (const b of F.s().pays.filter(b => b.st === 'open')) F.pay(b.id, b.amt, 'sample'); });
  await as(page, 'cash');
  expect(await led(page, F => F.unpriced().length)).toBe(0);
  await expect(h1(page)).toHaveText('2 车付不了'); // 吉文前天、今天各一车
});

test('过了零点前面没收工：各岗位首页都提示，只有地磅和出纳能去收；前几天的能翻看', async ({ page }) => {
  await h.open(page, '2026-12-15T23:58:00+08:00');
  await page.clock.runFor('03:00');
  await as(page, 'kiln');
  await expect(main(page).locator('.note')).toContainText('昨天还没收工');
  await expect(main(page).locator('.late')).toHaveCount(0);
  await as(page, 'cash');
  await tap(page, main(page).locator('.late'));
  await expect(page.locator('#days [aria-pressed="true"]')).toHaveText('昨天');
  await tap(page, '#days [data-day="2026-12-16"]');
  await expect(page.locator('#days [aria-pressed="true"]')).toHaveText('今天');
});

test('收工检查里不拦收工的事，自己看得到的可以直接去办', async ({ page }) => {
  await h.open(page);
  await h.priceAll(page);
  await as(page, 'cash');
  await tap(page, main(page).locator('[data-a="closing"]'));
  await tap(page, page.locator('#day [data-go="cash"]').first());
  await expect(h1(page)).toHaveText('5 人等截单');
  await as(page, 'scale');
  await tap(page, '#end');
  await expect(page.locator('#day [data-go]')).toHaveCount(0);
});

test('进度存不下时说一声', async ({ page }) => {
  await h.open(page);
  await page.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('满了', 'QuotaExceededError'); }; });
  await tap(page, '#dock [data-a="weigh"]');
  await page.clock.runFor(600);
  await expect(page.locator('#toast')).toContainText('存不下演示进度');
});

test('月报每天的数字有合计行，合计等于上面的总数', async ({ page }) => {
  await h.open(page);
  await as(page, 'boss');
  await page.evaluate(() => self.yard.post('report', { m: 'month' }));
  await page.locator('details summary').click();
  const sum = await page.evaluate(() => { const n = e => Number(e.textContent.replace(/,/g, '')), t = document.querySelector('details .tb'); return [[...t.tBodies[0].rows].reduce((a, r) => a + n(r.cells[2]), 0), n(t.tFoot.rows[0].cells[2])]; });
  expect(sum[0]).toBeCloseTo(sum[1], 1);
  await expect(main(page)).toContainText('加工，不含今天');
});

test('演示路线里写着怎么装到手机桌面', async ({ page }) => {
  await h.open(page);
  await page.evaluate(() => self.yard.DO.route());
  await expect(page.locator('#sheet')).toContainText('添加到主屏幕');
});

// ---- 第二轮复核查出来的 ----
test('刚点用这个读数、车还在开走就离场：首页回到没有车，能撤销', async ({ page }) => {
  await h.open(page, undefined, 'no-preference');
  await tap(page, '#dock [data-a="weigh"]');
  await tap(page, '#dock [data-a="use"]');
  await page.locator('#form [data-a="leave"]').evaluate(e => e.click());
  await page.clock.runFor(600);
  await page.locator('#sheet .btn.go').evaluate(e => e.click());
  await h.idle(page);
  for (let i = 0; i < 6; i++) await page.clock.runFor(500);
  await expect(h1(page)).toHaveText('磅上没有车');
  await expect(page.locator('#dock')).not.toContainText('读皮重');
  await expect(page.locator('[data-a="undo"]')).toBeVisible();
});

const closeDay = async page => {
  await h.weigh(page);
  await h.priceAll(page);
  await tap(page, '#end');
  await dock(page, '收工');
  await dock(page, '回首页');
};
test('收工以后过了零点，首页不再说今天收工了', async ({ page }) => {
  await h.open(page, '2026-12-15T23:55:00+08:00');
  await closeDay(page);
  await expect(h1(page)).toHaveText('今天收工了');
  await page.clock.runFor('08:00');
  await expect(h1(page)).not.toHaveText('今天收工了');
  await expect(page.locator('#dock')).not.toContainText('附件包');
});
test('收工以后又来一车、没成交走了，点错了照样能撤销', async ({ page }) => {
  await h.open(page);
  await closeDay(page);
  await h.arrive(page, '王海');
  await tap(page, '#sub [data-a="leave"]');
  await sheet(page, '确认离场');
  await expect(h.sub(page)).toContainText('王海未成交离场');
  await tap(page, '[data-a="undo"]');
  await expect(h1(page)).toHaveText('王海在等过磅');
});

test('同一个人跨天的车，截单前就说准会生成几笔', async ({ page }) => {
  await h.open(page);
  // 昨天的车还没截单，今天的也定了价：陈建、符明各有两天的车
  await h.priceAll(page);
  expect(await led(page, F => new Set(F.uncut().filter(t => t.name === '陈建').map(t => t.d)).size)).toBe(2);
  const n = await led(page, F => F.s().pays.length);
  await as(page, 'cash');
  await dock(page, '截单');
  const say = Number((await page.locator('#sheet').innerText()).match(/生成 (\d+) 笔/)[1]);
  await sheet(page, '确认截单');
  expect(await led(page, F => F.s().pays.length) - n).toBe(say);
});

test('磅上有车时，演示路线不会跳去给别的车签字', async ({ page }) => {
  await h.open(page);
  await h.weigh(page, { stop: 'sign' });
  await tap(page, '#back');
  if (await page.locator('#sheet.on').count()) await page.locator('#sheet .btn', { hasText: '回首页' }).click();
  await h.arrive(page, '林春');
  await tap(page, '#dock [data-a="weigh"]');
  await page.evaluate(() => { const Y = self.yard; Y.DO.route(); });
  await tap(page, page.locator('#sheet button', { hasText: '卖货人签字离场' }));
  await expect(page.locator('#toast.on')).toContainText('先把林春这车称完');
  await expect(page.locator('#sheet.on')).toHaveCount(0);
  expect(await page.evaluate(() => self.yard.onsite().filter(c => c.st === 'read').length)).toBe(1);
});

// ---- 演示数据的行情（用户 2026-12-24：收购定价一般在 10～40 元，干果售价 80～200 元） ----
test('收购单价都在每斤 10～40 元，报表里以前的日子也一样；干果售价在每斤 80～200 元，高过青果成本', async ({ page }) => {
  await h.open(page);
  for (const e of [0, 1]) {
    await as(page, 'boss', e);
    const r = await led(page, (F, a, Y) => {
      const xs = Y.history.days(), t = Y.history.total(xs), s = F.s(), sold = [...s.orders, ...s.ships].flatMap(o => o.items.map(i => i.p));
      return { mn: t.mn, mx: t.mx, now: Object.values(s.prices).map(q => q.p), cost: 18.5 / 0.22, low: F.sum([...s.orders, ...s.ships], o => F.soAmt(o)) / F.sum([...s.orders, ...s.ships], o => F.soJin(o)), sold };
    });
    expect(r.mn).toBeGreaterThanOrEqual(10);
    expect(r.mx).toBeLessThanOrEqual(40);
    for (const p of r.now) { expect(p).toBeGreaterThanOrEqual(10); expect(p).toBeLessThanOrEqual(40); }
    for (const p of r.sold) { expect(p).toBeGreaterThanOrEqual(80); expect(p).toBeLessThanOrEqual(200); }
    expect(r.low).toBeGreaterThan(r.cost);
  }
  expect(await led(page, F => F.s().pays.every(b => b.amt === F.cents(F.sum(b.nos, n => F.amt(F.tickets().find(t => t.no === n))))))).toBe(true);
});

test('年报金额上了千万，320 像素宽的对比表也不撑出边', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await h.open(page);
  for (const e of [0, 1]) for (const [m, basis] of [['year', 'year'], ['year', 'season'], ['month', 'year']]) {
    await page.evaluate(([e, m, basis]) => { const Y = self.yard; Y.setMe('boss', e); Y.useEnt(e); Y.clearPages(); return Y.post('report', { m, basis }); }, [e, m, basis]);
    await h.idle(page);
    await page.evaluate(() => { document.querySelector('#post details').open = true; });
    const over = await page.evaluate(() => [...document.querySelectorAll('#post .card')].filter(c => { const t = c.querySelector('.tb'); return t && t.offsetWidth && t.getBoundingClientRect().right > c.getBoundingClientRect().right - parseFloat(getComputedStyle(c).paddingRight) + 1; }).length);
    expect(over, `${e} ${m} ${basis}`).toBe(0);
  }
});
