// 2026-12 打磨：开场、演示路线、矮屏、厂长总览与报表、一线操作的小处
const h = require('./helpers');
const { test, expect, tap, dock, sheet, job, as, h1, main, led, fill } = h;

const where = page => page.evaluate(() => self.yard.where());
const toast = page => page.locator('#toast.on');
const post = async (page, f, a) => { await page.evaluate(([f, a]) => (0, eval)(`(${f})`)(self.yard, a), [f.toString(), a]); await h.idle(page); };
// 手机上路线是顶上一条，电脑上一直在左边
const phone = ({ viewport }) => viewport.width < 900;
// 报表和“比昨天”这类断言跟着历史数据走，固定在旺季里的一天
const DAY = h.cst('2026-12-26', '22:30');

test.describe('第一次打开', () => {
  const first = page => h.open(page, undefined, 'reduce', true);
  test('先说明这是演示、数据虚构；关掉以后再打开不再出现', async ({ page }) => {
    await first(page);
    await expect(page.locator('#sheet.on')).toContainText('华榔进销存演示');
    await expect(page.locator('#sheet')).toContainText('数据全部虚构');
    await expect(page.locator('#sheet .intro button')).toHaveCount(2);
    await sheet(page, '自行浏览');
    await expect(page.locator('#sheet.on')).toHaveCount(0);
    expect(await where(page)).toBe('home');
    await page.reload();
    await h.ready(page);
    await h.beat(page);
    await expect(page.locator('#sheet.on')).toHaveCount(0);
  });
  test('按演示路线看：从第一步开始', async ({ page }) => {
    await first(page);
    await sheet(page, '按演示路线看');
    await h.idle(page);
    expect(await where(page)).toBe('staff');
    await expect(page.locator('body')).toHaveClass(/touring/);
  });
  test('看厂长页面：换成厂长，落在总览', async ({ page }) => {
    await first(page);
    await sheet(page, '看厂长页面');
    await h.idle(page);
    expect(await where(page)).toBe('boss');
    expect(await page.evaluate(() => self.yard.me().k)).toBe('boss');
  });
  test('这台设备存不了进度：提示照出，说明卡片也照出，提示不压住卡片', async ({ page }) => {
    await page.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get: () => undefined }); });
    await first(page);
    await expect(page.locator('#sheet.on')).toContainText('华榔进销存演示');
    await expect(toast(page)).toContainText('存不下演示进度');
    const t = await toast(page).boundingBox(), s = await page.locator('#sheet').boundingBox();
    expect(t.y + t.height).toBeLessThanOrEqual(s.y);
  });
  test('接上了上次的进度：不再出说明卡片', async ({ page }) => {
    await h.open(page);
    await h.arrive(page, '王海');
    await h.saved(page);
    await page.evaluate(() => localStorage.removeItem('yard-intro'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const p2 = await page.context().newPage();
    await p2.clock.install({ time: new Date(h.cst(h.TODAY, '22:31')) });
    await p2.goto(h.PAGE);
    await h.ready(p2);
    await expect(p2.locator('#toast.on')).toContainText('接着上次');
    await expect(p2.locator('#sheet.on')).toHaveCount(0);
    await p2.close();
  });
  test('开场画面在页面准备好以后收起；已看过的不再出卡片', async ({ page }) => {
    await h.open(page);
    await expect(page.locator('#boot')).toBeHidden();
    await expect(page.locator('#sheet.on')).toHaveCount(0);
  });
});

test.describe('演示路线', () => {
  test('首页右上角有入口；二级页和走路线时收起', async ({ page, viewport }) => {
    test.skip(!phone({ viewport }), '电脑上路线一直在左边');
    await h.open(page);
    await expect(page.locator('#way')).toBeVisible();
    await tap(page, '#way');
    await expect(page.locator('#sheet.on')).toContainText('演示路线');
    // 开始的按钮不用滚到底就看得到
    const b = await page.locator('#sheet .acts .go').boundingBox();
    expect(b.y + b.height).toBeLessThanOrEqual(viewport.height);
    await sheet(page, '从第一步开始');
    await expect(page.locator('#way')).toBeHidden();
    await tap(page, '#tour .x');
    await post(page, Y => Y.goHome());
    await expect(page.locator('#way')).toBeVisible();
    await tap(page, '#dock [data-a="new"]');
    await expect(page.locator('#way')).toBeHidden();
  });
  test('路线条写着这一页解决什么；能回上一步，第一步时不能', async ({ page, viewport }) => {
    test.skip(!phone({ viewport }), '电脑上路线一直在左边');
    await h.open(page);
    await post(page, Y => Y.DO.introTour());
    await expect(page.locator('#tour p')).toContainText('1/20');
    await expect(page.locator('#tour .pv')).toBeDisabled();
    const note = () => page.evaluate(() => self.yard.NOTES[self.yard.where()][2]);
    await expect(page.locator('#tour .why')).toHaveText(await note());
    await expect(page.locator('#tour .why')).not.toHaveAttribute('aria-label', /./);
    await tap(page, '#tour [data-a="tourNext"]');
    await expect(page.locator('#tour p')).toContainText('2/20');
    await expect(page.locator('#tour .why')).toHaveText(await note());
    await tap(page, '#tour .pv');
    await expect(page.locator('#tour p')).toContainText('1/20');
    expect(await where(page)).toBe('staff');
    // 点说明那一行，打开路线清单
    await tap(page, '#tour .why');
    await expect(page.locator('#sheet.on')).toContainText('演示路线');
  });
  test('路线条下面的提示不压住路线条', async ({ page, viewport }) => {
    test.skip(!phone({ viewport }), '电脑上路线一直在左边');
    await h.open(page);
    await tap(page, '#way');
    await tap(page, '#sheet [data-step="1,2"]');
    await expect(toast(page)).toBeVisible();
    const t = await toast(page).boundingBox(), bar = await page.locator('#tour').boundingBox();
    expect(t.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  });
  test('最后一步是月报；走完有收尾，能去厂长页面', async ({ page, viewport }) => {
    await h.open(page);
    await post(page, Y => Y.as('all', () => 0, 1));
    const last = await page.evaluate(() => { const g = self.yard.STEPS.length - 1; return `${g},${self.yard.STEPS[g][1].length - 1}`; });
    if (phone({ viewport })) { await tap(page, '#way'); await tap(page, `#sheet [data-step="${last}"]`); } else await tap(page, `#guide [data-step="${last}"]`);
    expect(await where(page)).toBe('report');
    await expect(h1(page)).toContainText('月报');
    // 电脑上路线在左边，顶上那一条不出来
    if (!phone({ viewport })) await expect(page.locator('#tour')).toBeHidden(); else await expect(page.locator('#tour')).toBeVisible();
    // 手机上在顶上的路线条里，电脑上在左边的讲解下面
    await tap(page, `${phone({ viewport }) ? '#tour' : '#gnote'} [data-a="tourDone"]`);
    await expect(page.locator('#sheet.on')).toContainText('演示路线已走完');
    await expect(page.locator('#sheet .fin li')).toHaveCount(3);
    await sheet(page, '看厂长页面');
    await h.idle(page);
    expect(await where(page)).toBe('boss');
    await expect(page.locator('body')).not.toHaveClass(/touring/);
  });
});

test.describe('屏幕矮', () => {
  test.use({ viewport: { width: 390, height: 700 } });
  const yardH = page => page.locator('#yard').evaluate(e => e.getBoundingClientRect().height);
  test('地磅首页的车不动；岗位首页插画收小；二级页不留插画', async ({ page }) => {
    await h.open(page);
    const home = await yardH(page);
    expect(home).toBeGreaterThan(300);
    await as(page, 'boss');
    const boss = await yardH(page);
    expect(boss).toBeGreaterThan(200);
    expect(boss).toBeLessThan(home);
    // 第一屏就有今天的数
    const k = await main(page).locator('.kpi div').first().boundingBox();
    expect(k.y + k.height).toBeLessThan(700 - 76);
    await job(page, '收购定价');
    expect(await yardH(page)).toBe(0);
    const top = await main(page).boundingBox();
    expect(top.y).toBeLessThan(180);
  });
  test('签字前看得到净重和扣了多少，不用滚', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { ded: { mode: 'pct', v: '2' }, stop: 'sign' });
    await h.idle(page);
    const c = page.locator('#scut');
    await expect(c).toContainText('扣杂');
    const b = await c.boundingBox(), d = await page.locator('#dock .btn').first().boundingBox();
    expect(b.y + b.height).toBeLessThan(d.y);
  });
});

test.describe('厂长总览和报表', () => {
  const open = async page => { await h.open(page, DAY); await as(page, 'boss'); };
  test('全流程进度带五段，数和账一致；点一段进那个岗位', async ({ page }) => {
    await open(page);
    const want = await led(page, (F, a, Y) => { const s = F.s(); return [Y.onsite().length, s.lines.filter(l => F.stat(l) === 'run').length, Math.round(F.stock()), s.ships.filter(x => x.st === 'way').length, new Set(F.tickets().filter(t => t.price && !F.isPaid(t)).map(t => t.name)).size]; });
    const got = await main(page).locator('.band b').allTextContents();
    expect(got.map(h.num)).toEqual(want);
    await expect(main(page).locator('.band span')).toHaveText(['地磅', '生产', '干果仓', '销售', '付款']);
    for (const [name, to] of [['地磅', 'yardlog'], ['生产', 'prod'], ['干果仓', 'store'], ['销售', 'sale'], ['付款', 'cash']]) {
      await tap(page, main(page).locator('.band button', { hasText: name }));
      expect(await where(page), name).toBe(to);
      if (to !== 'yardlog') await expect(h.sub(page)).toContainText('只看，不替别人办');
      else await expect(h1(page)).toHaveText('地磅今天的车');
      await tap(page, '#back');
      await h.idle(page);
      expect(await where(page)).toBe('boss');
    }
  });
  test('今天四个数在等您办前面，带昨天的对照', async ({ page }) => {
    await open(page);
    await expect(main(page).locator('.k4 div')).toHaveCount(4);
    const y = await led(page, (F, a, Y) => { const H = Y.history, t = H.total(H.days().filter(x => x.d === Y.shift(Y.today(), -1))); return Math.round(t.jin); });
    await expect(main(page).locator('.k4 div').first()).toContainText(`昨天 ${y.toLocaleString('zh-CN')}`);
    const k = await main(page).locator('.k4').boundingBox(), g = await main(page).locator('.grp', { hasText: '等您办' }).boundingBox();
    expect(k.y).toBeLessThan(g.y);
  });
  test('需要关注：异常排在办前面，标题报异常件数', async ({ page }) => {
    await open(page);
    await expect(main(page).locator('.job', { hasText: '需要关注' })).toContainText('异常 2 件');
    await job(page, '需要关注');
    await expect(h1(page)).toHaveText('2 件异常');
    await expect(main(page).locator('.grp.bad li')).toHaveCount(2);
    await expect(main(page).locator('.grp.bad')).toContainText('收款户名不是本人');
    await expect(main(page).locator('.grp h3')).toHaveText(['异常', '在办']);
    const n = await main(page).locator('.grp:not(.bad) li').count();
    await expect(h.sub(page)).toHaveText(`另有 ${n} 件在办`);
  });
  test('单据签完，签过的直接摊开，看得到签名', async ({ page }) => {
    await open(page);
    await post(page, Y => Y.ACT.fsign());
    await expect(main(page).locator('details.fold')).not.toHaveAttribute('open', '');
    await page.evaluate(() => self.yard.ACT.signAll());
    await h.idle(page);
    await expect(h1(page)).toHaveText('单据都签完了');
    await expect(main(page).locator('details.fold')).toHaveAttribute('open', '');
    await expect(main(page).locator('details.fold .paper').first()).toBeVisible();
  });
  test('月报：每个数下面写清比上月同期多了还是少了', async ({ page }) => {
    await open(page);
    await post(page, Y => Y.post('report', { m: 'month' }));
    const s = main(page).locator('.kpi .s');
    await expect(s).toHaveCount(5);
    for (const t of await s.allTextContents()) expect(t).toMatch(/^(比上月同期(多|少|高|低) ?[\d.]+%?|和上月同期持平)/);
    await expect(s.locator('i.up, i.dn').first()).toBeVisible();
  });
  test('日报：和昨天对照，有近 7 天小图，当天没有的事合成一行', async ({ page }) => {
    await open(page);
    await job(page, '报表');
    await expect(h1(page)).toHaveText('今天的日报');
    // 今天还没过完，只写昨天多少，不算多了少了
    const y = await led(page, (F, a, Y) => { const H = Y.history; return F.f1(H.total(H.days().filter(x => x.d === Y.shift(Y.today(), -1))).jin); });
    await expect(main(page).locator('.kpi .s').first()).toHaveText(`昨天 ${y}`);
    await expect(main(page).locator('.kpi .s i')).toHaveCount(0);
    const card = main(page).locator('.card', { hasText: '近 7 天收购量' });
    // 没有收购的那天不画柱子，空着
    const days = await led(page, (F, a, Y) => { const H = Y.history, by = new Map(H.days().map(x => [x.d, H.total([x]).jin])); return [0, 1, 2, 3, 4, 5, 6].map(i => by.get(Y.shift(Y.today(), -i)) > 0); });
    expect(days[0]).toBe(true);
    await expect(card.locator('.hit')).toHaveCount(7);
    await expect(card.locator('.mk')).toHaveCount(days.filter(Boolean).length);
    await expect(card.locator('.mk:not(.dim)')).toHaveCount(1);
    await expect(card.locator('svg')).toHaveAttribute('aria-label', '近 7 天收购量，点一格看那天的数');
    const day = main(page).locator('.grp', { hasText: '当天' }).first();
    await expect(day).toContainText('今天没有出库');
    await expect(day).not.toContainText('出库，按装车实重');
    // 过去的日子，和它的前一天比
    await tap(page, '[data-do="rgo:-1"]');
    await expect(main(page).locator('.kpi .s').first()).toHaveText(/^比前一天(多|少) [\d.]+%$/);
    await expect(main(page).locator('.kpi .s i.up, .kpi .s i.dn').first()).toBeVisible();
  });
});

test.describe('地磅', () => {
  test('签字页写清净重和扣杂；签完还有车在场，主按钮是下一辆', async ({ page }) => {
    await h.open(page);
    await h.arrive(page, '王海');
    await h.weigh(page, { ded: { mode: 'pct', v: '2' }, stop: 'sign' });
    await h.idle(page);
    const t = await led(page, (F, a, Y) => Y.car().t);
    await expect(page.locator('#scut')).toHaveText(`净重 ${(t.net * 2).toLocaleString('zh-CN')} 斤，扣杂 ${t.cut.toLocaleString('zh-CN')} 斤（2%）`);
    await h.draw(page);
    await tap(page, '#dock [data-a="signOk"]');
    const next = page.locator('#dock [data-a="signNext"]');
    await expect(next).toContainText('下一辆：');
    const name = (await next.textContent()).replace('下一辆：', '');
    await expect(page.locator('#dock [data-a="signHome"]')).toHaveText('回首页');
    await tap(page, next);
    await h.idle(page);
    await expect(h1(page)).toContainText(name);
    expect(await where(page)).toBe('home');
  });
  test('没有扣杂时也写明；只有一车时签完只有回首页', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { stop: 'sign' });
    await h.idle(page);
    await expect(page.locator('#scut')).toContainText('没有扣杂');
    await h.draw(page);
    await tap(page, '#dock [data-a="signOk"]');
    await expect(page.locator('#dock [data-a="signHome"]')).toBeVisible();
    await expect(page.locator('#dock [data-a="signNext"]')).toHaveCount(0);
  });
  test('多车在场：正在办的那辆排第一、标出来', async ({ page }) => {
    await h.open(page);
    for (const n of ['王海', '吉文', '陈建']) await h.arrive(page, n);
    await h.idle(page);
    const cur = page.locator('#onsite .q [aria-pressed="true"]');
    await expect(cur).toHaveCount(1);
    await expect(page.locator('#onsite .q button').first()).toHaveAttribute('aria-pressed', 'true');
    const xs = await page.locator('#onsite .q button').evaluateAll(es => es.map(e => [e.getAttribute('aria-pressed'), e.getBoundingClientRect().left]));
    const on = xs.find(x => x[0] === 'true')[1];
    for (const x of xs) expect(on).toBeLessThanOrEqual(x[1]);
    expect(on).toBeGreaterThanOrEqual(0);
    expect(await cur.evaluate(e => getComputedStyle(e).backgroundColor)).not.toBe(await page.locator('#onsite .q [aria-pressed="false"]').first().evaluate(e => getComputedStyle(e).backgroundColor));
  });
  test('等空车回磅时能先办别的车；只有一车时没有这个按钮', async ({ page }) => {
    await h.open(page);
    await h.toForm(page);
    await h.idle(page);
    await expect(page.locator('#dock [data-a="back"]')).toHaveCount(0);
    await tap(page, '#back');
    await h.arrive(page, '王海');
    await h.toForm(page);
    await h.idle(page);
    await expect(page.locator('#dock [data-a="back"]')).toHaveText('办别的车');
    await tap(page, '#dock [data-a="back"]');
    await h.idle(page);
    expect(await where(page)).toBe('home');
    await expect(page.locator('#onsite .q button')).toHaveCount(2);
  });
  test('毛重不大于皮重：说清哪里不对，两个框都标出；改对了就消失', async ({ page }) => {
    await h.open(page);
    await h.toForm(page);
    await h.tare(page);
    await expect(page.locator('#wh')).toBeHidden();
    await fill(page, '#gross', '1200');
    await fill(page, '#tare', '1210');
    await expect(page.locator('#wh')).toHaveText('毛重 1,200 小于皮重 1,210，核对后重填。');
    await expect(page.locator('#form .ln.off')).toHaveCount(2);
    await fill(page, '#tare', '1200');
    await expect(page.locator('#wh')).toContainText('等于皮重');
    await fill(page, '#tare', '800');
    await expect(page.locator('#wh')).toBeHidden();
    await expect(page.locator('#form .ln.off')).toHaveCount(0);
  });
  test('搜不到卖货人：说明原因，能清空重找，建档有说明', async ({ page }) => {
    await h.open(page);
    await tap(page, '#dock [data-a="new"]');
    await fill(page, '#q', '<i>赵大');
    await expect(page.locator('#who .none')).toContainText('没有找到“<i>赵大”');
    await expect(page.locator('#who .none i')).toHaveCount(0);
    await tap(page, '[data-a="newSeller"]');
    await expect(page.locator('#sheet.on')).toContainText('新卖货人建档');
    await expect(page.locator('#sheet')).toContainText('待厂里确定');
    await sheet(page, '知道了');
    await tap(page, '[data-a="clearQ"]');
    await expect(page.locator('#q')).toHaveValue('');
    await expect(page.locator('#who [data-who]').first()).toBeVisible();
  });
  test('拍照：整块缩略图都能点，指向同一个选文件的框', async ({ page }) => {
    await h.open(page);
    await h.toForm(page);
    await h.tare(page);
    const fr = page.locator('[data-pic="磅单"] label.fr');
    await expect(fr).toHaveAttribute('for', 'f-磅单');
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), fr.click()]);
    await chooser.setFiles(h.PNG);
    await expect(page.locator('[data-pic="磅单"] img')).toBeVisible();
  });
  test('能点开的行右边有箭头；斤数一列仍然贴右对齐', async ({ page }) => {
    await h.open(page);
    const w = await page.locator('.see').first().evaluate(e => getComputedStyle(e, '::after').width);
    expect(parseFloat(w)).toBeGreaterThan(0);
    const xs = await page.locator('.see').evaluateAll(es => es.map(e => [e.getBoundingClientRect().right, e.querySelector('.r').getBoundingClientRect().right]));
    expect(xs.length).toBeGreaterThan(2);
    for (const [row, r] of xs) { expect(row - r).toBeLessThan(26); expect(r).toBeCloseTo(xs[0][1], 0); }
  });
});

test.describe('办完有一句结果', () => {
  test('进线、开始生产', async ({ page }) => {
    await h.open(page);
    await as(page, 'kiln');
    await tap(page, '#post [data-do="pick:0013126"]');
    await tap(page, '#sheet [data-do="feed:0013126,3"]');
    await expect(toast(page)).toHaveText('林春这车已进 3号线。开始生产前可以退回。');
    await post(page, Y => Y.ACT.line('3'));
    // “退回”的可点范围加宽了，清单不能因此左右滚
    expect(await page.locator('#sheet .srcs').evaluate(e => e.scrollWidth - e.clientWidth)).toBe(0);
    await sheet(page, '开始生产');
    await expect(toast(page)).toContainText('3号线已开始生产');
    await expect(toast(page)).toContainText('出料');
  });
  test('登记回单：付清和对不上各说各的', async ({ page }) => {
    await h.open(page);
    await as(page, 'cash');
    await dock(page, '截单');
    await sheet(page, '确认截单');
    const b = await led(page, F => { const b = F.s().pays.filter(b => b.st === 'open').at(-1); return [b.name, b.amt]; });
    await dock(page, '付给');
    await expect(main(page).locator('.pic label.fr')).toHaveAttribute('for', 'f-photo');
    await fill(page, '#f-got', (b[1] - 1).toFixed(2));
    await tap(page, '[data-do="sample"]');
    await dock(page);
    await expect(toast(page)).toHaveText(`${b[0]}的回单金额和该付的对不上，已标出。`);
  });
  test('通知装车、保存发票号', async ({ page }) => {
    await h.open(page);
    await as(page, 'sale');
    await h.order(page, '示例客户丁', [['白上', 100, 30]]);
    await dock(page, '通知装车');
    await expect(toast(page)).toHaveText('示例客户丁的销售单已通知干果仓装车。');
    await as(page, 'acct');
    await tap(page, '[data-do="tab:inv"]');
    await page.locator('.fill input').first().fill('示例 009');
    await tap(page, page.locator('.fill button').first());
    await expect(toast(page)).toHaveText('发票号 示例 009 已保存。');
  });
  test('装车页的磅单号用数字键盘', async ({ page }) => {
    await h.open(page);
    await as(page, 'wh');
    await h.loadUp(page, '湘潭');
    await expect(page.locator('#f-no')).toHaveAttribute('inputmode', 'numeric');
    await expect(page.locator('#f-plate')).not.toHaveAttribute('inputmode', 'numeric');
  });
});
