// 打印附件：四种凭证、签名、分页、二维码
const h = require('./helpers');
const { test, expect, tap, dock, as, main, led } = h;

const KINDS = [['qg', '青果收购结算单', ['林小东', '郑文海']], ['jx', '青果进线单', ['林小东', '王大成']], ['rk', '干果入库单', ['王大成', '李建国']], ['ck', '干果销售出库单', ['许晓燕', '李建国', '师傅']]];
const stub = page => page.evaluate(() => { window.prints = 0; window.print = () => { window.prints++; }; });
const docs = async page => { await h.open(page); await as(page, 'acct'); };

test('四种单据都找得到，经手人的签名齐全；没定价的、没签收的不在里面', async ({ page }) => {
  await docs(page);
  for (const [k, name, who] of KINDS) {
    await tap(page, `[data-do="kind:${k}"]`);
    await page.locator('[data-tick]').last().check();
    await dock(page, '预览');
    await expect(page.locator('.vou h4')).toContainText(`示例槟榔一厂 ${name}`);
    for (const w of who) await expect(page.locator('.vou')).toContainText(w);
    expect(await page.locator('.vou .sg img').evaluateAll(xs => Promise.all(xs.map(async i => { await i.decode(); return i.naturalWidth > 0; })))).not.toContain(false);
    await tap(page, '#back');
    await page.locator('[data-tick]').last().uncheck();
  }
  const r = await led(page, F => F.docs().filter(d => (d.k === 'qg' && !d.o.price) || (d.k === 'rk' && d.o.st !== 'in')).length);
  expect(r).toBe(0);
});

test('勾两张就只打印两张，打印时只有单据；换了筛选会说明还勾着几张看不见的', async ({ page }) => {
  await docs(page);
  await stub(page);
  await page.locator('[data-tick]').nth(0).check();
  await tap(page, '[data-do="kind:ck"]');
  await page.locator('[data-tick]').nth(0).check();
  await expect(main(page)).toContainText('有 1 张不在现在的筛选里');
  await dock(page, '预览 2 张');
  await dock(page, '打印 2 张');
  expect(await page.evaluate(() => window.prints)).toBe(1);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#paper .pg')).toHaveCount(2);
  await expect(page.locator('#app')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  await expect(page.locator('#app')).toBeVisible();
});

test('存成 PDF：一张单据一页，凭证纸大小', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', '只有 Chromium 能在测试里存 PDF');
  await docs(page);
  await stub(page);
  await tap(page, '#dock [data-a="@all"]');
  const n = await led(page, F => F.docs().length);
  await dock(page, `预览 ${n} 张`);
  await dock(page, `打印 ${n} 张`);
  const pdf = (await page.pdf({ preferCSSPageSize: true, printBackground: true })).toString('latin1');
  expect((pdf.match(/\/Type\s*\/Page[^s]/g) || []).length).toBe(n);
  const box = pdf.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)/);
  expect(Math.round(box[1] / 72 * 25.4)).toBe(240);
  expect(Math.round(box[2] / 72 * 25.4)).toBe(140);
});

test('没点过我们的打印按钮，用浏览器自带的打印也不会出白纸', async ({ page }) => {
  await docs(page);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#app')).toBeVisible();
  await expect(page.locator('#post')).toBeVisible();
});

test('12 个等级全写上也印得下，二维码不压住表格和签名', async ({ page }) => {
  await h.open(page);
  await led(page, F => {
    const items = F.GRADES.flatMap(([, s]) => s).map(g => ({ g, jin: 100, p: 30 }));
    const o = F.saveOrder({ cust: '名字很长很长的某某槟榔食品加工有限责任公司', items });
    F.ship(o, { net: 1200, empty: 8200, full: 8800, driver: '欧阳某某某', plate: '湘A·示例66', no: 6000, why: '已复磅，装车重量属实', sig: { n: '欧阳某某某', img: 'sig-d1.webp', t: Date.now() } });
  });
  await as(page, 'acct');
  await stub(page);
  await tap(page, '#dock [data-a="@all"]');
  await dock(page, '预览');
  const hit = root => page.evaluate(root => [...document.querySelectorAll(root + ' .vou')].flatMap(v => { const q = v.querySelector('.qr svg').getBoundingClientRect(), b = v.getBoundingClientRect(); return [...v.querySelectorAll('table, .sg img, .sg > div:not(.gap)')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > q.left + 1 && r.left < q.right - 1 && r.bottom > q.top + 1 && r.top < q.bottom - 1; }).map(e => v.querySelector('h4').textContent + ' ' + e.tagName).concat(q.bottom > b.bottom + 1 ? ['二维码出界'] : []); }), root);
  expect(await hit('#post')).toEqual([]);
  await page.evaluate(() => self.yard.ACT.print());
  await page.emulateMedia({ media: 'print' });
  expect(await hit('#paper')).toEqual([]);
  expect(await page.locator('#paper .pg').evaluateAll(ps => ps.filter(p => p.firstElementChild.getBoundingClientRect().height > p.getBoundingClientRect().height + 1).length)).toBe(0);
});

test('两个厂的单据分开，抬头各写各的', async ({ page }) => {
  await docs(page);
  await as(page, 'acct', 1);
  await tap(page, '#dock [data-a="@all"]');
  await dock(page, '预览');
  for (const t of await page.locator('.vou h4').allTextContents()) expect(t).toContain('示例槟榔二厂');
  for (const t of await page.locator('.vou .m').allTextContents()) expect(t).toContain('S2-');
});
