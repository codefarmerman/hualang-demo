// 版面、演示路线、无障碍
const h = require('./helpers');
const { test, expect, tap, dock, as, h1, led } = h;
const axe = require.resolve('axe-core/axe.min.js');

const HOMES = { kiln: ['prod', 'many', 'green', 'runs'], wh: ['store', 'drybook', 'trace'], sale: ['sale'], cash: ['cash'], acct: ['docs', 'inv'], boss: ['boss', 'price', 'fsign', 'watch', 'audit', 'report'], all: ['hub'] };
// 逐页走一遍：每个账号的每一页，加上地磅的各屏
const walk = async (page, look) => {
  await look('地磅首页');
  await h.toForm(page); await h.tare(page); await look('录称重');
  await tap(page, '[data-qc="ded"]'); await look('录扣杂');
  await tap(page, '[data-a="fillAll"]'); await tap(page, '#dock [data-a="submit"]'); await look('签字');
  await tap(page, '#back');
  await tap(page, '#dock [data-a="new"]'); await look('到场登记'); await tap(page, '#back');
  await tap(page, '#end'); await look('收工检查'); await tap(page, '#back');
  await tap(page, page.locator('.see').first()); await look('一车的单子'); await tap(page, '#back');
  await tap(page, '#who1'); await look('账号'); await h.sheet(page, '我的签名'); await look('我的签名'); await tap(page, '#back');
  await tap(page, '#me'); await look('换岗位'); await tap(page, '#back');
  const go = async (f, n) => { await page.evaluate(f => (0, eval)(`(${f})`)(self.yard), f.toString()); await h.idle(page); await look(n); };
  for (const [k, ps] of Object.entries(HOMES)) {
    await as(page, k);
    for (const p of ps) { await page.evaluate(p => self.yard.post(p), p); await h.idle(page); await look(`${k} ${p}`); }
    if (k === 'kiln') await go(Y => Y.ACT.dry(1), '出料');
    if (k === 'wh') { await go(Y => Y.ACT.recv(Y.flow.s().dry.find(x => x.st === 'way').id), '签收'); await go(Y => Y.ACT.load(Y.flow.s().orders[0].id), '装车'); await go(Y => Y.ACT.doc('rk' + Y.flow.s().dry.find(x => x.st === 'in').id), '入库单'); }
    if (k === 'sale') { await go(Y => Y.ACT.newOrder(), '开单'); await go(Y => Y.ACT.acc(Y.flow.s().ships.find(s => s.st === 'way').id), '验收'); await go(Y => Y.ACT.sold(Y.flow.s().ships.find(s => s.st === 'ok').id), '卖出去的一车'); }
    if (k === 'cash') { await go(Y => { Y.flow.cutOff(); return Y.ACT.pay(Y.flow.s().pays[0].id); }, '付款'); await go(Y => Y.ACT.pay(Y.flow.s().pays.find(b => b.st === 'paid').id), '付过的一笔'); }
    if (k === 'acct') await go(Y => { Y.ACT.all(); return Y.ACT.preview(); }, '打印预览');
    if (k === 'boss') for (const m of ['month', 'year']) await go(m === 'month' ? Y => { Y.post('report', { m: 'month' }); } : Y => { Y.post('report', { m: 'year' }); }, `报表 ${m}`);
  }
};

for (const w of [260, 320, 360, 430]) {
  test(`${w} 像素宽：每一页都不横向溢出，按钮和金额不折行`, async ({ page, isMobile }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width: w, height: 780 });
    await h.open(page);
    const bad = [];
    await walk(page, async n => {
      const r = await page.evaluate(w => {
        const out = [], a = document.querySelector('#app').getBoundingClientRect();
        if (document.documentElement.scrollWidth > innerWidth) out.push('整页 ' + document.documentElement.scrollWidth);
        for (const e of document.querySelectorAll('#app button, #app .r, #app h1, #app .num, #sheet.on button')) {
          const r = e.getBoundingClientRect(); if (!r.width || e.closest('.chips, svg, .vbox, #scene')) continue;
          if (r.left < a.left - 1 || r.right > a.right + 1) out.push('出界 ' + e.className + ' ' + e.textContent.slice(0, 16));
          if (w >= 320 && e.matches('.btn') && e.scrollWidth > e.clientWidth + 1) out.push('字被挤 ' + e.textContent);
          if (w >= 320 && e.matches('.btn') && r.height > 76) out.push('折行 ' + e.textContent);
        }
        if (/undefined|NaN|Infinity|\[object/.test(document.querySelector('#app').innerText)) out.push('有坏字');
        return out;
      }, w);
      if (r.length) bad.push(`${n}：${[...new Set(r)].slice(0, 3).join('；')}`);
    });
    expect(bad).toEqual([]);
  });
}

for (const look of ['day', 'night']) {
  test(`各页面没有对比度、标签、ARIA 告警（${look === 'day' ? '白天' : '夜里'}）`, async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', '规则一样，查一种浏览器就够');
    test.setTimeout(150000);
    await page.addInitScript(l => localStorage.setItem('yard-look', l), look);
    await h.open(page);
    await page.addScriptTag({ path: axe });
    const bad = {};
    await walk(page, async n => {
      const v = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.map(x => `${x.id}: ${x.nodes.slice(0, 2).map(n => n.html.slice(0, 110) + ' ' + (n.any[0]?.message || '').slice(0, 130)).join(' | ')}`));
      for (const x of v) bad[x] ??= n;
    });
    expect(Object.entries(bad).map(([x, n]) => `${n} → ${x}`)).toEqual([]);
  });
}

test('演示路线 20 步都打得开，换到对应的岗位，亮着的是这一步', async ({ page }) => {
  test.setTimeout(90000);
  await h.open(page);
  const steps = await page.evaluate(() => self.yard.STEPS.flatMap(([, xs], i) => xs.map(([k, t, , lit], j) => ({ i, j, k, t, lit }))));
  expect(steps).toHaveLength(20);
  for (const s of steps) {
    if (await page.locator('#me').isHidden()) await as(page, 'all');
    // 电脑上路线一直在左边，手机上点右上角打开
    const side = await page.locator('#guide').isVisible();
    // 走到一半时，路线清单从上面那条说明里打开
    if (!side) await tap(page, await page.locator('#way').isVisible() ? '#way' : '#tour .why');
    await tap(page, `${side ? '#guide' : '#sheet'} [data-step="${s.i},${s.j}"]`);
    if (await page.locator('#sheet.on').count()) { await expect(page.locator('#sheet')).toContainText('现在没有'); await page.keyboard.press('Escape'); continue; }
    expect(s.lit, s.t).toContain(await page.evaluate(() => self.yard.where()));
    if (s.k) expect(await page.evaluate(() => self.yard.me().k), s.t).toBe(s.k);
  }
});

test('登记到一半点路线：回到原来那辆车，车看得见', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await h.open(page);
  const want = await page.locator('#body').getAttribute('src');
  for (const pick of [false, true]) {
    await tap(page, '#dock [data-a="new"]');
    if (pick) await tap(page, page.locator('[data-who]', { hasText: '陈建' }));
    await tap(page, '#guide [data-step="1,1"]');
    await expect(h1(page)).toHaveText('符明在等过磅');
    await expect(page.locator('#truck')).not.toHaveClass(/off/);
    await expect(page.locator('#body')).toHaveAttribute('src', want);
  }
});

test('全部岗位：从收工检查返回，只退一层到地磅首页', async ({ page }) => {
  await h.open(page);
  await as(page, 'all');
  await page.evaluate(() => self.yard.ACT.yard());
  await tap(page, '#end');
  await page.locator('#back').click();
  await h.idle(page);
  expect(await page.evaluate(() => self.yard.app.dataset.view)).toBe('home');
});

test('每一页都有讲解；旧的叫法都没有了', async ({ page }) => {
  await h.open(page);
  const r = await page.evaluate(() => { const Y = self.yard; return [Object.keys(Y.PAGE).filter(p => !Y.NOTES[p]), JSON.stringify(Y.NOTES)]; });
  expect(r[0]).toEqual([]);
  expect(r[1]).not.toMatch(/老板|待分拣|等外|三轮车|摩托车|样稿/);
  expect(await page.locator('body').innerText()).not.toMatch(/老板|三轮车|摩托车|样稿/);
});

test('只用键盘能选人、拍照登记；弹窗里 Tab 不会跑出去，Esc 能关', async ({ page, browserName }) => {
  await h.open(page);
  await page.locator('#dock [data-a="new"]').press('Enter');
  await h.idle(page);
  await page.locator('[data-who]', { hasText: '林春' }).press('Enter');
  await h.idle(page);
  await expect(page.locator('#got button').first()).toBeFocused();
  await page.locator('[data-a="carSample"]').press('Enter');
  await page.locator('[data-a="register"]').press('Enter');
  await h.idle(page);
  await expect(h1(page)).toContainText('林春');
  await page.locator('#who1').press('Enter');
  for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); expect(await page.evaluate(() => !!document.activeElement.closest('#sheet'))).toBe(true); }
  await page.keyboard.press('Escape');
  await expect(page.locator('#sheet.on')).toHaveCount(0);
  await expect(page.locator('#who1')).toBeFocused();
});

test('逐字输入不丢焦点；中文输入法组字时不打断', async ({ page, browserName }) => {
  await h.open(page);
  await as(page, 'sale');
  await dock(page, '开销售单');
  await page.locator('#f-cust').click();
  await page.keyboard.type('abc客户');
  await expect(page.locator('#f-cust')).toHaveValue('abc客户');
  await expect(page.locator('#f-cust')).toBeFocused();
  test.skip(browserName !== 'chromium', '组字只能在 Chromium 里模拟');
  const c = await page.context().newCDPSession(page);
  await c.send('Input.imeSetComposition', { selectionStart: 4, selectionEnd: 4, text: 'shi ' });
  await c.send('Input.insertText', { text: '示例' });
  await expect(page.locator('#f-cust')).toHaveValue('abc客户示例');
});

test('手快连点两下，只算一次：登记、定价、截单、签收都不会多出一张', async ({ page }) => {
  await h.open(page);
  await as(page, 'wh');
  await tap(page, '#dock .btn.go');
  await h.beat(page);
  await page.locator('#dock .btn.go').dblclick();
  await h.idle(page);
  expect(await led(page, F => F.s().lots.length)).toBe(4);
  await as(page, 'cash');
  await tap(page, '#dock .btn.go');
  await h.beat(page);
  await page.locator('#sheet .btn.go').dblclick().catch(() => {});
  await h.idle(page);
  expect(await led(page, F => new Set(F.s().pays.map(p => p.id)).size === F.s().pays.length && F.uncut().filter(t => F.payOk(t.name)).length)).toBe(0);
});
