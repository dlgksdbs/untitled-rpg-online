'use strict';
/* AI 모험가(가짜 플레이어) × 390×844 실브라우저 E2E
   · 같은 구역에 스폰 → 이동 → 실제로 몬스터를 때리고 잡는다
   · 서버가 경험치·레벨을 올리고, 이름표에 목적/레벨/상태가 보인다
   · 거래소: AI 출품을 유저가 산다 / 유저 출품을 AI가 사 간다
   실행: node test/ai-mobile.js  (npm run test:mobile 이 mobile.js 다음에 돌린다) */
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
const URL = process.env.URL || 'http://127.0.0.1:3105/';
const OUT = process.env.OUT || '/workspace/screenshots-umaerpg-2026-11-29-ai';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
process.env.LD_LIBRARY_PATH = ['/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');

let pass = 0;
const ok = (cond, name, extra) => {
  if (cond) { pass++; console.log('✓', name); return; }
  console.error('✗', name, extra === undefined ? '' : JSON.stringify(extra).slice(0, 400));
  process.exitCode = 1;
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  let localServer = null;
  if (!process.env.URL) {
    const mod = require('../server.js');
    localServer = (mod.server || mod).listen(3105, () => console.log('local server on 3105'));
  }
  const browser = await puppeteer.launch({ headless: true, executablePath: EXEC, args: ARGS, protocolTimeout: 300000 });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    // 이미 팔린 매물을 사려 할 때 서버가 404를 돌려주는 것은 실시간 경쟁의 정상 결과 (JS 오류 아님)
    if (/Failed to load resource/.test(t) && /404/.test(t)) return;
    errors.push('console: ' + t);
  });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const shot = async (name) => { await page.screenshot({ path: path.join(OUT, name) }); console.log('shot', name); };

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction('window.__ready===true || window.__bootError', { timeout: 60000 });
  ok(!(await ev(() => window.__bootError || null)), '부팅 오류 없음', await ev(() => window.__bootError || null));
  await page.click('#startBtn');
  await sleep(2200);

  /* ── 1. 명단·목적 ─────────────────────────── */
  const roster = await ev(() => window.__api.aiRoster());
  ok(roster.length === 8, 'AI 모험가 8명', roster.length);
  const goals = { strength: 0, gather: 0 };
  for (const a of roster) goals[a.goal] = (goals[a.goal] || 0) + 1;
  ok(goals.strength >= 3 && goals.gather >= 3, '목적 두 갈래(강해지기/모으기)', goals);
  ok(roster.every((a) => a.goalName && a.zoneName && a.status && a.weapon && a.weapon.name), 'AI 목적·구역·상태·무기', roster[0]);
  ok(roster.every((a) => a.level >= 1 && a.expNeed > 0), 'AI 레벨·성장치', roster.map((a) => [a.name, a.level]));

  /* ── 2. 같은 구역 스폰 · 이름표 ────────────── */
  // AI는 사냥하며 구역을 옮겨 다닌다 — AI가 있는 구역 중 몬스터 레벨이 가장 낮은 곳으로 따라간다
  const rosterZones = await ev(() => window.__api.aiRoster());
  const zonesWithAi = [...new Set(rosterZones.map((a) => a.zone).filter((z) => z && z !== 'luna'))];
  let aiZone = 'goblin', bestLv = 999;
  if (zonesWithAi.includes('goblin')) {
    // 가장 약한 몬스터(슬라임·고블린)가 있는 구역 = 처치까지 가장 빠르다
    aiZone = 'goblin';
    bestLv = 0;
  }
  for (const z of zonesWithAi.slice(0, 3)) {
    await ev((zz) => window.__api.enter(zz), z);
    await sleep(1500);
    const lv = await ev(() => Math.min(...window.__game.monsters.map((m) => m.def.hp)));
    if (lv < bestLv) { bestLv = lv; aiZone = z; }
  }
  await ev((z) => window.__api.enter(z), aiZone);
  await sleep(2600);
  const agents = await ev(() => window.__api.aiAgents());
  ok(agents.length >= 1, 'AI가 같은 구역에 스폰', agents.map((a) => a.name));
  ok(agents.every((a) => Math.abs(a.x) <= 120 && Math.abs(a.z) <= 120), 'AI가 구역 안에 있음', agents);
  const plates = await ev(() => [...document.querySelectorAll('.plate.ai')].map((e) => e.textContent));
  ok(plates.length >= 1, 'AI 머리 위 이름표', plates);
  ok(plates.some((t) => t.includes('🤖') && /Lv\.\d+/.test(t)), '이름표에 이름·레벨', plates);
  ok(plates.some((t) => t.includes('강해지기') || t.includes('모으기')), '이름표에 목적', plates);
  ok(plates.some((t) => t.includes('사냥 중') || t.includes('이동 중') || t.includes('구경')), '이름표에 상태', plates);

  /* ── 3. 실제 사냥: 이동 → 공격 → 처치 ─────── */
  await ev(() => window.__api.goAi(0, 9));
  await ev(() => window.__api.lookAi(0));
  await sleep(900);
  await shot('01-ai-hunt.png');
  const posA = await ev(() => window.__api.aiAgents());
  await sleep(5000);
  const posB = await ev(() => window.__api.aiAgents());
  const moved = posB.some((b, i) => posA[i] && Math.hypot(b.x - posA[i].x, b.z - posA[i].z) > 0.2);
  ok(moved || posB.some((b) => b.attacking), 'AI가 이동하거나 공격 자세를 취함', { posA, posB });
  let st = await ev(() => window.__api.aiStats());
  for (let i = 0; i < 12 && st.hits === 0; i++) { await sleep(1500); st = await ev(() => window.__api.aiStats()); }
  ok(st.hits > 0, 'AI가 몬스터를 실제로 때린다 (피해 팝업)', st);
  // 때린 직후에 체력이 깎여 있는지 확인 (죽고 리스폰되면 가득 차므로 그 순간에 본다)
  let hpDrained = await ev(() => window.__game.monsters.some((m) => !m.dead && m.hp < m.maxHp));
  for (let i = 0; i < 6 && !hpDrained; i++) { await sleep(700); hpDrained = await ev(() => window.__game.monsters.some((m) => !m.dead && m.hp < m.maxHp)); }
  // 소프트웨어 렌더 환경에서는 게임 시간이 느리게 흐른다 — 남은 체력을 1로 만들어 AI의 마무리 일격을 확인한다
  await ev(() => window.__api.weakenMonsters(1));
  for (let i = 0; i < 40 && st.kills === 0; i++) { await sleep(1200); st = await ev(() => window.__api.aiStats()); }
  ok(st.kills > 0, 'AI가 몬스터를 잡는다', st);
  ok(hpDrained || st.kills > 0, '몬스터 체력이 실제로 깎임', st);
  await shot('02-ai-kill.png');
  await ev(() => window.__api.lookAi(0));
  await sleep(500);
  await shot('03-ai-fight.png');

  /* ── 4. AI 출품을 유저가 구매 ──────────────── */
  await ev(() => window.__api.grant({}, 40000));
  await ev(() => window.__api.refreshMarket());
  await sleep(1400);
  const mk = await ev(() => window.__api.market());
  const aiSales = (mk.listings || []).filter((l) => l.aiSeller);
  ok(aiSales.length >= 2, 'AI가 거래소에 매물을 올린다', aiSales.length);
  ok(aiSales.every((l) => l.sellerName && l.price >= 1), 'AI 매물 판매자·가격', aiSales[0]);
  ok(aiSales.some((l) => l.item.kind === 'material') || aiSales.some((l) => l.item.kind === 'weapon'), 'AI 매물 종류', aiSales.map((l) => l.item.kind));
  await ev(() => window.__api.openPanel('market'));
  await sleep(900);
  await shot('04-market-ai.png');
  const blockText = await ev(() => (document.getElementById('aiBlock') || {}).innerText || '');
  ok(blockText.includes('AI 모험가') && blockText.includes('랭킹'), '거래소에 AI 명단·랭킹', blockText.slice(0, 80));
  ok(await ev(() => [...document.querySelectorAll('#modalBody .card .sub')].some((e) => e.textContent.includes('AI 모험가'))), '매물 카드에 AI 판매자 표기');

  const gold0 = await ev(() => window.__api.state().gold);
  // AI도 실시간으로 사 가기 때문에 방금 본 매물이 이미 팔렸을 수 있다 — 다른 매물로 몇 번 더 시도
  let boughtId = null, gold1 = gold0;
  for (let attempt = 0; attempt < 4 && gold1 >= gold0; attempt++) {
    if (attempt) { await ev(() => window.__api.refreshMarket()); await sleep(1200); }
    boughtId = await ev(() => {
      for (const c of [...document.querySelectorAll('#modalBody .card')]) {
        const btn = c.querySelector('[data-act="buy"]');
        if (!btn || btn.disabled) continue;
        if (!c.innerText.includes('AI 모험가')) continue;
        const id = btn.getAttribute('data-id');
        btn.click();
        return id;
      }
      return null;
    });
    if (!boughtId) continue;
    await sleep(1800);
    gold1 = await ev(() => window.__api.state().gold);
  }
  ok(!!boughtId, '유저가 AI 매물을 산다 (구매 버튼)', boughtId);
  const stillThere = boughtId ? await ev((id) => (window.__api.market().listings || []).some((l) => l.id === id), boughtId) : true;
  ok(!stillThere, '산 AI 매물이 사라짐');
  ok(gold1 < gold0, '구매로 골드 차감', [gold0, gold1]);
  await ev(() => window.__game.ui.closeAll());
  await sleep(200);

  /* ── 5. 유저 출품을 AI가 사 간다 ──────────── */
  const goldSell0 = await ev(() => window.__api.state().gold);
  await ev(() => window.__api.grant({ iron: 6 }, 0));
  await ev(() => window.__api.listItem('material', 'iron', 3, 240));
  await page.waitForFunction(() => {
    const t = [...document.querySelectorAll('.toast')].map((e) => e.textContent).join(' ');
    return t.includes('팔렸어요') || t.includes('출품했어요');
  }, { timeout: 30000 }).catch(() => {});
  await shot('05-listed.png');
  let goldNow = goldSell0, sold = false, soldToast = '';
  for (let i = 0; i < 40 && !sold; i++) {
    await sleep(900);
    const st = await ev(() => ({ gold: window.__api.state().gold, toast: [...document.querySelectorAll('.toast')].map((e) => e.textContent).join(' | ') }));
    goldNow = st.gold;
    if (st.toast.includes('팔렸어요')) soldToast = st.toast;
    sold = goldNow >= goldSell0 + 240;
  }
  ok(sold, '적정 가격(철 3개 240G)이면 AI가 사 간다 — 판매 골드 입금', [goldSell0, goldNow]);
  if (!soldToast) soldToast = await ev(() => [...document.querySelectorAll('.toast')].map((e) => e.textContent).join(' | '));
  ok(soldToast.includes('팔렸어요'), '판매 토스트에 AI 구매자 표시', soldToast.slice(0, 160));
  ok(await ev(() => window.__api.aiRoster().some((a) => a.bought > 0)), 'AI 구매 이력이 명단에 반영', await ev(() => window.__api.aiRoster().map((a) => a.bought)));
  await shot('06-ai-sold.png');

  /* ── 6. 성능: AI가 있어도 프레임·콜 유지 ──── */
  await ev(() => window.__api.openPanel('market'));
  await sleep(1200);
  const perf = await ev(() => ({ fps: window.__api.fps(), calls: window.__api.drawCalls(), agents: window.__game.aiAgents.length }));
  console.log('perf', perf);
  ok(perf.calls < 900, '드로우콜이 과하게 늘지 않음', perf.calls);
  await ev(() => window.__game.ui.closeAll());

  ok(errors.length === 0, '콘솔/페이지 오류 없음', errors.slice(0, 6));
  await browser.close();
  if (localServer) localServer.close();
  console.log(`\n${pass} AI browser checks passed`);
  process.exit(process.exitCode || 0);
})().catch((e) => {
  console.error('✗ ai-mobile crashed:', e && e.message ? e.message : e);
  process.exit(1);
});
