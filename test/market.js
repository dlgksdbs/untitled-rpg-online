'use strict';
/* 2인 실브라우저 거래소 검증: A 출품 → B 구매 → A 골드 입금 · B 가방 획득 */
process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const fs = require('fs');
const path = require('path');
let puppeteer;
try { puppeteer = require('puppeteer'); } catch (e) { puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer'); }
const BASE = process.env.LIVE_URL || 'http://127.0.0.1:3110';
let srv = null;
if (!process.env.LIVE_URL) {
  const mod = require('../server.js');
  srv = (mod.server || mod).listen(3110, () => console.log('market test server 3110'));
}
const OUT = '/workspace/screenshots-untitled-rpg-market';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--single-process', '--no-zygote', '--disable-gpu',
    '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server', '--mute-audio'];
  const EXEC = '/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell';

  const errors = [];
  const browsers = [];
  const boot = async (name) => {
    const browser = await puppeteer.launch({ headless: true, executablePath: EXEC, args: ARGS, protocolTimeout: 300000 });
    browsers.push(browser);
    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    page.on('pageerror', (e) => errors.push(name + ' pageerror: ' + e.message));
    await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction('window.__ready===true', { timeout: 40000 });
    await page.evaluate((n) => { document.getElementById('nameInput').value = n; }, name);
    await page.click('#startBtn');
    await sleep(900);
    return page;
  };

  const A = await boot('루나');
  const B = await boot('모카');

  // 준비: A가 철 5개, B가 골드 3000
  await A.evaluate(() => { window.__api.levelTo(12); window.__api.grant({ iron: 5, stone: 2 }, 1200); window.__api.save(); });
  await B.evaluate(() => { window.__api.levelTo(10); window.__api.grant({}, 3000); window.__api.save(); });
  await sleep(1400);

  // A: 거래소 열기
  await A.click('#btnMarket');
  await sleep(900);
  await A.screenshot({ path: path.join(OUT, '01-a-market.png') });

  // A: 철 조각 3개를 700골드에 출품 (UI 입력)
  const listed = await A.evaluate(() => {
    const cards = [...document.querySelectorAll('#modalBody .card')];
    const card = cards.find((c) => c.querySelector('[data-act="list"][data-kind="material"][data-id="iron"]'));
    if (!card) return 'no-card';
    const input = card.querySelector('.priceIn');
    input.value = '700';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    card.querySelector('[data-act="list"]').click();
    return 'clicked';
  });
  console.log('A list:', listed);
  await sleep(1600);
  const aAfterList = await A.evaluate(() => ({ gold: window.__api.state().gold, iron: window.__api.state().materials.iron || 0, mine: window.__game.market.mine.length, listings: window.__game.market.listings.length }));
  console.log('A after list:', JSON.stringify(aAfterList));
  await A.screenshot({ path: path.join(OUT, '02-a-listed.png') });

  // B: 거래소 열기 → 실시간으로 목록 확인
  await B.click('#btnMarket');
  await sleep(1200);
  const bSees = await B.evaluate(() => ({
    listings: window.__game.market.listings.length,
    text: document.querySelector('#modalBody').innerText.includes('철 조각'),
    online: window.__game.market.online.length,
    gold: window.__api.state().gold
  }));
  console.log('B sees:', JSON.stringify(bSees));
  await B.screenshot({ path: path.join(OUT, '03-b-market-listing.png') });

  // B: 구매 버튼 클릭
  const bought = await B.evaluate(() => {
    const btns = [...document.querySelectorAll('#modalBody [data-act="buy"]')].filter((b) => !b.disabled);
    if (!btns.length) return 'no-buy';
    btns[0].click();
    return 'clicked';
  });
  console.log('B buy:', bought);
  await sleep(2200);
  const bAfter = await B.evaluate(() => ({ gold: window.__api.state().gold, iron: window.__api.state().materials.iron || 0, listings: window.__game.market.listings.length }));
  const aAfter = await A.evaluate(() => ({ gold: window.__api.state().gold, iron: window.__api.state().materials.iron || 0, mine: window.__game.market.mine.length }));
  console.log('B after buy:', JSON.stringify(bAfter));
  console.log('A after buy:', JSON.stringify(aAfter));
  await B.screenshot({ path: path.join(OUT, '04-b-bought.png') });
  await A.screenshot({ path: path.join(OUT, '05-a-sold.png') });

  // 무기 거래: A가 강철대검 제작 후 출품
  await A.evaluate(() => { window.__api.grant({ iron: 5, goblinHide: 5, gold: 5000 }); window.__api.craft('iron'); window.__api.save(); });
  await sleep(1200);
  await A.evaluate(() => window.__game.refreshMarket());
  await sleep(700);
  const weaponListed = await A.evaluate(() => {
    const card = [...document.querySelectorAll('#modalBody .card')].find((c) => c.querySelector('[data-act="list"][data-kind="weapon"][data-id="iron"]'));
    if (!card) return 'no-card';
    card.querySelector('.priceIn').value = '2000';
    card.querySelector('[data-act="list"]').click();
    return 'clicked';
  });
  console.log('A weapon list:', weaponListed);
  await sleep(1600);

  await B.evaluate(() => window.__game.refreshMarket());
  await sleep(900);
  const bWeaponView = await B.evaluate(() => ({
    hasWeapon: document.querySelector('#modalBody').innerText.includes('강철대검'),
    owned: window.__api.state().owned.includes('iron')
  }));
  console.log('B sees weapon:', JSON.stringify(bWeaponView));
  await B.screenshot({ path: path.join(OUT, '06-b-weapon-listing.png') });

  const boughtWeapon = await B.evaluate(() => {
    const cards = [...document.querySelectorAll('#modalBody .card')].filter((c) => c.innerText.includes('강철대검'));
    const btn = cards[0] && cards[0].querySelector('[data-act="buy"]');
    if (!btn || btn.disabled) return 'no-buy';
    btn.click();
    return 'clicked';
  });
  console.log('B buy weapon:', boughtWeapon);
  await sleep(2000);
  const finalB = await B.evaluate(() => ({ gold: window.__api.state().gold, owned: window.__api.state().owned }));
  const finalA = await A.evaluate(() => ({ gold: window.__api.state().gold, owned: window.__api.state().owned }));
  console.log('final B:', JSON.stringify(finalB));
  console.log('final A:', JSON.stringify(finalA));
  await B.screenshot({ path: path.join(OUT, '07-b-weapon-bought.png') });

  // 서버 상태 확인
  const health = await (await fetch(BASE + '/healthz')).json();
  console.log('health:', JSON.stringify(health));
  const market = await (await fetch(BASE + '/api/market')).json();
  console.log('server listings:', market.listings.length, 'online:', market.online.length);

  console.log('ERRORS', errors.length, errors.slice(0, 4));
  for (const b of browsers) await b.close();
  if (srv) srv.close();
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
