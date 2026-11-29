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

const keyOk = (k) => typeof k === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(k);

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
    online: onlineCount(), version: '2.0.0'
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
    qty: l.qty, price: l.price, quality: l.item.quality || 0, enh: l.item.enh || 0, createdAt: l.createdAt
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

  const seller = recOf(l.sellerKey);
  bs.gold -= l.price;
  giveItem(bs, l.item.kind, l.item.id, l.qty, l.item);
  seller.save.gold = (seller.save.gold || 0) + l.price;
  seller.updatedAt = Date.now();
  buyer.updatedAt = Date.now();
  market.listings.splice(idx, 1);
  persistSoon('save');
  persistSoon('market');

  broadcast(marketPayload());
  broadcast({ type: 'trade', listing: publicListing(l), buyerName: buyer.name, sellerKey: l.sellerKey, buyerKey: key });
  sendWallet(l.sellerKey, seller.save.gold, { bought: l, buyerName: buyer.name });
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
  etag: true,
  maxAge: 0,
  setHeaders(res, filePath) {
    if (/\.(png|jpg|svg|woff2?)$/.test(filePath)) res.setHeader('Cache-Control', 'public, max-age=3600');
    else res.setHeader('Cache-Control', 'no-cache');
  }
}));

app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.use((err, req, res, next) => {
  console.error('[error]', err.message);
  res.status(500).json({ ok: false, error: 'server_error' });
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`umae-rpg listening on :${PORT}`));
}

module.exports = { app, server, wss, saves, market };
