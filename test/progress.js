'use strict';
/* 성장 흐름 검증: 퀘스트 완료 · 레벨업 · 제작/강화 · 스킬 장착 · 보스 격파 */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const BASE = process.env.LIVE_URL || 'http://127.0.0.1:3114';
let srv = null;
if (!process.env.LIVE_URL) {
  const mod = require('../server.js');
  srv = (mod.server || mod).listen(3114, () => console.log('progress server 3114'));
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const EXEC = '/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell';
const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--single-process', '--no-zygote', '--disable-gpu', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server', '--mute-audio'];

(async () => {
  const b = await puppeteer.launch({ headless: true, executablePath: EXEC, args: ARGS, protocolTimeout: 300000 });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console:' + m.text()); });
  await p.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction('window.__ready===true', { timeout: 40000 });
  await p.click('#startBtn');
  await sleep(900);

  const q0 = await p.evaluate(() => ({ idx: window.__game.state.questIndex, gold: window.__game.state.gold }));
  // 숲에서 6마리 처치 → 첫 퀘스트 자동 완료
  await p.evaluate(() => window.__api.travel('forest'));
  await sleep(1500);
  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => { window.__api.gatherAll(); window.__api.killNearby(6); });
    await sleep(500);
    const prog = await p.evaluate(() => ({ idx: window.__game.state.questIndex, prog: window.__game.state.questProgress, kills: window.__game.state.kills }));
    console.log('kill round', i, JSON.stringify(prog));
    if (prog.idx > q0.idx) break;
  }
  const q1 = await p.evaluate(() => ({ idx: window.__game.state.questIndex, gold: window.__game.state.gold, pot: window.__game.state.potions.hp, exp: window.__game.state.exp, lv: window.__game.state.level }));
  console.log('after quest:', JSON.stringify(q1), 'quests done:', await p.evaluate(() => window.__game.state.questDone));

  // 제작 · 강화
  const craft = await p.evaluate(() => {
    window.__api.levelTo(10);
    window.__api.grant({ iron: 6, goblinHide: 4, stone: 5 }, 5000);
    const before = window.__game.atk;
    const c = window.__game.craft('iron');
    window.__game.equipWeapon('iron');
    const mid = window.__game.atk;
    const e = window.__game.enhance('iron');
    const after = window.__game.atk;
    return { c, e, before, mid, after, weapon: window.__game.state.weapon, owned: window.__game.state.owned, enh: window.__game.state.enh };
  });
  console.log('craft:', JSON.stringify(craft));

  // 스킬북 학습/장착/발동(마나 소모)
  const skill = await p.evaluate(() => {
    window.__api.travel('village');
    window.__api.learnSkill('frost');
    window.__api.equipSkill(1, 'frost');
    const mpBefore = window.__game.state.mp;
    window.__game.castSkill(1);
    const mpAfter = window.__game.state.mp;
    return { owned: window.__game.state.skillsOwned, eq: window.__game.state.skillsEquipped, mpBefore, mpAfter, cd: window.__game.cd.skills[1] };
  });
  console.log('skill:', JSON.stringify(skill));

  // 보스 격파
  await p.evaluate(() => { window.__api.levelTo(45); window.__api.travel('dojo'); });
  await sleep(1600);
  const boss = await p.evaluate(() => {
    window.__api.teleport(0, -13);
    let guard = 0;
    while (window.__api.bossInfo() && !window.__api.bossInfo().dead && guard++ < 80) {
      window.__game.damageMonster(window.__game.boss, 500, {});
    }
    return window.__api.bossInfo();
  });
  console.log('boss:', JSON.stringify(boss));
  await sleep(1800);
  const afterBoss = await p.evaluate(() => ({ gold: window.__game.state.gold, killed: window.__game.state.bossKilled, questIdx: window.__game.state.questIndex, mats: window.__game.state.materials }));
  console.log('after boss:', JSON.stringify(afterBoss));

  console.log('ERRORS', errs.length, errs.slice(0, 4));
  await b.close();
  if (srv) srv.close();
})();
