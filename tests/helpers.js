const path = require('path');
const { pathToFileURL } = require('url');
const base = require('@playwright/test');
const { expect } = base;

// 每条测试结束时统一检查：页面脚本不能报错
const test = base.test.extend({ page: async ({ page }, use) => { const errs = []; page.on('pageerror', e => errs.push(String(e))); await use(page); expect(errs, '页面脚本报错').toEqual([]); } });

// 默认测仓库里的页面；DEMO_URL 可以指到线上地址或别的版本
const PAGE = process.env.DEMO_URL || pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
// 没指定时间就固定在今天 22:30：比初始数据里的车都晚，离零点又远，半夜跑测试不会碰上换日
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
// 1×1 的虚构图片
const PNG = { name: 'ok.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
const BROKEN = { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') };

// 页面打开后会先读一次保存的演示进度；读完（或这台设备不能存）才算准备好
const ready = page => page.waitForFunction(() => document.documentElement.dataset.ready === '1');
// 进度写完才算保存好，测试里关页面之前等一下
const saved = page => page.waitForFunction(() => document.documentElement.dataset.saving === '0');
const open = async (page, at = `${TODAY}T22:30:00+08:00`) => {
  await page.clock.install({ time: new Date(at) });
  const errors = [];
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(PAGE);
  await ready(page);
  return errors;
};
const num = s => Number(String(s).replace(/[,，]/g, '').replace('−', '-'));
// 一个标签下面还分几块：先点底部标签，再点这一块
const HUB = { lines: 'prod', gst: 'prod', out: 'wh', wst: 'wh', acc: 'sale', price: 'boss', fsign: 'boss', inv: 'print' };
const tab = async (page, k) => {
  await page.locator(`#tabs button[data-tab="${HUB[k] || k}"]`).click();
  if (HUB[k]) await page.locator(`#scr .wseg [data-go="${k}"]`).click();
};
// 要"再点一次"确认的地方，两次之间得隔半秒以上（防手抖连点）
const beat = page => page.clock.runFor(600);
const route = (page, v) => page.locator(`#route button[data-route="${v}"]`).click();
const act = (page, a, extra = '') => page.locator(`#scr [data-act="${a}"]${extra}`);
const scr = page => page.locator('#scr');

const kpi = async (page, label) => num(await page.locator('#scr .kpi > div', { hasText: label }).first().locator('b').innerText().then(t => t.replace(/[^\d.,−-]/g, '')));
// 虚拟青果仓还没进线的、干果仓的统货（斤）
const stock = async page => {
  await tab(page, 'prod');
  const green = await kpi(page, '虚拟青果仓（斤）');
  await tab(page, 'wst');
  return { dry: await kpi(page, '干果统货（斤）'), green };
};
// 干果仓逐批剩多少
const lots = async page => {
  await tab(page, 'wst');
  return page.locator('#scr .card', { hasText: '现有统货' }).locator('tbody tr').evaluateAll(rs => rs.map(r => [r.cells[1].textContent, Number(r.cells[3].textContent.replace(/,/g, ''))]));
};
const setVal = async (page, sel, v) => { await page.locator(sel).fill(String(v)); };

// 在签名框里真的画一笔
const draw = async page => {
  const c = page.locator('#sig');
  await c.scrollIntoViewIfNeeded();
  const b = await c.boundingBox();
  await page.mouse.move(b.x + 30, b.y + 40);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + 30 + i * 12, b.y + 40 + (i % 2 ? 45 : 5));
  await page.mouse.up();
};
const tapSig = async page => {
  const c = page.locator('#sig');
  await c.scrollIntoViewIfNeeded();
  const b = await c.boundingBox();
  await page.mouse.move(b.x + 60, b.y + 60);
  await page.mouse.down();
  await page.mouse.up();
};

const arrive = async (page, name) => {
  await tab(page, 'buy');
  await act(page, 'new').click();
  await act(page, 'seller').filter({ hasText: name }).first().click();
  await act(page, 'sample', '[data-k="车货"]').click();
  await act(page, 'arrive').click();
};
// 打开某辆在场车的称重页
const openWeigh = async (page, name) => {
  await tab(page, 'buy');
  await page.locator('#scr .card.hot', { hasText: name }).locator('[data-act="settleOf"]').click();
};
// 称重 → 提交 → 手写签字；o 里没给的就用示例值
const weigh = async (page, name, o = {}) => {
  await openWeigh(page, name);
  if (o.no !== undefined) await setVal(page, '#no', o.no);
  if (o.gross !== undefined) await setVal(page, '#gross', o.gross);
  if (o.tare !== undefined) await setVal(page, '#tare', o.tare);
  if (o.ded) {
    await act(page, 'qc', '[data-k="ded"]').click();
    await act(page, 'dedMode', `[data-k="${o.ded.mode}"]`).click();
    await setVal(page, '#ded', o.ded.v);
  }
  await act(page, 'demoSettle').click();
  if (o.stop === 'settle') return;
  await act(page, 'submit').click();
  if (o.stop === 'sign') return;
  await draw(page);
  await act(page, 'sign').click();
  await expect(page.locator('#v')).toBeVisible();
};
const price = async (page, name, v) => {
  await tab(page, 'price');
  const card = page.locator('#scr .card.hot', { hasText: name }).first();
  await card.locator('input[id^="pr-"]').fill(String(v));
  await card.locator('[data-act="price"]').click();
};
// 初始数据里林春那车签了过磅确认、等老板定价；要收工、要全部付款的测试先把它定了
const priceSeed = page => price(page, '林春', 8.6);
// 销售开单：items 是 [[等级, 斤, 单价], ...]
const sell = async (page, cust, items) => {
  await tab(page, 'sale');
  await act(page, 'soNew').click();
  await setVal(page, '#socust', cust);
  for (let i = 0; i < items.length; i++) {
    if (i) await act(page, 'soAdd').click();
    await page.locator(`#so-g-${i}`).selectOption(items[i][0]);
    await setVal(page, `#so-j-${i}`, items[i][1]);
    await setVal(page, `#so-p-${i}`, items[i][2]);
  }
};
// 干果仓装车过磅页，默认装第一张等装车的销售单
const shipForm = async (page, cust) => {
  await tab(page, 'out');
  await (cust ? page.locator('#scr .card', { hasText: cust }).locator('[data-act="ship"]') : act(page, 'ship')).first().click();
  await act(page, 'shipSample').click();
};
const signShip = async page => {
  await page.locator('#scr [data-go="osign"]').click();
  await draw(page);
  await act(page, 'osign').click();
};

module.exports = { test, beat, ready, saved, sell, PNG, BROKEN, open, num, tab, route, act, scr, kpi, stock, lots, setVal, draw, tapSig, arrive, openWeigh, weigh, price, priceSeed, shipForm, signShip, expect };
