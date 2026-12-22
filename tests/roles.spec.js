// 各人只看自己的：地磅员不看金额，仓管不看售价，账号只管自己的厂（厂长除外）
const h = require('./helpers');
const { test, expect, act, scr, tab, setVal, route } = h;

const login = async (page, k) => { await page.locator('#who [data-go="login"]').click(); await act(page, 'login', `[data-k="${k}"]`).click(); };
const ent = (page, e) => page.locator(`#ent [data-ent="${e}"]`);
const alert = page => page.locator('#scr [role="alert"]');
const body = async page => (await scr(page).innerText()).replace(/\s+/g, ' ');
// 页面上不能出现钱：¥、"8.60 元/斤"这样的单价、带两位小数的千位数（表头里的"单价（元/斤）"不算）
const noMoney = async (page, where) => expect(await body(page), where).not.toMatch(/¥|\d\s*元\/斤|\d,\d{3}\.\d{2}/);

test.describe('地磅员不看金额', () => {
  test('首页没有金额，状态照常显示；定了价的结算单上单价和金额不显示', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, '符明', { gross: 1710, tare: 1210 });
    await h.price(page, '符明', 8.6);
    await login(page, 'scale');
    await expect(scr(page)).not.toContainText('金额（元）');
    expect(await h.kpi(page, '待老板定价')).toBe(1);
    await expect(page.locator('#scr li', { hasText: '符明' }).first()).toContainText('已定价待付');
    await expect(page.locator('#scr li', { hasText: '林春' })).toContainText('待定价');
    await noMoney(page, '地磅首页');
    for (const t of ['8.60', '8,600', '2,494']) await expect(scr(page)).not.toContainText(t);
    await page.locator('#scr [data-go="close"]').click();
    await noMoney(page, '收工检查');
    await route(page, 'doc');
    await expect(page.locator('#v')).toContainText('青果收购结算单');
    await expect(page.locator('#v')).toContainText('本账号不显示');
    await expect(scr(page)).toContainText('单价和金额不显示');
    for (const t of ['8.60', '8,600']) await expect(scr(page)).not.toContainText(t);
    await noMoney(page, '结算单');
  });
  test('不登录（全部岗位）照常看得到收购和销售的金额', async ({ page }) => {
    await h.open(page);
    await expect(scr(page)).toContainText('金额（元）');
    await route(page, 'odoc');
    await expect(page.locator('#v')).toContainText(/\d,\d{3}\.\d{2}/);
    await expect(page.locator('#v')).not.toContainText('不显示');
  });
  test('刚签完的过磅确认单照常显示"待定价"；老板、出纳、会计照常看得到金额', async ({ page }) => {
    await h.open(page);
    await login(page, 'scale');
    await h.weigh(page, '符明', { gross: 1710, tare: 1210 });
    await expect(page.locator('#v')).toContainText('待定价');
    await expect(page.locator('#v')).not.toContainText('本账号不显示');
    await login(page, 'boss');
    await h.price(page, '符明', 8.6);
    await tab(page, 'buy');
    await expect(scr(page)).toContainText('金额（元）');
    await expect(page.locator('#scr li', { hasText: '符明' }).first()).toContainText('8,600.00');
    await login(page, 'cash');
    await expect(scr(page)).toContainText('16,430.20'); // 符明两车合并付款
    await login(page, 'acct');
    await tab(page, 'print');
    await page.locator('#scr li', { hasText: '符明' }).first().locator('[data-act="see"]').click();
    await expect(page.locator('#scr .v')).toContainText('8.60 元/斤');
    await expect(page.locator('#scr .v')).toContainText('¥ 8,600.00');
  });
  for (const k of ['kiln', 'wh', 'sale']) {
    test(`${k} 账号打开收购结算单，单价和金额也不显示`, async ({ page }) => {
      await h.open(page);
      await login(page, k);
      await route(page, 'doc');
      await expect(page.locator('#v')).toContainText('本账号不显示');
      await noMoney(page, '结算单');
    });
  }
});

test.describe('干果仓管不看售价', () => {
  test('装车、司机签字、出库单、库存、追溯，哪一页都没有单价和金额', async ({ page }) => {
    await h.open(page);
    await login(page, 'wh');
    for (const v of ['wh', 'out', 'wst']) { await tab(page, v); await noMoney(page, v); }
    await tab(page, 'out');
    await act(page, 'see').first().click();
    await expect(page.locator('#scr .v')).toContainText('干果销售出库单');
    await expect(page.locator('#scr .v')).toContainText('不显示');
    await expect(scr(page)).toContainText('单价和金额不显示');
    await noMoney(page, '已有的出库单');
    await h.shipForm(page);
    await noMoney(page, '装车过磅');
    for (const t of ['46.00', '55,200', '63,700']) await expect(scr(page)).not.toContainText(t);
    await setVal(page, '#emp', 8200);
    await setVal(page, '#ful', 8925);
    await page.locator('#scr [data-go="osign"]').click();
    await noMoney(page, '司机签字');
    await h.draw(page);
    await act(page, 'osign').click();
    for (const t of ['白上', '优3', '泡果', '1,450', '李建国']) await expect(page.locator('#v')).toContainText(t);
    await expect(page.locator('#v')).not.toContainText('46.00');
    for (const t of ['55,200', '63,700']) await expect(scr(page)).not.toContainText(t);
    await noMoney(page, '新出库单');
    await page.locator('#scr [data-go="trace"]').click();
    await noMoney(page, '追溯');
  });
  test('销售、会计、厂长照常看得到售价；会计打印出来的出库单有单价和金额', async ({ page }) => {
    await h.open(page);
    await login(page, 'sale');
    await expect(scr(page)).toContainText('63,700.00');
    for (const k of ['acct', 'boss']) {
      await login(page, k);
      await tab(page, 'print');
      await act(page, 'prKind', '[data-k="ck"]').click();
      await act(page, 'see').first().click();
      await expect(page.locator('#scr .v')).toContainText('单价（元/斤）');
      await expect(page.locator('#scr .v')).not.toContainText('不显示');
      await expect(page.locator('#scr .v')).toContainText(/\d,\d{3}\.\d{2}/);
    }
  });
  for (const k of ['scale', 'kiln', 'cash']) {
    test(`${k} 账号打开销售出库单，单价和金额也不显示`, async ({ page }) => {
      await h.open(page);
      await login(page, k);
      await route(page, 'odoc');
      await expect(page.locator('#v')).toContainText('干果销售出库单');
      await expect(page.locator('#v')).toContainText('不显示');
      await expect(page.locator('#v')).not.toContainText(/\d,\d{3}\.\d{2}/);
    });
  }
});

test.describe('账号只管自己的厂', () => {
  test('地磅员切不到另一个厂；重新登录才能换厂', async ({ page }) => {
    await h.open(page);
    await login(page, 'scale');
    expect(await h.kpi(page, '今日车次')).toBe(6);
    await ent(page, 'S2').click();
    await expect(alert(page)).toContainText('只管');
    await expect(ent(page, 'S1')).toHaveAttribute('aria-pressed', 'true');
    await expect(ent(page, 'S2')).toHaveClass('off');
    await expect(ent(page, 'S2')).toHaveAttribute('aria-label', /不能切换/);
    expect(await h.kpi(page, '今日车次')).toBe(6);
    await page.locator('#who [data-go="login"]').click();
    await expect(scr(page)).toContainText('每个账号只管一个厂');
    await ent(page, 'S2').click();
    await expect(ent(page, 'S2')).toHaveAttribute('aria-pressed', 'true');
    await act(page, 'login', '[data-k="kiln"]').click();
    expect(await h.kpi(page, '虚拟青果仓（斤）')).toBe(1009.8);
    await ent(page, 'S1').click();
    await expect(alert(page)).toContainText('只管');
    expect(await h.kpi(page, '虚拟青果仓（斤）')).toBe(1009.8);
  });
  test('在登录页切了厂、不选账号就想走：哪一页都进不去，切回原来的厂才行', async ({ page }) => {
    await h.open(page);
    await login(page, 'scale');
    await page.locator('#who [data-go="login"]').click();
    await ent(page, 'S2').click();
    await expect(alert(page)).toContainText('进不了二厂');
    await page.locator('#tabs button[data-tab="buy"]').click();
    await expect(scr(page).locator('h2')).toHaveText('选一个账号登录');
    await page.locator('#who [data-go="mysign"]').click();
    await expect(scr(page).locator('h2')).toHaveText('选一个账号登录');
    for (const v of ['close', 'pick', 'doc']) {
      await route(page, v);
      await expect(scr(page).locator('h2')).toHaveText('选一个账号登录');
      await expect(page.locator('#pvbar')).toBeHidden();
    }
    await expect(scr(page)).not.toContainText('今日车次');
    await ent(page, 'S1').click();
    await expect(alert(page)).toHaveCount(0);
    await page.locator('#tabs button[data-tab="buy"]').click();
    expect(await h.kpi(page, '今日车次')).toBe(6);
  });
  for (const k of ['kiln', 'wh', 'sale', 'cash', 'acct']) {
    test(`${k} 账号也切不到另一个厂`, async ({ page }) => {
      await h.open(page);
      await login(page, k);
      await page.locator('#scr .msg').click(); // 收起"已登录"的提示，再比前后
      const before = await body(page);
      await ent(page, 'S2').click();
      await expect(alert(page)).toContainText('只管');
      await alert(page).click();
      expect(await body(page)).toBe(before);
    });
  }
  test('厂长两个厂都能看；不登录（全部岗位）也能切', async ({ page }) => {
    await h.open(page);
    await ent(page, 'S2').click();
    await expect(ent(page, 'S2')).toHaveAttribute('aria-pressed', 'true');
    await ent(page, 'S1').click();
    await login(page, 'boss');
    await ent(page, 'S2').click();
    await expect(ent(page, 'S2')).toHaveAttribute('aria-pressed', 'true');
    await expect(alert(page)).toHaveCount(0);
    await tab(page, 'prod');
    expect(await h.kpi(page, '虚拟青果仓（斤）')).toBe(1009.8);
  });
});
