'use strict';
/* 몬스터 머리 위 이름표(이름 + Lv + 체력바) 실브라우저 검증 · 390×844 */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const path = require('path');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const mod = require('../server.js');
const srv = (mod.server || mod).listen(3118, () => console.log('plates server 3118'));
const OUT = process.env.OUT || '/workspace/screenshots-umae-plates';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = process.env.LIVE_URL || 'http://127.0.0.1:3118';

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
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console:' + m.text()); });
  const shot = async (n) => { await p.screenshot({ path: path.join(OUT, n + '.png') }); console.log('shot', n); };

  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready===true', { timeout: 40000 });
  await p.click('#startBtn');
  await sleep(1000);
  const vm = await p.evaluate(() => ({
    all: document.querySelectorAll('#plateLayer .plate.show').length,
    self: document.querySelectorAll('#plateLayer .plate.self.show').length,
    name: (document.querySelector('#plateLayer .plate.self .pnm') || {}).textContent
  }));
  ok(vm.all === 1 && vm.self === 1, '마을: 플레이어 이름표만 표시', vm);
  await shot('01-village');

  const plates = () => p.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('#plateLayer .plate.show')) {
      const r = el.getBoundingClientRect();
      const nm = el.querySelector('.pnm').textContent;
      const lv = el.querySelector('.plv').textContent;
      const fill = el.querySelector('.php i').style.transform || '';
      const m = /scaleX\(([\d.]+)\)/.exec(fill);
      out.push({
        name: nm, lv, boss: el.classList.contains('boss'), self: el.classList.contains('self'),
        ratio: m ? parseFloat(m[1]) : 1,
        x: r.x, y: r.y, w: r.width, h: r.height,
        op: parseFloat(el.style.opacity || '1')
      });
    }
    return out;
  });

  await p.evaluate(() => window.__api.travel('forest'));
  await sleep(1600);
  await p.evaluate(() => {
    const g = window.__game;
    g.cameraYaw = 0; g.cameraPitch = 0.38;
    const list = g.monsters.filter((m) => !m.dead).slice(0, 5);
    const cx = g.hero.position.x, cz = g.hero.position.z;
    list.forEach((m, i) => {
      const a = -0.5 + i * 0.25;
      const r = 6.5 + (i % 3) * 1.1;
      m.mesh.position.set(cx + Math.sin(a) * r, 0, cz - Math.cos(a) * r);
      m.anchor.copy(m.mesh.position);
      m.state = 'idle'; m.attackCd = 99;
    });
  });
  await sleep(500);
  let list = (await plates()).filter((x) => !x.self);
  console.log('forest plates:', JSON.stringify(list.map((x) => x.name + ' ' + x.lv)));
  ok(list.length >= 3, '1구역: 몬스터 이름표 여러 개 표시', list.length);
  ok(list.every((x) => /Lv\.\d+/.test(x.lv)), '이름표에 레벨 표기');
  ok(list.some((x) => /고블린|오크/.test(x.name)), '몬스터 이름 표시', list.map((x) => x.name));
  ok(list.every((x) => x.ratio > 0 && x.ratio <= 1), '체력바 비율 0~1', list.map((x) => x.ratio));
  ok(list.every((x) => x.w > 0 && x.h > 0), '이름표 크기 유효');

  // 화면 겹침 검사
  let overlaps = 0;
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const a = list[i], c = list[j];
      if (a.x < c.x + c.w && a.x + a.w > c.x && a.y < c.y + c.h && a.y + a.h > c.y) overlaps++;
    }
  }
  ok(overlaps === 0, '이름표끼리 화면에서 겹치지 않음', overlaps);
  ok(list.every((x) => x.x > 0 && x.x + x.w < 390 && x.y > 60 && x.y + x.h < 844), '이름표가 HUD 안쪽에 머무름', list.map((x) => [Math.round(x.x), Math.round(x.y)]));
  await shot('02-forest-plates');

  // 플레이어 이름은 여전히 숨김
  const names = await p.evaluate(() => ({
    profile: document.querySelector('#profile').innerText,
    hasPlayerName: document.body.innerText.includes('한윤')
  }));
  ok(!names.hasPlayerName && /Lv\./.test(names.profile), '플레이어 이름 미표시(Lv만)', names);

  // 체력바가 피해량에 따라 줄어드는지
  const before = (await plates()).filter((x) => !x.self).map((x) => x.ratio);
  await p.evaluate(() => {
    const g = window.__game;
    const m = g.monsters.filter((x) => !x.dead).sort((a, b) =>
      Math.hypot(a.mesh.position.x - g.hero.position.x, a.mesh.position.z - g.hero.position.z) -
      Math.hypot(b.mesh.position.x - g.hero.position.x, b.mesh.position.z - g.hero.position.z))[0];
    if (m) g.damageMonster(m, Math.ceil(m.maxHp * 0.5), {});
  });
  await sleep(500);
  const after = (await plates()).filter((x) => !x.self).map((x) => x.ratio);
  ok(after.some((r) => r < 0.75) && Math.min(...after) < Math.min(...before), '피해 후 체력바 감소', { before, after });
  await shot('03-forest-hurt');

  // 처치한 몬스터의 이름표는 사라진다
  await p.evaluate(() => { window.__game.monsters.forEach((m) => { if (!m.dead) window.__game.damageMonster(m, 999999, {}); }); });
  await sleep(1500);
  const n2 = (await plates()).filter((x) => !x.self).length;
  ok(n2 === 0, '쓰러진 몬스터 이름표 제거', { n2 });

  // 보스: 단풍 무림관
  await p.evaluate(() => window.__api.travel('dojo'));
  await sleep(1800);
  await p.evaluate(() => {
    const g = window.__game;
    if (g.boss) {
      g.hero.position.set(g.boss.mesh.position.x, 0, g.boss.mesh.position.z + 22);
      g.cameraYaw = 0; g.cameraPitch = 0.34;
      g.portalLock = 5;
    }
  });
  await sleep(1200);
  const boss = (await plates()).filter((x) => x.boss);
  const selfNow = (await plates()).filter((x) => x.self).length;
  ok(selfNow === 1, '구역을 옮겨도 플레이어 이름표 유지', selfNow);
  console.log('dojo boss plates:', JSON.stringify(boss.map((x) => x.name + ' ' + x.lv)));
  ok(boss.length === 1 && /홍엽의 검성/.test(boss[0].name), '보스 머리 위 이름표(홍엽의 검성)', boss.map((x) => x.name));
  ok(boss.length === 1 && boss[0].h > 0, '보스 이름표 크기 유효');
  await shot('04-dojo-boss');

  // 원거리 컬링: 이름표가 화면을 덮지 않도록 거리 밖은 숨김
  await p.evaluate(() => window.__api.travel('forest'));
  await sleep(1600);
  const far = await p.evaluate(async () => {
    const g = window.__game;
    g.hero.position.set(0, 0, 0);
    for (const m of g.monsters) m.mesh.position.set(m.anchor.x, 0, m.anchor.z);
    for (const m of g.monsters) m.mesh.position.z -= 320;
    await new Promise((r) => setTimeout(r, 600));
    return document.querySelectorAll('#plateLayer .plate:not(.self).show').length;
  });
  ok(far === 0, '표시 거리 밖 몬스터는 이름표 숨김', far);
  await shot('05-forest-far');

  ok(errs.length === 0, '콘솔/페이지 오류 없음', errs.slice(0, 4));
  console.log('fps', await p.evaluate(() => window.__api.fps()), 'drawCalls', await p.evaluate(() => window.__api.drawCalls()));
  await b.close();
  srv.close();
  console.log(fails === 0 ? 'PLATES OK' : 'PLATES FAILED:' + fails);
  if (fails) process.exitCode = 1;
})();
