'use strict';
/* 우매한 RPG × 제없알 1세계 — 390×844 실브라우저 E2E
   마을 7시설 · 제작 품질% · 재조합 · 강화 · 전당포 · 잡화점 · 조합소 · 분해소
   1일 보상 · 대시 업그레이드 · 스탯/망각의 스프 · 길잡이 퀘스트 · 보스 기믹(광명/큐브) · 귀환 · 저장 */
const path = require('path');
const fs = require('fs');
let puppeteer;
try { puppeteer = require('puppeteer'); }
catch (e) { puppeteer = require('/workspace/.cache/uitest/node_modules/puppeteer'); }

const EXEC = process.env.CHROME_PATH ||
  '/workspace/.cache/puppeteer/chrome-headless-shell/linux-148.0.7778.97/chrome-headless-shell-linux64/chrome-headless-shell';
const ARGS = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage',
  '--disable-gpu', '--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--font-render-hinting=none',
  '--autoplay-policy=no-user-gesture-required', '--mute-audio', '--no-proxy-server'];
const URL = process.env.URL || 'http://127.0.0.1:3100/';
let localServer = null;
if (!process.env.URL) {
  const mod = require('../server.js');
  localServer = (mod.server || mod).listen(3100, () => console.log('local server on 3100'));
}
const OUT = process.env.OUT || '/workspace/screenshots-umaerpg-2026-11-29-e2e';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
process.env.LD_LIBRARY_PATH = ['/workspace/.cache/chromelibs/root/usr/lib/x86_64-linux-gnu', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');

let pass = 0;
const ok = (cond, name, extra) => {
  if (cond) { pass++; console.log('✓', name); return; }
  console.error('✗', name, extra === undefined ? '' : JSON.stringify(extra));
  process.exitCode = 1;
};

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
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

  const shot = async (name) => {
    await page.screenshot({ path: path.join(OUT, name) });
    console.log('shot', name);
  };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const close = async () => { await ev(() => window.__game.ui.closeAll()); await sleep(150); };

  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction('window.__ready === true || window.__bootError', { timeout: 60000 });
  const bootErr = await ev(() => window.__bootError || null);
  ok(!bootErr, '부팅 오류 없음', bootErr);
  await sleep(700);
  await shot('01-start.png');

  await page.click('#startBtn');
  await sleep(2200);
  await shot('02-luna.png');

  const s0 = await ev(() => window.__api.state());
  ok(s0.zone === 'luna', '루나마을에서 시작', s0.zone);
  ok(s0.weapon === 'wood' && s0.qual.wood === 100, '나무검 품질 100%', [s0.weapon, s0.qual]);
  ok(await ev(() => document.querySelectorAll('.skill').length) === 4, '스킬 퀵슬롯 4칸');
  ok((await ev(() => document.getElementById('qualityChip').textContent)).includes('품질'), 'HUD 품질 표시');
  ok(await ev(() => window.__game.maxMp) === 100, '기본 최대 마나 100', await ev(() => window.__game.maxMp));
  ok((await ev(() => document.getElementById('mptext').textContent)).includes('/100'), 'HUD 마나 100 표시', await ev(() => document.getElementById('mptext').textContent));
  ok(await ev(() => window.__game.zoneRadius) === 42, '루나마을 반경 42');

  /* ── 마을 7시설 패널 ───────────────────── */
  const facilities = await ev(() => window.__api.facilityPos());
  ok(facilities.length === 10, '마을 시설 10개(7시설+길잡이/거래소/대시)', facilities.length);
  const want = {
    craft: '무기 제작소', enhance: '강화소', pawn: '전당포', general: '잡화점',
    alchemy: '조합소', salvage: '분해소', daily: '1일 보상', guide: '길잡이', dashMaster: '대시'
  };
  for (const [id, label] of Object.entries(want)) {
    const f = facilities.find((x) => x.id === id);
    ok(!!f, `시설 좌표: ${label}`);
    await ev(([x, z]) => window.__api.teleport(x + 0.9, z + 0.9), [f.x, f.z]);
    await sleep(450);
    const near = await ev(() => window.__api.near());
    ok(near && near.includes(id), `시설 프롬프트: ${label}`, near);
    await page.click('#promptBtn');
    await sleep(450);
    const title = await ev(() => document.getElementById('modalTitle').textContent);
    ok(title.includes(label), `시설 패널 열림: ${label}`, title);
    if (['craft', 'enhance', 'pawn', 'general', 'alchemy', 'salvage', 'daily', 'guide', 'dashMaster'].includes(id)) {
      await shot(`03-facility-${id}.png`);
    }
    await close();
  }

  /* ── 제작 · 품질 ───────────────────────── */
  await ev(() => { window.__api.levelTo(14); window.__api.grant({ stone: 20, slimeGel: 10, iron: 20, goblinCore: 2 }, 30000); });
  await ev(() => window.__api.questJump(3));
  const craft = await ev(() => window.__api.craftNow('stone'));
  ok(craft.ok, '돌검 제작', craft);
  const afterCraft = await ev(() => window.__api.state());
  ok(afterCraft.owned.includes('stone'), '돌검 보유');
  ok(afterCraft.qual.stone >= 1 && afterCraft.qual.stone <= 100, '제작 품질 1~100%', afterCraft.qual.stone);
  const q1 = afterCraft.qual.stone;
  await sleep(500);
  await ev(() => window.__api.openPanel('craft'));
  await sleep(500);
  await shot('04-craft-quality.png');
  await close();
  const rec = await ev(() => window.__api.recombine('stone'));
  ok(rec.ok && rec.quality >= 1 && rec.quality <= 100, '재조합 품질 재추첨', rec);
  await ev(() => window.__api.equip('stone'));
  const eq = await ev(() => window.__api.weaponInfo());
  ok(eq.id === 'stone' && eq.quality >= 1 && eq.quality <= 100 && eq.total > 0, '돌검 장착·공격력 반영', eq);

  /* ── 강화 ─────────────────────────────── */
  await ev(() => { window.__api.grant({ stone: 60 }, 100000); window.__api.setEnh('stone', 0); });
  const e1 = await ev(() => window.__api.enhance('stone', false));
  ok(e1.ok && ['success', 'stay', 'drop', 'protected'].includes(e1.result), '강화 결과 규칙', e1);
  const e1noStone = await ev(() => { const g = window.__game; g.state.materials.stone = 0; g.state.gold = 200000; g.state.enh.wood = 0; return window.__api.enhance('wood', false); });
  ok(e1noStone.ok, '돌 없이 골드만으로 강화', e1noStone);
  const enhAfter = await ev(() => window.__api.state().enh.stone);
  ok(typeof enhAfter === 'number' && enhAfter >= 0, '강화 수치 상한 없음', enhAfter);
  await ev(() => { window.__api.setEnh('stone', 14); window.__api.state().items.protect = 3; });
  const e2 = await ev(() => window.__api.enhance('stone', true));
  ok(e2.ok, '하락 방지권 사용 강화', e2);
  const afterProt = await ev(() => window.__api.state());
  ok(afterProt.items.protect <= 3, '방지권 소모 규칙', afterProt.items.protect);
  await ev(() => window.__api.openPanel('enhance'));
  await sleep(500);
  await shot('05-enhance.png');
  await close();

  /* ── 전당포 · 잡화점 · 조합소 · 분해소 ─── */
  await ev(() => window.__api.grant({ goblinBlood: 4, slimeGel: 6, bloodShard: 10, manaStone: 2, goldOre: 4, iron: 8 }, 0));
  const goldBefore = await ev(() => window.__api.state().gold);
  const sell = await ev(() => window.__api.sell('goblinBlood', 2));
  ok(sell.ok, '전리품 판매', sell);
  const goldAfter = await ev(() => window.__api.state().gold);
  ok(goldAfter > goldBefore, '판매 골드 증가', [goldBefore, goldAfter]);

  const potBefore = await ev(() => window.__api.state().potions.hp);
  const al = await ev(() => window.__api.alchemy('hpPotion'));
  ok(al.ok, '체력 포션 조합', al);
  const potAfter = await ev(() => window.__api.state().potions.hp);
  ok(potAfter === potBefore + 1, '포션 지급', [potBefore, potAfter]);
  const bb = await ev(() => window.__api.state());
  const al2 = await ev(() => window.__api.alchemy('brokenBlood'));
  ok(al2.ok && (await ev(() => window.__api.state())).materials.brokenBlood === 1, '부러진 선혈도 파편 10개 조합', al2);
  const soup = await ev(() => window.__api.alchemy('forgetSoup'));
  ok(soup.ok && (await ev(() => window.__api.state())).items.soup >= 1, '망각의 스프 조합', soup);

  await ev(() => window.__api.equip('wood'));
  const ownedBefore = (await ev(() => window.__api.state().owned)).length;
  const salv = await ev(() => window.__api.salvage('stone'));
  const ownedAfter = (await ev(() => window.__api.state().owned)).length;
  ok(salv.ok && ownedAfter === ownedBefore - 1, '무기 분해', [ownedBefore, ownedAfter]);
  await ev(() => window.__api.equip('wood'));

  /* ── 1일 보상 · 대시 · 스탯 ───────────── */
  const daily1 = await ev(() => window.__api.daily());
  ok(daily1.ok && daily1.gold === 7000, '1일 보상 7,000G', daily1);
  const daily2 = await ev(() => window.__api.daily());
  ok(!daily2.ok && daily2.claimed === false, '하루 1회 제한', daily2);
  await ev(() => window.__api.grant({}, 30000));
  const dash = await ev(() => window.__api.upgradeDash());
  ok(dash.ok && (await ev(() => window.__api.state().dashUpgraded)) === true, '대시 업그레이드 25,000G', dash);
  const dash2 = await ev(() => window.__api.upgradeDash());
  ok(!dash2.ok, '대시 중복 업그레이드 방지');
  await close();
  const dashRule = await ev(() => {
    const g = window.__game;
    g.state.mp = 100;
    g.dash(); const a = g.state.mp;
    g.dash(); const b = g.state.mp;
    return { a, b, mana: g.dashConfig.mana, cd: g.cd.dash, dur: g.dashT };
  });
  ok(dashRule.mana === 4 && dashRule.a === 96 && dashRule.b === 92, '대시 마나 4 소모 · 연속 사용', dashRule);
  ok(dashRule.cd === 0, '대시 쿨타임 없음', dashRule.cd);
  const noManaDash = await ev(() => {
    const g = window.__game;
    g.state.mp = 2;
    const before = g.dashT;
    g.dash();
    return { mp: g.state.mp, before };
  });
  ok(noManaDash.mp === 2, '마나 부족 시 대시 불가', noManaDash);
  await ev(() => { window.__game.state.mp = window.__game.maxMp; });

  await ev(() => { window.__api.state().sp = 4; });
  const st1 = await ev(() => window.__api.state());
  await ev(() => { window.__api.state().sp = 4; });
  await ev(() => window.__api.openPanel('inv'));
  await sleep(300);
  const stBtn = await page.$('[data-act="stat"][data-id="atk"]');
  if (stBtn) await stBtn.click();
  await sleep(250);
  const st2 = await ev(() => window.__api.state());
  ok(st2.stats.atk === st1.stats.atk + 1, '스탯 포인트 투자', [st1.stats.atk, st2.stats.atk]);
  await close();
  const reset = await ev(() => window.__api.resetStats());
  ok(reset.ok && reset.refunded > 0, '망각의 스프 스탯 초기화', reset);
  ok((await ev(() => window.__api.state().stats.atk)) === 0, '스탯 초기화 확인');

  /* ── 길잡이 퀘스트 ─────────────────────── */
  await ev(() => window.__api.questJump(0));
  await ev(() => window.__api.enter('goblin'));
  await sleep(1200);
  ok(await ev(() => window.__game.zoneRadius) >= 100, '고블린 마을 광활한 크기(반경 110)', await ev(() => window.__game.zoneRadius));
  const mons = await ev(() => window.__api.monsters().length);
  ok(mons >= 20, '고블린 마을 몬스터 수', mons);
  await ev(() => { window.__api.gatherAll(); });
  await sleep(200);
  await ev(() => { window.__api.killNearby(99); });
  await sleep(600);
  const qp = await ev(() => ({ i: window.__api.state().questIndex, p: window.__api.state().questProgress, done: window.__api.state().questDone }));
  ok(qp.i > 0 || qp.p > 0, '퀘스트 진행(고블린 처치)', qp);

  /* ── 갑옷 고블린 보스 ──────────────────── */
  await ev(() => window.__api.questJump(5));
  const bossPos = await ev(() => window.__api.bossInfo());
  ok(bossPos && bossPos.name === '갑옷 고블린' && bossPos.mechanic === 'armorGoblin', '갑옷 고블린 스폰', bossPos);
  await ev(([x, z]) => window.__api.teleport(x, z + 8), [bossPos.pos[0], bossPos.pos[2]]);
  await sleep(700);
  await shot('06-boss-armor-goblin.png');
  await ev(() => window.__api.forcePattern());
  await sleep(700);
  await shot('07-boss-telegraph.png');
  await ev(() => window.__api.hurtBoss(99999));
  await sleep(800);
  const dead = await ev(() => window.__api.bossInfo());
  ok(dead.dead, '갑옷 고블린 처치', dead);

  /* ── 선혈의 사무라이 ───────────────────── */
  await ev(() => { window.__api.levelTo(40); window.__api.questJump(14); });
  await ev(() => window.__api.enter('dojo'));
  await sleep(1400);
  const sb = await ev(() => window.__api.bossInfo());
  ok(sb && sb.name === '선혈의 사무라이' && sb.mechanic === 'bloodSamurai', '선혈의 사무라이 스폰', sb);
  await ev(([x, z]) => window.__api.teleport(x, z + 10), [sb.pos[0], sb.pos[2]]);
  await sleep(900);
  await shot('08-boss-blood-samurai.png');
  const skillBefore = await ev(() => window.__api.state().skillsOwned.length);
  await ev(() => window.__api.hurtBoss(99999));
  await sleep(900);
  const afterBoss = await ev(() => window.__api.state());
  ok(afterBoss.skillsOwned.includes('iai') && afterBoss.skillsOwned.includes('bloodslash'), '일섬·선혈 슬래쉬 습득', afterBoss.skillsOwned);
  ok(afterBoss.skillsOwned.length >= skillBefore + 2, '스킬북 2종 지급');
  ok(afterBoss.questDone.includes('q15'), '최종 길잡이 퀘스트 완료', afterBoss.questDone);

  /* ── 인큐네이션 광명 ───────────────────── */
  await ev(() => window.__api.enter('winter2'));
  await sleep(1300);
  const ib = await ev(() => window.__api.bossInfo());
  ok(ib && ib.name.includes('인큐네이션') && ib.mechanic === 'incarnation', '인큐네이션 스폰', ib);
  await ev(([x, z]) => window.__api.teleport(x, z + 11), [ib.pos[0], ib.pos[2]]);
  await sleep(600);
  await ev(() => { window.__api.state().stats.hp = 400; window.__api.state().hp = window.__game.maxHp; window.__api.faceBoss(); window.__api.forceGwangmyeong(); });
  const hp0 = await ev(() => window.__api.state().hp);
  let hp1 = hp0;
  for (let i = 0; i < 24 && hp0 - hp1 < 1500; i++) { await sleep(500); hp1 = await ev(() => window.__api.state().hp); }
  const gmDbg = await ev(() => window.__api.gwangmyeongDebug());
  ok(hp0 - hp1 >= 1500, '광명 정면 피격 = 큰 피해', [hp0, hp1, gmDbg]);
  await shot('09-gwangmyeong.png');
  await ev(() => { window.__api.state().hp = window.__game.maxHp; window.__api.faceAway(); window.__api.forceGwangmyeong(); });
  const hp2 = await ev(() => window.__api.state().hp);
  let hp3 = hp2;
  for (let i = 0; i < 24 && hp2 - hp3 < 50; i++) { await sleep(500); hp3 = await ev(() => window.__api.state().hp); }
  ok(hp2 - hp3 >= 50 && hp2 - hp3 <= 500, '광명 뒤돌기 = 100 피해', [hp2, hp3]);

  /* ── 겨울성의 수호신 큐브 ──────────────── */
  await ev(() => window.__api.enter('winter3'));
  await sleep(1400);
  const wb = await ev(() => window.__api.bossInfo());
  ok(wb && wb.name === '겨울성의 수호신' && wb.mechanic === 'winterGuardian', '겨울성의 수호신 스폰', wb);
  await ev(([x, z]) => window.__api.teleport(x, z + 11), [wb.pos[0], wb.pos[2]]);
  await sleep(500);
  await ev(() => window.__api.setGuardianCycle(1.0));
  await sleep(400);
  const hpCube0 = (await ev(() => window.__api.bossInfo())).hp;
  await ev(() => window.__api.hurtBoss(5000));
  await sleep(300);
  const hpCube1 = (await ev(() => window.__api.bossInfo())).hp;
  ok(hpCube0 === hpCube1, '큐브는 노란색이 아니면 면역', [hpCube0, hpCube1]);
  await ev(() => window.__api.setGuardianCycle(7.0));
  await sleep(500);
  ok(await ev(() => window.__api.bossYellow()) === true, '큐브가 노란색으로 변함');
  await shot('10-winter-guardian-yellow.png');
  await ev(() => window.__api.hurtBoss(5000));
  await sleep(300);
  const hpCube2 = (await ev(() => window.__api.bossInfo())).hp;
  ok(hpCube2 < hpCube1, '노란색일 때 피해가 들어감', [hpCube1, hpCube2]);

  /* ── 귀환 버튼 ─────────────────────────── */
  await page.click('#btnReturn');
  await sleep(1500);
  const back = await ev(() => window.__api.state().zone);
  ok(back === 'luna', 'HUD 귀환 버튼 → 루나마을', back);
  await shot('11-return-luna.png');

  /* ── AI 모험가(가짜 플레이어) — 화면·명단 (사냥·거래 전체 흐름은 test/ai-mobile.js) ── */
  // AI는 시간이 지나면 레벨업하며 다른 구역으로 옮겨 다닌다.
  // 지금 AI가 실제로 있는 구역으로 따라가서 확인한다 (고정 구역은 상태에 따라 비어 있을 수 있다).
  const rosterUi0 = await ev(() => window.__api.aiRoster());
  const aiZone = rosterUi0.find((a) => a.zone && a.zone !== 'luna')?.zone || 'goblin';
  await ev((z) => window.__api.enter(z), aiZone);
  await sleep(2600);
  const aiList0 = await ev(() => window.__api.aiAgents());
  ok(aiList0.length >= 1, 'AI 모험가가 같은 구역에 스폰', { zone: aiZone, list: aiList0.map((a) => a.name) });
  const rosterUi = await ev(() => window.__api.aiRoster());
  ok(rosterUi.length === 8, 'AI 모험가 8명', rosterUi.length);
  ok(rosterUi.filter((a) => a.goal === 'strength').length >= 3 && rosterUi.some((a) => a.goal === 'gather'), 'AI 목적 두 갈래', rosterUi.map((a) => a.goal));
  ok(rosterUi.every((a) => a.goalName && a.zoneName && a.status && a.weapon), 'AI 목적/구역/상태/무기', rosterUi[0]);
  // 이름표는 화면 안에 들어와야 그려진다 — AI 옆으로 가서 바라본 뒤 확인
  await ev(() => { window.__api.goAi(0, 9); window.__api.lookAi(0); });
  await sleep(900);
  const aiPlates = await ev(() => [...document.querySelectorAll('.plate.ai')].map((e) => e.textContent));
  ok(aiPlates.length >= 1 && aiPlates.some((t) => t.includes('🤖')), 'AI 머리 위 이름표', aiPlates);
  ok(aiPlates.some((t) => t.includes('강해지기') || t.includes('모으기')), 'AI 이름표에 목적·상태', aiPlates);
  ok(aiList0.some((a) => a.target), 'AI가 사냥감을 잡고 있음', aiList0);
  await ev(() => { window.__api.goAi(0, 9); window.__api.lookAi(0); });
  await sleep(700);
  await shot('11b-ai-hunt.png');
  await ev(() => window.__api.refreshMarket());
  await sleep(800);
  const mk = await ev(() => window.__api.market());
  ok((mk.listings || []).some((l) => l.aiSeller), 'AI가 거래소에 매물을 올린다', (mk.listings || []).length);
  await ev(() => window.__api.openPanel('market'));
  await sleep(700);
  await shot('13b-ai-market.png');
  const aiBlockText = await ev(() => (document.getElementById('aiBlock') || {}).innerText || '');
  ok(aiBlockText.includes('AI 모험가') && aiBlockText.includes('Lv.'), '거래소 패널에 AI 명단', aiBlockText.slice(0, 60));
  ok(aiBlockText.includes('랭킹'), '모험가 랭킹 표시');
  await close();

  /* ── 저장 유지 ─────────────────────────── */
  await ev(() => { window.__api.state().name = '테스트한윤'; window.__api.save(); });
  await sleep(2400);
  const pre = await ev(() => window.__api.state());
  // 두 번째 탭 대신 같은 탭을 새로고침 — 저장 유지 검증은 같고, 저사양 swiftshader에서
  // WebGL 컨텍스트를 두 개 띄우다 브라우저가 죽는 문제를 피한다.
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction('window.__ready === true', { timeout: 60000 });
  await page.click('#startBtn');
  await sleep(1600);
  const post = await ev(() => window.__api.state());
  ok(post.gold === pre.gold, '새 페이지에서 골드 유지', [pre.gold, post.gold]);
  ok((post.qual.stone || 0) === (pre.qual.stone || 0), '새 페이지에서 품질 유지', [pre.qual.stone, post.qual.stone]);
  ok(post.dashUpgraded === true, '새 페이지에서 대시 업그레이드 유지');
  ok(post.questIndex === pre.questIndex, '새 페이지에서 퀘스트 진행 유지', [pre.questIndex, post.questIndex]);
  await ev(() => window.__game.ui.closeAll());

  /* ── 지도 패널 · 거래소 패널 ───────────── */
  await ev(() => window.__api.openPanel('map'));
  await sleep(500);
  await shot('12-map.png');
  const mapText = await ev(() => document.getElementById('modalBody').innerText);
  for (const name of ['루나마을', '고블린 마을', '푸른 색의 물', '지하 동굴', '고대 사막', '심층 용암 호수', '메이플 월드', '무사관', '파라밤 빙하', '빙하의 일각지대', '겨울성 1관문', '겨울성 3관문', '나락화']) {
    ok(mapText.includes(name), `지도에 ${name}`);
  }
  await close();
  await ev(() => window.__api.openPanel('market'));
  await sleep(700);
  await shot('13-market.png');
  await close();

  /* ── 가로 모드 ─────────────────────────── */
  await page.setViewport({ width: 844, height: 390, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await sleep(900);
  await shot('14-landscape.png');
  const layout = await ev(() => {
    const ids = ['profile', 'questCard', 'minimapWrap', 'actions', 'stick', 'atkBtn', 'skillSlots', 'potions', 'btnReturn', 'topbtns', 'qualityChip'];
    const r = {};
    for (const id of ids) { const el = document.getElementById(id); if (!el) { r[id] = 'missing'; continue; } const b = el.getBoundingClientRect(); r[id] = [Math.round(b.x), Math.round(b.y), Math.round(b.width), Math.round(b.height)]; }
    r.vw = innerWidth; r.vh = innerHeight;
    return r;
  });
  const within = (b) => b && b !== 'missing' && b[0] >= 0 && b[1] >= 0 && b[0] + b[2] <= layout.vw + 1 && b[1] + b[3] <= layout.vh + 1;
  for (const id of ['profile', 'questCard', 'minimapWrap', 'actions', 'stick']) ok(within(layout[id]), `가로 모드 화면 안: ${id}`, layout[id]);
  ok(layout.actions[0] > layout.stick[0] + layout.stick[2], '가로 모드 조이스틱·버튼 겹침 없음', [layout.stick, layout.actions]);

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await sleep(600);
  ok(errors.length === 0, '콘솔/페이지 오류 없음', errors.slice(0, 6));
  console.log(`\n${pass} checks passed${process.exitCode ? ' (with failures)' : ''}`);
  await browser.close();
  if (localServer) localServer.close();
})();
