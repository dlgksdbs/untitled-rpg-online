'use strict';
/* 그래픽·모션 검수용 스크린샷 (구역별 카메라 · fps · 드로우콜) */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const path = require('path');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod = require('../server.js');
const srv = (mod.server || mod).listen(3121, () => console.log('shots server 3121'));
const OUT = process.env.OUT || '/workspace/screenshots-umaerpg-quality';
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
  await p.goto('http://127.0.0.1:3121/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready===true', { timeout: 60000 });
  await p.click('#startBtn');
  await sleep(1600);
  await p.evaluate(() => window.__game.ui.closeAll());

  const shots = [
    ['luna-plaza', 'luna', [0, 24], 0, Math.PI, 0.2],
    ['luna-fountain', 'luna', [0, 9], 0, Math.PI, 0.1],
    ['goblin-village', 'goblin', [0, 42], 0, Math.PI, 0.18],
    ['bluewater-bridge', 'bluewater', [0, 14], 0, Math.PI, 0.16],
    ['cave-hall', 'cave', [10, 40], 0.6, Math.PI + 0.6, 0.16],
    ['desert-pyramid', 'desert', [20, -34], 0, Math.PI, 0.12],
    ['lava-lake', 'lava', [-30, 18], 0, Math.PI, 0.16],
    ['abyss-throne', 'abyss', [0, -10], 0, Math.PI, 0.14],
    ['maple-path', 'maple', [0, 66], 0, Math.PI, 0.16],
    ['dojo-hall', 'dojo', [0, 46], 0, Math.PI, 0.14],
    ['glacier-field', 'glacier', [0, 60], 0, Math.PI, 0.16],
    ['edge-castle', 'edge', [0, 40], 0, Math.PI, 0.12],
    ['winter1-gate', 'winter1', [0, 46], 0, Math.PI, 0.12],
    ['winter3-throne', 'winter3', [0, 20], 0, Math.PI, 0.12]
  ];
  for (const [name, zone, pos, camYaw, heroYaw, pitch] of shots) {
    await p.evaluate((z, ps, cy, hy, pi) => {
      const g = window.__game;
      g.travel(z);
      setTimeout(() => {
        g.hero.position.set(ps[0], 0, ps[1]);
        g.cameraYaw = cy; g.cameraPitch = pi; g.heroYaw = hy;
        g.snapCamera();
      }, 300);
    }, zone, pos, camYaw, heroYaw, pitch);
    await sleep(1700);
    const info = await p.evaluate(() => ({ fps: window.__api.fps(), calls: window.__api.drawCalls(), tris: window.__game.renderer.info.render.triangles }));
    console.log(name, JSON.stringify(info));
    await p.screenshot({ path: path.join(OUT, name + '.png') });
  }
  console.log('ERRORS', errs.length, errs.slice(0, 5));
  await b.close();
  srv.close();
})();
