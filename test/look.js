'use strict';
/* 구역별 스크린샷 + 캐릭터 앞/뒤 모습 */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const path = require('path');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod = require('../server.js');
const srv = (mod.server || mod).listen(3115, () => console.log('shots server 3115'));
const OUT = process.env.OUT || '/workspace/screenshots-umae-look';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await puppeteer.launch({
    headless: true,
    executablePath: '/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--single-process', '--no-zygote', '--disable-gpu',
      '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server', '--mute-audio']
  });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console:' + m.text()); });
  await p.goto('http://127.0.0.1:3115/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready===true', { timeout: 40000 });
  await p.click('#startBtn');
  await sleep(1200);

  const shot = async (n) => { await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot', n); };

  await shot('village-back');
  await p.evaluate(() => window.__api.setCamera(Math.PI, 0.42));
  await sleep(500);
  await shot('village-front');

  const zones = ['forest', 'cave', 'desert', 'spring', 'dojo', 'winter'];
  for (const z of zones) {
    await p.evaluate((zz) => window.__api.travel(zz), z);
    await sleep(1800);
    await shot(z + '-back');
    await p.evaluate(() => window.__api.setCamera(window.__game.heroYaw, 0.4));
    await sleep(500);
    await shot(z + '-front');
    await p.evaluate(() => window.__api.setCamera(window.__game.heroYaw + Math.PI, 0.5));
  }
  console.log('fps', await p.evaluate(() => window.__api.fps()), 'calls', await p.evaluate(() => window.__api.drawCalls()));
  console.log('ERRORS', errs.length, errs.slice(0, 5));
  await b.close();
  srv.close();
})();
