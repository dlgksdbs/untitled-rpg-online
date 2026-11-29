'use strict';
/* AI 모험가(가짜 플레이어) · 몬스터 딜 상향 — 서버 단위 테스트 (브라우저 없이)
   · 명단·목적·성장·이동
   · 거래소: AI 출품 → 유저 구매 / 유저 출품 → AI 구매 / 비싼 매물은 안 산다
   · 몬스터·보스 공격력 상향 수치 고정 */
process.env.DATA_DIR = process.env.DATA_DIR || '/tmp/umae-ai-test-' + Date.now();
process.env.AI_TICK_MS = '3600000';   // 실시간 틱은 사실상 멈추고, 아래에서 수동으로 진행
const mod = require('../server.js');
const ai = mod.ai;
const server = (mod.server || mod).listen(3230);
const BASE = 'http://127.0.0.1:3230';

let pass = 0;
const ok = (cond, name, extra) => {
  if (cond) { pass++; return; }
  console.error('✗', name, extra === undefined ? '' : JSON.stringify(extra));
  process.exitCode = 1;
};
const api = async (p, opts) => {
  const res = await fetch(BASE + p, opts);
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
};
const post = (p, body) => api(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const rndKey = () => 't' + Math.random().toString(36).slice(2, 12);
const newSave = (name, extra = {}) => Object.assign({
  name, level: 20, exp: 0, sp: 0, gold: 50000, stats: { hp: 0, atk: 0, def: 0, mp: 0 },
  materials: {}, owned: ['wood'], qual: { wood: 100 }, enh: { wood: 0 },
  potions: { hp: 0, mp: 0 }, items: { soup: 0, protect: 0 },
  skillsOwned: ['strike', 'regen'], skillsEquipped: ['strike', 'regen', null, null],
  weapon: 'wood', zone: 'goblin', playSec: 600, questIndex: 0, kills: 0
}, extra);

(async () => {
  /* ── 0. 명단 ───────────────────────────── */
  const r0 = await api('/api/ai');
  const roster = r0.json.ai || [];
  ok(r0.json.ok && roster.length === 8, 'AI 모험가 8명', roster.length);
  ok(new Set(roster.map((a) => a.name)).size === 8, 'AI 이름 중복 없음');
  ok(roster.every((a) => a.level >= 1 && a.expNeed > 0 && a.weapon && a.weapon.name), 'AI 레벨·성장치·무기', roster[0]);
  ok(roster.filter((a) => a.goal === 'strength').length >= 3, '강해지기 목적 AI', roster.filter((a) => a.goal === 'strength').length);
  ok(roster.filter((a) => a.goal === 'gather').length >= 3, '모으기 목적 AI', roster.filter((a) => a.goal === 'gather').length);
  ok(roster.every((a) => a.goalName && a.zoneName && a.status), 'AI 목적·구역·상태 표기');
  ok(roster.filter((a) => a.zone === 'goblin').length >= 2, '초반 구역에 AI 배치', roster.map((a) => a.zone));
  const h = await api('/healthz');
  ok(h.json.ai === 8, 'healthz AI 수', h.json.ai);
  const rank0 = r0.json.ranking || [];
  ok(rank0.length >= 8 && rank0.some((r) => r.ai), 'AI 랭킹 노출', rank0.slice(0, 3));

  /* ── 1. 이동·사냥·성장 ─────────────────── */
  const before = ai.players().map((a) => ({ id: a.id, level: a.level, exp: a.exp, kills: a.kills, x: a.pos.x, z: a.pos.z }));
  for (let i = 0; i < 60; i++) ai.tick(1);
  const mid = ai.players().map((a) => ({ id: a.id, level: a.level, exp: a.exp, kills: a.kills, x: a.pos.x, z: a.pos.z }));
  ok(mid.every((a, i) => a.kills >= before[i].kills), 'AI 사냥 누적');
  ok(mid.reduce((n, a) => n + a.kills, 0) > before.reduce((n, a) => n + a.kills, 0), 'AI가 실제로 몬스터를 잡음');
  ok(mid.some((a, i) => Math.hypot(a.x - before[i].x, a.z - before[i].z) > 0.5), 'AI가 구역 안을 돌아다님');

  for (let i = 0; i < 420; i++) ai.tick(1);   // 7분 분량
  const after = ai.players().map((a) => ({ id: a.id, level: a.level, exp: a.exp, kills: a.kills }));
  const grown = after.filter((a, i) => a.level > before[i].level || a.exp > before[i].exp).length;
  ok(grown >= 3, 'AI 경험치·레벨이 계속 오름', after.map((a, i) => [before[i].level, a.level, a.exp]));
  ok(after.some((a, i) => a.level > before[i].level), 'AI 레벨업 발생', after.map((a) => a.level));
  ok(after.every((a, i) => a.level >= before[i].level), 'AI 레벨이 내려가지 않음');
  ok(ai.players().every((a) => !['luna'].includes(a.zone) || a.tripT > 0 || a.status === '루나마을 구경'), 'AI는 자기 레벨 구역에서 사냥');

  /* ── 2. AI가 거래소에 출품 ──────────────── */
  const m0 = await api('/api/market');
  const aiList = (m0.json.listings || []).filter((l) => l.aiSeller);
  ok(aiList.length >= 3, 'AI가 거래소에 매물 등록', aiList.length);
  ok(aiList.every((l) => l.price >= 1 && l.price < 1000000), 'AI 매물 가격이 정상 범위');
  ok(aiList.every((l) => ['weapon', 'material', 'skill'].includes(l.item.kind)), 'AI 매물 종류');
  ok(new Set(aiList.map((l) => l.id)).size === aiList.length, 'AI 매물 id 중복 없음');
  ok(aiList.every((l) => l.sellerName && l.aiSeller), 'AI 매물 표기');
  const aiMat = aiList.find((l) => l.item.kind === 'material');
  ok(!!aiMat, 'AI가 재료를 출품', aiList.map((l) => l.item.kind));

  /* ── 3. 유저가 AI 매물을 산다 ──────────── */
  const buyerKey = rndKey();
  await post('/api/save', { key: buyerKey, name: '사는이', save: newSave('사는이') });
  const sellerAi = ai.players().find((a) => a.name === aiMat.sellerName);
  const aiGold0 = sellerAi ? sellerAi.gold : 0;
  const bought = await post('/api/market/buy', { key: buyerKey, listingId: aiMat.id });
  ok(bought.json.ok, '유저가 AI 매물 구매', bought.json);
  ok(bought.json.wallet && (bought.json.wallet.materials[aiMat.item.id] || 0) >= aiMat.qty, '구매한 재료가 가방에 들어옴', bought.json.wallet && bought.json.wallet.materials);
  const aiGold1 = sellerAi ? sellerAi.gold : 0;
  ok(aiGold1 === aiGold0 + aiMat.price, 'AI 판매 대금이 AI 지갑으로', [aiGold0, aiGold1, aiMat.price]);
  const m1 = await api('/api/market');
  ok(!(m1.json.listings || []).some((l) => l.id === aiMat.id), '산 AI 매물은 목록에서 사라짐');

  /* ── 4. AI가 유저 매물을 산다 ───────────── */
  const sellerKey = rndKey();
  await post('/api/save', { key: sellerKey, name: '파는이', save: newSave('파는이', { materials: { iron: 12 }, gold: 1000 }) });
  const ironBefore = ai.players().reduce((n, a) => n + (a.inv.materials.iron || 0), 0);
  const listRes = await post('/api/market/list', { key: sellerKey, item: { kind: 'material', id: 'iron' }, qty: 3, price: 240 });
  ok(listRes.json.ok, '유저가 철 3개를 240G에 출품', listRes.json.error);
  const listId = listRes.json.listing.id;
  let stillThere = true, ticks = 0;
  for (let i = 0; i < 400 && stillThere; i++) {
    ai.tick(1);
    ticks++;
    // 서버 메모리를 직접 본다 (HTTP 왕복 없이)
    stillThere = mod.market.listings.some((l) => l.id === listId);
  }
  ok(!stillThere, 'AI가 유저 매물을 사 감', ticks);
  ok(ticks <= 120, '적정 가격이면 2분(게임 시간) 안에 팔림', ticks);
  const seller = await api('/api/load?key=' + sellerKey);
  ok(seller.json.save.gold === 1000 + 240, '판매 골드가 판매자에게 입금', seller.json.save.gold);
  ok(ai.players().some((a) => a.bought > 0), 'AI 구매 이력 기록', ai.players().map((a) => a.bought));
  const ironAfter = ai.players().reduce((n, a) => n + (a.inv.materials.iron || 0), 0);
  ok(ironAfter >= ironBefore + 3, '산 철이 AI 가방으로', [ironBefore, ironAfter]);

  /* ── 5. 터무니없는 가격은 사지 않는다 ────── */
  await post('/api/save', { key: sellerKey, name: '파는이', save: newSave('파는이', { materials: { iron: 5 }, gold: 1240 }) });
  const over = await post('/api/market/list', { key: sellerKey, item: { kind: 'material', id: 'iron' }, qty: 5, price: 900000 });
  ok(over.json.ok, '비싼 매물 출품', over.json.error);
  const overId = over.json.listing.id;
  for (let i = 0; i < 240; i++) ai.tick(1);
  ok(mod.market.listings.some((l) => l.id === overId), '터무니없는 가격은 AI가 사지 않음');

  /* ── 6. 몬스터·보스 공격력 상향 ─────────── */
  const fs = require('fs');
  const path = require('path');
  const tmpMjs = path.join(__dirname, '.data-ai.mjs');
  fs.copyFileSync(path.join(__dirname, '..', 'public', 'js', 'data.js'), tmpMjs);
  const D = await import('file://' + tmpMjs);
  const mon = (z, t) => {
    const zone = D.ZONE_BY_ID[z];
    return (zone.monsters || []).find((x) => x.type === t) || zone.fixed && zone.fixed.find((x) => x.type === t);
  };
  const OLD = {
    'slime:goblin': 5, 'goblin:goblin': 8, 'caveGolem:cave': 18, 'sandSlime:desert': 30,
    'mummy:desert': 40, 'pyramidGuardian:desert': 55, 'lavaGolem:lava': 78, 'magmaBlaster:lava': 86,
    'samurai:maple': 98, 'samurai:dojo': 130, 'snowman:glacier': 160, 'yeti:edge': 210, 'abyssBat:abyss': 300
  };
  for (const [key, old] of Object.entries(OLD)) {
    const [type, zone] = key.split(':');
    const def = mon(zone, type);
    ok(def && def.atk > old, `몬스터 공격력 상향: ${def ? def.name : type}`, def && [old, def.atk]);
  }
  ok(mon('goblin', 'slime').atk <= 9 && mon('goblin', 'goblin').atk <= 13, 'Lv.1 구간 고블린·슬라임은 한 방에 죽지 않게', [mon('goblin', 'slime').atk, mon('goblin', 'goblin').atk]);
  const boss = (z) => D.ZONE_BY_ID[z].boss;
  ok(boss('goblin').atk > 16 && boss('dojo').atk > 210 && boss('winter3').atk > 380 && boss('abyss').atk > 360, '보스 공격력 상향',
    [boss('goblin').atk, boss('dojo').atk, boss('winter3').atk, boss('abyss').atk]);
  ok(boss('winter3').atk <= 560, '최종보스 딜이 즉사 일변도로 치솟지 않음', boss('winter3').atk);

  /* ── 7. 서버 재시작 후에도 성장 유지 (파일 저장) ── */
  await new Promise((r) => setTimeout(r, 3400));   // 디바운스 저장
  const file = path.join(process.env.DATA_DIR, 'ai.json');
  ok(fs.existsSync(file), 'AI 성장이 파일로 저장됨');
  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  ok(saved.players && saved.players.length === 8 && saved.players.some((p) => p.level >= 3), '저장된 AI 레벨', saved.players && saved.players.map((p) => p.level));

  server.close();
  console.log(`\n${pass} AI checks passed`);
  process.exit(process.exitCode || 0);
})().catch((e) => {
  console.error('✗ ai test crashed:', e);
  process.exit(1);
});
