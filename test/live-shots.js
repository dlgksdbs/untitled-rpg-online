'use strict';
/* 라이브 배포본 390×844 실브라우저 검수 — 콘솔 오류 0 · 드로우콜 · 스크린샷
   URL=https://... OUT=/workspace/screenshots-live node test/live-shots.js */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const path = require('path');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const URL = process.env.URL || 'https://untitled-rpg-online-production.up.railway.app/';
const OUT = process.env.OUT || '/workspace/screenshots-live';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await puppeteer.launch({
    headless: true,
    executablePath: '/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell',
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu',
      '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server', '--mute-audio']
  });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(URL, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction('window.__ready===true', { timeout: 90000 });
  await p.click('#startBtn');
  await sleep(2000);
  const ev = (fn, a) => p.evaluate(fn, a);
  const shot = async (n) => { await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot', n); };

  await ev(() => window.__game.ui.closeAll());
  await sleep(400);
  await shot('01-luna');

  // 고블린 마을 — 몬스터·AI 모험가
  await ev(() => window.__api.enter('goblin'));
  await sleep(2200);
  await shot('02-goblin-zone');
  const roster = await ev(() => window.__api.aiRoster());
  const aiZone = roster.find((a) => a.zone && a.zone !== 'luna')?.zone;
  if (aiZone) {
    await ev((z) => window.__api.enter(z), aiZone);
    await sleep(2600);
    await ev(() => { window.__api.goAi(0, 9); window.__api.lookAi(0); });
    await sleep(1200);
    await shot('03-ai-hunt');
  }
  // 전투 — 검기·타격
  await ev(() => window.__api.enter('goblin'));
  await sleep(1800);
  await ev(() => { const g = window.__game; window.__api.gatherAll(); g.attack(); });
  await sleep(240);
  await shot('04-combat-swing');
  await sleep(600);
  await shot('05-combat-hit');

  // 마을 시설 · 거래소 · 퀘스트 UI
  await ev(() => window.__api.enter('luna'));
  await sleep(1600);
  await ev(() => window.__api.openPanel('market'));
  await sleep(900);
  await shot('06-market');
  await ev(() => window.__game.ui.closeAll());
  await ev(() => window.__api.openQuest());
  await sleep(700);
  await shot('07-quest');
  await ev(() => window.__game.ui.closeAll());

  // 보스 — 선혈의 사무라이
  await ev(() => window.__api.enter('dojo'));
  await sleep(2400);
  await ev(() => {
    const g = window.__game;
    if (!g.boss) return;
    g.updateBoss = function () {};
    const bp = g.boss.mesh.position.clone();
    const h = g.boss.mesh.userData.height || 3;
    g.hero.position.set(bp.x, 0, bp.z + h * 2.2);
    g.updateCamera = function () {
      const d = h * 1.7, cy = Math.cos(0.16);
      g.camera.position.set(bp.x + Math.sin(0.4) * d * cy, h * 0.6 + Math.sin(0.16) * d, bp.z + Math.cos(0.4) * d * cy);
      g.camera.lookAt(bp.x, h * 0.5, bp.z);
      g.camera.fov = 46; g.camera.updateProjectionMatrix();
    };
  });
  await sleep(900);
  await shot('08-boss');

  const stats = await ev(() => ({ fps: window.__api.fps(), calls: window.__api.drawCalls() }));
  console.log('fps', stats.fps, 'calls', stats.calls);
  console.log('ERRORS', errs.length, errs.slice(0, 6));
  await b.close();
})();
