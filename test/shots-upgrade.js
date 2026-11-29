'use strict';
/* 퀄리티 상향 검수용 스크린샷 — 캐릭터 · 몬스터 · AI 모험가 · 마을 · UI
   실행: node test/shots-upgrade.js   (OUT=/workspace/screenshots-... 로 저장 위치 지정) */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const path = require('path');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod = require('../server.js');
const PORT = Number(process.env.PORT || 3141);
const srv = (mod.server || mod).listen(PORT, () => console.log('shots server ' + PORT));
const OUT = process.env.OUT || '/workspace/screenshots-umaerpg-upgrade';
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
  await p.goto('http://127.0.0.1:' + PORT + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready===true', { timeout: 60000 });
  await p.click('#startBtn');
  await sleep(1600);
  await p.evaluate(() => window.__game.ui.closeAll());

  const shot = async (n) => { await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot', n); };
  const ev = (fn, a) => p.evaluate(fn, a);
  const close = async () => { await ev(() => window.__game.ui.closeAll()); await sleep(200); };

  // 1. 마을
  await shot('01-luna');

  // 2. 내 캐릭터 앞/뒤 closeup
  await ev(() => { window.__game.cameraDist = 5.2; });
  await ev(() => window.__api.setCamera(window.__game.heroYaw, 0.12));
  await sleep(600); await shot('02-hero-front');
  await ev(() => window.__api.setCamera(window.__game.heroYaw + Math.PI, 0.18));
  await sleep(600); await shot('03-hero-back');
  await ev(() => { window.__game.cameraDist = 15.5; });

  // 3. 고블린 closeup
  await ev(() => window.__api.travel('goblin'));
  await sleep(1800); await shot('04-goblin-zone');
  await ev(() => {
    const g = window.__game;
    const m = g.monsters.find((x) => !x.dead);
    if (m) {
      g.hero.position.set(m.mesh.position.x, 0, m.mesh.position.z + 3.4);
      g.snapCamera();
      g.cameraDist = 4.6;
      g.cameraYaw = 0;
      g.cameraPitch = 0.16;
      g.snapCamera();
    }
    return !!m;
  });
  await sleep(700); await shot('05-goblin-closeup');
  await ev(() => { window.__game.cameraDist = 15.5; });

  // 4. 전투 순간 (검기 · 타격 이펙트)
  await ev(() => {
    const g = window.__game;
    window.__api.gatherAll();
    g.attack();
  });
  await sleep(230); await shot('06-combat-swing');
  await sleep(500); await shot('07-combat-hit');

  // 5. AI 모험가 사냥
  await ev(() => window.__api.travel('cave'));
  await sleep(2000);
  await ev(() => window.__api.goAi(0, 7));
  await ev(() => window.__api.lookAi(0));
  await ev(() => { const g = window.__game; g.cameraDist = 7.5; g.cameraPitch = 0.2; g.snapCamera(); });
  await sleep(900); await shot('08-ai-hunt');
  await sleep(1200); await shot('09-ai-fight');
  await ev(() => { window.__game.cameraDist = 15.5; });

  // 6. 거래소 UI · 퀘스트
  await ev(() => window.__api.enter('luna', true));
  await sleep(1500);
  await ev(() => window.__api.openPanel('market'));
  await sleep(700); await shot('10-market');
  await close();
  await ev(() => window.__api.openQuest());
  await sleep(600); await shot('11-quest');
  await close();

  // 7. 보스
  for (const [z, name] of [['dojo', '12-boss-dojo'], ['winter3', '13-boss-winter'], ['abyss', '14-boss-abyss']]) {
    await ev((zz) => window.__api.enter(zz, true), z);
    await sleep(2200);
    await ev(() => { window.__api.faceAway(); window.__game.cameraPitch = 0.1; window.__game.snapCamera(); });
    await sleep(700); await shot(name);
  }

  // 8. 원경
  await ev(() => window.__api.enter('luna', true));
  await sleep(1600);
  await ev(() => { const g = window.__game; g.hero.position.set(0, 0, 30); g.cameraDist = 24; g.cameraPitch = 0.3; g.snapCamera(); });
  await sleep(800); await shot('15-landscape');

  console.log('fps', await ev(() => window.__api.fps()), 'calls', await ev(() => window.__api.drawCalls()));
  console.log('ERRORS', errs.length, errs.slice(0, 6));
  await b.close();
  srv.close();
})();
