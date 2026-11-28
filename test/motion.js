'use strict';
/* 모션 검수: 대기 · 걷기(정면/측면/뒷걸음) · 3단 콤보 · 대시 · 피격 · 사망/쓰러짐을 프레임으로 남긴다 */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const path = require('path');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod = require('../server.js');
const srv = (mod.server || mod).listen(3121, () => console.log('motion server 3121'));
const OUT = process.env.OUT || '/workspace/screenshots-umae-motion';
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
  p.on('pageerror', (e) => errs.push('PE:' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('C:' + m.text()); });
  await p.goto('http://127.0.0.1:3121/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready===true', { timeout: 40000 });
  await p.click('#startBtn');
  await sleep(900);

  // 검수용: 쉬프트락을 끄고 카메라만 돌려 캐릭터 정면/측면을 본다 (게임 플레이에는 영향 없음)
  await p.evaluate(() => { window.__api.shiftLock(false); });
  const view = async (camYaw, heroYaw, pitch = 0.22) => {
    await p.evaluate((c, h, pi) => {
      __game.cameraYaw = c; __game.cameraPitch = pi;
      __api.setHeroYaw(h);
    }, camYaw, heroYaw, pitch);
    await sleep(600);
  };
  const shot = async (n) => { await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot', n); };

  // 대기 (정면)
  await view(Math.PI, Math.PI, 0.2);
  await shot('01-idle-front');
  await view(Math.PI / 2, Math.PI, 0.2);
  await shot('02-idle-side');

  // 걷기: 측면에서 다리·팔 스윙 확인 (W로 이동)
  await p.keyboard.down('w');
  await sleep(700);
  await shot('03-walk-a');
  await sleep(260);
  await shot('03-walk-b');
  await p.keyboard.up('w');
  await sleep(400);

  // 3단 콤보: 측면 고정으로 각 단계 중간 프레임
  await p.evaluate(() => { __game.combo = 2; });  // 다음 공격이 0단부터
  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => window.__game.attack());
    await sleep(110);
    await shot('04-combo' + (i + 1) + '-mid');
    await sleep(160);
    await shot('04-combo' + (i + 1) + '-end');
    await sleep(320);
  }

  // 대시
  await p.evaluate(() => window.__game.dash());
  await sleep(120);
  await shot('05-dash');
  await sleep(600);

  // 피격 (몬스터 공격을 흉내내어 hurtT 발동)
  await p.evaluate(() => { __game.hurtT = 0.3; __game.fx.hitFlash(__game.hero, 0xff8f8f, 0.16); });
  await sleep(90);
  await shot('06-hurt');
  await sleep(500);

  // 쓰러짐
  await p.evaluate(() => { __game.heroDown = 0.7; });
  await sleep(350);
  await shot('07-down');

  // 몬스터 측면: 숲 몬스터 걷기/공격
  await p.evaluate(() => { __api.shiftLock(true); __game.travel('forest'); });
  await sleep(1700);
  await p.evaluate(() => {
    const g = window.__game;
    g.cameraYaw = 0.5; g.cameraPitch = 0.3;
    const m = g.monsters.filter((x) => !x.dead).sort((a, b) =>
      Math.hypot(a.mesh.position.x - g.hero.position.x, a.mesh.position.z - g.hero.position.z) -
      Math.hypot(b.mesh.position.x - g.hero.position.x, b.mesh.position.z - g.hero.position.z))[0];
    if (m) { m.mesh.position.set(g.hero.position.x + 2.6, 0, g.hero.position.z - 2.2); m.state = 'chase'; m.attackAnim = 0.4; }
  });
  await sleep(120);
  await shot('08-monster-attack');
  await sleep(500);
  await shot('09-monster-chase');

  console.log('errs', errs.slice(0, 4));
  await b.close();
  srv.close();
  console.log('MOTION SHOTS DONE');
})();
