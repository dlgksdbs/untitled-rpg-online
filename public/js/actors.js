/* 플레이어 · AI 모험가 · 몬스터 · 마을 NPC 모델
   ─ 조각을 재질별로 합쳐(Sculpt) 디테일은 늘리고 드로우콜은 줄인다.
   ─ 관절(어깨·팔꿈치·무릎·망토)은 그룹으로 남겨 game.js 의 모션 코드가 그대로 돈다. */
import * as THREE from '../vendor/three.module.min.js';
import {
  boxG, cylG, sphG, domeG, coneG, icoG, octaG, torusG, plateG, ringG,
  Sculpt, matSet
} from './geo.js';

const mat = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });

/* 원시 도형 헬퍼 (world.js 등에서 사용) */
function box(w, h, d, color, opts) {
  const m = new THREE.Mesh(boxG(w, h, d), mat(color, opts));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function sph(r, color, opts, seg = 16) {
  const m = new THREE.Mesh(sphG(r, seg, Math.max(8, seg - 4)), mat(color, opts));
  m.castShadow = true;
  return m;
}
function cone(r, h, color, seg = 12) {
  const m = new THREE.Mesh(coneG(r, h, seg), mat(color));
  m.castShadow = true;
  return m;
}
function cyl(rt, rb, h, color, seg = 12) {
  const m = new THREE.Mesh(cylG(rt, rb, h, seg), mat(color));
  m.castShadow = true;
  return m;
}

const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();
const mixCol = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

/* ══════════════════════════════════════════════════════
   검 — 날 · 홈 · 날카로운 끝 · 가드 · 손잡이 감김 · 보석
   ══════════════════════════════════════════════════════ */
export function makeWeapon(def, enh = 0) {
  const g = new THREE.Group();
  const glow = enh > 0 ? 0.18 + enh * 0.075 : 0;
  const bladeCol = def.blade;
  const M = matSet({
    blade: { color: bladeCol, emissive: new THREE.Color(bladeCol).multiplyScalar(glow * 0.85).getHex(), ei: 1 },
    edge: { color: 0xffffff, emissive: new THREE.Color(bladeCol).lerp(new THREE.Color(0xffffff), 0.4).multiplyScalar(0.35 + glow).getHex(), ei: 1 },
    hilt: { color: def.hilt },
    grip: { color: 0x3a2a1e },
    wrap: { color: 0x6a4a30 },
    gold: { color: 0xc9a45a, emissive: 0x2a1d08, ei: 1 },
    gem: { color: 0x9fe0ff, emissive: 0x4fa8d0, ei: 1.2, flat: false }
  });
  const S = new Sculpt();
  const L = def.len;
  const y0 = 0.2;
  const mid = y0 + L / 2;
  // 날 — 중앙은 두껍고 날 끝은 얇게 (판 3장을 겹쳐 단면을 만든다)
  S.add(boxG(0.082, L, 0.026), M.blade, [0, mid, 0]);
  S.add(boxG(0.062, L * 0.995, 0.034), M.blade, [0, mid, 0]);
  S.add(boxG(0.02, L * 0.94, 0.022), M.edge, [0, mid, 0.0]);
  S.add(boxG(0.008, L * 0.96, 0.036), M.edge, [-0.046, mid, 0]);
  S.add(boxG(0.008, L * 0.96, 0.036), M.edge, [0.046, mid, 0]);
  // 끝 — 뾰족한 쐐기
  S.add(coneG(0.052, 0.2, 4), M.blade, [0, y0 + L + 0.085, 0], [0, Math.PI / 4, 0], [1, 1, 0.42]);
  // 가드 + 날개
  S.add(boxG(0.27, 0.05, 0.085), M.gold, [0, 0.175, 0]);
  S.add(boxG(0.1, 0.045, 0.07), M.gold, [-0.16, 0.205, 0], [0, 0, 0.38]);
  S.add(boxG(0.1, 0.045, 0.07), M.gold, [0.16, 0.205, 0], [0, 0, -0.38]);
  S.add(octaG(0.032), M.gem, [0, 0.175, 0.05]);
  // 손잡이
  S.add(cylG(0.026, 0.03, 0.27, 8), M.grip, [0, 0.03, 0]);
  for (let i = 0; i < 5; i++) S.add(torusG(0.03, 0.008, 4, 10), M.wrap, [0, 0.13 - i * 0.05, 0], [Math.PI / 2, 0, 0]);
  S.add(sphG(0.048, 8, 6), M.gold, [0, -0.12, 0]);
  S.add(octaG(0.028), M.gem, [0, -0.12, 0.02]);
  S.build(g, { shadow: true });

  if (enh >= 5) {
    const aura = new THREE.Mesh(
      sphG(0.26, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.1, depthWrite: false })
    );
    aura.position.y = L / 2 + 0.25;
    g.add(aura);
  }
  const tipRef = new THREE.Object3D();
  tipRef.position.y = y0 + L + 0.14;
  const baseRef = new THREE.Object3D();
  baseRef.position.y = 0.34;
  g.add(tipRef, baseRef);
  g.userData.tipRef = tipRef;
  g.userData.baseRef = baseRef;
  return g;
}

/* ══════════════════════════════════════════════════════
   플레이어 — 판타지 기사/모험가
   opt: { cape, hair, skin, helm, crest }
   ══════════════════════════════════════════════════════ */
export function makeHero(weaponDef, opt = {}) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const SKIN = opt.skin || 0xefcba6;
  const HAIR = opt.hair || 0x3a2a20;
  const CLOTH = opt.cape || 0x5a6f9a;
  const CLOTH_D = shade(CLOTH, 0.72);
  const CLOTH_L = shade(CLOTH, 1.14);
  const STEEL = 0xb9c8d8;
  const STEEL_D = 0x7d8fa2;
  const STEEL_X = 0x5c6b7a;
  const GOLD = 0xcaa65c;
  const LEATHER = 0x4c3727;
  const LEATHER_D = 0x33241a;
  const MAIL = 0x59677a;

  const M = matSet({
    skin: { color: SKIN, flat: false },
    skinD: { color: shade(SKIN, 0.86), flat: false },
    hair: { color: HAIR },
    cloth: { color: CLOTH },
    clothD: { color: CLOTH_D, side: THREE.DoubleSide },
    clothL: { color: CLOTH_L },
    steel: { color: STEEL },
    steelD: { color: STEEL_D },
    steelX: { color: STEEL_X },
    gold: { color: GOLD, emissive: 0x2a1e08, ei: 1 },
    leather: { color: LEATHER },
    leatherD: { color: LEATHER_D },
    mail: { color: MAIL },
    eye: { color: 0x1c1f27 },
    white: { color: 0xf2f6fb },
    gem: { color: 0x9fe0ff, emissive: 0x3f9cc8, ei: 1.1, flat: false }
  });

  /* ── 다리 ─────────────────────────────── */
  const makeLeg = (x) => {
    const hip = new THREE.Group();
    hip.position.set(x, 0.78, 0);
    const s = new Sculpt();
    s.add(cylG(0.105, 0.092, 0.42, 8), M.clothD, [0, -0.2, 0]);
    // 허벅지 판
    s.add(domeG(0.115, 10, 5), M.steelD, [0, -0.17, 0.045], [-0.12, 0, 0], [1, 1.15, 0.7]);
    s.add(boxG(0.2, 0.07, 0.19), M.leather, [0, -0.03, 0.01]);
    // 무릎
    s.add(octaG(0.082), M.steel, [0, -0.4, 0.03], [0, 0, 0], [1, 0.9, 0.8]);
    s.build(hip);

    const shin = new THREE.Group();
    shin.position.y = -0.4;
    const t = new Sculpt();
    t.add(cylG(0.09, 0.072, 0.34, 8), M.steelX, [0, -0.17, 0]);
    t.add(boxG(0.05, 0.3, 0.05), M.steel, [0, -0.17, 0.07]);      // 정강이 능선
    t.add(boxG(0.13, 0.05, 0.11), M.steelD, [0, -0.33, 0.045]);    // 발목 받침
    // 발
    t.add(boxG(0.145, 0.1, 0.2), M.leatherD, [0, -0.375, 0.035]);
    t.add(domeG(0.075, 10, 5), M.steelD, [0, -0.375, 0.12], [0.2, 0, 0], [1, 1, 1.2]);
    t.add(boxG(0.155, 0.03, 0.235), M.steelX, [0, -0.425, 0.04]);
    t.build(shin);
    hip.add(shin);
    return { hip, shin };
  };
  const L = makeLeg(-0.13);
  const R = makeLeg(0.13);

  /* ── 허리 ─────────────────────────────── */
  const hips = new THREE.Group();
  hips.position.y = 0.84;
  {
    const s = new Sculpt();
    s.add(sphG(1, 12, 8), M.clothD, [0, -0.02, 0], null, [0.225, 0.13, 0.16]);
    s.add(boxG(0.43, 0.075, 0.29), M.leather, [0, 0.02, 0]);
    s.add(boxG(0.1, 0.1, 0.035), M.gold, [0, 0.02, 0.155]);
    s.add(octaG(0.032), M.gem, [0, 0.02, 0.175]);
    // 허리 받침(타셋)
    s.add(plateG(0.16, 0.2, 0.26), M.cloth, [0, -0.14, 0.14], [0.1, 0, 0], [1, 1, 0.28]);
    s.add(plateG(0.13, 0.16, 0.22), M.steelD, [0, -0.13, 0.11], [0.14, 0, 0], [1, 1, 0.24]);
    s.add(plateG(0.17, 0.21, 0.24), M.cloth, [-0.2, -0.13, 0.02], [0, 0, 0.22], [1, 1, 0.26]);
    s.add(plateG(0.17, 0.21, 0.24), M.cloth, [0.2, -0.13, 0.02], [0, 0, -0.22], [1, 1, 0.26]);
    s.add(boxG(0.11, 0.13, 0.08), M.leather, [0.235, -0.05, 0.08]);
    s.add(torusG(0.045, 0.011, 4, 10), M.gold, [0.235, -0.05, 0.125], [Math.PI / 2, 0, 0]);
    s.build(hips);
  }

  /* ── 상체 ─────────────────────────────── */
  const chest = new THREE.Group();
  chest.position.y = 0.95;
  {
    const s = new Sculpt();
    // 몸통 갑옷
    s.add(sphG(1, 14, 10), M.mail, [0, 0.05, 0], null, [0.225, 0.2, 0.165]);
    for (let i = 0; i < 3; i++) {
      s.add(sphG(1, 12, 6), M.steelD, [0, -0.07 + i * 0.075, 0.005], null, [0.232 - i * 0.004, 0.045, 0.17]);
    }
    s.add(sphG(1, 14, 10), M.steel, [0, 0.3, 0.012], null, [0.262, 0.255, 0.192]);
    // 흉갑 능선 · 문양
    s.add(boxG(0.31, 0.062, 0.035), M.steelD, [0, 0.4, 0.163]);
    s.add(sphG(1, 10, 6), M.steelD, [0, 0.29, 0.185], null, [0.1, 0.115, 0.03]);
    s.add(ringG(0.062, 0.082, 16), M.gold, [0, 0.3, 0.192]);
    s.add(octaG(0.032), M.gem, [0, 0.3, 0.2]);
    // 목 · 깃
    s.add(cylG(0.062, 0.075, 0.12, 8), M.skin, [0, 0.5, 0]);
    s.add(torusG(0.108, 0.03, 5, 14), M.steel, [0, 0.48, 0], [Math.PI / 2, 0, 0]);
    s.add(torusG(0.088, 0.016, 4, 14), M.gold, [0, 0.5, 0], [Math.PI / 2, 0, 0]);
    // 가슴 끈 + 버클
    s.add(boxG(0.055, 0.46, 0.028), M.leather, [-0.1, 0.22, 0.178], [0, 0, 0.36]);
    s.add(boxG(0.05, 0.05, 0.02), M.gold, [-0.16, 0.07, 0.185]);
    // 타바드
    s.add(boxG(0.23, 0.34, 0.024), M.cloth, [0, 0.0, 0.19]);
    s.add(boxG(0.245, 0.04, 0.028), M.gold, [0, -0.16, 0.195]);
    s.add(ringG(0.045, 0.058, 14), M.gold, [0, 0.05, 0.205]);
    s.add(octaG(0.024), M.gem, [0, 0.05, 0.212]);
    // 망토 걸쇠
    s.add(sphG(0.045, 8, 6), M.gold, [-0.14, 0.47, 0.1]);
    s.add(sphG(0.045, 8, 6), M.gold, [0.14, 0.47, 0.1]);
    s.build(chest);
  }

  /* 어깨 견갑 */
  const makePauldron = (side) => {
    const g = new THREE.Group();
    const s = new Sculpt();
    s.add(domeG(0.14, 12, 6), M.steelD, [0, 0.02, 0], [0, 0, side * 0.2], [1.1, 1.0, 1.02]);
    s.add(torusG(0.134, 0.016, 4, 16), M.steel, [0, -0.01, 0], [Math.PI / 2, 0, side * 0.2]);
    s.add(domeG(0.118, 10, 5), M.steel, [side * 0.01, -0.1, 0], [0, 0, side * 0.3], [1.08, 0.7, 1.0]);
    s.add(torusG(0.11, 0.013, 4, 14), M.gold, [side * 0.01, -0.12, 0], [Math.PI / 2, 0, side * 0.3]);
    s.add(sphG(0.03, 8, 6), M.gold, [0, 0.1, 0.02]);
    s.add(coneG(0.026, 0.1, 6), M.steelD, [side * 0.09, 0.12, -0.02], [0, 0, side * -0.5]);
    s.build(g);
    return g;
  };
  const pauldronL = makePauldron(-1);
  pauldronL.position.set(-0.29, 0.49, 0);
  const pauldronR = makePauldron(1);
  pauldronR.position.set(0.29, 0.49, 0);

  /* ── 머리 ─────────────────────────────── */
  const head = new THREE.Group();
  head.position.y = 0.72;
  {
    const s = new Sculpt();
    s.add(sphG(0.158, 14, 11), M.skin, [0, 0.03, 0.005], null, [1, 1.06, 0.98]);
    s.add(sphG(0.105, 12, 8), M.skin, [0, -0.06, 0.045], null, [1, 0.82, 0.95]);   // 턱
    s.add(sphG(0.045, 8, 6), M.skinD, [0, 0.02, 0.16], null, [0.8, 0.9, 1]);        // 코
    // 눈 · 눈썹 · 입
    s.add(sphG(0.032, 8, 6), M.white, [-0.058, 0.035, 0.135], null, [1, 0.8, 0.6]);
    s.add(sphG(0.032, 8, 6), M.white, [0.058, 0.035, 0.135], null, [1, 0.8, 0.6]);
    s.add(sphG(0.017, 7, 5), M.eye, [-0.058, 0.033, 0.152]);
    s.add(sphG(0.017, 7, 5), M.eye, [0.058, 0.033, 0.152]);
    s.add(boxG(0.06, 0.014, 0.02), M.hair, [-0.058, 0.078, 0.142], [0, 0, -0.12]);
    s.add(boxG(0.06, 0.014, 0.02), M.hair, [0.058, 0.078, 0.142], [0, 0, 0.12]);
    s.add(boxG(0.045, 0.01, 0.015), M.skinD, [0, -0.075, 0.135]);
    // 귀
    s.add(sphG(0.035, 8, 6), M.skinD, [-0.152, 0.02, 0.02], null, [0.55, 1, 0.8]);
    s.add(sphG(0.035, 8, 6), M.skinD, [0.152, 0.02, 0.02], null, [0.55, 1, 0.8]);
    // 뒤통수 머리카락 · 목덜미
    s.add(sphG(0.16, 12, 8), M.hair, [0, 0.045, -0.06], null, [1.0, 1.0, 0.92]);
    s.add(sphG(0.135, 10, 7), M.hair, [0, -0.05, -0.09], null, [0.98, 0.95, 0.6]);
    // 투구 — 이마 띠 · 코 가리개 · 볼 가리개 · 목 가리개 · 볏
    s.add(domeG(0.178, 14, 7), M.steel, [0, 0.075, -0.006], [0, 0, 0], [1.02, 1.0, 1.06]);
    s.add(torusG(0.172, 0.02, 4, 18), M.steelD, [0, 0.115, -0.006], [Math.PI / 2 + 0.05, 0, 0]);
    s.add(torusG(0.163, 0.011, 4, 16), M.gold, [0, 0.13, -0.006], [Math.PI / 2 + 0.05, 0, 0]);
    s.add(boxG(0.034, 0.13, 0.042), M.steel, [0, 0.035, 0.168], [0.06, 0, 0]);
    s.add(boxG(0.03, 0.15, 0.07), M.steelD, [-0.152, -0.035, 0.07], [0, 0, 0.14]);
    s.add(boxG(0.03, 0.15, 0.07), M.steelD, [0.152, -0.035, 0.07], [0, 0, -0.14]);
    s.add(cylG(0.185, 0.155, 0.09, 12), M.steelX, [0, -0.045, -0.02]);
    // 볏(깃털)
    for (let i = 0; i < 4; i++) {
      s.add(boxG(0.03, 0.075, 0.11), M.clothL, [0, 0.2 + i * 0.035, -0.02 - i * 0.05], [-0.5 - i * 0.12, 0, 0]);
    }
    s.add(sphG(0.035, 8, 6), M.gold, [0, 0.155, 0.05]);
    s.build(head);
  }

  /* ── 팔 ───────────────────────────────── */
  const makeArm = (x, right) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(x, 0.49, 0);
    const s = new Sculpt();
    s.add(cylG(0.085, 0.075, 0.31, 8), M.mail, [0, -0.17, 0]);
    s.add(torusG(0.083, 0.014, 4, 12), M.steelD, [0, -0.09, 0], [Math.PI / 2, 0, 0]);
    s.add(torusG(0.079, 0.014, 4, 12), M.steelD, [0, -0.24, 0], [Math.PI / 2, 0, 0]);
    s.build(shoulder);

    const elbow = new THREE.Group();
    elbow.position.y = -0.34;
    const t = new Sculpt();
    t.add(octaG(0.068), M.steel, [0, 0.01, 0.02], null, [1, 0.9, 0.95]);
    t.add(cylG(0.078, 0.06, 0.24, 8), M.steelD, [0, -0.12, 0]);
    t.add(boxG(0.055, 0.19, 0.05), M.steel, [0, -0.11, 0.06]);
    t.add(torusG(0.072, 0.013, 4, 12), M.gold, [0, -0.005, 0], [Math.PI / 2, 0, 0]);
    t.add(boxG(0.085, 0.09, 0.1), M.leatherD, [0, -0.265, 0.005]);
    t.add(boxG(0.088, 0.035, 0.105), M.leather, [0, -0.235, 0.005]);
    t.build(elbow);
    shoulder.add(elbow);
    return { shoulder, elbow };
  };
  const AL = makeArm(-0.33, false);
  const AR = makeArm(0.33, true);

  /* 검 */
  const handSocket = new THREE.Group();
  handSocket.position.set(0, -0.28, 0.02);
  const weapon = makeWeapon(weaponDef);
  weapon.rotation.set(2.28, 0, -0.1);
  handSocket.add(weapon);
  AR.elbow.add(handSocket);

  /* ── 망토 (3마디) ─────────────────────── */
  const cape = new THREE.Group();
  cape.position.set(0, 0.5, -0.155);
  cape.rotation.x = 0.12;
  const capeJoint2 = new THREE.Group();
  capeJoint2.position.y = -0.3;
  const capeJoint3 = new THREE.Group();
  capeJoint3.position.y = -0.3;
  {
    // 구김(세로 주름)을 넣어 판판한 느낌을 없애는 망토
    const s1 = new Sculpt();
    s1.add(boxG(0.34, 0.3, 0.025), M.cloth, [0, -0.15, 0]);
    s1.add(boxG(0.32, 0.3, 0.01), M.clothD, [0, -0.15, 0.016]);
    for (let i = -2; i <= 2; i++) {
      if (!i) continue;
      s1.add(boxG(0.035, 0.3, 0.02), M.clothD, [i * 0.07, -0.15, -0.017]);
    }
    s1.add(torusG(0.08, 0.016, 4, 12), M.gold, [0, 0.02, 0.01], [0, 0, 0], [1.6, 1, 1]);
    s1.build(cape);

    const s2 = new Sculpt();
    s2.add(boxG(0.4, 0.3, 0.025), M.cloth, [0, -0.15, 0]);
    s2.add(boxG(0.38, 0.3, 0.01), M.clothD, [0, -0.15, 0.016]);
    for (let i = -2; i <= 2; i++) {
      if (!i) continue;
      s2.add(boxG(0.04, 0.3, 0.02), M.clothD, [i * 0.08, -0.15, -0.017]);
    }
    s2.build(capeJoint2);

    const s3 = new Sculpt();
    s3.add(boxG(0.46, 0.28, 0.025), M.cloth, [0, -0.14, 0]);
    s3.add(boxG(0.44, 0.28, 0.01), M.clothD, [0, -0.14, 0.016]);
    for (let i = -2; i <= 2; i++) {
      if (!i) continue;
      s3.add(boxG(0.045, 0.28, 0.02), M.clothD, [i * 0.09, -0.14, -0.017]);
    }
    s3.add(boxG(0.47, 0.03, 0.028), M.gold, [0, -0.262, 0.002]);
    // 찢어진 끝
    for (let i = 0; i < 4; i++) {
      s3.add(coneG(0.045, 0.1, 3), M.cloth, [-0.18 + i * 0.12, -0.32, 0], [Math.PI, 0, 0]);
    }
    s3.build(capeJoint3);
  }
  capeJoint2.add(capeJoint3);
  cape.add(capeJoint2);

  chest.add(pauldronL, pauldronR, head, AL.shoulder, AR.shoulder, cape);
  body.add(hips, L.hip, R.hip, chest);
  chest.userData.mats = M;

  const parts = {
    body, head, armL: AL.shoulder, armR: AR.shoulder,
    foreArmL: AL.elbow, foreArmR: AR.elbow,
    legL: L.hip, legR: R.hip, shinL: L.shin, shinR: R.shin,
    hand: handSocket, weapon, cape, cape2: capeJoint2, cape3: capeJoint3,
    torso: chest, hips
  };
  group.userData.parts = parts;
  group.userData.kind = 'hero';
  group.userData.height = 1.9;
  return group;
}

export function setHeroWeapon(hero, def, enh) {
  const p = hero.userData.parts;
  p.hand.remove(p.weapon);
  p.weapon = makeWeapon(def, enh);
  p.weapon.rotation.set(2.28, 0, -0.1);
  p.hand.add(p.weapon);
}

/* ── AI 모험가 — 같은 모델에 색·베지 · 발밑 링 ── */
export function makeAdventurer(weaponDef, opt = {}) {
  const hero = makeHero(weaponDef, opt);
  hero.userData.kind = 'adventurer';
  const badgeColor = opt.badge || (opt.goal === 'strength' ? 0xff9a5a : 0x8fe0a0);
  const ring = new THREE.Mesh(
    ringG(0.5, 0.62, 24),
    new THREE.MeshBasicMaterial({ color: badgeColor, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.035;
  hero.add(ring);
  const badge = new THREE.Mesh(
    octaG(0.15),
    new THREE.MeshBasicMaterial({ color: badgeColor, transparent: true, opacity: 0.9, depthWrite: false })
  );
  badge.position.y = 2.25;
  hero.add(badge);
  hero.userData.badge = badge;
  return hero;
}

/* ══════════════════════════════════════════════════════
   몬스터 — 종류별 조형
   ══════════════════════════════════════════════════════ */

/* 눈 + 발광 헤일로 */
function evilEyes(group, M, y, z, scale = 1, color = 0xffd36e) {
  const s = new Sculpt();
  s.add(sphG(0.045 * scale, 8, 6), M.glow, [-0.11 * scale, y, z], null, [1.1, 0.85, 0.7]);
  s.add(sphG(0.045 * scale, 8, 6), M.glow, [0.11 * scale, y, z], null, [1.1, 0.85, 0.7]);
  s.add(sphG(0.018 * scale, 6, 5), M.pupil, [-0.11 * scale, y, z + 0.02]);
  s.add(sphG(0.018 * scale, 6, 5), M.pupil, [0.11 * scale, y, z + 0.02]);
  // 눈썹(화난 인상)
  s.add(boxG(0.13 * scale, 0.026 * scale, 0.03), M.brow, [-0.11 * scale, y + 0.055 * scale, z - 0.022], [0, 0, -0.3]);
  s.add(boxG(0.13 * scale, 0.026 * scale, 0.03), M.brow, [0.11 * scale, y + 0.055 * scale, z - 0.022], [0, 0, 0.3]);
  s.build(group);
  return { color };
}

/* 검 한 자루 (몬스터 손에 든 형태로 회전은 바깥에서) */
function swordIn(bladeColor, hiltColor, len = 1.3) {
  const w = makeWeapon({ blade: bladeColor, hilt: hiltColor, len });
  w.scale.setScalar(0.85);
  return w;
}

/* 공통 몬스터 재질 세트 */
function monMats(o) {
  const skin = o.skin || 0x6f9a52;
  return matSet({
    skin: { color: skin },
    skinD: { color: shade(skin, 0.78) },
    skinL: { color: shade(skin, 1.15) },
    cloth: { color: o.cloth || 0x5a4a38 },
    clothD: { color: shade(o.cloth || 0x5a4a38, 0.72) },
    metal: { color: o.metal || 0x9aa4b0 },
    metalD: { color: shade(o.metal || 0x9aa4b0, 0.7) },
    metalL: { color: shade(o.metal || 0x9aa4b0, 1.2) },
    leather: { color: o.leather || 0x4a3a2a },
    bone: { color: 0xe8e0cc },
    gold: { color: o.gold || 0xcaa65c, emissive: 0x2a1e08, ei: 1 },
    glow: { color: o.eyeColor || 0xffd36e, emissive: o.eyeColor || 0xffd36e, ei: 1.35, flat: false },
    pupil: { color: 0x1a1216 },
    brow: { color: 0x2a1f22 },
    dark: { color: 0x2a2430 },
    gem: { color: o.gem || 0x8fe0ff, emissive: 0x3fa0d0, ei: 1.2, flat: false }
  });
}

/* 접지 그림자 · 스케일 마무리 */
function finish(g, parts, height, style) {
  if (style.shadow !== false) {
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.6 * (style.scale || 1), 16),
      new THREE.MeshBasicMaterial({ color: 0x2a3428, transparent: true, opacity: 0.2, depthWrite: false })
    );
    blob.rotation.x = -Math.PI / 2;
    blob.position.y = 0.02;
    blob.scale.set(1, 1, 0.6);
    g.add(blob);
    parts.shadow = blob;
  }
  if (style.scale) g.scale.setScalar(style.scale);
  g.userData.height = height * (style.scale || 1);
  g.userData.parts = parts;
  g.userData.kind = 'monster';
  return g;
}

/* ── 휴머노이드 몬스터 (고블린 · 오크 · 무사 · 기사류 공통) ── */
function humanoid(o) {
  const M = o.M;
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  const P = {};

  const legH = o.legH || 0.5;
  const torsoY = o.torsoY || 0.9;
  const headY = o.headY || 1.5;

  /* 다리 */
  const mkLeg = (x) => {
    const hip = new THREE.Group();
    hip.position.set(x, legH, 0);
    const s = new Sculpt();
    if (o.humanLegs) {
      s.add(cylG(o.legW * 0.5, o.legW * 0.44, legH * 0.85, 8), o.legMat, [0, -legH * 0.42, 0]);
      s.add(boxG(o.legW * 1.02, 0.09, o.legW * 1.2), o.bootMat || M.leather, [0, -legH * 0.86, 0.02]);
      s.add(domeG(o.legW * 0.48, 8, 4), o.bootMat || M.leather, [0, -legH * 0.86, o.legW * 0.55], [0.25, 0, 0], [1, 1, 1.1]);
    } else {
      s.add(cylG(o.legW * 0.52, o.legW * 0.4, legH * 0.62, 7), o.legMat, [0, -legH * 0.3, 0]);
      s.add(boxG(o.legW * 0.95, legH * 0.34, o.legW * 0.95), o.bootMat || M.leatherD, [0, -legH * 0.78, 0.02]);
    }
    s.build(hip);
    return hip;
  };
  P.legL = mkLeg(-(o.stance || 0.16));
  P.legR = mkLeg(o.stance || 0.16);
  body.add(P.legL, P.legR);

  /* 허리 */
  if (o.loin) {
    const waist = new THREE.Group();
    waist.position.y = legH + 0.05;
    const s = new Sculpt();
    s.add(cylG(o.hipW * 0.52, o.hipW * 0.66, 0.34, 8), M.cloth, [0, 0.02, 0]);
    s.add(boxG(o.hipW * 1.02, 0.07, o.hipW * 0.8), M.leather, [0, 0.14, 0]);
    s.add(boxG(0.08, 0.08, 0.03), M.gold, [0, 0.14, o.hipW * 0.42]);
    s.build(waist);
    body.add(waist);
  }

  /* 몸통 */
  const torso = new THREE.Group();
  torso.position.y = torsoY;
  {
    const s = new Sculpt();
    // 배 · 가슴 실루엣
    s.add(sphG(1, 14, 10), o.torsoMat, [0, o.torsoH * 0.5, 0], null, [o.torsoW * 0.5, o.torsoH * 0.55, o.torsoD * 0.5]);
    if (o.belly) s.add(sphG(1, 12, 8), o.bellyMat || o.torsoMat, [0, o.torsoH * 0.28, o.torsoD * 0.1], null, [o.torsoW * 0.44, o.torsoH * 0.3, o.torsoD * 0.42]);
    if (o.chestArmor) {
      s.add(sphG(1, 12, 8), M.metal, [0, o.torsoH * 0.62, 0.015], null, [o.torsoW * 0.48, o.torsoH * 0.3, o.torsoD * 0.46]);
      s.add(boxG(o.torsoW * 0.62, 0.05, 0.04), M.metalD, [0, o.torsoH * 0.66, o.torsoD * 0.4]);
      s.add(boxG(o.torsoW * 0.9, 0.05, o.torsoD * 0.8), M.metalD, [0, o.torsoH * 0.2, 0]);
    }
    if (o.vest) {
      s.add(sphG(1, 12, 9), M.leather, [0, o.torsoH * 0.52, 0], null, [o.torsoW * 0.57, o.torsoH * 0.39, o.torsoD * 0.56]);
      s.add(boxG(o.torsoW * 0.88, 0.05, o.torsoD * 0.94), M.leather, [0, o.torsoH * 0.26, 0]);
      s.add(boxG(0.05, o.torsoH * 0.34, 0.03), M.leather, [-o.torsoW * 0.17, o.torsoH * 0.62, o.torsoD * 0.44]);
      s.add(boxG(0.05, o.torsoH * 0.34, 0.03), M.leather, [o.torsoW * 0.17, o.torsoH * 0.62, o.torsoD * 0.44]);
    }
    if (o.sash) s.add(boxG(o.torsoW * 1.02, 0.13, o.torsoD * 1.06), o.sashMat || M.cloth, [0, o.torsoH * 0.28, 0]);
    if (o.crossStrap) {
      s.add(boxG(0.06, o.torsoH * 0.8, 0.03), M.leather, [0, o.torsoH * 0.5, o.torsoD * 0.47], [0, 0, 0.4]);
    }
    s.build(torso);
  }

  /* 어깨 견갑 */
  if (o.pauldrons) {
    const mk = (side) => {
      const q = new THREE.Group();
      const s = new Sculpt();
      s.add(domeG(o.torsoW * 0.34, 10, 5), M.metal, [0, 0, 0], [0, 0, side * 0.25], [1.05, 0.85, 1.0]);
      s.add(torusG(o.torsoW * 0.32, 0.016, 4, 12), M.metalD, [0, -0.02, 0], [Math.PI / 2, 0, side * 0.25]);
      if (o.spikes) s.add(coneG(0.05, 0.2, 5), M.metalL, [side * 0.05, 0.14, 0], [0, 0, side * -0.4]);
      else s.add(sphG(0.03, 6, 5), M.gold, [0, 0.1, 0.01]);
      s.build(q);
      return q;
    };
    const pl = mk(-1), pr = mk(1);
    pl.position.set(-o.torsoW * 0.53, o.torsoH * 0.86, 0);
    pr.position.set(o.torsoW * 0.53, o.torsoH * 0.86, 0);
    torso.add(pl, pr);
  }

  /* 머리 */
  const head = new THREE.Group();
  head.position.y = headY - torsoY;
  {
    const s = new Sculpt();
    s.add(cylG(o.neckW || 0.08, (o.neckW || 0.08) * 1.15, 0.13, 7), o.skinMat, [0, -(o.headR || 0.24) - 0.02, 0]);
    s.add(sphG(o.headR || 0.24, 12, 9), o.skinMat, [0, 0, 0], null, [1, o.headH || 1.0, o.headD || 0.95]);
    if (o.jaw) {
      s.add(sphG((o.headR || 0.24) * 0.78, 10, 7), o.jawMat || o.skinMat, [0, -(o.headR || 0.24) * 0.52, (o.headR || 0.24) * 0.28], null, [1, 0.7, 0.9]);
    }
    if (o.snout) {
      s.add(sphG(o.headR * 0.48, 9, 6), o.snoutMat || o.skinMat, [0, -o.headR * 0.2, o.headR * 0.85], null, [1, 0.75, 1.15]);
      s.add(sphG(0.03, 6, 5), M.dark, [0, -o.headR * 0.16, o.headR * 1.3]);
    }
    if (o.ears === 'point') {
      s.add(coneG(o.headR * 0.28, o.headR * 0.95, 5), o.skinMat, [-o.headR * 0.95, o.headR * 0.15, 0], [0, 0, 1.25], [1, 1, 0.5]);
      s.add(coneG(o.headR * 0.28, o.headR * 0.95, 5), o.skinMat, [o.headR * 0.95, o.headR * 0.15, 0], [0, 0, -1.25], [1, 1, 0.5]);
    } else if (o.ears === 'round') {
      s.add(sphG(o.headR * 0.24, 7, 5), o.skinMat, [-o.headR * 0.95, o.headR * 0.05, 0], null, [0.5, 1, 0.8]);
      s.add(sphG(o.headR * 0.24, 7, 5), o.skinMat, [o.headR * 0.95, o.headR * 0.05, 0], null, [0.5, 1, 0.8]);
    } else if (o.ears === 'cow') {
      s.add(coneG(o.headR * 0.2, o.headR * 0.8, 5), o.skinMat, [-o.headR * 0.9, o.headR * 0.25, 0], [0, 0, 2.0], [1, 1, 0.55]);
      s.add(coneG(o.headR * 0.2, o.headR * 0.8, 5), o.skinMat, [o.headR * 0.9, o.headR * 0.25, 0], [0, 0, -2.0], [1, 1, 0.55]);
      s.add(sphG(o.headR * 0.4, 8, 6), o.skinMat, [0, o.headR * 0.6, -o.headR * 0.2], null, [1, 0.6, 1]);
    }
    if (o.tusks) {
      s.add(coneG(o.headR * 0.1, o.headR * 0.5, 5), M.bone, [-o.headR * 0.38, -o.headR * 0.55, o.headR * 0.72], [2.6, 0, 0.2]);
      s.add(coneG(o.headR * 0.1, o.headR * 0.5, 5), M.bone, [o.headR * 0.38, -o.headR * 0.55, o.headR * 0.72], [2.6, 0, -0.2]);
    }
    if (o.bandana) {
      s.add(torusG(o.headR * 0.98, o.headR * 0.14, 5, 14), M.cloth, [0, o.headR * 0.32, 0], [Math.PI / 2 - 0.12, 0, 0]);
      s.add(boxG(o.headR * 0.3, o.headR * 0.5, 0.04), M.cloth, [o.headR * 0.9, o.headR * 0.05, -o.headR * 0.2], [0, 0, 0.5]);
    }
    if (o.hood) {
      s.add(sphG(o.headR * 1.16, 12, 9), M.cloth, [0, o.headR * 0.16, -o.headR * 0.06], null, [1, 0.95, 1.02]);
      s.add(coneG(o.headR * 0.5, o.headR * 0.8, 8), M.cloth, [0, o.headR * 1.1, -o.headR * 0.3], [-0.5, 0, 0]);
    }
    if (o.helm) {
      s.add(domeG(o.headR * 1.1, 12, 6), o.helmMat || M.metal, [0, o.headR * 0.2, 0], null, [1, 1, 1.04]);
      s.add(torusG(o.headR * 1.06, o.headR * 0.1, 4, 16), o.helmMat || M.metalD, [0, o.headR * 0.2, 0], [Math.PI / 2, 0, 0]);
      s.add(boxG(o.headR * 0.22, o.headR * 0.9, 0.04), M.metalD, [0, o.headR * 0.05, o.headR * 0.95]);
      if (o.helmSpike !== false) {
        s.add(coneG(o.headR * 0.16, o.headR * 0.75, 6), M.metalL, [0, o.headR * 1.15, 0]);
      }
    }
    if (o.horns) {
      for (const side of [-1, 1]) {
        s.add(coneG(o.headR * 0.16, o.headR * 0.9, 6), M.bone, [side * o.headR * 0.62, o.headR * 0.72, 0], [0, 0, side * -0.85]);
        s.add(coneG(o.headR * 0.11, o.headR * 0.6, 6), M.bone, [side * o.headR * 0.92, o.headR * 1.0, 0], [0, 0, side * -0.35]);
      }
    }
    if (o.mask) {
      s.add(boxG(o.headR * 1.4, o.headR * 0.5, o.headR * 0.3), o.maskMat || M.clothD, [0, -o.headR * 0.32, o.headR * 0.75]);
    }
    s.build(head);
    evilEyes(head, M, o.eyeY === undefined ? o.headR * 0.16 : o.eyeY, o.headR * 0.92, o.headR * 3.0, o.eyeColor);
  }

  /* 팔 */
  const mkArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * o.torsoW * 0.6, o.torsoH * 0.82, 0);
    const s = new Sculpt();
    s.add(cylG(o.armW * 0.5, o.armW * 0.44, o.armH, 8), o.armMat || o.skinMat, [0, -o.armH * 0.5, 0]);
    if (o.armArmor) s.add(cylG(o.armW * 0.56, o.armW * 0.5, o.armH * 0.45, 8), M.metalD, [0, -o.armH * 0.3, 0]);
    s.add(sphG(o.armW * 0.52, 8, 6), o.handMat || M.leather, [0, -o.armH - 0.04, 0.01], null, [1, 0.9, 1.1]);
    s.build(shoulder);
    return shoulder;
  };
  P.armL = mkArm(-1);
  P.armR = mkArm(1);
  torso.add(head, P.armL, P.armR);
  body.add(torso);

  /* 망토 */
  if (o.cape) {
    const c = new THREE.Group();
    c.position.set(0, o.torsoH * 0.76, -o.torsoD * 0.5);
    const s = new Sculpt();
    s.add(boxG(o.torsoW * 0.95, 0.9, 0.03), M.cloth, [0, -0.45, 0], [0.1, 0, 0]);
    s.add(boxG(o.torsoW * 1.05, 0.85, 0.02), M.clothD, [0, -1.25, -0.06], [0.16, 0, 0]);
    s.build(c);
    torso.add(c);
    P.cape = c;
  }

  P.body = torso;
  P.head = head;
  P.torso = torso;
  return { g, body, torso, parts: P };
}

/* 무기를 손에 쥔 형태로 붙인다 */
function holdWeapon(P, w, side = 1, rot = [0.2, 0, 0.2], pos = [0, -0.55, 0.06]) {
  w.position.set(side * 0.04 + pos[0], pos[1], pos[2]);
  w.rotation.set(rot[0], rot[1], rot[2]);
  (side > 0 ? P.armR : P.armL).add(w);
  P.weapon = w;
  return w;
}

export function makeMonster(type, style = {}) {
  const eye = style.eyeColor || 0xffd36e;

  /* ── 슬라임 ─────────────────────────────── */
  if (type === 'slime' || type === 'sandSlime') {
    const sandy = type === 'sandSlime';
    const c = style.color || (sandy ? 0xd9b46a : 0x7fd86a);
    const M = matSet({
      jelly: { color: c, transparent: true, opacity: 0.72, emissive: shade(c, 0.35), ei: 0.6, flat: false, depthWrite: false },
      core: { color: shade(c, 0.72), emissive: shade(c, 0.6), ei: 0.9, transparent: true, opacity: 0.9, flat: false },
      shine: { color: 0xffffff, transparent: true, opacity: 0.55, flat: false, depthWrite: false },
      eye: { color: 0x14161c, flat: false },
      white: { color: 0xf6fbff, flat: false },
      gold: { color: 0xe8cf8a, emissive: 0x4a3410, ei: 1 },
      mouth: { color: 0x3a2a34, flat: false }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    const jelly = new THREE.Group();
    jelly.position.y = 0.5;
    const s = new Sculpt();
    s.add(sphG(0.62, 18, 12), M.jelly, [0, 0, 0], null, [1.12, 0.9, 1.12]);
    s.add(sphG(0.34, 12, 9), M.core, [0, -0.06, 0], null, [1, 0.85, 1]);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      s.add(sphG(0.038 + i * 0.008, 7, 5), M.shine, [Math.cos(a) * 0.22, 0.02 + i * 0.05, Math.sin(a) * 0.22]);
    }
    s.add(sphG(0.09, 8, 6), M.shine, [-0.3, 0.3, 0.34], null, [1, 0.55, 0.45]);
    // 눈 · 입
    s.add(sphG(0.08, 10, 8), M.white, [-0.2, 0.15, 0.62], null, [0.95, 1, 0.55]);
    s.add(sphG(0.08, 10, 8), M.white, [0.2, 0.15, 0.62], null, [0.95, 1, 0.55]);
    s.add(sphG(0.042, 8, 6), M.eye, [-0.2, 0.14, 0.675]);
    s.add(sphG(0.042, 8, 6), M.eye, [0.2, 0.14, 0.675]);
    s.add(torusG(0.075, 0.016, 5, 12, Math.PI), M.mouth, [0, -0.06, 0.65], [0, 0, Math.PI]);
    s.build(jelly);
    // 방울 · 물방울
    for (let i = 0; i < 3; i++) {
      const drip = new THREE.Mesh(sphG(0.085, 8, 6), M.jelly);
      drip.position.set(-0.42 + i * 0.42, 0.16, 0.28);
      jelly.add(drip);
    }
    if (sandy) {
      const crown = new THREE.Mesh(coneG(0.15, 0.2, 5), M.gold);
      crown.position.set(0, 0.66, 0);
      jelly.add(crown);
    }
    body.add(jelly);
    g.add(body);
    const parts = { body: jelly, jelly, head: jelly };
    return finish(g, parts, 1.15, style);
  }

  /* ── 고블린 ─────────────────────────────── */
  if (type === 'goblin') {
    const skinC = style.color || 0x6f9a52;
    const M = monMats({ skin: skinC, cloth: 0x6a4a30, leather: 0x4a3a28, eyeColor: eye, metal: 0x9aa4b0 });
    const h = humanoid({
      M, skinMat: M.skin, legMat: M.skinD, bootMat: M.leather,
      torsoMat: M.skin, torsoW: 0.6, torsoD: 0.4, torsoH: 0.6, torsoY: 0.82,
      legH: 0.5, legW: 0.2, stance: 0.16, humanLegs: false,
      headR: 0.24, headY: 1.6, headH: 1.0, headD: 0.98, ears: 'point', snout: true, jaw: true,
      bandana: true, vest: true, loin: true, hipW: 0.44, armW: 0.17, armH: 0.5,
      eyeColor: eye, eyeY: 0.03
    });
    // 고블린 어깨 장식 · 검
    const s = new Sculpt();
    s.add(boxG(0.16, 0.1, 0.24), M.leather, [-0.34, 1.28, 0], [0, 0, 0.2]);
    s.add(boxG(0.16, 0.1, 0.24), M.leather, [0.34, 1.28, 0], [0, 0, -0.2]);
    s.build(h.body);
    const w = swordIn(0xc4d0d8, 0x4a3527, 1.15);
    holdWeapon(h.parts, w, 1, [0.15, 0, 0.25], [0.06, -0.5, 0.1]);
    w.scale.setScalar(0.8);
    // 허리 천
    const loin = new THREE.Mesh(cylG(0.17, 0.24, 0.3, 7), M.cloth);
    loin.position.y = 0.6;
    loin.scale.set(1, 1, 0.72);
    h.body.add(loin);
    return finish(h.g, h.parts, 1.85, style);
  }

  /* ── 갑옷 고블린 (보스) ─────────────────── */
  if (type === 'armorGoblin') {
    const skinC = 0x6f8a52;
    const M = monMats({ skin: skinC, cloth: 0x4a3a2a, metal: 0xa8b2c0, gold: 0xd8b05a, eyeColor: 0xff7a4a });
    const h = humanoid({
      M, skinMat: M.skin, legMat: M.metalD, bootMat: M.metalD,
      torsoMat: M.skin, torsoW: 0.95, torsoD: 0.62, torsoH: 0.9, torsoY: 1.15,
      legH: 0.6, legW: 0.28, stance: 0.26, humanLegs: true,
      headR: 0.32, headY: 2.26, ears: 'point', snout: true, jaw: true,
      chestArmor: true, pauldrons: true, spikes: true, sash: true, sashMat: M.cloth,
      armW: 0.24, armH: 0.7, armArmor: true, eyeColor: 0xff7a4a, eyeY: 0.05,
      cape: true
    });
    // 투구
    const hs = new Sculpt();
    hs.add(domeG(0.35, 12, 6), M.metal, [0, 0.16, 0], null, [1, 1, 1.02]);
    hs.add(boxG(0.72, 0.07, 0.72), M.metalD, [0, 0.1, 0]);
    hs.add(coneG(0.07, 0.34, 6), M.metalL, [0, 0.55, 0]);
    hs.add(coneG(0.05, 0.2, 6), M.gold, [-0.26, 0.38, 0], [0, 0, -0.6]);
    hs.add(coneG(0.05, 0.2, 6), M.gold, [0.26, 0.38, 0], [0, 0, 0.6]);
    hs.build(h.parts.head);
    // 철퇴 + 방패
    const club = new THREE.Group();
    const cs = new Sculpt();
    cs.add(cylG(0.05, 0.06, 1.3, 7), M.leather, [0, 0.35, 0]);
    cs.add(cylG(0.21, 0.24, 0.44, 8), M.metal, [0, 1.0, 0]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      cs.add(coneG(0.055, 0.2, 4), M.metalL, [Math.cos(a) * 0.22, 1.02, Math.sin(a) * 0.22], [Math.sin(a) * 1.2, 0, -Math.cos(a) * 1.2]);
    }
    cs.build(club);
    club.position.set(0.1, -0.5, 0.05);
    h.parts.armR.add(club);
    h.parts.weapon = club;
    const shield = new THREE.Group();
    const ss = new Sculpt();
    ss.add(cylG(0.5, 0.5, 0.1, 8), M.metalD, [0, 0, 0], [0, 0, Math.PI / 2]);
    ss.add(torusG(0.5, 0.05, 5, 16), M.metal, [0, 0, 0], [0, Math.PI / 2, 0]);
    ss.add(sphG(0.12, 8, 6), M.gold, [0.06, 0, 0], null, [0.5, 1, 1]);
    ss.build(shield);
    shield.position.set(-0.16, -0.5, 0.1);
    shield.rotation.z = 0.1;
    h.parts.armL.add(shield);
    return finish(h.g, h.parts, 2.6, style);
  }

  /* ── 골렘 ───────────────────────────────── */
  if (type === 'golem') {
    const magma = !!style.magma;
    const crystal = !!style.crystal;
    const rock = magma ? 0x7a5a50 : crystal ? 0x8fa2bc : 0x8a93a6;
    const M = matSet({
      rock: { color: rock },
      rockD: { color: shade(rock, 0.74) },
      rockL: { color: shade(rock, 1.18) },
      crack: magma
        ? { color: 0xffb070, emissive: 0xff5a10, ei: 1.5, flat: false }
        : { color: 0x9fe8ff, emissive: 0x2fa8e0, ei: 1.2, flat: false },
      gem: { color: magma ? 0xffc27a : 0x8fe0ff, emissive: magma ? 0xff6a20 : 0x3fb0d0, ei: 1.4, flat: false },
      glow: { color: magma ? 0xffc080 : 0x9fe8ff, emissive: magma ? 0xff7a30 : 0x5fc0e8, ei: 1.4, flat: false },
      pupil: { color: 0x241a18 },
      brow: { color: 0x3a3230 }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const torso = new THREE.Group();
    torso.position.y = 1.15;
    {
      const s = new Sculpt();
      // 바위 덩어리 몸통
      s.add(icoG(0.62, 0), M.rock, [0, 0.15, 0], [0.2, 0.5, 0.1], [1.05, 1.2, 0.85]);
      s.add(icoG(0.42, 0), M.rockD, [0, -0.35, 0.06], [0.5, 0.2, 0.4], [1.1, 0.8, 0.9]);
      s.add(icoG(0.34, 0), M.rockL, [-0.28, 0.42, 0.12], [0.3, 0.9, 0.2], [1, 0.9, 0.8]);
      s.add(icoG(0.3, 0), M.rockL, [0.3, 0.38, -0.1], [0.7, 0.1, 0.3], [1, 1.1, 0.8]);
      // 마그마/수정 균열
      for (let i = 0; i < 4; i++) {
        s.add(boxG(0.06, 0.34, 0.06), M.crack, [-0.28 + i * 0.19, 0.1 + (i % 2) * 0.16, 0.4], [0, 0, 0.4 - i * 0.3]);
      }
      s.add(sphG(0.2, 10, 8), M.gem, [0, 0.22, 0.46], null, [1, 1, 0.6]);
      // 어깨 바위
      s.add(icoG(0.34, 0), M.rockD, [-0.72, 0.48, 0], [0.4, 0.2, 0.1], [1.1, 0.9, 1]);
      s.add(icoG(0.34, 0), M.rockD, [0.72, 0.48, 0], [0.1, 0.6, 0.3], [1.1, 0.9, 1]);
      if (crystal) {
        for (let i = 0; i < 4; i++) {
          s.add(octaG(0.14 + i * 0.03), M.gem, [0.18 + i * 0.14, 0.6 + i * 0.12, -0.2], [0.3, i, 0.2]);
        }
      } else if (magma) {
        s.add(sphG(0.24, 10, 8), M.crack, [0, 0.62, -0.1], null, [1, 0.7, 1]);
      }
      s.build(torso);
    }
    const head = new THREE.Group();
    head.position.y = 0.95;
    {
      const s = new Sculpt();
      s.add(icoG(0.3, 0), M.rock, [0, 0, 0], [0.3, 0.4, 0.2], [1, 0.9, 0.95]);
      s.add(boxG(0.34, 0.1, 0.2), M.rockD, [0, -0.12, 0.2]);
      s.build(head);
      evilEyes(head, M, 0.04, 0.27, 0.9);
    }
    torso.add(head);
    const mkArm = (side) => {
      const a = new THREE.Group();
      a.position.set(side * 0.78, 0.42, 0);
      const s = new Sculpt();
      s.add(icoG(0.22, 0), M.rock, [0, -0.35, 0], [0.2, 0.4, 0.1], [1, 1.6, 1]);
      s.add(icoG(0.28, 0), M.rockD, [0, -0.82, 0.04], [0.6, 0.2, 0.3], [1, 0.9, 1]);
      s.add(icoG(0.16, 0), M.rockL, [side * 0.1, -1.02, 0.1], [0.2, 0.5, 0.3]);
      s.build(a);
      torso.add(a);
      return a;
    };
    const AL = mkArm(-1), AR = mkArm(1);
    const mkLeg = (side) => {
      const l = new THREE.Group();
      l.position.set(side * 0.34, 0.6, 0);
      const s = new Sculpt();
      s.add(icoG(0.26, 0), M.rock, [0, -0.3, 0], [0.2, 0.3, 0.1], [1, 1.2, 1]);
      s.add(icoG(0.24, 0), M.rockD, [0, -0.58, 0.04], [0.4, 0.6, 0.2], [1.1, 0.6, 1.2]);
      s.build(l);
      body.add(l);
      return l;
    };
    body.add(torso, mkLeg(-1), mkLeg(1));
    const parts = { body: torso, head, armL: AL, armR: AR, torso };
    return finish(g, parts, 2.35, style);
  }

  /* ── 미라 ───────────────────────────────── */
  if (type === 'mummy') {
    const wrap = 0xd9caa2;
    const M = matSet({
      wrap: { color: wrap },
      wrapD: { color: shade(wrap, 0.8) },
      wrapL: { color: shade(wrap, 1.1) },
      gold: { color: 0xd8b45a, emissive: 0x3a2a08, ei: 1 },
      gem: { color: 0x8fe0ff, emissive: 0x2fa0c8, ei: 1.2, flat: false },
      steel: { color: 0xb8b0a0 },
      glow: { color: 0x8fe0ff, emissive: 0x5fd0ff, ei: 1.5, flat: false },
      pupil: { color: 0x0a1620 },
      brow: { color: 0x6a5a3a }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const torso = new THREE.Group();
    torso.position.y = 1.05;
    {
      const s = new Sculpt();
      // 붕대 감긴 몸통 — 타원 위에 얇은 띠를 겹쳐 감는다
      s.add(sphG(1, 14, 10), M.wrap, [0, 0.2, 0], null, [0.33, 0.42, 0.23]);
      for (let i = 0; i < 7; i++) {
        const y = 0.02 + i * 0.11;
        const k = 1 - Math.pow((y - 0.2) / 0.42, 2) * 0.35;
        s.add(torusG(0.33 * k, 0.02, 4, 18), i % 2 ? M.wrapD : M.wrapL,
          [0, y, 0], [Math.PI / 2 + (i % 2 ? 0.1 : -0.08), 0, 0], [1, 0.7, 1]);
      }
      // 가슴 장식 · 부적
      s.add(boxG(0.5, 0.09, 0.34), M.gold, [0, 0.4, 0.02]);
      s.add(octaG(0.08), M.gem, [0, 0.4, 0.22]);
      s.add(boxG(0.11, 0.15, 0.04), M.gold, [0.16, 0.16, 0.24], [0, 0, 0.2]);
      s.build(torso);
    }
    const head = new THREE.Group();
    head.position.y = 0.72;
    {
      const s = new Sculpt();
      s.add(sphG(0.2, 12, 9), M.wrap, [0, 0, 0], null, [1, 1.06, 0.95]);
      for (let i = 0; i < 4; i++) {
        s.add(torusG(0.2, 0.016, 4, 14), i % 2 ? M.wrapD : M.wrapL, [0, -0.06 + i * 0.06, 0], [Math.PI / 2 + 0.08 * (i - 1.5), 0, 0]);
      }
      // 금 가면 (앞면만)
      s.add(boxG(0.3, 0.34, 0.07), M.gold, [0, -0.01, 0.15]);
      s.add(boxG(0.34, 0.07, 0.09), M.gold, [0, 0.17, 0.13]);
      s.add(coneG(0.07, 0.22, 6), M.gold, [0, 0.24, -0.04], [0.35, 0, 0]);
      s.build(head);
      evilEyes(head, M, 0.02, 0.19, 0.85, 0x8fe0ff);
    }
    torso.add(head);
    const mkArm = (side) => {
      const a = new THREE.Group();
      a.position.set(side * 0.34, 0.36, 0);
      a.rotation.x = -0.55;
      a.rotation.z = side * -0.12;
      const s = new Sculpt();
      s.add(cylG(0.075, 0.05, 0.56, 7), M.wrap, [0, -0.28, 0]);
      for (let i = 0; i < 4; i++) s.add(torusG(0.072, 0.013, 4, 10), i % 2 ? M.wrapD : M.wrapL, [0, -0.08 - i * 0.13, 0], [Math.PI / 2, 0, 0]);
      s.add(sphG(0.06, 7, 5), M.wrapD, [0, -0.58, 0.01]);
      s.build(a);
      torso.add(a);
      return a;
    };
    const AL = mkArm(-1), AR = mkArm(1);
    // 코페시
    const kh = new THREE.Group();
    const ks = new Sculpt();
    ks.add(cylG(0.028, 0.032, 0.22, 6), M.gold, [0, 0, 0]);
    ks.add(boxG(0.055, 0.62, 0.018), M.steel, [0.035, 0.4, 0], [0, 0, 0.2]);
    ks.add(boxG(0.055, 0.18, 0.018), M.steel, [0.14, 0.68, 0], [0, 0, 1.15]);
    ks.build(kh);
    kh.position.set(0.02, -0.55, 0.05);
    kh.rotation.set(0.15, 0, 0.2);
    AR.add(kh);
    // 하의 · 다리
    const skirtS = new Sculpt();
    skirtS.add(cylG(0.2, 0.34, 0.6, 9), M.wrapD, [0, 0, 0], null, [1, 1, 0.75]);
    for (let i = 0; i < 3; i++) skirtS.add(torusG(0.3 - i * 0.05, 0.013, 4, 14), M.wrapL, [0, 0.12 - i * 0.2, 0], [Math.PI / 2, 0, 0], [1, 0.75, 1]);
    const skirt = new THREE.Group();
    skirt.position.y = 0.66;
    skirtS.build(skirt);
    body.add(skirt);
    const mkLeg = (side) => {
      const l = new THREE.Group();
      l.position.set(side * 0.13, 0.5, 0);
      const s = new Sculpt();
      s.add(cylG(0.075, 0.06, 0.5, 7), M.wrap, [0, -0.25, 0]);
      for (let i = 0; i < 3; i++) s.add(torusG(0.073, 0.012, 4, 10), M.wrapD, [0, -0.1 - i * 0.15, 0], [Math.PI / 2, 0, 0]);
      s.add(boxG(0.14, 0.09, 0.22), M.wrapD, [0, -0.48, 0.04]);
      s.build(l);
      body.add(l);
      return l;
    };
    const LL = mkLeg(-1), RL = mkLeg(1);
    body.add(torso);
    const parts = { body: torso, head, armL: AL, armR: AR, legL: LL, legR: RL, weapon: kh };
    return finish(g, parts, 2.2, style);
  }

  /* ── 피라미드 수호자 (아누비스) ─────────── */
  if (type === 'guardian') {
    const stone = 0xc9b07a;
    const M = matSet({
      stone: { color: stone },
      stoneD: { color: shade(stone, 0.78) },
      stoneL: { color: shade(stone, 1.15) },
      gold: { color: 0xd8b04a, emissive: 0x3a2a08, ei: 1 },
      gem: { color: 0x8fe0ff, emissive: 0x3fa8d0, ei: 1.3, flat: false },
      glow: { color: 0x8fd8ff, emissive: 0x5fc0f0, ei: 1.5, flat: false },
      pupil: { color: 0x0a1620 },
      brow: { color: 0x8a7040 },
      cloth: { color: 0xb89a62, side: THREE.DoubleSide }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const torso = new THREE.Group();
    torso.position.y = 1.18;
    {
      const s = new Sculpt();
      // 돌 조각을 깎은 듯한 상체
      s.add(sphG(1, 12, 9), M.stone, [0, 0.22, 0], null, [0.4, 0.42, 0.26]);
      s.add(sphG(1, 10, 7), M.stoneL, [-0.16, 0.3, 0.12], null, [0.2, 0.16, 0.14]);
      s.add(sphG(1, 10, 7), M.stoneL, [0.16, 0.3, 0.12], null, [0.2, 0.16, 0.14]);
      s.add(cylG(0.42, 0.34, 0.2, 10), M.stoneD, [0, 0.0, 0], [0, 0, 0], [1, 1, 0.7]);
      // 금 목걸이 · 가슴 장식
      s.add(torusG(0.3, 0.05, 5, 16), M.gold, [0, 0.44, 0.02], [Math.PI / 2 + 0.08, 0, 0], [1, 1, 0.8]);
      for (let i = 0; i < 5; i++) {
        const a = -0.7 + i * 0.35;
        s.add(coneG(0.03, 0.09, 4), M.gold, [Math.sin(a) * 0.3, 0.38 - Math.abs(a) * 0.06, 0.19 + Math.cos(a) * 0.03]);
      }
      s.add(boxG(0.55, 0.09, 0.4), M.gold, [0, 0.06, 0]);
      s.add(octaG(0.09), M.gem, [0, 0.06, 0.24]);
      s.build(torso);
    }
    const head = new THREE.Group();
    head.position.y = 0.76;
    {
      const s = new Sculpt();
      s.add(sphG(0.22, 12, 9), M.stone, [0, 0.03, 0], null, [1, 1.1, 0.95]);
      s.add(sphG(1, 10, 7), M.stoneD, [0, -0.06, 0.19], null, [0.1, 0.075, 0.16]);   // 주둥이
      s.add(boxG(0.09, 0.05, 0.14), M.stoneD, [0, -0.02, 0.26]);
      // 긴 귀 (뒤로 살짝 젖힌)
      s.add(coneG(0.075, 0.46, 4), M.stone, [-0.15, 0.4, -0.04], [0.12, 0, 0.16], [1, 1, 0.45]);
      s.add(coneG(0.075, 0.46, 4), M.stone, [0.15, 0.4, -0.04], [0.12, 0, -0.16], [1, 1, 0.45]);
      // 금 머리 장식
      s.add(torusG(0.215, 0.035, 4, 14), M.gold, [0, 0.12, 0], [Math.PI / 2 + 0.1, 0, 0], [1, 1, 0.9]);
      s.add(boxG(0.1, 0.2, 0.24), M.gold, [0, 0.26, -0.02]);
      s.add(boxG(0.28, 0.06, 0.24), M.gold, [0, 0.16, -0.02]);
      s.build(head);
      evilEyes(head, M, 0.02, 0.205, 0.9, 0x8fd8ff);
    }
    torso.add(head);
    const mkArm = (side) => {
      const a = new THREE.Group();
      a.position.set(side * 0.4, 0.34, 0);
      a.rotation.z = side * -0.12;
      const s = new Sculpt();
      s.add(cylG(0.095, 0.07, 0.58, 7), M.stone, [0, -0.29, 0]);
      s.add(torusG(0.092, 0.022, 4, 10), M.gold, [0, -0.1, 0], [Math.PI / 2, 0, 0]);
      s.add(torusG(0.078, 0.018, 4, 10), M.gold, [0, -0.44, 0], [Math.PI / 2, 0, 0]);
      s.add(sphG(0.085, 8, 6), M.stoneD, [0, -0.6, 0.02], null, [1, 0.9, 1.1]);
      s.build(a);
      torso.add(a);
      return a;
    };
    const AL = mkArm(-1), AR = mkArm(1);
    // 지팡이
    const staff = new THREE.Group();
    const ss = new Sculpt();
    ss.add(cylG(0.038, 0.045, 1.85, 7), M.gold, [0, 0.35, 0]);
    ss.add(torusG(0.14, 0.03, 5, 12), M.gold, [0, 1.36, 0]);
    ss.add(octaG(0.12), M.gem, [0, 1.36, 0], [0, 0, 0], [1, 1.3, 1]);
    ss.build(staff);
    staff.position.set(0.03, -0.6, 0.08);
    AR.add(staff);
    // 하의(셰누) · 다리
    const skirtS = new Sculpt();
    skirtS.add(cylG(0.2, 0.32, 0.62, 9), M.cloth, [0, 0, 0], null, [1, 1, 0.8]);
    const skirt = new THREE.Group();
    skirt.position.y = 0.7;
    skirtS.build(skirt);
    body.add(skirt);
    const mkLeg = (side) => {
      const l = new THREE.Group();
      l.position.set(side * 0.16, 0.62, 0);
      const s = new Sculpt();
      s.add(cylG(0.105, 0.085, 0.62, 7), M.stone, [0, -0.31, 0]);
      s.add(boxG(0.2, 0.12, 0.3), M.stoneD, [0, -0.6, 0.06]);
      s.add(torusG(0.1, 0.015, 4, 10), M.gold, [0, -0.14, 0], [Math.PI / 2, 0, 0]);
      s.build(l);
      body.add(l);
      return l;
    };
    const LL = mkLeg(-1), RL = mkLeg(1);
    body.add(torso);
    const parts = { body: torso, head, armL: AL, armR: AR, legL: LL, legR: RL, weapon: staff };
    return finish(g, parts, 2.35, style);
  }

  /* ── 마그마 블래스터 ───────────────────── */
  if (type === 'magmaBlaster') {
    const M = matSet({
      shell: { color: 0x3a2a28 },
      fire: { color: 0xffb060, emissive: 0xff5a18, ei: 1.5, flat: false },
      ring: { color: 0xff8a3a, emissive: 0xff4a12, ei: 1.1, flat: false },
      glow: { color: 0xfff0a0, emissive: 0xffd060, ei: 1.6, flat: false },
      pupil: { color: 0x2a0a00 },
      brow: { color: 0x4a1a08 }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const core = new THREE.Group();
    core.position.y = 1.3;
    const s = new Sculpt();
    s.add(icoG(0.55, 1), M.shell, [0, 0, 0], [0.4, 0.2, 0.1], [1, 1.05, 1]);
    s.add(sphG(0.34, 12, 9), M.fire, [0, 0, 0.08], null, [1, 1, 0.9]);
    s.add(sphG(0.14, 10, 8), M.glow, [0, 0.05, 0.42]);
    s.build(core);
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(torusG(0.62 + i * 0.15, 0.055, 5, 18), M.ring);
      ring.rotation.x = 1.1 + i * 0.3;
      ring.rotation.y = i * 0.7;
      core.add(ring);
      core.userData['ring' + (i + 1)] = ring;
    }
    // 팔
    for (const side of [-1, 1]) {
      const a = new THREE.Group();
      a.position.set(side * 0.6, -0.15, 0.1);
      const as = new Sculpt();
      as.add(sphG(0.16, 8, 6), M.shell, [0, -0.1, 0], null, [1, 1.4, 1]);
      as.add(sphG(0.1, 8, 6), M.fire, [0, -0.34, 0.02]);
      as.build(a);
      core.add(a);
    }
    body.add(core);
    const parts = { body: core, head: core, ring1: core.userData.ring1, ring2: core.userData.ring2, ring3: core.userData.ring3 };
    return finish(g, parts, 1.95, style);
  }

  /* ── 무사 ───────────────────────────────── */
  if (type === 'samurai' || type === 'bossSamurai') {
    const boss = type === 'bossSamurai';
    const robe = boss ? 0x5a1f33 : style.elite ? 0x6a2f45 : 0x3f3a4a;
    const M = matSet({
      robe: { color: robe, side: THREE.DoubleSide },
      robeD: { color: shade(robe, 0.72) },
      robeL: { color: shade(robe, 1.2) },
      sash: { color: boss || style.elite ? 0xff8fa8 : 0xb04a5a },
      metal: { color: 0x8a8a96 },
      metalD: { color: 0x5a5a66 },
      skin: { color: 0xe8c8a8 },
      gold: { color: 0xd8b04a, emissive: 0x3a2a08, ei: 1 },
      glow: { color: 0xff8a6a, emissive: 0xff5a3a, ei: 1.3, flat: false },
      pupil: { color: 0x2a0a0a },
      brow: { color: 0x3a1a1a }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const torso = new THREE.Group();
    torso.position.y = boss ? 1.5 : 1.25;
    {
      const s = new Sculpt();
      // 하카마 (넓은 바지)
      s.add(cylG(boss ? 0.4 : 0.3, boss ? 0.92 : 0.66, boss ? 1.05 : 0.88, 10), M.robeD, [0, -0.58, 0], null, [1, 1, 0.9]);
      s.add(boxG(boss ? 1.0 : 0.72, 0.16, boss ? 0.66 : 0.5), M.sash, [0, -0.16, 0]);
      // 상체 기모노
      s.add(sphG(1, 12, 9), M.robe, [0, 0.1, 0], null, [boss ? 0.46 : 0.34, boss ? 0.46 : 0.36, boss ? 0.28 : 0.22]);
      s.add(boxG(boss ? 0.5 : 0.38, boss ? 0.5 : 0.4, 0.05), M.robeL, [0, 0.12, boss ? 0.24 : 0.19], [0, 0, 0.2]);
      // 어깨 갑주 (소데)
      s.add(boxG(boss ? 1.0 : 0.8, 0.18, boss ? 0.55 : 0.44), M.metalD, [0, 0.42, 0]);
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          s.add(boxG(boss ? 0.34 : 0.26, 0.1, boss ? 0.5 : 0.4), i % 2 ? M.metal : M.metalD,
            [side * (boss ? 0.52 : 0.4), 0.3 - i * 0.11, 0], [0, 0, side * 0.12]);
        }
      }
      s.build(torso);
    }
    const head = new THREE.Group();
    head.position.y = boss ? 0.78 : 0.62;
    {
      const s = new Sculpt();
      s.add(sphG(boss ? 0.26 : 0.21, 12, 9), M.skin, [0, 0.02, 0], null, [1, 1.05, 0.95]);
      s.add(boxG(boss ? 0.5 : 0.4, boss ? 0.2 : 0.16, boss ? 0.42 : 0.34), boss ? M.robeL : M.robe, [0, -0.1, 0.02]);
      // 카부토
      s.add(domeG(boss ? 0.3 : 0.24, 12, 6), M.metalD, [0, 0.1, 0], null, [1, 0.9, 1.02]);
      s.add(domeG(boss ? 0.32 : 0.26, 10, 4), M.metal, [0, 0.06, -0.02], [0.25, 0, 0], [1.25, 0.5, 1.15]);   // 챙
      s.add(boxG(0.05, boss ? 0.5 : 0.36, 0.3), M.gold, [0, 0.3, 0.02]);   // 앞장식
      for (const side of [-1, 1]) {
        s.add(coneG(0.045, boss ? 0.5 : 0.36, 5), M.gold, [side * (boss ? 0.32 : 0.24), 0.3, 0], [0, 0, side * -0.9]);
      }
      if (boss) {
        s.add(coneG(0.1, 0.6, 6), M.gold, [-0.24, 0.45, 0.04], [0, 0, 0.5]);
        s.add(coneG(0.1, 0.6, 6), M.gold, [0.24, 0.45, 0.04], [0, 0, -0.5]);
      }
      s.build(head);
      evilEyes(head, M, boss ? 0.05 : 0.04, boss ? 0.2 : 0.17, boss ? 1.2 : 0.95, boss ? 0xff6a5a : 0xff8a6a);
    }
    torso.add(head);
    const mkArm = (side) => {
      const a = new THREE.Group();
      a.position.set(side * (boss ? 0.5 : 0.38), boss ? 0.35 : 0.3, 0);
      const s = new Sculpt();
      s.add(cylG(boss ? 0.11 : 0.085, boss ? 0.095 : 0.075, boss ? 0.6 : 0.5, 8), M.robe, [0, -(boss ? 0.3 : 0.25), 0]);
      s.add(boxG(boss ? 0.2 : 0.16, boss ? 0.16 : 0.13, boss ? 0.2 : 0.16), M.skin, [0, boss ? -0.62 : -0.52, 0.01]);
      s.build(a);
      torso.add(a);
      return a;
    };
    const AL = mkArm(-1), AR = mkArm(1);
    const k1 = swordIn(boss ? 0xffc2d8 : 0xe8f4ff, 0x3a2a30, boss ? 1.9 : 1.5);
    holdWeapon({ armR: AR }, k1, 1, [0.4, 0, 0.5], [0.02, boss ? -0.62 : -0.52, 0.1]);
    let k2 = null;
    if (boss) {
      k2 = swordIn(0xff8fa8, 0x3a1a24, 1.9);
      holdWeapon({ armL: AL }, k2, -1, [0.4, 0, -0.5], [-0.02, -0.62, 0.1]);
    }
    body.add(torso);
    const parts = { body: torso, head, armL: AL, armR: AR, weapon: k1 };
    return finish(g, parts, boss ? 2.9 : 2.2, style);
  }

  /* ── 선혈의 사무라이 (보스) ─────────────── */
  if (type === 'bloodSamurai') {
    const robe = 0x8a2038;
    const M = matSet({
      robe: { color: robe, side: THREE.DoubleSide },
      robeD: { color: shade(robe, 0.66) },
      robeL: { color: shade(robe, 1.25) },
      gold: { color: 0xd8b04a, emissive: 0x4a3008, ei: 1 },
      bone: { color: 0xfff2d8 },
      glow: { color: 0xffe46a, emissive: 0xffb020, ei: 1.5, flat: false },
      core: { color: 0xff5a5a, emissive: 0xff2a1a, ei: 1.4, flat: false },
      pupil: { color: 0x2a0000 },
      brow: { color: 0x3a0a0a },
      dark: { color: 0x2a0c14 }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const torso = new THREE.Group();
    torso.position.y = 1.62;
    {
      const s = new Sculpt();
      // 하카마 — 찢어진 천 조각을 겹쳐 무게감 있게
      s.add(cylG(0.34, 0.78, 1.05, 10), M.robe, [0, -0.58, 0], null, [1, 1, 0.88]);
      s.add(cylG(0.35, 0.8, 0.12, 10), M.gold, [0, -1.1, 0], null, [1, 1, 0.88]);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        s.add(coneG(0.11, 0.4, 3), M.robeD, [Math.cos(a) * 0.72, -1.28, Math.sin(a) * 0.63], [Math.PI, 0, a], [1, 1, 0.55]);
      }
      s.add(boxG(0.86, 0.16, 0.56), M.gold, [0, -0.12, 0]);
      // 상체
      s.add(sphG(1, 14, 10), M.robe, [0, 0.14, 0], null, [0.46, 0.46, 0.28]);
      s.add(boxG(0.5, 0.46, 0.06), M.robeL, [0, 0.16, 0.24]);
      s.add(boxG(0.54, 0.06, 0.08), M.gold, [0, -0.05, 0.25]);
      s.add(sphG(0.1, 10, 8), M.core, [0, 0.24, 0.27]);
      // 어깨 갑주 (소데) — 금테를 두른 판 3장
      for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          s.add(boxG(0.34, 0.1, 0.46 - i * 0.04), M.dark, [side * (0.5 + i * 0.02), 0.36 - i * 0.12, 0], [0, 0, side * 0.16]);
          s.add(boxG(0.35, 0.028, 0.47 - i * 0.04), M.gold, [side * (0.5 + i * 0.02), 0.31 - i * 0.12, 0], [0, 0, side * 0.16]);
        }
        s.add(coneG(0.07, 0.4, 6), M.bone, [side * 0.58, 0.62, 0], [0, 0, side * -0.5]);
      }
      // 등 뒤 천
      s.add(boxG(0.1, 0.9, 0.7), M.robeD, [-0.5, -0.2, -0.34], [0, 0, 0.3]);
      s.add(boxG(0.1, 0.9, 0.7), M.robeD, [0.5, -0.2, -0.34], [0, 0, -0.3]);
      s.build(torso);
    }
    const head = new THREE.Group();
    head.position.y = 0.86;
    {
      const s = new Sculpt();
      // 오니 가면
      s.add(sphG(0.3, 12, 9), M.robeD, [0, 0, 0], null, [1, 1.05, 0.9]);
      s.add(boxG(0.46, 0.34, 0.12), M.robe, [0, -0.02, 0.22]);
      s.add(boxG(0.4, 0.1, 0.06), M.bone, [0, -0.18, 0.26]);   // 이빨
      s.add(boxG(0.46, 0.08, 0.1), M.dark, [0, 0.16, 0.24]);     // 눈두덩
      for (const side of [-1, 1]) {
        s.add(coneG(0.09, 0.62, 6), M.bone, [side * 0.24, 0.42, 0.02], [0.12, 0, side * -0.4]);
        s.add(coneG(0.05, 0.26, 5), M.gold, [side * 0.3, 0.2, 0.04], [0, 0, side * -1.1]);
      }
      s.add(boxG(0.1, 0.34, 0.06), M.gold, [0, 0.36, 0.2]);
      s.build(head);
      const eyes = new Sculpt();
      eyes.add(sphG(0.07, 8, 6), M.glow, [-0.13, 0.06, 0.26], null, [1.3, 0.8, 0.6]);
      eyes.add(sphG(0.07, 8, 6), M.glow, [0.13, 0.06, 0.26], null, [1.3, 0.8, 0.6]);
      eyes.build(head);
    }
    torso.add(head);
    const mkArm = (side) => {
      const a = new THREE.Group();
      a.position.set(side * 0.56, 0.32, 0);
      a.rotation.z = side * -0.28;
      const s = new Sculpt();
      s.add(cylG(0.11, 0.09, 0.62, 8), M.robe, [0, -0.31, 0]);
      s.add(torusG(0.1, 0.02, 4, 10), M.gold, [0, -0.5, 0], [Math.PI / 2, 0, 0]);
      s.add(boxG(0.18, 0.16, 0.18), M.dark, [0, -0.66, 0.02]);
      s.build(a);
      torso.add(a);
      return a;
    };
    const AL = mkArm(-1), AR = mkArm(1);
    // 쌍검 — 몸 앞에서 엇갈리지 않게 바깥으로 벌려 든다
    const k1 = swordIn(0xffa8c0, 0x2a0a14, 2.0);
    holdWeapon({ armR: AR }, k1, 1, [0.15, 0, 0.95], [0.02, -0.66, 0.08]);
    const k2 = swordIn(0xffd0e0, 0x2a0a14, 2.0);
    holdWeapon({ armL: AL }, k2, -1, [0.15, 0, -0.95], [-0.02, -0.66, 0.08]);
    body.add(torso);
    const parts = { body: torso, head, armL: AL, armR: AR, weapon: k1 };
    return finish(g, parts, 3.2, style);
  }

  /* ── 눈사람 ─────────────────────────────── */
  if (type === 'snowman') {
    const M = matSet({
      snow: { color: 0xf4fbff },
      snowD: { color: 0xd8e8f4 },
      coal: { color: 0x2a2a34 },
      carrot: { color: 0xff8a3a },
      cloth: { color: 0xd94a4a },
      clothD: { color: 0xa83a3a },
      stick: { color: 0x6a4a2a },
      ice: { color: 0xbfe9ff, emissive: 0x6fc0e8, ei: 1.1, transparent: true, opacity: 0.85, flat: false }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const s = new Sculpt();
    s.add(sphG(0.62, 14, 10), M.snow, [0, 0.6, 0], null, [1, 0.95, 1]);
    s.add(sphG(0.47, 14, 10), M.snow, [0, 1.4, 0]);
    s.add(sphG(0.36, 14, 10), M.snow, [0, 1.99, 0]);
    for (let i = 0; i < 3; i++) s.add(sphG(0.045, 6, 5), M.coal, [0, 1.15 + i * 0.22, 0.45 - i * 0.03]);
    s.add(sphG(0.055, 7, 5), M.coal, [-0.13, 2.05, 0.31]);
    s.add(sphG(0.055, 7, 5), M.coal, [0.13, 2.05, 0.31]);
    s.add(coneG(0.07, 0.34, 6), M.carrot, [0, 1.96, 0.44], [Math.PI / 2, 0, 0]);
    s.add(torusG(0.34, 0.1, 6, 14), M.cloth, [0, 1.7, 0], [Math.PI / 2 + 0.1, 0, 0]);
    s.add(boxG(0.16, 0.36, 0.05), M.clothD, [0.2, 1.5, 0.3], [0, 0, 0.2]);
    s.add(cylG(0.24, 0.26, 0.3, 8), M.coal, [0, 2.3, 0]);
    s.add(cylG(0.36, 0.36, 0.05, 10), M.coal, [0, 2.16, 0]);
    s.build(body);
    const mkArm = (side) => {
      const a = new THREE.Group();
      a.position.set(side * 0.6, 1.5, 0);
      a.rotation.z = side * -0.5;
      const t = new Sculpt();
      t.add(cylG(0.035, 0.045, 0.62, 5), M.stick, [0, -0.3, 0]);
      t.add(cylG(0.025, 0.03, 0.22, 4), M.stick, [side * 0.1, -0.42, 0], [0, 0, side * 0.8]);
      for (let i = 0; i < 2; i++) t.add(octaG(0.05), M.ice, [side * 0.16, -0.55 + i * 0.1, 0.02]);
      t.build(a);
      body.add(a);
      return a;
    };
    const AL = mkArm(-1), AR = mkArm(1);
    const parts = { body, head: body, armL: AL, armR: AR };
    return finish(g, parts, 2.5, style);
  }

  /* ── 예티 ───────────────────────────────── */
  if (type === 'yeti') {
    const fur = 0xe8f0f6;
    const M = matSet({
      fur: { color: fur },
      furD: { color: shade(fur, 0.82) },
      furL: { color: shade(fur, 1.05) },
      skin: { color: 0xd8e4ec },
      skinD: { color: 0xb8c8d4 },
      tusk: { color: 0xfffaf0 },
      glow: { color: 0xff8a4a, emissive: 0xff5a20, ei: 1.4, flat: false },
      pupil: { color: 0x2a1208 },
      brow: { color: 0xc8d4dc },
      ice: { color: 0xbfe9ff, emissive: 0x6fc0e8, ei: 1.0, transparent: true, opacity: 0.8, flat: false }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const torso = new THREE.Group();
    torso.position.y = 1.35;
    const s = new Sculpt();
    s.add(icoG(0.72, 1), M.fur, [0, 0.15, 0], null, [1.0, 1.15, 0.85]);
    // 털 다발
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      s.add(coneG(0.11, 0.3, 4), M.furD, [Math.cos(a) * 0.62, -0.28 + Math.sin(i * 2.1) * 0.3, Math.sin(a) * 0.5], [Math.PI, a, 0]);
    }
    s.add(sphG(1, 12, 9), M.skin, [0, 0.05, 0.42], null, [0.42, 0.45, 0.28]);
    s.build(torso);
    const head = new THREE.Group();
    head.position.y = 0.92;
    const hs = new Sculpt();
    hs.add(icoG(0.42, 1), M.fur, [0, 0, 0], null, [1, 0.95, 0.92]);
    hs.add(sphG(1, 10, 7), M.skin, [0, -0.06, 0.34], null, [0.24, 0.2, 0.2]);
    hs.add(boxG(0.62, 0.12, 0.34), M.furD, [0, 0.14, 0.28], [0.2, 0, 0]);
    hs.add(coneG(0.05, 0.24, 5), M.tusk, [-0.16, -0.24, 0.36], [0.4, 0, 0.3]);
    hs.add(coneG(0.05, 0.24, 5), M.tusk, [0.16, -0.24, 0.36], [0.4, 0, -0.3]);
    hs.build(head);
    evilEyes(head, M, 0.02, 0.33, 1.25, 0xff8a4a);
    torso.add(head);
    const mkArm = (side) => {
      const a = new THREE.Group();
      a.position.set(side * 0.78, 0.35, 0);
      const t = new Sculpt();
      t.add(icoG(0.24, 1), M.fur, [0, -0.55, 0], null, [1, 2.0, 1]);
      t.add(sphG(0.28, 9, 7), M.skinD, [0, -1.2, 0.06]);
      for (let i = 0; i < 3; i++) t.add(coneG(0.06, 0.16, 4), M.tusk, [side * 0.14, -1.36, 0.14 + i * 0.06], [0.3, 0, 0]);
      t.build(a);
      torso.add(a);
      return a;
    };
    const AL = mkArm(-1), AR = mkArm(1);
    for (const side of [-1, 1]) {
      const l = new THREE.Group();
      const t = new Sculpt();
      t.add(icoG(0.28, 1), M.fur, [0, -0.42, 0], null, [1, 1.4, 1]);
      t.add(sphG(0.3, 9, 7), M.skinD, [0, -0.82, 0.08], null, [1.1, 0.6, 1.3]);
      t.build(l);
      l.position.set(side * 0.36, 0.85, 0);
      body.add(l);
    }
    body.add(torso);
    const parts = { body: torso, head, armL: AL, armR: AR };
    return finish(g, parts, 3.1, style);
  }

  /* ── 타이탄 아머로드 ───────────────────── */
  if (type === 'titanArmorLord') {
    const plate = 0xbfd4e8;
    const M = matSet({
      plate: { color: plate },
      plateD: { color: shade(plate, 0.72) },
      plateL: { color: shade(plate, 1.18) },
      gold: { color: 0xd8b45a, emissive: 0x3a2a08, ei: 1 },
      cloth: { color: 0x5f88b0, side: THREE.DoubleSide },
      ice: { color: 0xbfe9ff, emissive: 0x4fa8d0, ei: 1.2, flat: false },
      glow: { color: 0x9fe8ff, emissive: 0x5fc0f0, ei: 1.5, flat: false },
      pupil: { color: 0x0a1a22 },
      brow: { color: 0x5a7a94 }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const torso = new THREE.Group();
    torso.position.y = 2.05;
    const s = new Sculpt();
    s.add(sphG(1, 14, 10), M.plate, [0, 0.25, 0], null, [0.78, 0.8, 0.5]);
    s.add(sphG(1, 12, 8), M.plateL, [0, 0.35, 0.06], null, [0.6, 0.55, 0.44]);
    s.add(boxG(0.9, 0.1, 0.62), M.gold, [0, 0.0, 0]);
    for (let i = 0; i < 3; i++) s.add(boxG(0.76, 0.055, 0.06), M.gold, [0, -0.2 + i * 0.1, 0.46]);
    s.add(octaG(0.2), M.ice, [0, 0.32, 0.5], [0, 0, 0], [1, 1.4, 0.8]);
    // 견갑
    for (const side of [-1, 1]) {
      s.add(domeG(0.42, 12, 6), M.plate, [side * 0.86, 0.5, 0], [0, 0, side * 0.2], [1.1, 0.9, 1.1]);
      s.add(torusG(0.4, 0.035, 5, 14), M.gold, [side * 0.86, 0.45, 0], [Math.PI / 2, 0, side * 0.2]);
      s.add(coneG(0.09, 0.4, 6), M.ice, [side * 0.95, 0.85, 0], [0, 0, side * -0.3]);
    }
    // 망토
    s.add(boxG(1.3, 1.9, 0.06), M.cloth, [0, -0.45, -0.56], [0.12, 0, 0]);
    s.build(torso);
    const head = new THREE.Group();
    head.position.y = 1.0;
    const hs = new Sculpt();
    hs.add(sphG(0.4, 12, 9), M.plate, [0, 0, 0], null, [1, 1.02, 0.96]);
    hs.add(boxG(0.62, 0.1, 0.2), M.plateD, [0, 0.02, 0.32]);
    hs.add(coneG(0.12, 0.5, 6), M.ice, [0, 0.45, 0]);
    hs.add(torusG(0.42, 0.04, 5, 16), M.gold, [0, 0.12, 0], [Math.PI / 2, 0, 0]);
    hs.build(head);
    evilEyes(head, M, 0.04, 0.36, 1.7, 0x9fe8ff);
    torso.add(head);
    const mkArm = (side) => {
      const a = new THREE.Group();
      a.position.set(side * 0.86, 0.3, 0);
      const t = new Sculpt();
      t.add(cylG(0.2, 0.16, 1.15, 8), M.plateD, [0, -0.58, 0]);
      t.add(torusG(0.19, 0.03, 4, 12), M.gold, [0, -0.3, 0], [Math.PI / 2, 0, 0]);
      t.add(boxG(0.3, 0.28, 0.32), M.plate, [0, -1.2, 0.02]);
      t.build(a);
      torso.add(a);
      return a;
    };
    const AL = mkArm(-1), AR = mkArm(1);
    const sw = swordIn(0xdff2ff, 0x5a6a7a, 2.5);
    sw.scale.setScalar(1.15);
    holdWeapon({ armR: AR }, sw, 1, [0.35, 0, 0.35], [0.02, -1.2, 0.1]);
    for (const side of [-1, 1]) {
      const l = new THREE.Group();
      const t = new Sculpt();
      t.add(cylG(0.22, 0.2, 1.0, 8), M.plateD, [0, -0.5, 0]);
      t.add(boxG(0.38, 0.2, 0.62), M.plate, [0, -1.02, 0.1]);
      t.build(l);
      l.position.set(side * 0.4, 1.1, 0);
      body.add(l);
    }
    body.add(torso);
    const parts = { body: torso, head, armL: AL, armR: AR, weapon: sw };
    return finish(g, parts, 4.2, style);
  }

  /* ── 인큐네이션 (부유 기계) ─────────────── */
  if (type === 'incarnation') {
    const metal = 0x9ab0c4;
    const M = matSet({
      metal: { color: metal },
      metalD: { color: shade(metal, 0.7) },
      metalL: { color: shade(metal, 1.2) },
      lens: { color: 0xfff0a8, emissive: 0xffd040, ei: 1.7, flat: false },
      ring: { color: 0xb8c8d8 },
      rune: { color: 0xbff0ff, emissive: 0x5fc8f0, ei: 1.4, flat: false }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const hover = new THREE.Group();
    hover.position.y = 1.9;
    const s = new Sculpt();
    s.add(icoG(0.8, 1), M.metalD, [0, 0, 0]);
    s.add(icoG(0.62, 0), M.metal, [0, 0.02, 0.1], [0.3, 0.2, 0.1]);
    for (let i = 0; i < 3; i++) s.add(boxG(1.5 + i * 0.2, 0.06, 0.1), M.metalL, [0, -0.2 + i * 0.2, -0.2], [0, 0, i * 0.4]);
    s.add(sphG(0.34, 12, 9), M.lens, [0, 0, 0.72], null, [1, 1, 0.7]);
    s.build(hover);
    const ring1 = new THREE.Mesh(torusG(1.05, 0.1, 6, 22), M.ring);
    ring1.rotation.x = Math.PI / 2;
    const ring2 = new THREE.Mesh(torusG(0.85, 0.08, 6, 20), M.rune);
    ring2.rotation.y = Math.PI / 2;
    hover.add(ring1, ring2);
    for (const side of [-1, 1]) {
      const a = new THREE.Group();
      a.position.set(side * 1.0, -0.25, 0);
      const t = new Sculpt();
      t.add(cylG(0.16, 0.13, 0.95, 8), M.metalD, [0, -0.45, 0], [0, 0, side * -0.15]);
      t.add(cylG(0.2, 0.24, 0.6, 8), M.metal, [0, -0.9, 0.3], [Math.PI / 2, 0, 0]);
      t.add(torusG(0.19, 0.04, 4, 12), M.rune, [0, -0.9, 0.58], [Math.PI / 2, 0, 0]);
      t.build(a);
      hover.add(a);
    }
    body.add(hover);
    const parts = { body: hover, head: hover, ring1, ring2 };
    return finish(g, parts, 3.0, style);
  }

  /* ── 겨울성의 수호신 (큐브) ─────────────── */
  if (type === 'winterGuardian') {
    const M = matSet({
      cube: { color: 0xdfeefc },
      frame: { color: 0x9fc8e8 },
      rune: { color: 0xbfe9ff, emissive: 0x6fb8e0, ei: 1.2, flat: false },
      core: { color: 0xfff6b0, emissive: 0xffe060, ei: 1.5, flat: false },
      eye: { color: 0x2a3a4a }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const cube = new THREE.Group();
    cube.position.y = 2.0;
    const s = new Sculpt();
    s.add(boxG(1.55, 1.55, 1.55), M.cube);
    for (let i = 0; i < 4; i++) {
      s.add(boxG(1.72, 0.1, 0.1), M.frame, [0, -0.78 + i * 0.52, 0.8]);
      s.add(boxG(0.1, 0.1, 1.72), M.frame, [-0.78 + i * 0.52, 0.82, 0]);
    }
    for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
      s.add(boxG(0.12, 1.7, 0.12), M.frame, [x, 0, z]);
    }
    s.add(boxG(0.26, 0.1, 0.06), M.eye, [-0.32, 0.2, 0.79]);
    s.add(boxG(0.26, 0.1, 0.06), M.eye, [0.32, 0.2, 0.79]);
    s.build(cube);
    const heart = new THREE.Mesh(sphG(0.5, 14, 10), M.core);
    cube.add(heart);
    const rune = new THREE.Mesh(torusG(0.62, 0.05, 6, 20), M.rune);
    rune.position.set(0, 0, 0.82);
    cube.add(rune);
    for (const side of [-1, 1]) {
      const f = new THREE.Group();
      const t = new Sculpt();
      t.add(boxG(0.46, 0.46, 0.46), M.cube, [0, 0, 0], [side * 0.3, 0.4, 0]);
      for (let i = 0; i < 3; i++) t.add(octaG(0.09), M.rune, [0, -0.34 - i * 0.12, 0.24]);
      t.build(f);
      f.position.set(side * 1.4, -0.7, 0);
      cube.add(f);
    }
    body.add(cube);
    const parts = { body: cube, head: cube, core: heart, rune };
    return finish(g, parts, 3.2, style);
  }

  /* ── 나락화 박쥐 ────────────────────────── */
  if (type === 'abyssBat') {
    const c = 0x3a2440;
    const M = matSet({
      fur: { color: c },
      furD: { color: shade(c, 0.72) },
      wing: { color: 0x2a1830, side: THREE.DoubleSide },
      glow: { color: 0xff5a3a, emissive: 0xff2a1a, ei: 1.5, flat: false },
      pupil: { color: 0x2a0000 },
      bone: { color: 0xe8e0d0 }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const torso = new THREE.Group();
    torso.position.y = 1.35;
    const s = new Sculpt();
    s.add(sphG(0.42, 12, 9), M.fur, [0, 0, 0], null, [1, 1.05, 0.9]);
    s.add(sphG(0.26, 10, 8), M.furD, [0, 0.4, 0.22], null, [1, 0.9, 0.9]);
    for (const side of [-1, 1]) {
      s.add(coneG(0.09, 0.34, 4), M.fur, [side * 0.14, 0.66, 0.2], [0, 0, side * -0.25]);
      s.add(coneG(0.045, 0.14, 4), M.bone, [side * 0.09, 0.3, 0.42], [2.6, 0, 0]);
    }
    s.build(torso);
    const eyes = new Sculpt();
    eyes.add(sphG(0.055, 7, 5), M.glow, [-0.09, 0.44, 0.38]);
    eyes.add(sphG(0.055, 7, 5), M.glow, [0.09, 0.44, 0.38]);
    eyes.build(torso);
    const mkWing = (side) => {
      const w = new THREE.Group();
      w.position.set(side * 0.3, 0.1, 0);
      const t = new Sculpt();
      t.add(boxG(0.9, 0.06, 0.62), M.wing, [side * 0.45, 0, 0], [0, 0, side * 0.15]);
      t.add(boxG(0.7, 0.05, 0.4), M.wing, [side * 0.85, -0.16, -0.1], [0, 0, side * 0.35]);
      for (let i = 0; i < 3; i++) t.add(cylG(0.02, 0.02, 0.5, 4), M.furD, [side * 0.35, 0.02, -0.2 + i * 0.2], [0, 0, side * 0.9]);
      t.build(w);
      torso.add(w);
      return w;
    };
    const WL = mkWing(-1), WR = mkWing(1);
    const tail = new THREE.Mesh(cylG(0.02, 0.05, 0.8, 5), M.furD);
    tail.position.set(0, -0.2, -0.5);
    tail.rotation.x = 0.9;
    torso.add(tail);
    body.add(torso);
    const parts = { body: torso, head: torso, wingL: WL, wingR: WR };
    return finish(g, parts, 1.9, style);
  }

  /* ── 나락화 수호자 ──────────────────────── */
  if (type === 'abyssGuardian') {
    const dark = 0x2a1a30;
    const M = matSet({
      dark: { color: dark },
      darkD: { color: shade(dark, 0.7) },
      plate: { color: 0x4a2a4a },
      cloth: { color: 0x1a0e20, side: THREE.DoubleSide },
      horn: { color: 0x8a2a3a, emissive: 0x3a0a12, ei: 1.2 },
      glow: { color: 0xff5a3a, emissive: 0xff2a1a, ei: 1.5, flat: false },
      pupil: { color: 0x2a0000 },
      brow: { color: 0x4a1a24 },
      gold: { color: 0xd8b45a, emissive: 0x2a1e08, ei: 1 }
    });
    const g = new THREE.Group();
    const body = new THREE.Group();
    g.add(body);
    const torso = new THREE.Group();
    torso.position.y = 1.7;
    const s = new Sculpt();
    s.add(sphG(1, 14, 10), M.dark, [0, 0.2, 0], null, [0.55, 0.58, 0.36]);
    s.add(sphG(1, 12, 8), M.plate, [0, 0.3, 0.03], null, [0.46, 0.38, 0.3]);
    s.add(boxG(0.9, 0.12, 0.6), M.gold, [0, -0.02, 0]);
    for (const side of [-1, 1]) {
      s.add(domeG(0.34, 10, 5), M.plate, [side * 0.62, 0.5, 0], [0, 0, side * 0.2], [1.1, 0.9, 1]);
      s.add(coneG(0.08, 0.34, 5), M.horn, [side * 0.68, 0.8, 0], [0, 0, side * -0.4]);
    }
    s.add(boxG(1.25, 1.7, 0.07), M.cloth, [0, -0.4, -0.42], [0.1, 0, 0]);
    s.build(torso);
    const head = new THREE.Group();
    head.position.y = 0.88;
    const hs = new Sculpt();
    hs.add(sphG(0.32, 12, 9), M.dark, [0, 0, 0], null, [1, 1.05, 0.95]);
    hs.add(boxG(0.5, 0.16, 0.3), M.darkD, [0, -0.14, 0.24]);
    hs.add(coneG(0.09, 0.62, 6), M.horn, [-0.3, 0.36, 0], [0, 0, 0.5]);
    hs.add(coneG(0.09, 0.62, 6), M.horn, [0.3, 0.36, 0], [0, 0, -0.5]);
    hs.build(head);
    evilEyes(head, M, 0.04, 0.27, 1.3, 0xff5a3a);
    torso.add(head);
    const mkArm = (side) => {
      const a = new THREE.Group();
      a.position.set(side * 0.6, 0.35, 0);
      const t = new Sculpt();
      t.add(cylG(0.13, 0.11, 0.85, 8), M.darkD, [0, -0.42, 0]);
      t.add(sphG(0.14, 8, 6), M.plate, [0, -0.86, 0.02]);
      t.build(a);
      torso.add(a);
      return a;
    };
    const AL = mkArm(-1), AR = mkArm(1);
    const blade = swordIn(0xff5a3a, 0x1a0a14, 2.1);
    holdWeapon({ armR: AR }, blade, 1, [0.35, 0, 0.4], [0.02, -0.86, 0.1]);
    for (const side of [-1, 1]) {
      const l = new THREE.Group();
      const t = new Sculpt();
      t.add(cylG(0.16, 0.14, 0.85, 8), M.darkD, [0, -0.44, 0]);
      t.add(boxG(0.3, 0.16, 0.46), M.plate, [0, -0.9, 0.08]);
      t.build(l);
      l.position.set(side * 0.3, 0.9, 0);
      body.add(l);
    }
    body.add(torso);
    const parts = { body: torso, head, armL: AL, armR: AR, weapon: blade };
    return finish(g, parts, 3.4, style);
  }

  /* ── 나머지(구형) — 단순하지만 실루엣은 살린다 ── */
  const M = monMats({ skin: style.color || 0x6a8f4f, eyeColor: eye });
  const h = humanoid({
    M, skinMat: M.skin, legMat: M.skinD, bootMat: M.leather,
    torsoMat: M.skin, torsoW: 0.8, torsoD: 0.5, torsoH: 0.8, torsoY: 1.05,
    legH: 0.6, legW: 0.24, headR: 0.26, headY: 2.0, ears: 'cow', tusks: true,
    armW: 0.2, armH: 0.62, eyeColor: eye
  });
  const w = swordIn(0xb9c4cc, 0x4a3527, 1.2);
  holdWeapon(h.parts, w, 1, [0.2, 0, 0.2], [0.05, -0.6, 0.08]);
  return finish(h.g, h.parts, 2.0, style);
}

/* ══════════════════════════════════════════════════════
   마을 NPC
   ══════════════════════════════════════════════════════ */
export function makeNpc(kind) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  const LOOK = {
    guide: { dress: 0x4a6a5a, hair: 0x6a4a2a, hat: null },
    craft: { dress: 0x7a4a32, hair: 0x3a2a1a, hat: null },
    enhance: { dress: 0x4a4a6a, hair: 0x2a2a3a, hat: 0x8a8aa0 },
    pawn: { dress: 0x6a5a32, hair: 0x4a3a22, hat: null },
    general: { dress: 0x3a5a6a, hair: 0x4a3a2a, hat: null },
    alchemy: { dress: 0x5a3a6a, hair: 0x3a2a4a, hat: null },
    salvage: { dress: 0x5a5a5a, hair: 0x3a3a3a, hat: 0x6a6a70 },
    daily: { dress: 0xa85a4a, hair: 0x5a3a22, hat: null },
    market: { dress: 0x3a4a6a, hair: 0x4a3a2a, hat: null },
    dashMaster: { dress: 0x3a6a7a, hair: 0x2a3a4a, hat: null }
  }[kind] || { dress: 0x5a6a5a, hair: 0x4a3a2a, hat: null };

  const M = matSet({
    dress: { color: LOOK.dress },
    dressD: { color: shade(LOOK.dress, 0.78) },
    dressL: { color: shade(LOOK.dress, 1.18) },
    skin: { color: 0xffdcc0, flat: false },
    skinD: { color: 0xe8c0a0, flat: false },
    hair: { color: LOOK.hair },
    hat: { color: LOOK.hat || 0x8a8aa0 },
    leather: { color: 0x5a4030 },
    steel: { color: 0xb8c4d0 },
    gold: { color: 0xc9a45c, emissive: 0x2a1e08, ei: 1 },
    glass: { color: 0xa8e6cf, emissive: 0x4fa88a, ei: 0.5, transparent: true, opacity: 0.9, flat: false },
    paper: { color: 0xfffaf1 },
    eye: { color: 0x24262e },
    red: { color: 0xd94a4a },
    pink: { color: 0xffa9bd },
    mint: { color: 0xa8e6cf },
    cream: { color: 0xffe4a0 },
    petalA: { color: 0xffb7cd },
    petalB: { color: 0xfff0b8 },
    petalC: { color: 0xbfe9ff }
  });

  const head = new THREE.Group();
  head.position.y = 1.62;
  {
    const s = new Sculpt();
    // 몸 (원피스 · 앞치마)
    s.add(coneG(0.42, 0.95, 10), M.dress, [0, -0.32, 0], [Math.PI, 0, 0], [1, 1, 0.86]);
    s.add(sphG(1, 12, 9), M.dress, [0, 0.82, 0], null, [0.23, 0.22, 0.16]);
    s.add(boxG(0.44, 0.5, 0.06), M.dressL, [0, 0.75, 0.17]);
    s.add(torusG(0.21, 0.045, 5, 14), M.leather, [0, 0.98, 0], [Math.PI / 2, 0, 0]);
    // 목 · 얼굴
    s.add(cylG(0.055, 0.065, 0.12, 7), M.skin, [0, 1.55, 0]);
    s.add(sphG(0.16, 12, 9), M.skin, [0, 1.68, 0], null, [1, 1.05, 0.95]);
    s.add(sphG(0.1, 10, 7), M.skin, [0, 1.6, 0.04], null, [1, 0.8, 0.9]);
    s.add(sphG(0.04, 7, 5), M.skinD, [0, 1.67, 0.15]);
    s.add(sphG(0.022, 6, 5), M.eye, [-0.06, 1.71, 0.135]);
    s.add(sphG(0.022, 6, 5), M.eye, [0.06, 1.71, 0.135]);
    s.add(boxG(0.035, 0.008, 0.01), M.skinD, [0, 1.63, 0.145]);
    // 머리카락
    s.add(sphG(0.17, 12, 9), M.hair, [0, 1.72, -0.02], null, [1.02, 1.0, 1.0]);
    s.add(sphG(0.14, 10, 7), M.hair, [0, 1.58, -0.09], null, [1, 1.1, 0.7]);
    for (let i = 0; i < 3; i++) s.add(boxG(0.06, 0.1, 0.02), M.hair, [-0.08 + i * 0.08, 1.79, 0.12], [0.3, 0, (i - 1) * 0.2]);
    // 팔
    for (const side of [-1, 1]) {
      s.add(cylG(0.06, 0.05, 0.44, 6), M.dress, [side * 0.27, 0.92, 0], [0, 0, side * 0.12]);
      s.add(sphG(0.055, 7, 5), M.skin, [side * 0.31, 0.68, 0.03]);
      // 다리 · 신발
      s.add(cylG(0.06, 0.055, 0.4, 6), M.skinD, [side * 0.1, 0.45, 0]);
      s.add(boxG(0.13, 0.1, 0.2), M.leather, [side * 0.1, 0.26, 0.03]);
    }
    if (LOOK.hat) {
      s.add(coneG(0.3, 0.24, 10), M.hat, [0, 1.94, 0]);
      s.add(cylG(0.24, 0.26, 0.05, 10), M.hat, [0, 1.83, 0]);
    }
    s.build(head);
  }
  body.add(head);

  /* 도구 */
  const tool = new THREE.Group();
  const ts = new Sculpt();
  if (kind === 'guide') {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ts.add(sphG(0.045, 6, 5), [M.petalA, M.petalB, M.petalC][i % 3],
        [Math.cos(a) * 0.2, 1.38, Math.sin(a) * 0.16 + 0.1]);
    }
    ts.build(tool);
    body.add(tool);
  } else if (kind === 'craft') {
    ts.add(cylG(0.022, 0.026, 0.5, 5), M.leather, [0, 0, 0]);
    ts.add(boxG(0.22, 0.12, 0.12), M.steel, [0, 0.3, 0]);
    ts.build(tool);
    tool.position.set(0.42, 1.0, 0.1);
    tool.rotation.z = -0.4;
    body.add(tool);
  } else if (kind === 'enhance') {
    ts.add(octaG(0.1), M.glass, [0, 0, 0]);
    ts.build(tool);
    tool.position.set(0.32, 1.24, 0.2);
    tool.userData.spin = true;
    body.add(tool);
  } else if (kind === 'pawn') {
    ts.add(boxG(0.44, 0.035, 0.035), M.gold, [0, 0.2, 0]);
    ts.add(cylG(0.13, 0.13, 0.03, 8), M.gold, [-0.2, 0.14, 0], [0, 0, 0]);
    ts.add(cylG(0.13, 0.13, 0.03, 8), M.gold, [0.2, 0.14, 0], [0, 0, 0]);
    ts.build(tool);
    tool.position.set(-0.42, 1.0, 0.2);
    body.add(tool);
  } else if (kind === 'general') {
    for (let i = 0; i < 3; i++) {
      ts.add(cylG(0.055, 0.07, 0.16, 6), [M.pink, M.mint, M.cream][i], [-0.15 + i * 0.15, 0, 0]);
    }
    ts.build(tool);
    tool.position.set(0, 0.92, 0.28);
    body.add(tool);
  } else if (kind === 'alchemy') {
    ts.add(sphG(0.1, 8, 6), M.glass, [0, 0, 0]);
    ts.add(cylG(0.025, 0.025, 0.12, 5), M.glass, [0, 0.14, 0]);
    ts.build(tool);
    tool.position.set(0.34, 1.18, 0.24);
    body.add(tool);
  } else if (kind === 'salvage') {
    ts.add(cylG(0.15, 0.15, 0.05, 8), M.steel, [0, 0, 0], [0, 0, Math.PI / 2]);
    ts.build(tool);
    tool.position.set(-0.4, 1.16, 0.22);
    body.add(tool);
  } else if (kind === 'daily') {
    ts.add(boxG(0.24, 0.24, 0.24), M.red, [0, 0, 0]);
    ts.add(boxG(0.26, 0.05, 0.26), M.gold, [0, 0, 0]);
    ts.build(tool);
    tool.position.set(0.4, 1.1, 0.22);
    body.add(tool);
  } else if (kind === 'market') {
    ts.add(boxG(0.28, 0.36, 0.05), M.paper, [0, 0, 0], [-0.5, 0, 0]);
    ts.add(cylG(0.01, 0.018, 0.28, 4), M.paper, [0.12, 0.16, 0.06], [0, 0, 0.5]);
    ts.build(tool);
    tool.position.set(-0.4, 1.16, 0.18);
    body.add(tool);
  } else if (kind === 'dashMaster') {
    ts.add(torusG(0.17, 0.045, 6, 12), M.glass, [0, 0, 0], [Math.PI / 2, 0, 0]);
    ts.build(tool);
    tool.position.set(0, 1.44, 0);
    body.add(tool);
  }

  g.userData.kind = 'npc';
  g.userData.parts = { body, head };
  return g;
}

export { box, sph, cone, cyl, mat };
