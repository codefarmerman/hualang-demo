// 收购价按天定（用户 2026-12-26：一天定一次，当天收的货同一个价，不按车定；2026-12-27：不设录入时间，按天列出还没定价的日子）
const h = require('./helpers');
const { test, expect, tap, dock, sheet, as, h1, sub, main, led } = h;

const DAYS = ['2026-12-26T22:30:00+08:00', '2026-12-26T06:10:00+08:00', '2026-12-26T00:02:00+08:00'];
const BDAY = '2026-12-24', YDAY = '2026-12-25', TODAY = '2026-12-26';
const toPrice = async page => { await as(page, 'boss'); await page.evaluate(() => self.yard.post('price', { p: {} })); await h.idle(page); };
const prices = (page, d) => led(page, (F, d) => [...new Set(F.tickets(d).map(t => t.price))], d);

for (const at of DAYS) test(`开场数据合规矩：前天一个价，昨天、今天没定，账都对得平（${at.slice(11, 16)}）`, async ({ page }) => {
  await h.open(page, at);
  expect(await prices(page, BDAY)).toEqual([18]);
  for (const d of [YDAY, TODAY]) expect(await prices(page, d)).toEqual([0]);
  expect(await led(page, (F, d, Y) => [Y.closing.shut(d), Y.closing.stale(d)], YDAY)).toEqual([true, false]);
  const r = await led(page, (F, [y], Y) => {
    const f = F.tickets(y), g = F.green(), d = Y.history.days(), x = d.find(x => x.d === y), pay = F.s().pays[0], ln = F.s().lines[6];
    return { green: g.end === g.real, shut: Y.closing.shut(y), stale: Y.closing.stale(y), late: Y.closing.lateDays().length, paid: pay.amt === F.cents(F.sum(f.filter(t => t.batch), F.amt)),
      day: x.jin === F.d1(F.sum(f, t => t.jin)) && x.amt === F.cents(F.sum(f, F.amt)) && x.n === f.length, one: d.filter(x => x.mx).every(x => x.mn === x.mx), fed: f.every(t => t.jx.at <= ln.ts) };
  }, [BDAY]);
  expect(r).toEqual({ green: true, shut: true, stale: false, late: 0, paid: true, day: true, one: true, fed: true });
});

test('定一次，当天的车都是这个价；车没来也能先定，后来的车签完字自动按它算', async ({ page }) => {
  await h.open(page, DAYS[0]);
  await toPrice(page);
  await expect(page.locator('[data-p]')).toHaveCount(2);
  await page.getByLabel('今天的收购价').fill('18.5');
  await expect(main(page).locator('.cp', { hasText: '0013124' })).toContainText('42,857.10');
  await dock(page, '定价，6 车');
  await expect(h1(page)).toHaveText('收购定价'); // 昨天的还没定，接着列出来
  await expect(sub(page)).toHaveText('一天一个价，2 车在等');
  await expect(page.locator('[data-p]')).toHaveCount(1);
  expect(await prices(page, TODAY)).toEqual([18.5]);
  await as(page, 'scale');
  await h.weigh(page);
  expect(await led(page, F => { const t = F.tickets()[0]; return [t.no, t.price, F.amt(t), F.unpriced().length]; })).toEqual(['0013127', 18.5, 15540, 2]);
});

for (const at of [DAYS[0], DAYS[2]]) test(`改价全天一起变，原价和原因留在单据上；定价后才签字的车不留（${at.slice(11, 16)}）`, async ({ page }) => {
  await h.open(page, at);
  const r = await led(page, (F, d) => { F.setPrice(d, 18.5); const same = F.setPrice(d, 18.5), up = F.setPrice(d, 19, '行情变动'); return [same, up, [...new Set(F.tickets(d).map(t => `${t.price}/${t.pw.map(w => w.p + w.why)}`))], F.s().log[0].k]; }, TODAY);
  expect(r).toEqual([false, true, ['19/18.5行情变动'], '改价']);
  await page.clock.runFor('01:00');
  await as(page, 'scale');
  await h.weigh(page);
  expect(await led(page, F => { const t = F.tickets()[0]; return [t.no, t.price, !!t.pw]; })).toEqual(['0013127', 19, false]);
});

test('当天有车截了单就不能改价，都撤出来才行；付过款的那天改不了，页面写明原因', async ({ page }) => {
  await h.open(page, DAYS[0]);
  await h.priceAll(page, 18.5);
  await led(page, F => { F.cutOff(); });
  await toPrice(page);
  await expect(main(page).locator('[data-do^="reprice:"]')).toHaveCount(0);
  await expect(main(page)).toContainText('撤出批次才能改');
  await expect(main(page)).toContainText('已付款 2 车，不能再改');
  expect(await led(page, (F, [t, y]) => {
    const no = [F.setPrice(t, 20, '单价录错'), F.setPrice(y, 20, '单价录错')], cut = F.tickets(t).filter(t => t.batch);
    cut.slice(1).forEach(t => F.pullOut(t.no)); no.push(F.setPrice(t, 20, '单价录错')); F.pullOut(cut[0].no); no.push(F.setPrice(t, 20, '单价录错'));
    return [no, cut.length > 1];
  }, [TODAY, BDAY])).toEqual([[false, false, false, true], true]);
});

test('改价要写原因；差三成以上再点一次才算', async ({ page }) => {
  await h.open(page, DAYS[0]);
  await h.priceAll(page);
  await toPrice(page);
  await tap(page, `[data-do="reprice:${TODAY}"]`);
  await page.locator('#rp').fill('18');
  await tap(page, '#sheet .btn.go');
  await expect(page.locator('#rh')).toContainText('一样');
  await page.locator('#rp').fill('25');
  await tap(page, '#sheet .btn.go');
  await expect(page.locator('#rh')).toHaveText('还差改价原因。');
  await sheet(page, '单价录错');
  await tap(page, '#sheet .btn.go');
  await expect(page.locator('#rh')).toContainText('三成');
  expect(await prices(page, TODAY)).toEqual([18]);
  await tap(page, '#sheet .btn.go');
  expect(await prices(page, TODAY)).toEqual([25]);
});

test('两个厂各定各的价', async ({ page }) => {
  await h.open(page, DAYS[0]);
  await h.priceAll(page, 18.5);
  await as(page, 'boss', 1);
  await expect(h1(page)).toHaveText('今天还没定价');
  expect(await prices(page, TODAY)).toEqual([0]);
  await h.priceAll(page, 17.8);
  expect(await prices(page, TODAY)).toEqual([17.8]);
  await as(page, 'boss', 0);
  expect(await prices(page, TODAY)).toEqual([18.5]);
});

test('前几天没定价的按天列出来：一天一格，各按各的价，哪天先定都行', async ({ page }) => {
  await h.open(page, '2026-12-15T23:58:00+08:00');
  await page.clock.runFor('05:00');
  await as(page, 'boss');
  await dock(page, '去定价');
  await expect(sub(page)).toHaveText('2 天的价没定，一共 8 车');
  await expect(main(page).locator('.dp .k')).toContainText(['前天的价', '昨天的价']);
  await expect(page.locator('[data-p]')).toHaveCount(2); // 今天还没来车，不算要填的
  await page.getByLabel('昨天的收购价').fill('18.2');
  await dock(page, '定价，6 车');
  await expect(page.locator('[data-p]')).toHaveCount(1);
  await expect(page.getByLabel('前天的收购价')).toBeVisible();
  await tap(page, '[data-do="priceNow"]'); // 前天的没定，也能先定今天的
  await page.getByLabel('今天的收购价').fill('18.9');
  await dock(page, '定今天的价');
  expect(await led(page, F => F.unpriced().length)).toBe(2);
  expect(await led(page, F => ['2026-12-15', '2026-12-16'].map(d => F.s().prices[d].p))).toEqual([18.2, 18.9]);
  expect(await prices(page, '2026-12-15')).toEqual([18.2]);
});

test('厂长首页、日报写的都是当天那一个价；没定时写未定', async ({ page }) => {
  await h.open(page, DAYS[0]);
  await as(page, 'boss');
  const cell = () => main(page).locator('.kpi div', { hasText: '今天的收购价' }).first();
  await expect(cell()).toContainText('未定');
  await expect(cell()).toContainText('前天 18.00');
  await h.priceAll(page, 18.5);
  await page.evaluate(() => self.yard.ui.refresh());
  await expect(cell()).toContainText('18.50');
  await page.evaluate(() => self.yard.post('report'));
  await h.idle(page);
  await expect(main(page)).toContainText('18.50');
  await expect(main(page)).not.toContainText(/最低|最高/);
});

test('新的一天车还没来：厂长首页就能先定价，定错了也能改', async ({ page }) => {
  await h.open(page, '2026-12-15T23:58:00+08:00');
  await led(page, F => { const pay = () => { F.cutOff(); for (const b of F.s().pays.filter(b => b.st === 'open')) F.pay(b.id, b.amt, 'sample'); }; for (const d of new Set(F.unpriced().map(t => t.d))) F.setPrice(d, 18); pay(); });
  await page.clock.runFor('05:00');
  await as(page, 'boss');
  await expect(h1(page)).toHaveText('2 张单等签字'); // 没来车，不催定价
  await expect(main(page).locator('.job', { hasText: '改价' })).toHaveCount(0);
  await h.job(page, '收购定价');
  await expect(sub(page)).toHaveText('可以先定今天的价');
  await page.getByLabel('今天的收购价').fill('18.3');
  await dock(page, '定今天的价');
  await dock(page, '回首页');
  await h.job(page, '改价');
  await tap(page, '[data-do="reprice:2026-12-16"]');
  await page.locator('#rp').fill('18.6');
  await sheet(page, '单价录错');
  await tap(page, '#sheet .btn.go');
  expect(await led(page, F => F.s().prices['2026-12-16'].p)).toBe(18.6);
});

test('定价页开着过了零点，接着填不报错，定的还是页面上那一天', async ({ page }) => {
  const errs = [];
  page.on('pageerror', e => errs.push(String(e)));
  await h.open(page, '2026-12-15T23:59:50+08:00');
  await toPrice(page);
  await page.clock.setSystemTime(new Date('2026-12-16T00:00:05+08:00'));
  await page.locator('[data-p="2026-12-15"]').fill('18.4');
  await dock(page, '定价，6 车');
  expect(await led(page, F => [F.s().prices['2026-12-15']?.p, F.s().prices['2026-12-16']?.p])).toEqual([18.4, undefined]);
  expect(errs).toEqual([]);
});

test('昨天的价定好还没截单，今天车没来：首页“收购定价”和“改价”都在', async ({ page }) => {
  await h.open(page, '2026-12-15T23:58:00+08:00');
  await h.priceAll(page, 18.5);
  await page.clock.runFor('05:00');
  await as(page, 'boss');
  await expect(main(page).locator('.job', { hasText: '改价' })).toHaveCount(1);
  await h.job(page, '收购定价');
  await page.getByLabel('今天的收购价').fill('18.8');
  await dock(page, '定今天的价');
  expect(await led(page, F => F.s().prices['2026-12-16'].p)).toBe(18.8);
});

test('先定今天的价，填到一半过了零点：定的还是填的那一天，不丢', async ({ page }) => {
  await h.open(page, '2026-12-15T23:58:00+08:00');
  await page.clock.setSystemTime(new Date('2026-12-16T23:59:30+08:00'));
  await page.clock.runFor('00:05');
  await toPrice(page);
  await tap(page, '[data-do="priceNow"]');
  await page.getByLabel('今天的收购价').fill('18.8');
  await page.clock.setSystemTime(new Date('2026-12-17T00:00:20+08:00'));
  await dock(page);
  expect(await led(page, F => [F.s().prices['2026-12-16']?.p, F.s().prices['2026-12-17']?.p])).toEqual([18.8, undefined]);
});

test('一次补定几天：每一天的附件包都能点进去更新；月报写明还有几天没定价', async ({ page }) => {
  await h.open(page, '2026-12-15T22:30:00+08:00');
  await as(page, 'boss');
  await page.evaluate(() => self.yard.post('report', { m: 'month' }));
  await expect(main(page)).toContainText('有 2 天还没定价，5,657.8 斤没有算进金额和均价');
  await as(page, 'scale');
  await h.weigh(page);
  await tap(page, '#end');
  await dock(page, '收工');
  await h.priceAll(page);
  await as(page, 'cash');
  await expect(main(page).locator('[data-a="closing"]')).toContainText('另有 1 天的附件包要更新');
  await tap(page, main(page).locator('[data-a="closing"]').first());
  await dock(page, '重新收工');
  await expect(h1(page)).toHaveText('今天收工了');
  await tap(page, '#pmore [data-late="2026-12-14"]'); // 今天收了工，昨天的也点得到
  await dock(page, '重新收工');
  await expect(page.locator('#pmore [data-late]')).toHaveCount(0);
  expect(await page.evaluate(() => self.yard.closing.staleDays())).toEqual([]);
});

test('没定价照样收工；过几天补定，那天的附件包提示要更新，重新收工出新版', async ({ page }) => {
  await h.open(page, '2026-12-15T22:30:00+08:00');
  await h.weigh(page);
  await tap(page, '#end');
  await expect(page.locator('.soft li', { hasText: '还没定价' })).toContainText('7车');
  await dock(page, '收工');
  await expect(h1(page)).toHaveText('今天收工了');
  await expect(page.locator('#pcalc div', { hasText: '没定价' })).toContainText('7车');
  await page.clock.setSystemTime(new Date('2026-12-17T09:00:00+08:00')); // 第三天
  await page.clock.runFor('01:00');
  await as(page, 'cash');
  await expect(main(page).locator('.late')).toHaveCount(0); // 不说前天没收工
  expect(await led(page, F => F.cutOff().length)).toBeGreaterThan(0); // 13 号的能截，没定价的不进批次
  expect(await led(page, F => F.tickets('2026-12-15').some(t => t.batch))).toBe(false);
  await toPrice(page);
  await page.getByLabel('前天的收购价').fill('19');
  await dock(page, '定价，7 车');
  expect(await prices(page, '2026-12-15')).toEqual([19]);
  await as(page, 'cash');
  await tap(page, main(page).locator('[data-a="closing"]').first());
  await tap(page, '[data-late="2026-12-15"]');
  await dock(page, '重新收工');
  expect(await led(page, F => F.s().packs['2026-12-15'].map(p => p.wait))).toEqual([7, 0]);
});

test('话要说准：有车没定价不说已全部付清；当天付过款，撤出时不再说能改价；按车号定不了价', async ({ page }) => {
  await h.open(page, DAYS[0]);
  await as(page, 'boss', 1);
  await expect(main(page).locator('.kpi div', { hasText: '待付货款' })).toContainText('另有 2 车待定价');
  await as(page, 'boss', 0);
  expect(await led(page, F => F.setPrice('0013126', 18))).toBe(false);
  await h.priceAll(page);
  const no = await led(page, (F, d) => { F.cutOff(); const xs = F.s().pays.filter(b => b.st === 'open' && b.d === d); F.pay(xs[0].id, xs[0].amt, 'sample'); return xs[1].nos[0]; }, TODAY);
  await as(page, 'cash');
  await page.evaluate(no => { const Y = self.yard; return Y.post('pay', { id: Y.flow.tickets().find(t => t.no === no).batch }); }, no);
  await h.idle(page);
  await tap(page, `[data-do="pullAsk:${no}"]`);
  await expect(page.locator('#sheet')).toContainText('当天已经有车付过款，价不能再改');
});

test('昨天的日报里，抽查张数按真的抽查记录算', async ({ page }) => {
  await h.open(page, DAYS[0]);
  const au = () => led(page, (F, d, Y) => Y.history.days().find(x => x.d === d).au, YDAY);
  expect(await au()).toBe(0);
});
