'use strict';
/* 월드 구조·걸어서 구역 이동·이름표·쉬프트락·전체화면 검증 (390×844 실브라우저) */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const path = require('path');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod = require('../server.js');
const srv = (mod.server || mod).listen(3119, () => console.log('world server 3119'));
const BASE = process.env.LIVE_URL || 'http://127.0.0.1:3119';
const OUT = process.env.OUT || '/workspace/screenshots-umae-world';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let fails = 0;
const ok = (cond, name, extra) => {
  if (cond) { console.log('✓', name); return; }
  fails++;
  console.error('✗', name, extra === undefined ? '' : JSON.stringify(extra));
};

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
  const shot = async (n) => { await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot', n); };

  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready===true || window.__bootError', { timeout: 40000 });
  ok(!(await p.evaluate(() => !!(window.__bootError))), '부트 오류 없음');
  await p.click('#startBtn');
  await sleep(1000);

  const v = await p.evaluate(() => ({
    zone: __game.state.zone, r: __game.zoneRadius,
    npcs: __game.npcs.map((n) => Math.hypot(n.mesh.position.x, n.mesh.position.z)),
    gates: __game.zonePortals, pname: document.getElementById('pname').textContent
  }));
  ok(v.zone === 'village' && v.r <= 40, '아담한 마을(반경 ' + v.r + 'm)', v);
  ok(Math.max(...v.npcs) <= 16, 'NPC가 광장 한눈에 모여 있음', v.npcs);
  ok(v.pname && v.pname.length > 0, 'HUD에 플레이어 이름 표시', v.pname);
  const selfPlate = await p.evaluate(() => {
    const el = [...document.querySelectorAll('#plateLayer .plate.self.show')][0];
    return el ? el.innerText.replace(/\n/g, ' ') : null;
  });
  ok(selfPlate && selfPlate.includes(v.pname), '플레이어 머리 위 이름표', selfPlate);
  await shot('01-village');

  // 마을 북문까지 직접 걸어가기 (W 키 = 카메라 정면)
  await p.keyboard.down('w');
  let zone = 'village';
  for (let i = 0; i < 50; i++) {
    await sleep(500);
    zone = await p.evaluate(() => __game.state.zone);
    if (zone !== 'village') break;
  }
  await p.keyboard.up('w');
  console.log('walked to', await p.evaluate(() => [__game.hero.position.x.toFixed(1), __game.hero.position.z.toFixed(1), __game.state.zone]));
  await sleep(800);
  ok(zone === 'forest', '북문을 걸어 나가 1구역 고블린 숲 진입', zone);
  await shot('02-forest-arrive');

  // 도착 지점에서 몬스터 이름표
  await p.evaluate(() => window.__api.gatherAll());
  await sleep(900);
  const list = await p.evaluate(() => [...document.querySelectorAll('#plateLayer .plate.show')].map((e) => e.innerText.replace(/\n/g, ' ')));
  ok(list.some((t) => /고블린|오크/.test(t)), '숲 몬스터 이름표', list);

  // 쉬프트락: 시점을 돌리면 캐릭터 정면도 같이 회전
  const lock = await p.evaluate(async () => {
    const g = window.__game;
    g.setCameraYaw ? g.setCameraYaw(1.1) : (g.cameraYaw = 1.1);
    g.cameraYaw = 1.1;
    await new Promise((r) => setTimeout(r, 900));
    const a = { cam: g.cameraYaw, hero: g.heroYaw, rot: g.hero.rotation.y };
    g.cameraYaw = -2.0;
    await new Promise((r) => setTimeout(r, 900));
    const b2 = { cam: g.cameraYaw, hero: g.heroYaw, rot: g.hero.rotation.y };
    return { a, b2 };
  });
  const norm = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  ok(Math.abs(norm(lock.a.hero - (lock.a.cam + Math.PI))) < 0.15, '쉬프트락: 캐릭터 정면 = 카메라 정면', lock.a);
  ok(Math.abs(norm(lock.b2.hero - (lock.b2.cam + Math.PI))) < 0.15, '시점 회전 시 캐릭터도 함께 회전', lock.b2);
  await shot('03-shiftlock');

  // 스트레이프: 시점 고정 상태로 A 키 → 정면은 유지되고 옆으로 이동
  const strafe = await p.evaluate(() => ({ x: __game.hero.position.x, z: __game.hero.position.z, yaw: __game.heroYaw }));
  await p.keyboard.down('a');
  await sleep(1400);
  await p.keyboard.up('a');
  const strafe2 = await p.evaluate(() => ({ x: __game.hero.position.x, z: __game.hero.position.z, yaw: __game.heroYaw }));
  ok(Math.hypot(strafe2.x - strafe.x, strafe2.z - strafe.z) > 1, '스트레이프 이동', strafe2);
  ok(Math.abs(norm(strafe2.yaw - strafe.yaw)) < 0.25, '이동해도 정면 유지', { a: strafe.yaw, b: strafe2.yaw });

  // 3단 콤보 모션 프레임
  await p.evaluate(() => { window.__game.cameraYaw = 0.6; window.__game.heroYaw = 0.6 + Math.PI; });
  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => window.__game.attack());
    await sleep(90);
    await shot('04-combo-' + (i + 1));
    await sleep(400);
  }

  // 숲 서쪽 동굴 문으로 걸어 들어가기
  const gateWalk = await p.evaluate(async () => {
    const g = window.__game;
    const gate = g.zonePortals.find((x) => x.to === 'cave');
    if (!gate) return { err: 'no gate' };
    const len = Math.hypot(gate.x, gate.z);
    const inx = -gate.x / len, inz = -gate.z / len;
    g.hero.position.set(gate.x + inx * 9, 0, gate.z + inz * 9);
    g.cameraYaw = Math.atan2(inx, inz);  // 문 쪽(바깥)을 바라본다
    g.portalLock = 0;
    return { gate };
  });
  await sleep(400);
  await p.keyboard.down('w');
  let zone2 = 'forest';
  for (let i = 0; i < 30; i++) {
    await sleep(400);
    zone2 = await p.evaluate(() => __game.state.zone);
    if (zone2 !== 'forest') break;
  }
  await p.keyboard.up('w');
  await sleep(900);
  ok(zone2 === 'cave', '숲에서 서쪽 동굴 문으로 걸어 2구역 진입', { zone2, gate: gateWalk });
  await shot('05-cave');

  // 전체화면 버튼
  const fsBtn = await p.evaluate(() => {
    const el = document.getElementById('btnFull');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { text: el.textContent.trim(), x: r.x, y: r.y, w: r.width, h: r.height, title: el.title };
  });
  ok(fsBtn && fsBtn.w > 0 && fsBtn.y < 60, '우측 상단 전체화면 버튼', fsBtn);
  await p.click('#btnFull');
  await sleep(600);
  const fsState = await p.evaluate(() => ({
    on: !!document.fullscreenElement || !!document.webkitFullscreenElement,
    aria: document.getElementById('btnFull').getAttribute('aria-pressed'),
    toast: document.getElementById('toasts').innerText
  }));
  console.log('fullscreen:', JSON.stringify(fsState));
  ok(fsState.aria !== null, '전체화면 버튼 상태(aria) 반영', fsState);

  // 지도 이름 변경
  const rename = await p.evaluate(async () => {
    document.getElementById('btnMap').click();
    await new Promise((r) => setTimeout(r, 300));
    const inp = document.getElementById('nameIn');
    if (!inp) return { err: 'no input' };
    inp.value = '한윤';
    document.querySelector('[data-act="rename"]').click();
    await new Promise((r) => setTimeout(r, 400));
    document.getElementById('modalClose').click();
    return { name: __game.state.name, hud: document.getElementById('pname').textContent };
  });
  ok(rename.name === '한윤' && rename.hud === '한윤', '모험가 이름 변경', rename);
  await sleep(500);
  await shot('06-renamed');

  ok(errs.length === 0, '콘솔/페이지 오류 없음', errs.slice(0, 5));
  console.log('fps', await p.evaluate(() => window.__api.fps()), 'drawCalls', await p.evaluate(() => window.__api.drawCalls()));
  await b.close();
  srv.close();
  console.log(fails === 0 ? 'WORLD OK' : 'WORLD FAILED:' + fails);
  if (fails) process.exitCode = 1;
})();
