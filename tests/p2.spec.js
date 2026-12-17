const { test } = require('@playwright/test');
const h = require('./helpers');
const { expect, act, scr, tab, setVal } = h;

test.describe('D04 青果过磅出库', () => {
  const req = async (page, jin, k) => {
    await tab(page, 'gout');
    await setVal(page, '#reqJin', jin);
    if (k) await page.locator('#reqK').selectOption(k);
    await act(page, 'req').click();
  };
  test('正常出库直接发出', async ({ page }) => {
    await h.open(page);
    await req(page, 1500);
    expect((await h.stock(page)).green).toBe(1196.6);
  });
  for (const v of ['-5', 'abc', '0', '', '1e3']) {
    test(`出库重量「${v}」不能发出`, async ({ page }) => {
      await h.open(page);
      await req(page, v);
      await expect(page.locator('#scr [role="alert"]')).toBeVisible();
      expect((await h.stock(page)).green).toBe(2696.6);
    });
  }
  test('容限边界：多 300 斤照常发出并记溢余，多 300.1 斤要核准', async ({ page }) => {
    await h.open(page);
    await req(page, '2996.7');
    expect((await h.stock(page)).green).toBe(2696.6);
    await req(page, '2996.6');
    const s = await h.stock(page);
    expect(s.green).toBe(0);
    await tab(page, 'gst');
    await expect(scr(page)).toContainText('青果仓储溢余');
  });
  test('大额超领不静默入账：填原因、厂长核准后才发出，记下账面数和差额', async ({ page }) => {
    await h.open(page);
    await req(page, 10000, '5号');
    await expect(page.locator('#reqWhy')).toBeVisible();
    await expect(scr(page)).toContainText('7,303.4');
    expect((await h.stock(page)).green).toBe(2696.6);
    await req(page, 10000, '5号');
    await page.locator('#reqWhy').selectOption({ index: 1 });
    await act(page, 'reqAsk').click();
    expect((await h.stock(page)).green).toBe(2696.6);
    await tab(page, 'gout');
    await expect(scr(page)).toContainText('待厂长核准');
    await act(page, 'reqNo').click();
    await expect(scr(page)).not.toContainText('待厂长核准');
    await req(page, 10000, '5号');
    await page.locator('#reqWhy').selectOption({ index: 1 });
    await act(page, 'reqAsk').click();
    await act(page, 'reqOk').click();
    const s = await h.stock(page);
    expect(s.green).toBe(0);
    await tab(page, 'gst');
    await expect(scr(page)).toContainText('账面 2,696.6 斤');
    await expect(scr(page)).toContainText('核准');
  });
});

test.describe('D10 批量定价', () => {
  for (const order of [['符明', '陈建'], ['陈建', '符明']]) {
    test(`混合批次逐类比较（${order.join('、')}）`, async ({ page }) => {
      await h.open(page);
      await h.arrive(page, '陈建');
      for (const n of order) await h.weigh(page, n);
      await tab(page, 'price');
      for (const c of await page.locator('input[id^="pk-t-"]').all()) await c.check();
      await page.locator('#bulkPrice').fill('11');
      await act(page, 'priceBulk').click();
      const al = page.locator('#scr [role="alert"]');
      await expect(al).toContainText('陈建');
      await expect(al).not.toContainText('符明');
      await expect(act(page, 'priceBulk')).toBeVisible();
      // 换了勾选范围，要重新确认
      await page.locator('#scr .card.hot', { hasText: '符明' }).locator('input[type="checkbox"]').uncheck();
      await act(page, 'priceBulk').click();
      await expect(al).toContainText('陈建');
      await expect(page.locator('input[id^="pk-t-"]')).toHaveCount(2);
      await act(page, 'priceBulk').click();
      await expect(page.locator('input[id^="pk-t-"]')).toHaveCount(1);
    });
  }
  for (const v of ['0', '-8', 'abc', '100', '8.605']) {
    test(`单价「${v}」不能录`, async ({ page }) => {
      await h.open(page);
      await h.weigh(page, '符明');
      await h.price(page, '符明', v);
      await expect(page.locator('#scr [role="alert"]')).toContainText('单价');
      await expect(act(page, 'price')).toHaveCount(1);
    });
  }
});

test.describe('D06 出库单必填项', () => {
  for (const [sel, name] of [['#cust', '客户'], ['#drv', '司机'], ['#plt', '车牌'], ['#sno', '磅单号']]) {
    test(`${name}空白不能签字`, async ({ page }) => {
      await h.open(page);
      await h.shipForm(page);
      await setVal(page, sel, '   ');
      await expect(page.locator('#scr [data-go="osign"]')).toBeDisabled();
      await expect(page.locator('#shipErr')).toContainText(name);
      expect((await h.stock(page)).bags).toBe(106);
    });
  }
  test('磅单号重复、小数、超长都拦截；签字页复核客户、车牌、磅单号', async ({ page }) => {
    await h.open(page);
    await h.shipForm(page);
    for (const v of ['5030', '5031.5', '12345678', '1e3']) {
      await setVal(page, '#sno', v);
      await expect(page.locator('#shipErr')).toContainText('磅单号');
    }
    await setVal(page, '#sno', '5031');
    await page.locator('#scr [data-go="osign"]').click();
    await expect(scr(page)).toContainText('湖南某食品厂');
    await expect(scr(page)).toContainText('湘A·示例66');
    await expect(scr(page)).toContainText('0005031');
  });
  test('逐字输入客户名不丢焦点', async ({ page }) => {
    await h.open(page);
    await h.shipForm(page);
    await page.locator('#cust').fill('');
    await page.locator('#cust').pressSequentially('示例客户A');
    await expect(page.locator('#cust')).toHaveValue('示例客户A');
    await expect(page.locator('#scr [data-go="osign"]')).toBeEnabled();
  });
});

test.describe('D11 分批出库', () => {
  test('发 1 袋后指令显示余数，可以接着发完', async ({ page }) => {
    await h.open(page);
    await h.shipForm(page);
    await setVal(page, '#need-一级', 1);
    await setVal(page, '#need-统果', 0);
    await h.signShip(page);
    await tab(page, 'out');
    const card = page.locator('#scr .card', { hasText: '湖南某食品厂' }).first();
    await expect(card).toContainText('部分出库');
    await expect(card).toContainText('一级 39 袋、统果 10 袋');
    await card.locator('[data-act="ship"]').click();
    await expect(page.locator('#need-一级')).toHaveValue('39');
    await expect(page.locator('#need-统果')).toHaveValue('10');
    await act(page, 'shipSample').click();
    await h.signShip(page);
    await tab(page, 'out');
    await expect(card).toContainText('已出库');
    expect((await h.stock(page)).bags).toBe(56);
  });
});

test.describe('D12 磅单流水号', () => {
  for (const v of ['13127.5', '1e5', '123456789', '-3', '0', 'abc', '']) {
    test(`「${v}」拦截，下一张仍是 13127`, async ({ page }) => {
      await h.open(page);
      await h.weigh(page, '符明', { no: v, stop: 'settle' });
      await expect(act(page, 'submit')).toBeDisabled();
      await h.arrive(page, '王海');
      await h.openWeigh(page, '王海');
      await expect(page.locator('#no')).toHaveValue('13127');
    });
  }
  test('前导零等同，合法号连续递增', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, '符明', { no: '0013127' });
    await expect(page.locator('#v')).toContainText('磅单号 0013127');
    await h.arrive(page, '王海');
    await h.openWeigh(page, '王海');
    await expect(page.locator('#no')).toHaveValue('13128');
  });
  for (const [g, t] of [['1e4', '1210'], ['1630', '-5'], ['1630', 'abc']]) {
    test(`毛重 ${g}、皮重 ${t} 不能提交`, async ({ page }) => {
      await h.open(page);
      await h.weigh(page, '符明', { gross: g, stop: 'settle' });
      await setVal(page, '#tare', t);
      await expect(act(page, 'submit')).toBeDisabled();
    });
  }
});

test.describe('D13 收工后又有新业务', () => {
  test('旧附件包标为过期，处理完重新生成第 2 版', async ({ page }) => {
    await h.open(page);
    const close = async () => { await tab(page, 'buy'); await page.locator('#scr [data-go="close"]').click(); };
    await h.weigh(page, '符明');
    await h.price(page, '符明', 8.6);
    await close();
    await act(page, 'closeDay').click();
    await expect(scr(page)).toContainText('第 1 版');
    await h.arrive(page, '王海');
    await close();
    await expect(scr(page)).toContainText('已过期');
    await expect(act(page, 'closeDay')).toBeDisabled();
    await h.weigh(page, '王海');
    await h.price(page, '王海', 8.6);
    await close();
    await expect(scr(page)).toContainText('已过期');
    await act(page, 'closeDay').click();
    await expect(scr(page)).toContainText('第 2 版');
    await expect(scr(page)).toContainText('8 张结算单');
    await expect(scr(page)).not.toContainText('需重新收工');
  });
});

test.describe('D18 零点切日', () => {
  const run = async (page, from, d0, d1) => {
    const errs = await h.open(page, from);
    await h.weigh(page, '符明');
    await expect(page.locator('#v')).toContainText(`S1-QG-${d0.replace(/-/g, '')}-007`);
    await h.arrive(page, '王海');
    await page.clock.runFor('03:00');
    await expect(page.locator('#daybar')).toContainText('已过零点');
    await expect(page.locator('#daybar')).toContainText(d0);
    await h.weigh(page, '王海');
    await expect(page.locator('#v')).toContainText(`S1-QG-${d1.replace(/-/g, '')}-001`);
    await expect(page.locator('#v')).toContainText(`${d1} 00:0`);
    await tab(page, 'boss');
    expect(await h.kpi(page, '收购车次')).toBe(1);
    await act(page, 'repGo', '[data-n="-1"]').click();
    await expect(scr(page).locator('h2')).toContainText(d0);
    expect(await h.kpi(page, '收购车次')).toBe(7);
    // 昨天没定价的车还在待定价里；昨天还能收工
    await h.price(page, '符明', 8.6);
    await page.locator('#daybar button').click();
    await expect(scr(page).locator('h2')).toContainText(d0);
    await act(page, 'closeDay').click();
    await expect(scr(page)).toContainText('第 1 版');
    await h.stock(page);
    await expect(scr(page)).toContainText('✓ 与库存明细合计一致');
    await tab(page, 'gst');
    await expect(scr(page)).toContainText('✓ 与逐车结存合计一致');
    expect(errs).toEqual([]);
  };
  test('普通日', async ({ page }) => run(page, '2026-12-15T23:59:00+08:00', '2026-12-15', '2026-12-16'));
  test('跨月', async ({ page }) => run(page, '2026-11-30T23:59:00+08:00', '2026-11-30', '2026-12-01'));
  test('跨年', async ({ page }) => run(page, '2026-12-31T23:59:00+08:00', '2026-12-31', '2027-01-01'));
  test('零点前称重、零点后签字：单号归前一天，签字时间照实写', async ({ page }) => {
    await h.open(page, '2026-12-15T23:59:00+08:00');
    await h.weigh(page, '符明', { stop: 'sign' });
    await page.clock.runFor('02:00');
    await expect(page.locator('#sig')).toBeVisible();
    await h.draw(page);
    await act(page, 'sign').click();
    await expect(page.locator('#v')).toContainText('S1-QG-20261215-007');
    await expect(page.locator('#v')).toContainText('2026-12-15 23:59');
    await expect(page.locator('#v')).toContainText('2026-12-16 00:01');
  });
  test('跨天的同一卖货人分成两个付款批次', async ({ page }) => {
    await h.open(page, '2026-12-15T23:59:00+08:00');
    await h.weigh(page, '符明');
    await h.price(page, '符明', 8.6);
    await h.arrive(page, '符明');
    await page.clock.runFor('03:00');
    await h.weigh(page, '符明');
    await h.price(page, '符明', 8.6);
    await tab(page, 'pay');
    await act(page, 'cut').click();
    await expect(page.locator('#scr .card.hot', { hasText: '2 车' })).toHaveCount(1);
    const card = page.locator('#scr .card', { hasText: '户名 符明' }).first();
    await expect(card.locator('.card.hot')).toHaveCount(2);
  });
});
