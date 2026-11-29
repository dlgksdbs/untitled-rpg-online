process.env.LD_LIBRARY_PATH = '/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu:' + (process.env.LD_LIBRARY_PATH || '');
const puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer');
const OUT = '/workspace/screenshots-umaerpg-live-2026-11-29';
const fs = require('fs');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await puppeteer.launch({ headless: true, executablePath: '/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell', args: ['--no-sandbox','--disable-dev-shm-usage','--single-process','--no-zygote','--disable-gpu','--use-gl=swiftshader','--enable-unsafe-swiftshader','--no-proxy-server','--mute-audio'] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto('https://untitled-rpg-online-production.up.railway.app/', { waitUntil: 'domcontentloaded', timeout: 90000 });
  await p.waitForFunction('window.__ready === true', { timeout: 90000 });
  await p.click('#startBtn');
  await sleep(2600);
  await p.screenshot({ path: OUT + '/02-luna.png' });
  console.log('luna', await p.evaluate(() => ({ zone: window.__api.state().zone, calls: window.__api.drawCalls() })));
  // 시설 패널 (전당포)
  const f = await p.evaluate(() => window.__api.facilityPos().find(x => x.id === 'pawn'));
  await p.evaluate(([x,z]) => window.__api.teleport(x+0.9, z+0.9), [f.x, f.z]);
  await sleep(500);
  await p.click('#promptBtn');
  await sleep(600);
  await p.screenshot({ path: OUT + '/03-pawn.png' });
  console.log('panel', await p.evaluate(() => document.getElementById('modalTitle').textContent));
  await p.evaluate(() => window.__game.ui.closeAll());
  for (const [z, from, name] of [['goblin','luna','04-goblin'], ['desert','bluewater','05-desert'], ['dojo','maple','06-dojo'], ['winter2','winter1','07-winter2'], ['winter3','winter2','08-winter3']]) {
    await p.evaluate(([zz, ff]) => window.__api.enterFrom(zz, ff), [z, from]);
    await sleep(2600);
    await p.screenshot({ path: OUT + '/' + name + '.png' });
    console.log(z, await p.evaluate(() => ({ r: window.__game.zoneRadius, calls: window.__api.drawCalls(), boss: window.__api.bossInfo() && window.__api.bossInfo().name })));
  }
  await p.setViewport({ width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await p.evaluate(() => window.__api.enter('luna'));
  await sleep(1800);
  await p.screenshot({ path: OUT + '/09-landscape.png' });
  console.log('ERRORS', JSON.stringify(errs.slice(0, 5)));
  await b.close();
})();
