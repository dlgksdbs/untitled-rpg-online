'use strict';
/* 캐릭터·몬스터 조형 검수용 뷰어 — HUD를 숨기고 360° 에서 찍는다
   node test/model-view.js  (OUT=... TARGET=hero|goblin|slime|...) */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const path = require('path');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod = require('../server.js');
const PORT = Number(process.env.PORT || 3151);
const srv = (mod.server || mod).listen(PORT, () => console.log('view server ' + PORT));
const OUT = process.env.OUT || '/workspace/screenshots-model';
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
  await sleep(1400);
  const ev = (fn, a) => p.evaluate(fn, a);
  await ev(() => {
    const ids = ['topbar', 'zoneChip', 'zoneBadge', 'questCard', 'minimapWrap', 'actions', 'stick',
      'toasts', 'craftChip', 'plateLayer', 'dmgLayer', 'prompt', 'qualityChip', 'vignette', 'bossBar'];
    ids.forEach((id) => { const e = document.getElementById(id); if (e) e.style.display = 'none'; });
    window.__game.ui.closeAll();
  });
  const shot = async (n) => { await p.screenshot({ path: path.join(OUT, n + '.png') }); };

  // 원하는 대상 주위를 도는 카메라
  const view = async (targetFn, dist, pitch, yaw, height) => {
    await ev((cfg) => {
      const g = window.__game;
      const T = cfg.target || 'hero';
      const getP = () => {
        if (T === 'hero') return g.hero.position;
        if (T === 'boss') return g.boss ? g.boss.mesh.position : g.hero.position;
        const m = g.monsters.find((x) => !x.dead && (x.def.type === T || x.kind === T));
        return m ? m.mesh.position : g.hero.position;
      };
      g.updateCamera = function () {
        const t = getP();
        const cy = Math.cos(cfg.pitch);
        g.camera.position.set(t.x + Math.sin(cfg.yaw) * cfg.dist * cy, t.y + cfg.height + Math.sin(cfg.pitch) * cfg.dist, t.z + Math.cos(cfg.yaw) * cfg.dist * cy);
        g.camera.lookAt(t.x, t.y + cfg.height, t.z);
        g.camera.fov = 42;
        g.camera.updateProjectionMatrix();
      };
    }, { target: targetFn, dist, pitch, yaw, height });
    await sleep(260);
  };

  // 1) 내 캐릭터 4방향
  await ev(() => { window.__api.setWalking(0); });
  for (const [name, yaw] of [['hero-front', 0], ['hero-q', 0.9], ['hero-side', Math.PI / 2], ['hero-back', Math.PI]]) {
    await view('hero', 4.6, 0.12, yaw, 1.0);
    await shot(name);
  }

  // 2) 몬스터들 — 각 구역에서 한 마리씩 옆에 세우고 찍는다
  const kinds = process.env.KINDS ? process.env.KINDS.split(',') : [
    'goblin', 'slime', 'caveGolem', 'mummy', 'pyramidGuardian', 'samurai', 'yeti', 'snowman',
    'abyssGuardian', 'abyssBat', 'magmaBlaster', 'armorGoblin'
  ];
  const zoneOf = {
    goblin: 'goblin', slime: 'goblin', armorGoblin: 'goblin', caveGolem: 'cave',
    mummy: 'desert', pyramidGuardian: 'desert', samurai: 'maple', yeti: 'edge',
    snowman: 'glacier', abyssGuardian: 'abyss', abyssBat: 'abyss', magmaBlaster: 'lava'
  };
  for (const k of kinds) {
    await ev((z) => window.__api.enter(z, true), zoneOf[k] || 'goblin');
    await sleep(1500);
    const found = await ev((kk) => {
      const g = window.__game;
      const m = g.monsters.find((x) => !x.dead && (x.def.type === kk || x.kind === kk));
      if (!m) return false;
      g.hero.position.set(m.mesh.position.x, 0, m.mesh.position.z + 6);
      g.snapCamera();
      return true;
    }, k);
    if (!found) { console.log('missing', k); continue; }
    await view(k, 6.4, 0.18, 0.5, 1.15);
    await shot('mon-' + k);
    await view(k, 6.4, 0.18, Math.PI, 1.15);
    await shot('mon-' + k + '-back');
  }

  // 3) 보스
  for (const [z, name] of [['dojo', 'boss-bloodSamurai'], ['winter1', 'boss-titanArmorLord'], ['winter2', 'boss-incarnation'], ['winter3', 'boss-winterGuardian']]) {
    await ev((zz) => window.__api.enter(zz, true), z);
    await sleep(1800);
    await view('boss', 8.5, 0.2, 0.6, 1.8);
    await shot(name);
  }

  console.log('calls', await ev(() => window.__api.drawCalls()), 'ERRORS', errs.length, errs.slice(0, 8));
  await b.close();
  srv.close();
})();
