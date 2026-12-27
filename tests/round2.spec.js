// 2026-12 第二轮全面测试查出的故障：每处一项，防止再犯
const h = require('./helpers');
const { test, expect, tap, dock, sheet, as, h1, sub, main, led } = h;

const DAY = h.cst('2026-12-26', '22:30');
const me = page => page.evaluate(() => self.yard.me());
const where = page => page.evaluate(() => self.yard.where());
const post = async (page, f, a) => { await page.evaluate(([f, a]) => (0, eval)(`(${f})`)(self.yard, a), [f.toString(), a]); await h.idle(page); };
// 点演示路线清单里的第 n 步（手机和电脑是同一份清单）
const step = async (page, n) => { await page.evaluate(n => document.querySelectorAll('#gway button[data-step]')[n - 1].click(), n); await h.idle(page); };
const second = async page => { await as(page, 'boss'); await post(page, Y => Y.toEnt(1)); expect((await me(page)).ent).toBe(1); };

test.describe('返回只回自己岗位能看的页', () => {
  for (const [n, k, name] of [[8, 'kiln', '青果账'], [13, 'sale', '追溯'], [20, 'boss', '报表']]) {
    test(`从地磅首页跳到${name}，点返回回到自己的首页，不落在地磅`, async ({ page }) => {
      await h.open(page);
      await step(page, n);
      expect((await me(page)).k).toBe(k);
      await tap(page, '#back'); // 路线上底下的按钮是“下一步”，返回在左上角
      expect(await where(page)).toBe((await me(page)).home);
      await expect(page.locator('#dock [data-a="weigh"], #dock [data-a="new"]')).toHaveCount(0);
    });
  }
  test('演示用的“全部岗位”从地磅进去的，仍退回地磅', async ({ page }) => {
    await h.open(page);
    await as(page, 'all');
    await post(page, Y => { Y.toYard(); return Y.yardHome(); });
    await post(page, Y => Y.post('green'));
    await post(page, Y => Y.goBack());
    expect(await where(page)).toBe('home');
  });
  test('厂长从地磅今天的车进收工检查，退一层回到地磅今天的车', async ({ page }) => {
    await h.open(page);
    await as(page, 'boss');
    await tap(page, '.band [data-do="look:yardlog"]');
    await tap(page, '#post [data-a="closing"]');
    expect(await where(page)).toBe('day');
    await dock(page, '返回');
    expect(await where(page)).toBe('yardlog');
    await post(page, Y => Y.goBack());
    expect(await where(page)).toBe('boss');
  });
});

test.describe('数字对得上', () => {
  test('月报：大数和对照表里的收购金额是同一个数', async ({ page }) => {
    await h.open(page, DAY);
    await as(page, 'boss');
    for (const m of ['month', 'year']) {
      await post(page, (Y, m) => Y.post('report', { m }), m);
      const top = await main(page).locator('.kpi div', { hasText: '收购金额' }).locator('dd').first().innerText();
      const row = await main(page).locator('tr', { hasText: '金额，元' }).first().locator('td').nth(1).innerText();
      expect(top.replace(/\s|元/g, '')).toBe(row.trim());
    }
  });
  test('今天的收购金额：厂长首页和日报是同一个数；日报里昨天的和今天的同一种写法', async ({ page }) => {
    await h.open(page, DAY);
    await as(page, 'boss');
    await h.priceAll(page);
    await post(page, Y => Y.post('boss'));
    const home = await main(page).locator('.kpi div', { hasText: '今天的收购价' }).locator('.s').innerText();
    await post(page, Y => Y.post('report'));
    const cell = main(page).locator('.kpi div', { hasText: '收购金额' });
    const big = (await cell.locator('dd').first().innerText()).replace(/\s|元/g, '');
    expect(home).toBe(`6 车，${big} 元`);
    expect(/万/.test(await cell.locator('.s').innerText())).toBe(/万/.test(big));
  });
  test('进度带写几车在场，点进去就列出这几车', async ({ page }) => {
    await h.open(page);
    await h.arrive(page, '王海');
    await as(page, 'boss');
    await expect(main(page).locator('.band button').first()).toContainText('2');
    await tap(page, '.band [data-do="look:yardlog"]');
    const g = main(page).locator('.grp', { hasText: '在场 2 车' });
    await expect(g.locator('li')).toHaveCount(2);
    await expect(g).toContainText('符明');
    await expect(g).toContainText('王海');
    await expect(g).toContainText('等过磅');
  });
});

test.describe('过磅', () => {
  test('按斤扣杂，单据上只写斤数；按比例的才写百分比', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { gross: 1630, tare: 1210, ded: { mode: 'jin', v: 0.1 }, stop: 'sign' });
    await expect(page.locator('#scut')).toHaveText('净重 840 斤，扣杂 0.1 斤');
    await expect(page.locator('#calc')).toContainText('按斤扣');
    await expect(page.locator('#calc')).not.toContainText('%');
    await h.sign(page);
    // 签过字以后，厂长和存档看到的也一样
    const no = await led(page, F => F.tickets().find(t => t.name === '符明' && t.byJin).no);
    await as(page, 'boss');
    await post(page, Y => Y.post('price', { p: {} }));
    await expect(main(page).locator(`[data-do="slip:${no}"]`).first()).toContainText('扣杂 0.1 斤');
    await tap(page, main(page).locator('.dp', { hasText: '今天的价' }).locator('summary'));
    await tap(page, main(page).locator(`[data-do="slip:${no}"]`).first());
    await expect(main(page)).toContainText('按斤扣');
    await expect(main(page)).not.toContainText('0%');
  });
  test('按比例扣杂，百分比照写', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { gross: 1630, tare: 1210, ded: { mode: 'pct', v: 2 }, stop: 'sign' });
    await expect(page.locator('#scut')).toHaveText('净重 840 斤，扣杂 16.8 斤（2%）');
  });
  test('毛重和皮重取到一位小数以后相等，就说相等，也不让提交', async ({ page }) => {
    await h.open(page);
    await h.toForm(page);
    await h.tare(page);
    await page.fill('#gross', '1210');
    await page.fill('#tare', '1210.04');
    await expect(page.locator('#wh')).toHaveText('毛重 1,210 等于皮重 1,210，核对后重填。');
    await page.fill('#gross', '1210.04');
    await page.fill('#tare', '1210');
    await expect(page.locator('#wh')).toHaveText('毛重 1,210 等于皮重 1,210，核对后重填。');
    await expect(page.locator('#dock .btn.go')).toContainText('核对');
  });
});

test('更正验收：示例签收单照片画得出来，不是裂图', async ({ page }) => {
  const lost = [];
  page.on('requestfailed', r => { if (/\/sample$/.test(r.url())) lost.push(r.url()); });
  await h.open(page);
  await as(page, 'sale');
  await post(page, Y => Y.ACT.accFix(Y.flow.s().ships.find(s => s.st === 'ok' && !s.inv && s.photo === 'sample').id));
  const img = main(page).locator('.pic img');
  await expect(img).toHaveCount(1);
  await expect.poll(() => img.evaluate(i => i.naturalWidth)).toBeGreaterThan(0);
  expect(lost).toEqual([]);
});

test.describe('演示路线', () => {
  test('刷新以后回到正在看的那一步，后退键先退一层', async ({ page }) => {
    await h.open(page);
    for (const [n, w] of [[6, 'price'], [15, 'fsign'], [9, 'store']]) {
      await step(page, n);
      await h.saved(page);
      await page.reload();
      await h.ready(page);
      await h.idle(page);
      await expect(page.locator('#tour b')).toHaveText(`${n}/20`);
      expect(await where(page)).toBe(w);
    }
    await step(page, 6);
    await h.saved(page);
    await page.reload();
    await h.ready(page);
    await h.idle(page);
    await h.beat(page);
    await page.goBack();
    await h.idle(page);
    await expect.poll(() => where(page)).toBe('boss');
  });
  test('签完字再刷新，不会自动替下一辆车录重量', async ({ page }) => {
    await h.open(page);
    await step(page, 5);
    await h.draw(page);
    await tap(page, '#dock [data-a="signOk"]');
    await post(page, Y => Y.DO.signHome());
    await h.arrive(page, '王海');
    await h.saved(page);
    const n = await led(page, F => F.tickets().length);
    await page.reload();
    await h.ready(page);
    await h.idle(page);
    expect(await led(page, F => F.tickets().length)).toBe(n);
    expect(await page.evaluate(() => self.yard.onsite().map(c => c.st))).toEqual(['wait']);
  });
  test('在二厂开始走，自动换回一厂，并说明', async ({ page }) => {
    await h.open(page);
    await second(page);
    await post(page, Y => Y.DO.introTour());
    expect((await me(page)).ent).toBe(0);
    await expect(page.locator('#toast.on')).toContainText('一厂');
    await step(page, 6);
    await expect(h1(page)).toHaveText('收购定价');
    await expect(main(page)).toContainText('林春');
    // 中途切到二厂看了一眼，再走也回一厂
    await post(page, Y => Y.toEnt(1));
    await step(page, 15);
    expect((await me(page)).ent).toBe(0);
    await expect(sub(page)).not.toContainText('都签完');
  });
  test('车的状态不对时只出一句提示，不弹层挡住路线条', async ({ page }) => {
    await h.open(page);
    await h.weigh(page);
    await step(page, 4);
    await expect(page.locator('#sheet.on')).toHaveCount(0);
    await expect(page.locator('#toast.on')).toContainText('没有等过磅的车');
    await step(page, 5);
    await expect(page.locator('#sheet.on')).toHaveCount(0);
    await expect(page.locator('#toast.on')).toContainText('没有等签字的车');
  });
  test('到场登记选好的人和照片，换步再回来还在；登记完就清掉', async ({ page }) => {
    await h.open(page);
    await step(page, 3);
    await tap(page, '[data-who] >> nth=0');
    await tap(page, '[data-a="carSample"]');
    await expect(h1(page)).toHaveText('可以登记了');
    const name = await page.locator('#gn').textContent();
    await step(page, 4);
    await step(page, 3);
    await expect(page.locator('#gn')).toHaveText(name);
    await expect(page.locator('#shot img')).toHaveCount(1);
    await dock(page, '登记到场');
    expect(await page.evaluate(() => self.yard.onsite().length)).toBe(2);
    await step(page, 3);
    await expect(h1(page)).toHaveText('到场登记');
  });
  test('改到一半的重量，换步再回来还在', async ({ page }) => {
    await h.open(page);
    await step(page, 5);
    await tap(page, '#fix [data-a="amend"]');
    await page.fill('#gross', '1700');
    await step(page, 6);
    await step(page, 5);
    await tap(page, '#fix [data-a="amend"]');
    await expect(page.locator('#gross')).toHaveValue(/1,?700/);
  });
});

test('存着的进度是旧版的：换成新数据以后，只换岗位也记得住', async ({ page }) => {
  await h.open(page);
  await h.arrive(page, '王海');
  await h.saved(page);
  await page.evaluate(() => new Promise((ok, no) => {
    const r = indexedDB.open('hualang-demo', 1);
    r.onerror = no;
    r.onsuccess = () => {
      const t = r.result.transaction('state', 'readwrite'), s = t.objectStore('state'), q = s.get('now');
      q.onsuccess = () => s.put({ ...q.result, v: 'old' }, 'now');
      t.oncomplete = () => { r.result.close(); ok(); };
    };
  }));
  await page.reload();
  await h.ready(page);
  await expect(page.locator('#toast')).toContainText('演示页更新过');
  await as(page, 'boss');
  await h.saved(page);
  await page.reload();
  await h.ready(page);
  await expect(page.locator('#toast')).toContainText('接着上次的进度');
  expect((await me(page)).k).toBe('boss');
});

test('刚换完账号就办事、马上切走：办的事存得住', async ({ page }) => {
  await h.open(page);
  const no = await page.evaluate(() => {
    const Y = self.yard, away = () => dispatchEvent(new Event('pagehide'));
    Y.setMe('boss', 0); Y.save(); away();
    const { no, d } = Y.flow.unpriced()[0];
    Y.flow.setPrice(d, 18); Y.save(); away();
    return no;
  });
  await h.saved(page);
  await page.waitForTimeout(200);
  await page.reload();
  await h.ready(page);
  expect(await led(page, (F, no) => F.tickets().find(t => t.no === no).price, no)).toBe(18);
  expect((await me(page)).k).toBe('boss');
});

test('傍晚办完事，夜里只换了账号，过了零点再打开还在', async ({ page }) => {
  await h.open(page, DAY.replace('22:30', '17:00'));
  await h.arrive(page, '王海');
  await h.saved(page);
  await page.clock.setSystemTime(new Date(DAY.replace('22:30', '23:30')));
  await as(page, 'boss');
  await h.saved(page);
  await page.clock.setSystemTime(new Date('2026-12-27T00:10:00+08:00'));
  await page.reload();
  await h.ready(page);
  expect(await page.evaluate(() => self.yard.onsite().length)).toBe(2);
  expect((await me(page)).k).toBe('boss');
});

test('按斤扣杂的更正记录写斤数；只改毛重时不说扣杂改过', async ({ page }) => {
  await h.open(page);
  await h.weigh(page, { gross: 1630, tare: 1210, ded: { mode: 'jin', v: 0.1 }, stop: 'sign' });
  const was = () => led(page, F => F.wasOf(F.s().tickets.find(t => t.byJin)).at(-1).txt);
  await tap(page, '#fix [data-a="amend"]');
  await page.fill('#dv', '0.2');
  await dock(page, '提交更正');
  expect(await was()).toBe('扣杂 0.1 斤，结算重量 839.9 斤');
  await tap(page, '#fix [data-a="amend"]');
  await page.fill('#gross', '1640');
  await dock(page, '提交更正');
  expect(await was()).toBe('毛重 1,630 公斤，结算重量 839.8 斤');
});
