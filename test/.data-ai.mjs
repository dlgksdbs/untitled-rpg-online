/* 우매한 RPG — 제목 없는 RPG(제없알) 1세계 재현 데이터
   루나마을 7시설 · 무기 품질(1~100%) · 강화/재조합 · 길잡이 퀘스트 · 13개 사냥터 */

/* ── 무기 ────────────────────────────────────────────────
   quality: 제작 시 1~100% 랜덤. 데미지 배율 = 0.40 + 0.60 * 품질/100
   aspd: 공격 간격(초)  ·  reach: 추가 사거리
   craft: 제작 시간(초)  ·  level: 필요 레벨  ·  cost/mats: 재료 */
export const WEAPONS = [
  {
    id: 'wood', name: '나무검', tier: 0, atk: 12, len: 1.35, aspd: 0.44, reach: 2.5,
    blade: 0x9ac97a, hilt: 0x8a6a45, shape: 'wood',
    desc: '루나마을에서 처음 쥐는 나무검. 나뭇잎 냄새가 난다.',
    level: 1, cost: 0, mats: {}, craft: 0
  },
  {
    id: 'stone', name: '돌검', tier: 1, atk: 26, len: 1.5, aspd: 0.46, reach: 2.6,
    blade: 0x9aa3ac, hilt: 0x7a6a52, shape: 'stone',
    desc: '강가의 돌을 갈아 만든 투박한 검. 나무검보다 세 배 무겁다.',
    level: 2, cost: 300, mats: { stone: 3, slimeGel: 2 }, craft: 20
  },
  {
    id: 'iron', name: '철검', tier: 2, atk: 44, len: 1.6, aspd: 0.44, reach: 2.7,
    blade: 0xd0dae4, hilt: 0x6a5a48, shape: 'iron',
    desc: '지하 동굴의 철을 두드려 만든 정석적인 검.',
    level: 8, cost: 1200, mats: { iron: 5, stone: 2 }, craft: 30
  },
  {
    id: 'steel', name: '강철대검', tier: 3, atk: 72, len: 1.95, aspd: 0.54, reach: 3.0,
    blade: 0xdde8f4, hilt: 0x7c8a99, shape: 'great',
    desc: '고블린 코어를 녹여 넣은 묵직한 대검. 한 방이 무겁다.',
    level: 12, cost: 3000, mats: { iron: 8, goblinCore: 1 }, craft: 40
  },
  {
    id: 'oath', name: '맹세의 검', tier: 4, atk: 96, len: 1.75, aspd: 0.42, reach: 2.8,
    blade: 0xbfe6ff, hilt: 0xe8d9a8, shape: 'oath',
    desc: '푸른 빛을 머금은 검. 손잡이에 오래된 맹세가 새겨져 있다.',
    level: 18, cost: 6000, mats: { iron: 10, goldOre: 4, diamond: 1 }, craft: 45
  },
  {
    id: 'desert', name: '데저트의 전설', tier: 5, atk: 125, len: 1.85, aspd: 0.44, reach: 2.9,
    blade: 0xf0cf9a, hilt: 0x8a6a3a, shape: 'desert',
    desc: '고대 사막의 모래를 담아 만든 검. 모래바람이 함께 휘돈다.',
    level: 22, cost: 10000, mats: { sand: 12, goldOre: 6, sandCore: 2 }, craft: 50
  },
  {
    id: 'mummySlayer', name: '미라 학살자', tier: 5, atk: 118, len: 1.8, aspd: 0.40, reach: 2.9,
    blade: 0xd9c48a, hilt: 0x6a5a3a, shape: 'desert',
    desc: '미라의 붕대를 감아 만든 사막의 검. 미라에게 더 아프다.',
    level: 22, cost: 9500, mats: { sand: 10, mummyWrap: 8, goldOre: 5 }, craft: 50,
    bonus: { vs: 'mummy', mult: 1.5 }
  },
  {
    id: 'golemBreaker', name: '골렘 파괴자', tier: 6, atk: 150, len: 2.0, aspd: 0.56, reach: 3.1,
    blade: 0xb9a7c9, hilt: 0x5a4a5a, shape: 'great',
    desc: '골렘의 핵을 박아 넣은 대검. 돌과 바위를 부순다.',
    level: 27, cost: 16000, mats: { iron: 12, stone: 10, golemCore: 3 }, craft: 55
  },
  {
    id: 'magma', name: '마그마 대검', tier: 6, atk: 162, len: 2.05, aspd: 0.55, reach: 3.1,
    blade: 0xffa15c, hilt: 0x8a4a32, shape: 'magma',
    desc: '심층 용암 호수의 열기를 품은 대검. 손잡이가 따뜻하다.',
    level: 28, cost: 18000, mats: { lavaRock: 8, goldOre: 8, diamond: 2 }, craft: 60
  },
  {
    id: 'katana', name: '카타나', tier: 7, atk: 190, len: 1.95, aspd: 0.36, reach: 3.0,
    blade: 0xf3f7ff, hilt: 0x5b3a4a, shape: 'katana',
    desc: '메이플 월드의 무사들이 쓰던 가느다란 칼. 바람을 가른다.',
    level: 35, cost: 25000, mats: { iron: 10, katanaLeather: 3, goldOre: 10 }, craft: 60
  },
  {
    id: 'blood', name: '선혈도', tier: 8, atk: 232, len: 2.0, aspd: 0.34, reach: 3.0,
    blade: 0xff8fa8, hilt: 0x6a2f45, shape: 'blood',
    desc: '부러진 선혈도를 다시 벼린 칼. 베면 반드시 출혈이 난다.',
    level: 42, cost: 40000, mats: { brokenBlood: 1, goldOre: 15, diamond: 4 }, craft: 75,
    bonus: { bleed: 1 }
  },
  {
    id: 'frost', name: '냉기의 검', tier: 8, atk: 226, len: 2.0, aspd: 0.36, reach: 3.0,
    blade: 0xd9f0ff, hilt: 0x9fc3e8, shape: 'frost',
    desc: '빙하의 냉기를 벼린 검. 눈송이가 맺혀 있다.',
    level: 45, cost: 38000, mats: { frostCrystal: 15, diamond: 6, goldOre: 12 }, craft: 75
  },
  {
    id: 'winterguard', name: '겨울성의 재보', tier: 9, atk: 320, len: 2.15, aspd: 0.40, reach: 3.2,
    blade: 0xeaf6ff, hilt: 0xd8b04a, shape: 'relic',
    desc: '겨울성 세 관문의 태초 조각을 뭉쳐 만든 1세계의 종결검.',
    level: 52, cost: 90000, mats: { primordialStone: 1, primordialElectric: 1, primordialLight: 1, primordialOre: 1, goldOre: 30, diamond: 10 }, craft: 90
  }
];

export const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

/* 품질 배율: 1% → 0.406 · 50% → 0.70 · 100% → 1.00 */
export const qualityMult = (q) => 0.40 + 0.60 * (Math.max(1, Math.min(100, q || 1)) / 100);
// 강화 상한 없음 — 골드만 있으면 계속 올릴 수 있다
export const MAX_ENHANCE = Infinity;

export const weaponAtk = (w, enh = 0, q = 100) =>
  Math.max(1, Math.round(w.atk * qualityMult(q) * (1 + (enh || 0) * 0.06)));

/* 강화 성공/유지/하락 확률 — 제없알처럼 높은 단계에서 떨어진다 */
export const ENHANCE_RATES = [
  { upTo: 3, success: 1.00, stay: 0.00, drop: 0.00 },
  { upTo: 5, success: 0.90, stay: 0.10, drop: 0.00 },
  { upTo: 7, success: 0.75, stay: 0.15, drop: 0.10 },
  { upTo: 9, success: 0.58, stay: 0.22, drop: 0.20 },
  { upTo: 11, success: 0.42, stay: 0.28, drop: 0.30 },
  { upTo: 13, success: 0.30, stay: 0.32, drop: 0.38 },
  { upTo: 15, success: 0.20, stay: 0.35, drop: 0.45 }
];
export const enhanceRate = (level) => {
  const r = ENHANCE_RATES.find((x) => level < x.upTo);
  if (r) return r;
  // +15 이후 — 계속 어려워지지만 0으로 막히지 않는 완만한 곡선
  const over = level - 14;
  const success = Math.max(0.04, 0.17 * Math.pow(0.92, over));
  const stay = Math.min(0.6, 0.35 + over * 0.012);
  return { success, stay, drop: Math.max(0, 1 - success - stay) };
};

/* 강화는 오직 골드 — 재료 없이 계속 강화할 수 있다 */
export const enhanceCost = (weapon, level) => ({
  gold: Math.round(400 + (weapon.cost || 0) * 0.06 + 220 * Math.pow(level + 1, 1.72))
});

/* ── 재료 · 전리품 ─────────────────────────────────────── */
export const MATERIALS = {
  goblinBlood: { name: '고블린의 피', icon: '🩸', color: '#b84a4a', price: 30 },
  slimeGel: { name: '슬라임 점액', icon: '🫧', color: '#a8e6cf', price: 26 },
  goblinHide: { name: '고블린 가죽', icon: '🍃', color: '#b9dd8a', price: 45 },
  goblinCore: { name: '고블린 코어', icon: '🟢', color: '#7fd86a', price: 1800 },
  stone: { name: '돌', icon: '🪨', color: '#b9b4a8', price: 45 },
  iron: { name: '철', icon: '⛏️', color: '#cfd8e3', price: 95 },
  goldOre: { name: '금', icon: '✨', color: '#f5d67b', price: 240 },
  diamond: { name: '다이아', icon: '💎', color: '#9fe8ff', price: 650 },
  golemCore: { name: '골렘 핵', icon: '🔮', color: '#c8b6ff', price: 420 },
  sand: { name: '모래', icon: '🏖️', color: '#f0cf9a', price: 18 },
  sandCore: { name: '사막 모래핵', icon: '🏺', color: '#e8c07a', price: 780 },
  mummyWrap: { name: '미라 붕대', icon: '🧻', color: '#d8c9a0', price: 130 },
  lavaRock: { name: '용암석', icon: '🌋', color: '#ff9d6b', price: 320 },
  manaStone: { name: '마나석', icon: '🔷', color: '#7fd0ff', price: 1500 },
  katanaLeather: { name: '카타나 가죽', icon: '🟫', color: '#a87a52', price: 1200 },
  bloodShard: { name: '부러진 선혈도 파편', icon: '🌸', color: '#ffa9bd', price: 900 },
  brokenBlood: { name: '부러진 선혈도', icon: '🗡️', color: '#ff8fa8', price: 7200 },
  frostCrystal: { name: '냉기 결정', icon: '❄️', color: '#bfe9ff', price: 800 },
  snowball: { name: '눈덩이', icon: '⛄', color: '#eaf6ff', price: 60 },
  yetiFur: { name: '예티 가죽', icon: '🧶', color: '#e8e0d0', price: 420 },
  hardSkin: { name: '딱딱한 피부', icon: '🛡️', color: '#b8c8d8', price: 5000 },
  brightCrystal: { name: '눈부신 결정', icon: '💠', color: '#fff0a8', price: 5000 },
  warmCold: { name: '따스한 냉기', icon: '🌬️', color: '#d8f0ff', price: 5000 },
  primordialElectric: { name: '태초의 전기', icon: '⚡', color: '#ffe46a', price: 15000 },
  primordialLight: { name: '태초의 빛', icon: '🌟', color: '#fff6c8', price: 15000 },
  primordialOre: { name: '태초의 광물', icon: '🪙', color: '#ffd88a', price: 15000 },
  primordialStone: { name: '태초의 암석', icon: '🗿', color: '#c8d8e8', price: 45000 },
  ash: { name: '재', icon: '🌫️', color: '#b8b0a8', price: 12 }
};

/* 전당포 판매가 · 잡화점 구매가 */
export const pawnPrice = (id, qty = 1) => Math.round(((MATERIALS[id] && MATERIALS[id].price) || 10) * qty);

/* ── 스킬 ──────────────────────────────────────────────── */
export const SKILLS = {
  strike: {
    id: 'strike', name: '강타', icon: '💥', mana: 10, cd: 5, type: 'strike',
    power: 2.1, radius: 4.2, arc: 100,
    desc: '검을 크게 휘둘러 전방의 적을 강하게 내려친다. (210%)'
  },
  regen: {
    id: 'regen', name: '재생', icon: '🌱', mana: 15, cd: 20, type: 'regen',
    heal: 0.30, dur: 5,
    desc: '5초 동안 최대 체력의 30%를 회복한다.'
  },
  multislash: {
    id: 'multislash', name: '연속베기', icon: '🌀', mana: 16, cd: 7, type: 'multi',
    power: 0.85, hits: 4, radius: 4.6, arc: 140,
    desc: '전방을 빠르게 네 번 베어낸다. (85% ×4)'
  },
  harden: {
    id: 'harden', name: '경질화', icon: '🛡️', mana: 16, cd: 20, type: 'buff',
    buff: { def: 0.6, dur: 8 },
    desc: '8초간 받는 피해를 60% 줄인다. (방어 +25% 감성)'
  },
  sandstorm: {
    id: 'sandstorm', name: '샌드스톰', icon: '🌪️', mana: 26, cd: 12, type: 'storm',
    power: 0.45, hits: 8, radius: 6.5, dur: 2.2, speed: 1.6,
    desc: '모래 폭풍이 휘감으며 이동속도가 오르고 주변을 8번 베어낸다.'
  },
  iai: {
    id: 'iai', name: '일섬', icon: '⚡', mana: 22, cd: 10, type: 'iai',
    power: 5.0, range: 9.5, width: 3.0,
    desc: '앞으로 미끄러지듯 돌진하며 길게 한 번 벤다. (500%, 출혈)'
  },
  bloodslash: {
    id: 'bloodslash', name: '선혈 슬래쉬', icon: '🌸', mana: 30, cd: 12, type: 'cone',
    power: 0.45, hits: 7, radius: 6.6, arc: 150,
    desc: '전방을 일곱 번 연속으로 벤다. (45% ×7, 출혈)'
  },
  rubberSkin: {
    id: 'rubberSkin', name: '고무 피부', icon: '🟣', mana: 20, cd: 25, type: 'buff',
    buff: { def: 0.5, dur: 10 },
    desc: '10초간 몸이 고무처럼 늘어나 받는 피해를 50% 줄인다.'
  },
  destructionBeam: {
    id: 'destructionBeam', name: '파괴광선', icon: '🔆', mana: 40, cd: 14, type: 'beam',
    power: 4.5, range: 16, width: 2.4,
    desc: '바라보는 방향으로 파괴의 광선을 발사한다. (450%)'
  },
  gwangmyeong: {
    id: 'gwangmyeong', name: '광명', icon: '🌟', mana: 0, cd: 5, type: 'gwangmyeong',
    desc: '남은 마나의 50%를 태워 빛을 발산한다. 사용 마나 × 5 피해. (제없알 전설의 쓰레기 스킬)'
  }
};

export const STARTER_SKILLS = ['strike', 'regen'];

/* ── 사냥터 (제없알 1세계) ─────────────────────────────── */
export const ZONES = [
  {
    id: 'luna', num: 0, name: '루나마을', sub: '낡은 봉인으로 바다에 남겨진 시작의 마을', safe: true, level: 1,
    palette: { sky: 0x9ec9e8, fog: 0xc6dcea, ground: 0x7fb45e, path: 0xc0b295, accent: 0xd7b56a },
    theme: 'luna'
  },
  {
    id: 'goblin', num: 1, name: '고블린 마을', sub: '무기만 있다면 해가 없는 몬스터들이 득실한 곳', level: 1, rec: 3,
    palette: { sky: 0x9dbfd8, fog: 0xb4cbbb, ground: 0x5e8a44, path: 0x8a6f4a, accent: 0xd98fa6 },
    theme: 'goblin',
    monsters: [
      { type: 'slime', name: '슬라임', lv: 1, hp: 38, atk: 7, speed: 1.4, exp: 16, gold: 8, count: 14, scale: 1, drops: [['slimeGel', 0.75]] },
      { type: 'goblin', name: '고블린', lv: 2, hp: 58, atk: 11, speed: 2.0, exp: 20, gold: 11, count: 15, scale: 1, drops: [['goblinBlood', 0.8], ['goblinHide', 0.3]] }
    ],
    boss: {
      type: 'armorGoblin', name: '갑옷 고블린', title: '고블린 마을의 보스', lv: 5,
      hp: 1200, atk: 22, exp: 800, gold: 900, scale: 1.7, mechanic: 'armorGoblin', respawn: 60,
      drops: [['goblinBlood', 1], ['goblinCore', 0.10], ['iron', 0.35], ['stone', 0.6]]
    },
    skills: [['multislash', 0.012]]
  },
  {
    id: 'bluewater', num: 2, name: '푸른 색의 물', sub: '푸른 색의 물로 이루어진 호수 · 건너면 고대 사막', level: 1, rec: 1, safe: true,
    palette: { sky: 0x9fd0e8, fog: 0xc0e0ee, ground: 0x5a9ab0, path: 0xcbb488, accent: 0x9fe0f0 },
    theme: 'bluewater'
  },
  {
    id: 'cave', num: 3, name: '지하 동굴', sub: '동굴의 필수 세 가지 구역 — 철과 금, 그리고 다이아', level: 5, rec: 8,
    palette: { sky: 0x1a2230, fog: 0x2a3446, ground: 0x4a5468, path: 0x5f6a84, accent: 0x7fd6e8 },
    theme: 'cave',
    monsters: [
      { type: 'caveGolem', name: '동굴 골렘', lv: 7, hp: 300, atk: 25, speed: 1.6, exp: 95, gold: 42, count: 16, scale: 1, drops: [['iron', 0.65], ['stone', 0.55], ['goldOre', 0.12], ['diamond', 0.04]] }
    ],
    skills: [['harden', 0.012]],
    ores: { count: 10, types: [['iron', 0.6], ['goldOre', 0.3], ['diamond', 0.1]] }
  },
  {
    id: 'desert', num: 4, name: '고대 사막', sub: '지원 없이는 살아갈 수 없는 위험한 지역', level: 10, rec: 18,
    palette: { sky: 0xd9b98a, fog: 0xe0c9a4, ground: 0xc9a86e, path: 0xcbb488, accent: 0x7fa89a },
    theme: 'desert',
    monsters: [
      { type: 'sandSlime', name: '샌드 슬라임', lv: 12, hp: 820, atk: 40, speed: 1.8, exp: 260, gold: 120, count: 14, scale: 1.1, slow: 0.45, drops: [['sand', 0.9], ['slimeGel', 0.4]] },
      { type: 'mummy', name: '미라', lv: 16, hp: 1300, atk: 54, speed: 1.7, exp: 400, gold: 190, count: 14, scale: 1.05, curse: 0.5, drops: [['mummyWrap', 0.7], ['sand', 0.5], ['goldOre', 0.1]] },
      { type: 'pyramidGuardian', name: '피라미드 수호자', lv: 20, hp: 2600, atk: 74, speed: 3.0, exp: 760, gold: 380, count: 6, scale: 1.15, drops: [['sandCore', 0.7], ['diamond', 0.15], ['goldOre', 0.4]] }
    ],
    fixed: [
      { type: 'pyramidGuardian', name: '피라미드 수호자', lv: 20, hp: 2600, atk: 74, speed: 3.0, exp: 760, gold: 380, count: 3, scale: 1.25, drops: [['sandCore', 0.7], ['diamond', 0.15], ['goldOre', 0.4]], at: [0, -52], spread: 10 }
    ],
    skills: [['sandstorm', 0.014]]
  },
  {
    id: 'lava', num: 5, name: '심층 용암 호수', sub: '용암보다 위험한 생물들의 거처', level: 25, rec: 27,
    palette: { sky: 0x8a3a2a, fog: 0xb8674a, ground: 0x4a3230, path: 0x6a4a40, accent: 0xff7a3a },
    theme: 'lava',
    monsters: [
      { type: 'lavaGolem', name: '용암 골렘', lv: 26, hp: 5400, atk: 103, speed: 1.5, exp: 1250, gold: 520, count: 10, scale: 1.2, drops: [['lavaRock', 0.8], ['stone', 0.4], ['goldOre', 0.2], ['diamond', 0.06]] },
      { type: 'magmaBlaster', name: '마그마 블래스터', lv: 27, hp: 4300, atk: 114, speed: 2.1, exp: 1100, gold: 480, count: 9, scale: 1.0, ranged: true, drops: [['lavaRock', 0.75], ['ash', 0.5], ['manaStone', 0.02]] }
    ],
    skills: [['rubberSkin', 0.01]]
  },
  {
    id: 'maple', num: 6, name: '메이플 월드', sub: '봄 그대로의 모습을 비추는 무사들의 안식처', level: 28, rec: 31,
    palette: { sky: 0xc9a0a8, fog: 0xd8b8bc, ground: 0x87975f, path: 0x9a9488, accent: 0xc97f98 },
    theme: 'maple',
    monsters: [
      { type: 'samurai', name: '무사', lv: 30, hp: 7200, atk: 130, speed: 2.4, exp: 1900, gold: 700, count: 14, scale: 1, drops: [['katanaLeather', 0.45], ['iron', 0.4], ['goldOre', 0.25]] }
    ],
    skills: [['multislash', 0.02]]
  },
  {
    id: 'dojo', num: 7, name: '무사관', sub: '비린 피 냄새가 코끝으로 진하게 느껴진다…', level: 35, rec: 38,
    palette: { sky: 0x6a2a3a, fog: 0x8a4a52, ground: 0x5a3a3a, path: 0x8a7a6a, accent: 0xff6a7a },
    theme: 'dojo',
    monsters: [
      { type: 'samurai', name: '무사관 검객', lv: 36, hp: 11000, atk: 172, speed: 2.5, exp: 2600, gold: 900, count: 8, scale: 1.08, elite: true, drops: [['katanaLeather', 0.6], ['bloodShard', 0.08]] }
    ],
    boss: {
      type: 'bloodSamurai', name: '선혈의 사무라이', title: '무사관의 주인', lv: 38,
      hp: 50000, atk: 275, exp: 9000, gold: 6000, scale: 1.6, mechanic: 'bloodSamurai', respawn: 45,
      drops: [['bloodShard', 0.55], ['brokenBlood', 0.02], ['katanaLeather', 0.4], ['goldOre', 0.8]]
    },
    skills: []
  },
  {
    id: 'glacier', num: 8, name: '파라밤 빙하', sub: '익숙치 않은 서리와 저 멀리 들리는 여왕의 노랫소리', level: 40, rec: 42,
    palette: { sky: 0xa8c8de, fog: 0xc0d6e4, ground: 0xd8e4ee, path: 0xb9c9d6, accent: 0x9fd0f0 },
    theme: 'glacier',
    monsters: [
      { type: 'snowman', name: '눈사람', lv: 42, hp: 14000, atk: 210, speed: 1.6, exp: 2600, gold: 800, count: 14, scale: 1.1, ranged: true, drops: [['snowball', 0.8], ['frostCrystal', 0.25]] }
    ],
    fixed: [
      { type: 'snowman', name: '눈사람', lv: 42, hp: 14000, atk: 210, speed: 1.6, exp: 2600, gold: 800, count: 4, scale: 1.1, ranged: true, drops: [['snowball', 0.8], ['frostCrystal', 0.25]], at: [-44, 26], spread: 12 }
    ],
    skills: [['harden', 0.015]]
  },
  {
    id: 'edge', num: 9, name: '빙하의 일각지대', sub: '매우 치명적인 포식자의 서식지 · 겨울성의 입구', level: 45, rec: 47,
    palette: { sky: 0x9fbdd6, fog: 0xb8cfe0, ground: 0xe0ecf6, path: 0xc0d0de, accent: 0xbfe9ff },
    theme: 'edge',
    monsters: [
      { type: 'yeti', name: '예티', lv: 47, hp: 22000, atk: 278, speed: 2.0, exp: 4200, gold: 1400, count: 10, scale: 1.3, drops: [['yetiFur', 0.6], ['frostCrystal', 0.4], ['diamond', 0.1]] }
    ],
    skills: []
  },
  {
    id: 'winter1', num: 10, name: '겨울성 1관문', sub: '처음 마주치면 눈앞에 사로잡는 냉기', level: 50, rec: 51,
    palette: { sky: 0x6f9ac8, fog: 0x9fc0dc, ground: 0xbcd2e6, path: 0xa8c2d6, accent: 0x9fd0f0 },
    theme: 'winter1',
    monsters: [],
    boss: {
      type: 'titanArmorLord', name: '타이탄 아머로드', title: '겨울성 1관문의 수문장', lv: 51,
      hp: 45000, atk: 342, exp: 16000, gold: 9000, scale: 1.9, mechanic: 'titan', respawn: 60,
      drops: [['hardSkin', 1], ['diamond', 1], ['primordialElectric', 0.04]]
    },
    skills: []
  },
  {
    id: 'winter2', num: 11, name: '겨울성 2관문', sub: '반갑지 않을 겁니다. 그에 대해서 아무것도 묻지 마세요', level: 52, rec: 53,
    palette: { sky: 0x628fc0, fog: 0x90b6d6, ground: 0xb4cde4, path: 0xa0bcd2, accent: 0xfff0a8 },
    theme: 'winter2',
    monsters: [],
    boss: {
      type: 'incarnation', name: '파괴의 광선, 인큐네이션', title: '겨울성 2관문의 수문장', lv: 54,
      hp: 65000, atk: 422, exp: 22000, gold: 12000, scale: 1.8, mechanic: 'incarnation', respawn: 60,
      drops: [['brightCrystal', 1], ['iron', 1], ['primordialLight', 0.04]]
    },
    skills: []
  },
  {
    id: 'winter3', num: 12, name: '겨울성 3관문', sub: '결판난 것 같군. 선택해라, 싸울지 기권할지', level: 55, rec: 55,
    palette: { sky: 0x5a88bc, fog: 0x88b0d2, ground: 0xacc8e0, path: 0x98b8d0, accent: 0xfff6a0 },
    theme: 'winter3',
    monsters: [],
    boss: {
      type: 'winterGuardian', name: '겨울성의 수호신', title: '1세계의 최종보스', lv: 55,
      hp: 100000, atk: 500, exp: 32000, gold: 20000, scale: 2.2, mechanic: 'winterGuardian', respawn: 70,
      drops: [['warmCold', 1], ['stone', 1], ['primordialOre', 0.04]]
    },
    skills: []
  },
  {
    id: 'hongwol', num: 14, name: '홍월단', sub: '비릿한 피 냄새 뒤로 번지는 아찔한 벚꽃 향', level: 80, rec: 95,
    palette: { sky: 0xd88fa0, fog: 0xe8b8c4, ground: 0x7a5a56, path: 0xb08a86, accent: 0xff9ab0 },
    theme: 'hongwol',
    monsters: [
      { type: 'bloodSamurai', name: '선혈 사무라이', lv: 90, hp: 120000, atk: 640, speed: 2.6, exp: 60000, gold: 12000, count: 6, scale: 1.25, drops: [['bloodShard', 0.5], ['brokenBlood', 0.02], ['katanaLeather', 0.35]] }
    ],
    skills: [['bloodslash', 0.03]]
  },
  {
    id: 'gateway', num: 15, name: '???', sub: '새로운 곳으로 갈 준비가 된 자만이…', level: 55, rec: 55, safe: true,
    palette: { sky: 0x2a3450, fog: 0x4a5a78, ground: 0x4a5468, path: 0x6a7288, accent: 0xd8e4ff },
    theme: 'gateway'
  },
  {
    id: 'abyss', num: 13, name: '나락화', sub: '심층 최하부입니다. 잘못하면 즉사입니다', level: 55, rec: 55,
    palette: { sky: 0x120c18, fog: 0x241a2e, ground: 0x3a2438, path: 0x4a2a3a, accent: 0xff5a3a },
    theme: 'abyss',
    monsters: [
      { type: 'abyssBat', name: '나락화 박쥐', lv: 55, hp: 15000, atk: 396, speed: 3.4, exp: 5000, gold: 1600, count: 12, scale: 0.9, fly: true, drops: [['ash', 0.8], ['manaStone', 0.06]] }
    ],
    boss: {
      type: 'abyssGuardian', name: '나락화 수호자', title: '나락의 마지막 문지기', lv: 55,
      hp: 80000, atk: 475, exp: 30000, gold: 18000, scale: 2.0, mechanic: 'abyssGuardian', respawn: 70,
      drops: [['manaStone', 1], ['diamond', 0.6], ['primordialOre', 0.02]]
    },
    skills: []
  }
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z]));

/* ── 제없알 1세계 실제 지형 ──────────────────────────────
   루나마을(중앙 섬) → 북문 다리 → 고블린 마을
     · 고블린 마을 서쪽 슬라임 굴 돌길 → 지하 동굴 → 가장 깊은 곳 → 심층 용암 호수 → 나락화
     · 고블린 마을 동쪽 호숫가 → 푸른 색의 물 → 호수를 건너면 고대 사막(피라미드)
     · 심층 용암 호수 → 메이플 월드 → 무사관 → 파라밤 빙하 → 빙하의 일각지대
     → 겨울성 1관문 → 2관문 → 3관문 */
export const GATES = {
  luna: [
    { to: 'goblin', x: 0, z: -40, label: '고블린 마을', via: '북문 다리', kind: 'bridge' }
  ],
  goblin: [
    { to: 'luna', x: 0, z: 100, label: '루나마을', via: '남쪽 다리', kind: 'bridge' },
    { to: 'cave', x: -100, z: 30, label: '지하 동굴', via: '슬라임 굴 돌길', kind: 'cave' },
    { to: 'bluewater', x: 100, z: -6, label: '푸른 색의 물', via: '호숫가', kind: 'gate' }
  ],
  bluewater: [
    { to: 'goblin', x: -88, z: 0, label: '고블린 마을', via: '서쪽 호숫가', kind: 'gate' },
    { to: 'desert', x: 88, z: 0, label: '고대 사막', via: '호수를 건너', kind: 'bridge' }
  ],
  cave: [
    { to: 'goblin', x: 86, z: 66, label: '고블린 마을', via: '동굴 입구', kind: 'cave' },
    { to: 'lava', x: -92, z: -70, label: '심층 용암 호수', via: '가장 깊은 통로', kind: 'cave' }
  ],
  desert: [
    { to: 'bluewater', x: -110, z: 0, label: '푸른 색의 물', via: '호수 건너편', kind: 'bridge' },
    { to: 'maple', x: 0, z: -120, label: '메이플 월드', via: '사막 북쪽 길', kind: 'gate' }
  ],
  lava: [
    { to: 'cave', x: 68, z: 82, label: '지하 동굴', via: '용암 통로', kind: 'cave' },
    { to: 'abyss', x: -88, z: -44, label: '나락화', via: '나락 구멍', kind: 'cave' }
  ],
  abyss: [
    { to: 'lava', x: 0, z: 88, label: '심층 용암 호수', via: '나락 구멍', kind: 'cave' }
  ],
  maple: [
    { to: 'desert', x: 0, z: 110, label: '고대 사막', via: '모래 언덕길', kind: 'gate' },
    { to: 'dojo', x: 0, z: -110, label: '무사관', via: '단풍 오르막', kind: 'gate' }
  ],
  dojo: [
    { to: 'maple', x: 0, z: 100, label: '메이플 월드', via: '단풍 내리막', kind: 'gate' },
    { to: 'glacier', x: 0, z: -100, label: '파라밤 빙하', via: '설산 길', kind: 'snow' },
    { to: 'hongwol', x: 100, z: 0, label: '홍월단', via: '벚꽃길', kind: 'gate' }
  ],
  hongwol: [
    { to: 'dojo', x: -100, z: 0, label: '무사관', via: '벚꽃길', kind: 'gate' }
  ],
  glacier: [
    { to: 'dojo', x: 0, z: 110, label: '무사관', via: '설산 길', kind: 'snow' },
    { to: 'edge', x: 0, z: -110, label: '빙하의 일각지대', via: '빙하 갈림길', kind: 'snow' }
  ],
  edge: [
    { to: 'glacier', x: 0, z: 110, label: '파라밤 빙하', via: '빙하 갈림길', kind: 'snow' },
    { to: 'winter1', x: 0, z: -100, label: '겨울성 1관문', via: '겨울성 성문', kind: 'snow' }
  ],
  winter1: [
    { to: 'edge', x: 0, z: 88, label: '빙하의 일각지대', via: '겨울성 성문', kind: 'snow' },
    { to: 'winter2', x: 0, z: -88, label: '겨울성 2관문', via: '관문 안쪽', kind: 'snow' }
  ],
  winter2: [
    { to: 'winter1', x: 0, z: 88, label: '겨울성 1관문', via: '관문 안쪽', kind: 'snow' },
    { to: 'winter3', x: 0, z: -88, label: '겨울성 3관문', via: '얼음 계단', kind: 'snow' }
  ],
  winter3: [
    { to: 'winter2', x: 0, z: 88, label: '겨울성 2관문', via: '얼음 계단', kind: 'snow' },
    { to: 'gateway', x: 0, z: -88, label: '???', via: '봉인된 문', kind: 'snow' }
  ],
  gateway: [
    { to: 'winter3', x: 0, z: 64, label: '겨울성 3관문', via: '봉인된 문', kind: 'snow' }
  ]
};

/* ── 1세계 월드 배치 ────────────────────────────────────
   한 장의 땅 위에 모든 구역을 실제 좌표로 펼친다. 구역 사이는
   다리·길·성문·동굴 통로로 실제로 걸어서 이어진다(페이드 없음).
   x → 동쪽, z → 남쪽. 각 구역 r은 경계(성벽·절벽) 반경. */
export const WORLD = {
  center: [250, -1250],
  zones: {
    luna:      { x: 0,    z: 0,     r: 42 },
    goblin:    { x: 0,    z: -260,  r: 110 },
    bluewater: { x: 340,  z: -260,  r: 100 },
    desert:    { x: 700,  z: -260,  r: 130 },
    maple:     { x: 700,  z: -620,  r: 120 },
    dojo:      { x: 700,  z: -960,  r: 110 },
    hongwol:   { x: 1010, z: -960,  r: 110 },
    glacier:   { x: 700,  z: -1300, r: 120 },
    edge:      { x: 700,  z: -1600, r: 120 },
    winter1:   { x: 700,  z: -1880, r: 105 },
    winter2:   { x: 700,  z: -2110, r: 105 },
    winter3:   { x: 700,  z: -2340, r: 105 },
    gateway:   { x: 700,  z: -2560, r: 70 },
    cave:      { x: -330, z: -260,  r: 112 },
    lava:      { x: -330, z: -600,  r: 112 },
    abyss:     { x: -330, z: -930,  r: 100 }
  }
};

/* 구역 사이 연결로의 모양 — 다리/성문/동굴/눈길 */
export const LINK_KIND = {
  'luna>goblin': 'bridge', 'goblin>luna': 'bridge',
  'bluewater>desert': 'bridge', 'desert>bluewater': 'bridge',
  'bluewater>goblin': 'bridge', 'goblin>bluewater': 'bridge',
  'goblin>cave': 'cave', 'cave>goblin': 'cave',
  'cave>lava': 'cave', 'lava>cave': 'cave',
  'lava>abyss': 'cave', 'abyss>lava': 'cave',
  'glacier>edge': 'snow', 'edge>glacier': 'snow',
  'edge>winter1': 'snow', 'winter1>edge': 'snow',
  'winter1>winter2': 'gate', 'winter2>winter1': 'gate',
  'winter2>winter3': 'gate', 'winter3>winter2': 'gate',
  'winter3>gateway': 'gate', 'gateway>winter3': 'gate'
};

/* 표시용: 레벨 구간 · 동선 설명 · 입구 · 보스 위치 (제없알 위키 기준) */
const ZONE_META = {
  luna: { range: '0', route: '중앙 섬 · 스폰 지점 오른쪽 집이 전당포, 광장 둘레에 7시설', spawn: [0, 20], bossAt: null },
  goblin: { range: '1~5', route: '루나마을 북문 다리 → 고블린·슬라임·갑옷 고블린(중앙)', spawn: [0, 80], bossAt: [0, -8] },
  bluewater: { range: '1', route: '고블린 마을 동쪽 호숫가 → 긴 다리를 건너면 고대 사막', spawn: [-66, 0], bossAt: null },
  cave: { range: '5~10', route: '슬라임 굴 돌길 → 동굴 골렘 · 철/금/다이아 광맥 · 가장 깊은 통로', spawn: [64, 48], bossAt: null },
  desert: { range: '10~25', route: '푸른 색의 물을 건너 진입 · 거대 피라미드와 피라미드 수호자', spawn: [-76, 0], bossAt: null, entryLook: [20, -88] },
  lava: { range: '25~28', route: '지하 동굴 가장 깊은 곳 → 용암 골렘·마그마 블래스터', spawn: [50, 60], bossAt: null },
  abyss: { range: '55', route: '심층 용암 호수의 나락 구멍 → 나락화 박쥐·수호자', spawn: [0, 66], bossAt: [0, -45] },
  maple: { range: '28~35', route: '고대 사막 북쪽 길 → 단풍나무 숲 메이플 월드(무사)', spawn: [0, 88], bossAt: null },
  dojo: { range: '35~40', route: '메이플 월드 깊숙한 오르막 → 일본식 무사관(선혈의 사무라이)', spawn: [0, 78], bossAt: [0, -52] },
  hongwol: { range: '80~120', route: '무사관 동쪽 벚꽃길 → 홍월단(선혈 사무라이·낙화참 성배)', spawn: [-88, 0], bossAt: null },
  gateway: { range: '50~55', route: '겨울성 3관문 뒤편 → 봉인된 문(2세계로 가는 준비)', spawn: [0, 60], bossAt: null },
  glacier: { range: '40~45', route: '설산 길 → 파라밤 빙하(눈사람)', spawn: [0, 88], bossAt: null },
  edge: { range: '45~50', route: '빙하 갈림길 → 일각지대(예티) · 겨울성 입구', spawn: [0, 88], bossAt: null },
  winter1: { range: '50~52', route: '겨울성 성문 → 1관문(타이탄 아머로드)', spawn: [0, 62], bossAt: [0, -58] },
  winter2: { range: '52~55', route: '관문 안쪽 → 2관문(파괴의 광선, 인큐네이션)', spawn: [0, 62], bossAt: [0, -58] },
  winter3: { range: '55', route: '얼음 계단 → 3관문(겨울성의 수호신)', spawn: [0, 62], bossAt: [0, -44] }
};
for (const z of ZONES) Object.assign(z, ZONE_META[z.id] || {});

/* ── 마을 시설 7종 + 길잡이/거래소/대시/1일 보상 ─────────── */
export const FACILITIES = [
  { id: 'guide', name: '길잡이 이슬', icon: '🧚', x: -7, z: 9, r: 2.8, panel: 'quest', desc: '길잡이 퀘스트' },
  { id: 'craft', name: '무기 제작소', icon: '⚒️', x: -13, z: 4, r: 3.0, panel: 'craft', desc: '제작 · 품질 · 재조합' },
  { id: 'enhance', name: '강화소', icon: '✨', x: 13, z: 4, r: 3.0, panel: 'enhance', desc: '+1 ~ +15 강화' },
  { id: 'pawn', name: '전당포', icon: '💰', x: 16, z: -7, r: 3.0, panel: 'pawn', desc: '전리품 판매' },
  { id: 'general', name: '잡화점', icon: '🛒', x: 8, z: -14, r: 3.0, panel: 'general', desc: '재료 · 물약 구매' },
  { id: 'alchemy', name: '조합소', icon: '🧪', x: -16, z: -7, r: 3.0, panel: 'alchemy', desc: '포션 · 스프 · 파편 조합' },
  { id: 'salvage', name: '분해소', icon: '🔨', x: -8, z: -14, r: 3.0, panel: 'salvage', desc: '무기 · 전리품 분해' },
  { id: 'daily', name: '1일 보상', icon: '🎁', x: 9.5, z: -16.5, r: 2.6, panel: 'daily', desc: '하루 1회 7,000G' },
  { id: 'market', name: '거래소 지기 미로', icon: '🏪', x: -22, z: 10, r: 2.8, panel: 'market', desc: '실시간 거래소' },
  { id: 'dashMaster', name: '폭포 지기', icon: '💨', x: 20, z: 12, r: 2.8, panel: 'dash', desc: '대시 업그레이드' }
];
export const FACILITY_BY_ID = Object.fromEntries(FACILITIES.map((f) => [f.id, f]));

/* ── 길잡이 퀘스트 (제없알 순서 그대로) ─────────────────── */
export const QUESTS = [
  {
    id: 'q1', title: '고블린 10마리 처치', giver: '이슬',
    goal: { kind: 'kill', zone: 'goblin', type: 'goblin', count: 10 },
    text: '고블린 마을에서 고블린을 10마리 처치해 주세요. 나무검으로 충분해요.',
    reward: { gold: 1000, exp: 500, items: { goblinBlood: 5 } }
  },
  {
    id: 'q2', title: '전리품 판매', giver: '이슬',
    goal: { kind: 'sell', count: 3 },
    text: '모은 전리품을 전당포에 3번 팔아 보세요. 골드가 다음 준비의 시작이에요.',
    reward: { gold: 800, exp: 300, potions: { hp: 3 } }
  },
  {
    id: 'q3', title: '슬라임 5마리 처치', giver: '이슬',
    goal: { kind: 'kill', zone: 'goblin', type: 'slime', count: 5 },
    text: '슬라임을 5마리 처치해 주세요. 점액은 조합소에서 포션이 됩니다.',
    reward: { gold: 600, exp: 400, items: { stone: 3, slimeGel: 3 } }
  },
  {
    id: 'q4', title: '돌검 제작', giver: '이슬',
    goal: { kind: 'craft', weapon: 'stone' },
    text: '무기 제작소에서 돌검을 만들어 보세요. 제작에는 20초와 품질의 행운이 필요해요.',
    reward: { gold: 1200, exp: 700, items: { stone: 5 } }
  },
  {
    id: 'q5', title: '갑옷 고블린 처치', giver: '이슬',
    goal: { kind: 'boss', zone: 'goblin' },
    text: '고블린 마을 한가운데의 갑옷 고블린을 처치해 주세요. 빨간 장판을 조심하세요.',
    reward: { gold: 2000, exp: 1500, skills: ['multislash'], items: { goblinCore: 1 } }
  },
  {
    id: 'q6', title: '동굴 골렘 6마리 처치', giver: '이슬',
    goal: { kind: 'kill', zone: 'cave', type: 'caveGolem', count: 6 },
    text: '지하 동굴에서 동굴 골렘을 6마리 처치해 주세요. 광석을 캐면 철과 금을 얻습니다.',
    reward: { gold: 2500, exp: 2500, items: { iron: 5 } }
  },
  {
    id: 'q7', title: '철검 제작', giver: '이슬',
    goal: { kind: 'craft', weapon: 'iron' },
    text: '철검을 만들어 주세요. 동굴에서 캔 철 5개가 필요합니다.',
    reward: { gold: 3000, exp: 3500, potions: { hp: 5 } }
  },
  {
    id: 'q8', title: '강철대검 제작', giver: '이슬',
    goal: { kind: 'craft', weapon: 'steel' },
    text: '강철대검을 만들어 주세요. 고블린 코어(1%)를 노려 보세요.',
    reward: { gold: 5000, exp: 6000, items: { iron: 6 }, tickets: { protect: 1 } }
  },
  {
    id: 'q9', title: '샌드 슬라임 8마리 처치', giver: '이슬',
    goal: { kind: 'kill', zone: 'desert', type: 'sandSlime', count: 8 },
    text: '고대 사막의 샌드 슬라임을 8마리 처치해 주세요. 모래에 발이 붙습니다.',
    reward: { gold: 6000, exp: 9000, items: { sand: 10 } }
  },
  {
    id: 'q10', title: '미라 8마리 처치', giver: '이슬',
    goal: { kind: 'kill', zone: 'desert', type: 'mummy', count: 8 },
    text: '미라의 저주는 계속 체력을 깎습니다. 8마리를 처치해 주세요.',
    reward: { gold: 8000, exp: 12000, items: { mummyWrap: 8 } }
  },
  {
    id: 'q11', title: '피라미드 수호자 처치', giver: '이슬',
    goal: { kind: 'kill', zone: 'desert', type: 'pyramidGuardian', count: 1 },
    text: '빠르게 움직이는 피라미드 수호자를 처치해 주세요. 피라미드 입구를 지킵니다.',
    reward: { gold: 10000, exp: 15000, skills: ['sandstorm'], items: { sandCore: 3 } }
  },
  {
    id: 'q12', title: '용암 골렘 6마리 처치', giver: '이슬',
    goal: { kind: 'kill', zone: 'lava', type: 'lavaGolem', count: 6 },
    text: '심층 용암 호수의 용암 골렘을 6마리 처치해 주세요. 올려치기 강타를 피하세요.',
    reward: { gold: 12000, exp: 18000, skills: ['harden'], items: { lavaRock: 6 } }
  },
  {
    id: 'q13', title: '무사 6마리 처치', giver: '이슬',
    goal: { kind: 'kill', zone: 'maple', type: 'samurai', count: 6 },
    text: '메이플 월드에서 무사를 6마리 처치해 주세요. 카타나 가죽을 모을 시간입니다.',
    reward: { gold: 16000, exp: 24000, items: { katanaLeather: 3, iron: 8 } }
  },
  {
    id: 'q14', title: '카타나 제작', giver: '이슬',
    goal: { kind: 'craft', weapon: 'katana' },
    text: '카타나를 만들어 주세요. 카타나 가죽 3개가 핵심 재료입니다.',
    reward: { gold: 20000, exp: 30000, items: { diamond: 3 } }
  },
  {
    id: 'q15', title: '선혈의 사무라이 처치', giver: '이슬',
    goal: { kind: 'boss', zone: 'dojo' },
    text: '무사관의 선혈의 사무라이를 처치해 주세요. 일섬은 대시로, 선혈 슬래쉬는 딜 타임으로!',
    reward: { gold: 40000, exp: 60000, skills: ['iai', 'bloodslash'], items: { bloodShard: 10 } }
  },
  {
    id: 'q16', title: '겨울성의 수호신 처치', giver: '이슬',
    goal: { kind: 'boss', zone: 'winter3' },
    text: '겨울성 3관문의 수호신을 처치해 주세요. 큐브가 노랗게 빛날 때가 딜 타이밍이에요.',
    reward: { gold: 60000, exp: 120000, items: { warmCold: 3, primordialOre: 1 } }
  },
  {
    id: 'q17', title: '홍월단의 선혈 사무라이', giver: '이슬',
    goal: { kind: 'kill', zone: 'hongwol', type: 'bloodSamurai', count: 3 },
    text: '무사관 동쪽 벚꽃길로 이어지는 홍월단에서 선혈 사무라이 3마리를 처치해 주세요.',
    reward: { gold: 80000, exp: 200000, items: { brokenBlood: 1, bloodShard: 10 } }
  }
];

/* ── 잡화점 ────────────────────────────────────────────── */
export const SHOP_ITEMS = [
  { id: 'hpPotion', name: '체력 포션', icon: '🍓', price: 120, kind: 'potion', potion: 'hp', desc: '최대 체력의 45% 회복' },
  { id: 'mpPotion', name: '마나 포션', icon: '🫐', price: 100, kind: 'potion', potion: 'mp', desc: '최대 마나의 50% 회복' },
  { id: 'forgetSoup', name: '망각의 스프', icon: '🍲', price: 12000, kind: 'item', item: 'soup', desc: '스탯을 모두 돌려받는다' },
  { id: 'protect', name: '강화 하락 방지권', icon: '🧿', price: 6000, kind: 'item', item: 'protect', desc: '강화 실패 시 하락을 막는다' },
  { id: 'stone', name: '돌', icon: '🪨', price: 90, kind: 'material', mat: 'stone', desc: '무기 제작·강화 재료' },
  { id: 'sand', name: '모래', icon: '🏖️', price: 45, kind: 'material', mat: 'sand', desc: '사막의 모래' },
  { id: 'slimeGel', name: '슬라임 점액', icon: '🫧', price: 65, kind: 'material', mat: 'slimeGel', desc: '조합소 포션 재료' },
  { id: 'goblinBlood', name: '고블린의 피', icon: '🩸', price: 75, kind: 'material', mat: 'goblinBlood', desc: '조합소 포션 재료' },
  { id: 'katanaLeather', name: '카타나 가죽', icon: '🟫', price: 4000, kind: 'material', mat: 'katanaLeather', desc: '카타나 제작 재료 (비싸다)' },
  { id: 'goblinCore', name: '고블린 코어', icon: '🟢', price: 9000, kind: 'material', mat: 'goblinCore', desc: '강철대검 재료 (아주 비싸다)' }
];

/* ── 조합소 ────────────────────────────────────────────── */
export const ALCHEMY = [
  {
    id: 'hpPotion', name: '체력 포션', icon: '🍓', out: { kind: 'potion', potion: 'hp', n: 1 },
    mats: { slimeGel: 2, goblinBlood: 1 }, gold: 30, desc: '전리품으로 만드는 회복 물약'
  },
  {
    id: 'mpPotion', name: '마나 포션', icon: '🫐', out: { kind: 'potion', potion: 'mp', n: 1 },
    mats: { slimeGel: 1, sand: 2 }, gold: 20, desc: '모래와 점액으로 만드는 마나 물약'
  },
  {
    id: 'forgetSoup', name: '망각의 스프', icon: '🍲', out: { kind: 'item', item: 'soup', n: 1 },
    mats: { manaStone: 1, slimeGel: 5, goldOre: 1 }, gold: 500,
    desc: '스탯을 모두 초기화하고 포인트를 돌려받는다'
  },
  {
    id: 'brokenBlood', name: '부러진 선혈도', icon: '🗡️', out: { kind: 'material', mat: 'brokenBlood', n: 1 },
    mats: { bloodShard: 10 }, gold: 1000,
    desc: '부러진 선혈도 파편 10개를 모아 복원한다'
  },
  {
    id: 'primordialStone', name: '태초의 암석', icon: '🗿', out: { kind: 'material', mat: 'primordialStone', n: 1 },
    mats: { hardSkin: 15, brightCrystal: 15, warmCold: 15 }, gold: 20000,
    desc: '겨울성 세 관문의 재료를 뭉친다'
  },
  {
    id: 'acc_ringGoblin', name: '고블린 코어 반지', icon: '💍', out: { kind: 'acc', acc: 'ringGoblin', n: 1 },
    mats: { goblinCore: 1, goblinBlood: 12 }, gold: 3000, desc: '품질 1~100% · 반지 슬롯'
  },
  {
    id: 'acc_earFrost', name: '서리 귀걸이', icon: '❄️', out: { kind: 'acc', acc: 'earFrost', n: 1 },
    mats: { frostCrystal: 4, snowball: 8 }, gold: 2500, desc: '품질 1~100% · 귀걸이 슬롯'
  },
  {
    id: 'acc_ringBlood', name: '선혈 반지', icon: '💍', out: { kind: 'acc', acc: 'ringBlood', n: 1 },
    mats: { bloodShard: 4, goldOre: 6 }, gold: 4500, desc: '품질 1~100% · 반지 슬롯'
  },
  {
    id: 'acc_neckMoon', name: '달빛 목걸이', icon: '📿', out: { kind: 'acc', acc: 'neckMoon', n: 1 },
    mats: { diamond: 2, manaStone: 1 }, gold: 6000, desc: '품질 1~100% · 목걸이 슬롯'
  },
  {
    id: 'acc_neckEmber', name: '잿불 목걸이', icon: '📿', out: { kind: 'acc', acc: 'neckEmber', n: 1 },
    mats: { lavaRock: 5, ash: 10 }, gold: 5000, desc: '품질 1~100% · 목걸이 슬롯'
  },
  {
    id: 'acc_earBlossom', name: '낙화 귀걸이', icon: '🌸', out: { kind: 'acc', acc: 'earBlossom', n: 1 },
    mats: { brokenBlood: 1, katanaLeather: 2 }, gold: 9000, desc: '품질 1~100% · 귀걸이 슬롯'
  },
  {
    id: 'protect', name: '강화 하락 방지권', icon: '🧿', out: { kind: 'item', item: 'protect', n: 1 },
    mats: { iron: 5, goldOre: 2, diamond: 1 }, gold: 800,
    desc: '강화 실패 시 하락을 한 번 막아 준다'
  }
];

/* ── 장신구 (제없알 악세사리) — 3슬롯 · 품질 · 강화 ────── */
export const ACC_SLOTS = [
  { id: 'ring', name: '반지', icon: '💍' },
  { id: 'neck', name: '목걸이', icon: '📿' },
  { id: 'ear', name: '귀걸이', icon: '🌸' }
];

export const ACCESSORIES = [
  { id: 'ringGoblin', name: '고블린 코어 반지', slot: 'ring', icon: '💍', atk: 24, hp: 40, def: 0, mp: 0, mats: { goblinCore: 1, goblinBlood: 12 }, gold: 3000, desc: '고블린 코어를 물린 투박한 반지' },
  { id: 'earFrost', name: '서리 귀걸이', slot: 'ear', icon: '❄️', atk: 26, hp: 0, def: 2, mp: 30, mats: { frostCrystal: 4, snowball: 8 }, gold: 2500, desc: '파라밤 빙하의 서리를 담았다' },
  { id: 'ringBlood', name: '선혈 반지', slot: 'ring', icon: '💍', atk: 44, hp: 60, def: 4, mp: 0, mats: { bloodShard: 4, goldOre: 6 }, gold: 4500, desc: '선혈의 사무라이가 남긴 핏빛 반지' },
  { id: 'neckMoon', name: '달빛 목걸이', slot: 'neck', icon: '📿', atk: 12, hp: 140, def: 6, mp: 20, mats: { diamond: 2, manaStone: 1 }, gold: 6000, desc: '루나마을의 달빛을 봉인했다' },
  { id: 'neckEmber', name: '잿불 목걸이', slot: 'neck', icon: '📿', atk: 34, hp: 80, def: 2, mp: 10, mats: { lavaRock: 5, ash: 10 }, gold: 5000, desc: '식지 않는 잿불이 박혀 있다' },
  { id: 'earBlossom', name: '낙화 귀걸이', slot: 'ear', icon: '🌸', atk: 58, hp: 40, def: 4, mp: 20, mats: { brokenBlood: 1, katanaLeather: 2 }, gold: 9000, desc: '홍월단의 낙화를 엮어 만들었다' }
];
export const ACCESSORY_BY_ID = Object.fromEntries(ACCESSORIES.map((a) => [a.id, a]));

/* 품질 1~100% 와 강화 수치가 붙은 실제 능력치 */
export const accStats = (a, q = 100, enh = 0) => {
  if (!a) return { atk: 0, hp: 0, def: 0, mp: 0 };
  const m = qualityMult(q) * (1 + (enh || 0) * 0.04);
  return {
    atk: Math.round((a.atk || 0) * m),
    hp: Math.round((a.hp || 0) * m),
    def: Math.round((a.def || 0) * m),
    mp: Math.round((a.mp || 0) * m)
  };
};
export const ACC_ENHANCE_COST = (enh) => 900 * (enh + 1);

/* ── 분해소 ────────────────────────────────────────────── */
export const salvageWeapon = (w) => {
  const mats = {};
  for (const [k, n] of Object.entries(w.mats || {})) mats[k] = Math.max(1, Math.floor(n * 0.4));
  return { mats, gold: Math.round((w.cost || 0) * 0.3) };
};

/* ── 1일 보상 · 대시 ───────────────────────────────────── */
export const DAILY_REWARD = 7000;
export const DASH_UPGRADE_COST = 25000;
export const DASH_UPGRADE = { cd: 0, dur: 0.38, speed: 56, iframes: 0.75, mana: 4 };

/* ── 성장 곡선 ─────────────────────────────────────────── */
export const XP_TABLE = (lv) => Math.round(55 * Math.pow(lv, 1.72));

export const STATS = [
  { id: 'hp', name: '체력', icon: '❤️', desc: '최대 체력 +18' },
  { id: 'atk', name: '데미지', icon: '⚔️', desc: '공격력 +3' },
  { id: 'def', name: '방어력', icon: '🛡️', desc: '받는 피해 감소' },
  { id: 'mp', name: '마나', icon: '💧', desc: '최대 마나 +8' }
];

export const potionNames = { hp: '체력 포션', mp: '마나 포션' };

export const RECOMBINE_COST = (w) => Math.round(600 + (w.cost || 0) * 0.12);
