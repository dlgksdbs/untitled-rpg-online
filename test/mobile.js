'use strict';
/* 로컬 390×844 실브라우저 검증 + 스크린샷 */
const path = require('path');
const fs = require('fs');
let puppeteer;
try { puppeteer = require('puppeteer'); }
catch (e) { puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer'); }

const EXEC = process.env.CHROME_PATH ||
  '/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell';
const ARGS = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage', '--single-process', '--no-zygote',
  '--disable-gpu', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--font-render-hinting=none',
  '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-proxy-server'];
const URL = process.env.URL || 'http://127.0.0.1:3100/';
let localServer = null;
if (!process.env.URL) {
  const mod = require('../server.js');
  localServer = (mod.server || mod).listen(3100, () => console.log('local server on 3100'));
}
const OUT = process.env.OUT || '/workspace/screenshots-untitled-rpg-2026-11-28';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
process.env.LD_LIBRARY_PATH = ['/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');

async function launch(tries = 6) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      return await puppeteer.launch({ headless: true, protocolTimeout: 300000, executablePath: EXEC, args: ARGS });
    } catch (e) { last = e; await sleep(800); }
  }
  throw last;
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await launch();
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  const shot = async (name) => {
    await page.screenshot({ path: path.join(OUT, name) });
    console.log('shot', name);
  };

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction('window.__ready === true || window.__bootError', { timeout: 60000 });
  const bootErr = await page.evaluate(() => window.__bootError || null);
  if (bootErr) { console.log('BOOT ERROR:', bootErr); }
  await sleep(600);
  await shot('01-start.png');

  await page.click('#startBtn');
  await sleep(1200);
  await shot('02-village.png');

  const s0 = await page.evaluate(() => window.__api.state());
  console.log('state', JSON.stringify({ lv: s0.level, zone: s0.zone, gold: s0.gold, hp: Math.round(s0.hp) }));

  // 길잡이 이슬에게 말 걸기
  const npc = await page.evaluate(() => window.__api.npcPos());
  console.log('npcs', JSON.stringify(npc));
  await page.evaluate(() => { const l = window.__api.npcPos().find(n => n.kind === 'luna'); window.__api.teleport(l.x + 1.2, l.z + 1.0); });
  await sleep(500);
  await page.click('#promptBtn');
  await sleep(600);
  await shot('03-quest-dialog.png');
  await page.click('#modalClose');
  await sleep(300);

  // 고블린 숲으로
  await page.evaluate(() => window.__api.travel('forest'));
  await sleep(1600);
  await shot('04-forest.png');
  console.log('monsters', (await page.evaluate(() => window.__api.monsters())).length);

  // 사냥: 몬스터 앞으로 가서 계속 공격
  for (let round = 0; round < 3; round++) {
    await page.evaluate(() => {
      const ms = window.__api.monsters().filter(m => !m.dead);
      const m = ms[0];
      if (m) window.__api.teleport(m.x, m.z + 1.7);
    });
    await sleep(200);
    for (let k = 0; k < 16; k++) { await page.evaluate(() => window.__api.attack()); await sleep(260); }
    if (round === 1) await shot('05-combat.png');
  }
  await sleep(500);
  const s1 = await page.evaluate(() => window.__api.state());
  console.log('after combat', JSON.stringify({ lv: s1.level, exp: Math.round(s1.exp), gold: s1.gold, kills: s1.kills, mats: s1.materials }));

  // 레벨업 연출 (실제 사냥으로 이미 레벨업했으면 그 화면)
  await shot('06-levelup.png');
  await page.evaluate(() => window.__api.levelTo(12));
  await sleep(600);
  await shot('06b-level12.png');

  // 재료 지급 후 강철대검 제작
  await page.evaluate(() => window.__api.grant({ iron: 8, goblinHide: 6 }, 8000));
  await page.evaluate(() => window.__api.craft('iron'));
  await sleep(400);
  await page.evaluate(() => window.__api.equip('iron'));
  await sleep(300);

  // 대장간 패널 (마을로 돌아가서)
  await page.evaluate(() => window.__api.travel('village'));
  await sleep(1200);
  await page.evaluate(() => { const p = window.__api.npcPos().find(n => n.kind === 'popo'); window.__api.teleport(p.x + 1.4, p.z + 1.2); });
  await sleep(400);
  await page.click('#promptBtn');
  await sleep(600);
  await shot('07-forge.png');
  await page.click('#modalClose');

  // 스킬 학습/장착
  await page.evaluate(() => { ['multislash', 'bloodslash'].forEach(s => window.__api.learnSkill(s)); window.__api.equipSkill(0, 'multislash'); window.__api.equipSkill(1, 'strike'); });
  await sleep(300);
  await page.click('#btnSkills');
  await sleep(500);
  await shot('08-skills.png');
  await page.click('#modalClose');

  // 보스전
  await page.evaluate(() => window.__api.travel('dojo'));
  await sleep(1700);
  await shot('09-dojo.png');
  await page.evaluate(() => window.__api.teleport(0, -14));
  await sleep(1200);
  await shot('10-boss.png');
  await page.evaluate(() => window.__api.cast(0));
  await sleep(500);
  await page.evaluate(() => window.__api.dash());
  await sleep(250);
  await shot('11-boss-telegraph.png');
  const boss = await page.evaluate(() => window.__api.bossInfo());
  console.log('boss', JSON.stringify(boss));

  // 거래소 화면
  await page.evaluate(() => window.__api.travel('village'));
  await sleep(1200);
  await page.evaluate(() => { const p = window.__api.npcPos().find(n => n.kind === 'market'); window.__api.teleport(p.x + 1.5, p.z + 1.3); });
  await sleep(500);
  await page.click('#promptBtn');
  await sleep(800);
  await shot('12-market.png');
  await page.click('#modalClose');
  await sleep(300);

  // 세이브 확인: 새로고침
  await page.evaluate(() => window.__api.save());
  await sleep(500);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true || window.__bootError', { timeout: 60000 });
  await page.click('#startBtn');
  await sleep(800);
  const s2 = await page.evaluate(() => window.__api.state());
  console.log('after reload', JSON.stringify({ lv: s2.level, zone: s2.zone, weapon: s2.weapon, gold: s2.gold }));
  await shot('14-after-reload.png');

  console.log('ERRORS', errors.length, JSON.stringify(errors.slice(0, 8)));
  await browser.close();
  if (localServer) localServer.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
