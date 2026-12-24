// 生产班长和干果仓管：进线、开始生产、出料、签收、装车、司机签字
const h = require('./helpers');
const { test, expect, tap, dock, sheet, job, as, h1, main, led, fill } = h;

const line = (page, k) => page.locator(`#post [data-do="line:${k}"]`);
const feed = async (page, no, k) => { await tap(page, `#post [data-do="pick:${no}"]`); await tap(page, `#sheet [data-do="feed:${no},${k}"]`); };
const balanced = page => led(page, F => { const g = F.green(), d = F.dryDay(); return Math.abs(g.open + g.inn + g.back + g.fix - g.out - g.end) < 0.06 && Math.abs(d.open + d.inn - d.out - F.stock()) < 0.06; });

test.describe('进线和生产', () => {
  test.beforeEach(async ({ page }) => { await h.open(page); });
  test('两个厂都是 8 条线，每条看得到状态、入料、进度和预计出料', async ({ page }) => {
    for (const e of [0, 1]) {
      await as(page, 'kiln', e);
      await expect(page.locator('#post .ln8')).toHaveCount(8);
      await expect(page.locator('#scene .bay')).toHaveCount(8);
    }
    await as(page, 'kiln', 0);
    await expect(line(page, 1)).toContainText('可以出料');
    await expect(line(page, 2)).toContainText('进料中');
    await expect(line(page, 3)).toContainText('空着');
    await expect(line(page, 4)).toContainText('还要');
    await expect(line(page, 4)).toContainText('斤');
  });
  test('过磅签完字，这车马上出现在“等进线”', async ({ page }) => {
    await h.weigh(page);
    await as(page, 'kiln');
    await expect(page.locator('#post [data-do^="pick:"]', { hasText: '符明' })).toHaveCount(1);
  });
  test('一车只进一条线：进了就从等进线里消失，入料和青果账都对得上', async ({ page }) => {
    await as(page, 'kiln');
    const was = await led(page, F => F.green().end);
    await feed(page, '0013126', 2);
    await expect(page.locator('#post [data-do="pick:0013126"]')).toHaveCount(0);
    expect(await led(page, F => [F.lineIn(F.line(2)), F.green().end])).toEqual([await led(page, F => F.sum(F.line(2).src, s => s.jin)), Math.round((was - 290) * 10) / 10]);
    expect(await led(page, F => F.s().lines.filter(l => l.src.some(s => s.no === '0013126')).length)).toBe(1);
    // 同一车再进别的线进不去
    expect(await led(page, F => F.feed('0013126', 3))).toBe(false);
    expect(await balanced(page)).toBe(true);
  });
  test('选错线可以退回重选，别的车不动；开始生产以后不能退', async ({ page }) => {
    await as(page, 'kiln');
    const was = await led(page, F => F.lineIn(F.line(2)));
    await feed(page, '0013126', 2);
    await tap(page, line(page, 2));
    await tap(page, '#sheet [data-do="unfeed:0013126,2"]');
    await expect(page.locator('#post [data-do="pick:0013126"]')).toHaveCount(1);
    expect(await led(page, F => [F.line(2).st, F.lineIn(F.line(2))])).toEqual(['load', was]);
    expect(await balanced(page)).toBe(true);
    await tap(page, line(page, 2));
    await sheet(page, '开始生产');
    await tap(page, line(page, 2));
    await expect(page.locator('#sheet [data-do^="unfeed:"]')).toHaveCount(0);
    expect(await led(page, F => F.unfeed('0013123', 2))).toBe(false);
  });
  test('生产中的线选不了；八条线都在生产时说明没有空线', async ({ page }) => {
    await as(page, 'kiln');
    await tap(page, '#post [data-do="pick:0013126"]');
    await expect(page.locator('#sheet .pick8 button')).toHaveCount(8);
    await expect(page.locator('#sheet .pick8 [disabled]')).toHaveCount(5);
    await page.keyboard.press('Escape');
    expect(await led(page, F => F.feed('0013126', 1))).toBe(false);
    await led(page, F => F.up({ lines: F.s().lines.map(l => ({ ...l, st: 'run', ts: l.ts || Date.now(), src: l.src.length ? l.src : [{ name: '王海', jin: 100 }] })) }));
    await page.evaluate(() => self.yard.ui.refresh());
    await tap(page, '#post [data-do="pick:0013126"]');
    await expect(page.locator('#sheet')).toContainText('没有能进料的线');
  });
  test('几车一起进同一条线，去掉勾的不进', async ({ page }) => {
    await as(page, 'kiln');
    await tap(page, '[data-do="open:many"]');
    await page.locator('[data-many="0013125"]').uncheck();
    await expect(h.sub(page)).toContainText('勾了 2 车');
    await dock(page, '选线');
    await tap(page, '#sheet [data-do="feedMany:3"]');
    expect(await led(page, F => [F.line(3).src.map(s => s.no).sort(), F.waiting().map(t => t.no)])).toEqual([['0013124', '0013126'], ['0013125']]);
    expect(await balanced(page)).toBe(true);
  });
  test('开始生产以后满 3 天半提醒出料', async ({ page }) => {
    await as(page, 'kiln');
    await tap(page, line(page, 2));
    await sheet(page, '开始生产');
    await expect(line(page, 2)).toContainText('还要 3 天');
    expect(await led(page, F => { const l = F.line(2); F.up({ lines: F.s().lines.map(x => x.k === 2 ? { ...x, ts: Date.now() - 84 * 36e5 + 6e4 } : x) }); const a = F.isDue(F.line(2)); F.up({ lines: F.s().lines.map(x => x.k === 2 ? { ...x, ts: Date.now() - 84 * 36e5 } : x) }); return [a, F.isDue(F.line(2))]; })).toEqual([false, true]);
  });
});

test.describe('出料和签收', () => {
  const dry = async (page, k = 1) => { await h.open(page); await as(page, 'kiln'); await page.evaluate(k => self.yard.ACT.dry(k), k); await h.idle(page); };
  for (const w of ['', '0', '-5', 'abc', '5236.4', '9999']) {
    test(`出料重量「${w}」不能送走`, async ({ page }) => {
      await dry(page);
      await fill(page, '#f-w', w);
      await expect(page.locator('#dock .btn')).toHaveClass(/todo/);
      await dock(page);
      expect(await led(page, F => F.line(1).st)).toBe('run');
    });
  }
  // 1 号线入料 5,236.4 斤：15% 是 785.46 斤，40% 是 2,094.56 斤
  for (const [w, odd] of [[785, true], [786, false], [2094, false], [2095, true]]) {
    test(`出干率界线：出料 ${w} 斤${odd ? '要对一遍' : '直接能送'}`, async ({ page }) => {
      await dry(page);
      await fill(page, '#f-w', w);
      await expect(page.locator('#dock .btn')).toHaveText(odd ? '先对一遍' : '送干果仓');
      await expect(page.locator('#yo')).toBeVisible({ visible: odd });
    });
  }
  test('没到 3 天半就出料要对一遍；改了重量、离开再回来都要重新对', async ({ page }) => {
    await dry(page, 4);
    await fill(page, '#f-w', 1000);
    await expect(page.locator('#yh')).toContainText('还没到 3 天半');
    await page.locator('#yo input').check();
    await expect(page.locator('#dock .btn')).toHaveText('送干果仓');
    await fill(page, '#f-w', 1001);
    await expect(page.locator('#dock .btn')).toHaveText('先对一遍');
    await page.locator('#yo input').check();
    await tap(page, '#back');
    await tap(page, line(page, 4));
    await sheet(page, '提前出料');
    await fill(page, '#f-w', 1001);
    await expect(page.locator('#dock .btn')).toHaveText('先对一遍');
  });
  test('整批送干果仓，线空出来；仓管签收了才算库存，入库单带两个人的签名', async ({ page }) => {
    await dry(page);
    const was = (await h.stock(page)).dry;
    await fill(page, '#f-w', '1,180');
    await expect(page.locator('#yr')).toHaveText('22.5%');
    await dock(page, '送干果仓');
    await expect(main(page)).toContainText('还没签');
    expect((await h.stock(page)).dry).toBe(was);
    await dock(page);
    await expect(line(page, 1)).toContainText('空着');
    await as(page, 'wh');
    await job(page, '1号线，1,180 斤');
    await dock(page, '签收入库');
    expect((await h.stock(page)).dry).toBe(was + 1180);
    const v = await led(page, F => self.yard.voucher(F.docs().find(d => d.k === 'rk' && d.o.line === 1)));
    for (const s of ['王大成', '李建国', '待厂长签字', '22.5%']) expect(v).toContain(s);
    expect(await balanced(page)).toBe(true);
    // 点两下只算一次
    expect(await led(page, F => F.receive(F.s().dry[0].id))).toBeFalsy();
  });
});

test.describe('装车出库', () => {
  const at = async (page, o) => { await h.open(page); await as(page, 'wh'); await h.loadUp(page, '湘潭', o); };
  test('先称空车再称重车，等级仓管不能改；库存按实重从最早一批扣，出库单带三个人的签名', async ({ page }) => {
    await at(page);
    await expect(main(page).locator('[data-do^="grade:"], [data-i]')).toHaveCount(0);
    const lots = await led(page, F => F.s().lots.map(l => l.left)), net = await page.locator('#sn b').textContent().then(h.num);
    await h.shipOff(page);
    expect(await main(page).locator('.ws img').count()).toBe(3);
    const [left, picks] = await led(page, F => [F.s().lots.map(l => l.left), F.s().ships[0].picks.map(p => [p.line, p.jin])]);
    expect(picks[0]).toEqual([6, 742]);
    expect(lots.reduce((a, b) => a + b) - left.reduce((a, b) => a + b)).toBeCloseTo(net, 1);
    expect(await balanced(page)).toBe(true);
  });
  test('刚好差 2% 不用写原因；多装、少装超过 2% 都要写，原因印在单据上', async ({ page }) => {
    await at(page);
    for (const f of [8710, 8690]) { await fill(page, '#f-full', f); await expect(page.locator('#wy')).toBeHidden(); await expect(page.locator('#dock .btn')).toHaveText('请司机签字'); }
    for (const f of [8710.5, 8689.5]) { await fill(page, '#f-full', f); await expect(page.locator('#wy')).toBeVisible(); await expect(page.locator('#dock .btn')).toHaveText('还差原因'); }
    await tap(page, '[data-do="why:客户临时减货"]');
    await h.shipOff(page);
    expect(await led(page, F => self.yard.voucher(F.docs().find(d => d.k === 'ck')))).toContain('客户临时减货');
  });
  test('超过库存装不了；也不能占掉别的销售单已经订的货', async ({ page }) => {
    await at(page);
    await fill(page, '#f-full', 9900);
    await expect(page.locator('#sh')).toContainText('库存只有');
    await led(page, F => F.saveOrder({ cust: '另一家', items: [{ g: '优4', jin: 2198, p: 28 }] }));
    await fill(page, '#f-full', 8720);
    await expect(page.locator('#sh')).toContainText('别的销售单已经订了');
    await dock(page);
    expect(await led(page, F => F.s().ships.length)).toBe(2);
  });
  test('2% 以内的多装，也不能占别的销售单订的货；没人订时照常能多装', async ({ page }) => {
    await h.open(page);
    await led(page, F => F.saveOrder({ cust: '另一家', items: [{ g: '优4', jin: 2198, p: 28 }] }));
    await as(page, 'wh');
    await h.loadUp(page, '湘潭', { full: 8708 });
    await expect(page.locator('#sh')).toContainText('别的销售单已经订了');
    await dock(page);
    expect(await led(page, F => F.ship(F.s().orders[0], { net: 1016, empty: 8200, full: 8708 }))).toBeFalsy();
    expect(await led(page, F => F.s().ships.length)).toBe(2);
    await led(page, F => F.dropOrder(F.s().orders.find(o => o.cust === '另一家').id));
    await page.evaluate(() => self.yard.ui.refresh());
    await h.shipOff(page);
    expect(await led(page, F => F.s().ships.length)).toBe(3);
  });
  for (const [k, name, label] of [['driver', '司机', '还差司机'], ['plate', '车牌', '还差车牌'], ['no', '磅单号', '还差磅单号']]) {
    test(`${name}空白不能签字`, async ({ page }) => {
      await at(page, { [k]: '  ' });
      await expect(page.locator('#dock .btn')).toHaveText(label);
      await dock(page);
      await expect(h1(page)).toHaveText('装车过磅');
    });
  }
  test('出库磅单号重复、小数、带字母都拦住；没拍磅单照片也不行', async ({ page }) => {
    await at(page);
    for (const [v, t] of [['5030', '用过了'], ['0005030', '用过了'], ['12.5', '还差'], ['x1', '还差'], ['0', '还差']]) { await fill(page, '#f-no', v); await expect(page.locator('#dock .btn'), v).toContainText(t); }
    await fill(page, '#f-no', '5031');
    await expect(page.locator('#dock .btn')).toHaveText('请司机签字');
    await page.evaluate(() => { self.yard.ui.D().photo = ''; self.yard.ui.refresh(); });
    await expect(page.locator('#dock .btn')).toHaveText('还差磅单照片');
  });
  test('司机空白、点一下都不算签，库存不动', async ({ page }) => {
    await at(page);
    const was = await h.stock(page);
    await dock(page, '请司机签字');
    await expect(main(page)).toContainText('湘潭某食品厂');
    await expect(main(page)).toContainText('湘A·示例66');
    await dock(page);
    await h.dot(page, '#dpad');
    await dock(page);
    await expect(page.locator('#dpad .here')).toContainText('点一下不算');
    expect(await h.stock(page)).toEqual(was);
    // 返回再改，数都还在
    await tap(page, '#back');
    await expect(page.locator('#f-driver')).toHaveValue('张师傅');
    await expect(page.locator('#dock .btn')).toHaveText('请司机签字');
  });
  test('名字里带尖括号也只当文字，不会变成代码', async ({ page }) => {
    await at(page, { driver: '<img src=x onerror=self.bad=1>' });
    await h.shipOff(page);
    expect(await page.evaluate(() => self.bad)).toBeUndefined();
    await expect(main(page)).toContainText('＜img');
  });
  test('两张单都装到一半：先走一车，另一车的磅单号自动往后；销售改过重量，差异原因重新选', async ({ page }) => {
    await h.open(page);
    await led(page, F => { F.saveOrder({ cust: '乙食品厂', items: [{ g: '优4', jin: 500, p: 28 }] }); });
    await as(page, 'wh');
    await h.loadUp(page, '乙食品厂', { full: 8480 });
    await tap(page, '[data-do="why:客户临时加货"]');
    await tap(page, '#back');
    await h.loadUp(page, '湘潭');
    await h.shipOff(page);
    await led(page, F => { const o = F.s().orders.find(o => o.cust === '乙食品厂'); F.saveOrder({ id: o.id, cust: o.cust, items: [{ ...o.items[0], jin: 400 }] }); });
    await tap(page, '#back');
    await job(page, '乙食品厂');
    await expect(page.locator('#f-no')).toHaveValue('5032');
    await expect(page.locator('#dock .btn')).toHaveText('还差原因');
  });
  test('两个厂现有的销售单都能按默认重量装车出库；二厂出库一厂不动', async ({ page }) => {
    await h.open(page);
    const one = await led(page, F => JSON.stringify([F.s().lots, F.s().orders, F.s().lines]));
    await as(page, 'wh', 1);
    await h.loadUp(page, '湖南');
    await h.shipOff(page);
    expect(await balanced(page)).toBe(true);
    await as(page, 'wh', 0);
    expect(await led(page, F => JSON.stringify([F.s().lots, F.s().orders, F.s().lines]))).toBe(one);
    await h.loadUp(page, '湘潭');
    await h.shipOff(page);
  });
  test('刚开的出库单能追到哪条线、哪几车、谁的地块', async ({ page }) => {
    await at(page);
    await h.shipOff(page);
    await tap(page, '#back');
    await job(page, '追溯');
    for (const s of ['湘潭某食品厂', '6号线', '4号线', '王海', '东岭112亩']) await expect(main(page)).toContainText(s);
  });
});
