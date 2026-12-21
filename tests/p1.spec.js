const { test } = require('./helpers');
const h = require('./helpers');
const { expect, act, scr, tab, setVal } = h;

test.describe('D01 到货验收', () => {
  for (const v of ['2000', '-1', 'abc', '', '1e2', 'Infinity']) {
    test(`扣重「${v}」不能验收，保持在途`, async ({ page }) => {
      await h.open(page);
      await tab(page, 'acc');
      await page.locator('input[id^="ded-"]').fill(v);
      await act(page, 'accept').click();
      await expect(scr(page)).toContainText('在途 · 待验收');
      await expect(page.locator('#scr [role="alert"]')).toContainText('扣重');
      await tab(page, 'boss');
      expect(await h.kpi(page, '销售数量')).toBe(0);
    });
  }
  test('扣 12 斤计 1,600 斤，缺签收单有标记并可补传', async ({ page }) => {
    await h.open(page);
    await tab(page, 'acc');
    await page.locator('input[id^="ded-"]').fill('12');
    await act(page, 'accept').click();
    await expect(scr(page)).toContainText('缺客户签收单');
    await page.locator('input[data-accept]').setInputFiles(h.PNG);
    await expect(scr(page)).toContainText('客户签收单已上传');
    await tab(page, 'boss');
    expect(await h.kpi(page, '销售数量')).toBe(1600);
  });
  test('全扣不自动结算，标为拒收待处理且可撤销', async ({ page }) => {
    await h.open(page);
    await tab(page, 'acc');
    await page.locator('input[id^="ded-"]').fill('1612');
    await act(page, 'accept').click();
    await expect(scr(page)).toContainText('全扣');
    await expect(scr(page)).toContainText('拒收待处理');
    await act(page, 'unhold').click();
    await expect(scr(page)).toContainText('在途 · 待验收');
    await tab(page, 'boss');
    expect(await h.kpi(page, '销售数量')).toBe(0);
  });
});

test.describe('D07 演示路线跳页', () => {
  test('无效称重草稿跳到定价，不生成车次，真实数据不变', async ({ page }) => {
    await h.open(page);
    await h.openWeigh(page, '符明');
    await setVal(page, '#gross', 100);
    await setVal(page, '#tare', 1210);
    await act(page, 'demoSettle').click();
    await expect(act(page, 'submit')).toBeDisabled();
    await h.route(page, 'price');
    await expect(page.locator('#pvbar')).toContainText('预览');
    await expect(scr(page)).not.toContainText('-2,220');
    await tab(page, 'prod');
    await expect(page.locator('#pvbar')).toBeHidden();
    await expect(scr(page)).not.toContainText('2,220');
    await expect(page.locator('#scr .card.hot')).toHaveCount(3);
    await tab(page, 'buy');
    await expect(scr(page)).toContainText('在场车辆（1）');
    await expect(page.locator('#scr .list.card li')).toHaveCount(6);
  });
  test('跳到出库单只是预览，标明模拟签字，不扣当前库存', async ({ page }) => {
    await h.open(page);
    await h.route(page, 'odoc');
    await expect(page.locator('#pvbar')).toContainText('预览');
    await expect(page.locator('#v')).toContainText('模拟签字');
    expect((await h.stock(page)).dry).toBe(5055);
    await h.route(page, 'trace');
    await expect(page.locator('#tq option')).toHaveCount(1);
  });
  for (const v of ['pick', 'settle', 'sign', 'price', 'doc', 'pay', 'close', 'prod', 'lines', 'gst', 'wh', 'wst', 'trace', 'sopen', 'sale', 'out', 'oopen', 'osign', 'odoc', 'acc', 'fsign', 'boss']) {
    test(`直接跳到 ${v} 有内容、不改真实数据`, async ({ page }) => {
      const errs = await h.open(page);
      await h.route(page, v);
      await expect(scr(page).locator('h2, h3').first()).toBeVisible();
      const s = await h.stock(page);
      expect(s).toEqual({ dry: 5055, green: 2986.6 });
      await tab(page, 'buy');
      await expect(page.locator('#scr .list.card li')).toHaveCount(6);
      expect(errs).toEqual([]);
    });
  }
  test('预览里返回，回到自己刚才的页面和草稿', async ({ page }) => {
    await h.open(page);
    await h.openWeigh(page, '符明');
    await setVal(page, '#gross', 1500);
    await h.route(page, 'doc');
    await expect(page.locator('#v')).toContainText('模拟签字');
    await page.locator('#pvbar button').click();
    await expect(page.locator('#gross')).toHaveValue('1500');
  });
});

test.describe('D05 签字', () => {
  const bad = { 空白: async () => {}, 轻点: h.tapSig, 清除后: async page => { await h.draw(page); await act(page, 'clear').click(); } };
  for (const [name, fn] of Object.entries(bad)) {
    test(`卖货人${name}不能提交`, async ({ page }) => {
      await h.open(page);
      await h.weigh(page, '符明', { stop: 'sign' });
      await fn(page);
      await act(page, 'sign').click();
      await expect(page.locator('#sig')).toBeVisible();
      await expect(page.locator('#sigErr')).toContainText('签');
      await tab(page, 'buy');
      await expect(act(page, 'resume')).toHaveCount(1);
    });
    test(`司机${name}不能提交，不扣库存`, async ({ page }) => {
      await h.open(page);
      await h.shipForm(page);
      await page.locator('#scr [data-go="osign"]').click();
      await fn(page);
      await act(page, 'osign').click();
      await expect(page.locator('#sig')).toBeVisible();
      await expect(page.locator('#sigErr')).toContainText('签');
      expect((await h.stock(page)).dry).toBe(5055);
    });
  }
  test('连续笔迹可以提交，凭证上看得到签名', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, '符明');
    await expect(page.locator('#v img[alt="卖货人签名"]')).toBeVisible();
    await h.shipForm(page);
    await h.signShip(page);
    await expect(page.locator('#v img[alt="司机签名"]')).toBeVisible();
  });
});

test.describe('D15 回单金额', () => {
  const prep = async page => {
    await h.open(page);
    await tab(page, 'pay');
    await act(page, 'cut').click();
    const card = page.locator('#scr .card.hot', { hasText: '7,830.20' });
    await card.locator('input[type="file"]').setInputFiles(h.PNG);
    await expect(card).toContainText('回单已拍');
    return card;
  };
  for (const v of ['0', '0.001', '-5', 'abc', '7830.201', '1e4', '']) {
    test(`回单金额「${v}」不能登记`, async ({ page }) => {
      const card = await prep(page);
      await card.locator('input[id^="ramt-"]').fill(v);
      await card.locator('[data-act="paid"]').click();
      await expect(page.locator('#scr [role="alert"]')).toContainText('回单金额');
      await tab(page, 'buy');
      await expect(page.locator('#scr li', { hasText: '0013122' })).toContainText('已截单待付');
    });
  }
  test('金额不足显示待核对，更正到足额才算已付款', async ({ page }) => {
    const card = await prep(page);
    await card.locator('input[id^="ramt-"]').fill('7830.19');
    await card.locator('[data-act="paid"]').click();
    await expect(scr(page)).toContainText('金额待核对');
    await tab(page, 'buy');
    const li = page.locator('#scr li', { hasText: '0013122' });
    await expect(li).not.toContainText('已付款');
    await expect(li).toContainText('待核对');
    await tab(page, 'pay');
    await page.locator('input[id^="fix-"]').fill('0.001');
    await act(page, 'fixAmt').click();
    await expect(page.locator('#scr [role="alert"]')).toBeVisible();
    await page.locator('input[id^="fix-"]').fill('7830.20');
    await act(page, 'fixAmt').click();
    await tab(page, 'buy');
    await expect(li).toContainText('已付款');
  });
});

test.describe('D08 磅单缺号', () => {
  test('先 13128 后补 13127，缺号消失', async ({ page }) => {
    await h.open(page);
    await h.priceSeed(page);
    await h.weigh(page, '符明', { no: 13128 });
    await h.price(page, '符明', 8.6);
    await tab(page, 'buy');
    await page.locator('#scr [data-go="close"]').click();
    await expect(scr(page)).toContainText('0013127');
    await h.arrive(page, '王海');
    await h.weigh(page, '王海', { no: 13127 });
    await h.price(page, '王海', 8.6);
    await tab(page, 'buy');
    await page.locator('#scr [data-go="close"]').click();
    await expect(page.locator('select[id^="why-"]')).toHaveCount(0);
    await expect(act(page, 'closeDay')).toBeEnabled();
  });
  test('跨多个号，补中间一张后拆成两段；登记作废的号不能再用，撤销后可以', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, '符明', { no: 13130 });
    await h.arrive(page, '王海');
    await h.weigh(page, '王海', { no: 13128 });
    await tab(page, 'buy');
    await page.locator('#scr [data-go="close"]').click();
    const gap = page.locator('#scr .card', { hasText: '逐个说明原因' });
    await expect(gap).toContainText('0013127');
    await expect(gap).toContainText('0013129');
    await expect(gap).not.toContainText('0013128');
    await page.locator('select[id^="why-"]').first().selectOption({ index: 1 });
    await act(page, 'why').first().click();
    await h.arrive(page, '林春');
    await h.openWeigh(page, '林春');
    await setVal(page, '#no', 13127);
    await act(page, 'demoSettle').click();
    await expect(act(page, 'submit')).toBeDisabled();
    await expect(scr(page)).toContainText('已登记');
    await tab(page, 'buy');
    await page.locator('#scr [data-go="close"]').click();
    await act(page, 'unwhy').click();
    await h.openWeigh(page, '林春');
    await expect(act(page, 'submit')).toBeEnabled();
  });
});

test.describe('D09 每日抽查', () => {
  const month = async page => {
    await act(page, 'repM', '[data-k="month"]').click();
    const t = await page.locator('#scr li', { hasText: '抽查张数 / 有疑问' }).locator('b').innerText();
    await act(page, 'repM', '[data-k="day"]').click();
    return t.split('/').map(Number);
  };
  test('换一批不丢抽查结果，不重复累计，疑问要明确解决', async ({ page }) => {
    await h.open(page);
    await tab(page, 'boss');
    const base = await month(page);
    await act(page, 'audit', '[data-r="bad"]').first().click();
    const one = await month(page);
    expect(one).toEqual([base[0] + 1, base[1] + 1]);
    for (let i = 0; i < 4; i++) await act(page, 'auditNew').click();
    expect(await month(page)).toEqual(one);
    for (let i = 0; i < 20 && await act(page, 'audit', '[data-r="ok"]').count(); i++) {
      await act(page, 'audit', '[data-r="ok"]').first().click();
      await act(page, 'auditNew').click();
    }
    const all = await month(page);
    expect(all[0]).toBe(base[0] + 5); // 初始数据里定了价的有 5 车
    expect(all[1]).toBe(one[1]);
    await act(page, 'auditFix').click();
    await expect(scr(page)).toContainText('疑问已解决');
    expect(await month(page)).toEqual(all);
  });
});
