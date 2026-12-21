// 账号登录、电子签名、厂长签字、财务打印
const { test } = require('./helpers');
const h = require('./helpers');
const { expect, act, scr, tab, route } = h;

const who = page => page.locator('#who');
const login = async (page, k) => {
  await who(page).locator('[data-go="login"]').click();
  await act(page, 'login', `[data-k="${k}"]`).click();
};
const saveSig = async page => {
  await who(page).locator('[data-go="mysign"]').click();
  await h.draw(page);
  await act(page, 'saveSig').click();
};
const sigCol = (root, label) => root.locator('.sg > div', { hasText: label });
const stubPrint = page => page.addInitScript(() => { window.__n = 0; window.print = () => { window.__n++; }; });
const pick = async (page, text) => page.locator('#scr li', { hasText: text }).first().locator('input[data-pr]').check();

test.describe('账号', () => {
  test('默认是全部岗位，原来的演示流程不受影响', async ({ page }) => {
    await h.open(page);
    await expect(who(page)).toContainText('全部岗位');
    await expect(page.locator('#tabs button')).toHaveCount(7);
  });
  test('地磅员登录后只看到自己的页面，点到定价会被拦下，换账号才能继续', async ({ page }) => {
    await h.open(page);
    await login(page, 'scale');
    await expect(who(page)).toContainText('林小东');
    await expect(page.locator('#tabs button')).toHaveCount(1);
    await h.weigh(page, '符明');
    await page.locator('#scr [data-go="price"]').click();
    await expect(scr(page)).toContainText('没有');
    await expect(page.locator('#scr input[id^="pr-"]')).toHaveCount(0);
    await act(page, 'login', '[data-k="boss"]').click();
    await expect(who(page)).toContainText('郑文海');
    await expect(page.locator('#scr input[id^="pr-"]')).toHaveCount(2); // 初始的林春，加刚称的符明
  });
  test('同一页里别的岗位的按钮点不动，数据不变', async ({ page }) => {
    await h.open(page);
    await login(page, 'acct');
    await tab(page, 'pay');
    await act(page, 'cut').click();
    await expect(page.locator('#scr [role="alert"]')).toContainText('黄小丽');
    await who(page).locator('[data-go="login"]').click();
    await act(page, 'login', '[data-k=""]').click();
    await tab(page, 'pay');
    await expect(act(page, 'cut')).toBeEnabled();
  });
  test('每个账号都能进自己的页面，点演示路线会换成对应岗位', async ({ page }) => {
    const errs = await h.open(page);
    for (const k of ['scale', 'kiln', 'wh', 'sale', 'cash', 'acct', 'boss']) {
      await login(page, k);
      const n = await page.locator('#tabs button').count();
      expect(n, k).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) {
        await page.locator('#tabs button').nth(i).click();
        await expect(scr(page), k).not.toContainText('没有这一页的权限');
      }
    }
    await login(page, 'scale');
    for (const [v, name] of [['pay', '黄小丽'], ['prod', '王大成'], ['oopen', '李建国'], ['print', '吴静']]) {
      await route(page, v);
      await expect(who(page)).toContainText(name);
      await expect(scr(page)).not.toContainText('没有这一页的权限');
    }
    expect(errs).toEqual([]);
  });
});

test.describe('电子签名', () => {
  test('空白和点一下不能保存；保存后新办的单带上这个签名', async ({ page }) => {
    await h.open(page);
    await login(page, 'scale');
    await who(page).locator('[data-go="mysign"]').click();
    await act(page, 'saveSig').click();
    await expect(page.locator('#sigErr')).toContainText('还没有签名');
    await h.tapSig(page);
    await act(page, 'saveSig').click();
    await expect(page.locator('#sigErr')).toContainText('还没有签名');
    await saveSig(page);
    await expect(scr(page).locator('img[alt="林小东的电子签名"]')).toBeVisible();
    await tab(page, 'buy');
    await h.weigh(page, '符明');
    const c = sigCol(page.locator('#v'), '地磅员');
    await expect(c.locator('img')).toBeVisible();
    await expect(c).toContainText(/\d\d:\d\d/);
  });
  test('换了签名，以前的单据还是原来的签名', async ({ page }) => {
    await h.open(page);
    await login(page, 'scale');
    await saveSig(page);
    await tab(page, 'buy');
    await h.weigh(page, '符明');
    const img = sigCol(page.locator('#v'), '地磅员').locator('img');
    const first = await img.getAttribute('src');
    await who(page).locator('[data-go="mysign"]').click();
    // 手机宽度下换页会平滑滚动，等签名框停稳再落笔
    await page.locator('#sig').scrollIntoViewIfNeeded();
    const b = await page.locator('#sig').boundingBox();
    await page.mouse.move(b.x + 20, b.y + 20);
    await page.mouse.down();
    await page.mouse.move(b.x + 200, b.y + 120, { steps: 6 });
    await page.mouse.up();
    await act(page, 'saveSig').click();
    expect(await scr(page).locator('img[alt="林小东的电子签名"]').getAttribute('src')).not.toBe(first);
    await route(page, 'doc');
    expect(await img.getAttribute('src')).toBe(first);
  });
  test('没登录账号时，单据用各岗位的示例签名', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, '符明');
    await expect(sigCol(page.locator('#v'), '地磅员')).toContainText('林小东');
  });
});

test.describe('厂长签字', () => {
  // 出一批料签收、装一车货：多出一张入库单、一张出库单等厂长签
  const twoDocs = async page => {
    await tab(page, 'lines');
    const c = page.locator('#scr .line[data-line="1号线"]');
    await c.locator('input').fill('1000');
    await c.locator('[data-act="out"]').click();
    await tab(page, 'wh');
    await act(page, 'recv').click();
    await h.shipForm(page);
    await h.signShip(page);
  };
  test('批量签字：去掉勾的留着，其余签上', async ({ page }) => {
    await h.open(page);
    await twoDocs(page);
    await login(page, 'boss');
    await page.locator('#scr .card [data-go="fsign"]').click();
    const boxes = page.locator('#scr input[data-fs]');
    await expect(boxes).toHaveCount(4); // 初始数据里昨天的两张，加今天的两张
    await page.locator('#scr li', { hasText: '干果入库单' }).first().locator('input[data-fs]').uncheck();
    await act(page, 'fsSign').click();
    await expect(boxes).toHaveCount(1);
    await tab(page, 'print');
    await page.locator('#scr li', { hasText: '销售出库单' }).first().locator('[data-act="see"]').click();
    await expect(sigCol(page.locator('#scr .v'), '厂长')).toContainText('郑文海');
  });
  test('厂长没签不影响付款和收工，收工页提醒', async ({ page }) => {
    await h.open(page);
    await twoDocs(page);
    await h.priceSeed(page);
    await h.weigh(page, '符明');
    await h.price(page, '符明', 8.5);
    await tab(page, 'pay');
    await act(page, 'cut').click();
    await act(page, 'payDemo').first().click();
    await route(page, 'close');
    await expect(scr(page)).toContainText('厂长还没签字');
    await act(page, 'closeDay').click();
    await expect(scr(page)).toContainText('第 1 版已生成');
  });
  test('一张都没勾时不能签', async ({ page }) => {
    await h.open(page);
    await twoDocs(page);
    await route(page, 'fsign');
    const boxes = page.locator('#scr input[data-fs]');
    for (let i = 0, n = await boxes.count(); i < n; i++) await boxes.nth(i).uncheck();
    await expect(act(page, 'fsSign')).toBeDisabled();
  });
});

test.describe('财务打印', () => {
  test('收购、进线、入库、出库都能找到，签字人齐全', async ({ page }) => {
    await h.open(page);
    await route(page, 'print');
    await act(page, 'prAll').click();
    await act(page, 'prView').click();
    const doc = t => page.locator('#scr .v', { hasText: t }).first();
    for (const t of ['卖货人', '地磅员', '厂长（定价）']) await expect(sigCol(doc('青果收购结算单'), t)).toHaveCount(1);
    for (const t of ['生产班长', '仓管', '厂长']) await expect(sigCol(doc('干果入库单'), t)).toHaveCount(1);
    for (const t of ['销售', '仓管', '司机', '厂长']) await expect(sigCol(doc('干果销售出库单'), t)).toHaveCount(1);
    for (const t of ['地磅员', '生产班长']) await expect(sigCol(doc('青果进线单'), t)).toHaveCount(1);
    expect((await scr(page).innerText()).match(/NaN|undefined/)).toBeNull();
  });
  test('勾两张就只打印两张，打印时只有单据', async ({ page }) => {
    await stubPrint(page);
    await h.open(page);
    await login(page, 'acct');
    await expect(act(page, 'prView')).toBeDisabled();
    await act(page, 'prKind', '[data-k="rk"]').click();
    await pick(page, '干果入库单');
    await act(page, 'prKind', '[data-k="ck"]').click();
    await pick(page, '销售出库单');
    await act(page, 'prView').click();
    await expect(page.locator('#scr .v')).toHaveCount(2);
    await act(page, 'print').click();
    expect(await page.evaluate(() => window.__n)).toBe(1);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('#paper .pg')).toHaveCount(2);
    await expect(page.locator('#paper .pg').first()).toBeVisible();
    await expect(page.locator('main')).toBeHidden();
    const fit = await page.locator('#paper .pg').evaluateAll(ps => ps.map(p => { const a = p.getBoundingClientRect(), b = p.firstElementChild.getBoundingClientRect(); return b.width <= a.width + 1 && b.height <= a.height + 1 && b.width > a.width * 0.8; }));
    expect(fit).toEqual([true, true]);
  });
  test('存成 PDF：一张单据一页，凭证纸大小', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', '只有 Chromium 能直接导出 PDF');
    await stubPrint(page);
    await h.open(page);
    await route(page, 'print');
    await act(page, 'prAll').click();
    await act(page, 'prView').click();
    const n = await page.locator('#scr .v').count();
    await act(page, 'print').click();
    const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
    expect(pdf.match(/\/Type\s*\/Page\b(?!s)/g).length).toBe(n);
    const [, w, ht] = pdf.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/);
    expect(Math.abs(w - 240 / 25.4 * 72)).toBeLessThan(2);
    expect(Math.abs(ht - 140 / 25.4 * 72)).toBeLessThan(2);
  });
  test('没点过打印时，浏览器自带的打印不会出白纸', async ({ page }) => {
    await h.open(page);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('main')).toBeVisible();
  });
  test('出料签收以后，入库单带上生产班长和仓管各自的签名', async ({ page }) => {
    await h.open(page);
    await login(page, 'kiln');
    await saveSig(page);
    await tab(page, 'lines');
    const c = page.locator('#scr .line[data-line="1号线"]');
    await c.locator('input').fill('1000');
    await c.locator('[data-act="out"]').click();
    await login(page, 'wh');
    await act(page, 'recv').click();
    await login(page, 'acct');
    await act(page, 'prKind', '[data-k="rk"]').click();
    await page.locator('#scr li', { hasText: '干果入库单' }).first().locator('[data-act="see"]').click();
    const v = page.locator('#scr .v');
    await expect(sigCol(v, '生产班长').locator('img')).toBeVisible();
    await expect(sigCol(v, '仓管')).toContainText('李建国');
    await expect(sigCol(v, '厂长')).toContainText('待厂长签字');
  });
  test('还没签收的入库单、没定价的结算单不在打印清单里', async ({ page }) => {
    await h.open(page);
    await route(page, 'print');
    const n = await page.locator('#scr input[data-pr]').count();
    await h.weigh(page, '符明');
    await tab(page, 'lines');
    const c = page.locator('#scr .line[data-line="1号线"]');
    await c.locator('input').fill('1000');
    await c.locator('[data-act="out"]').click();
    await route(page, 'print');
    await expect(page.locator('#scr input[data-pr]')).toHaveCount(n);
  });
});

test('预览里登录账号会先退出预览，不把示例单据带进打印清单', async ({ page }) => {
  await h.open(page);
  await route(page, 'print');
  const n = await page.locator('#scr input[data-pr]').count();
  await route(page, 'odoc');
  await expect(page.locator('#pvbar')).toBeVisible();
  await login(page, 'acct');
  await expect(page.locator('#pvbar')).toBeHidden();
  await expect(who(page)).toContainText('吴静');
  await expect(page.locator('#scr input[data-pr]')).toHaveCount(n);
});

test('两个厂的单据分开打印；切换厂不串单', async ({ page }) => {
  await h.open(page);
  await route(page, 'print');
  await act(page, 'prAll').click();
  await act(page, 'prView').click();
  await page.locator('#ent [data-ent="S2"]').click();
  await expect(page.locator('#scr input[data-pr]:checked')).toHaveCount(0);
  await act(page, 'prAll').click();
  await act(page, 'prView').click();
  await expect(page.locator('#scr .v h4', { hasText: '示例槟榔一厂' })).toHaveCount(0);
  await expect(page.locator('#scr .v h4', { hasText: '示例槟榔二厂' }).first()).toBeVisible();
});

test('二维码不压住表格，屏幕和打印都一样；内容很多的单据也一样', async ({ page }) => {
  await stubPrint(page);
  await h.open(page);
  // 12 个等级都卖、客户名很长，单据最满
  await h.weigh(page, '符明', { ded: { mode: 'pct', v: 2 } });
  await tab(page, 'prod');
  await act(page, 'feedAll').click();
  await h.sell(page, '示例客户（名字写得很长很长的一家公司）', ['白上', '中条1', '中条2', '优3', '优4', '优5', '三开', '小三开', '泡果', '小米', '大条', '货头'].map((g, i) => [g, 10 + i, 20]));
  await act(page, 'soSave').click();
  await h.shipForm(page, '名字写得很长');
  await h.signShip(page);
  await route(page, 'print');
  await act(page, 'prAll').click();
  await act(page, 'prView').click();
  const hits = sel => page.locator(sel).evaluateAll(vs => vs.filter(v => {
    const t = v.querySelector('table').getBoundingClientRect(), q = v.querySelector('.qr').getBoundingClientRect(), g = [...v.querySelectorAll('.sg > div')].slice(0, -1).map(x => x.getBoundingClientRect().right);
    return q.top < t.bottom || Math.max(...g) > q.left + 2;
  }).map(v => v.querySelector('h4').textContent));
  expect(await hits('#scr .v')).toEqual([]);
  await act(page, 'print').click();
  await page.emulateMedia({ media: 'print' });
  expect(await hits('#paper .v')).toEqual([]);
});
test('昨天的出库单：单号日期和单据日期一致', async ({ page }) => {
  await h.open(page, '2026-12-15T20:00:00+08:00');
  await route(page, 'print');
  await act(page, 'prKind', '[data-k="ck"]').click();
  await act(page, 'see').click();
  await expect(page.locator('#scr .v')).toContainText('S1-CK-20261214-000');
  await expect(page.locator('#scr .v')).toContainText('2026-12-14 16:40');
  await expect(page.locator('#scr .v')).not.toContainText('售指令 售指令');
});

test.describe('审查发现的边界情况', () => {
  test('拍签收单、拍回单也要看岗位', async ({ page }) => {
    await h.open(page);
    await login(page, 'boss');
    await tab(page, 'acc');
    await page.locator('#scr input[data-accept]').first().setInputFiles(h.PNG);
    await expect(page.locator('#scr [role="alert"]')).toContainText('许晓燕');
    await expect(scr(page)).not.toContainText('签收单已拍');
    await login(page, 'cash');
    await act(page, 'cut').click();
    await login(page, 'acct');
    await tab(page, 'pay');
    await page.locator('#scr input[data-rcpt]').first().setInputFiles(h.PNG);
    await expect(page.locator('#scr [role="alert"]')).toContainText('黄小丽');
    await expect(scr(page)).not.toContainText('回单已拍');
  });
  for (const [d, e] of [['2026-12-11', 'S1'], ['2026-12-10', 'S2']]) {
    test(`${d} 打开时，单据编号不重复（${e}）`, async ({ page }) => {
      await h.open(page, `${d}T20:00:00+08:00`);
      await page.locator(`#ent [data-ent="${e}"]`).click();
      await route(page, 'print');
      const ids = await page.locator('#scr input[data-pr]').evaluateAll(xs => xs.map(x => x.dataset.pr));
      expect(new Set(ids).size).toBe(ids.length);
    });
  }
  test('不在单据上签字的岗位不用留签名', async ({ page }) => {
    await h.open(page);
    await login(page, 'acct');
    await expect(who(page).locator('[data-go="mysign"]')).toHaveCount(0);
    await route(page, 'mysign');
    await expect(scr(page)).toContainText('不用留签名');
    await expect(page.locator('#sig')).toHaveCount(0);
  });
  test('换了筛选以后，说明还勾着几张看不见的', async ({ page }) => {
    await h.open(page);
    await route(page, 'print');
    await act(page, 'prKind', '[data-k="rk"]').click();
    await act(page, 'prAll').click();
    await act(page, 'prKind', '[data-k="ck"]').click();
    await expect(scr(page)).toContainText('5 张不在当前筛选里');
  });
});
