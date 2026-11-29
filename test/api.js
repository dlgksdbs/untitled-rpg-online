'use strict';
/* 서버 API · 거래소 단위 테스트 (브라우저 없이) */
process.env.AI_QUIET = '1';   // 거래소 검증 중 AI의 자동 거래는 끔다 (결정성)
const assert = require('assert');
const mod = require('../server.js');
const server = (mod.server || mod).listen(3120);
const BASE = 'http://127.0.0.1:3120';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let pass = 0;
const ok = (cond, name, extra) => {
  if (cond) { pass++; return; }
  console.error('✗', name, extra === undefined ? '' : JSON.stringify(extra));
  process.exitCode = 1;
};

const api = async (path, opts) => {
  const res = await fetch(BASE + path, opts);
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
};
const post = (path, body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const rnd = () => 't' + Math.random().toString(36).slice(2, 12);

(async () => {
  // healthz
  const h = await api('/healthz');
  ok(h.status === 200 && h.json.ok && h.json.name === 'umae-rpg', 'healthz ok', h.json);

  // 저장 / 불러오기
  const keyA = rnd(), keyB = rnd();
  const saveA = { name: '테스터A', level: 12, gold: 5000, materials: { iron: 9, stone: 4 }, owned: ['wood', 'iron'], enh: { iron: 2 }, potions: { hp: 3, mp: 2 }, skillsOwned: ['strike', 'frost'], skillsEquipped: ['strike', 'frost', null], weapon: 'iron', zone: 'forest', playSec: 120 };
  const saveB = { name: '테스터B', level: 10, gold: 3000, materials: {}, owned: ['wood'], enh: {}, potions: { hp: 1, mp: 1 }, skillsOwned: ['strike'], skillsEquipped: ['strike', null, null], weapon: 'wood', zone: 'village', playSec: 60 };
  let r = await post('/api/save', { key: keyA, name: '테스터A', save: saveA });
  ok(r.json.ok, 'save A', r.json);
  r = await post('/api/save', { key: keyB, name: '테스터B', save: saveB });
  ok(r.json.ok, 'save B', r.json);
  r = await api('/api/load?key=' + keyA);
  ok(r.json.found && r.json.save.level === 12 && r.json.wallet.gold === 5000, 'load A', r.json.wallet);
  r = await api('/api/load?key=unknownkey12345');
  ok(r.json.ok && !r.json.found, 'load unknown');
  r = await post('/api/save', { key: 'x', save: saveA });
  ok(r.status === 400, 'save bad key rejected', r.status);

  // 출품
  r = await post('/api/market/list', { key: keyA, item: { kind: 'material', id: 'iron' }, qty: 3, price: 700 });
  ok(r.json.ok && r.json.listing.label === '철', 'list material label', r.json.listing);
  const lIron = r.json.listing.id;
  ok(r.json.wallet.materials.iron === 6, 'list removes material from wallet', r.json.wallet.materials);
  r = await post('/api/market/list', { key: keyA, item: { kind: 'weapon', id: 'iron' }, price: 2000 });
  ok(r.json.ok && r.json.listing.label.includes('철검') && r.json.listing.label.includes('품질'), 'list weapon label', r.json.listing);
  const lWeapon = r.json.listing.id;
  r = await post('/api/market/list', { key: keyA, item: { kind: 'weapon', id: 'iron' }, price: 2000 });
  ok(r.status === 400 && ['not_owned', 'already_listed'].includes(r.json.error), 'cannot list twice', r.json);

  // 목록
  r = await api('/api/market');
  ok(r.json.listings.length >= 2, 'market list', r.json.listings.length);
  ok(r.json.listings.every((l) => l.sellerKey === undefined), 'seller key hidden');

  // 자기 물건 못 산다
  r = await post('/api/market/buy', { key: keyA, listingId: lIron });
  ok(r.status === 400 && r.json.error === 'self', 'self buy blocked', r.json);

  // B가 재료 구매
  let goldA = 5000, goldB = 3000;
  r = await post('/api/market/buy', { key: keyB, listingId: lIron });
  ok(r.json.ok, 'B buys material', r.json);
  ok(r.json.wallet.gold === goldB - 700 && r.json.wallet.materials.iron === 3, 'B wallet updated', r.json.wallet);
  let la = await api('/api/load?key=' + keyA);
  ok(la.json.wallet.gold === goldA + 700, 'A gold credited', la.json.wallet.gold);
  r = await post('/api/market/buy', { key: keyB, listingId: lIron });
  ok(r.status === 404, 'sold listing gone', r.json);

  // B가 무기 구매
  r = await post('/api/market/buy', { key: keyB, listingId: lWeapon });
  ok(r.json.ok && r.json.wallet.owned.includes('iron'), 'B buys weapon', r.json.wallet);
  la = await api('/api/load?key=' + keyA);
  ok(la.json.wallet.gold === goldA + 700 + 2000, 'A gold credited for weapon', la.json.wallet.gold);

  // 골드 부족
  await post('/api/market/list', { key: keyA, item: { kind: 'material', id: 'stone' }, qty: 4, price: 999999 });
  const all = await api('/api/market');
  const expensive = all.json.listings.find((l) => l.price === 999999);
  r = await post('/api/market/buy', { key: keyB, listingId: expensive.id });
  ok(r.status === 400 && r.json.error === 'no_gold', 'no gold blocked', r.json);

  // 취소 → 반환
  r = await post('/api/market/cancel', { key: keyA, listingId: expensive.id });
  ok(r.json.ok && r.json.wallet.materials.stone === 4, 'cancel returns item', r.json.wallet.materials);
  r = await post('/api/market/cancel', { key: keyB, listingId: 'nope' });
  ok(r.status === 404, 'cancel unknown', r.json);

  // 잘못된 가격/아이템
  r = await post('/api/market/list', { key: keyA, item: { kind: 'material', id: 'iron' }, qty: 1, price: 0 });
  ok(r.status === 400, 'price 0 rejected');
  r = await post('/api/market/list', { key: keyA, item: { kind: 'weapon', id: 'excalibur' }, price: 100 });
  ok(r.status === 400, 'unknown item rejected');

  // 이미 보유한 무기 수신 불가
  await post('/api/market/list', { key: keyB, item: { kind: 'material', id: 'iron' }, qty: 1, price: 100 });
  const cheap = (await api('/api/market')).json.listings.find((l) => l.price === 100);
  const saveA2 = (await api('/api/load?key=' + keyA)).json.save;
  saveA2.owned.push('katana');
  await post('/api/save', { key: keyA, name: '테스터A', save: saveA2 });
  r = await post('/api/market/buy', { key: keyA, listingId: cheap.id });
  ok(r.json.ok, 'A buys cheap iron');

  // 품질·강화 그대로 무기 거래
  const saveA3 = (await api('/api/load?key=' + keyA)).json.save;
  saveA3.owned.push('katana');
  saveA3.qual = saveA3.qual || {};
  saveA3.enh = saveA3.enh || {};
  saveA3.qual.katana = 87;
  saveA3.enh.katana = 5;
  await post('/api/save', { key: keyA, name: '테스터A', save: saveA3 });
  r = await post('/api/market/list', { key: keyA, item: { kind: 'weapon', id: 'katana', quality: 87, enh: 5 }, price: 9000 });
  ok(r.json.ok && r.json.listing.label.includes('품질 87%') && r.json.listing.label.includes('+5'), 'quality listing label', r.json.listing);
  const lQ = r.json.listing.id;
  const saveB3 = (await api('/api/load?key=' + keyB)).json.save;
  saveB3.gold = 20000;
  await post('/api/save', { key: keyB, name: '테스터B', save: saveB3 });
  r = await post('/api/market/buy', { key: keyB, listingId: lQ });
  ok(r.json.ok && r.json.wallet.qual.katana === 87 && r.json.wallet.enh.katana === 5, 'quality preserved on trade', r.json.wallet);

  // 저장에 새 필드가 유지된다
  const newSave = { name: '신규', level: 3, gold: 700, stats: { hp: 2, atk: 1, def: 0, mp: 1 }, materials: { slimeGel: 4 }, owned: ['wood', 'stone'], qual: { wood: 100, stone: 66 }, enh: { wood: 0, stone: 2 }, items: { soup: 1, protect: 2 }, potions: { hp: 2, mp: 1 }, skillsOwned: ['strike', 'regen'], skillsEquipped: ['strike', 'regen', null, null], weapon: 'stone', zone: 'goblin', questIndex: 2, questProgress: 3, dashUpgraded: false, daily: '2026-11-29' };
  await post('/api/save', { key: keyB, name: '신규', save: newSave });
  r = await api('/api/load?key=' + keyB);
  ok(r.json.save.qual.stone === 66 && r.json.save.items.protect === 2 && r.json.save.stats.atk === 1 && r.json.save.questIndex === 2, 'new save fields persisted', r.json.save);

  // 랭킹 없음(삭제) — healthz 카운트
  const h2 = await api('/healthz');
  ok(h2.json.saves >= 2 && typeof h2.json.listings === 'number', 'healthz counts', h2.json);

  console.log(`\n${pass} checks passed${process.exitCode ? ' (with failures)' : ''}`);
  await sleep(200);
  server.close();
})();
