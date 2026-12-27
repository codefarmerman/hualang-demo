const path = require('path');
const { pathToFileURL } = require('url');
const base = require('@playwright/test');
const { expect } = base;

// 每条测试结束时统一检查：页面脚本不能报错
const test = base.test.extend({
  page: async ({ page }, use) => {
    const errs = [];
    page.on('pageerror', e => errs.push(String(e)));
    await use(page);
    expect(errs, '页面脚本报错').toEqual([]);
  },
});

// 默认测仓库里的页面；DEMO_URL 可以指到线上地址或别的版本
const PAGE = process.env.DEMO_URL || pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
// 没指定时间就固定在今天 22:30：比初始数据里的车都晚，离零点又远，半夜跑测试不会碰上换日
const TODAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date());
const cst = (day, hm) => `${day}T${hm}:00+08:00`;
// 1×1 的虚构图片
const PNG = { name: 'ok.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') };
const BROKEN = { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') };
const PDF = { name: 'r.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') };

// 页面打开后会先读一次保存的演示进度；读完（或这台设备不能存）才算准备好
const ready = page => page.waitForFunction(() => document.documentElement.dataset.ready === '1' && self.yard.idle());
// 进度写完才算保存好，测试里关页面之前等一下
const saved = page => page.waitForFunction(() => document.documentElement.dataset.saving === '0');
// 第一次打开会出说明卡片；其余测试都当成“已经看过”，要测卡片本身的传 intro
const seen = page => page.addInitScript(() => { try { localStorage.setItem('yard-intro', '1'); } catch {} });
const open = async (page, at = cst(TODAY, '22:30'), motion = 'reduce', intro = false) => {
  await page.emulateMedia({ reducedMotion: motion });
  await page.clock.install({ time: new Date(at) });
  if (!intro) await seen(page);
  await page.goto(PAGE);
  await ready(page);
};
// 换屏没完成以前页面不接受点击，按钮换了用处也有半秒防误点：等它空下来、过半秒再点，和真人的节奏一样
const idle = page => page.waitForFunction(() => self.yard.idle());
const beat = page => page.clock.runFor(600);
const tap = async (page, what) => {
  await idle(page);
  await beat(page);
  await (typeof what === 'string' ? page.locator(what) : what).click();
  await idle(page);
};
const dock = (page, text) => tap(page, page.locator('#dock .btn', text ? { hasText: text } : {}).last());
const sheet = (page, text) => tap(page, page.locator('#sheet button', { hasText: text }).first());
const job = (page, text) => tap(page, page.locator('#post .job', { hasText: text }).first());
const fill = (page, sel, v) => page.locator(sel).fill(String(v));

const h1 = page => page.locator('h1');
const sub = page => page.locator('#sub');
const main = page => page.locator('#post');
const num = s => Number(String(s).replace(/[^\d.−-]/g, '').replace('−', '-'));

// 从账号里换人：k 是岗位，e 是厂（0 一厂，1 二厂）
const as = async (page, k, e = 0) => {
  for (let i = 0; i < 6 && await page.locator('#me').isHidden(); i++) {
    await tap(page, '#back');
    if (await page.locator('#sheet.on').count()) await page.locator('#sheet .btn', { hasText: /回首页|不保存/ }).click();
    await idle(page);
  }
  await tap(page, '#me');
  await tap(page, `#ents [data-ent="${e}"]`);
  await tap(page, `[data-man="${k}"]`);
};
// 账本里的数：只读，用来和画面对
const led = (page, f, arg) => page.evaluate(([src, a]) => (0, eval)(`(${src})`)(self.yard.flow, a, self.yard), [f.toString(), arg]);
const stock = page => led(page, F => ({ dry: F.stock(), green: F.green().end }));
const book = page => led(page, F => JSON.stringify(F.s()));

// 在签名框里真的画几笔；还是按下就抬起
const draw = async (page, sel = '#pad') => {
  await idle(page);
  const c = page.locator(`${sel} canvas`);
  await c.evaluate(e => e.scrollIntoView({ block: 'center' }));
  const b = await c.boundingBox();
  await page.mouse.move(b.x + 40, b.y + b.height * 0.4);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(b.x + 40 + i * 12, b.y + b.height * (i % 2 ? 0.7 : 0.35), { steps: 2 });
  await page.mouse.up();
};
const dot = async (page, sel = '#pad') => {
  const b = await page.locator(`${sel} canvas`).boundingBox();
  await page.mouse.click(b.x + 60, b.y + 30);
};

// ---- 地磅 ----
const arrive = async (page, name) => {
  await tap(page, '#dock [data-a="new"]');
  await tap(page, page.locator('[data-who]', { hasText: name }).first());
  await tap(page, '[data-a="carSample"]');
  await tap(page, '[data-a="register"]');
};
// 满车上磅 → 去卸货 → 空车回磅
const toForm = async page => {
  await tap(page, '#dock [data-a="weigh"]');
  await tap(page, '#dock [data-a="use"]');
};
const tare = async page => { await tap(page, '#dock [data-a="tare"]'); await expect(page.locator('#dock .sumup')).toBeVisible(); };
// 过磅到签字；o 里没给的就用示例值。stop：停在 form（录称重）或 sign（等签字）
const weigh = async (page, o = {}) => {
  await toForm(page);
  await tare(page);
  if (o.gross !== undefined) await fill(page, '#gross', o.gross);
  if (o.tare !== undefined) await fill(page, '#tare', o.tare);
  if (o.no !== undefined) await fill(page, '#no', o.no);
  if (o.ded) {
    await tap(page, '[data-qc="ded"]');
    await tap(page, `[data-dm="${o.ded.mode}"]`);
    await fill(page, '#dv', o.ded.v);
    await tap(page, '[data-sample="抽样"]');
  }
  await tap(page, '[data-sample="磅单"]');
  if (o.stop === 'form') return;
  await tap(page, '#dock [data-a="submit"]');
  if (o.stop === 'sign') return;
  await sign(page);
};
const sign = async page => {
  await draw(page);
  await tap(page, '#dock [data-a="signOk"]');
  await tap(page, '#dock [data-a="signHome"]');
};

// ---- 其他岗位 ----
// 收购价一天一个：厂长填一次，当天的车都按它算
const price = async (page, v) => {
  await as(page, 'boss', await page.evaluate(() => self.yard.me().ent));
  await job(page, '收购定价');
  await page.getByLabel('今天的收购价').fill(String(v));
  await dock(page, '定价');
};
// 把还没定价的日子都定上价
const priceAll = (page, v = 18) => led(page, (F, v) => { for (const d of new Set(F.unpriced().map(t => t.d))) F.setPrice(d, v); }, v);
const order = async (page, cust, items) => {
  await dock(page, '开销售单');
  await fill(page, '#f-cust', cust);
  for (const [i, [g, jin, p]] of items.entries()) {
    if (i) await tap(page, '[data-do="addRow"]'); else await tap(page, '[data-do="grade:0"]');
    await tap(page, `[data-do="setG:${i},${g}"]`);
    await fill(page, `[data-i="jin:${i}"]`, jin);
    await fill(page, `[data-i="p:${i}"]`, p);
  }
};
// 装车称重，停在能请司机签字；full 是重车公斤数
const loadUp = async (page, cust, o = {}) => {
  await job(page, cust);
  await dock(page);
  await expect(page.locator('#dock')).toContainText('称重车');
  await dock(page);
  await expect(page.locator('#f-full')).toHaveValue(/\d/);
  if (o.full) await fill(page, '#f-full', o.full);
  if (o.why) await tap(page, `[data-do="why:${o.why}"]`);
  if (o.driver !== undefined) await fill(page, '#f-driver', o.driver);
  if (o.plate !== undefined) await fill(page, '#f-plate', o.plate);
  if (o.no !== undefined) await fill(page, '#f-no', o.no);
  await tap(page, '#post [data-do="sample"]');
};
const shipOff = async page => {
  await dock(page, '请司机签字');
  await draw(page, '#dpad');
  await dock(page, '确认签字');
  await expect(h1(page)).toHaveText('可以发车了');
};

module.exports = { test, expect, PAGE, TODAY, PNG, BROKEN, PDF, cst, ready, saved, seen, open, idle, beat, tap, dock, sheet, job, fill, h1, sub, main, num, as, led, stock, book, draw, dot, arrive, toForm, tare, weigh, sign, price, priceAll, order, loadUp, shipOff };
