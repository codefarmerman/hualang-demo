// 销售、厂长、出纳、会计：开单、验收、定价、签字、付款、发票、抽查、报表
const h = require('./helpers');
const { test, expect, tap, dock, sheet, job, as, h1, main, led, fill } = h;

const err = page => page.locator('#dock .btn.go');
const post = async (page, f, a) => { await page.evaluate(([f, a]) => (0, eval)(`(${f})`)(self.yard, a), [f.toString(), a]); await h.idle(page); };

test.describe('开销售单', () => {
  const open = async page => { await h.open(page); await as(page, 'sale'); };
  test('八大类都能选，中条、优果、三开能选到细分；按等级、重量、价格算出金额，能卖的马上减少', async ({ page }) => {
    await open(page);
    await expect(h1(page)).toHaveText('能卖 2,198 斤');
    await dock(page, '开销售单');
    await tap(page, '[data-do="grade:0"]');
    await expect(page.locator('#sheet .grades > div')).toHaveCount(8);
    await expect(page.locator('#sheet .grades button')).toHaveCount(12);
    await sheet(page, '先不选');
    await tap(page, '#back');
    await h.order(page, '某客户', [['优4', '800', '28.5'], ['小三开', '100.5', '24.01']]);
    await expect(page.locator('#oj')).toHaveText('900.5 斤');
    await dock(page, '通知装车');
    const o = await led(page, F => { const o = F.s().orders.at(-1); return [F.soJin(o), F.soAmt(o), o.by.n]; });
    expect(o).toEqual([900.5, 25213.01, '许晓燕']);
    await expect(h1(page)).toHaveText('能卖 1,297.5 斤');
  });
  test('缺项、重复等级、超过能卖的都不能提交', async ({ page }) => {
    await open(page);
    await dock(page, '开销售单');
    await expect(err(page)).toHaveText('还差客户');
    await fill(page, '#f-cust', '某客户');
    await expect(err(page)).toHaveText('还差等级');
    await tap(page, '[data-do="grade:0"]');
    await tap(page, '[data-do="setG:0,白上"]');
    for (const v of ['', '0', '-3', 'abc']) { await fill(page, '[data-i="jin:0"]', v); await expect(err(page), v).toHaveText('还差重量'); }
    await fill(page, '[data-i="jin:0"]', '100');
    for (const v of ['', '0', '1000', '1.234']) { await fill(page, '[data-i="p:0"]', v); await expect(err(page), v).toHaveText('还差单价'); }
    await fill(page, '[data-i="p:0"]', '30');
    await fill(page, '[data-i="jin:0"]', '2198.1');
    await expect(err(page)).toHaveText('超过能卖的');
    await dock(page);
    expect(await led(page, F => F.s().orders.length)).toBe(1);
    await fill(page, '[data-i="jin:0"]', '2198');
    await expect(err(page)).toHaveText('通知装车');
    await tap(page, '[data-do="addRow"]');
    await tap(page, '[data-do="setG:1,白上"]');
    await fill(page, '[data-i="jin:1"]', '0.1');
    await fill(page, '[data-i="p:1"]', '30');
    await expect(err(page)).toHaveText('白上写重了');
    await tap(page, '[data-do="rm:1"]');
    await expect(err(page)).toHaveText('通知装车');
  });
  test('装车前能改能撤，撤单要再确认；单号不会重复用', async ({ page }) => {
    await open(page);
    await h.order(page, '甲', [['白上', '100', '30']]);
    await dock(page, '通知装车');
    const id = await led(page, F => F.s().orders.at(-1).id);
    await job(page, '甲');
    await sheet(page, '修改');
    await fill(page, '[data-i="jin:0"]', '120');
    await dock(page, '保存修改');
    expect(await led(page, F => F.soJin(F.s().orders.at(-1)))).toBe(120);
    await job(page, '甲');
    await sheet(page, '撤销');
    await expect(page.locator('#sheet.on')).toBeVisible();
    expect(await led(page, F => F.s().orders.length)).toBe(2);
    await tap(page, '#sheet .btn.go');
    expect(await led(page, F => F.s().orders.length)).toBe(1);
    await h.order(page, '乙', [['白上', '100', '30']]);
    await dock(page, '通知装车');
    expect(await led(page, F => F.s().orders.at(-1).id)).not.toBe(id);
  });
  test('正在改的单这时装了车，保存不进去', async ({ page }) => {
    await open(page);
    await job(page, '湘潭');
    await sheet(page, '修改');
    await led(page, F => { const o = F.s().orders[0]; F.ship(o, { net: 1000, empty: 8200, full: 8700, driver: '张', plate: 'A', no: 5031, sig: { n: '张' } }); });
    await dock(page, '保存修改');
    await expect(page.locator('#sheet')).toContainText('已经装车了');
    expect(await led(page, F => F.s().orders.length)).toBe(0);
  });
});

test.describe('到货验收', () => {
  const open = async page => { await h.open(page); await as(page, 'sale'); await job(page, '湖南某食品厂'); };
  for (const v of ['-1', 'abc', '1203.1', '']) {
    test(`扣重「${v}」不能验收，保持在途`, async ({ page }) => {
      await open(page);
      await fill(page, '#f-cut', v);
      await expect(err(page)).toHaveText('扣重不对');
      await dock(page);
      expect(await led(page, F => F.s().ships.find(s => s.cust === '湖南某食品厂').st)).toBe('way');
    });
  }
  test('扣 12 斤按 1,191 斤结算，每个等级按占比分摊；缺签收单有标记、可以补', async ({ page }) => {
    await open(page);
    await fill(page, '#f-cut', '12');
    await expect(page.locator('#aq')).toHaveText('1,191 斤');
    await dock(page, '先登记，签收单后补');
    await sheet(page, '确认登记');
    const r = await led(page, F => { const s = F.s().ships.find(s => s.cust === '湖南某食品厂'), g = F.byGrade([s]); return [F.netOf(s), F.shipAmt(s), F.sum(g, x => x.jin), F.sum(g, x => x.amt), g.map(x => [x.c, Math.round(x.jin * 100) / 100])]; });
    expect(r[0]).toBe(1191);
    expect(r[1]).toBe(165747.5);
    expect(r[2]).toBeCloseTo(1191, 6);
    expect(r[3]).toBeCloseTo(165747.5, 6);
    expect(r[4]).toEqual([['白上', 496.25], ['三开', 694.75]]);
    await job(page, '湖南某食品厂');
    await expect(main(page)).toContainText('1,191 斤');
    await expect(main(page)).toContainText('165,747.50');
    await dock(page, '补签收单');
    await expect(err(page)).toHaveClass(/todo/);
    await tap(page, '[data-do="sample"]');
    await dock(page, '保存照片');
    await expect(main(page)).toContainText('待开票');
  });
  test('一斤不扣时，结算金额和销售单金额一分不差', async ({ page }) => {
    await h.open(page);
    expect(await led(page, F => { const s = { net: 333.3, cut: 0, items: [{ g: '白上', jin: 111.1, p: 33.33 }, { g: '三开', jin: 222.2, p: 24.07 }] }; return F.shipAmt(s) === F.soAmt(s); })).toBe(true);
  });
  test('客户全部不收：标成待处理，不算销售，可以重新登记', async ({ page }) => {
    await open(page);
    await fill(page, '#f-cut', '1203');
    await expect(page.locator('#ah')).toContainText('全部不收');
    await dock(page, '标成待处理');
    await sheet(page, '标成待处理');
    await expect(main(page)).toContainText('客户全部不收');
    expect(await led(page, F => F.s().ships.filter(s => s.st === 'ok').length)).toBe(1);
    await job(page, '湖南某食品厂');
    await sheet(page, '重新登记');
    await expect(h1(page)).toHaveText('登记验收');
    expect(await led(page, F => F.s().ships.find(s => s.cust === '湖南某食品厂').st)).toBe('way');
  });
});

test.describe('厂长', () => {
  const open = async page => { await h.open(page); await as(page, 'boss'); };
  test('一登录就有事可办：一车待定价、两张单待签字；办完就清空', async ({ page }) => {
    await open(page);
    await expect(h1(page)).toHaveText('1 车等您定价');
    await expect(h.sub(page)).toHaveText('还有 2 张单等签字');
    await dock(page, '去定价');
    await tap(page, '[data-do^="same:"]');
    await dock(page, '定价');
    await dock(page, '回首页');
    await dock(page, '去签字');
    await dock(page);
    await expect(h1(page)).toHaveText('单据都签完了');
    await dock(page);
    await expect(h1(page)).toHaveText('今天的都办完了');
  });
  for (const v of ['0', '-1', '100', '18.605', 'abc', '']) {
    test(`单价「${v}」不能录`, async ({ page }) => {
      await open(page);
      await dock(page, '去定价');
      await page.getByLabel('林春的单价').fill(v);
      await dock(page);
      expect(await led(page, F => F.unpriced().length)).toBe(1);
    });
  }
  test('和同一类上一车差三成以上要再问一遍；农户、收购商各比各的', async ({ page }) => {
    await open(page);
    expect(await led(page, F => [F.lastPrice('A'), F.lastPrice('B')])).toEqual([18, 18.5]);
    await dock(page, '去定价');
    await page.getByLabel('林春的单价').fill('23.4'); // 刚好三成，不问
    await expect(page.locator('[data-h="0013126"]')).toHaveText('');
    await page.getByLabel('林春的单价').fill('23.41');
    await expect(page.locator('[data-h="0013126"]')).toContainText('三成');
    await dock(page, '定价');
    await sheet(page, '回去改');
    expect(await led(page, F => F.unpriced().length)).toBe(1);
    await dock(page, '定价');
    await sheet(page, '按此单价');
    expect(await led(page, F => F.tickets().find(t => t.no === '0013126').price)).toBe(23.41);
  });
  test('几车同一个价：勾上的才填，填完还要点定价；定价带上厂长签名', async ({ page }) => {
    await h.open(page);
    await h.weigh(page);
    await as(page, 'boss');
    await dock(page, '去定价');
    await tap(page, '[data-a="@fillAsk"]');
    await page.locator('#sheet input[value="0013126"]').uncheck();
    await page.locator('#rp').fill('18.7');
    await tap(page, '#sheet .btn.go');
    await expect(page.getByLabel('符明的单价')).toHaveValue('18.70');
    await expect(page.getByLabel('林春的单价')).toHaveValue('');
    expect(await led(page, F => F.unpriced().length)).toBe(2);
    await dock(page, '定价');
    expect(await led(page, F => { const t = F.tickets().find(t => t.no === '0013127'); return [t.price, t.ps.n, F.unpriced().length]; })).toEqual([18.7, '郑文海', 1]);
  });
  test('只有厂长能定价；截单以后不能直接改价', async ({ page }) => {
    await open(page);
    await post(page, Y => Y.post('price', { p: {} }));
    await tap(page, '[data-do="reprice:0013124"]');
    await page.locator('#rp').fill('17.5');
    await tap(page, '#sheet .btn.go');
    await expect(page.locator('#rh')).toHaveText('还差改价原因。');
    await sheet(page, '单价录错');
    await tap(page, '#sheet .btn.go');
    expect(await led(page, F => F.tickets().find(t => t.no === '0013124').price)).toBe(17.5);
    await led(page, F => { F.cutOff(); });
    await page.evaluate(() => self.yard.ui.refresh());
    await expect(main(page).locator('[data-do="reprice:0013124"]')).toHaveCount(0);
    expect(await led(page, F => F.setPrice('0013124', 9))).toBe(false);
  });
  test('批量签字：去掉勾的留着，其余签上；一张都没勾时不能签', async ({ page }) => {
    await open(page);
    await post(page, Y => Y.ACT.fsign());
    const n = await page.locator('[data-off]').count();
    expect(n).toBe(2);
    for (let i = 0; i < n; i++) await page.locator('[data-off]').nth(i).uncheck();
    await page.evaluate(() => self.yard.ACT.signAll());
    expect(await led(page, F => F.unsigned().length)).toBe(2);
    await page.locator('[data-off]').first().check();
    await dock(page, '1 张');
    await expect(page.locator('[data-off]')).toHaveCount(1);
    expect(await led(page, F => F.unsigned().length)).toBe(1);
  });
  test('抽查：换一批不丢结果、不重复抽，有疑问要点“查清了”才算完', async ({ page }) => {
    await open(page);
    await job(page, '今日抽查');
    await expect(page.locator('.aud')).toHaveCount(3);
    const no = await led(page, F => self.yard.audit().ids[0]);
    await tap(page, `[data-do="mark:${no},bad"]`);
    await expect(page.locator('.aud')).toHaveCount(2);
    for (let i = 0; i < 3; i++) { await dock(page, '换一批'); expect(await led(page, () => self.yard.audit().ids)).not.toContain(no); }
    await expect(main(page)).toContainText('有疑问');
    await tap(page, '#back');
    await job(page, '需要关注');
    await expect(main(page)).toContainText('抽查有疑问');
    await tap(page, '#back');
    await job(page, '今日抽查');
    await tap(page, '[data-do^="clear:"]');
    await expect(main(page)).toContainText('查清');
    await tap(page, '#back');
    await job(page, '需要关注');
    await expect(main(page)).not.toContainText('抽查有疑问');
  });
  test('总览的数字不重复算：正在生产的线和一览表一致', async ({ page }) => {
    await open(page);
    const n = await led(page, F => F.s().lines.filter(l => F.stat(l) === 'run').length);
    expect(n).toBe(4);
    await expect(main(page).locator('li', { hasText: '在生产' })).toHaveText('在生产另有 1 条可以出料4/ 8条线');
    // 只列现在有的事
    await job(page, '需要关注');
    await expect(main(page)).toContainText('收款户名不是本人');
    await expect(main(page)).not.toContainText('磅单缺号没说明');
  });
});

test.describe('出纳', () => {
  const open = async page => { await h.open(page); await as(page, 'cash'); };
  const pay = async (page, v) => { await dock(page, '付给'); await fill(page, '#f-got', v); await tap(page, '[data-do="sample"]'); };
  test('同一个人的车合成一笔；户名不是本人的进不了批次', async ({ page }) => {
    await h.open(page);
    await led(page, F => { const t = F.tickets().find(t => t.name === '王海'), x = F.s().tickets.map(t => t.no === '0013122' ? { ...t, sid: 5, name: '林春' } : t.no === '0013126' ? { ...t, price: 18 } : t); F.up({ tickets: x }); });
    await as(page, 'cash');
    const names = await led(page, F => [...new Set(F.uncut().map(t => t.name))]);
    await dock(page, '截单');
    await sheet(page, '确认截单');
    const bs = await led(page, F => F.s().pays.filter(b => b.st === 'open').map(b => [b.name, b.nos.length, b.amt, F.cents(F.sum(b.nos, n => F.amt(F.tickets().find(t => t.no === n))))]));
    expect(bs.find(b => b[0] === '林春')[1]).toBe(2);
    for (const b of bs) expect(b[2]).toBe(b[3]);
    expect(names).toContain('吉文');
    expect(bs.map(b => b[0])).not.toContain('吉文');
    await expect(main(page)).toContainText('已拦下');
  });
  for (const v of ['', '0', '-1', '1.234', 'abc']) {
    test(`回单金额「${v}」不能登记`, async ({ page }) => {
      await open(page);
      await dock(page, '截单');
      await sheet(page, '确认截单');
      await pay(page, v);
      await expect(err(page)).toHaveText('还差回单金额');
      await dock(page);
      expect(await led(page, F => F.s().pays.filter(b => b.st !== 'open').length)).toBe(1);
    });
  }
  test('回单不足额显示对不上，更正到足额才算付清；PDF 也能当回单', async ({ page }) => {
    await open(page);
    await dock(page, '截单');
    await sheet(page, '确认截单');
    const amt = await led(page, F => F.s().pays.filter(b => b.st === 'open').at(-1).amt);
    await dock(page, '付给');
    await fill(page, '#f-got', (amt - 1).toFixed(2));
    await page.locator('#f-photo').setInputFiles(h.PDF);
    await expect(main(page).locator('.pdf')).toBeVisible();
    await dock(page, '先登记，待核对');
    await expect(h1(page)).toHaveText('有回单对不上');
    await dock(page, '核对');
    await fill(page, '#f-got', amt.toFixed(2));
    await dock(page, '确认已转账');
    expect(await led(page, F => F.s().pays.filter(b => b.st === 'paid').length)).toBe(2);
  });
  test('导出付款清单：每笔一行，金额两位小数，附言是批次单号', async ({ page }) => {
    await open(page);
    await dock(page, '截单');
    await sheet(page, '确认截单');
    const [file] = await Promise.all([page.waitForEvent('download'), tap(page, '[data-do="export"]')]);
    expect(file.suggestedFilename()).toMatch(/付款清单-一厂-.*\.csv/);
    const text = require('fs').readFileSync(await file.path(), 'utf8'), n = await led(page, F => F.s().pays.filter(b => b.st === 'open').map(b => `"${b.amt.toFixed(2)}","${b.id}"`));
    expect(text.trim().split('\r\n')).toHaveLength(n.length + 1);
    for (const x of n) expect(text).toContain(x);
  });
});

test.describe('发票号', () => {
  test('只有会计能填；付了款的、验收了的才出现；空的存不进去', async ({ page }) => {
    await h.open(page);
    for (const k of ['cash', 'sale']) { await as(page, k); await expect(main(page).locator('[data-f^="pays"],[data-f^="ships"]')).toHaveCount(0); }
    await as(page, 'acct');
    await tap(page, '[data-do="tab:inv"]');
    await expect(h1(page)).toHaveText('2 个发票号待填');
    await tap(page, page.locator('.fill button').first());
    await expect(h1(page)).toHaveText('2 个发票号待填');
    await page.locator('.fill input').first().fill('<b>示例 001');
    await tap(page, page.locator('.fill button').first());
    await expect(main(page)).toContainText('＜b＞示例 001');
    await page.locator('.fill input').first().fill('示例 002');
    await tap(page, page.locator('.fill button').first());
    await expect(h1(page)).toHaveText('发票号都填了');
    await as(page, 'boss');
    await job(page, '需要关注');
    await expect(main(page)).not.toContainText('还没开发票');
  });
});

test.describe('报表', () => {
  test('两个厂的月报、年报：各月加起来等于全年，和上期比、往前翻都有数', async ({ page }) => {
    await h.open(page);
    for (const e of [0, 1]) {
      await as(page, 'boss', e);
      const r = await page.evaluate(() => { const { days, total, first } = self.yard.history, xs = days(), y = self.yard.today().slice(0, 4), m = {}; for (const x of xs) (m[x.d.slice(0, 7)] ??= []).push(x); const f = k => total(xs.filter(x => x.d.startsWith(k))); const Y1 = f(y), ms = Object.keys(m).filter(k => k.startsWith(y)).map(f); return [['jin', 'amt', 'n', 'sold', 'dry'].map(k => [Y1[k], ms.reduce((a, t) => a + t[k], 0)]), Object.keys(m).length, first()]; });
      for (const [a, b] of r[0]) expect(a).toBeCloseTo(b, 4);
      expect(r[1]).toBeGreaterThan(3);
      await job(page, '报表');
      await expect(h1(page)).toHaveText('今天的日报');
      for (const p of ['month', 'year']) {
        await tap(page, `[data-do="period:${p}"]`);
        await expect(page.locator('#post svg.ch')).toHaveCount(2);
        expect(await main(page).innerText()).not.toMatch(/NaN|undefined|Infinity/);
        await tap(page, '[data-do="rgo:-1"]');
        expect(await main(page).innerText()).not.toMatch(/NaN|undefined|Infinity/);
      }
      await tap(page, '[data-do="basis:season"]');
      await expect(h1(page)).toContainText('收购季');
      await tap(page, '#back');
    }
  });
  test('今天的日报和操作连着：过一车、定价，车次和金额就变', async ({ page }) => {
    await h.open(page);
    const t = () => page.evaluate(() => { const { days, total } = self.yard.history, x = days().find(x => x.d === self.yard.today()); const t = total([x]); return [t.n, t.jin]; });
    const [n, jin] = await t();
    await h.weigh(page, { gross: 1700, tare: 1200 });
    const [n2, jin2] = await t();
    expect([n2, Math.round((jin2 - jin) * 10) / 10]).toEqual([n + 1, 1000]);
  });
});
