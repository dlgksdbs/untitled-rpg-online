'use strict';
/* 모든 사냥터 순회: 렌더 확인 + FPS/드로우콜 + 스크린샷 */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const path = require('path');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod = require('../server.js');
const srv = (mod.server || mod).listen(3113, () => console.log('zones server 3113'));
const OUT = '/workspace/screenshots-umaerpg-zones-2026-11-29';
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
  await p.goto('http://127.0.0.1:3113/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready===true', { timeout: 40000 });
  await p.click('#startBtn');
  await sleep(1200);
  const zones = ['luna', 'goblin', 'bluewater', 'cave', 'desert', 'lava', 'abyss', 'maple', 'dojo', 'glacier', 'edge', 'winter1', 'winter2', 'winter3'];
  for (const z of zones) {
    await p.evaluate((zz) => window.__api.travel(zz), z);
    await sleep(2400);
    const info = await p.evaluate(() => ({ fps: window.__api.fps(), calls: window.__api.drawCalls(), monsters: window.__game.monsters.length, pos: window.__game.hero.position.toArray().map((v) => Math.round(v)) }));
    console.log(z, JSON.stringify(info));
    await p.screenshot({ path: path.join(OUT, z + '.png') });
  }
  // 정면 샷: 숲에서 몬스터 무리 쪽으로 카메라
  await p.evaluate(() => window.__api.enter('goblin'));
  await sleep(1500);
  await p.evaluate(() => {
    const g = window.__game;
    const m = g.monsters.filter((x) => !x.dead).sort((a, b) => Math.hypot(a.mesh.position.x, a.mesh.position.z - 22) - Math.hypot(b.mesh.position.x, b.mesh.position.z - 22))[0];
    if (m) {
      g.hero.position.set(m.mesh.position.x, 0, m.mesh.position.z + 4);
      g.heroYaw = Math.PI;
      g.cameraYaw = 0;
      g.cameraPitch = 0.34;
    }
  });
  await sleep(900);
  await p.screenshot({ path: path.join(OUT, 'forest-close.png') });
  console.log('fps forest-close', await p.evaluate(() => window.__api.fps()));
  console.log('ERRORS', errs.length, errs.slice(0, 5));
  await b.close();
  srv.close();
})();
