/* 플레이어 · 판타지 3D 모험가(전사) 모델 및 몬스터 */
import * as THREE from '../vendor/three.module.min.js';

const mat = (color, opts = {}) => new THREE.MeshLambertMaterial({ color, ...opts });

function box(w, h, d, color, opts) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, opts));
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function sph(r, color, opts, seg = 16) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)), mat(color, opts));
  m.castShadow = true;
  return m;
}
function cone(r, h, color, seg = 12) {
  const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, seg), mat(color));
  m.castShadow = true;
  return m;
}
function cyl(rt, rb, h, color, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.castShadow = true;
  return m;
}

/* 얼굴: 눈만 또렷하게, 과한 장식 없이 */
function face(group, y, z, scale = 1, eyeColor = 0x23262e) {
  const eL = box(0.055 * scale, 0.05 * scale, 0.02, eyeColor);
  const eR = eL.clone();
  eL.position.set(-0.085 * scale, y, z);
  eR.position.set(0.085 * scale, y, z);
  const browL = box(0.09 * scale, 0.02, 0.02, 0x3a2c22);
  const browR = browL.clone();
  browL.position.set(-0.085 * scale, y + 0.055 * scale, z);
  browR.position.set(0.085 * scale, y + 0.055 * scale, z);
  group.add(eL, eR, browL, browR);
}

/* ── 검 ───────────────────────────────────── */
export function makeWeapon(def, enh = 0) {
  const g = new THREE.Group();
  const glow = enh > 0 ? 0.2 + enh * 0.07 : 0;
  const bladeMat = new THREE.MeshLambertMaterial({
    color: def.blade,
    emissive: new THREE.Color(def.blade).multiplyScalar(glow * 0.6),
    emissiveIntensity: 1
  });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.085, def.len, 0.022), bladeMat);
  blade.position.y = 0.2 + def.len / 2;
  blade.castShadow = true;
  const core = new THREE.Mesh(new THREE.BoxGeometry(0.028, def.len * 0.96, 0.03),
    new THREE.MeshLambertMaterial({ color: 0xf2f7ff, emissive: 0x666f80, emissiveIntensity: 0.18 }));
  core.position.y = 0.2 + def.len / 2;
  const tip = cone(0.06, 0.16, def.blade, 4);
  tip.position.y = 0.2 + def.len + 0.07;
  tip.rotation.y = Math.PI / 4;
  const guard = box(0.26, 0.05, 0.07, def.hilt);
  guard.position.y = 0.17;
  const grip = cyl(0.032, 0.036, 0.26, 0x3a2a1e, 8);
  grip.position.y = 0.02;
  const pommel = sph(0.045, 0xb99a55, {}, 8);
  pommel.position.y = -0.12;
  g.add(blade, core, tip, guard, grip, pommel);
  if (enh >= 5) {
    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe9a8, transparent: true, opacity: 0.1, depthWrite: false })
    );
    aura.position.y = def.len / 2 + 0.25;
    g.add(aura);
  }
  return g;
}

/* ── 플레이어: 판타지 전사 (갑옷 · 망토 · 장검) ───────── */
export function makeHero(weaponDef) {
  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const SKIN = 0xe8c39e;
  const HAIR = 0x3a2a20;
  const STEEL = 0x9fb2c4;
  const STEEL_D = 0x6f8092;
  const LEATHER = 0x4a3626;
  const CLOTH = 0x38455c;
  const GOLD = 0xc9a859;

  // 다리 (허벅지 + 종아리 + 부츠)
  const makeLeg = (x) => {
    const g = new THREE.Group();
    g.position.set(x, 0.78, 0);
    const thigh = box(0.17, 0.4, 0.19, CLOTH);
    thigh.position.y = -0.2;
    const shin = box(0.15, 0.34, 0.17, STEEL_D);
    shin.position.y = -0.56;
    const boot = box(0.17, 0.12, 0.24, 0x2a2a30);
    boot.position.set(0, -0.74, 0.03);
    const knee = box(0.16, 0.07, 0.18, STEEL);
    knee.position.set(0, -0.4, 0.06);
    g.add(thigh, shin, boot, knee);
    return g;
  };
  const legL = makeLeg(-0.13);
  const legR = makeLeg(0.13);

  // 허리 · 몸통
  const hips = box(0.44, 0.16, 0.28, LEATHER);
  hips.position.y = 0.84;
  const buckle = box(0.1, 0.1, 0.03, GOLD);
  buckle.position.set(0, 0.84, 0.16);
  const torso = box(0.5, 0.58, 0.28, STEEL);
  torso.position.y = 1.2;
  const chest = box(0.38, 0.32, 0.06, 0xb6c8d8);
  chest.position.set(0, 1.28, 0.17);
  const strap = box(0.07, 0.5, 0.03, LEATHER);
  strap.position.set(-0.12, 1.2, 0.165);
  strap.rotation.z = 0.32;
  const collar = box(0.3, 0.08, 0.2, STEEL_D);
  collar.position.y = 1.5;

  // 어깨 갑옷
  const pauldronL = box(0.22, 0.12, 0.26, STEEL);
  pauldronL.position.set(-0.33, 1.47, 0);
  pauldronL.rotation.z = 0.16;
  const pauldronR = pauldronL.clone();
  pauldronR.position.x = 0.33;
  pauldronR.rotation.z = -0.16;
  const studL = sph(0.035, GOLD, {}, 6);
  studL.position.set(-0.36, 1.52, 0.11);
  const studR = studL.clone(); studR.position.x = 0.36;

  // 머리
  const head = new THREE.Group();
  head.position.y = 1.68;
  const skull = box(0.28, 0.3, 0.27, SKIN);
  const jaw = box(0.24, 0.08, 0.24, SKIN);
  jaw.position.set(0, -0.17, 0.01);
  const hairTop = box(0.31, 0.1, 0.3, HAIR);
  hairTop.position.y = 0.18;
  const hairBack = box(0.3, 0.24, 0.1, HAIR);
  hairBack.position.set(0, 0.02, -0.17);
  const hairSideL = box(0.05, 0.18, 0.26, HAIR);
  hairSideL.position.set(-0.15, 0.06, -0.02);
  const hairSideR = hairSideL.clone(); hairSideR.position.x = 0.15;
  const nose = box(0.05, 0.06, 0.05, 0xd8b28c);
  nose.position.set(0, -0.02, 0.15);
  head.add(skull, jaw, hairTop, hairBack, hairSideL, hairSideR, nose);
  face(head, 0.02, 0.14, 1.0);
  // 목
  const neck = cyl(0.06, 0.07, 0.1, SKIN, 8);
  neck.position.y = 1.5;

  // 팔 (어깨 → 팔꿈치 → 손)
  const makeArm = (x, right) => {
    const g = new THREE.Group();
    g.position.set(x, 1.44, 0);
    const upper = box(0.13, 0.32, 0.13, right ? STEEL : 0x8a9aab);
    upper.position.y = -0.17;
    const elbow = box(0.12, 0.22, 0.12, STEEL_D);
    elbow.position.y = -0.42;
    const hand = box(0.1, 0.1, 0.11, 0x3a2a20);
    hand.position.y = -0.58;
    g.add(upper, elbow, hand);
    return g;
  };
  const armL = makeArm(-0.33, false);
  const armR = makeArm(0.33, true);

  // 장검(오른손)
  const handSocket = new THREE.Group();
  handSocket.position.set(0, -0.58, 0.02);
  const weapon = makeWeapon(weaponDef);
  weapon.rotation.set(2.28, 0, -0.1);
  handSocket.add(weapon);
  armR.add(handSocket);

  // 망토 (어깨에서 등 뒤로)
  const cape = new THREE.Group();
  const capeMain = box(0.5, 0.92, 0.04, 0x2b3550);
  capeMain.position.y = -0.46;
  const capeTrim = box(0.52, 0.06, 0.05, GOLD);
  capeTrim.position.y = -0.9;
  const clasp = box(0.14, 0.08, 0.06, GOLD);
  clasp.position.set(-0.16, 0.02, 0);
  cape.add(capeMain, capeTrim, clasp);
  cape.position.set(0, 1.44, -0.17);
  cape.rotation.x = 0.1;

  body.add(legL, legR, hips, buckle, torso, chest, strap, collar, pauldronL, pauldronR, studL, studR, neck, head, armL, armR, cape);

  const parts = { body, head, armL, armR, legL, legR, hand: handSocket, weapon, cape, torso };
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

/* ── 정통 판타지 몬스터 (블록/로폴리) ─────────────── */
function evilEyes(group, y, z, scale = 1, color = 0xffd36e) {
  const eL = sph(0.045 * scale, color, { emissive: color, emissiveIntensity: 1.1 }, 6);
  const eR = sph(0.045 * scale, color, { emissive: color, emissiveIntensity: 1.1 }, 6);
  eL.position.set(-0.11 * scale, y, z);
  eR.position.set(0.11 * scale, y, z);
  const bL = box(0.16 * scale, 0.035 * scale, 0.03, 0x2a1f22);
  const bR = bL.clone();
  bL.position.set(-0.11 * scale, y + 0.075 * scale, z);
  bR.position.set(0.11 * scale, y + 0.075 * scale, z);
  bL.rotation.z = -0.25;
  bR.rotation.z = 0.25;
  group.add(eL, eR, bL, bR);
  return { eL, eR };
}

function swordIn(bladeColor, hiltColor, len = 1.3) {
  const w = makeWeapon({ blade: bladeColor, hilt: hiltColor, len });
  w.scale.setScalar(0.85);
  return w;
}

export function makeMonster(type, style = {}) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);
  let height = 1.9;
  let parts = {};

  const eye = style.eyeColor || 0xffd36e;

  if (type === 'goblin') {
    const skinC = style.color || 0x6f9a52;
    const armor = style.armor;
    const legL = box(0.19, 0.6, 0.22, 0x4a3f33); legL.position.set(-0.16, 0.3, 0);
    const legR = legL.clone(); legR.position.x = 0.16;
    const torso = box(0.62, 0.68, 0.4, skinC); torso.position.y = 0.94;
    const vest = box(0.68, 0.5, 0.46, armor ? 0x8a7a5a : 0x5a4a38); vest.position.y = 0.98;
    const head = new THREE.Group(); head.position.y = 1.5;
    const skull = box(0.46, 0.42, 0.42, skinC);
    const jaw = box(0.4, 0.16, 0.34, 0x5f8447); jaw.position.set(0, -0.24, 0.06);
    const earL = cone(0.1, 0.34, skinC, 6); earL.rotation.z = Math.PI / 2.1; earL.position.set(-0.36, 0.06, 0);
    const earR = cone(0.1, 0.34, skinC, 6); earR.rotation.z = -Math.PI / 2.1; earR.position.set(0.36, 0.06, 0);
    const nose = cone(0.06, 0.16, 0x5f8447, 6); nose.rotation.x = Math.PI / 2; nose.position.set(0, -0.06, 0.24);
    head.add(skull, jaw, earL, earR, nose);
    evilEyes(head, 0.06, 0.22, 1, eye);
    if (armor) {
      const helm = box(0.5, 0.2, 0.46, 0x8a8a92); helm.position.y = 0.22;
      const spike = cone(0.07, 0.26, 0xb0b0b8, 6); spike.position.y = 0.42;
      const pa1 = box(0.24, 0.16, 0.3, 0x9aa0a8); pa1.position.set(-0.4, 1.22, 0);
      const pa2 = pa1.clone(); pa2.position.x = 0.4;
      body.add(pa1, pa2);
      head.add(helm, spike);
    }
    const armL = box(0.16, 0.56, 0.18, skinC); armL.position.set(-0.4, 0.95, 0);
    const armR = armL.clone(); armR.position.x = 0.4;
    const w = swordIn(0xb9c4cc, 0x4a3527, 1.25);
    w.position.set(0.52, 0.72, 0.12);
    w.rotation.z = 0.15;
    body.add(legL, legR, torso, vest, head, armL, armR, w);
    height = 1.9;
    parts = { body: torso, head, armL, armR, legL, legR, weapon: w };
  } else if (type === 'orc') {
    const skinC = 0x6a8f4f;
    const legL = box(0.24, 0.62, 0.28, 0x3a3228); legL.position.set(-0.2, 0.31, 0);
    const legR = legL.clone(); legR.position.x = 0.2;
    const torso = box(0.86, 0.86, 0.52, skinC); torso.position.y = 1.06;
    const belt = box(0.9, 0.14, 0.56, 0x6a4a2a); belt.position.y = 0.68;
    const shoulder = box(1.02, 0.2, 0.5, 0x8a7a5a); shoulder.position.y = 1.42;
    const head = new THREE.Group(); head.position.y = 1.8;
    const skull = box(0.52, 0.46, 0.46, skinC);
    const jaw = box(0.46, 0.18, 0.4, 0x5f8447); jaw.position.set(0, -0.28, 0.08);
    const tuskL = cone(0.045, 0.16, 0xe8e0cc, 5); tuskL.position.set(-0.15, -0.24, 0.26); tuskL.rotation.x = Math.PI;
    const tuskR = tuskL.clone(); tuskR.position.x = 0.15;
    head.add(skull, jaw, tuskL, tuskR);
    evilEyes(head, 0.08, 0.24, 1.15, 0xff7a5a);
    const armL = box(0.22, 0.7, 0.24, skinC); armL.position.set(-0.56, 1.02, 0);
    const armR = armL.clone(); armR.position.x = 0.56;
    const axe = new THREE.Group();
    const haft = box(0.07, 1.5, 0.07, 0x6a4a2a); haft.position.y = 0.2;
    const blade = box(0.5, 0.44, 0.08, 0x9aa7b4); blade.position.set(0.22, 0.85, 0);
    axe.add(haft, blade);
    axe.position.set(0.7, 0.6, 0.1);
    axe.rotation.z = 0.2;
    body.add(legL, legR, torso, belt, shoulder, head, armL, armR, axe);
    height = 2.2;
    parts = { body: torso, head, armL, armR, legL, legR, weapon: axe };
  } else if (type === 'golem') {
    const c = style.magma ? 0x8a6a5a : style.crystal ? 0x9aa8c0 : 0x8a93a6;
    const mk = (r, col) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), mat(col));
      m.castShadow = true;
      return m;
    };
    const torso = mk(0.62, c); torso.position.y = 1.2; torso.scale.set(1, 1.15, 0.85);
    const hips = mk(0.4, c); hips.position.y = 0.62;
    const headm = mk(0.3, c); headm.position.y = 1.95;
    const core = sph(0.17, style.magma ? 0xff9a4a : 0x7fd8ff, { emissive: style.magma ? 0xff5a1a : 0x2fa8e0, emissiveIntensity: 1.2 }, 8);
    core.position.set(0, 1.35, 0.45);
    evilEyes(body, 1.95, 0.24, 0.9, style.magma ? 0xffb066 : 0x9fe8ff);
    const armL = mk(0.26, c); armL.position.set(-0.78, 1.2, 0); armL.scale.y = 1.5;
    const armR = mk(0.26, c); armR.position.set(0.78, 1.2, 0); armR.scale.y = 1.5;
    const fistL = mk(0.3, 0x6a7284); fistL.position.set(-0.8, 0.68, 0.06);
    const fistR = fistL.clone(); fistR.position.x = 0.8;
    const legL = mk(0.28, c); legL.position.set(-0.32, 0.3, 0);
    const legR = mk(0.28, c); legR.position.set(0.32, 0.3, 0);
    body.add(torso, hips, headm, core, armL, armR, fistL, fistR, legL, legR);
    if (style.crystal) {
      for (let i = 0; i < 3; i++) {
        const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.18 + i * 0.06, 0), mat(0x8fe0ff, { emissive: 0x3fb0d0, emissiveIntensity: 0.8 }));
        cr.position.set(0.3 + i * 0.12, 1.6 + i * 0.2, -0.15);
        body.add(cr);
      }
    }
    height = 2.3;
    parts = { body: torso, head: headm };
  } else if (type === 'scorpion') {
    const shell = 0x8a6a3a;
    const back = box(0.8, 0.45, 1.1, shell); back.position.y = 0.65;
    const headS = box(0.5, 0.34, 0.4, 0x9a7a4a); headS.position.set(0, 0.6, 0.62);
    evilEyes(body, 0.64, 0.82, 0.9, 0xff8a4a);
    for (const [x, z] of [[-0.45, 0.35], [-0.45, -0.35], [0.45, 0.35], [0.45, -0.35]]) {
      const claw = box(0.16, 0.16, 0.55, 0x9a7a4a);
      claw.position.set(x * 1.25, 0.42, z + 0.5);
      claw.rotation.y = x > 0 ? -0.4 : 0.4;
      body.add(claw);
    }
    for (let i = 0; i < 6; i++) {
      const leg = box(0.08, 0.36, 0.08, 0x6a5028);
      leg.position.set(i % 2 ? 0.42 : -0.42, 0.2, -0.4 + Math.floor(i / 2) * 0.4);
      leg.rotation.z = i % 2 ? -0.3 : 0.3;
      body.add(leg);
    }
    let prev = body;
    for (let i = 0; i < 4; i++) {
      const seg = box(0.26 - i * 0.03, 0.24, 0.26 - i * 0.03, i > 1 ? 0xb04a3a : shell);
      seg.position.set(0, 1.0 + i * 0.26, -0.6 - i * 0.05);
      body.add(seg);
    }
    const sting = cone(0.09, 0.34, 0xd04a3a, 6);
    sting.position.set(0, 1.95, -0.62);
    sting.rotation.x = 0.7;
    body.add(back, headS, sting);
    height = 2.0;
    parts = { body: back };
  } else if (type === 'mummy') {
    const wrap = 0xd8c9a0;
    const b = box(0.66, 1.0, 0.46, wrap); b.position.y = 1.0;
    const headm = box(0.4, 0.44, 0.4, 0xd8c9a0); headm.position.y = 1.78;
    const mask = box(0.44, 0.3, 0.42, 0xc8a85a); mask.position.y = 1.78;
    evilEyes(body, 1.8, 0.22, 1, 0x8fe0ff);
    for (let i = 0; i < 5; i++) {
      const band = box(0.69, 0.05, 0.49, 0xb8a87a);
      band.position.y = 0.58 + i * 0.2;
      body.add(band);
    }
    const armL = box(0.16, 0.6, 0.16, wrap); armL.position.set(-0.44, 1.0, 0.1); armL.rotation.x = -0.5;
    const armR = armL.clone(); armR.position.x = 0.44;
    const khopesh = new THREE.Group();
    const hilt = box(0.06, 0.3, 0.06, 0x6a5a3a);
    const blade = box(0.1, 0.9, 0.03, 0xb8b0a0); blade.position.y = 0.5; blade.rotation.z = 0.25;
    khopesh.add(hilt, blade); khopesh.position.set(0.55, 0.75, 0.1);
    const skirt = box(0.7, 0.5, 0.5, 0xb8a87a); skirt.position.y = 0.32;
    body.add(b, headm, mask, armL, armR, khopesh, skirt);
    height = 2.2;
    parts = { body: b, head: headm, armL, armR };
  } else if (type === 'guardian') {
    const stone = 0xc9b07a;
    const legL = box(0.24, 0.8, 0.26, stone); legL.position.set(-0.2, 0.4, 0);
    const legR = legL.clone(); legR.position.x = 0.2;
    const torso = box(0.8, 0.9, 0.5, stone); torso.position.y = 1.2;
    const chest = box(0.6, 0.4, 0.54, 0xd8c48a); chest.position.y = 1.35;
    const head = new THREE.Group(); head.position.y = 1.95;
    const skull = box(0.5, 0.5, 0.44, 0xd8c48a);
    const snout = box(0.26, 0.22, 0.34, 0xc9b07a); snout.position.set(0, -0.12, 0.28);
    const earL = cone(0.1, 0.42, stone, 4); earL.position.set(-0.14, 0.42, 0);
    const earR = earL.clone(); earR.position.x = 0.14;
    const crown = box(0.54, 0.14, 0.46, 0xd8b04a); crown.position.y = 0.3;
    head.add(skull, snout, earL, earR, crown);
    evilEyes(head, 0.02, 0.23, 1, 0x8fd8ff);
    const armL = box(0.2, 0.7, 0.22, stone); armL.position.set(-0.52, 1.1, 0);
    const armR = armL.clone(); armR.position.x = 0.52;
    const staff = new THREE.Group();
    const pole = box(0.07, 2.0, 0.07, 0x8a6a3a); pole.position.y = 0.7;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), mat(0x8fe0ff, { emissive: 0x3fa8d0, emissiveIntensity: 1 }));
    gem.position.y = 1.8;
    staff.add(pole, gem); staff.position.set(0.66, 0.4, 0.1);
    body.add(legL, legR, torso, chest, head, armL, armR, staff);
    height = 2.4;
    parts = { body: torso, head, armL, armR, legL, legR, weapon: staff };
  } else if (type === 'hound') {
    const c = style.ice ? 0xbfe0f0 : 0x7a4a3a;
    const torso = box(0.55, 0.55, 1.25, c); torso.position.y = 0.85;
    const headm = box(0.44, 0.4, 0.5, c); headm.position.set(0, 1.0, 0.8);
    evilEyes(body, 1.05, 1.06, 1, style.ice ? 0x9fe8ff : 0xff9a4a);
    const jaw = box(0.34, 0.14, 0.34, 0x5a3a2a); jaw.position.set(0, 0.82, 1.02);
    for (let i = 0; i < 4; i++) {
      const leg = box(0.15, 0.62, 0.15, c);
      leg.position.set(i % 2 ? 0.28 : -0.28, 0.32, i < 2 ? 0.4 : -0.4);
      body.add(leg);
    }
    const tail = box(0.1, 0.1, 0.5, c); tail.position.set(0, 1.05, -0.8); tail.rotation.x = -0.6;
    for (let i = 0; i < 3; i++) {
      const spike = cone(0.08, 0.24, style.ice ? 0x9fd8ff : 0xff8a4a, 4);
      spike.position.set(0, 1.1 + i * 0.02, 0.35 - i * 0.35);
      body.add(spike);
    }
    body.add(torso, headm, jaw, tail);
    height = 1.6;
    parts = { body: torso, head: headm };
  } else if (type === 'wraith') {
    const cloth = style.ice ? 0x9fc8e8 : 0x7a5a8a;
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.7, 8), mat(cloth));
    robe.position.y = 1.0;
    robe.castShadow = true;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.6, 8), mat(cloth));
    hood.position.y = 1.95;
    const faceM = sph(0.2, 0x1a1420, {}, 8);
    faceM.position.set(0, 1.9, 0.18);
    evilEyes(body, 1.9, 0.3, 1, style.ice ? 0x9fe8ff : 0xff7a5a);
    const armL = box(0.12, 0.5, 0.12, cloth); armL.position.set(-0.5, 1.25, 0); armL.rotation.z = 0.4;
    const armR = armL.clone(); armR.position.x = 0.5; armR.rotation.z = -0.4;
    body.add(robe, hood, faceM, armL, armR);
    height = 2.2;
    parts = { body: robe };
  } else if (type === 'samurai') {
    const robe = style.elite ? 0x6a2f45 : 0x3f3a4a;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.62, 0.9, 8), mat(robe));
    skirt.position.y = 0.55;
    const torso = box(0.64, 0.7, 0.42, robe); torso.position.y = 1.3;
    const sash = box(0.7, 0.12, 0.46, style.elite ? 0xff8fa8 : 0xb04a5a); sash.position.y = 0.98;
    const shoulder = box(0.95, 0.16, 0.5, 0x8a8a92); shoulder.position.y = 1.62;
    const head = new THREE.Group(); head.position.y = 1.92;
    const faceM = box(0.34, 0.3, 0.3, 0xe8c8a8);
    const mask = box(0.38, 0.2, 0.34, 0xb04a5a); mask.position.set(0, -0.1, 0.02);
    const helm = box(0.44, 0.24, 0.42, 0x3a3a44); helm.position.y = 0.24;
    const crest = box(0.06, 0.34, 0.3, 0xd8b04a); crest.position.y = 0.48;
    head.add(faceM, mask, helm, crest);
    evilEyes(head, 0.04, 0.16, 0.9, 0xff8a6a);
    const armL = box(0.16, 0.58, 0.18, robe); armL.position.set(-0.42, 1.28, 0);
    const armR = armL.clone(); armR.position.x = 0.42;
    const kat = swordIn(0xe8f4ff, 0x3a2a30, 1.5);
    kat.position.set(0.55, 1.0, 0.12); kat.rotation.z = 0.5;
    body.add(skirt, torso, sash, shoulder, head, armL, armR, kat);
    height = 2.3;
    parts = { body: torso, head, armL, armR, weapon: kat };
  } else if (type === 'iceKnight') {
    const plate = style.elite ? 0xdfeaf5 : 0xa8c4dc;
    const legL = box(0.24, 0.7, 0.26, 0x7a94ac); legL.position.set(-0.2, 0.35, 0);
    const legR = legL.clone(); legR.position.x = 0.2;
    const torso = box(0.74, 0.82, 0.46, plate); torso.position.y = 1.2;
    const chest = box(0.5, 0.4, 0.5, 0xeaf4ff); chest.position.y = 1.3;
    const paL = box(0.26, 0.2, 0.4, plate); paL.position.set(-0.5, 1.58, 0);
    const paR = paL.clone(); paR.position.x = 0.5;
    const head = new THREE.Group(); head.position.y = 1.95;
    const helm = box(0.44, 0.44, 0.44, plate);
    const visor = box(0.36, 0.06, 0.05, 0x2a2a34); visor.position.set(0, 0.02, 0.23);
    const hornL = cone(0.06, 0.3, 0xdfeaf5, 5); hornL.position.set(-0.2, 0.36, 0); hornL.rotation.z = 0.25;
    const hornR = hornL.clone(); hornR.position.x = 0.2; hornR.rotation.z = -0.25;
    head.add(helm, visor, hornL, hornR);
    evilEyes(head, 0.08, 0.21, 0.9, 0x9fe8ff);
    const cape = box(0.7, 0.95, 0.06, 0x6a8fb0); cape.position.set(0, 1.15, -0.28); cape.rotation.x = 0.1;
    const armL = box(0.18, 0.6, 0.2, plate); armL.position.set(-0.46, 1.2, 0);
    const armR = armL.clone(); armR.position.x = 0.46;
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 6), mat(0x8fb8d8));
    shield.rotation.z = Math.PI / 2; shield.position.set(-0.62, 1.1, 0.15);
    const sword = swordIn(0xdff2ff, 0x5a6a7a, 1.6);
    sword.position.set(0.62, 1.0, 0.12); sword.rotation.z = 0.35;
    body.add(legL, legR, torso, chest, paL, paR, head, cape, armL, armR, shield, sword);
    height = 2.4;
    parts = { body: torso, head, armL, armR, legL, legR, weapon: sword };
  } else if (type === 'bossSamurai') {
    const robe = 0x5a1f33;
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 1.0, 8), mat(robe));
    skirt.position.y = 0.55;
    const torso = box(0.9, 0.9, 0.55, robe); torso.position.y = 1.5;
    const sash = box(0.96, 0.16, 0.6, 0xff8fa8); sash.position.y = 1.1;
    const paL = box(0.42, 0.18, 0.62, 0x8a8a92); paL.position.set(-0.6, 1.88, 0);
    const paR = paL.clone(); paR.position.x = 0.6;
    const head = new THREE.Group(); head.position.y = 2.3;
    const faceM = box(0.44, 0.44, 0.38, 0xe8c8a8);
    const mask = box(0.46, 0.18, 0.4, 0xa81838); mask.position.set(0, -0.14, 0.01);
    const hat = cone(0.62, 0.26, 0x2a2a34, 12); hat.position.y = 0.44;
    const brim = cyl(0.66, 0.66, 0.06, 0x3a3a44, 12); brim.position.y = 0.32;
    const crest = box(0.09, 0.5, 0.09, 0xd8b04a); crest.position.y = 0.72;
    const hornL = box(0.2, 0.09, 0.08, 0xd8b04a); hornL.position.set(-0.26, 0.56, 0.1); hornL.rotation.z = 0.55;
    const hornR = hornL.clone(); hornR.position.x = 0.26; hornR.rotation.z = -0.55;
    head.add(faceM, mask, hat, brim, crest, hornL, hornR);
    evilEyes(head, 0.08, 0.21, 1.15, 0xff6a5a);
    const armL = box(0.2, 0.72, 0.22, robe); armL.position.set(-0.56, 1.45, 0);
    const armR = armL.clone(); armR.position.x = 0.56;
    const kat1 = swordIn(0xffc2d8, 0x3a1a24, 2.0); kat1.position.set(0.8, 1.1, 0.15); kat1.rotation.z = 0.45;
    const kat2 = swordIn(0xff8fa8, 0x3a1a24, 2.0); kat2.position.set(-0.8, 1.1, 0.15); kat2.rotation.z = -0.45;
    body.add(skirt, torso, sash, paL, paR, head, armL, armR, kat1, kat2);
    height = 2.9;
    parts = { body: torso, head };
  } else if (type === 'bossWinter') {
    const plate = 0xd8ecff;
    const legL = box(0.34, 0.9, 0.36, 0x9fc0dc); legL.position.set(-0.32, 0.45, 0);
    const legR = legL.clone(); legR.position.x = 0.32;
    const torso = box(1.1, 1.2, 0.66, plate); torso.position.y = 1.75;
    const chest = box(0.7, 0.6, 0.7, 0xf2fbff); chest.position.y = 1.9;
    const paL = box(0.4, 0.3, 0.6, plate); paL.position.set(-0.78, 2.3, 0);
    const paR = paL.clone(); paR.position.x = 0.78;
    const head = new THREE.Group(); head.position.y = 2.8;
    const helm = box(0.6, 0.56, 0.56, plate);
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.3, 8), mat(0x9fd8ff, { emissive: 0x4fa8d0, emissiveIntensity: 0.8 }));
    crown.position.y = 0.44;
    const spike = cone(0.1, 0.5, 0xbfe9ff, 6); spike.position.y = 0.75;
    const visor = box(0.48, 0.08, 0.06, 0x2a3a44); visor.position.set(0, 0.04, 0.29);
    head.add(helm, crown, spike, visor);
    evilEyes(head, 0.1, 0.28, 1.2, 0x9fe8ff);
    const cape = box(1.1, 1.5, 0.08, 0x6f9fc4); cape.position.set(0, 1.7, -0.42); cape.rotation.x = 0.08;
    const armL = box(0.28, 0.9, 0.3, plate); armL.position.set(-0.8, 1.7, 0);
    const armR = armL.clone(); armR.position.x = 0.8;
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 8), mat(0x9fc8e8));
    shield.rotation.z = Math.PI / 2; shield.position.set(-1.02, 1.6, 0.2);
    const spear = new THREE.Group();
    const pole = box(0.1, 3.0, 0.1, 0x8fa8c0); pole.position.y = 1.2;
    const tip = cone(0.16, 0.6, 0xbfe9ff, 6); tip.position.y = 2.95;
    spear.add(pole, tip); spear.position.set(0.95, 0.4, 0.1); spear.rotation.z = -0.08;
    body.add(legL, legR, torso, chest, paL, paR, head, cape, armL, armR, shield, spear);
    height = 3.6;
    parts = { body: torso, head };
  } else {
    const b = box(0.5, 1.2, 0.3, 0x7a6a5a); b.position.y = 0.6;
    body.add(b);
    height = 1.6;
    parts = { body: b };
  }

  if (style.shadow !== false) {
    const blob = new THREE.Mesh(
      new THREE.CircleGeometry(0.6 * (style.scale || 1), 16),
      new THREE.MeshBasicMaterial({ color: 0x2a3428, transparent: true, opacity: 0.18, depthWrite: false })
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

/* ── 마을 NPC ───────────────────────────────────────── */
export function makeNpc(kind) {
  const g = new THREE.Group();
  const body = new THREE.Group();
  g.add(body);

  const mk = (dressColor, hairColor, hat, extra) => {
    const legL = box(0.18, 0.55, 0.2, 0x8a7a6a);
    legL.position.set(-0.14, 0.3, 0);
    const legR = legL.clone(); legR.position.x = 0.14;
    const dress = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.9, 10), mat(dressColor));
    dress.position.y = 0.85;
    dress.castShadow = true;
    const torso = box(0.46, 0.4, 0.3, dressColor);
    torso.position.y = 1.28;
    const head = new THREE.Group();
    head.position.y = 1.66;
    const headMesh = box(0.42, 0.42, 0.4, 0xffdcc0);
    const hairTop = box(0.48, 0.16, 0.44, hairColor);
    hairTop.position.y = 0.24;
    const hairBack = box(0.48, 0.3, 0.12, hairColor);
    hairBack.position.set(0, 0.05, -0.17);
    head.add(headMesh, hairTop, hairBack);
    face(head, 0.02, 0.21, 0.9);
    const armL = box(0.13, 0.45, 0.15, 0xffdcc0);
    armL.position.set(-0.3, 1.2, 0);
    const armR = armL.clone(); armR.position.x = 0.3;
    body.add(legL, legR, dress, torso, head, armL, armR);
    if (hat) {
      const h = cone(0.32, 0.26, hat, 12);
      h.position.y = 1.95;
      body.add(h);
    }
    if (extra) body.add(extra);
    return { body, head };
  };

  if (kind === 'luna') {
    const p = mk(0x4a6a5a, 0x6a4a2a, null);
    // 꽃 목걸이
    for (let i = 0; i < 5; i++) {
      const f = sph(0.05, [0xffb7cd, 0xfff0b8, 0xbfe9ff][i % 3], {}, 6);
      const a = (i / 5) * Math.PI * 2;
      f.position.set(Math.cos(a) * 0.2, 1.45, Math.sin(a) * 0.16 + 0.1);
      p.body.add(f);
    }
  } else if (kind === 'popo') {
    const apron = box(0.5, 0.55, 0.05, 0xf3e6cc);
    apron.position.set(0, 0.95, 0.27);
    mk(0x8a6a4a, 0x4a3a2a, null, apron);
    const hammer = new THREE.Group();
    const handle = box(0.06, 0.6, 0.06, 0x8a6a45);
    handle.position.y = 0.3;
    const headm = box(0.26, 0.16, 0.16, 0xb9c6cf);
    headm.position.y = 0.62;
    hammer.add(handle, headm);
    hammer.position.set(0.5, 0.9, 0.1);
    hammer.rotation.z = -0.4;
    body.add(hammer);
  } else if (kind === 'broker') {
    const ledger = box(0.3, 0.4, 0.06, 0xfffaf1);
    ledger.position.set(-0.42, 1.2, 0.2);
    ledger.rotation.x = -0.5;
    const quill = cyl(0.012, 0.02, 0.32, 0xffffff, 4);
    quill.position.set(-0.3, 1.4, 0.24);
    quill.rotation.z = 0.5;
    mk(0x3a4a6a, 0x4a3a2a, null, ledger);
    body.add(quill);
  } else {
    mk(0x5a6a5a, 0x4a3a2a, null);
  }

  g.userData.kind = 'npc';
  return g;
}

export { box, sph, cone, cyl, mat };
