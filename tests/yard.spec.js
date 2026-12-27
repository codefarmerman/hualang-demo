// 地磅：到场登记、过磅、扣杂、磅单号、签字、照片
const h = require('./helpers');
const { test, expect, tap, dock, h1, led, fill } = h;

const last = page => led(page, F => { const t = F.tickets()[0]; return { ...t, amt: F.amt(t) }; });
const go = page => page.locator('#dock .btn.go');

test.describe('重量和金额', () => {
  for (const ded of [{ mode: 'pct', v: 2 }, { mode: 'jin', v: 20 }]) {
    test(`收购 980 斤、18,130 元，金额和大写都对（扣杂${ded.mode === 'pct' ? ' 2%' : ' 20 斤'}）`, async ({ page }) => {
      await h.open(page);
      await h.weigh(page, { gross: 1700, tare: 1200, ded });
      expect((await last(page)).jin).toBe(980);
      await h.price(page, '18.5');
      const t = await last(page);
      expect(t.amt).toBe(18130);
      const v = await led(page, F => self.yard.voucher(F.docs().find(d => d.k === 'qg' && d.o.no === '0013127')));
      expect(v).toContain('¥\u00a018,130.00　大写：壹万捌仟壹佰叁拾元整');
      expect(v).toContain('抽检 符德安');
    });
  }
  for (const [name, gross, tare, v, jin, amt] of [['王海', 1435.5, 1180, 1.5, 503.3, 9361.38], ['王秀英', 1568, 1225, 2.5, 668.9, 12441.54]]) {
    test(`结算重量取到 0.1 斤，单据上的重量乘单价就是金额（${name}）`, async ({ page }) => {
      await h.open(page);
      await h.arrive(page, name);
      await h.weigh(page, { gross, tare, ded: { mode: 'pct', v } });
      await h.price(page, '18.6');
      const t = await last(page);
      expect([t.jin, t.amt]).toEqual([jin, amt]);
      expect(Math.round(t.jin * 18.6 * 100) / 100).toBe(amt);
      await tap(page, '#back');
      await h.as(page, 'acct');
      expect(await led(page, (F, no) => self.yard.voucher(F.docs().find(d => d.k === 'qg' && d.o.no === no)), t.no)).toContain(`${jin} 斤`);
    });
  }
  test('大写金额：整、零、角分都写对', async ({ page }) => {
    await h.open(page);
    expect(await page.evaluate(() => [0, 0.05, 0.5, 10, 105.2, 1001, 10010.01, 100000, 8399.15].map(self.yard.upper))).toEqual(['零元整', '伍分', '伍角', '壹拾元整', '壹佰零伍元贰角', '壹仟零壹元整', '壹万零壹拾元零壹分', '壹拾万元整', '捌仟叁佰玖拾玖元壹角伍分']);
  });
  test('从地磅读出来的写“地磅读取”，照磅单改过的写“手工录入”；单据上也一样', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { stop: 'sign' });
    await expect(page.locator('#calc')).toContainText('地磅读取');
    await h.sign(page);
    await h.arrive(page, '王海');
    await h.weigh(page, { gross: 1550 });
    await tap(page, '.see[data-slip="0013128"]');
    await expect(h.main(page)).toContainText('手工录入');
    await tap(page, '#back');
    await tap(page, '.see[data-slip="0013127"]');
    await expect(h.main(page)).toContainText('地磅读取');
    await h.as(page, 'boss');
    const v = await led(page, F => { F.setPrice(self.yard.today(), 18); return ['0013127', '0013128'].map(no => self.yard.voucher(F.docs().find(d => d.k === 'qg' && d.o.no === no))); });
    expect(v[0]).toContain('地磅读取');
    expect(v[1]).toContain('手工录入');
  });
  test('空车不回磅可以用预置皮重，单据标明没有实称', async ({ page }) => {
    await h.open(page);
    await h.toForm(page);
    await tap(page, '#preset');
    await tap(page, '[data-sample="磅单"]');
    await tap(page, '#dock [data-a="submit"]');
    await expect(page.locator('#calc .flag')).toContainText('没有实称');
    await h.sign(page);
    expect((await last(page)).preset).toBe(true);
  });
  for (const [g, t] of [['500', '500'], ['400', '500'], ['0', '500'], ['abc', '500'], ['500', 'abc'], ['-5', '1']]) {
    test(`毛重 ${g}、皮重 ${t} 不能提交`, async ({ page }) => {
      await h.open(page);
      const n = await led(page, F => F.tickets().length);
      await h.weigh(page, { gross: g, tare: t, stop: 'form' });
      // 皮重不是数时，按钮退回“读皮重”；其余写明还差什么
      await expect(go(page)).not.toContainText('签字');
      await page.evaluate(() => self.yard.DO.submit());
      expect(await page.evaluate(() => self.yard.app.dataset.view)).toBe('settle');
      expect(await led(page, F => F.tickets().length)).toBe(n);
    });
  }
});

test('扣杂：没填抽检人、没拍抽样照片、扣到 100% 都不能提交；这一屏没有单价', async ({ page }) => {
  await h.open(page);
  await h.weigh(page, { stop: 'form' });
  await tap(page, '[data-qc="ded"]');
  await expect(go(page)).toContainText('扣杂数');
  await fill(page, '#dv', '2');
  await expect(go(page)).toContainText('抽样照片');
  await tap(page, '[data-sample="抽样"]');
  await expect(go(page)).toContainText('签字');
  await fill(page, '#qc', '  ');
  await expect(go(page)).toContainText('抽检人');
  await fill(page, '#qc', '符德安');
  for (const v of ['0', '100', 'x', '']) { await fill(page, '#dv', v); await expect(go(page), v).toContainText('扣杂数'); }
  await fill(page, '#dv', '3');
  await expect(go(page)).toContainText('签字');
  expect(await page.locator('#form').innerText()).not.toMatch(/¥|元每斤/);
});

test.describe('磅单号', () => {
  for (const v of ['0', 'abc', '12.5', '-1', '', '1 2']) {
    test(`「${v}」拦截，下一张仍是 13127`, async ({ page }) => {
      await h.open(page);
      await h.weigh(page, { no: v, stop: 'form' });
      await expect(go(page)).toContainText('磅单号');
      await expect(go(page)).toHaveClass(/todo/);
      expect(await led(page, F => F.nextNo())).toBe(13127);
    });
  }
  test('录过的号不能再用，前面补零也算同一个；默认接着上一张', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { no: '13126', stop: 'form' });
    await expect(page.locator('#nh')).toContainText('已经录过');
    await expect(go(page)).toHaveClass(/todo/);
    await fill(page, '#no', '0013125');
    await expect(page.locator('#nh')).toContainText('已经录过');
    await fill(page, '#no', '13127');
    await tap(page, '#dock [data-a="submit"]');
    await h.sign(page);
    expect((await last(page)).no).toBe('0013127');
    await h.arrive(page, '王海');
    await h.toForm(page);
    await expect(page.locator('#no')).toHaveValue('0013128');
  });
  test('一下子跳很多要核对确认；改号以后重新确认', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { no: '13999', stop: 'form' });
    await expect(page.locator('#far')).toBeVisible();
    await expect(go(page)).toHaveClass(/todo/);
    await page.locator('#fok').check();
    await expect(go(page)).toContainText('签字');
    await fill(page, '#no', '14999');
    await expect(page.locator('#fok')).not.toBeChecked();
    await expect(go(page)).toHaveClass(/todo/);
  });
  test('跳号留下缺号，补录中间一张拆成两段；登记作废的号不能再用，撤销以后可以', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { no: '13131' });
    expect(await led(page, F => F.gaps().map(g => [g.from, g.to]))).toEqual([[13127, 13130]]);
    await h.arrive(page, '王海');
    await h.weigh(page, { no: '13128' });
    expect(await led(page, F => F.gaps().map(g => [g.from, g.to]))).toEqual([[13127, 13127], [13129, 13130]]);
    await tap(page, '#end');
    await tap(page, page.locator('#day [data-job]', { hasText: '0013127' }));
    await tap(page, page.locator('#sheet .btn.go'));
    await expect(page.locator('#sheet')).toHaveClass(/on/); // 没选原因不能登记
    await h.sheet(page, '打印错误已作废');
    await tap(page, page.locator('#sheet .btn.go'));
    expect(await led(page, F => F.gaps().length)).toBe(1);
    await tap(page, '#back');
    await h.arrive(page, '林春');
    await h.weigh(page, { no: '13127', stop: 'form' });
    await expect(page.locator('#nh')).toContainText('登记作废');
    await expect(go(page)).toHaveClass(/todo/);
    await tap(page, '#back');
    await h.sheet(page, '回首页');
    await tap(page, '#end');
    await tap(page, '[data-unvoid]');
    expect(await led(page, F => F.voided(13127))).toBe(false);
  });
});

test.describe('卖货人签字', () => {
  test('空白、点一下都不算；连续笔迹可以，签完车离场、单子进账', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { stop: 'sign' });
    await expect(page.locator('#sign')).not.toContainText(/¥|单价/);
    await dock(page);
    await expect(page.locator('#here')).toContainText('还没有签名');
    await h.dot(page);
    await dock(page);
    await expect(page.locator('#here')).toContainText('点一下不算');
    expect(await led(page, F => F.tickets(self.yard.today()).length)).toBe(6);
    await h.sign(page);
    expect((await last(page)).sig.img).toMatch(/^data:image\/png/);
    await expect(page.locator('#cnt')).toHaveText('7');
    await expect(h1(page)).toHaveText('磅上没有车');
  });
  test('不会写字的按手印拍照，单据标“没有手写签名”', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { stop: 'sign' });
    await tap(page, '#alt');
    await dock(page);
    await expect(page.locator('#serr')).toContainText('还没有手印照片');
    await tap(page, '[data-a="thumbSample"]');
    await dock(page, '确认手印');
    await expect(page.locator('#stamp')).toContainText('未手写签名');
    await dock(page, '回首页');
    const v = await led(page, F => { F.setPrice(self.yard.today(), 18); return self.yard.voucher(F.docs().find(d => d.o.no === '0013127')); });
    expect(v).toContain('没有手写签名');
  });
  test('签一半回首页，车显示待签字，回来还能接着签；提交过的重量不变', async ({ page }) => {
    await h.open(page);
    await h.weigh(page, { gross: 1700, tare: 1200, stop: 'sign' });
    await tap(page, '#back');
    await expect(h1(page)).toContainText('符明');
    await tap(page, '#dock [data-a="sign"]');
    await expect(page.locator('#sj')).toHaveText('1,000');
    await h.sign(page);
    expect((await last(page)).jin).toBe(1000);
  });
});

test.describe('到场和离场', () => {
  test('按姓名、电话后四位、地块都找得到人；没拍车货照片不能登记', async ({ page }) => {
    await h.open(page);
    await tap(page, '#dock [data-a="new"]');
    for (const [q, n] of [['林', '林春'], ['0006', '王秀英'], ['枫木', '吉文']]) { await fill(page, '#q', q); await expect(page.locator('[data-who]')).toHaveCount(1); await expect(page.locator('#who')).toContainText(n); }
    await fill(page, '#q', '没有这个人');
    await expect(page.locator('#who')).toContainText('没有找到');
    await fill(page, '#q', '');
    await tap(page, page.locator('[data-who]', { hasText: '林春' }));
    await expect(go(page)).toHaveClass(/todo/);
    await tap(page, '[data-a="carSample"]');
    await tap(page, '[data-a="register"]');
    await expect(h1(page)).toContainText('林春');
    expect(await page.evaluate(() => self.yard.onsite().length)).toBe(2);
  });
  test('填完皮重马上去填磅单号，光标不会被拉回皮重', async ({ page }) => {
    await h.open(page);
    await h.toForm(page);
    await h.tare(page);
    const r = await page.evaluate(() => new Promise(done => {
      const $ = s => document.querySelector(s);
      $('#tare').focus(); $('#no').focus();
      setTimeout(() => done(document.activeElement.id), 50);
    }));
    expect(r).toBe('no');
  });
  test('几辆车同时在场，各录各的，不会串', async ({ page }) => {
    await h.open(page);
    await h.arrive(page, '林春');
    await h.weigh(page, { gross: 1500, tare: 1200, no: '13127' });
    await dock(page, '接着办符明');
    await h.weigh(page, { gross: 1800, tare: 1210 });
    expect(await led(page, F => F.tickets().slice(0, 2).map(t => [t.name, t.no, t.jin]))).toEqual([['符明', '0013128', 1180], ['林春', '0013127', 600]]);
  });
  test('未成交离场要再确认一次，点错了可以撤销', async ({ page }) => {
    await h.open(page);
    await tap(page, '#sub [data-a="leave"]');
    await expect(page.locator('#sheet')).toContainText('未成交离场');
    await h.sheet(page, '再等等');
    await expect(h1(page)).toHaveText('符明在等过磅');
    await tap(page, '#sub [data-a="leave"]');
    await h.sheet(page, '确认离场');
    await expect(h1(page)).toHaveText('磅上没有车');
    await tap(page, '[data-a="undo"]');
    await expect(h1(page)).toHaveText('符明在等过磅');
  });
});

test.describe('照片', () => {
  const pick = async page => { await tap(page, '#dock [data-a="new"]'); await tap(page, page.locator('[data-who]', { hasText: '林春' })); };
  const shot = page => page.locator('#shot img');
  test('坏图有提示、卖货人保留，换好图（同一文件也能重选）可以登记', async ({ page }) => {
    await h.open(page);
    await pick(page);
    await page.locator('#f-car').setInputFiles(h.BROKEN);
    await expect(page.locator('#sheet')).toContainText('读不出来');
    await h.sheet(page, '知道了');
    await expect(page.locator('#gn')).toHaveText('林春');
    await expect(go(page)).toHaveClass(/todo/);
    expect(await page.locator('#f-car').evaluate(e => e.value)).toBe('');
    await page.locator('#f-car').setInputFiles(h.PNG);
    await expect(shot(page)).toBeVisible();
    await page.locator('#f-car').setInputFiles(h.BROKEN);
    await h.sheet(page, '知道了');
    await expect(shot(page)).toBeVisible();
    await tap(page, '[data-a="register"]');
    expect(await page.evaluate(() => self.yard.car().pic.slice(0, 15))).toBe('data:image/jpeg');
  });
  test('大图缩小了再存', async ({ page }) => {
    await h.open(page);
    await pick(page);
    const url = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 4000; c.height = 3000; c.getContext('2d').fillRect(0, 0, 4000, 3000); return c.toDataURL('image/jpeg', 0.5); });
    await page.locator('#f-car').setInputFiles({ name: 'big.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(url.split(',')[1], 'base64') });
    await expect(shot(page)).toBeVisible();
    expect(await shot(page).evaluate(async e => { await e.decode(); return e.naturalWidth; })).toBe(900);
  });
  test('手机竖拍（带旋转标记）的照片按正的方向保存', async ({ page }) => {
    await h.open(page);
    await pick(page);
    const url = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 200; c.getContext('2d').fillRect(0, 0, 400, 200); return c.toDataURL('image/jpeg', 0.8); });
    const jpg = Buffer.from(url.split(',')[1], 'base64');
    // APP1：Exif 方向 = 6，显示时要转 90 度
    const exif = Buffer.from('ffe1002245786966000049492a0008000000010012010300010000000600000000000000', 'hex');
    await page.locator('#f-car').setInputFiles({ name: 'rot.jpg', mimeType: 'image/jpeg', buffer: Buffer.concat([jpg.subarray(0, 2), exif, jpg.subarray(2)]) });
    await expect(shot(page)).toBeVisible();
    expect(await shot(page).evaluate(async e => { await e.decode(); return [e.naturalWidth, e.naturalHeight]; })).toEqual([200, 400]);
  });
  test('磅单、手印、回单、出库磅单、签收单的坏图也有提示', async ({ page }) => {
    await h.open(page);
    const bad = async sel => { await page.locator(sel).setInputFiles(h.BROKEN); await expect(page.locator('#sheet')).toContainText('读不出来'); await h.sheet(page, '知道了'); };
    await h.toForm(page);
    await h.tare(page);
    await bad('#f-磅单');
    await tap(page, '[data-sample="磅单"]');
    await tap(page, '#dock [data-a="submit"]');
    await tap(page, '#alt');
    await bad('#f-thumb');
    await led(page, F => { F.cutOff(); });
    for (const [k, act] of [['cash', Y => Y.ACT.pay(Y.flow.s().pays.find(b => b.st === 'open').id)], ['wh', Y => Y.ACT.load(Y.flow.s().orders[0].id)], ['sale', Y => Y.ACT.acc(Y.flow.s().ships.find(s => s.st === 'way').id)]]) {
      await h.as(page, k);
      await page.evaluate(f => (0, eval)(`(${f})`)(self.yard), act.toString());
      await h.idle(page);
      await bad('#f-photo');
    }
  });
});
