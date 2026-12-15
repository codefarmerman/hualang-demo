const { defineConfig, devices } = require('@playwright/test');

// 演示页是单个静态文件，直接用 file:// 打开，不需要起服务
module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  reporter: [['list']],
  // 没有下载 Playwright 自带浏览器时，可用 PW_CHANNEL=chrome 跑本机 Chrome
  use: { locale: 'zh-CN', timezoneId: 'Asia/Shanghai', trace: 'off' },
  projects: [
    { name: 'chromium-desktop', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL, viewport: { width: 1280, height: 900 } } },
    { name: 'chromium-390', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL, viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: 'dark' } },
    { name: 'firefox-desktop', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 900 } } },
    { name: 'webkit-390', use: { ...devices['Desktop Safari'], viewport: { width: 390, height: 844 } } },
  ],
});
