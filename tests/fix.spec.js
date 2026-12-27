// 2026-12-24 独立测试查出来的问题，每条留一个检查，防止以后又退回去
const { test, expect, open, tap, dock, sheet, job, fill, as, led, h1, sub, main, weigh, arrive, sign, price, draw, idle, beat, order, loadUp, shipOff, saved, ready } = require('./helpers');
const h = require('./helpers');
const no27 = (F, no) => F.s().tickets.find(t => t.no === no);
const flat = async l => (await l.innerText()).replace(/\s+/g, ' ');

test.describe('填错以后能改', () => {
  test('签字前重量录错：改了以后单号不变、留下改前的数和改的人，青果账对得上', async ({ page }) => {
    await open(page);
    await weigh(page, { stop: 'sign' });
    const was = await led(page, no27, '0013127');
    await tap(page, '#sign [data-a="amend"]');
    await fill(page, '#gross', '1640');
    await dock(page, '提交更正');
    const t = await led(page, no27, '0013127');
    expect([t.id, t.gross, t.was.length, t.was[0].jin]).toEqual([was.id, 1640, 1, was.jin]);
    expect(t.jin).toBeCloseTo(was.jin + 20, 1);
    await sign(page);
    expect(await led(page, F => { const g = F.green(); return [F.tickets().filter(t => t.no === '0013127').length, Math.abs(g.end - g.real) < 0.06, F.s().log.some(l => l.k === '过磅更正')]; })).toEqual([1, true, true]);
    expect(await led(page, F => { F.setPrice(self.yard.today(), 18); return self.yard.voucher(F.docs().find(d => d.o.no === '0013127')); })).toMatch(/更正前毛重 [\d,.]+ 公斤，结算重量 [\d,.]+ 斤，.+林小东改/);
  });
  test('没签字的可以作废：要选原因，号不能再用，账也退掉；作废重称的回到等过磅', async ({ page }) => {
    await open(page);
    const g0 = await led(page, F => F.green().end);
    await weigh(page, { stop: 'sign' });
    await tap(page, '#sign [data-a="scrap"]');
    await beat(page);
    await sheet(page, '确认作废');
    expect(await led(page, F => !!F.s().tickets.find(t => t.no === '0013127'))).toBe(true);
    await sheet(page, '重量录错，重新过磅');
    await sheet(page, '确认作废');
    await expect(h1(page)).toHaveText('符明在等过磅');
    expect(await led(page, F => [F.nextNo(), F.green().end, F.unsettled?.length ?? 0])).toEqual([13128, g0, 0]);
    await weigh(page, { no: '13127', stop: 'form' });
    await expect(page.locator('#nh')).toContainText('作废');
  });
  test('签过字的不能再改、不能作废', async ({ page }) => {
    await open(page);
    await weigh(page);
    expect(await led(page, F => [F.scrap('0013127', 'x'), !!F.amend('0013127', { ...F.tickets().find(t => t.no === '0013127'), gross: 9 })])).toEqual([false, false]);
  });
  test('客户验收登记前先核对一遍；填发票号以前可以更正，填了以后不能', async ({ page }) => {
    await open(page);
    await as(page, 'sale');
    await job(page, '湖南某食品厂');
    await tap(page, '#post [data-do="sample"]');
    await dock(page);
    await expect(page.locator('#sheet')).toContainText('扣重 0 斤');
    await sheet(page, '确认登记');
    await job(page, '湖南某食品厂');
    await dock(page, '更正验收').catch(() => {});
    if (await h1(page).innerText() !== '更正验收') await tap(page, page.locator('#dock .btn', { hasText: '更正验收' }));
    await fill(page, '#f-cut', '12');
    await dock(page);
    await sheet(page, '保存更正');
    await expect(main(page)).toContainText('1,191');
    await expect(main(page)).toContainText('更正');
    expect(await led(page, F => { const s = F.s().ships.find(s => s.cust === '湖南某食品厂'); F.invoice('ships', s.id, 'A1'); F.accept(s.id, 0, ''); return F.s().ships.find(x => x.id === s.id).cut; })).toBe(12);
  });
  test('发票号填错能更正，改前的号留着；长号码不会跑出屏幕', async ({ page }) => {
    await open(page);
    await as(page, 'acct');
    await tap(page, '[data-do="tab:inv"]');
    const inp = main(page).locator('.iv input').first();
    await inp.fill('２５３３2000000012345678');
    await tap(page, main(page).locator('.iv .fill button').first());
    await expect(main(page).locator('.ino').first()).toHaveText('25332000000012345678');
    const b = await main(page).locator('.ino').first().boundingBox(), w = page.viewportSize().width;
    expect(b.x + b.width).toBeLessThanOrEqual(w);
    await tap(page, main(page).locator('[data-do^="fixInv:"]').first());
    await main(page).locator('.iv .fill input').first().fill('25332000000012345679');
    await tap(page, main(page).locator('.iv .fill button').first());
    await expect(main(page)).toContainText('25332000000012345679');
    await expect(main(page).locator('.flowlog')).toContainText('25332000000012345678 改为 25332000000012345679');
  });
  test('更正验收以后，返回一层一层退到首页；数没变就不记更正', async ({ page }) => {
    await open(page);
    await as(page, 'sale');
    await led(page, F => F.accept(F.s().ships.find(s => s.cust === '湖南某食品厂').id, 3, 'x'));
    await page.evaluate(() => self.yard.ui.refresh());
    const home = await h1(page).innerText();
    for (const save of [false, true]) {
      await job(page, '湖南某食品厂');
      await tap(page, page.locator('#dock .btn', { hasText: '更正验收' }));
      if (save) { await dock(page); await sheet(page, '保存更正'); } else await tap(page, '#back');
      await expect(h1(page)).toHaveText('湖南某食品厂');
      await tap(page, '#back');
      await expect(h1(page)).toHaveText(home);
    }
    expect(await led(page, F => [F.s().ships.find(s => s.cust === '湖南某食品厂').was, F.s().log.some(l => l.k === '验收更正')])).toEqual([undefined, false]);
  });
  test('昨天过磅的车今天更正，进线以后退回或作废，青果账都对得平', async ({ page }) => {
    await open(page, h.cst(h.TODAY, '23:30'));
    await led(page, F => { for (const no of ['0013127', '0013128']) F.addTicket({ ...F.tickets()[0], no, id: 'QG-' + no, sig: null, line: 0, jx: null, at: Date.now(), jin: 840 }); });
    await page.clock.fastForward('01:00:00');
    const r = await led(page, F => {
      const k = F.s().lines.find(l => l.st !== 'run').k, out = [], ok = () => { const g = F.green(); out.push(Math.abs(g.end - g.real) < 0.06); };
      for (const [no, end] of [['0013127', 'unfeed'], ['0013128', 'scrap']]) {
        const t = F.s().tickets.find(t => t.no === no);
        out.push(t.d < self.yard.today()); ok();
        F.amend(no, { gross: t.gross + 70, tare: t.tare, pct: t.pct, no, jin: 980 }); ok();
        F.feed(no, k); ok();
        end === 'scrap' ? F.scrap(no, 'x') : F.unfeed(no, k); ok();
      }
      return out;
    });
    expect(r).toEqual(Array(10).fill(true));
  });
  test('干果退回以后，收工检查和厂长首页都提醒班长核对；核对没错的不印成更正', async ({ page }) => {
    await open(page);
    const id = await led(page, F => { const x = F.s().dry.find(x => x.st === 'way'); F.reject(x.id, '数量不对'); return x.id; });
    await as(page, 'boss');
    await expect(main(page)).toContainText('1 批等核对重量');
    await as(page, 'scale');
    await tap(page, '#end');
    await expect(page.locator('#day')).toContainText('等班长核对重量');
    expect(await led(page, (F, id) => { const j = F.s().dry.find(x => x.id === id).jin; F.fixOutput(id, j); const x = F.s().dry.find(x => x.id === id); return [x.st, x.was, F.s().log[0].k]; }, id)).toEqual(['way', undefined, '出料核对']);
  });
  test('只改磅单号：流水和单据写的是号，不写重量改成一样的数', async ({ page }) => {
    await open(page);
    await weigh(page, { stop: 'sign' });
    await tap(page, '#sign [data-a="amend"]');
    await fill(page, '#no', '13128');
    await dock(page, '提交更正');
    const x = await led(page, F => F.s().log.find(l => l.k === '过磅更正').x);
    expect(x).toContain('磅单号 0013127改为 0013128');
    expect(x).not.toContain('斤改为');
    expect(await led(page, F => F.wasOf(F.s().tickets.find(t => t.no === '0013128'))[0].txt)).toBe('磅单号 0013127');
  });
  test('作废离场的车，收工以后没有“撤销”；作废也不算磅单缺号', async ({ page }) => {
    await open(page);
    await weigh(page, { stop: 'sign' });
    await tap(page, '#sign [data-a="scrap"]');
    await sheet(page, '卖货人不卖了');
    await sheet(page, '确认作废');
    await h.priceAll(page);
    await tap(page, '#end');
    await dock(page, '收工');
    await tap(page, '#dock .btn');
    await expect(h1(page)).toHaveText('今天收工了');
    await expect(sub(page)).toContainText('磅单已作废');
    await expect(sub(page).locator('button')).toHaveCount(0);
    expect(await led(page, F => self.yard.history.days().at(-1).gap)).toBe(0);
  });
  test('干果数量不对：仓管退回，班长改了再送，签收以后按新数进库存', async ({ page }) => {
    await open(page);
    await as(page, 'wh');
    const { dry } = await h.stock(page);
    await dock(page);
    await dock(page, '数量不对').catch(() => {});
    if (!await page.locator('#sheet.on').count()) await tap(page, '[data-a="@rejAsk"]');
    await sheet(page, '退回班长');
    await expect(main(page)).toContainText('等更正');
    expect((await h.stock(page)).dry).toBe(dry);
    await as(page, 'kiln');
    await expect(main(page)).toContainText('干果仓退回');
    await tap(page, main(page).locator('[data-do^="redry:"]').first());
    await fill(page, '#f-w', '1190');
    await dock(page);
    await as(page, 'wh');
    await dock(page);
    await expect(main(page)).toContainText('原');
    await dock(page, '签收入库');
    expect((await h.stock(page)).dry).toBeCloseTo(dry + 1190, 1);
  });
});

test.describe('改价', () => {
  test('车都定完价，厂长首页还能进改价；要写原因，原价和原因留在单据上', async ({ page }) => {
    await open(page);
    await h.priceAll(page, 18.5);
    await as(page, 'boss');
    await job(page, '改价');
    await tap(page, `[data-do="reprice:${h.TODAY}"]`);
    await page.locator('#rp').fill('20');
    await tap(page, '#sheet .btn.go');
    await expect(page.locator('#rh')).toContainText('还差改价原因');
    await sheet(page, '行情变动');
    await tap(page, '#sheet .btn.go');
    const v = await led(page, F => self.yard.voucher(F.docs().find(d => d.o.no === '0013124')));
    expect(v).toContain('原 18.50，行情变动');
    // 当天的车一起变；定过价的前天不动
    expect(await led(page, (F, a, Y) => [0, 2].map(n => [...new Set(F.tickets(Y.shift(Y.today(), -n)).map(t => t.price))]))).toEqual([[20], [18]]);
    expect(await led(page, F => F.s().log[0].k)).toBe('改价');
  });
  test('截单后发现价错：当天的车都撤出批次，厂长才能改价，再进下一批', async ({ page }) => {
    await open(page);
    await h.priceAll(page);
    await as(page, 'cash');
    await dock(page, '截单');
    await sheet(page, '确认截单');
    const p = await led(page, F => F.s().pays.find(b => b.nos.includes('0013124')));
    await page.evaluate(id => self.yard.post('pay', { id }), p.id);
    await tap(page, main(page).locator('[data-do="pullAsk:0013124"]'));
    await sheet(page, '确认撤出');
    // 只撤一车还不行：同一天别的车已经截了单
    expect(await led(page, (F, d) => [!!F.tickets().find(t => t.no === '0013124').batch, F.pullOut('0013124'), F.setPrice(d, 19, '单价录错')], h.TODAY)).toEqual([false, false, false]);
    expect(await led(page, (F, d) => { for (const t of F.tickets(d)) if (t.batch) F.pullOut(t.no); return [F.locked(d), F.setPrice(d, 19, '单价录错'), F.tickets(d).every(t => t.price === 19)]; }, h.TODAY)).toEqual([{ cut: 0, paid: 0 }, true, true]);
    await page.evaluate(() => self.yard.post('cash'));
    await dock(page, '截单');
    await sheet(page, '确认截单');
    const [id, ids] = await led(page, F => [F.s().pays.find(b => b.nos.includes('0013124')).id, F.s().pays.map(b => b.id)]);
    expect(id).not.toBe(p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  test('抽查点过对得上，又改了价：回到待抽查，再点一次才算完', async ({ page }) => {
    await open(page);
    await as(page, 'boss');
    await job(page, '今日抽查');
    const no = '0013124';
    await h.priceAll(page);
    await page.evaluate(() => self.yard.ui.refresh());
    await page.evaluate(no => self.yard.ACT.mark(`${no},ok`), no);
    await led(page, (F, d) => F.setPrice(d, 21, '行情变动'), h.TODAY);
    expect(await led(page, (F, no) => F.tickets().find(t => t.no === no).again, no)).toBe(true);
    await as(page, 'boss');
    await job(page, '今日抽查');
    await expect(main(page)).toContainText('抽查以后改过价');
    await tap(page, `[data-do="mark:${no},ok"]`);
    expect(await led(page, (F, no) => !!F.tickets().find(t => t.no === no).again, no)).toBe(false);
  });
});

test.describe('重量', () => {
  test('多打一个 0 会再问一次，确认了照样能提交；皮重、毛重各标各的', async ({ page }) => {
    await open(page);
    await weigh(page, { gross: '16300', stop: 'form' });
    await dock(page);
    await expect(page.locator('#sheet')).toContainText('16,300');
    await sheet(page, '没错');
    const t = await led(page, no27, '0013127');
    expect([t.handG, t.handT]).toEqual([true, false]);
    await expect(page.locator('#calc')).toContainText('满车，手工录入');
    await expect(page.locator('#calc')).toContainText('空车，地磅读取');
  });
  test('公斤、扣杂只收一位小数；毛重 0.1 公斤的差不能印成对不上的数；结算 0 斤不能提交', async ({ page }) => {
    await open(page);
    await weigh(page, { gross: '2194.31', stop: 'form' });
    await expect(page.locator('#dock .btn.go')).toHaveClass(/todo/);
    await fill(page, '#gross', '１６３０。５');
    await expect(page.locator('#dock .btn.go')).not.toHaveClass(/todo/);
    await fill(page, '#tare', '1630.5');
    await expect(page.locator('#dock .btn.go')).toHaveClass(/todo/);
    await tap(page, '[data-qc="ded"]');
    await fill(page, '#tare', '1210');
    await fill(page, '#dv', '120');
    await expect(page.locator('#dock')).not.toContainText(/[-−]\d/);
  });
  test('磅单号到 9999999 以后，默认号仍是能用的 7 位号', async ({ page }) => {
    await open(page);
    expect(await led(page, F => { F.addTicket({ ...F.tickets()[0], no: '9999999', id: 'QG-T', at: Date.now(), line: 0 }); return F.nextNo(); })).toBeLessThanOrEqual(9999999);
  });
  test('各等级取整后加起来等于总数', async ({ page }) => {
    await open(page);
    const bad = await led(page, F => { const out = []; for (let i = 1; i < 400; i++) { const xs = [i * 1.37, i * .73, i * 2.11], tot = Math.round((xs[0] + xs[1] + xs[2]) * 10) / 10, p = F.parts(xs, .1, tot); if (Math.abs(p.reduce((a, b) => a + b) - tot) > 1e-6 || p.some((v, k) => Math.abs(v - xs[k]) > .1001)) out.push(i); } return out; });
    expect(bad).toEqual([]);
  });
});

test('昨天收了工，今天截单付款，不再说昨天没收工；提示昨天的附件包要更新', async ({ page }) => {
  await open(page, '2026-12-15T22:30:00+08:00');
  await weigh(page);
  await h.priceAll(page);
  await tap(page, '#end');
  await dock(page, '收工');
  await page.clock.fastForward('11:00:00');
  await led(page, F => F.cutOff());
  await as(page, 'cash');
  await expect(main(page)).not.toContainText('还没收工');
  await tap(page, main(page).locator('.job', { hasText: '收工检查' }).first());
  await expect(page.locator('#day')).toContainText('附件包要更新');
});

test('设备时间往回调了，照常能点；刷新以后换成当天的初始数据', async ({ page }) => {
  await open(page);
  await tap(page, '#me');
  await idle(page);
  await page.evaluate(() => { const N = Date.now; Date.now = () => N() - 6e5; });
  await page.clock.runFor(600);
  await page.locator('#back').click({ timeout: 3000 });
  await idle(page);
  await expect(h1(page)).not.toHaveText('换岗位');
});

test.describe('保存进度', () => {
  test('办完马上刷新，最后一步还在', async ({ page }) => {
    await open(page);
    await led(page, F => F.cutOff());
    await page.evaluate(() => self.yard.save());
    const n = await led(page, F => F.s().pays.length);
    await page.reload();
    await ready(page);
    expect(await led(page, F => F.s().pays.length)).toBe(n);
  });
  test('过了零点、几个小时内回来，没办完的还在', async ({ page }) => {
    await open(page, '2026-12-17T23:40:00+08:00');
    await weigh(page);
    await saved(page);
    await page.clock.setSystemTime(new Date('2026-12-18T00:20:00+08:00'));
    await page.reload();
    await ready(page);
    expect(await led(page, F => !!F.tickets().find(t => t.no === '0013127'))).toBe(true);
  });
  test('浏览器存不下时说清楚', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get: () => undefined }); });
    await open(page);
    await expect(page.locator('#toast')).toContainText('存不下演示进度');
  });
});

test.describe('返回和演示路线', () => {
  test('浏览器后退一次退一层，不离开演示页', async ({ page }) => {
    await open(page);
    await as(page, 'boss');
    await job(page, '报表');
    const t = await h1(page).innerText();
    await page.clock.runFor(1000);
    await page.goBack();
    await expect(h1(page)).not.toHaveText(t);
    await idle(page);
    await tap(page, '#me');
    await page.clock.runFor(1000);
    await page.goBack();
    await expect(page.locator('#sheet')).not.toHaveClass(/on/);
    await expect(h1(page)).toBeVisible();
    expect(page.url()).toContain('index.html');
  });
  test('点一步以后能一直点“下一步”走到底，签字那一步直接打得开', async ({ page }) => {
    test.setTimeout(90000);
    await open(page);
    await led(page, (F, a, Y) => Y.DO.tourNext());
    await idle(page);
    const wide = page.viewportSize().width > 1000, next = page.locator(wide ? '#gnote [data-a="tourNext"]' : '#tour [data-a="tourNext"]');
    const seen = [];
    for (let i = 0; i < 40 && await next.count(); i++) {
      await tap(page, next);
      seen.push(await h1(page).innerText());
      expect(await page.locator('#sheet.on').count(), seen.at(-1)).toBe(0);
    }
    expect(seen.length).toBeGreaterThan(15);
    expect(seen.some(t => /^请.+签字$/.test(t))).toBe(true);
  });
  test('刚换屏就后退，退回首页；刷新以后后退不空按', async ({ page }) => {
    await open(page, undefined, 'no-preference');
    await as(page, 'boss');
    await beat(page);
    await page.locator('#post .job', { hasText: '需要关注' }).first().click();
    await page.waitForFunction(() => !document.querySelector('#back').hidden);
    await page.evaluate(() => history.back());
    await expect.poll(() => led(page, (F, a, Y) => Y.where())).toBe('boss');
    await idle(page);
    await job(page, '报表');
    await expect.poll(() => page.evaluate(() => history.state?.yard || 0)).toBe(1);
    await saved(page);
    await page.reload();
    await ready(page);
    await expect.poll(() => page.evaluate(() => history.state?.yard || 0)).toBe(0);
  });
  test('从“全部岗位”换回地磅员，首页没有失灵的返回键', async ({ page }) => {
    await open(page);
    await as(page, 'all');
    await tap(page, page.getByRole('button', { name: '从地磅开始' }));
    await expect(page.locator('#back')).toBeVisible();
    await tap(page, '#who1');
    await tap(page, '#sheet [data-a="restart"]');
    await tap(page, '#sheet [data-a="restartOk"]');
    expect(await led(page, (F, a, Y) => [Y.me().k, Y.where()])).toEqual(['scale', 'home']);
    await expect(page.locator('#back')).toBeHidden();
  });
  test('更正几天前的出料，那天的报表跟着变', async ({ page }) => {
    await open(page);
    const r = await led(page, (F, a, Y) => {
      Y.setMe('boss', 0);
      // 前天的那张入库单；单号跟着日期走，不能写死
      const id = `S1-RK-${Y.shift(Y.today(), -2).replace(/-/g, '')}-001`;
      F.up({ dry: F.s().dry.map(d => d.id === id ? { ...d, st: 'way', rat: null } : d) });
      const x = F.s().dry.find(d => d.id === id), day = Y.iso(x.at), dry = () => Y.history.days().find(o => o.d === day).dry, was = dry();
      Y.setMe('kiln', 0);
      F.fixOutput(x.id, x.jin - 10);
      Y.setMe('boss', 0);
      return [was, dry()];
    });
    expect(r[0] - r[1]).toBeCloseTo(10, 5);
  });
  test('正常速度点按不会被拦；同一处连点几下，不会带进下一页', async ({ page }) => {
    await open(page, undefined, 'no-preference');
    await beat(page);
    await page.locator('#dock [data-a="new"]').click();
    await idle(page);
    await page.locator('[data-who]').filter({ visible: true }).first().click();
    await expect(h1(page)).toHaveText(/到了$/);
    await tap(page, '#back');
    await as(page, 'wh');
    await dock(page);
    await beat(page);
    const b = await page.locator('#dock .btn').last().boundingBox();
    for (let i = 0; i < 5; i++) { await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); await page.clock.runFor(150); }
    await idle(page);
    await expect(h1(page)).toHaveText('入库了');
  });
  test('走到一半刷新，演示路线接着走；录到一半点签字那步，提示先录完', async ({ page }) => {
    await open(page);
    for (let i = 0; i < 4; i++) { await led(page, (F, a, Y) => { Y.DO.tourNext(); }); await idle(page); }
    await tap(page, '#dock [data-a="weigh"]');
    await tap(page, '#dock [data-a="use"]');
    await tap(page, '#back');
    await saved(page);
    await page.reload();
    await ready(page);
    await expect(page.locator('#tour b')).toHaveText('4/20');
    await led(page, (F, a, Y) => { Y.DO.tourNext(); });
    await expect(page.locator('#toast.on')).toContainText('还没录完');
    await expect(page.locator('#sheet.on')).toHaveCount(0);
  });
  test('车正在上磅时点单据，只提示，不会把岗位锁住', async ({ page }) => {
    await open(page);
    await page.evaluate(() => { document.querySelector('#end').disabled = true; });
    await tap(page, page.locator('.see[data-slip]').first());
    await expect(page.locator('#sheet')).toContainText('车正在上磅');
  });
});

test.describe('版面', () => {
  test('窄屏：签名框一打开就在画面里，不被按钮盖住', async ({ page }) => {
    await open(page);
    await weigh(page, { stop: 'sign', ded: { mode: 'pct', v: '2.5' } });
    for (const [w, hh] of [[320, 568], [360, 640], [375, 667], [360, 780], [390, 763], [390, 844], [667, 375]]) {
      await page.setViewportSize({ width: w, height: hh });
      await page.evaluate(() => scrollTo(0, 0));
      const [n, p, d] = await Promise.all(['#sj', '#pad'].map(s => page.locator(s).boundingBox()).concat(page.locator('#dock .btn').last().boundingBox()));
      expect(p.y, `${w}×${hh} 重量不被盖住`).toBeGreaterThanOrEqual(n.y + n.height - 1);
      expect(p.y + p.height, `${w}×${hh} 签名框露全`).toBeLessThanOrEqual(d.y + 1);
    }
  });
  test('小屏上司机签字：重量和签名框同时看得见', async ({ page }) => {
    await open(page);
    await as(page, 'wh');
    await page.evaluate(() => { const Y = self.yard, o = Y.flow.s().orders[0]; Y.ACT.load(o.id); });
    await idle(page);
    await page.evaluate(() => { const Y = self.yard, d = Y.ui.D(), n = Y.flow.soJin(Y.flow.s().orders[0]) / 2; Object.assign(d, { step: 2, empty: '3000', full: String(3000 + n), driver: '张师傅', plate: '琼A00000', no: '5031', photo: 'x' }); Y.post('osign', d); });
    await idle(page);
    for (const [w, hh] of [[320, 568], [360, 640], [390, 664], [667, 375]]) {
      await page.setViewportSize({ width: w, height: hh });
      await page.evaluate(() => scrollTo(0, 0));
      const [n, p, d] = await Promise.all([page.locator('#post .big b').boundingBox(), page.locator('#dpad').boundingBox(), page.locator('#dock .btn').last().boundingBox()]);
      expect(p.y, `${w}×${hh} 重量不被盖住`).toBeGreaterThanOrEqual(n.y + n.height - 1);
      expect(p.y + p.height, `${w}×${hh} 签名框露全`).toBeLessThanOrEqual(d.y + 1);
    }
  });
  test('回单金额到十万位也看得全', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await open(page);
    await as(page, 'cash');
    await dock(page, '截单');
    await sheet(page, '确认截单');
    await page.evaluate(() => { const Y = self.yard; Y.post('pay', { id: Y.flow.s().pays.find(b => b.st !== 'paid').id }); });
    await idle(page);
    const i = main(page).locator('.num.lng input').first();
    await i.fill('116,765.84');
    expect(await i.evaluate(e => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    expect((await main(page).locator('label', { hasText: '回单金额' }).boundingBox()).width).toBeGreaterThan(80);
  });
});

test('前几天的日报和单据对得上：进、出、存逐日接得上，验收的销售算在当天', async ({ page }) => {
  await open(page);
  for (const e of [0, 1]) {
    const bad = await led(page, (F, e, Y) => { Y.setMe('boss', e); const ds = Y.history.days().slice(-15), out = []; ds.forEach((d, i) => { if (i && d.d < Y.day0() && Math.abs(ds[i - 1].stock + (F.s().dry.filter(o => o.rat && Y.iso(o.rat) === d.d).reduce((a, o) => a + o.jin, 0) || (d.doc ? 0 : d.dry)) - d.out - d.stock) > .11) out.push([d.d, ds[i - 1].stock, d.dry, d.out, d.stock]); }); for (const s of F.s().ships.filter(s => s.st === 'ok')) { const x = ds.find(d => d.d === Y.iso(s.okAt)); if (x && x.sold + .06 < F.netOf(s)) out.push([s.cust, x.sold]); } return out; }, e);
    expect(bad, `厂 ${e}`).toEqual([]);
  }
});
