// 账号：各看各的、各办各的，价格和厂分开；我的签名
const h = require('./helpers');
const { test, expect, tap, as, h1, main, led } = h;

const HOME = { kiln: 'prod', wh: 'store', sale: 'sale', cash: 'cash', acct: 'docs', boss: 'boss' };
const NAME = { scale: '林小东', kiln: '王大成', wh: '李建国', sale: '许晓燕', cash: '黄小丽', acct: '吴静', boss: '郑文海' };
// 除了自己的页面，还能看哪些（一车的单子、追溯是查东西用的）
const SEE = { kiln: ['prod', 'many', 'green', 'runs'], wh: ['store', 'drybook', 'trace'], sale: ['sale', 'trace'], cash: ['cash'], acct: ['docs', 'inv', 'cash', 'sale', 'trace'] };
const PAGES = ['prod', 'many', 'green', 'runs', 'store', 'drybook', 'trace', 'sale', 'cash', 'docs', 'inv', 'boss', 'watch', 'audit', 'price', 'fsign', 'report', 'yardlog', 'hub'];

test('打开就是一厂地磅员；名单上七个岗位加全部岗位，谁登录就打开谁的页面', async ({ page }) => {
  await h.open(page);
  await expect(page.locator('header')).toContainText('林小东');
  await expect(page.locator('header')).toContainText('一厂地磅');
  await tap(page, '#me');
  await expect(page.locator('[data-man]')).toHaveCount(8);
  await expect(page.locator('[data-man="scale"]')).toContainText('现在登录');
  await tap(page, '#back');
  for (const [k, p] of Object.entries(HOME)) {
    await as(page, k);
    await expect(page.locator('header')).toContainText(NAME[k]);
    expect(await page.evaluate(() => self.yard.where())).toBe(p);
  }
  await as(page, 'all');
  await expect(h1(page)).toHaveText('全部岗位');
  await as(page, 'scale');
  await expect(h1(page)).toHaveText('符明在等过磅');
});

test('每个账号只进得了自己的页面，别的页面会退回自己的首页', async ({ page }) => {
  await h.open(page);
  for (const k of Object.keys(SEE)) {
    await as(page, k);
    for (const p of PAGES) {
      await page.evaluate(p => self.yard.post(p), p);
      expect(await page.evaluate(() => self.yard.where()), `${k} 打开 ${p}`).toBe(SEE[k].includes(p) ? p : HOME[k]);
    }
  }
  await as(page, 'scale');
  for (const p of PAGES) {
    await page.evaluate(p => self.yard.post(p), p);
    expect(await page.evaluate(() => self.yard.where()), `scale 打开 ${p}`).toBe(p === 'yardlog' ? p : 'home');
    if (p === 'yardlog') await tap(page, '#back');
  }
});

test('换岗位页里翻到二厂，点到空白处不会跳回一厂', async ({ page }) => {
  await h.open(page);
  await tap(page, '#me');
  await tap(page, '#ents [data-ent="1"]');
  await expect(page.locator('#ents [data-ent="1"]')).toBeFocused();
  await page.locator('#staff').evaluate(e => e.click());
  await expect(page.locator('#ents [data-ent="1"]')).toHaveAttribute('aria-pressed', 'true');
});

test('厂长看得到所有岗位，但别人的事一件都办不了', async ({ page }) => {
  await h.open(page);
  await as(page, 'boss');
  // 全流程进度带 5 段，下面“看各岗位”6 行
  await expect(main(page).locator('.band [data-do^="look:"]')).toHaveCount(5);
  await expect(main(page).locator('.grp [data-do^="look:"]')).toHaveCount(6);
  const was = await h.book(page);
  for (const p of ['prod', 'store', 'sale', 'cash', 'docs', 'yardlog']) {
    await tap(page, `.grp [data-do="look:${p}"]`);
    // 打印附件厂长也能办，其余都只能看
    if (p === 'docs') { await tap(page, '#back'); continue; }
    await expect(h.sub(page)).toContainText('只看，不替别人办');
    const jobs = await main(page).locator('[data-do]').evaluateAll(es => es.map(e => e.dataset.do).filter(d => !/^(open|see|look|kind|tab|date|ent|line|order|pay|sold|doc):/.test(d)));
    for (const j of jobs) {
      await main(page).locator(`[data-do="${j}"]`).first().evaluate(e => e.click());
      await expect(page.locator('#sheet'), j).toContainText('来办');
      await page.keyboard.press('Escape');
    }
    await h.dock(page, '返回');
  }
  // 收工检查也只能看
  await tap(page, '.grp [data-do="look:yardlog"]');
  await tap(page, main(page).locator('[data-a="closing"]'));
  await expect(h1(page)).toHaveText('还有 1 件事');
  await expect(page.locator('#day .job[disabled]')).toHaveCount(1);
  expect(await h.book(page)).toBe(was);
});

test('看别的岗位时能点开看明细，但里面没有能办事的按钮', async ({ page }) => {
  await h.open(page);
  await led(page, F => F.cutOff());
  await as(page, 'boss');
  const was = await h.book(page), look = async (p, j, want) => {
    await page.evaluate(p => self.yard.post(p), p);
    await tap(page, main(page).locator(`[data-do^="${j}:"]`).first());
    const box = await page.locator('#sheet.on').count() ? page.locator('#sheet') : page.locator('#app');
    await expect(box, p).toContainText(want);
    const acts = await page.evaluate(() => [...document.querySelectorAll(document.querySelector('#sheet.on') ? '#sheet button' : '#dock button, #post button, #post input')].map(e => e.textContent || e.id));
    expect(acts.filter(t => !['知道了', '返回'].includes(t)), `${p} ${j}`).toEqual([]);
    if (await page.locator('#sheet.on').count()) await page.keyboard.press('Escape'); else { await h.dock(page, '返回'); await expect(h.sub(page)).toContainText('只看'); }
  };
  await look('prod', 'line', '可以出料');
  await look('sale', 'order', '每斤 150.00');
  await look('sale', 'sold', '装车实重');
  await look('cash', 'pay', '出纳还没登记回单');
  await look('store', 'doc', '出干率');
  expect(await h.book(page)).toBe(was);
});

test('会计能看出纳和销售，但点不动', async ({ page }) => {
  await h.open(page);
  await as(page, 'acct');
  const was = await h.book(page);
  for (const [p, j] of [['sale', '[data-do^="sold:"]'], ['cash', '[data-a="closing"], .job']]) {
    await page.evaluate(p => self.yard.post(p), p);
    await expect(h.sub(page)).toContainText('只看');
    if (p === 'sale') { await tap(page, main(page).locator(j).first()); await expect(main(page)).toContainText('装车实重'); await expect(page.locator('#dock .btn')).toHaveText('返回'); await tap(page, '#back'); }
  }
  expect(await h.book(page)).toBe(was);
});

test('价格只给用得着的岗位看：地磅员、班长、仓管哪一页都没有钱', async ({ page }) => {
  await h.open(page);
  const money = /¥|\d元|元每斤|单价 \d/;
  await h.priceAll(page); // 定过价才看得出有没有遮住
  expect(await page.locator('#app').innerText()).not.toMatch(money);
  await tap(page, '.see[data-slip="0013121"]');
  await expect(main(page)).toContainText('本账号不显示');
  expect(await main(page).innerText()).not.toMatch(money);
  for (const k of ['kiln', 'wh']) {
    await as(page, k);
    for (const p of SEE[k]) {
      await page.evaluate(p => self.yard.post(p), p);
      expect(await main(page).innerText(), `${k} ${p}`).not.toMatch(money);
    }
  }
});

test('打印出来的凭证也按岗位遮价：收购价给厂长、出纳、会计，售价给销售、厂长、会计', async ({ page }) => {
  await h.open(page);
  const BUY = ['boss', 'cash', 'acct', 'all'], SALE = ['sale', 'boss', 'acct', 'all'];
  for (const k of [...Object.keys(NAME), 'all']) {
    const r = await page.evaluate(k => { const Y = self.yard; Y.setMe(k, 0); const d = t => Y.flow.docs().find(x => x.k === t); return [Y.voucher(d('qg')), Y.voucher(d('ck'))]; }, k);
    expect(/¥/.test(r[0]), `${k} 看结算单`).toBe(BUY.includes(k));
    expect(/本账号不显示/.test(r[0])).toBe(!BUY.includes(k));
    expect(/180\.00/.test(r[1]), `${k} 看出库单`).toBe(SALE.includes(k));
  }
  await page.evaluate(() => self.yard.setMe('scale', 0));
});

test('销售看不到收购价，出纳看不到售价', async ({ page }) => {
  await h.open(page);
  await as(page, 'sale');
  expect(await main(page).innerText()).not.toMatch(/林春|8\.60|8\.80/);
  await as(page, 'cash');
  expect(await main(page).innerText()).not.toMatch(/食品厂|商贸行|180\.00/);
});

test('一个账号只管自己的厂；厂长和全部岗位可以切，切了各看各的数', async ({ page }) => {
  await h.open(page);
  for (const k of ['kiln', 'wh', 'sale', 'cash', 'acct']) {
    await as(page, k);
    await expect(main(page).locator('[data-do^="ent:"]')).toHaveCount(0);
    await page.evaluate(() => self.yard.toEnt(1));
    expect(await page.evaluate(() => self.yard.me().ent)).toBe(0);
  }
  // 在换岗位里翻到二厂、没选人就回去，还是一厂
  await tap(page, '#me');
  await tap(page, '#ents [data-ent="1"]');
  await tap(page, '#back');
  await expect(page.locator('header')).toContainText('一厂会计');
  for (const k of ['boss', 'all']) {
    await as(page, k);
    await tap(page, '[data-do="ent:1"]');
    await expect(page.locator('header')).toContainText('二厂');
    expect(await led(page, F => F.s().ent)).toBe('S2');
    await tap(page, '[data-do="ent:0"]');
    expect(await led(page, F => F.s().ent)).toBe('S1');
  }
  await as(page, 'scale', 1);
  await expect(page.locator('#cnt')).toHaveText('2');
});

test.describe('我的签名', () => {
  const mine = async page => { await tap(page, '#who1'); await h.sheet(page, '我的签名'); };
  test('空白和点一下不能保存；保存后新办的单带上这个签名', async ({ page }) => {
    await h.open(page);
    await as(page, 'kiln');
    await mine(page);
    await h.dock(page);
    await expect(page.locator('#mpad .here')).toContainText('还没有签名');
    await h.dot(page, '#mpad');
    await h.dock(page);
    await expect(page.locator('#mpad .here')).toContainText('点一下不算');
    await h.draw(page, '#mpad');
    await h.dock(page, '保存签名');
    await expect(h1(page)).toHaveText('签名留好了');
    await h.dock(page, '回首页');
    await tap(page, '[data-do="pick:0013126"]');
    await tap(page, '[data-do="feed:0013126,2"]');
    const [img, own] = await led(page, F => [F.tickets().find(t => t.no === '0013126').jx.by.img, self.yard.sigOf('kiln').img]);
    expect(img).toMatch(/^data:image\/png/);
    expect(img).toBe(own);
  });
  test('换了签名，以前的单据还是原来的签名', async ({ page }) => {
    await h.open(page);
    await as(page, 'kiln');
    const feed = async no => { await tap(page, `[data-do="pick:${no}"]`); await tap(page, `[data-do="feed:${no},2"]`); };
    const by = no => led(page, (F, no) => F.tickets().find(t => t.no === no).jx.by.img || '示例', no);
    await feed('0013126');
    await mine(page);
    await h.draw(page, '#mpad');
    await h.dock(page, '保存签名');
    await h.dock(page, '回首页');
    await feed('0013125');
    const first = await by('0013125');
    await mine(page);
    await h.draw(page, '#mpad');
    await h.draw(page, '#mpad');
    await h.dock(page, '保存签名');
    await h.dock(page, '回首页');
    await feed('0013124');
    expect(await by('0013126')).toBe('示例');
    expect(await by('0013125')).toBe(first);
    expect(await by('0013124')).not.toBe(first);
  });
  test('写了没保存就走，会先问一句；出纳和会计不在单据上签字，没有这一项', async ({ page }) => {
    await h.open(page);
    await mine(page);
    await h.draw(page, '#mpad');
    await tap(page, '#back');
    await expect(page.locator('#sheet')).toContainText('还没保存');
    await h.sheet(page, '不保存');
    await expect(h1(page)).toHaveText('符明在等过磅');
    for (const k of ['cash', 'acct', 'all']) {
      await as(page, k);
      await tap(page, '#who1');
      await expect(page.locator('#sheet')).not.toContainText('我的签名');
      await page.keyboard.press('Escape');
    }
  });
  test('示例签名和名字对得上：每个卖货人、每个岗位各用自己的', async ({ page }) => {
    await h.open(page);
    const r = await page.evaluate(async () => {
      const Y = self.yard, out = [];
      for (const e of [0, 1]) { Y.setMe('all', e); for (const t of Y.flow.tickets()) out.push([t.sig.img, `sig-s${t.sid}.webp`, Y.sigPic(t.sig)]); }
      Y.setMe('scale', 0);
      const load = u => new Promise(ok => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = u; });
      return Promise.all(out.map(async ([a, b, u]) => [a === b, await load(u)]));
    });
    for (const x of r) expect(x).toEqual([true, true]);
  });
});
