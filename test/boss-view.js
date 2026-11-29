'use strict';
/* 보스 조형 검수 — 보스를 고정해 놓고 옆에서 찍는다 */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod = require('../server.js');
const srv = (mod.server || mod).listen(Number(process.env.PORT || 3181));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const OUT = process.env.OUT || '/workspace/screenshots-boss';
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await puppeteer.launch({ headless: true,
    executablePath: '/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell',
    args: ['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-proxy-server','--mute-audio'] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto('http://127.0.0.1:' + (process.env.PORT || 3181) + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready===true', { timeout: 60000 });
  await p.click('#startBtn'); await sleep(1500);
  await p.evaluate(() => { ['topbar','zoneChip','zoneBadge','questCard','minimapWrap','actions','stick','toasts','craftChip','plateLayer','dmgLayer','prompt','qualityChip','bossBar'].forEach(id => { const e = document.getElementById(id); if (e) e.style.display='none'; }); });
  for (const [z, name] of [['dojo','bloodSamurai'], ['winter1','titan'], ['winter2','incarnation'], ['winter3','cube']]) {
    await p.evaluate((zz) => window.__api.enter(zz), z);
    await sleep(2200);
    const info = await p.evaluate(() => {
      const g = window.__game;
      if (!g.boss) return null;
      g.updateBoss = function () {};
      const bp = g.boss.mesh.position.clone();
      const h = (g.boss.mesh.userData.height || 3);
      g.hero.position.set(bp.x, 0, bp.z + h * 2.2);
      g.updateCamera = function () {
        const d = h * 1.75, cy = Math.cos(0.16);
        g.camera.position.set(bp.x + Math.sin(0.45) * d * cy, h * 0.62 + Math.sin(0.16) * d, bp.z + Math.cos(0.45) * d * cy);
        g.camera.lookAt(bp.x, h * 0.5, bp.z);
        g.camera.fov = 46; g.camera.updateProjectionMatrix();
      };
      return { name: g.boss.def.name, h };
    });
    console.log(z, JSON.stringify(info));
    await sleep(700);
    await p.screenshot({ path: OUT + '/boss-' + name + '.png' });
  }
  await b.close(); srv.close();
})();
