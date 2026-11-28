/* 우매한 RPG — 게임 데이터
   무기 품질(랜덤 %) 시스템은 없다. 무기는 고정 성능 + 재료/골드 제작 + 단순 강화(+1~+10). */

export const WEAPONS = [
  {
    id: 'wood', name: '나무검', atk: 10, level: 1, blade: 0x9ac97a, hilt: 0x8a6a45, len: 1.35,
    desc: '초록바람 마을에서 처음 쥐는 가벼운 나무검. 나뭇잎 냄새가 난다.',
    cost: 0, mats: {}
  },
  {
    id: 'iron', name: '강철대검', atk: 27, level: 4, blade: 0xd7e3ef, hilt: 0x7c8a99, len: 1.75,
    desc: '대장장이 포포가 두드려 만든 든든한 대검.',
    cost: 400, mats: { iron: 2, goblinHide: 2 }
  },
  {
    id: 'oath', name: '맹세의 검', atk: 48, level: 10, blade: 0xbfe6ff, hilt: 0xe8d9a8, len: 1.7,
    desc: '수정 동굴의 빛을 담아 만든 검. 푸른빛이 은은하게 돈다.',
    cost: 3200, mats: { iron: 8, gold: 4, diamond: 1 }
  },
  {
    id: 'katana', name: '카타나', atk: 66, level: 18, blade: 0xf3f7ff, hilt: 0x5b3a4a, len: 1.9,
    desc: '사막 오아시스의 장인이 깎은 가느다란 칼. 바람을 가른다.',
    cost: 8000, mats: { iron: 6, gold: 6, sandCore: 3 }
  },
  {
    id: 'magma', name: '마그마 대검', atk: 88, level: 26, blade: 0xffa15c, hilt: 0x8a4a32, len: 2.0,
    desc: '온천 용암 호수의 열기를 품은 대검. 손잡이가 따뜻하다.',
    cost: 16000, mats: { lavaRock: 6, gold: 8, diamond: 3 }
  },
  {
    id: 'blood', name: '홍엽도', atk: 112, level: 36, blade: 0xff8fa8, hilt: 0x6a2f45, len: 2.05,
    desc: '단풍 무림관에 잠들어 있던 검. 단풍잎처럼 가볍게 베어낸다.',
    cost: 32000, mats: { bloodShard: 5, lavaRock: 6, diamond: 5 }
  },
  {
    id: 'winterguard', name: '서리결의 검', atk: 146, level: 48, blade: 0xd9f0ff, hilt: 0x9fc3e8, len: 2.1,
    desc: '서리 성채의 수호신이 지켜 온 전설의 검. 눈송이가 맺혀 있다.',
    cost: 60000, mats: { frostCrystal: 10, diamond: 8, gold: 20 }
  }
];

export const MATERIALS = {
  slimeGel: { name: '말랑 젤리', icon: '🫧', color: '#a8e6cf', price: 70 },
  goblinHide: { name: '고블린 가죽', icon: '🍃', color: '#b9dd8a', price: 110 },
  iron: { name: '철 조각', icon: '⛏️', color: '#cfd8e3', price: 280 },
  gold: { name: '금 조각', icon: '✨', color: '#f5d67b', price: 650 },
  diamond: { name: '다이아', icon: '💎', color: '#9fe8ff', price: 1400 },
  sandCore: { name: '사막 모래핵', icon: '🏺', color: '#f0cf9a', price: 850 },
  lavaRock: { name: '용암석', icon: '🌋', color: '#ff9d6b', price: 1100 },
  bloodShard: { name: '홍엽도 파편', icon: '🌸', color: '#ffa9bd', price: 2400 },
  frostCrystal: { name: '냉기 결정', icon: '❄️', color: '#bfe9ff', price: 2800 },
  stone: { name: '강화석', icon: '🔮', color: '#c8b6ff', price: 400 }
};

export const SKILLS = {
  strike: {
    id: 'strike', name: '강타', icon: '💥', mana: 10, cd: 5.5, type: 'strike',
    power: 2.1, radius: 4.2, arc: 100,
    desc: '검을 크게 휘둘러 전방의 적 하나를 강하게 내려친다.'
  },
  multislash: {
    id: 'multislash', name: '연속베기', icon: '🌀', mana: 16, cd: 7.5, type: 'multi',
    power: 0.85, hits: 4, radius: 4.6, arc: 140,
    desc: '전방을 빠르게 네 번 베어낸다.'
  },
  iai: {
    id: 'iai', name: '일섬', icon: '⚡', mana: 22, cd: 10, type: 'iai',
    power: 3.0, range: 8.5, width: 3.2,
    desc: '앞으로 미끄러지듯 돌진하며 길게 한 번 벤다. 이동기가 된다.'
  },
  font: {
    id: 'font', name: '샘물 회복', icon: '💚', mana: 24, cd: 16, type: 'heal',
    power: 0, heal: 0.38,
    desc: '마을 샘물 같은 기운으로 최대 체력의 38%를 회복한다.'
  },
  bloodslash: {
    id: 'bloodslash', name: '홍엽 슬래쉬', icon: '🌸', mana: 30, cd: 12, type: 'cone',
    power: 2.4, radius: 6.4, arc: 150, lifesteal: 0.35,
    desc: '꽃잎이 흩날리는 넓은 베기. 가한 피해의 일부를 회복한다.'
  },
  magma: {
    id: 'magma', name: '따끈 온천장', icon: '🌋', mana: 38, cd: 18, type: 'ground',
    power: 0.55, radius: 5.6, duration: 5, ticks: 8,
    desc: '발밑에 따뜻한 온천 웅덩이를 만들어 계속 데미지를 준다.'
  },
  frost: {
    id: 'frost', name: '냉기 파동', icon: '❄️', mana: 26, cd: 13, type: 'wave',
    power: 1.7, radius: 7.0,
    desc: '눈송이 파동이 퍼져나가 주변 적을 느리게 한다.'
  },
  harden: {
    id: 'harden', name: '경질화', icon: '🛡️', mana: 16, cd: 20, type: 'buff',
    power: 0, buff: { def: 0.6, dur: 8 },
    desc: '몸을 단단하게 만들어 8초간 받는 피해를 60% 줄인다.'
  }
};

export const ZONES = [
  {
    id: 'village', num: 0, name: '초록바람 마을', sub: '따뜻한 햇살이 내려앉는 시작의 마을', safe: true, level: 1,
    palette: { sky: 0x9cc3e0, fog: 0xbcd2de, ground: 0x7aa457, path: 0x8d8a80, accent: 0xc9a45c }
  },
  {
    id: 'forest', num: 1, name: '고블린 숲', sub: '꽃과 나비가 가득한 고블린들의 보금자리', level: 1, rec: 1,
    palette: { sky: 0x9dbfd8, fog: 0xaec9b8, ground: 0x5e8a44, path: 0x8a6f4a, accent: 0xd98fa6 },
    monsters: [
      { type: 'goblin', name: '고블린 전사', lv: 1, hp: 46, atk: 6, speed: 1.8, exp: 14, gold: 12, count: 8, scale: 1, drops: [['goblinHide', 0.5], ['slimeGel', 0.25]] },
      { type: 'goblin', name: '고블린 약탈자', lv: 3, hp: 78, atk: 9, speed: 2.3, exp: 22, gold: 19, count: 7, scale: 1.05, drops: [['goblinHide', 0.55], ['iron', 0.18]] },
      { type: 'orc', name: '오크 방패병', lv: 6, hp: 165, atk: 13, speed: 1.7, exp: 45, gold: 40, count: 3, scale: 1.05, drops: [['goblinHide', 0.7], ['iron', 0.4]] }
    ],
    skills: [['strike', 0.02], ['multislash', 0.015]]
  },
  {
    id: 'cave', num: 2, name: '수정 동굴', sub: '반짝이는 수정이 밤낮없이 빛나는 동굴', level: 6, rec: 6,
    palette: { sky: 0x1a2230, fog: 0x2a3446, ground: 0x4a5468, path: 0x5f6a84, accent: 0x7fd6e8 },
    monsters: [
      { type: 'golem', name: '스톤 골렘', lv: 7, hp: 190, atk: 15, speed: 1.4, exp: 46, gold: 33, count: 7, scale: 1, drops: [['iron', 0.65], ['stone', 0.15]] },
      { type: 'golem', name: '수정 골렘', lv: 10, hp: 350, atk: 20, speed: 1.6, exp: 82, gold: 64, count: 7, scale: 1.1, crystal: true, drops: [['iron', 0.6], ['gold', 0.3], ['diamond', 0.14]] },
      { type: 'wraith', name: '동굴 망령', lv: 13, hp: 430, atk: 24, speed: 2.1, exp: 120, gold: 92, count: 3, scale: 1, drops: [['diamond', 0.3], ['gold', 0.5]] }
    ],
    skills: [['frost', 0.02], ['harden', 0.015]]
  },
  {
    id: 'desert', num: 3, name: '사막 오아시스', sub: '따뜻한 모래바람과 야자수 그늘', level: 14, rec: 14,
    palette: { sky: 0xd9b98a, fog: 0xe0c9a4, ground: 0xc9a86e, path: 0xcbb488, accent: 0x7fa89a },
    monsters: [
      { type: 'scorpion', name: '사막 전갈', lv: 15, hp: 540, atk: 27, speed: 1.9, exp: 145, gold: 95, count: 7, scale: 1, drops: [['sandCore', 0.4], ['slimeGel', 0.35]] },
      { type: 'mummy', name: '미라 전사', lv: 19, hp: 700, atk: 33, speed: 1.8, exp: 190, gold: 125, count: 7, scale: 1, drops: [['sandCore', 0.5], ['gold', 0.28]] },
      { type: 'guardian', name: '피라미드 수호자', lv: 24, hp: 1050, atk: 42, speed: 1.6, exp: 300, gold: 210, count: 3, scale: 1, drops: [['diamond', 0.3], ['gold', 0.6], ['sandCore', 0.8]] }
    ],
    skills: [['bloodslash', 0.015], ['multislash', 0.02]]
  },
  {
    id: 'spring', num: 4, name: '온천 용암 호수', sub: '김이 피어오르는 따뜻한 온천과 노을', level: 25, rec: 25,
    palette: { sky: 0xb8674a, fog: 0xc9866a, ground: 0x6a4a40, path: 0x8a6a5a, accent: 0xff7a3a },
    monsters: [
      { type: 'hound', name: '용암 하운드', lv: 26, hp: 1150, atk: 48, speed: 2.8, exp: 360, gold: 240, count: 7, scale: 1.1, drops: [['lavaRock', 0.45], ['gold', 0.4]] },
      { type: 'golem', name: '용암 골렘', lv: 29, hp: 1500, atk: 55, speed: 1.4, exp: 430, gold: 290, count: 6, scale: 1.15, magma: true, drops: [['lavaRock', 0.7], ['stone', 0.2]] },
      { type: 'wraith', name: '불꽃 망령', lv: 33, hp: 1850, atk: 63, speed: 2.0, exp: 560, gold: 380, count: 3, scale: 1.05, drops: [['lavaRock', 0.8], ['diamond', 0.35]] }
    ],
    skills: [['magma', 0.015], ['font', 0.01]]
  },
  {
    id: 'dojo', num: 5, name: '단풍 무림관', sub: '단풍잎이 눈처럼 흩날리는 조용한 수련관', level: 34, rec: 34,
    palette: { sky: 0xc9a0a8, fog: 0xd8b8bc, ground: 0x87975f, path: 0x9a9488, accent: 0xc97f98 },
    monsters: [
      { type: 'samurai', name: '단풍 무사', lv: 35, hp: 2100, atk: 68, speed: 2.2, exp: 640, gold: 430, count: 6, scale: 1, drops: [['bloodShard', 0.35], ['gold', 0.5]] },
      { type: 'samurai', name: '무림관 검객', lv: 41, hp: 2900, atk: 80, speed: 2.4, exp: 860, gold: 580, count: 4, scale: 1.08, elite: true, drops: [['bloodShard', 0.6], ['diamond', 0.4]] }
    ],
    skills: [['bloodslash', 0.02]],
    boss: {
      type: 'bossSamurai', name: '홍엽의 검성', title: '단풍 무림관의 주인', lv: 45,
      hp: 9000, atk: 72, exp: 6000, gold: 5000, scale: 1.6,
      drops: [['bloodShard', 1], ['diamond', 1], ['gold', 1]]
    }
  },
  {
    id: 'winter', num: 6, name: '서리 성채', sub: '고요한 눈 내리는 겨울의 성', level: 48, rec: 48,
    palette: { sky: 0xa8c8de, fog: 0xc0d6e4, ground: 0xd8e4ee, path: 0xb9c9d6, accent: 0x9fd0f0 },
    monsters: [
      { type: 'iceKnight', name: '얼음 기사', lv: 49, hp: 3400, atk: 86, speed: 1.9, exp: 1050, gold: 660, count: 6, scale: 1, drops: [['frostCrystal', 0.45], ['gold', 0.5]] },
      { type: 'iceKnight', name: '서리 성채 근위기사', lv: 53, hp: 4400, atk: 98, speed: 2.0, exp: 1350, gold: 840, count: 4, scale: 1.1, elite: true, drops: [['frostCrystal', 0.7], ['diamond', 0.45]] }
    ],
    skills: [['frost', 0.02]],
    boss: {
      type: 'bossWinter', name: '서리 수호신', title: '서리 성채의 마지막 수호자', lv: 55,
      hp: 18000, atk: 95, exp: 14000, gold: 12000, scale: 1.9,
      drops: [['frostCrystal', 1], ['diamond', 1], ['gold', 1]]
    }
  }
];

export const ZONE_BY_ID = Object.fromEntries(ZONES.map((z) => [z.id, z]));

/* ── 월드 연결 구조 (제없알 1세계 참고) ─────────────────────
   · 초록바람 마을(아담한 중심) 북문 → 1구역 고블린 숲
   · 고블린 숲은 분기점: 서쪽 동굴 입구 → 수정 동굴 → 용암 통로 → 온천 용암 호수
     북쪽 다리 → 단풍 무림관 → 설산 길 → 서리 성채
     남동쪽 모래 협곡 → 사막 오아시스
   · 문/다리/동굴 입구로 걸어 들어가면 다음 구역으로 이어진다. */
export const GATES = {
  village: [
    { to: 'forest', x: 0, z: -30, label: '고블린 숲', via: '북문', kind: 'gate' }
  ],
  forest: [
    { to: 'village', x: 0, z: 50, label: '초록바람 마을', via: '남쪽 숲길', kind: 'gate' },
    { to: 'cave', x: -54, z: 4, label: '수정 동굴', via: '서쪽 동굴 입구', kind: 'cave' },
    { to: 'desert', x: 44, z: 40, label: '사막 오아시스', via: '남동쪽 모래 협곡', kind: 'canyon' },
    { to: 'dojo', x: 6, z: -52, label: '단풍 무림관', via: '북쪽 다리', kind: 'bridge' }
  ],
  cave: [
    { to: 'forest', x: 54, z: -4, label: '고블린 숲', via: '동쪽 출구', kind: 'cave' },
    { to: 'spring', x: -34, z: 46, label: '온천 용암 호수', via: '용암 통로', kind: 'cave' }
  ],
  desert: [
    { to: 'forest', x: -44, z: -40, label: '고블린 숲', via: '북서쪽 숲길', kind: 'canyon' }
  ],
  spring: [
    { to: 'cave', x: 34, z: -48, label: '수정 동굴', via: '용암 통로', kind: 'cave' }
  ],
  dojo: [
    { to: 'forest', x: -6, z: 54, label: '고블린 숲', via: '남쪽 다리', kind: 'bridge' },
    { to: 'winter', x: 0, z: -52, label: '서리 성채', via: '설산 길', kind: 'snow' }
  ],
  winter: [
    { to: 'dojo', x: 0, z: 54, label: '단풍 무림관', via: '설산 길', kind: 'snow' }
  ]
};

export const QUESTS = [
  {
    id: 'q1', title: '초록바람 마을의 첫걸음', giver: '이슬',
    goal: { kind: 'kill', zone: 'forest', count: 6 },
    text: '고블린 숲에서 몬스터를 6마리 처치해 주세요.',
    reward: { gold: 500, exp: 120, items: { iron: 2 }, potions: { hp: 5 } }
  },
  {
    id: 'q2', title: '포포의 첫 대검', giver: '포포',
    goal: { kind: 'craft', weapon: 'iron' },
    text: '재료를 모아 대장간에서 강철대검을 만들어 보세요.',
    reward: { gold: 900, exp: 300, items: { stone: 3 } }
  },
  {
    id: 'q3', title: '수정 동굴의 반짝임', giver: '이슬',
    goal: { kind: 'kill', zone: 'cave', count: 6 },
    text: '수정 동굴에서 몬스터를 6마리 처치해 주세요.',
    reward: { gold: 1800, exp: 900, items: { iron: 5 }, skills: ['frost'] }
  },
  {
    id: 'q4', title: '오아시스의 그늘', giver: '이슬',
    goal: { kind: 'kill', zone: 'desert', count: 8 },
    text: '사막 오아시스에서 몬스터를 8마리 처치해 주세요.',
    reward: { gold: 4000, exp: 2600, items: { sandCore: 4 }, skills: ['multislash'] }
  },
  {
    id: 'q5', title: '온천에 몸을 담그고', giver: '이슬',
    goal: { kind: 'kill', zone: 'spring', count: 6 },
    text: '온천 용암 호수에서 몬스터를 6마리 처치해 주세요.',
    reward: { gold: 9000, exp: 7000, items: { lavaRock: 4 }, skills: ['font'] }
  },
  {
    id: 'q6', title: '단풍잎 아래의 결투', giver: '이슬',
    goal: { kind: 'boss', zone: 'dojo' },
    text: '단풍 무림관의 주인, 홍엽의 검성과 겨뤄 보세요.',
    reward: { gold: 18000, exp: 16000, items: { bloodShard: 3 }, skills: ['bloodslash'] }
  },
  {
    id: 'q7', title: '서리의 끝에서', giver: '이슬',
    goal: { kind: 'boss', zone: 'winter' },
    text: '서리 성채의 수호신과 마지막 춤을 춰 보세요.',
    reward: { gold: 40000, exp: 40000, items: { frostCrystal: 5, diamond: 3 }, skills: ['magma', 'harden'] }
  }
];

export const SHOP = [
  { id: 'potionHp', name: '따뜻한 회복 물약', icon: '🍓', price: 80, kind: 'potion', potion: 'hp', desc: '최대 체력의 45%를 회복' },
  { id: 'potionMp', name: '시원한 마나 물약', icon: '🫐', price: 70, kind: 'potion', potion: 'mp', desc: '최대 마나의 50%를 회복' },
  { id: 'stone', name: '강화석', icon: '🔮', price: 400, kind: 'material', mat: 'stone', desc: '무기 강화에 쓰인다' }
];

export const SHOP_MATS = ['iron', 'gold', 'diamond', 'sandCore', 'lavaRock', 'bloodShard', 'frostCrystal'];

export const XP_TABLE = (lv) => Math.round(60 * Math.pow(lv, 1.55));

export const MAX_ENHANCE = 10;

export const enhanceCost = (weapon, level) => ({
  gold: Math.round(weapon.cost * 0.18 + 120 * Math.pow(level + 1, 1.7)),
  stone: 1 + Math.floor(level / 2)
});

export const weaponAtk = (weapon, enh) => Math.round(weapon.atk * (1 + (enh || 0) * 0.06));

export const STATS = [
  { id: 'str', name: '힘', icon: '💪', desc: '공격력 +3%' },
  { id: 'vit', name: '체력', icon: '❤️', desc: '최대 체력 +16' },
  { id: 'int', name: '마나', icon: '💧', desc: '최대 마나 +10' },
  { id: 'dex', name: '민첩', icon: '🍃', desc: '이동속도 +1.5%, 치명타 +1%' }
];

export const potionNames = { hp: '회복 물약', mp: '마나 물약' };
