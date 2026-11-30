'use strict';

/**
 * 우매한 RPG — 힐링 3D 웹 액션 RPG 서버
 * - 정적 파일 서빙 + /healthz
 * - 키 기반 캐릭터 저장(/api/save, /api/load)
 * - 실시간 거래소(/api/market/*) + WebSocket(/ws) 접속자·거래 동기화
 */

const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const SAVE_FILE = path.join(DATA_DIR, 'saves.json');
const MARKET_FILE = path.join(DATA_DIR, 'market.json');

app.use(express.json({ limit: '512kb' }));

/* ── 저장 데이터 ─────────────────────────────── */
let saves = readJson(SAVE_FILE, {});
let market = readJson(MARKET_FILE, { listings: [], nextId: 1 });
if (!Array.isArray(market.listings)) market.listings = [];
if (!market.nextId) market.nextId = 1;


function readJson(file, fallback) {
  try {
    const obj = JSON.parse(fs.readFileSync(file, 'utf8'));
    return obj && typeof obj === 'object' ? obj : fallback;
  } catch (e) { return fallback; }
}

let saveTimer = null;
let marketTimer = null;
function persistSoon(which = 'save') {
  if (which === 'save') {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(SAVE_FILE, JSON.stringify(saves)); }
      catch (e) { console.error('[save] persist failed:', e.message); }
    }, 400);
  } else {
    if (marketTimer) return;
    marketTimer = setTimeout(() => {
      marketTimer = null;
      try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(MARKET_FILE, JSON.stringify(market)); }
      catch (e) { console.error('[market] persist failed:', e.message); }
    }, 400);
  }
}

const keyOk = (k) => typeof k === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(k) && !k.startsWith('ai_');

/* ── 거래 가능한 아이템 목록 ───────────────────── */
const WEAPONS = ['wood', 'stone', 'iron', 'steel', 'oath', 'desert', 'mummySlayer', 'golemBreaker', 'magma', 'katana', 'blood', 'frost', 'winterguard'];
const MATERIALS = [
  'goblinBlood', 'slimeGel', 'goblinHide', 'goblinCore', 'stone', 'iron', 'goldOre', 'diamond', 'golemCore',
  'sand', 'sandCore', 'mummyWrap', 'lavaRock', 'manaStone', 'katanaLeather', 'bloodShard', 'brokenBlood',
  'frostCrystal', 'snowball', 'yetiFur', 'hardSkin', 'brightCrystal', 'warmCold',
  'primordialElectric', 'primordialLight', 'primordialOre', 'primordialStone', 'ash'
];
const SKILLS = ['strike', 'regen', 'multislash', 'harden', 'sandstorm', 'iai', 'bloodslash', 'rubberSkin', 'destructionBeam', 'gwangmyeong'];
// 이전 버전 아이템이 남은 출품은 정리 (없는 id는 거래 불가)
market.listings = market.listings.filter((l) => l && l.item && (
  (l.item.kind === 'weapon' && WEAPONS.includes(l.item.id)) ||
  (l.item.kind === 'skill' && SKILLS.includes(l.item.id)) ||
  (l.item.kind === 'material' && MATERIALS.includes(l.item.id))
));

function newSave() {
  return {
    name: '이름없는 모험가', level: 1, exp: 0, sp: 0, gold: 150,
    stats: { hp: 0, atk: 0, def: 0, mp: 0 },
    materials: {}, owned: ['wood'], qual: { wood: 100 }, enh: { wood: 0 },
    potions: { hp: 3, mp: 2 }, items: { soup: 0, protect: 1 },
    skillsOwned: ['strike', 'regen'], skillsEquipped: ['strike', 'regen', null, null],
    weapon: 'wood', zone: 'luna', playSec: 0, questIndex: 0, questProgress: 0,
    questDone: [], bossKilled: {}, kills: 0, sellCount: 0,
    dashUpgraded: false, daily: '', crafting: null, version: 3
  };
}

function recOf(key) {
  if (!saves[key]) {
    saves[key] = { key, name: '이름없는 모험가', level: 1, zone: 'village', playSec: 0, save: newSave(), updatedAt: Date.now(), createdAt: Date.now() };
  }
  if (!saves[key].save) saves[key].save = newSave();
  return saves[key];
}

function walletOf(key) {
  const rec = recOf(key);
  const s = rec.save;
  return {
    gold: s.gold || 0,
    materials: s.materials || {},
    owned: s.owned || ['wood'],
    qual: s.qual || {},
    enh: s.enh || {},
    potions: s.potions || { hp: 0, mp: 0 },
    items: s.items || { soup: 0, protect: 0 },
    skillsOwned: s.skillsOwned || ['strike', 'regen'],
    skillsEquipped: s.skillsEquipped || ['strike', 'regen', null, null],
    weapon: s.weapon || 'wood'
  };
}

const ITEM_NAMES = {
  weapon: {
    wood: '나무검', stone: '돌검', iron: '철검', steel: '강철대검', oath: '맹세의 검',
    desert: '데저트의 전설', mummySlayer: '미라 학살자', golemBreaker: '골렘 파괴자', magma: '마그마 대검',
    katana: '카타나', blood: '선혈도', frost: '냉기의 검', winterguard: '겨울성의 재보'
  },
  material: {
    goblinBlood: '고블린의 피', slimeGel: '슬라임 점액', goblinHide: '고블린 가죽', goblinCore: '고블린 코어',
    stone: '돌', iron: '철', goldOre: '금', diamond: '다이아', golemCore: '골렘 핵',
    sand: '모래', sandCore: '사막 모래핵', mummyWrap: '미라 붕대', lavaRock: '용암석', manaStone: '마나석',
    katanaLeather: '카타나 가죽', bloodShard: '부러진 선혈도 파편', brokenBlood: '부러진 선혈도',
    frostCrystal: '냉기 결정', snowball: '눈덩이', yetiFur: '예티 가죽',
    hardSkin: '딱딱한 피부', brightCrystal: '눈부신 결정', warmCold: '따스한 냉기',
    primordialElectric: '태초의 전기', primordialLight: '태초의 빛', primordialOre: '태초의 광물',
    primordialStone: '태초의 암석', ash: '재'
  },
  skill: {
    strike: '강타 스킬북', regen: '재생 스킬북', multislash: '연속베기 스킬북', harden: '경질화 스킬북',
    sandstorm: '샌드스톰 스킬북', iai: '일섬 스킬북', bloodslash: '선혈 슬래쉬 스킬북',
    rubberSkin: '고무 피부 스킬북', destructionBeam: '파괴광선 스킬북', gwangmyeong: '광명 스킬북'
  }
};

function itemLabel(item) {
  const table = ITEM_NAMES[item.kind] || {};
  const base = table[item.id] || item.id;
  if (item.kind === 'weapon' && item.quality) {
    return `${base} (품질 ${Math.round(item.quality)}%${item.enh ? ' +' + item.enh : ''})`;
  }
  return base;
}

function takeItem(save, kind, id, qty = 1) {
  if (kind === 'weapon') {
    if (!Array.isArray(save.owned) || !save.owned.includes(id)) return false;
    save.owned = save.owned.filter((w) => w !== id);
    if (save.qual) delete save.qual[id];
    if (save.enh) delete save.enh[id];
    if (save.weapon === id) save.weapon = 'wood';
    return true;
  }
  if (kind === 'skill') {
    if (!Array.isArray(save.skillsOwned) || !save.skillsOwned.includes(id)) return false;
    save.skillsOwned = save.skillsOwned.filter((s) => s !== id);
    save.skillsEquipped = (save.skillsEquipped || []).map((s) => (s === id ? null : s));
    return true;
  }
  if (kind === 'material') {
    save.materials = save.materials || {};
    if ((save.materials[id] || 0) < qty) return false;
    save.materials[id] -= qty;
    if (save.materials[id] <= 0) delete save.materials[id];
    return true;
  }
  return false;
}

function canReceive(save, kind, id) {
  if (kind === 'weapon') return !(save.owned || []).includes(id);
  if (kind === 'skill') return !(save.skillsOwned || []).includes(id);
  return true;
}

function giveItem(save, kind, id, qty = 1, meta = {}) {
  if (kind === 'weapon') {
    save.owned = save.owned || [];
    if (!save.owned.includes(id)) save.owned.push(id);
    save.qual = save.qual || {};
    save.enh = save.enh || {};
    save.qual[id] = Math.max(1, Math.min(100, Math.round(Number(meta.quality) || 100)));
    save.enh[id] = Math.max(0, Math.min(15, Math.round(Number(meta.enh) || 0)));
  } else if (kind === 'skill') {
    save.skillsOwned = save.skillsOwned || [];
    if (!save.skillsOwned.includes(id)) save.skillsOwned.push(id);
    save.skillsEquipped = save.skillsEquipped || [null, null, null];
    for (let i = 0; i < 3; i++) {
      if (!save.skillsEquipped[i]) { save.skillsEquipped[i] = id; break; }
    }
  } else {
    save.materials = save.materials || {};
    save.materials[id] = (save.materials[id] || 0) + qty;
  }
}

/* ── 라우트 ─────────────────────────────────── */
app.get('/healthz', (req, res) => {
  res.json({
    ok: true, name: 'umae-rpg', uptime: Math.round(process.uptime()),
    saves: Object.keys(saves).length, listings: market.listings.length,
    online: onlineCount(), ai: aiPlayers.length, aiListings: market.listings.filter((l) => isAiKey(l.sellerKey)).length,
    version: '2.0.0'
  });
});

app.post('/api/save', (req, res) => {
  const { key, name, save } = req.body || {};
  if (!keyOk(key)) return res.status(400).json({ ok: false, error: 'bad_key' });
  if (!save || typeof save !== 'object') return res.status(400).json({ ok: false, error: 'bad_save' });
  const rec = recOf(key);
  rec.name = String(name || save.name || rec.name || '이름없는 모험가').slice(0, 16);
  rec.level = Number(save.level) || 1;
  rec.zone = String(save.zone || 'village').slice(0, 24);
  rec.playSec = Math.max(0, Math.min(10_000_000, Number(save.playSec) || 0));
  rec.save = save;
  rec.updatedAt = Date.now();
  persistSoon('save');
  res.json({ ok: true, updatedAt: rec.updatedAt });
});

app.get('/api/load', (req, res) => {
  const key = String(req.query.key || '');
  if (!keyOk(key)) return res.status(400).json({ ok: false, error: 'bad_key' });
  const rec = saves[key];
  if (!rec) return res.json({ ok: true, found: false });
  res.json({ ok: true, found: true, name: rec.name, save: rec.save, updatedAt: rec.updatedAt, wallet: walletOf(key) });
});

/* ── 거래소 ─────────────────────────────────── */
function publicListing(l) {
  return {
    id: l.id, sellerName: l.sellerName, item: l.item, label: itemLabel(l.item),
    qty: l.qty, price: l.price, quality: l.item.quality || 0, enh: l.item.enh || 0, createdAt: l.createdAt,
    aiSeller: isAiKey(l.sellerKey)
  };
}

function marketPayload() {
  return {
    type: 'market',
    listings: market.listings.map(publicListing),
    online: onlineList()
  };
}

app.get('/api/market', (req, res) => {
  res.json({ ok: true, listings: market.listings.map(publicListing), online: onlineList() });
});

app.get('/api/market/mine', (req, res) => {
  const key = String(req.query.key || '');
  if (!keyOk(key)) return res.status(400).json({ ok: false, error: 'bad_key' });
  const mine = market.listings.filter((l) => l.sellerKey === key).map((l) => ({ ...publicListing(l), mine: true }));
  res.json({ ok: true, listings: mine, wallet: walletOf(key) });
});

app.post('/api/market/list', (req, res) => {
  const { key, item, qty, price } = req.body || {};
  if (!keyOk(key)) return res.status(400).json({ ok: false, error: 'bad_key' });
  if (!item || !['weapon', 'skill', 'material'].includes(item.kind)) return res.status(400).json({ ok: false, error: 'bad_item' });
  const idOk = (item.kind === 'weapon' && WEAPONS.includes(item.id)) ||
    (item.kind === 'skill' && SKILLS.includes(item.id)) ||
    (item.kind === 'material' && MATERIALS.includes(item.id));
  if (!idOk) return res.status(400).json({ ok: false, error: 'bad_item' });
  const p = Math.round(Number(price));
  if (!Number.isFinite(p) || p < 1 || p > 50_000_000) return res.status(400).json({ ok: false, error: 'bad_price' });
  const q = item.kind === 'material' ? Math.max(1, Math.min(99, Math.round(Number(qty) || 1))) : 1;

  const rec = recOf(key);
  const s = rec.save;
  // 같은 아이템이 이미 출품 중이면 중복 제한
  if (market.listings.some((l) => l.sellerKey === key && l.item.kind === item.kind && l.item.id === item.id && item.kind !== 'material')) {
    return res.status(400).json({ ok: false, error: 'already_listed', message: '이미 출품 중인 물건이에요' });
  }
  if (!takeItem(s, item.kind, item.id, q)) return res.status(400).json({ ok: false, error: 'not_owned', message: '가지고 있지 않은 물건이에요' });
  rec.updatedAt = Date.now();

  const listing = {
    id: 'L' + (market.nextId++) + Date.now().toString(36).slice(-4),
    sellerKey: key,
    sellerName: rec.name,
    item: {
      kind: item.kind, id: item.id,
      ...(item.kind === 'weapon' ? {
        quality: Math.max(1, Math.min(100, Math.round(Number(item.quality) || 100))),
        enh: Math.max(0, Math.min(15, Math.round(Number(item.enh) || 0)))
      } : {})
    },
    qty: q,
    price: p,
    createdAt: Date.now()
  };
  market.listings.push(listing);
  persistSoon('save');
  persistSoon('market');
  broadcast(marketPayload());
  res.json({ ok: true, listing: publicListing(listing), wallet: walletOf(key) });
});

app.post('/api/market/buy', (req, res) => {
  const { key, listingId } = req.body || {};
  if (!keyOk(key)) return res.status(400).json({ ok: false, error: 'bad_key' });
  const idx = market.listings.findIndex((l) => l.id === listingId);
  if (idx < 0) return res.status(404).json({ ok: false, error: 'gone', message: '이미 팔렸거나 취소된 물건이에요' });
  const l = market.listings[idx];
  if (l.sellerKey === key) return res.status(400).json({ ok: false, error: 'self', message: '내 물건은 살 수 없어요' });
  const buyer = recOf(key);
  const bs = buyer.save;
  if ((bs.gold || 0) < l.price) return res.status(400).json({ ok: false, error: 'no_gold', message: '골드가 부족해요' });
  if (!canReceive(bs, l.item.kind, l.item.id)) return res.status(400).json({ ok: false, error: 'owned', message: '이미 가지고 있는 물건이에요' });

  const seller = isAiKey(l.sellerKey) ? null : recOf(l.sellerKey);
  bs.gold -= l.price;
  giveItem(bs, l.item.kind, l.item.id, l.qty, l.item);
  if (seller) {
    seller.save.gold = (seller.save.gold || 0) + l.price;
    seller.updatedAt = Date.now();
    buyer.updatedAt = Date.now();
  } else {
    // AI 모험가의 매물 — 판매 대금은 AI 지갑으로
    const sellerAi = aiPlayers.find((a) => 'ai_' + a.id === l.sellerKey);
    if (sellerAi) sellerAi.gold = (sellerAi.gold || 0) + l.price;
    buyer.updatedAt = Date.now();
  }
  market.listings.splice(idx, 1);
  persistSoon('save');
  persistSoon('market');

  broadcast(marketPayload());
  broadcast({ type: 'trade', listing: publicListing(l), buyerName: buyer.name, sellerKey: l.sellerKey, buyerKey: key });
  if (seller) sendWallet(l.sellerKey, seller.save.gold, { bought: l, buyerName: buyer.name });
  res.json({ ok: true, wallet: walletOf(key), listing: publicListing(l) });
});

app.post('/api/market/cancel', (req, res) => {
  const { key, listingId } = req.body || {};
  if (!keyOk(key)) return res.status(400).json({ ok: false, error: 'bad_key' });
  const idx = market.listings.findIndex((l) => l.id === listingId);
  if (idx < 0) return res.status(404).json({ ok: false, error: 'gone', message: '이미 없어진 물건이에요' });
  const l = market.listings[idx];
  if (l.sellerKey !== key) return res.status(403).json({ ok: false, error: 'not_mine', message: '내 물건만 취소할 수 있어요' });
  market.listings.splice(idx, 1);
  giveItem(recOf(key).save, l.item.kind, l.item.id, l.qty, l.item);
  persistSoon('save');
  persistSoon('market');
  broadcast(marketPayload());
  res.json({ ok: true, wallet: walletOf(key) });
});

/* ══════════════════════════════════════════════════════════
   AI 모험가 (가짜 플레이어)
   · 서버가 성장·사냥·거래의 권위를 가지고 시뮬레이션한다
   · 클라이언트는 /api/ai 와 ws 'ai' 메시지로 받아 3D로 그린다
   ══════════════════════════════════════════════════════════ */
const AI_FILE = path.join(DATA_DIR, 'ai.json');
const AI_TICK_MS = Math.max(200, Number(process.env.AI_TICK_MS) || 1000);
// 거래소 자동 거래만 끄는 스위치 (단위 테스트·거래소 테스트의 결정성을 위해)
const AI_TRADE = process.env.AI_QUIET !== '1';

const AI_MAT_PRICE = {
  goblinBlood: 30, slimeGel: 26, goblinHide: 45, goblinCore: 1800, stone: 45, iron: 95, goldOre: 240,
  diamond: 650, golemCore: 420, sand: 18, sandCore: 780, mummyWrap: 130, lavaRock: 320, manaStone: 1500,
  katanaLeather: 1200, bloodShard: 900, brokenBlood: 7200, frostCrystal: 800, snowball: 60, yetiFur: 420,
  hardSkin: 5000, brightCrystal: 5000, warmCold: 5000, primordialElectric: 15000, primordialLight: 15000,
  primordialOre: 15000, primordialStone: 45000, ash: 12
};

// data.js WEAPONS 사본 (서버는 ESM을 읽지 않는다) — atk/cost/level
const AI_WEAPONS = [
  { id: 'wood', name: '나무검', atk: 12, cost: 0, level: 1 },
  { id: 'stone', name: '돌검', atk: 26, cost: 300, level: 2 },
  { id: 'iron', name: '철검', atk: 44, cost: 1200, level: 8 },
  { id: 'steel', name: '강철대검', atk: 72, cost: 3000, level: 12 },
  { id: 'oath', name: '맹세의 검', atk: 96, cost: 6000, level: 18 },
  { id: 'desert', name: '데저트의 전설', atk: 125, cost: 10000, level: 22 },
  { id: 'mummySlayer', name: '미라 학살자', atk: 118, cost: 9500, level: 22 },
  { id: 'golemBreaker', name: '골렘 파괴자', atk: 150, cost: 16000, level: 27 },
  { id: 'magma', name: '마그마 대검', atk: 162, cost: 18000, level: 28 },
  { id: 'katana', name: '카타나', atk: 190, cost: 25000, level: 35 },
  { id: 'blood', name: '선혈도', atk: 232, cost: 40000, level: 42 },
  { id: 'frost', name: '냉기의 검', atk: 226, cost: 38000, level: 45 },
  { id: 'winterguard', name: '겨울성의 재보', atk: 320, cost: 90000, level: 52 }
];
const AI_WEAPON_BY_ID = Object.fromEntries(AI_WEAPONS.map((w) => [w.id, w]));
const AI_GOALS = { strength: '강해지기', gather: '모으기' };

const AI_ZONE_IDS = ['goblin', 'cave', 'desert', 'lava', 'maple', 'dojo', 'glacier', 'edge', 'abyss'];
const AI_ZONE_RADIUS = { luna: 42, goblin: 110, cave: 100, desert: 112, lava: 130, maple: 112, dojo: 100, glacier: 120, edge: 110, abyss: 120 };
const AI_ZONES = {
  goblin: {
    name: '고블린 마을', rec: 3, monsters: [
      { type: 'slime', name: '슬라임', lv: 1, hp: 38, exp: 16, gold: 8, drops: [['slimeGel', 0.75]] },
      { type: 'goblin', name: '고블린', lv: 2, hp: 58, exp: 20, gold: 11, drops: [['goblinBlood', 0.8], ['goblinHide', 0.3]] }
    ]
  },
  cave: {
    name: '지하 동굴', rec: 8, monsters: [
      { type: 'caveGolem', name: '동굴 골렘', lv: 7, hp: 300, exp: 95, gold: 42, drops: [['iron', 0.65], ['stone', 0.55], ['goldOre', 0.12], ['diamond', 0.04]] }
    ]
  },
  desert: {
    name: '고대 사막', rec: 18, monsters: [
      { type: 'sandSlime', name: '샌드 슬라임', lv: 12, hp: 820, exp: 260, gold: 120, drops: [['sand', 0.9], ['slimeGel', 0.4]] },
      { type: 'mummy', name: '미라', lv: 16, hp: 1300, exp: 400, gold: 190, drops: [['mummyWrap', 0.7], ['sand', 0.5], ['goldOre', 0.1]] }
    ]
  },
  lava: {
    name: '심층 용암 호수', rec: 27, monsters: [
      { type: 'lavaGolem', name: '용암 골렘', lv: 26, hp: 5400, exp: 1250, gold: 520, drops: [['lavaRock', 0.8], ['stone', 0.4], ['goldOre', 0.2], ['diamond', 0.06]] },
      { type: 'magmaBlaster', name: '마그마 블래스터', lv: 27, hp: 4300, exp: 1100, gold: 480, drops: [['lavaRock', 0.75], ['ash', 0.5], ['manaStone', 0.02]] }
    ]
  },
  maple: {
    name: '메이플 월드', rec: 31, monsters: [
      { type: 'samurai', name: '무사', lv: 30, hp: 7200, exp: 1900, gold: 700, drops: [['katanaLeather', 0.45], ['iron', 0.4], ['goldOre', 0.25]] }
    ]
  },
  dojo: {
    name: '무사관', rec: 38, monsters: [
      { type: 'samurai', name: '무사관 검객', lv: 36, hp: 11000, exp: 2600, gold: 900, drops: [['katanaLeather', 0.6], ['bloodShard', 0.08]] }
    ]
  },
  glacier: {
    name: '파라밤 빙하', rec: 42, monsters: [
      { type: 'snowman', name: '눈사람', lv: 42, hp: 14000, exp: 2600, gold: 800, drops: [['snowball', 0.8], ['frostCrystal', 0.25]] }
    ]
  },
  edge: {
    name: '빙하의 일각지대', rec: 47, monsters: [
      { type: 'yeti', name: '예티', lv: 47, hp: 22000, exp: 4200, gold: 1400, drops: [['yetiFur', 0.6], ['frostCrystal', 0.4], ['diamond', 0.1]] }
    ]
  },
  abyss: {
    name: '나락화', rec: 55, monsters: [
      { type: 'abyssBat', name: '나락화 박쥐', lv: 55, hp: 15000, exp: 5000, gold: 1600, drops: [['ash', 0.8], ['manaStone', 0.06]] }
    ]
  }
};

const AI_ROSTER = [
  { id: 'dalbit', name: '달빛검객', goal: 'strength', level: 3 },
  { id: 'moka', name: '모카', goal: 'gather', level: 5 },
  { id: 'iseulbi', name: '이슬비', goal: 'strength', level: 9 },
  { id: 'geomun', name: '검은여우', goal: 'gather', level: 12 },
  { id: 'chorok', name: '초록바람', goal: 'strength', level: 17 },
  { id: 'noeul', name: '붉은노을', goal: 'gather', level: 23 },
  { id: 'miljip', name: '밀짚모자', goal: 'strength', level: 29 },
  { id: 'jaetbit', name: '잿빛고양이', goal: 'gather', level: 36 }
];

let aiPlayers = [];
let aiPersistTimer = null;
let aiTickCount = 0;

const rnd = (a, b) => a + Math.random() * (b - a);
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const isAiKey = (k) => typeof k === 'string' && k.startsWith('ai_');
const aiXpNeed = (lv) => Math.round(55 * Math.pow(Math.max(1, lv), 1.72));
const aiQuality = (q) => 0.40 + 0.60 * (clampN(Number(q) || 100, 1, 100) / 100);
const aiWeaponAtk = (w) => {
  const base = AI_WEAPON_BY_ID[w && w.id];
  if (!base) return 8;
  return Math.max(1, Math.round(base.atk * aiQuality(w.quality) * (1 + (w.enh || 0) * 0.06)));
};
const aiTotalAtk = (ai) => Math.round(aiWeaponAtk(ai.weapon) + ai.level * 1.2);

function aiZoneName(id) { return (AI_ZONES[id] && AI_ZONES[id].name) || '루나마을'; }

function aiBestWeaponFor(level) {
  let best = AI_WEAPONS[0];
  for (const w of AI_WEAPONS) if (w.level <= level && w.atk > best.atk) best = w;
  return best;
}

function aiMakeWeapon(level) {
  const w = aiBestWeaponFor(level);
  const quality = Math.round(clampN(rnd(58, 100) + level * 0.25, 40, 100));
  const enh = Math.max(0, Math.round((level - w.level) / 6 + rnd(0, 2)));
  return { id: w.id, quality, enh };
}

function aiPickZone(ai) {
  let best = 'goblin';
  for (const id of AI_ZONE_IDS) if (AI_ZONES[id].rec <= ai.level + 1) best = id;
  return best;
}

function aiAddMat(ai, id, n) {
  if (!AI_MAT_PRICE[id]) return;
  ai.inv.materials[id] = (ai.inv.materials[id] || 0) + n;
  if (ai.inv.materials[id] <= 0) delete ai.inv.materials[id];
}

function aiCanReceive(ai, item) {
  if (item.kind === 'weapon') return !ai.inv.weapons.some((w) => w.id === item.id) && !(ai.weapon && ai.weapon.id === item.id);
  if (item.kind === 'skill') return !ai.inv.skills.includes(item.id);
  return true;
}

function aiSpawnPos(ai) {
  const R = (AI_ZONE_RADIUS[ai.zone] || 100) * 0.66;
  const a = Math.random() * Math.PI * 2;
  const r = R * rnd(0.28, 0.95);
  ai.pos = { x: Math.cos(a) * r, z: Math.sin(a) * r };
  ai.dest = { x: ai.pos.x, z: ai.pos.z };
  ai.yaw = rnd(0, Math.PI * 2);
  ai.moveT = Math.max(ai.moveT || 0, 1.6);
}

function aiWalk(ai, dt) {
  if (!ai.pos) aiSpawnPos(ai);
  if (!ai.dest) ai.dest = { x: ai.pos.x, z: ai.pos.z };
  const dx = ai.dest.x - ai.pos.x, dz = ai.dest.z - ai.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 1.2) {
    if (Math.random() < dt * 0.6) {
      const R = (AI_ZONE_RADIUS[ai.zone] || 100) * 0.7;
      const a = rnd(0, Math.PI * 2), r = R * rnd(0.15, 0.95);
      ai.dest = { x: Math.cos(a) * r, z: Math.sin(a) * r };
    }
    ai.moving = 0;
    return;
  }
  const sp = 4.4;
  ai.pos.x += (dx / d) * Math.min(d, sp * dt);
  ai.pos.z += (dz / d) * Math.min(d, sp * dt);
  ai.yaw = Math.atan2(dx, dz);
  ai.moving = 1;
}

function aiPickMonster(ai, zone) {
  const pool = zone.monsters;
  const fit = pool.filter((m) => m.lv <= ai.level + 3);
  const list = fit.length ? fit : pool;
  return list[Math.min(list.length - 1, Math.floor(Math.random() * list.length))];
}

function aiLevelCheck(ai) {
  let ups = 0;
  while (ai.exp >= aiXpNeed(ai.level) && ups < 3) {
    ai.exp -= aiXpNeed(ai.level);
    ai.level++;
    ups++;
    ai.status = '레벨 업';
  }
  if (ups) {
    // 레벨이 오르면 더 좋은 무기를 찾아 장착한다 (강해지기 목적은 더 적극적)
    const wantBest = ai.goal === 'strength' || Math.random() < 0.5;
    if (wantBest) {
      const best = aiBestWeaponFor(ai.level);
      if (best.atk > (AI_WEAPON_BY_ID[ai.weapon.id] || {}).atk) {
        const old = ai.weapon;
        ai.weapon = aiMakeWeapon(ai.level);
        ai.inv.weapons.push(old);
      }
    }
    return ups;
  }
  return 0;
}

function aiStep(ai, dt, now) {
  ai.aliveSec = (ai.aliveSec || 0) + dt;
  ai.tripCd = Math.max(0, (ai.tripCd || 0) - dt);

  // 루나마을 나들이 (모으기 목적이 가끔 거래소·잡화점 구경)
  if (ai.tripT > 0) {
    ai.tripT -= dt;
    ai.status = '루나마을 구경';
    aiWalk(ai, dt);
    if (ai.tripT <= 0) { ai.zone = aiPickZone(ai); ai.status = '이동 중'; aiSpawnPos(ai); }
    return;
  }

  const want = aiPickZone(ai);
  if (ai.zone !== want) {
    ai.zone = want;
    ai.status = '이동 중';
    aiSpawnPos(ai);
  }
  if (ai.moveT > 0) {
    ai.moveT -= dt;
    aiWalk(ai, dt);
    if (ai.moveT <= 0) ai.status = '사냥 중';
    return;
  }

  // 사냥
  const zone = AI_ZONES[ai.zone] || AI_ZONES.goblin;
  const mon = aiPickMonster(ai, zone);
  ai.targetName = mon.name;
  ai.status = '사냥 중';
  ai.targetLv = mon.lv;
  const dps = Math.max(6, aiTotalAtk(ai) * 0.42);
  const killSec = Math.max(3.2, mon.hp / dps + 2.6);
  ai.killAcc = (ai.killAcc || 0) + dt / killSec;
  aiWalk(ai, dt);
  if (ai.killAcc >= 1) {
    ai.killAcc -= 1;
    ai.kills = (ai.kills || 0) + 1;
    ai.exp += Math.round(mon.exp * rnd(0.85, 1.15));
    ai.gold += mon.gold;
    ai.goldEarned = (ai.goldEarned || 0) + mon.gold;
    for (const [mat, chance] of mon.drops || []) if (Math.random() < chance) aiAddMat(ai, mat, 1);
    aiLevelCheck(ai);
  }

  // 목적에 따른 강화 (강해지기) — 골드가 넉넉하면 무기를 더 벼린다
  if (ai.goal === 'strength' && ai.gold > 2500 && Math.random() < dt / 90) {
    const cost = 400 + (AI_WEAPON_BY_ID[ai.weapon.id] || {}).cost * 0.06 + 220 * Math.pow((ai.weapon.enh || 0) + 1, 1.6);
    if (ai.gold >= cost && (ai.weapon.enh || 0) < 15) {
      ai.gold -= Math.round(cost);
      if (Math.random() < 0.62) { ai.weapon.enh = (ai.weapon.enh || 0) + 1; ai.status = '무기 강화'; }
    }
  }

  // 가끔 루나마을 나들이
  if (ai.tripCd <= 0 && Math.random() < dt / 150) {
    ai.zone = 'luna';
    ai.tripT = rnd(12, 24);
    ai.tripCd = rnd(360, 720);
    ai.status = '루나마을 구경';
    aiSpawnPos(ai);
    return;
  }

  // 거래소
  ai.listCd = (ai.listCd || 0) - dt;
  ai.buyCd = (ai.buyCd || 0) - dt;
  if (ai.listCd <= 0) aiTryList(ai, now);
  if (ai.buyCd <= 0) aiTryBuy(ai, now);
}

function aiListPush(ai, item, qty, price) {
  const listing = {
    id: 'L' + (market.nextId++) + Date.now().toString(36).slice(-4),
    sellerKey: 'ai_' + ai.id,
    sellerName: ai.name,
    item, qty, price, ai: true,
    createdAt: Date.now()
  };
  market.listings.push(listing);
  ai.listed = (ai.listed || 0) + 1;
  ai.lastListAt = Date.now();
  ai.status = '거래소에 출품';
  persistSoon('market');
  broadcast(marketPayload());
  return listing;
}

function aiTryList(ai, now) {
  ai.listCd = ai.goal === 'gather' ? rnd(30, 75) : rnd(60, 140);
  if (!AI_TRADE) return;
  const mine = market.listings.filter((l) => l.sellerKey === 'ai_' + ai.id).length;
  if (mine >= 2) return;
  const weapons = ai.inv.weapons || [];
  const mats = Object.entries(ai.inv.materials || {}).filter(([, n]) => n >= 3);
  const wantWeapon = weapons.length > 1 && Math.random() < (ai.goal === 'strength' ? 0.45 : 0.25);
  if (wantWeapon) {
    const w = weapons.slice().sort((a, b) => aiWeaponAtk(a) - aiWeaponAtk(b))[0];
    ai.inv.weapons = weapons.filter((x) => x !== w);
    const base = AI_WEAPON_BY_ID[w.id] || { cost: 500 };
    const price = Math.max(120, Math.round(base.cost * aiQuality(w.quality) * (1 + (w.enh || 0) * 0.05) * rnd(0.7, 1.15)));
    aiListPush(ai, { kind: 'weapon', id: w.id, quality: w.quality, enh: w.enh || 0 }, 1, price);
    return;
  }
  if (mats.length) {
    const [id, n] = mats[Math.floor(Math.random() * mats.length)];
    const qty = Math.min(n, Math.max(2, Math.round(rnd(2, 6))));
    aiAddMat(ai, id, -qty);
    const price = Math.max(12, Math.round((AI_MAT_PRICE[id] || 50) * qty * rnd(0.8, 1.15)));
    aiListPush(ai, { kind: 'material', id }, qty, price);
    return;
  }
  // 팔 게 없으면 조금 더 기다린다
  ai.listCd = rnd(20, 40);
}

function aiTryBuy(ai, now) {
  ai.buyCd = ai.goal === 'strength' ? rnd(10, 28) : rnd(18, 45);
  if (!AI_TRADE) return;
  const reserve = ai.goal === 'strength' ? 150 : 350;
  const cands = [];
  for (const l of market.listings) {
    if (!l || !l.item) continue;
    if (l.sellerKey === 'ai_' + ai.id) continue;
    if (l.price > 3_000_000) continue;
    if (ai.gold < l.price + reserve) continue;
    if (l.item.kind === 'weapon') {
      const base = AI_WEAPON_BY_ID[l.item.id];
      if (!base) continue;
      if (!aiCanReceive(ai, l.item)) continue;
      const atk = Math.round(base.atk * aiQuality(l.item.quality || 100) * (1 + (l.item.enh || 0) * 0.06));
      const myAtk = aiWeaponAtk(ai.weapon);
      if (atk <= myAtk * (ai.goal === 'strength' ? 0.98 : 1.3)) continue;
      const fair = base.cost * aiQuality(l.item.quality || 100) * 1.15;
      if (l.price > fair * (ai.goal === 'strength' ? 1.4 : 1.15)) continue;
      cands.push({ l, w: ai.goal === 'strength' ? 4 : 1, player: !isAiKey(l.sellerKey) });
    } else if (l.item.kind === 'material') {
      if (!isAiKey(l.sellerKey)) {
        const fair = (AI_MAT_PRICE[l.item.id] || 100) * l.qty;
        if (l.price > fair * 1.25) continue;
        cands.push({ l, w: 2, player: true });
      }
    } else if (l.item.kind === 'skill') {
      if (!aiCanReceive(ai, l.item)) continue;
      if (l.price > 4200) continue;
      cands.push({ l, w: 1, player: !isAiKey(l.sellerKey) });
    }
  }
  if (!cands.length) return;
  cands.sort((a, b) => (b.player - a.player) || (b.w - a.w) || (a.l.price - b.l.price));
  aiBuyListing(ai, cands[0].l, now);
}

function aiBuyListing(ai, l, now) {
  const idx = market.listings.indexOf(l);
  if (idx < 0) return false;
  if (ai.gold < l.price) return false;
  if (!aiCanReceive(ai, l.item)) return false;
  ai.gold -= l.price;
  ai.bought = (ai.bought || 0) + 1;
  ai.spent = (ai.spent || 0) + l.price;
  ai.lastTradeAt = Date.now();
  ai.status = '거래소에서 구매';
  if (l.item.kind === 'weapon') {
    const bought = { id: l.item.id, quality: l.item.quality || 100, enh: l.item.enh || 0 };
    ai.inv.weapons = ai.inv.weapons || [];
    ai.inv.weapons.push(bought);
    if (aiWeaponAtk(bought) > aiWeaponAtk(ai.weapon)) {
      ai.inv.weapons.push(ai.weapon);
      ai.weapon = bought;
      ai.inv.weapons = ai.inv.weapons.filter((w) => w !== bought);
    }
  } else if (l.item.kind === 'skill') {
    ai.inv.skills = ai.inv.skills || [];
    ai.inv.skills.push(l.item.id);
  } else {
    aiAddMat(ai, l.item.id, l.qty);
  }
  market.listings.splice(idx, 1);
  ai.tradeLog = ai.tradeLog || [];
  ai.tradeLog.push({ t: Date.now(), kind: l.item.kind, id: l.item.id, qty: l.qty, price: l.price, from: l.sellerName });
  if (ai.tradeLog.length > 20) ai.tradeLog.shift();

  if (!isAiKey(l.sellerKey)) {
    const seller = recOf(l.sellerKey);
    seller.save.gold = (seller.save.gold || 0) + l.price;
    seller.updatedAt = Date.now();
    persistSoon('save');
    sendSoldTo(l.sellerKey, l, ai.name);
  }
  persistSoon('market');
  broadcast(marketPayload());
  broadcast({
    type: 'trade', listing: publicListing(l), buyerName: ai.name + ' (AI)',
    sellerKey: l.sellerKey, buyerKey: 'ai_' + ai.id, ai: true
  });
  return true;
}

function sendSoldTo(key, listing, buyerName) {
  if (!keyOk(key)) return;
  const wallet = { gold: walletOf(key).gold };
  const data = JSON.stringify({ type: 'wallet', wallet, gold: wallet.gold, bought: publicListing(listing), buyerName, ai: true });
  for (const [ws, p] of peers.entries()) {
    if (p.key === key && ws.readyState === 1) ws.send(data);
  }
}

function aiPublic(ai) {
  const w = AI_WEAPON_BY_ID[ai.weapon && ai.weapon.id] || AI_WEAPONS[0];
  return {
    id: ai.id, name: ai.name, goal: ai.goal, goalName: AI_GOALS[ai.goal] || '모험',
    level: ai.level, exp: Math.round(ai.exp || 0), expNeed: aiXpNeed(ai.level),
    gold: Math.round(ai.gold || 0), zone: ai.zone, zoneName: aiZoneName(ai.zone),
    status: ai.status || '사냥 중', targetName: ai.targetName || '',
    pos: ai.pos ? { x: Math.round(ai.pos.x * 10) / 10, z: Math.round(ai.pos.z * 10) / 10 } : { x: 0, z: 0 },
    yaw: ai.yaw || 0, moving: ai.moving ? 1 : 0,
    weapon: {
      id: w.id, name: w.name, quality: (ai.weapon && ai.weapon.quality) || 100,
      enh: (ai.weapon && ai.weapon.enh) || 0, atk: aiWeaponAtk(ai.weapon), total: aiTotalAtk(ai)
    },
    kills: ai.kills || 0, listed: ai.listed || 0, bought: ai.bought || 0,
    listings: market.listings.filter((l) => l.sellerKey === 'ai_' + ai.id).length,
    ai: true
  };
}

function aiRanking() {
  const rows = aiPlayers.map((ai) => {
    const p = aiPublic(ai);
    return { id: p.id, name: p.name, level: p.level, zone: p.zone, zoneName: p.zoneName, kills: p.kills, goal: p.goal, ai: true };
  });
  const humans = [];
  for (const key of Object.keys(saves)) {
    const r = saves[key];
    if (!r || !r.save) continue;
    if ((r.save.playSec || 0) < 30 && (r.level || 1) < 2) continue;
    if (Date.now() - (r.updatedAt || 0) > 30 * 86400 * 1000) continue;
    humans.push({ id: key, name: r.name || '모험가', level: Number(r.level) || 1, zone: r.zone || 'luna', zoneName: aiZoneName(r.zone), kills: r.save.kills || 0, ai: false });
  }
  return rows.concat(humans).sort((a, b) => (b.level - a.level) || (b.kills - a.kills)).slice(0, 12);
}

function aiNewPlayer(def) {
  const ai = {
    id: def.id, name: def.name, goal: def.goal, level: def.level, exp: 0,
    gold: Math.round(600 + def.level * def.level * 26),
    zone: 'goblin', weapon: aiMakeWeapon(def.level),
    inv: { materials: {}, weapons: [], skills: [] },
    kills: 0, goldEarned: 0, listed: 0, bought: 0, spent: 0,
    status: '사냥 중', moveT: 1.5, tripT: 0, tripCd: rnd(120, 600),
    listCd: rnd(4, 22), buyCd: rnd(8, 26), killAcc: 0, tradeLog: [], aliveSec: 0,
    pos: { x: 0, z: 0 }, dest: { x: 0, z: 0 }, yaw: 0
  };
  // 시작 가방 — 바로 거래소에 올릴 재료와 여분 무기
  const zone = AI_ZONES[aiPickZone(ai)] || AI_ZONES.goblin;
  const drops = (zone.monsters[0] && zone.monsters[0].drops) || [];
  for (const [mat] of drops) aiAddMat(ai, mat, Math.round(rnd(3, 9)));
  if (drops[1]) aiAddMat(ai, drops[1][0], Math.round(rnd(2, 5)));
  ai.inv.weapons.push(aiMakeWeapon(Math.max(1, def.level - 4)));
  ai.zone = aiPickZone(ai);
  aiSpawnPos(ai);
  ai.moveT = 0;
  return ai;
}

function aiLoad() {
  const stored = readJson(AI_FILE, null);
  const byId = {};
  if (stored && Array.isArray(stored.players)) for (const p of stored.players) if (p && p.id) byId[p.id] = p;
  aiPlayers = AI_ROSTER.map((def) => {
    const old = byId[def.id];
    if (!old) return aiNewPlayer(def);
    // 저장된 성장 유지 (형식이 어긋나면 새로)
    if (!old.weapon || !AI_WEAPON_BY_ID[old.weapon.id]) old.weapon = aiMakeWeapon(old.level || def.level);
    old.inv = old.inv || { materials: {}, weapons: [], skills: [] };
    old.inv.materials = old.inv.materials || {};
    old.inv.weapons = Array.isArray(old.inv.weapons) ? old.inv.weapons : [];
    old.inv.skills = Array.isArray(old.inv.skills) ? old.inv.skills : [];
    old.goal = def.goal;
    old.name = def.name;
    old.level = Math.max(1, Number(old.level) || def.level);
    old.gold = Number(old.gold) || 500;
    old.exp = Number(old.exp) || 0;
    old.zone = (AI_ZONES[old.zone] || old.zone === 'luna') ? old.zone : aiPickZone(old);
    if (!old.pos || typeof old.pos.x !== 'number') aiSpawnPos(old);
    old.killAcc = 0; old.moveT = 1.2; old.tripT = 0;
    old.listCd = rnd(5, 25); old.buyCd = rnd(8, 26);
    old.status = '사냥 중';
    return old;
  });
}

function aiPersistSoon() {
  if (aiPersistTimer) return;
  aiPersistTimer = setTimeout(() => {
    aiPersistTimer = null;
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(AI_FILE, JSON.stringify({ players: aiPlayers.map((ai) => ({
        id: ai.id, name: ai.name, goal: ai.goal, level: ai.level, exp: ai.exp, gold: ai.gold,
        zone: ai.zone, weapon: ai.weapon, inv: ai.inv, kills: ai.kills, goldEarned: ai.goldEarned,
        listed: ai.listed, bought: ai.bought, spent: ai.spent, pos: ai.pos, tradeLog: ai.tradeLog
      })) }));
    } catch (e) { console.error('[ai] persist failed:', e.message); }
  }, 3000);
  aiPersistTimer.unref && aiPersistTimer.unref();
}

function aiPayload() {
  return { type: 'ai', ai: aiPlayers.map(aiPublic), ranking: aiRanking() };
}

function aiTick(seconds) {
  const dt = clampN(Number(seconds) || AI_TICK_MS / 1000, 0.05, 10);
  aiTickCount++;
  const now = Date.now();
  for (const ai of aiPlayers) {
    try { aiStep(ai, dt, now); } catch (e) { console.error('[ai] step failed:', e.message); }
  }
  // 오래된 AI 출품 정리 (10분 지난 것 중 일부는 회수)
  if (aiTickCount % 30 === 0) {
    const stale = market.listings.filter((l) => isAiKey(l.sellerKey) && now - l.createdAt > 10 * 60 * 1000);
    for (const l of stale) {
      if (Math.random() > 0.5) continue;
      const ai = aiPlayers.find((a) => 'ai_' + a.id === l.sellerKey);
      const idx = market.listings.indexOf(l);
      if (idx >= 0) market.listings.splice(idx, 1);
      if (ai) {
        if (l.item.kind === 'weapon') ai.inv.weapons.push({ id: l.item.id, quality: l.item.quality || 100, enh: l.item.enh || 0 });
        else if (l.item.kind === 'material') aiAddMat(ai, l.item.id, l.qty);
      }
    }
  }
  if (peers.size) broadcast(aiPayload());
  aiPersistSoon();
  return aiPlayers.length;
}

app.get('/api/ai', (req, res) => {
  res.json({ ok: true, ai: aiPlayers.map(aiPublic), ranking: aiRanking(), listings: market.listings.filter((l) => isAiKey(l.sellerKey)).length });
});

aiLoad();
// 첫 출품이 바로 보이도록 시작할 때 한 번 거래소에 물건을 올린다
for (const ai of aiPlayers) if ((ai.listCd || 0) > 2) ai.listCd = AI_TRADE ? rnd(1.5, 6) : 3600;
const aiTimer = setInterval(() => aiTick(), AI_TICK_MS);
aiTimer.unref && aiTimer.unref();

/* ── WebSocket ──────────────────────────────── */
const wss = new WebSocketServer({ server, path: '/ws' });
const peers = new Map(); // ws -> { key, name, level, zone }

function onlineList() {
  const seen = new Map();
  for (const p of peers.values()) {
    if (!p.key) continue;
    if (!seen.has(p.key)) seen.set(p.key, { key: p.key, name: p.name, level: p.level, zone: p.zone, connections: 0 });
    seen.get(p.key).connections++;
  }
  return [...seen.values()];
}

function onlineCount() { return onlineList().length; }

function broadcast(msg) {
  const data = JSON.stringify(msg);
  for (const ws of peers.keys()) {
    if (ws.readyState === 1) ws.send(data);
  }
}

function sendWallet(key, gold, extra = {}) {
  const wallet = walletOf(key);
  for (const [ws, p] of peers.entries()) {
    if (p.key === key && ws.readyState === 1) ws.send(JSON.stringify({ type: 'wallet', wallet, gold, ...extra }));
  }
}

function broadcastPresence() {
  broadcast({ type: 'presence', online: onlineList() });
}

wss.on('connection', (ws) => {
  peers.set(ws, { key: null, name: null, level: 1, zone: 'village' });
  ws.send(JSON.stringify(marketPayload()));
  ws.on('message', (raw) => {
    let msg;
    try { msg = JSON.parse(raw.toString()); } catch (e) { return; }
    const p = peers.get(ws);
    if (!p) return;
    if (msg.type === 'hello') {
      if (keyOk(msg.key)) p.key = msg.key;
      p.name = String(msg.name || '모험가').slice(0, 16);
      p.level = Number(msg.level) || 1;
      p.zone = String(msg.zone || 'village').slice(0, 24);
      if (p.key) {
        const rec = saves[p.key];
        if (rec) { rec.name = p.name; rec.level = p.level; rec.zone = p.zone; }
      }
      broadcastPresence();
      ws.send(JSON.stringify(marketPayload()));
      ws.send(JSON.stringify(aiPayload()));
      if (p.key) ws.send(JSON.stringify({ type: 'wallet', wallet: walletOf(p.key) }));
    } else if (msg.type === 'ping') {
      ws.send(JSON.stringify({ type: 'pong' }));
    } else if (msg.type === 'state') {
      p.level = Number(msg.level) || p.level;
      p.zone = String(msg.zone || p.zone).slice(0, 24);
      if (p.key && saves[p.key]) { saves[p.key].level = p.level; saves[p.key].zone = p.zone; }
      broadcastPresence();
    }
  });
  ws.on('close', () => { peers.delete(ws); broadcastPresence(); });
  ws.on('error', () => {});
});

const pingTimer = setInterval(() => {
  for (const ws of peers.keys()) {
    if (ws.readyState === 1) { try { ws.ping(); } catch (e) { /* ignore */ } }
  }
}, 30000);
pingTimer.unref && pingTimer.unref();

/* ── 정적 파일 ─────────────────────────────── */
app.use(express.static(path.join(__dirname, 'public'), {
  etag: false,
  lastModified: false,
  maxAge: 0,
  setHeaders(res, filePath) {
    // 폰에서 예전 화면이 남지 않도록 — 코드·문서는 절대 저장하지 않는다
    if (/\.(png|jpg|svg|woff2?)$/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=3600');
    else res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
  }
}));

app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error('[error]', err.message);
  res.status(500).json({ ok: false, error: 'server_error' });
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`umae-rpg listening on :${PORT}`));
}

module.exports = {
  app, server, wss, saves, market,
  ai: {
    players: () => aiPlayers,
    tick: aiTick,
    public: aiPublic,
    ranking: aiRanking,
    payload: aiPayload,
    pickZone: aiPickZone,
    buy: aiBuyListing
  }
};
