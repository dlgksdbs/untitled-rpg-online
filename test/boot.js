'use strict';
/* 빠른 부팅/화면 확인용 (스크린샷 1장) */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod = require('../server.js');
const srv = (mod.server || mod).listen(3105);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const b = await puppeteer.launch({
    headless: true,
    executablePath: '/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--single-process', '--no-zygote', '--disable-gpu',
      '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server', '--mute-audio']
  });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await p.goto('http://127.0.0.1:3105/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready===true || window.__bootError', { timeout: 40000 }).catch(() => {});
  console.log('ready', await p.evaluate(() => window.__ready), 'err', await p.evaluate(() => window.__bootError || null));
  await p.click('#startBtn').catch(() => {});
  await sleep(2000);
  await p.screenshot({ path: '/workspace/tmp/boot-' + Date.now() + '.png' });
  console.log('errors', errs.slice(0, 6));
  console.log('shot saved');
  await b.close();
  srv.close();
})();
