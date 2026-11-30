'use strict';
/* 제없알 1세계 재현 검증 — 데이터·지형·시설·퀘스트·품질·강화 규칙 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

let pass = 0;
const ok = (cond, name, extra) => {
  if (cond) { pass++; console.log('✓', name); return; }
  console.error('✗', name, extra === undefined ? '' : JSON.stringify(extra));
  process.exitCode = 1;
};

(async () => {
  const tmp = path.join(__dirname, '.data-replica.mjs');
  fs.copyFileSync(path.join(__dirname, '..', 'public', 'js', 'data.js'), tmp);
  const D = await import('file://' + tmp);

  /* ── 구역 ─────────────────────────────── */
  const zoneIds = D.ZONES.map((z) => z.id);
  ok(D.ZONES.length === 16, '16개 구역(루나마을 + 15 사냥터)', D.ZONES.length);
  for (const id of ['luna', 'goblin', 'bluewater', 'cave', 'desert', 'lava', 'abyss', 'maple', 'dojo', 'hongwol', 'gateway', 'glacier', 'edge', 'winter1', 'winter2', 'winter3']) {
    ok(zoneIds.includes(id), `구역 존재: ${id}`);
  }
  ok(D.ZONE_BY_ID.goblin.range === '1~5', '고블린 마을 1~5');
  ok(D.ZONE_BY_ID.cave.range === '5~10', '지하 동굴 5~10');
  ok(D.ZONE_BY_ID.desert.range === '10~25', '고대 사막 10~25');
  ok(D.ZONE_BY_ID.lava.range === '25~28', '심층 용암 호수 25~28');
  ok(D.ZONE_BY_ID.maple.range === '28~35', '메이플 월드 28~35');
  ok(D.ZONE_BY_ID.dojo.range === '35~40', '무사관 35~40');
  ok(D.ZONE_BY_ID.glacier.range === '40~45', '파라밤 빙하 40~45');
  ok(D.ZONE_BY_ID.edge.range === '45~50', '빙하의 일각지대 45~50');
  ok(D.ZONE_BY_ID.winter1.range === '50~52', '겨울성 1관문 50~52');
  ok(D.ZONE_BY_ID.winter2.range === '52~55', '겨울성 2관문 52~55');
  ok(D.ZONE_BY_ID.winter3.range === '55', '겨울성 3관문 55');
  ok(D.ZONE_BY_ID.abyss.range === '55', '나락화 55');
  ok(!!D.ZONE_BY_ID.bluewater, '푸른 색의 물 존재');

  /* ── 동선 ─────────────────────────────── */
  const edges = new Set();
  for (const [from, list] of Object.entries(D.GATES)) {
    for (const g of list) {
      ok(!!D.ZONE_BY_ID[g.to], `문 대상 유효: ${from} → ${g.to}`);
      edges.add(from + '>' + g.to);
    }
  }
  ok(edges.has('luna>goblin') && edges.has('goblin>luna'), '루나마을 ↔ 고블린 마을');
  ok(edges.has('goblin>cave'), '고블린 마을 서쪽 → 지하 동굴');
  ok(edges.has('goblin>bluewater'), '고블린 마을 동쪽 → 푸른 색의 물');
  ok(edges.has('bluewater>desert'), '푸른 색의 물 건너 → 고대 사막');
  ok(edges.has('cave>lava'), '지하 동굴 가장 깊은 곳 → 심층 용암 호수');
  ok(edges.has('lava>abyss'), '심층 용암 호수 → 나락화');
  ok(edges.has('desert>maple'), '고대 사막 → 메이플 월드');
  ok(!edges.has('lava>maple'), '용암 호수는 메이플 월드와 직접 이어지지 않는다(제없알 동선)');
  ok(edges.has('dojo>hongwol'), '무사관 → 홍월단');
  ok(edges.has('winter3>gateway'), '겨울성 3관문 → ???');
  ok(edges.has('maple>dojo'), '메이플 월드 → 무사관');
  ok(edges.has('dojo>glacier'), '무사관 → 파라밤 빙하');
  ok(edges.has('glacier>edge'), '파라밤 빙하 → 빙하의 일각지대');
  ok(edges.has('edge>winter1') && edges.has('winter1>winter2') && edges.has('winter2>winter3'), '겨울성 1→2→3관문');
  // 왕복 가능
  for (const e of [...edges]) {
    const [a, b] = e.split('>');
    if (a === 'luna' && b === 'goblin') continue;
    ok(edges.has(b + '>' + a), `왕복 문: ${a} ↔ ${b}`);
  }
  // BFS 도달성
  const seen = new Set(['luna']);
  const q = ['luna'];
  while (q.length) {
    const cur = q.shift();
    for (const g of D.GATES[cur] || []) if (!seen.has(g.to)) { seen.add(g.to); q.push(g.to); }
  }
  ok(seen.size === 16, '루나마을에서 모든 구역 도달 가능', [...zoneIds].filter((z) => !seen.has(z)));

  /* ── 마을 시설 7종 ────────────────────── */
  const facIds = D.FACILITIES.map((f) => f.id);
  for (const id of ['craft', 'enhance', 'pawn', 'general', 'alchemy', 'salvage', 'daily']) {
    ok(facIds.includes(id), `마을 시설: ${id}`);
  }
  ok(facIds.includes('guide'), '길잡이 이슬');
  ok(D.FACILITY_BY_ID.pawn.x > 0, '전당포는 스폰 오른쪽(x>0)');
  ok(D.FACILITY_BY_ID.craft.x < 0, '무기 제작소는 왼쪽');
  ok(D.DAILY_REWARD === 7000, '1일 보상 7,000G');
  ok(D.DASH_UPGRADE_COST === 25000, '대시 업그레이드 25,000G');

  /* ── 장신구(악세사리) ──────────────────── */
  ok(Array.isArray(D.ACCESSORIES) && D.ACCESSORIES.length >= 6, '장신구 6종 이상', D.ACCESSORIES.length);
  ok(D.ACC_SLOTS.length === 3, '장신구 3슬롯');
  ok(D.ACC_SLOTS.map((x) => x.id).join(',') === 'ring,neck,ear', '슬롯 = 반지·목걸이·귀걸이');
  for (const a of D.ACCESSORIES) {
    ok(D.ACC_SLOTS.some((sl) => sl.id === a.slot), `장신구 슬롯 유효: ${a.id}`);
    ok(Object.keys(a.mats || {}).every((m) => D.MATERIALS[m]), `장신구 재료 유효: ${a.id}`);
    const hi = D.accStats(a, 100, 0), lo = D.accStats(a, 1, 0);
    ok(hi.atk >= lo.atk, `품질이 높으면 능력치가 높다: ${a.id}`, [lo.atk, hi.atk]);
    ok(D.accStats(a, 100, 5).atk >= hi.atk, `강화하면 능력치가 오른다: ${a.id}`);
  }
  for (const a of D.ACCESSORIES) {
    ok(D.ALCHEMY.some((r) => r.out && r.out.kind === 'acc' && r.out.acc === a.id), `조합소에서 제작 가능: ${a.id}`);
  }
  ok(D.ACC_ENHANCE_COST(0) < D.ACC_ENHANCE_COST(5), '장신구 강화 비용은 단계마다 오른다');
  ok(D.QUESTS.some((q) => q.goal.zone === 'hongwol'), '길잡이 퀘스트 — 홍월단');
  ok(D.QUESTS.some((q) => q.goal.zone === 'winter3' && q.goal.kind === 'boss'), '길잡이 퀘스트 — 겨울성 수호신');

  /* ── 한 장의 땅 (월드 배치) ─────────────── */
  ok(!!D.WORLD && D.WORLD.zones, '월드 배치 데이터');
  for (const z of D.ZONES) ok(!!D.WORLD.zones[z.id], `월드 좌표 존재: ${z.id}`);
  const placed = Object.entries(D.WORLD.zones);
  let overlap = 0;
  for (let i = 0; i < placed.length; i++) {
    for (let j = i + 1; j < placed.length; j++) {
      const a = placed[i][1], b = placed[j][1];
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d < a.r + b.r) overlap++;
    }
  }
  ok(overlap === 0, '구역 경계가 서로 겹치지 않는다', overlap);
  for (const [from, list] of Object.entries(D.GATES)) {
    for (const g of list) {
      const a = D.WORLD.zones[from], b = D.WORLD.zones[g.to];
      if (!a || !b) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      ok(d - a.r - b.r < 190, `연결로가 너무 길지 않다: ${from}→${g.to} (${Math.round(d - a.r - b.r)}m)`);
    }
  }

  /* ── 무기 · 품질 ──────────────────────── */
  ok(D.WEAPONS.length === 13, '무기 13종', D.WEAPONS.length);
  const tree = D.WEAPONS.map((w) => w.id).join(',');
  ok(tree.startsWith('wood,stone,iron,steel,oath'), '무기 트리 시작', tree);
  ok(tree.includes('desert') && tree.includes('mummySlayer') && tree.includes('golemBreaker') && tree.includes('magma'), '사막·용암 무기');
  ok(tree.endsWith('katana,blood,frost,winterguard'), '후반 무기 트리', tree);
  for (const w of D.WEAPONS) {
    ok(typeof w.atk === 'number' && w.atk > 0 && typeof w.aspd === 'number' && typeof w.level === 'number', `무기 데이터: ${w.name}`);
    if (w.id !== 'wood') ok(w.craft > 0 && w.cost > 0 && Object.keys(w.mats).length > 0, `제작 조건: ${w.name}`);
  }
  ok(D.qualityMult(1) < D.qualityMult(50) && D.qualityMult(50) < D.qualityMult(100), '품질 배율 단조 증가');
  ok(Math.abs(D.qualityMult(100) - 1) < 1e-9 && Math.abs(D.qualityMult(1) - 0.406) < 1e-6, '품질 1%/100% 배율', [D.qualityMult(1), D.qualityMult(100)]);
  const kat = D.WEAPON_BY_ID.katana;
  ok(D.weaponAtk(kat, 0, 100) > D.weaponAtk(kat, 0, 40), '낮은 품질은 약하다');
  ok(D.weaponAtk(kat, 5, 100) > D.weaponAtk(kat, 0, 100), '강화는 공격력을 올린다');
  ok(D.MAX_ENHANCE === Infinity, '강화 상한 없음');
  ok(D.enhanceCost(D.WEAPONS[0], 20).stone === undefined, '강화는 골드만 소모', D.enhanceCost(D.WEAPONS[0], 20));
  ok(D.enhanceRate(20).success > 0 && D.enhanceRate(20).success < D.enhanceRate(14).success, '15강 이후 확률 곡선', [D.enhanceRate(14), D.enhanceRate(20)]);
  const r0 = D.enhanceRate(0), r9 = D.enhanceRate(9), r14 = D.enhanceRate(14);
  ok(r0.success === 1 && r9.success < r0.success && r14.success < r9.success, '단계가 높을수록 성공률 하락', [r0.success, r9.success, r14.success]);
  ok(r9.drop > 0 && r14.drop > 0, '실패 시 하락 확률 존재');

  /* ── 재료 · 조합 ──────────────────────── */
  ok(D.MATERIALS.brokenBlood && D.MATERIALS.bloodShard && D.MATERIALS.goblinCore && D.MATERIALS.katanaLeather, '핵심 전리품');
  const bloodRecipe = D.ALCHEMY.find((a) => a.id === 'brokenBlood');
  ok(bloodRecipe && bloodRecipe.mats.bloodShard === 10, '부러진 선혈도 파편 10개 조합');
  const stoneRecipe = D.ALCHEMY.find((a) => a.id === 'primordialStone');
  ok(stoneRecipe && stoneRecipe.mats.hardSkin === 15 && stoneRecipe.mats.brightCrystal === 15 && stoneRecipe.mats.warmCold === 15, '태초의 암석 조합');
  ok(D.ALCHEMY.some((a) => a.out.item === 'soup'), '망각의 스프 조합');
  ok(D.ALCHEMY.some((a) => a.out.potion === 'hp') && D.ALCHEMY.some((a) => a.out.potion === 'mp'), '체력·마나 포션 조합');

  /* ── 스킬 ─────────────────────────────── */
  for (const id of ['strike', 'regen', 'multislash', 'harden', 'sandstorm', 'iai', 'bloodslash', 'rubberSkin', 'destructionBeam', 'gwangmyeong']) {
    ok(!!D.SKILLS[id], `스킬: ${id}`);
  }
  ok(D.SKILLS.iai.power === 5.0, '일섬 500%');
  ok(D.SKILLS.bloodslash.power === 0.45 && D.SKILLS.bloodslash.hits === 7, '선혈 슬래쉬 45%×7');
  ok(D.SKILLS.sandstorm.hits === 8, '샌드스톰 8연타');
  ok(D.SKILLS.harden.buff.def === 0.6, '경질화 피해 감소');

  /* ── 퀘스트 ───────────────────────────── */
  ok(D.QUESTS.length === 17, '길잡이 퀘스트 17단계', D.QUESTS.length);
  const quests = D.QUESTS;
  ok(quests[0].goal.kind === 'kill' && quests[0].goal.type === 'goblin' && quests[0].goal.count === 10, '1단계 고블린 10마리');
  ok(quests[1].goal.kind === 'sell', '2단계 전리품 판매');
  ok(quests[2].goal.type === 'slime' && quests[2].goal.count === 5, '3단계 슬라임 5마리');
  ok(quests[3].goal.kind === 'craft' && quests[3].goal.weapon === 'stone', '4단계 돌검 제작');
  ok(quests[4].goal.kind === 'boss' && quests[4].goal.zone === 'goblin', '5단계 갑옷 고블린');
  ok(quests[5].goal.type === 'caveGolem' && quests[5].goal.count === 6, '6단계 동굴 골렘 6마리');
  ok(quests[6].goal.weapon === 'iron' && quests[7].goal.weapon === 'steel', '7~8단계 철검→강철대검');
  ok(quests[8].goal.type === 'sandSlime' && quests[9].goal.type === 'mummy' && quests[10].goal.type === 'pyramidGuardian', '9~11단계 사막');
  ok(quests[11].goal.type === 'lavaGolem' && quests[11].goal.count === 6, '12단계 용암 골렘');
  ok(quests[12].goal.type === 'samurai' && quests[12].goal.count === 6, '13단계 무사 6마리');
  ok(quests[13].goal.weapon === 'katana', '14단계 카타나 제작');
  ok(quests[14].goal.kind === 'boss' && quests[14].goal.zone === 'dojo', '15단계 선혈의 사무라이');
  ok(quests[14].reward.skills.includes('iai') && quests[14].reward.skills.includes('bloodslash'), '보상 일섬·선혈 슬래쉬');
  ok(quests.every((x) => x.reward && (x.reward.gold > 0 || x.reward.exp > 0)), '모든 단계 보상 존재');
  for (const step of quests) {
    if (step.goal.kind === 'kill' || step.goal.kind === 'boss') ok(!!D.ZONE_BY_ID[step.goal.zone], `퀘스트 구역 유효: ${step.title}`);
    if (step.goal.kind === 'craft') ok(!!D.WEAPON_BY_ID[step.goal.weapon], `퀘스트 무기 유효: ${step.title}`);
  }

  /* ── 보스 · 기믹 ──────────────────────── */
  const bossZones = ['goblin', 'dojo', 'winter1', 'winter2', 'winter3', 'abyss'];
  for (const id of bossZones) {
    const b = D.ZONE_BY_ID[id].boss;
    ok(!!b, `보스 존재: ${id}`);
    ok(!!b.mechanic, `보스 기믹: ${b.name || id}`);
    ok(b.hp >= 1200 && b.atk > 0 && typeof b.respawn === 'number', `보스 수치·리스폰: ${id}`);
  }
  ok(D.ZONE_BY_ID.goblin.boss.name === '갑옷 고블린' && D.ZONE_BY_ID.goblin.boss.mechanic === 'armorGoblin', '갑옷 고블린 기믹');
  ok(D.ZONE_BY_ID.dojo.boss.name === '선혈의 사무라이' && D.ZONE_BY_ID.dojo.boss.hp === 50000, '선혈의 사무라이 50K');
  ok(D.ZONE_BY_ID.winter1.boss.name === '타이탄 아머로드', '타이탄 아머로드');
  ok(D.ZONE_BY_ID.winter2.boss.name.includes('인큐네이션'), '파괴의 광선, 인큐네이션');
  ok(D.ZONE_BY_ID.winter3.boss.name === '겨울성의 수호신' && D.ZONE_BY_ID.winter3.boss.hp === 100000, '겨울성의 수호신 100K');
  ok(D.ZONE_BY_ID.abyss.boss.name === '나락화 수호자', '나락화 수호자');
  // 드롭 유효
  for (const z of D.ZONES) {
    for (const m of z.monsters || []) for (const d of m.drops || []) ok(!!D.MATERIALS[d[0]], `드롭 유효: ${m.name} ${d[0]}`);
    for (const d of (z.boss && z.boss.drops) || []) ok(!!D.MATERIALS[d[0]], `보스 드롭 유효: ${z.boss.name} ${d[0]}`);
  }
  ok(D.ZONE_BY_ID.dojo.boss.drops.some((d) => d[0] === 'bloodShard'), '선혈도 파편 드롭');
  ok(D.ZONE_BY_ID.dojo.boss.drops.some((d) => d[0] === 'brokenBlood'), '부러진 선혈도 드롭');
  // 사막 피라미드 수호자 고정 스폰
  ok((D.ZONE_BY_ID.desert.fixed || []).some((f) => f.type === 'pyramidGuardian'), '피라미드 수호자 고정 스폰');
  ok((D.ZONE_BY_ID.glacier.fixed || []).some((f) => f.type === 'snowman'), '눈사람 고정 스폰');
  // 광맥
  ok(D.ZONE_BY_ID.cave.ores && D.ZONE_BY_ID.cave.ores.count === 10, '지하 동굴 광맥');
  ok(D.ZONE_BY_ID.cave.ores.types.some((t) => t[0] === 'diamond'), '다이아 광맥');

  /* ── 광활한 스케일 ────────────────────── */
  ok(D.ZONE_BY_ID.desert.level === 10 && D.ZONE_BY_ID.desert.rec === 18, '사막 레벨대');
  ok(D.ZONE_BY_ID.winter3.boss.scale >= 2, '최종 보스 거대 스케일');

  /* ── 상태 기본값이 새 시스템을 담는다 ── */
  ok(D.STARTER_SKILLS.includes('strike') && D.STARTER_SKILLS.includes('regen'), '기초 스킬 강타·재생');
  ok(D.STATS.map((s) => s.id).join(',') === 'hp,atk,def,mp', '스탯 체력/데미지/방어/마나', D.STATS.map((s) => s.id));
  ok(D.DASH_UPGRADE.cd === 0 && D.DASH_UPGRADE.mana === 4, '대시 쿨타임 0 · 마나 4', D.DASH_UPGRADE);

  try { fs.unlinkSync(tmp); } catch (e) { /* ignore */ }
  console.log(`\n${pass} checks passed${process.exitCode ? ' (with failures)' : ''}`);
})();
