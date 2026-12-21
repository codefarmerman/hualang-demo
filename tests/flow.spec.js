// 2026-12 实地确认的流程：地磅 → 生产（虚拟青果仓、8 条线）→ 干果仓（统货）→ 销售（填等级和价格）→ 老板 → 出纳 → 财务
const { test } = require('./helpers');
const h = require('./helpers');
const { expect, act, scr, tab, setVal, route } = h;

const login = async (page, k) => { await page.locator('#who [data-go="login"]').click(); await act(page, 'login', `[data-k="${k}"]`).click(); };
const line = (page, k) => page.locator(`#scr .line[data-line="${k}"]`);
const alert = page => page.locator('#scr [role="alert"]');
const car = (page, name) => page.locator('#scr .card.hot', { hasText: name }).filter({ has: page.locator('[data-act="feed"]') });
// 符明来一车 1,000 斤，停在生产的"进线"
const fresh = async page => { await h.weigh(page, '符明', { gross: 1710, tare: 1210 }); await tab(page, 'prod'); };
const out = async (page, k, w) => {
  await tab(page, 'lines');
  await line(page, k).locator('details').first().evaluate(d => { d.open = true; });
  await line(page, k).locator('input').fill(String(w));
  await line(page, k).locator('[data-act="out"]').click();
};
const balanced = async page => {
  await tab(page, 'gst');
  await expect(scr(page)).toContainText('✓ 和等进线的车合计一致');
  await tab(page, 'wst');
  await expect(scr(page)).toContainText('✓ 和逐批库存合计一致');
};

test('底部标签和目录照工厂的顺序排', async ({ page }) => {
  await h.open(page);
  expect(await page.locator('#tabs button').evaluateAll(xs => xs.map(x => x.childNodes[0].textContent))).toEqual(['地磅', '生产', '干果仓', '销售', '老板', '出纳', '财务']);
  const vs = await page.locator('#route [data-route]').evaluateAll(xs => xs.map(x => x.dataset.route));
  for (const [a, b] of [['settle', 'prod'], ['prod', 'lines'], ['lines', 'wh'], ['wh', 'sopen'], ['sopen', 'oopen'], ['oopen', 'price'], ['price', 'pay'], ['pay', 'print']]) expect(vs.indexOf(a), `${a} 在 ${b} 前`).toBeLessThan(vs.indexOf(b));
});
test('旧流程的叫法都没有了', async ({ page }) => {
  await h.open(page);
  for (const v of await page.locator('#route [data-route]').evaluateAll(xs => xs.map(x => x.dataset.route))) {
    await route(page, v);
    expect((await page.locator('body').innerText()).match(/烤房|选果|领料|投料|封炉|青果仓库|定价员|收购经办|标准袋重|统果/), v).toBeNull();
  }
});

test.describe('地磅', () => {
  const finish = async page => { await act(page, 'submit').click(); await h.draw(page); await act(page, 'sign').click(); };
  test('读取地磅带出毛重皮重，单据写"地磅读取"；手工改过就写"手工录入"', async ({ page }) => {
    await h.open(page);
    await h.openWeigh(page, '符明');
    await act(page, 'readScale').click();
    await expect(page.locator('#gross')).toHaveValue('1630');
    await expect(page.locator('#tare')).toHaveValue('1210');
    await expect(scr(page)).toContainText('从地磅读来的');
    await act(page, 'sample', '[data-k="磅单"]').click();
    await finish(page);
    await expect(page.locator('#v')).toContainText('地磅读取');
    await h.arrive(page, '陈建');
    await h.openWeigh(page, '陈建');
    await act(page, 'readScale').click();
    await setVal(page, '#gross', 2300);
    await expect(scr(page)).not.toContainText('从地磅读来的');
    await act(page, 'demoSettle').click();
    await finish(page);
    await expect(page.locator('#v')).toContainText('手工录入');
  });
  test('扣杂由抽检人员报、地磅录入：要有抽检人，单据上印出来', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, '符明', { gross: 1710, tare: 1210, ded: { mode: 'pct', v: 2 }, stop: 'settle' });
    await setVal(page, '#qcBy', '');
    await expect(act(page, 'submit')).toBeDisabled();
    await expect(scr(page)).toContainText('还差：抽检人');
    await setVal(page, '#qcBy', '示例抽检');
    await finish(page);
    await expect(page.locator('#v')).toContainText('抽检 示例抽检');
    await expect(page.locator('#v')).toContainText('980 斤');
  });
  test('过磅页不选生产线，提交后这车马上出现在生产的"进线"', async ({ page }) => {
    await h.open(page);
    await h.openWeigh(page, '符明');
    await expect(page.locator('#scr select')).toHaveCount(0);
    await fresh(page);
    await expect(car(page, '符明')).toContainText('1,000 斤');
    expect(await h.kpi(page, '虚拟青果仓（斤）')).toBe(3986.6);
  });
});

test.describe('生产', () => {
  test('两个厂都是 8 条线，每条线看得到状态、入料、进度和预计出料', async ({ page }) => {
    await h.open(page);
    for (const e of ['S2', 'S1']) {
      await page.locator(`#ent [data-ent="${e}"]`).click();
      await tab(page, 'lines');
      await expect(page.locator('#scr .line')).toHaveCount(8);
      await expect(page.locator('#lineTbl tbody tr')).toHaveCount(8);
    }
    await expect(line(page, '3号线')).toContainText('入料 3,960 斤 · 4 车');
    await expect(line(page, '3号线')).toContainText('已生产 2 天 4 小时');
    await expect(line(page, '3号线')).toContainText('预计');
    await expect(line(page, '1号线')).toContainText('可以出料');
    await expect(line(page, '8号线')).toContainText('空闲');
  });
  test('一车只进一条线：进了就从等进线里消失，入料、青果账都对得上', async ({ page }) => {
    await h.open(page);
    await fresh(page);
    await car(page, '符明').locator('select').selectOption('6号线');
    await car(page, '符明').locator('[data-act="feed"]').click();
    await expect(car(page, '符明')).toHaveCount(0);
    expect(await h.kpi(page, '虚拟青果仓（斤）')).toBe(2986.6);
    await tab(page, 'lines');
    await expect(line(page, '6号线')).toContainText('入料 1,000 斤 · 1 车');
    await expect(line(page, '2号线')).toContainText('入料 1,531.2 斤 · 3 车');
    await balanced(page);
    await tab(page, 'buy');
    await expect(page.locator('#scr li', { hasText: '符明' }).first()).toContainText('已进 6号线');
  });
  test('选错线可以退回重选；开始生产以后不能退', async ({ page }) => {
    await h.open(page);
    await tab(page, 'prod');
    await car(page, '陈建').locator('select').selectOption('6号线');
    await car(page, '陈建').locator('[data-act="feed"]').click();
    await tab(page, 'lines');
    await line(page, '6号线').locator('details').last().evaluate(d => { d.open = true; });
    await act(page, 'unfeed', '[aria-label*="陈建"]').click();
    await expect(line(page, '6号线')).toContainText('空闲');
    expect(await h.kpi(page, '虚拟青果仓（斤）')).toBe(2986.6);
    await balanced(page);
    await tab(page, 'prod');
    await expect(car(page, '陈建')).toHaveCount(1);
    await tab(page, 'lines');
    await line(page, '2号线').locator('[data-act="start"]').click();
    await expect(act(page, 'unfeed')).toHaveCount(0);
  });
  test('默认选正在进料的线；生产中的线不能再进料', async ({ page }) => {
    await h.open(page);
    await tab(page, 'prod');
    const opts = await page.locator('#scr .card.hot select').first().locator('option').allInnerTexts();
    expect(opts.map(x => x.slice(0, 3))).toEqual(['2号线', '6号线', '8号线']);
  });
  test('几车一起进同一条线', async ({ page }) => {
    await h.open(page);
    await tab(page, 'prod');
    await page.locator('#fk-all').selectOption('8号线');
    await act(page, 'feedAll').click();
    expect(await h.kpi(page, '虚拟青果仓（斤）')).toBe(0);
    await tab(page, 'lines');
    await expect(line(page, '8号线')).toContainText('入料 2,986.6 斤 · 3 车');
    await balanced(page);
  });
  test('8 条线都在生产时，说明没有能进料的线', async ({ page }) => {
    await h.open(page);
    for (const k of ['6号线', '8号线', '2号线']) {
      await tab(page, 'prod');
      const c = page.locator('#scr .card.hot').first();
      await c.locator('select').selectOption(k);
      await c.locator('[data-act="feed"]').click();
      await tab(page, 'lines');
      await line(page, k).locator('[data-act="start"]').click();
    }
    await fresh(page);
    await expect(scr(page)).toContainText('8 条线都在生产');
    await expect(act(page, 'feed')).toHaveCount(0);
    await expect(scr(page)).toContainText('符明 · 1,000 斤');
  });
  test('开始生产以后满 3 天半提醒出料', async ({ page }) => {
    await h.open(page, '2026-12-16T08:00:00+08:00');
    await tab(page, 'lines');
    await line(page, '2号线').locator('[data-act="start"]').click();
    await expect(scr(page)).toContainText('预计 12-19 20:00 出料');
    await page.clock.setSystemTime(new Date('2026-12-19T19:59:00+08:00'));
    await tab(page, 'lines');
    await expect(line(page, '2号线')).not.toContainText('可以出料');
    await page.clock.setSystemTime(new Date('2026-12-19T20:01:00+08:00'));
    await tab(page, 'lines');
    await expect(line(page, '2号线')).toContainText('可以出料');
  });
  test('出料称重：算出干率，整批送干果仓，线空出来；仓管签收才进库存', async ({ page }) => {
    await h.open(page);
    await out(page, '1号线', 1000);
    await expect(scr(page)).toContainText('出干率 25.1%');
    await expect(line(page, '1号线')).toContainText('空闲');
    await expect(line(page, '1号线')).toContainText('入 3,980，出 1,000 斤');
    expect((await h.stock(page)).dry).toBe(5055);
    await tab(page, 'wh');
    await act(page, 'recv').click();
    expect((await h.stock(page)).dry).toBe(6055);
    expect((await h.lots(page)).at(-1)).toEqual(['1号线', 1000]);
    await balanced(page);
  });
  for (const w of ['', '0', '-5', 'abc', '3980', '9999']) {
    test(`出料重量「${w}」不能出料`, async ({ page }) => {
      await h.open(page);
      await out(page, '1号线', w);
      await expect(alert(page)).toContainText('出料重量');
      await expect(line(page, '1号线')).toContainText('可以出料');
      await tab(page, 'wh');
      await expect(act(page, 'recv')).toHaveCount(0);
    });
  }
  test('重量不正常、没到 3 天半就出料，要再点一次；换了重量重新确认', async ({ page }) => {
    await h.open(page);
    await out(page, '1号线', 300);
    await expect(alert(page)).toContainText('和平常差得多');
    const go = k => line(page, k).locator('[data-act="out"]').click();
    await line(page, '1号线').locator('input').fill('310');
    await go('1号线');
    await expect(alert(page)).toContainText('7.8%');
    await h.beat(page);
    await go('1号线');
    await expect(line(page, '1号线')).toContainText('空闲');
    await out(page, '4号线', 1000);
    await expect(alert(page)).toContainText('还没到 3 天半');
    await h.beat(page);
    await go('4号线');
    await expect(line(page, '4号线')).toContainText('空闲');
  });
});

test.describe('销售和出库', () => {
  const CATS = { 白上: ['白上'], 中条: ['中条1', '中条2'], 优果: ['优3', '优4', '优5'], 三开: ['三开', '小三开'], 泡果: ['泡果'], 小米: ['小米'], 大条: ['大条'], 货头: ['货头'] };
  test('等级 8 大类都能选，中条、优果、三开能选到细分', async ({ page }) => {
    await h.open(page);
    await route(page, 'sopen');
    const got = await page.locator('#so-g-0').evaluate(s => [...s.children].filter(x => x.tagName === 'OPTGROUP' || x.value).map(x => x.tagName === 'OPTGROUP' ? [x.label, [...x.children].map(o => o.value)] : [x.value, [x.value]]));
    expect(Object.fromEntries(got)).toEqual(CATS);
  });
  test('新开的销售单编号不和已有的重复，装车装的是点的那一张', async ({ page }) => {
    await h.open(page);
    await h.sell(page, '示例客户戊', [['泡果', 300, 21]]);
    await act(page, 'soSave').click();
    await tab(page, 'out');
    const ids = await act(page, 'ship').evaluateAll(xs => xs.map(x => x.dataset.id));
    expect(new Set(ids).size).toBe(2);
    await h.shipForm(page, '示例客户戊');
    await expect(scr(page).locator('.card').first()).toContainText('示例客户戊');
    await expect(scr(page).locator('.card').first()).toContainText('300');
  });
  test('按等级、重量、价格开单，金额对；能卖的数量马上减少', async ({ page }) => {
    await h.open(page);
    await h.sell(page, '示例客户甲', [['白上', 1000, 46], ['优4', 200.5, 41.5], ['货头', 50, 12]]);
    await expect(scr(page)).toContainText('大类：优果');
    await expect(scr(page)).toContainText('¥ 54,920.75');
    await act(page, 'soSave').click();
    expect(await h.kpi(page, '能卖的统货（斤）')).toBe(2354.5);
    await expect(page.locator('#scr .card', { hasText: '示例客户甲' })).toContainText('54,920.75');
    expect((await h.stock(page)).dry).toBe(5055);
  });
  test('缺项、重复等级、超过能卖的数量都不能提交', async ({ page }) => {
    await h.open(page);
    await h.sell(page, '', [['白上', 100, 46]]);
    const err = page.locator('#soErr'), btn = act(page, 'soSave');
    await expect(err).toContainText('客户');
    await setVal(page, '#socust', '示例客户');
    await expect(btn).toBeEnabled();
    for (const [sel, v, t] of [['#so-j-0', '-1', '重量'], ['#so-j-0', 'abc', '重量'], ['#so-j-0', '0', '重量'], ['#so-p-0', '1000', '单价'], ['#so-p-0', '46.005', '单价'], ['#so-j-0', '3605.1', '超过能卖的 3,605 斤']]) {
      const was = await page.locator(sel).inputValue();
      await setVal(page, sel, v);
      await expect(err, v).toContainText(t);
      await expect(btn).toBeDisabled();
      await setVal(page, sel, was);
    }
    await act(page, 'soAdd').click();
    await page.locator('#so-g-1').selectOption('白上');
    await expect(err).toContainText('白上重复了');
    await act(page, 'soRm').last().click();
    await setVal(page, '#so-j-0', 3605);
    await expect(btn).toBeEnabled();
  });
  test('装车前销售可以改单、撤单；装车以后不能再改', async ({ page }) => {
    await h.open(page);
    await tab(page, 'sale');
    await act(page, 'soEdit').click();
    await setVal(page, '#so-j-0', 1100);
    await act(page, 'soSave').click();
    await expect(scr(page)).toContainText('改好了：1,350 斤');
    await h.shipForm(page);
    await expect(scr(page)).toContainText('1,350 斤');
    await h.signShip(page);
    await tab(page, 'sale');
    await expect(act(page, 'soEdit')).toHaveCount(0);
    await h.sell(page, '示例客户乙', [['泡果', 100, 20]]);
    await act(page, 'soSave').click();
    await act(page, 'soDel').click();
    await expect(alert(page)).toContainText('再点一次');
    await h.beat(page);
    await act(page, 'soDel').click();
    await expect(scr(page)).toContainText('没有等装车的销售单');
  });
  test('装车：等级价格仓管不能改，库存按实重从最早一批扣，出库单印等级和签名', async ({ page }) => {
    await h.open(page);
    await h.shipForm(page);
    await expect(page.locator('#scr [data-so]')).toHaveCount(0);
    await setVal(page, '#emp', 8200);
    await setVal(page, '#ful', 8925);
    await h.signShip(page);
    for (const t of ['白上', '优3', '泡果', '63,700.00', '1,450 斤', '许晓燕', '李建国', '待厂长签字']) await expect(page.locator('#v')).toContainText(t);
    expect((await h.stock(page)).dry).toBe(3605);
    expect((await h.lots(page)).slice(0, 2)).toEqual([['3号线', 565], ['7号线', 1060]]);
    await balanced(page);
  });
  test('装车实重和销售单差超过 2% 要写原因；超过库存装不了', async ({ page }) => {
    await h.open(page);
    await h.shipForm(page);
    const next = page.locator('#scr [data-go="osign"]');
    await setVal(page, '#ful', 8939);
    await expect(next).toBeEnabled();
    await setVal(page, '#ful', 8940);
    await expect(next).toBeDisabled();
    await page.locator('#shipWhy').selectOption({ index: 1 });
    await expect(next).toBeEnabled();
    await setVal(page, '#ful', 10800);
    await expect(page.locator('#shipErr')).toContainText('库存只有 5,055 斤');
  });
  test('装车不能占掉别的销售单已经订的货', async ({ page }) => {
    await h.open(page);
    await h.sell(page, '示例客户己', [['白上', 3000, 46]]);
    await act(page, 'soSave').click();
    await h.shipForm(page, '湖南某食品厂');
    await setVal(page, '#ful', 8200 + 1100);
    await page.locator('#shipWhy').selectOption({ index: 2 });
    await expect(page.locator('#shipErr')).toContainText('最多能装 2,055 斤');
    await expect(page.locator('#scr [data-go="osign"]')).toBeDisabled();
    await setVal(page, '#ful', 8200 + 1000);
    await page.locator('#shipWhy').selectOption({ index: 2 });
    await h.signShip(page);
    await h.shipForm(page, '示例客户己');
    await expect(page.locator('#shipErr')).toHaveText('');
    await h.signShip(page);
    await balanced(page);
  });
  test('货全订出去了，两张单按默认重量也都装得了', async ({ page }) => {
    await h.open(page);
    await h.sell(page, '示例客户庚', [['白上', 3605, 46]]);
    await act(page, 'soSave').click();
    expect(await h.kpi(page, '能卖的统货（斤）')).toBe(0);
    for (const c of ['湖南某食品厂', '示例客户庚']) {
      await h.shipForm(page, c);
      await expect(page.locator('#shipErr')).toHaveText('');
      await h.signShip(page);
    }
    await balanced(page);
  });
  test('验收以后算结算数量和金额，老板看板按等级看得到', async ({ page }) => {
    await h.open(page);
    await tab(page, 'acc');
    await page.locator('input[id^="ded-"]').fill('12');
    await act(page, 'accept').click();
    await expect(scr(page)).toContainText('1,600 斤');
    await expect(scr(page)).toContainText('¥ 69,111.66');
    await tab(page, 'boss');
    const c = page.locator('#scr .card', { hasText: '今日验收的销售，按等级' });
    await expect(c).toContainText('1,290.3');
    await act(page, 'repM', '[data-k="month"]').click();
    const rows = await page.locator('#scr .card', { hasText: '销售数量按等级' }).locator('tbody tr').evaluateAll(rs => rs.map(r => parseFloat(r.cells[2].textContent)));
    expect(Math.abs(rows.reduce((a, b) => a + b, 0) - 100)).toBeLessThan(0.5);
  });
  test('从出库单能追到哪条线、哪几车', async ({ page }) => {
    await h.open(page);
    await out(page, '1号线', 1000);
    await tab(page, 'wh');
    await act(page, 'recv').click();
    await h.sell(page, '示例客户丙', [['白上', 4500, 46]]);
    await act(page, 'soSave').click();
    await h.shipForm(page, '湖南某食品厂');
    await h.signShip(page);
    await h.shipForm(page, '示例客户丙');
    await h.signShip(page);
    await page.locator('#scr [data-go="trace"]').click();
    await expect(scr(page)).toContainText('1号线');
    await expect(scr(page)).toContainText('吉文 1 车 150 斤');
    await balanced(page);
  });
  test('12 个等级全选上，出库单也印得下，二维码不压表格', async ({ page }) => {
    await h.open(page);
    const all = Object.values(CATS).flat();
    await h.sell(page, '示例客户丁', all.map((g, i) => [g, 10 + i, 20 + i]));
    await act(page, 'soSave').click();
    await h.shipForm(page, '示例客户丁');
    await h.signShip(page);
    const r = await page.locator('#v').evaluate(v => [v.querySelector('.qr').getBoundingClientRect().top - v.querySelector('table').getBoundingClientRect().bottom, v.querySelectorAll('tr').length]);
    expect(r[0]).toBeGreaterThanOrEqual(0);
    expect(r[1]).toBe(all.length + 4);
  });
});

test.describe('老板', () => {
  test('看得到所有岗位，但别人的事一件都办不了', async ({ page }) => {
    await h.open(page);
    await login(page, 'boss');
    await expect(page.locator('#tabs button')).toHaveCount(7);
    for (const [t, a, who] of [['buy', 'new', '林小东'], ['buy', 'settleOf', '林小东'], ['prod', 'feed', '王大成'], ['lines', 'start', '王大成'], ['lines', 'out', '王大成'], ['out', 'ship', '李建国'], ['sale', 'soNew', '许晓燕'], ['sale', 'soDel', '许晓燕'], ['acc', 'accept', '许晓燕'], ['pay', 'cut', '黄小丽']]) {
      await tab(page, t);
      await act(page, a).first().click();
      await expect(alert(page), a).toContainText(who);
    }
    await route(page, 'close');
    await expect(page.locator('#who')).toContainText('郑文海');
    await login(page, '');
    expect(await h.stock(page)).toEqual({ dry: 5055, green: 2986.6 });
  });
  test('只有老板能定价，定价就带上老板的签名，不用再签一遍', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, '符明');
    await login(page, 'boss');
    await h.price(page, '符明', 8.5);
    await act(page, 'viewDoc').first().click();
    await expect(page.locator('#v .sg > div', { hasText: '厂长（定价）' })).toContainText('郑文海');
    await tab(page, 'fsign');
    await expect(scr(page)).not.toContainText('收购结算单');
    for (const k of ['scale', 'kiln', 'wh', 'sale', 'cash', 'acct']) {
      await login(page, k);
      await expect(page.locator('#tabs [data-tab="boss"]')).toHaveCount(0);
    }
  });
});

test('跨零点：昨天没进线的车还在，青果账和干果账都从结存重新算', async ({ page }) => {
  await h.open(page, '2026-12-15T23:50:00+08:00');
  await page.clock.runFor('20:00');
  await tab(page, 'gst');
  await expect(scr(page)).toContainText('昨天剩下没进线的2,986.6');
  await tab(page, 'prod');
  await act(page, 'feed').first().click();
  await balanced(page);
});
test('收工检查：没进线、没签收的列出来，但不拦', async ({ page }) => {
  await h.open(page);
  await out(page, '1号线', 1000);
  await route(page, 'close');
  const n = t => page.locator('#scr li', { hasText: t }).locator('.chip');
  await expect(n('还没进生产线的车')).toHaveText('3');
  await expect(n('干果仓还没签收')).toHaveText('1');
});
for (const w of [390, 320]) {
  test(`七个标签在 ${w} 像素宽的手机上不换行、不溢出`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 800 });
    await h.open(page);
    const r = await page.locator('#tabs button').evaluateAll(xs => xs.map(x => [x.scrollWidth <= x.clientWidth + 1, Math.round(x.getBoundingClientRect().height)]));
    expect(r.length).toBe(7);
    expect(r.every(x => x[0])).toBe(true);
    expect(new Set(r.map(x => x[1])).size).toBe(1);
    await route(page, 'lines');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(w);
  });
}
