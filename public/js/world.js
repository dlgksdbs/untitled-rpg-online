/* 우매한 RPG — 제없알 1세계 지형 재현 (광활한 스케일 · 고급 재질)
   중앙 섬 루나마을 → 북문 다리 → 고블린 마을
     서쪽 슬라임 굴 돌길 → 지하 동굴 → 가장 깊은 통로 → 심층 용암 호수 → 나락화
     동쪽 호숫가 → 푸른 색의 물(긴 다리) → 고대 사막(거대 피라미드)
   용암 굴길 → 메이플 월드 → 무사관 → 파라밤 빙하 → 빙하의 일각지대
   → 겨울성 1관문 → 2관문 → 3관문 */
import * as THREE from '../vendor/three.module.min.js';
import { box, sph, cone, cyl, mat } from './actors.js';
import { mergeByMaterial, mergeStaticGroup } from './geo.js';
import { ZONE_BY_ID, GATES, FACILITIES } from './data.js';
import { tmat, tex, flatMat, signMat, signTexture, skyDome, glowSprite, flow, cloudTexture, portalTexture } from './textures.js';

const R = (a, b) => a + Math.random() * (b - a);
const shade = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
let DOT_TEX = null;
let GATE_CLEAR = [];
let SPAWN_CLEAR = [];
let ROAD_CLEAR = [];
let PORTAL_FX = [];
let FLAMES = [];
let GRASS = [];
let FLOWERS = [];
let BUSHES = [];

function dotTexture() {
  if (DOT_TEX) return DOT_TEX;
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.45, 'rgba(255,255,255,0.75)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 32, 32);
  DOT_TEX = new THREE.CanvasTexture(c);
  return DOT_TEX;
}

/* ── 재질 헬퍼 ─────────────────────────────────────────── */
const sided = { side: THREE.DoubleSide };

function tbox(w, h, d, kind, opts = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tmat(kind, opts));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function tcyl(rt, rb, h, kind, opts = {}, seg = 12) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), tmat(kind, opts));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
function tsph(r, kind, opts = {}, seg = 12) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)), tmat(kind, opts));
  m.castShadow = true;
  return m;
}
function tico(r, kind, opts = {}, detail = 0) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), tmat(kind, opts));
  m.castShadow = true; m.receiveShadow = true;
  return m;
}
const colorMat = (c, o) => flatMat(c, o);

/* ── 바닥 ──────────────────────────────────────────────── */
function disc(radius, color, y = 0, opts = {}) {
  const g = new THREE.Mesh(new THREE.CircleGeometry(radius, 72), mat(color, opts));
  g.rotation.x = -Math.PI / 2;
  g.position.y = y;
  g.receiveShadow = true;
  return g;
}

/* 텍스처 바닥 — repeat 은 반경에 맞춰 자동 (결이 늘어나지 않게) */
function ground(radius, kind, opts = {}) {
  const { y = 0, tile = 4, color = 0xffffff, phong = false, bump = 0.06 } = opts;
  const rep = Math.max(1, Math.round((radius * 2) / tile));
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 96),
    tmat(kind, { rx: rep, ry: rep, color, type: phong ? 'phong' : 'lambert', bump, shininess: 18 })
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  m.receiveShadow = true;
  return m;
}

function water(radius, color = 0x4f9fc8, y = -0.15, opts = {}) {
  const { deep = false, tile = 8 } = opts;
  const rep = Math.max(2, Math.round((radius * 2) / tile));
  const m = new THREE.Mesh(new THREE.CircleGeometry(radius, 96),
    tmat(deep ? 'water_deep' : 'water', {
      rx: rep, ry: rep, type: 'phong', transparent: true, opacity: 0.93,
      color, shininess: 80, specular: 0xbfe8ff
    }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  flow(m.material, 0.012, 0.02);
  return m;
}

/* ── 자연물 ────────────────────────────────────────────── */
function tree(x, z, s = 1, leaf = 0x5f9a4a, pine = false) {
  const g = new THREE.Group();
  const h = 2.7 * s;
  const parts = [];
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * s, 0.3 * s, h, 7), tmat('bark', { rx: 1.6, ry: 2.4 }));
  trunk.position.y = h * 0.5;
  trunk.rotation.z = R(-0.05, 0.05);
  parts.push(trunk);
  // 가지 두 개
  for (const side of [-1, 1]) {
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.09 * s, 1.1 * s, 5), tmat('bark', { rx: 1, ry: 1 }));
    branch.position.set(side * 0.34 * s, h * 0.8, R(-0.15, 0.15) * s);
    branch.rotation.z = side * 0.75;
    parts.push(branch);
  }

  if (pine) {
    for (let i = 0; i < 3; i++) {
      const layer = new THREE.Mesh(
        new THREE.ConeGeometry((1.75 - i * 0.42) * s, 2.3 * s, 8),
        tmat('leaf_pine', { rx: 2, ry: 1.4, color: leaf, flat: true })
      );
      layer.position.y = (2.1 + i * 1.45) * s;
      parts.push(layer);
      const cap = new THREE.Mesh(new THREE.ConeGeometry((1.05 - i * 0.26) * s, 0.85 * s, 8), tmat('snow', { rx: 2, ry: 1 }));
      cap.position.y = (2.85 + i * 1.45) * s;
      parts.push(cap);
    }
  } else {
    const tint = new THREE.Color(leaf);
    const dark = tint.clone().multiplyScalar(0.82).getHex();
    const blobs = [
      [0, 3.15, 0, 1.55, tint.getHex()],
      [0.85, 2.6, 0.3, 1.0, dark],
      [-0.1, 3.9, -0.15, 0.9, tint.clone().multiplyScalar(0.94).getHex()],
      [-0.75, 2.75, -0.45, 0.92, dark],
      [0.35, 3.75, 0.5, 0.78, tint.clone().multiplyScalar(1.05).getHex()],
      [0, 2.45, 0.55, 0.62, shade(tint, 0.86)]
    ];
    for (const [bx, by, bz, br, bc] of blobs) {
      const cc = new THREE.Color(bc);
      // 붉은 잎(벚꽃·단풍)은 초록 잎 텍스처를 곱하면 색이 죽으므로 단색 재질로
      const leafMat = cc.r > cc.g * 1.2 ? colorMat(bc, { flat: true }) : tmat('leaf', { rx: 2, ry: 2, color: bc, flat: true });
      const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(br * s, 1), leafMat);
      blob.position.set(bx * s, by * s, bz * s);
      blob.scale.y = 0.85;
      blob.rotation.y = R(0, 3);
      parts.push(blob);
    }
  }
  // 조각을 재질별로 합쳐 드로우콜을 줄인다 (나무 한 그루 = 2~3 콜)
  g.add(mergeByMaterial(parts));
  g.position.set(x, 0, z);
  g.userData.collide = 0.5 * s;
  return g;
}

function giantMaple(x, z, s = 1) {
  const g = new THREE.Group();
  const parts = [];
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5 * s, 0.95 * s, 6.4 * s, 8), tmat('bark', { rx: 2, ry: 3 }));
  trunk.position.y = 3.2 * s;
  trunk.rotation.z = R(-0.08, 0.08);
  parts.push(trunk);
  for (let i = 0; i < 6; i++) {
    const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(R(1.9, 3.1) * s, 1),
      tmat('leaf_maple', { rx: 2, ry: 2, color: pick([0xe095ab, 0xeaa9bd, 0xd0809a, 0xf3bcce]), flat: true }));
    blob.position.set(R(-2.7, 2.7) * s, (5.6 + R(0, 3.0)) * s, R(-2.7, 2.7) * s);
    blob.scale.y = 0.82;
    blob.rotation.set(R(0, 1), R(0, 3), R(0, 1));
    parts.push(blob);
  }
  // 뿌리
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const root = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.34 * s, 1.5 * s, 6), tmat('bark', {}));
    root.position.set(Math.cos(a) * 0.55 * s, 0.35 * s, Math.sin(a) * 0.55 * s);
    root.rotation.z = Math.cos(a) * 0.55;
    root.rotation.x = -Math.sin(a) * 0.55;
    parts.push(root);
  }
  g.add(mergeByMaterial(parts));
  g.position.set(x, 0, z);
  g.userData.collide = 1.0 * s;
  return g;
}

function bush(x, z, s = 1, color = 0x6fbf5a) {
  const g = new THREE.Group();
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.42, 0.72) * s, 1),
      tmat('leaf', { rx: 2, ry: 2, color: new THREE.Color(color).multiplyScalar(0.9 + i * 0.05).getHex(), flat: true }));
    b.position.set(R(-0.45, 0.45) * s, R(0.28, 0.5) * s, R(-0.45, 0.45) * s);
    b.scale.y = 0.78;
    parts.push(b);
  }
  if (Math.random() < 0.35) {
    const berry = new THREE.Mesh(new THREE.IcosahedronGeometry(0.045 * s, 0), colorMat(0xff8a9a));
    berry.position.set(R(-0.3, 0.3) * s, 0.58 * s, R(-0.3, 0.3) * s);
    parts.push(berry);
  }
  g.add(mergeByMaterial(parts));
  g.position.set(x, 0, z);
  g.userData.collide = 0.45 * s;
  return g;
}

function flowerPatch(x, z, color, n = 9) {
  // 꽃은 구역마다 한 번의 Points 로 모아 그린다 (성능)
  for (let i = 0; i < n; i++) FLOWERS.push([x + R(-1.4, 1.4), R(0.1, 0.34), z + R(-1.4, 1.4), color]);
  return new THREE.Group();
}

/* ── 건물 ──────────────────────────────────────────────── */
function house(x, z, rot, roofColor, wallColor = 0xf2e6cc, s = 1) {
  const g = new THREE.Group();
  const W = 5.4 * s, D = 4.3 * s, H = 2.9 * s;
  // 돌 기단
  const base = tbox(W + 0.5 * s, 0.55 * s, D + 0.5 * s, 'stone', { rx: 2, ry: 1, color: 0xd8d2c4, bump: 0.04 });
  base.position.y = 0.27 * s;
  // 회벽
  const body = tbox(W, H, D, 'plaster', { rx: 2, ry: 1, color: wallColor, bump: 0.02 });
  body.position.y = 0.55 * s + H / 2;
  // 목재 골조
  const beamC = 0x6a4a30;
  for (const bx of [-1, 1]) {
    for (const bz of [-1, 1]) {
      const post = tbox(0.2 * s, H, 0.2 * s, 'wood_dark', { rx: 1, ry: 2, color: beamC });
      post.position.set(bx * (W / 2 - 0.1 * s), 0.55 * s + H / 2, bz * (D / 2 - 0.1 * s));
      g.add(post);
    }
  }
  const railTop = tbox(W + 0.12 * s, 0.16 * s, 0.16 * s, 'wood_dark', { color: beamC });
  railTop.position.set(0, 0.55 * s + H - 0.12 * s, D / 2 + 0.01);
  const railBot = railTop.clone(); railBot.position.z = -D / 2 - 0.01;
  g.add(railTop, railBot);
  const railMid = tbox(W + 0.1 * s, 0.12 * s, 0.12 * s, 'wood_dark', { color: beamC });
  railMid.position.set(0, 0.55 * s + H * 0.55, D / 2 + 0.02);
  g.add(railMid);

  // 박공벽 (위 삼각)
  const gable = tbox(W, 1.7 * s, D * 0.98, 'plaster', { rx: 2, ry: 1, color: wallColor });
  gable.position.y = 0.55 * s + H + 0.85 * s;

  // 지붕 — 처마가 밖으로 나온 박공지붕
  const roofMat = 'roof';
  const rise = 1.5 * s, over = 0.7 * s;
  for (const side of [-1, 1]) {
    const slope = new THREE.Mesh(
      new THREE.BoxGeometry(W + over * 2, 0.24 * s, D / 2 + over),
      tmat(roofMat, { rx: 3, ry: 1.4, color: roofColor, bump: 0.05 })
    );
    slope.position.set(0, 0.55 * s + H + 1.55 * s, side * (D / 4 + 0.05));
    slope.rotation.x = side * Math.atan2(rise, D / 2 + over);
    slope.castShadow = true;
    g.add(slope);
  }
  const ridge = tbox(W + over * 2 + 0.2, 0.3 * s, 0.42 * s, 'wood_dark', { color: 0x4a3428 });
  ridge.position.y = 0.55 * s + H + 2.32 * s;
  g.add(ridge);

  // 문 · 창 · 계단
  const door = tbox(1.25 * s, 2.05 * s, 0.16 * s, 'wood', { rx: 1, ry: 2, color: 0x6a4a2e });
  door.position.set(0, 0.55 * s + 1.02 * s, D / 2 + 0.02);
  const step = tbox(1.8 * s, 0.22 * s, 0.7 * s, 'stone', { rx: 1, ry: 1, color: 0xbdb6a6 });
  step.position.set(0, 0.11 * s, D / 2 + 0.45 * s);
  g.add(door, step);
  for (const side of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.95 * s, 0.85 * s, 0.08 * s),
      tmat('shoji', { rx: 1, ry: 1, color: 0xffdCa8, emissive: 0xffa850, emissiveIntensity: 0.45 }));
    win.position.set(side * 1.55 * s, 0.55 * s + H * 0.63, D / 2 + 0.05);
    const frame = tbox(1.12 * s, 1.02 * s, 0.1 * s, 'wood_dark', { color: beamC });
    frame.position.set(side * 1.55 * s, 0.55 * s + H * 0.63, D / 2 + 0.02);
    const box2 = tbox(1.1 * s, 0.24 * s, 0.22 * s, 'wood', { rx: 1, ry: 1, color: 0x7a5a3a });
    box2.position.set(side * 1.55 * s, 0.55 * s + H * 0.63 - 0.62 * s, D / 2 + 0.16);
    g.add(frame, win, box2);
    for (let k = 0; k < 3; k++) {
      const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09 * s, 0), colorMat(pick([0xff8fa8, 0xffe08a, 0xfff4e0])));
      fl.position.set(side * 1.55 * s + (k - 1) * 0.3 * s, 0.55 * s + H * 0.63 - 0.52 * s, D / 2 + 0.24);
      g.add(fl);
    }
  }
  // 굴뚝 + 연기
  const chim = tbox(0.62 * s, 1.8 * s, 0.62 * s, 'brick', { rx: 1, ry: 2, color: 0xb08a72 });
  chim.position.set(W * 0.3, 0.55 * s + H + 2.2 * s, -D * 0.2);
  g.add(chim);
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry((0.3 + i * 0.11) * s, 0),
      new THREE.MeshLambertMaterial({ color: 0xf4f6f8, transparent: true, opacity: 0.34 - i * 0.07, depthWrite: false }));
    puff.position.set(W * 0.3 + i * 0.22 * s, 0.55 * s + H + 3.2 * s + i * 0.5 * s, -D * 0.2);
    g.add(puff);
  }
  g.add(base, body, gable);
  // 문 옆 등잔
  const lamp = glowSprite(0xffd08a, 1.3 * s, 0.8);
  lamp.position.set(0.95 * s, 0.55 * s + 2.2 * s, D / 2 + 0.14);
  g.add(lamp);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 3.0 * s;
  return g;
}

function shopStall(x, z, rot, cloth = 0xffb7cd, s = 1) {
  const g = new THREE.Group();
  const counter = tbox(3.8 * s, 1.05 * s, 1.5 * s, 'wood', { rx: 2, ry: 1, color: 0xb08a5a });
  counter.position.y = 0.55 * s;
  const top = tbox(4.0 * s, 0.12 * s, 1.7 * s, 'wood_light', { rx: 2, ry: 1, color: 0xd0b088 });
  top.position.y = 1.12 * s;
  for (const bx of [-1.75, 1.75]) {
    const post = tbox(0.14 * s, 3.1 * s, 0.14 * s, 'wood_dark', { color: 0x6a4a30 });
    post.position.set(bx * s, 1.55 * s, -0.65 * s);
    g.add(post);
  }
  // 줄무늬 차양 (양쪽으로 기운 천막)
  for (const side of [-1, 1]) {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(4.5 * s, 0.1 * s, 1.45 * s),
      tmat('stripes', { rx: 4, ry: 1, color: cloth })
    );
    awning.position.set(0, 3.05 * s, side * 0.55 * s);
    awning.rotation.x = side * 0.3;
    awning.castShadow = true;
    g.add(awning);
    const fringe = tbox(4.5 * s, 0.22 * s, 0.08 * s, 'cloth', { rx: 6, ry: 1, color: cloth });
    fringe.position.set(0, 2.86 * s, side * 1.18 * s);
    g.add(fringe);
  }
  // 상품 jars · 과일 바구니
  for (let i = 0; i < 5; i++) {
    const jar = tcyl(0.12 * s, 0.16 * s, 0.3 * s, 'wood_light', { color: [0xd0a0a8, 0xa8c8b0, 0xd8c090, 0xb0d0e0, 0xe0c8b0][i], rx: 1, ry: 1 }, 8);
    jar.position.set((-1.2 + i * 0.6) * s, 1.28 * s, 0.15 * s);
    g.add(jar);
  }
  for (let i = 0; i < 6; i++) {
    const fruit = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11 * s, 0), colorMat(pick([0xff8a5a, 0xffd060, 0xb8e08a])));
    fruit.position.set(R(-1.4, 1.4) * s, 1.24 * s, R(-0.2, 0.4) * s);
    g.add(fruit);
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4 * s, 0.6 * s), signMat('잡화', { bg: '#2a1c12' }));
  sign.position.set(0, 2.55 * s, 0.72 * s);
  g.add(sign);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 2.0 * s;
  return g;
}

function anvilSet(x, z, rot, s = 1) {
  const g = new THREE.Group();
  const base = tcyl(0.42 * s, 0.58 * s, 0.85 * s, 'metal', { rx: 1, ry: 1, color: 0x8a8a92 }, 8);
  base.position.y = 0.42 * s;
  const top = tbox(1.1 * s, 0.3 * s, 0.55 * s, 'metal', { color: 0x9a9aa4 });
  top.position.y = 0.98 * s;
  const horn = cone(0.17 * s, 0.5 * s, 0x8a8a94, 8);
  horn.rotation.z = -Math.PI / 2;
  horn.position.set(0.72 * s, 1.0 * s, 0);
  // 화덕
  const pit = tcyl(0.7 * s, 0.85 * s, 0.45 * s, 'stone_dark', { rx: 1, ry: 1 }, 8);
  pit.position.set(-2.0 * s, 0.22 * s, -0.6 * s);
  const fire = tsph(0.5 * s, 'lava', { color: 0xffb27f, emissive: 0xff5a1a, emissiveIntensity: 1.1 }, 8);
  fire.position.set(-2.0 * s, 0.65 * s, -0.6 * s);
  fire.scale.y = 0.75;
  const coal = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16 * s, 0), colorMat(0xff7a3a, { emissive: 0xff4a10, emissiveIntensity: 1 }));
  coal.position.set(-1.7 * s, 0.6 * s, -0.4 * s);
  const gl = glowSprite(0xff8a4a, 2.6 * s, 0.5);
  gl.position.set(-2.0 * s, 0.9 * s, -0.6 * s);
  g.add(base, top, horn, pit, fire, coal, gl);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 1.4 * s;
  return g;
}

function fountain(x, z, s = 1) {
  const g = new THREE.Group();
  // 아래 단
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(3.6 * s, 3.9 * s, 0.58 * s, 28, 1, true),
    tmat('marble', { rx: 4, ry: 1, color: 0xd8cbb0, side: THREE.DoubleSide }));
  outer.position.y = 0.29 * s;
  outer.castShadow = true; outer.receiveShadow = true;
  const basinFloor = tcyl(3.6 * s, 3.85 * s, 0.14 * s, 'marble', { rx: 4, ry: 1, color: 0xc9bea8 }, 28);
  basinFloor.position.y = 0.07 * s;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.62 * s, 0.2 * s, 8, 40), tmat('marble', { rx: 6, ry: 1, color: 0xf2ece0 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.58 * s;
  const pool = new THREE.Mesh(new THREE.CircleGeometry(3.5 * s, 40),
    tmat('water', { rx: 3, ry: 3, type: 'phong', transparent: true, opacity: 0.95, color: 0x1f6fa8, emissive: 0x124a6a, emissiveIntensity: 0.35, shininess: 80, specular: 0x9fe0ff }));
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.44 * s;
  flow(pool.material, 0.01, 0.03);
  // 가운데 기둥 · 두번째 단
  const pillar = tcyl(0.55 * s, 0.8 * s, 1.3 * s, 'marble', { rx: 2, ry: 2, color: 0xe4dcc8 }, 12);
  pillar.position.y = 1.2 * s;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.55 * s, 1.25 * s, 0.4 * s, 20, 1, true),
    tmat('marble', { rx: 3, ry: 1, color: 0xece4d0, side: THREE.DoubleSide }));
  bowl.position.y = 1.75 * s;
  const pool2 = new THREE.Mesh(new THREE.CircleGeometry(1.45 * s, 28),
    tmat('water', { rx: 2, ry: 2, type: 'phong', transparent: true, opacity: 0.94, color: 0x2f8fc0, emissive: 0x124a6a, emissiveIntensity: 0.4, shininess: 90, specular: 0xcff0ff }));
  pool2.rotation.x = -Math.PI / 2; pool2.position.y = 1.7 * s;
  const stem = tcyl(0.16 * s, 0.24 * s, 1.0 * s, 'marble', { color: 0xe8e0cc }, 10);
  stem.position.y = 2.3 * s;
  const topBall = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42 * s, 1), tmat('marble', { color: 0xf4eedd }));
  topBall.position.y = 2.95 * s;
  g.add(outer, basinFloor, rim, pool, pillar, bowl, pool2, stem, topBall);
  // 물줄기 — 위에서 아래로 흐르는 가는 물기둥 + 물보라
  const streamMat = tmat('water', { rx: 1, ry: 3, type: 'phong', transparent: true, opacity: 0.55, color: 0xdff8ff, emissive: 0x8fd8f0, emissiveIntensity: 0.25 });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.07 * s, 1.5 * s, 6), streamMat);
    st.position.set(Math.cos(a) * 1.15 * s, 2.45 * s, Math.sin(a) * 1.15 * s);
    st.rotation.z = Math.cos(a) * 0.24;
    st.rotation.x = -Math.sin(a) * 0.24;
    g.add(st);
  }
  const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * s, 0.1 * s, 1.2 * s, 6), streamMat);
  jet.position.y = 3.4 * s;
  g.add(jet);
  for (let i = 0; i < 7; i++) {
    const a = R(0, Math.PI * 2), r = R(0.4, 3.1) * s;
    const sp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06 * s, 0), colorMat(0xe8fbff, { transparent: true, opacity: 0.8 }));
    sp.position.set(Math.cos(a) * r, R(1.9, 3.0) * s, Math.sin(a) * r);
    g.add(sp);
  }
  // 수련잎 · 금붕어
  for (let i = 0; i < 7; i++) {
    const a = R(0, Math.PI * 2), r = R(1.2, 3.1) * s;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(R(0.2, 0.4) * s, 10), colorMat(0x74b45a));
    pad.rotation.x = -Math.PI / 2; pad.position.set(Math.cos(a) * r, 0.47 * s, Math.sin(a) * r);
    g.add(pad);
  }
  for (let i = 0; i < 4; i++) {
    const koi = new THREE.Mesh(new THREE.SphereGeometry(0.1 * s, 6, 5), colorMat(pick([0xff8a5a, 0xfff0e0, 0xffb070])));
    koi.scale.set(1.9, 0.7, 0.8);
    koi.rotation.y = R(0, 3);
    koi.position.set(R(-2, 2) * s, 0.45 * s, R(-2, 2) * s);
    g.add(koi);
  }
  const halo = glowSprite(0xbfefff, 4.2 * s, 0.25);
  halo.position.y = 2.9 * s;
  g.add(halo);
  g.position.set(x, 0, z);
  g.userData.collide = 3.4 * s;
  return g;
}

/* 철제 등롱 — 돌 기단 + 유리 등 + 빛무리 */
function lantern(x, z, color = 0xffe4a8, s = 1) {
  const g = new THREE.Group();
  const base = tcyl(0.3 * s, 0.42 * s, 0.42 * s, 'stone', { rx: 1, ry: 1, color: 0xb8b2a4 }, 8);
  base.position.y = 0.21 * s;
  const post = tcyl(0.075 * s, 0.1 * s, 3.2 * s, 'metal', { rx: 1, ry: 3, color: 0x555a64 }, 8);
  post.position.y = 1.9 * s;
  const arm = tbox(0.9 * s, 0.09 * s, 0.09 * s, 'metal', { color: 0x555a64 });
  arm.position.set(0.35 * s, 3.35 * s, 0);
  // 등 (유리 + 철제 테)
  const cage = null;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(0.36 * s, 0.44 * s, 0.36 * s),
    tmat('shoji', { color, emissive: color, emissiveIntensity: 1.2 }));
  glass.position.set(0.72 * s, 3.02 * s, 0);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.36 * s, 0.26 * s, 4), tmat('metal', { color: 0x4a4f58 }));
  cap.position.set(0.72 * s, 3.4 * s, 0);
  cap.rotation.y = Math.PI / 4;
  const halo = glowSprite(color, 2.2 * s, 0.55);
  halo.position.set(0.72 * s, 3.02 * s, 0);
  g.add(base, post, arm, glass, cap, halo);
  g.position.set(x, 0, z);
  return g;
}

/* 일본식 석등 (도로 · 무사관) */
function stoneLantern(x, z, s = 1) {
  const g = new THREE.Group();
  const base = tcyl(0.42 * s, 0.55 * s, 0.3 * s, 'stone_warm', { rx: 1, ry: 1, color: 0x9a968a }, 8);
  base.position.y = 0.15 * s;
  const post = tcyl(0.16 * s, 0.2 * s, 1.3 * s, 'stone_warm', { rx: 1, ry: 2, color: 0x9a968a }, 6);
  post.position.y = 0.95 * s;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.62 * s, 0.5 * s, 0.62 * s),
    tmat('shoji', { color: 0xffc890, emissive: 0xffa050, emissiveIntensity: 0.9 }));
  box.position.y = 1.85 * s;
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.7 * s, 0.56 * s, 0.7 * s),
    tmat('stone_warm', { color: 0x8a867a }));
  frame.position.y = 1.85 * s;
  frame.scale.set(1.02, 1, 1.02);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.62 * s, 0.36 * s, 4), tmat('stone_warm', { rx: 1, ry: 1, color: 0x8a867a }));
  roof.position.y = 2.28 * s; roof.rotation.y = Math.PI / 4;
  const jewel = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1 * s, 0), tmat('stone_warm', { color: 0x9a968a }));
  jewel.position.y = 2.48 * s;
  const halo = glowSprite(0xffb870, 1.8 * s, 0.5);
  halo.position.y = 1.85 * s;
  g.add(base, post, frame, box, roof, jewel, halo);
  g.position.set(x, 0, z);
  g.userData.collide = 0.5 * s;
  return g;
}

function torch(x, z, color = 0xffb27f, s = 1) {
  const g = new THREE.Group();
  const base = tcyl(0.3 * s, 0.42 * s, 0.4 * s, 'stone_dark', { rx: 1, ry: 1 }, 7);
  base.position.y = 0.2 * s;
  const pole = tcyl(0.07 * s, 0.1 * s, 2.2 * s, 'wood_dark', { rx: 1, ry: 2 }, 6);
  pole.position.y = 1.3 * s;
  const bowl = tcyl(0.26 * s, 0.14 * s, 0.34 * s, 'metal', { color: 0x4a4038 }, 8);
  bowl.position.y = 2.4 * s;
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.22 * s, 0.7 * s, 7),
    tmat('lava', { color, emissive: color, emissiveIntensity: 1.5 }));
  flame.position.y = 2.78 * s;
  const light1 = glowSprite(color, 2.4 * s, 0.7);
  light1.position.y = 2.7 * s;
  const light = new THREE.PointLight(color, 1.0, 20, 2);
  light.position.y = 2.7 * s;
  g.add(base, pole, bowl, flame, light1, light);
  g.position.set(x, 0, z);
  g.userData.flame = flame;
  flame.userData.dynamic = true;
  FLAMES.push({ mesh: flame, base: flame.scale.y });
  return g;
}

/* 차원문 — 석조 아치 · 룬 링 · 소용돌이 · 부유 파편 */
function portal(x, z, color, label, rot = 0, kind = 'gate', lite = false) {
  const g = new THREE.Group();
  if (kind === 'cave') {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.8, 7, 16, Math.PI), tmat('stone_dark', { rx: 2, ry: 2 }));
    arch.position.y = 0.1;
    arch.rotation.z = Math.PI;
    g.add(arch);
    const dark = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), new THREE.MeshBasicMaterial({ color: 0x07090e, transparent: true, opacity: 0.95 }));
    dark.position.set(0, 2.2, -0.1);
    g.add(dark);
    for (let i = 0; i < 5; i++) {
      const st = new THREE.Mesh(new THREE.ConeGeometry(R(0.16, 0.3), R(0.8, 1.6), 6), tmat('stone_dark', {}));
      st.position.set(R(-3, 3), R(3.2, 4.6), -0.2);
      st.rotation.z = Math.PI;
      g.add(st);
    }
  }
  // 기단 2단 — 한 장의 땅에서는 길 위라 생략
  if (!lite) {
    const base = tcyl(2.9, 3.2, 0.3, 'marble', { rx: 3, ry: 1, color: 0xd8d2c6 }, 20);
    base.position.y = 0.15;
    const base2 = tcyl(2.5, 2.7, 0.26, 'marble', { rx: 3, ry: 1, color: 0xe4ded2 }, 20);
    base2.position.y = 0.42;
    g.add(base, base2);
  }
  // 좌우 기둥
  for (const side of [-1, 1]) {
    const off = lite ? 4.2 : 2.35;
    const col = tcyl(0.34, 0.42, lite ? 5.6 : 5.1, 'marble', { rx: 1, ry: 3, color: 0xe0d8c8 }, 10);
    col.position.set(side * off, lite ? 2.95 : 2.7, 0);
    const capB = tbox(0.95, 0.28, 0.95, 'marble', { color: 0xd0c8b6 });
    capB.position.set(side * off, lite ? 5.7 : 5.25, 0);
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), tmat('rune', { color, emissive: color, emissiveIntensity: 1.6 }));
    gem.position.set(side * off, lite ? 6.1 : 5.62, 0);
    g.add(col, capB, gem);
  }
  const lintel = tbox(lite ? 9.6 : 5.9, 0.5, 0.7, 'marble', { rx: 2, ry: 1, color: 0xd8d0be });
  lintel.position.y = lite ? 5.95 : 5.45;
  g.add(lintel);
  // 룬 링 · 소용돌이 — 한 장의 땅에서는 문을 그냥 '길'로 쓴다(걸어서 통과)
  let ring = null, ring2 = null, inner = null, core = null, marker = null;
  const shards = [];
  if (!lite) {
    ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.26, 10, 40),
      tmat('rune', { rx: 3, ry: 3, color, emissive: color, emissiveIntensity: 0.85 }));
    ring.position.y = 2.7;
    ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.07, 6, 36),
      tmat('rune', { color: 0xffffff, emissive: color, emissiveIntensity: 1.4 }));
    ring2.position.y = 2.7;
    inner = new THREE.Mesh(new THREE.CircleGeometry(2.02, 40),
      new THREE.MeshBasicMaterial({
        map: portalTexture(color), transparent: true, opacity: 0.92,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false
      }));
    inner.position.y = 2.7;
    core = glowSprite(color, 4.6, 0.5);
    core.position.y = 2.7;
    g.add(ring, ring2, inner, core);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const sh = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.1, 0.18), 0),
        tmat('rune', { color, emissive: color, emissiveIntensity: 1.1 }));
      sh.position.set(Math.cos(a) * 2.5, 2.7 + Math.sin(a) * 2.3, 0.15);
      g.add(sh);
      shards.push({ mesh: sh, a, r: 2.5 });
    }
    marker = new THREE.Group();
    marker.add(glowSprite(color, 1.5, 0.9));
    marker.position.y = 6.5;
    g.add(marker);
  } else {
    // 문 위 작은 등불만
    const lamp = glowSprite(color, 1.1, 0.75);
    lamp.position.y = 5.9;
    g.add(lamp);
  }
  // 안내 명판
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(lite ? 3.0 : 2.2, lite ? 0.8 : 0.62), signMat(label, { bg: '#1a1712', fg: '#f6e6bc', border: '#' + new THREE.Color(color).getHexString() }));
  plate.position.set(0, lite ? 4.9 : 1.35, lite ? 0.42 : 1.05);
  plate.rotation.x = -0.25;
  g.add(plate);

  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData = lite ? { dynamic: true } : { portal: { label, color }, marker, ring, ring2, inner, shards, core, dynamic: true };
  return g;
}

function campfire(x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.18, 0.28), 0), tmat('stone', { rx: 1, ry: 1, color: 0x8a867c }));
    s.position.set(Math.cos(a) * 0.85, 0.12, Math.sin(a) * 0.85);
    g.add(s);
  }
  for (let i = 0; i < 4; i++) {
    const wood = tcyl(0.1, 0.13, 1.1, 'bark', { rx: 1, ry: 1 }, 5);
    wood.position.y = 0.22;
    wood.rotation.z = Math.PI / 2;
    wood.rotation.y = (i / 4) * Math.PI;
    g.add(wood);
  }
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.2, 8),
    tmat('lava', { color: 0xffc07a, emissive: 0xff7a2a, emissiveIntensity: 1.6, transparent: true, opacity: 0.95 }));
  flame.position.y = 0.8;
  const flame2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.8, 7),
    tmat('lava', { color: 0xfff0b0, emissive: 0xffd060, emissiveIntensity: 2 }));
  flame2.position.y = 0.95;
  const gl = glowSprite(0xffa050, 3.4, 0.55);
  gl.position.y = 0.9;
  const light = new THREE.PointLight(0xffb27f, 1.4, 22, 2);
  light.position.y = 1.1;
  g.add(flame, flame2, gl, light);
  g.position.set(x, 0, z);
  g.userData.flame = flame;
  flame.userData.dynamic = true;
  flame2.userData.dynamic = true;
  FLAMES.push({ mesh: flame, base: flame.scale.y });
  FLAMES.push({ mesh: flame2, base: flame2.scale.y });
  return g;
}

const CLOUD_MAT = { mat: null };
function cloud(x, y, z, s) {
  const g = new THREE.Group();
  if (!CLOUD_MAT.mat) {
    CLOUD_MAT.mat = new THREE.SpriteMaterial({
      map: cloudTexture(), transparent: true, opacity: 0.92, depthWrite: false, fog: false
    });
  }
  // 덩어리 3~4장을 겹쳐 두께감 있는 구름으로
  const n = 3 + Math.floor(R(0, 2));
  for (let i = 0; i < n; i++) {
    const sp = new THREE.Sprite(CLOUD_MAT.mat);
    const w = (34 + R(0, 40)) * s * 0.16;
    sp.scale.set(w, w * R(0.34, 0.5), 1);
    sp.position.set(R(-1.9, 1.9) * s * 0.6, R(-0.3, 0.4) * s * 0.5, R(-0.8, 0.8) * s * 0.4);
    sp.material = i === 0 ? CLOUD_MAT.mat : CLOUD_MAT.mat;
    g.add(sp);
  }
  g.position.set(x, y, z);
  g.userData.speed = R(0.3, 0.8);
  return g;
}

/* 먼 산맥 — 뾰족한 봉우리 실루엣 + 눈 */
export function distantMountains(clearRadius, color, s = 1) { return mountains(clearRadius, color, s); }

function mountains(clearRadius, color, s = 1) {
  const g = new THREE.Group();
  const base = new THREE.Color(color);
  const peaks = [];
  const caps = [];
  for (let ring = 0; ring < 2; ring++) {
    const count = ring ? 22 : 30;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + R(-0.05, 0.05);
      const h = (ring ? R(70, 120) : R(38, 70)) * s;
      const rad = (ring ? R(60, 95) : R(40, 70)) * s;
      const r = clearRadius + (ring ? 320 : 210) + R(-10, 50);
      const shade = base.clone().lerp(new THREE.Color(0x8fb0c8), ring ? 0.22 : 0.1).offsetHSL(0, -0.06, R(-0.05, 0.0));
      peaks.push({ x: Math.cos(a) * r, y: h * 0.5 - h * 0.34, z: Math.sin(a) * r, rad, h, rot: R(0, 3), sx: R(0.85, 1.45), col: shade.getHex() });
      const sideH = h * R(0.5, 0.75);
      peaks.push({ x: Math.cos(a + 0.06) * (r + rad * 0.5), y: sideH * 0.5 - sideH * 0.34, z: Math.sin(a + 0.06) * (r + rad * 0.5), rad: rad * R(0.6, 0.85), h: sideH, rot: R(0, 3), sx: 1, col: shade.clone().multiplyScalar(0.93).getHex() });
      if (false && h > 56) caps.push({ x: Math.cos(a) * r, y: h * 0.5 - h * 0.34 + h * 0.32, z: Math.sin(a) * r, rad: rad * 0.28, h: h * 0.26 });
    }
  }
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const peakMat = flatMat(0xffffff, { flatShading: true });
  const inst = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 7, 2), peakMat, peaks.length);
  peaks.forEach((pk, i) => {
    dummy.position.set(pk.x, pk.y, pk.z);
    dummy.rotation.set(0, pk.rot, 0);
    dummy.scale.set(pk.rad, pk.h, pk.rad * pk.sx);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  g.add(inst);
  if (caps.length) {
    const capInst = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 6), flatMat(0xeef6ff, { flatShading: true }), caps.length);
    caps.forEach((c, i) => {
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(c.rad, c.h, c.rad);
      dummy.updateMatrix();
      capInst.setMatrixAt(i, dummy.matrix);
    });
    capInst.instanceMatrix.needsUpdate = true;
    g.add(capInst);
  }
  return g;
}

function rocks(x, z, s = 1, color = 0x9a9aa2) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.DodecahedronGeometry(R(0.45, 1.0) * s, 0);
    const pos = geo.attributes.position;
    for (let k = 0; k < pos.count; k++) {
      pos.setXYZ(k, pos.getX(k) * R(0.82, 1.15), pos.getY(k) * R(0.8, 1.1), pos.getZ(k) * R(0.82, 1.15));
    }
    geo.computeVertexNormals();
    const r = new THREE.Mesh(geo, tmat('stone', { rx: 1, ry: 1, color, flat: true, bump: 0.03 }));
    r.position.set(R(-0.9, 0.9) * s, R(0.1, 0.4) * s, R(-0.9, 0.9) * s);
    r.rotation.set(R(0, 1), R(0, 3), R(0, 1));
    r.castShadow = true;
    g.add(r);
    if (i === 0) {
      const moss = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.2, 0.34) * s, 0),
        tmat('leaf', { color: 0x6f9a52, flat: true, rx: 1, ry: 1 }));
      moss.position.set(r.position.x, r.position.y + 0.4 * s, r.position.z);
      moss.scale.y = 0.4;
      g.add(moss);
    }
  }
  g.position.set(x, 0, z);
  g.userData.collide = 0.7 * s;
  return g;
}
function petals(count, color, radius, height, size = 0.22) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const data = [];
  for (let i = 0; i < count; i++) {
    const x = R(-radius, radius), y = R(0.4, height), z = R(-radius, radius);
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    data.push({ x, y, z, vy: R(0.3, 0.9), ph: R(0, 6.28), sp: R(0.5, 1.2) });
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color, size, map: dotTexture(), alphaTest: 0.02, transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true });
  const p = new THREE.Points(geo, m);
  p.userData = { data, kind: 'petal', radius, height };
  return p;
}

function fireflies(count, color, radius, height = 6) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const data = [];
  for (let i = 0; i < count; i++) {
    const x = R(-radius, radius), y = R(0.5, height), z = R(-radius, radius);
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    data.push({ x, y, z, ph: R(0, 6.28), sp: R(0.4, 1.0), r: R(0.8, 2.0) });
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color, size: 0.3, map: dotTexture(), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = new THREE.Points(geo, m);
  p.userData = { data, kind: 'firefly', radius };
  return p;
}

/* 길(중심→문)에서 벗어난 거리 — 나무·바위가 길 위에 서지 않게 */
function roadDist(x, z) {
  let best = 1e9;
  for (const g of ROAD_CLEAR) {
    const len = Math.hypot(g.x, g.z) || 1;
    const ux = g.x / len, uz = g.z / len;
    const t = Math.max(0, Math.min(len, x * ux + z * uz));
    const dx = x - ux * t, dz = z - uz * t;
    const d = Math.hypot(dx, dz);
    if (d < best) best = d;
  }
  return best;
}

function scatter(group, count, rMin, rMax, make, opts = {}) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < count * 10) {
    const a = R(0, Math.PI * 2), r = R(rMin, rMax);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (opts.center && Math.hypot(x - opts.center[0], z - opts.center[1]) < (opts.clear || 14)) continue;
    if (ROAD_CLEAR.length && roadDist(x, z) < (opts.roadClear || 7.5)) continue;
    if (GATE_CLEAR.some((g) => Math.hypot(x - g.x, z - g.z) < (opts.gateClear || 18))) continue;
    if (opts.avoid && opts.avoid(x, z)) continue;
    if (SPAWN_CLEAR.some((c) => Math.hypot(x - c.x, z - c.z) < (opts.spawnClear || 12))) continue;
    group.add(make(x, z));
    placed++;
  }
}

/* ── 마을 시설 건물 ─────────────────────────────────────── */
const FACILITY_SIGN = {
  craft: '무기 제작소', enhance: '강화소', pawn: '전당포', general: '잡화점',
  alchemy: '조합소', salvage: '분해소', daily: '1일 보상', market: '거래소',
  dashMaster: '대시 수련', guide: ''
};

function facilityBuilding(kind, x, z, rot) {
  const g = new THREE.Group();
  let collide = 2.6;

  const sign = (label, color = 0xc9a45c, sub = '') => {
    if (!label) return;
    const pole = tcyl(0.07, 0.09, 2.4, 'wood_dark', { rx: 1, ry: 2, color: 0x5a4228 }, 5);
    pole.position.set(2.7, 1.2, 1.9);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 0.72), signMat(label, {
      bg: '#241a12', fg: '#f6e4b6', border: '#' + new THREE.Color(color).getHexString(), sub
    }));
    board.position.set(2.7, 2.6, 1.94);
    const back = tbox(1.62, 0.78, 0.07, 'wood_dark', { color: 0x3a2a1a });
    back.position.set(2.7, 2.6, 1.9);
    const glow = glowSprite(color, 1.8, 0.45);
    glow.position.set(2.7, 2.6, 2.15);
    g.add(pole, back, board, glow);
  };
  const roofPyramid = (w, h, d, col) => {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * 0.72, h, 4),
      tmat('roof', { rx: 3, ry: 1.2, color: col, bump: 0.05 }));
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    return roof;
  };

  if (kind === 'craft') {
    // 돌벽 대장간 — 화로 불빛과 굴뚝
    const base = tbox(6.6, 0.5, 5.2, 'stone', { rx: 3, ry: 1, color: 0xc9c2b2 });
    base.position.y = 0.25;
    const body = tbox(6.0, 3.4, 4.6, 'stone_warm', { rx: 3, ry: 2, color: 0xb8a894, bump: 0.05 });
    body.position.y = 2.2;
    // 목재 골조
    for (const bx of [-1, 1]) for (const bz of [-1, 1]) {
      const post = tbox(0.26, 3.5, 0.26, 'wood_dark', { color: 0x5a3c26 });
      post.position.set(bx * 3.0, 2.2, bz * 2.3);
      g.add(post);
    }
    const roof = roofPyramid(6.9, 2.5, 5.6, 0x5a3a2a);
    roof.position.y = 5.15;
    const roofEdge = tbox(7.4, 0.24, 6.0, 'wood_dark', { color: 0x3a2418 });
    roofEdge.position.y = 4.0;
    const chim = tbox(1.1, 3.4, 1.1, 'stone', { rx: 1, ry: 3, color: 0x9a928a });
    chim.position.set(-2.1, 5.6, -1.1);
    const chimTop = tbox(1.35, 0.28, 1.35, 'stone_dark', { color: 0x7a726a });
    chimTop.position.set(-2.1, 7.3, -1.1);
    g.add(base, body, roof, roofEdge, chim, chimTop);
    // 화로 입구 (발광)
    const forge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.3),
      tmat('lava', { color: 0xffa050, emissive: 0xff5a10, emissiveIntensity: 1.4 }));
    forge.position.set(-1.7, 1.0, 2.45);
    const hood = tbox(2.2, 1.4, 0.7, 'stone_dark', { color: 0x6a625a });
    hood.position.set(-1.7, 2.5, 2.3);
    const fl = glowSprite(0xff8a3a, 3.2, 0.6);
    fl.position.set(-1.7, 1.2, 2.7);
    // 문 · 창
    const door = tbox(1.7, 2.4, 0.18, 'wood', { rx: 1, ry: 2, color: 0x4a2c18 });
    door.position.set(0.9, 1.65, 2.36);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.8, 0.1),
      tmat('shoji', { color: 0xffc884, emissive: 0xff9a40, emissiveIntensity: 0.8 }));
    win.position.set(2.2, 2.5, 2.36);
    g.add(forge, hood, fl, door, win);
    // 무기 걸이
    const rack = new THREE.Group();
    const bar = tbox(2.2, 0.14, 0.14, 'wood', { color: 0x7a5a3a });
    bar.position.y = 2.6;
    for (let i = 0; i < 3; i++) {
      const blade = tbox(0.08, 1.5, 0.03, 'metal', { rx: 1, ry: 2, color: 0xd8e2ec });
      blade.position.set(-0.7 + i * 0.7, 1.9, 0.02);
      const hilt = tbox(0.28, 0.1, 0.08, 'wood_dark', { color: 0x5a3a22 });
      hilt.position.set(-0.7 + i * 0.7, 2.6, 0.02);
      rack.add(blade, hilt);
    }
    rack.position.set(-2.4, 0, 2.5);
    rack.rotation.y = 0.12;
    rack.add(bar);
    g.add(rack);
    g.add(anvilSet(2.4, 3.8, -0.5, 1.15));
    collide = 3.8;
    sign('무기 제작소', 0xff9a5a, 'WEAPON SMITH');
  } else if (kind === 'enhance') {
    // 룬 제단
    const base = tcyl(3.3, 3.9, 0.65, 'stone', { rx: 4, ry: 1, color: 0xb8c0cc }, 10);
    base.position.y = 0.33;
    const base2 = tcyl(2.6, 3.0, 0.35, 'marble', { rx: 3, ry: 1, color: 0xd8e0ea }, 10);
    base2.position.y = 0.82;
    const pillar = tcyl(0.85, 1.2, 3.9, 'stone', { rx: 2, ry: 3, color: 0xb0b8c6 }, 6);
    pillar.position.y = 2.9;
    const ringMat = tmat('rune', { rx: 2, ry: 2, color: 0x9fe0ff, emissive: 0x5fc0f0, emissiveIntensity: 1.2 });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), ringMat);
    gem.position.y = 5.35;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.11, 7, 28), ringMat);
    ring.rotation.x = Math.PI / 2; ring.position.y = 5.35;
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.7, 0.05, 6, 32), ringMat);
    ring2.rotation.x = Math.PI / 2; ring2.position.y = 1.1;
    g.add(base, base2, pillar, gem, ring, ring2);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), ringMat);
      st.position.set(Math.cos(a) * 2.7, 1.35, Math.sin(a) * 2.7);
      g.add(st);
    }
    const halo = glowSprite(0x9fe0ff, 6.5, 0.4);
    halo.position.y = 5.2;
    g.add(halo);
    collide = 3.4;
    sign('강화소', 0x9fe0ff, 'ENHANCE');
  } else if (kind === 'pawn') {
    // 전당포 — 저울 간판
    const base = tbox(6.0, 0.45, 4.8, 'stone', { rx: 2, ry: 1, color: 0xc8c0b0 });
    base.position.y = 0.22;
    const body = tbox(5.4, 3.3, 4.2, 'plaster', { rx: 2, ry: 1, color: 0xe6d8bc });
    body.position.y = 2.05;
    for (const bx of [-1, 1]) for (const bz of [-1, 1]) {
      const post = tbox(0.18, 3.3, 0.18, 'wood_dark', { color: 0x6a4a2e });
      post.position.set(bx * 2.7, 2.05, bz * 2.05);
      g.add(post);
    }
    const roof = roofPyramid(6.4, 2.2, 5.4, 0x6a5438);
    roof.position.y = 4.7;
    const eave = tbox(6.9, 0.22, 5.6, 'wood_dark', { color: 0x4a3422 });
    eave.position.y = 3.75;
    const door = tbox(1.6, 2.3, 0.16, 'wood', { rx: 1, ry: 2, color: 0x5a3e22 });
    door.position.set(0, 1.6, 2.12);
    const counter = tbox(3.6, 1.0, 0.7, 'wood_light', { rx: 2, ry: 1, color: 0xb08a5a });
    counter.position.set(0, 0.5, 2.55);
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.9, 0.1),
      tmat('shoji', { color: 0xffcf90, emissive: 0xffa050, emissiveIntensity: 0.55 }));
    win.position.set(1.7, 2.6, 2.12);
    // 저울
    const sc = new THREE.Group();
    const beam = tbox(1.5, 0.07, 0.07, 'metal', { color: 0xc9a45c });
    const panL = tcyl(0.32, 0.32, 0.05, 'metal', { color: 0xd8b46a }, 10);
    const panR = panL.clone();
    panL.position.set(-0.72, -0.18, 0);
    panR.position.set(0.72, -0.18, 0);
    const chainL = tbox(0.02, 0.3, 0.02, 'metal', { color: 0xb8944a });
    const chainR = chainL.clone();
    chainL.position.set(-0.72, -0.03, 0); chainR.position.set(0.72, -0.03, 0);
    sc.add(beam, panL, panR, chainL, chainR);
    sc.position.set(0, 3.0, 2.4);
    g.add(base, body, roof, eave, door, counter, win, sc);
    for (let i = 0; i < 5; i++) {
      const coin = tcyl(0.12, 0.12, 0.035, 'metal', { color: 0xffd060 }, 8);
      coin.position.set(-1.2 + i * 0.5, 1.03, 2.6);
      coin.rotation.x = Math.PI / 2;
      g.add(coin);
    }
    collide = 3.4;
    sign('전당포', 0xf0c45a, 'PAWN SHOP');
  } else if (kind === 'general') {
    g.add(shopStall(0, 2.2, 0, 0x8fc0a0, 1.25));
    const back = tbox(4.6, 2.9, 0.8, 'plaster', { rx: 2, ry: 1, color: 0xe4d6ba });
    back.position.set(0, 1.45, -1.2);
    const backTop = tbox(4.9, 0.22, 1.0, 'wood_dark', { color: 0x5a4228 });
    backTop.position.set(0, 2.95, -1.2);
    g.add(back, backTop);
    for (let i = 0; i < 7; i++) {
      const crate = tbox(0.7, 0.7, 0.7, 'wood', { rx: 1, ry: 1, color: i % 2 ? 0xb08a5a : 0x9a7a4a });
      crate.position.set(-2.0 + (i % 4) * 1.1, 0.38, -1.4 + Math.floor(i / 4) * 0.85);
      crate.rotation.y = R(-0.2, 0.2);
      g.add(crate);
    }
    for (let i = 0; i < 3; i++) {
      const sack = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 1), tmat('cloth', { color: 0xd8c8a0 }));
      sack.scale.y = 0.8;
      sack.position.set(1.8 + i * 0.35, 0.3, 2.9);
      g.add(sack);
    }
    collide = 2.8;
    sign('잡화점', 0x8fd1a0, 'GENERAL');
  } else if (kind === 'alchemy') {
    const base = tcyl(3.1, 3.5, 0.5, 'stone', { rx: 3, ry: 1, color: 0xc0bcc8 }, 12);
    base.position.y = 0.25;
    const body = tcyl(2.6, 3.0, 3.6, 'plaster', { rx: 2, ry: 2, color: 0xd8cce4 }, 12);
    body.position.y = 2.3;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 2.9, 12),
      tmat('roof', { rx: 3, ry: 1.2, color: 0x5a3a6a }));
    roof.position.y = 5.55;
    g.add(base, body, roof);
    // 창문 · 문
    for (let i = 0; i < 3; i++) {
      const a = -0.7 + i * 0.7;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.1),
        tmat('shoji', { color: 0xb8ffd0, emissive: 0x60d890, emissiveIntensity: 0.7 }));
      win.position.set(Math.sin(a) * 2.85, 2.6 + (i % 2) * 0.5, Math.cos(a) * 2.85);
      win.rotation.y = a;
      g.add(win);
    }
    const door = tbox(1.4, 2.1, 0.16, 'wood', { rx: 1, ry: 2, color: 0x3a2648 });
    door.position.set(0, 1.55, 2.86);
    // 가마솥 + 연기
    const cauldron = new THREE.Mesh(new THREE.SphereGeometry(0.72, 14, 10, 0, Math.PI * 2, 0, Math.PI / 1.7),
      tmat('metal', { color: 0x2a2a30 }));
    cauldron.position.set(2.7, 0.95, 2.1);
    const brew = new THREE.Mesh(new THREE.CircleGeometry(0.6, 14),
      tmat('lava', { color: 0x9fe0b0, emissive: 0x4fd88a, emissiveIntensity: 1.2 }));
    brew.rotation.x = -Math.PI / 2; brew.position.set(2.7, 1.06, 2.1);
    const brewGlow = glowSprite(0x8fffc0, 3.0, 0.5);
    brewGlow.position.set(2.7, 1.3, 2.1);
    g.add(door, cauldron, brew, brewGlow);
    for (let i = 0; i < 4; i++) {
      const bs = new THREE.Mesh(new THREE.SphereGeometry(R(0.1, 0.16), 8, 6),
        tmat('shoji', { color: 0xc8ffe0, emissive: 0x6fe0a0, emissiveIntensity: 0.8, transparent: true, opacity: 0.7 }));
      bs.position.set(2.5 + R(-0.25, 0.25), 1.5 + i * 0.55, 2.0);
      g.add(bs);
    }
    // 약병 진열
    for (let i = 0; i < 4; i++) {
      const bottle = tcyl(0.07, 0.09, 0.26, 'shoji', { color: pick([0xff8fa8, 0x8fd1ff, 0xa8ffb0, 0xffe08a]), emissive: 0x404040, emissiveIntensity: 0.3 }, 6);
      bottle.position.set(-2.0 + i * 0.35, 0.72, 2.9);
      g.add(bottle);
    }
    collide = 3.3;
    sign('조합소', 0x8fe0a0, 'ALCHEMY');
  } else if (kind === 'salvage') {
    const base = tbox(6.0, 0.35, 5.0, 'stone', { rx: 3, ry: 1, color: 0xb0aaa0 });
    base.position.y = 0.18;
    const shed = tbox(5.4, 2.7, 4.2, 'wood', { rx: 3, ry: 2, color: 0x8a7a6a });
    shed.position.y = 1.55;
    const roof = tbox(6.6, 0.3, 5.4, 'roof_dark', { rx: 3, ry: 1, color: 0x5a5a62 });
    roof.position.y = 3.0;
    roof.rotation.z = 0.05;
    const roof2 = tbox(6.7, 0.26, 3.0, 'roof_dark', { rx: 3, ry: 1, color: 0x4a4a52 });
    roof2.position.y = 3.5; roof2.rotation.z = 0.14;
    // 물레방아
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.18, 6, 14),
      tmat('wood', { rx: 2, ry: 1, color: 0x6a5a44 }));
    wheel.rotation.y = Math.PI / 2; wheel.position.set(2.9, 1.5, 2.2);
    const spoke = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const sp = tbox(0.1, 2.4, 0.1, 'wood', { rx: 1, ry: 2, color: 0x6a5a44 });
      sp.rotation.z = (i / 6) * Math.PI;
      spoke.add(sp);
    }
    spoke.rotation.y = Math.PI / 2; spoke.position.set(2.9, 1.5, 2.2);
    const trough = tbox(0.5, 0.4, 4.2, 'wood', { rx: 1, ry: 2, color: 0x7a6a52 });
    trough.position.set(2.9, 3.1, 2.2);
    g.add(base, shed, roof, roof2, wheel, spoke, trough);
    for (let i = 0; i < 9; i++) {
      const scrap = tbox(R(0.5, 1.0), R(0.12, 0.4), R(0.4, 0.9), 'metal', { color: pick([0x6a6a72, 0x8a8a92, 0x5a4a3a]) });
      scrap.position.set(R(-2.2, 2.0), 0.25 + i * 0.13, R(1.8, 3.0));
      scrap.rotation.y = R(0, 3);
      g.add(scrap);
    }
    collide = 3.3;
    sign('분해소', 0xb0b0b8, 'SALVAGE');
  } else if (kind === 'daily') {
    const base = tcyl(2.4, 2.8, 0.4, 'stone', { rx: 2, ry: 1, color: 0xc8c0ac }, 12);
    base.position.y = 0.2;
    const chest = tbox(2.2, 1.35, 1.6, 'wood', { rx: 1.5, ry: 1, color: 0x9a6a2e });
    chest.position.y = 1.05;
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.3, 12, 1, false, 0, Math.PI),
      tmat('wood_light', { rx: 2, ry: 1, color: 0xc08a3a }));
    lid.rotation.z = Math.PI / 2; lid.position.y = 1.75;
    const band = tbox(2.34, 0.16, 1.72, 'metal', { color: 0xffe4a0 });
    band.position.y = 1.72;
    const lock = tbox(0.36, 0.46, 0.16, 'metal', { color: 0xfff0b0 });
    lock.position.set(0, 1.28, 0.86);
    g.add(base, chest, lid, band, lock);
    for (let i = 0; i < 12; i++) {
      const coin = tcyl(0.13, 0.13, 0.04, 'metal', { color: 0xffd060 }, 8);
      coin.position.set(R(-1.4, 1.4), 0.06, R(1.0, 2.6));
      coin.rotation.x = Math.PI / 2;
      g.add(coin);
    }
    const halo = glowSprite(0xffe08a, 4.2, 0.35);
    halo.position.y = 1.6;
    g.add(halo);
    collide = 1.8;
    sign('1일 보상', 0xffd060, 'DAILY');
  } else if (kind === 'market') {
    g.add(shopStall(0, 2.2, 0, 0x6f8fbf, 1.25));
    const board = tbox(4.8, 1.6, 0.16, 'wood_dark', { rx: 2, ry: 1, color: 0x3a2b1e });
    board.position.set(0, 3.5, -0.95);
    const trim = tbox(4.9, 0.12, 0.2, 'metal', { color: 0xc9a45c });
    trim.position.set(0, 4.3, -0.95);
    g.add(board, trim);
    for (let i = 0; i < 5; i++) {
      const scroll = tbox(0.55, 0.66, 0.03, 'plaster', { rx: 1, ry: 1, color: 0xf2e8d0 });
      scroll.position.set(-1.6 + i * 0.8, 3.5, -0.85);
      g.add(scroll);
    }
    collide = 2.8;
    sign('거래소', 0x8fb0e0, 'MARKET');
  } else if (kind === 'dashMaster') {
    const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(3.8, 0), tmat('stone', { rx: 2, ry: 2, color: 0x8a94a2, flat: true, bump: 0.05 }));
    cliff.position.set(0, 2.7, -1.7); cliff.scale.set(1.3, 1.7, 0.9);
    const fall = new THREE.Mesh(new THREE.BoxGeometry(2.0, 5.0, 0.35),
      tmat('water', { rx: 1, ry: 3, type: 'phong', transparent: true, opacity: 0.68, color: 0xdff8ff, shininess: 100 }));
    fall.position.set(0, 2.6, -0.8);
    flow(fall.material, 0, -0.35);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.6, 26),
      tmat('water', { rx: 3, ry: 3, type: 'phong', transparent: true, opacity: 0.85, color: 0xbff0ff, shininess: 110 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.05, 1.3);
    const post = tcyl(0.16, 0.2, 3.0, 'wood', { rx: 1, ry: 2, color: 0x8a6a45 }, 6); post.position.set(2.5, 1.5, 2.2);
    const dummy = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), tmat('cloth', { color: 0xd8b98a }));
    dummy.position.set(2.5, 3.0, 2.2);
    const bed = tbox(3.4, 0.3, 1.6, 'wood', { rx: 2, ry: 1, color: 0x9a7a52 });
    bed.position.set(0, 0.15, 1.3);
    g.add(cliff, fall, pool, post, dummy, bed);
    const spray = glowSprite(0xdff8ff, 4.0, 0.3);
    spray.position.set(0, 1.0, 0.6);
    g.add(spray);
    collide = 3.4;
    sign('대시 수련', 0x9fe0ff, 'DASH');
  } else if (kind === 'guide') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.07, 5, 30),
      tmat('rune', { color: 0xffe4a0, emissive: 0xffcf60, emissiveIntensity: 0.5, transparent: true, opacity: 0.7 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.05;
    g.add(ring);
    for (let i = 0; i < 22; i++) {
      const a = R(0, Math.PI * 2), r = R(1.0, 3.8);
      const f = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.06, 0.12), 0),
        colorMat(pick([0xffb7cd, 0xfff0b8, 0xbfe9ff, 0xd8c2ff, 0xffffff]), { emissive: 0x303030, emissiveIntensity: 0.2 }));
      f.position.set(Math.cos(a) * r, 0.3, Math.sin(a) * r);
      g.add(f);
    }
    collide = 0;
  } else {
    g.add(shopStall(0, 1.6, 0, 0xffb7cd, 1.2));
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  if (collide) g.userData.collide = collide;
  return g;
}

/* ── 랜드마크 ──────────────────────────────────────────── */
/* 계단식 석재 피라미드 — 8단 + 대계단 + 수호상 + 황금 정상 */
function pyramid(x, z, base = 34, height = 46) {
  const g = new THREE.Group();
  const tiers = 8;
  const stepH = height / tiers;
  const half = base / 2;
  for (let i = 0; i < tiers; i++) {
    const t = i / tiers;
    const w = base * (1 - t * 0.82) + 2.5;
    const h = stepH * 1.02;
    const tier = tbox(w, h, w * 0.94, 'sandstone', { rx: 4, ry: 1, color: 0xe6c894, bump: 0.06 });
    tier.position.y = stepH * (i + 0.5);
    g.add(tier);
    // 단마다 처마 그림자
    const edge = tbox(w + 0.6, 0.16, w * 0.94 + 0.6, 'sandstone', { rx: 2, ry: 1, color: 0xd8b87e });
    edge.position.y = stepH * (i + 1) - 0.06;
    g.add(edge);
  }
  // 정상 황금
  const cap = new THREE.Mesh(new THREE.ConeGeometry(base * 0.11, height * 0.14, 4),
    tmat('stone', { color: 0xffd870, emissive: 0x9a7020, emissiveIntensity: 0.5, bump: 0.02 }));
  cap.position.y = height * 1.02;
  cap.rotation.y = Math.PI / 4;
  const capGlow = glowSprite(0xffe8a0, base * 0.5, 0.5);
  capGlow.position.y = height * 1.05;
  g.add(cap, capGlow);
  // 정면 대계단
  const stairW = base * 0.23;
  const steps = 26;
  for (let i = 0; i < steps; i++) {
    const y = (i / steps) * height * 0.98;
    const depth = (half * 0.92) / steps;
    const st = tbox(stairW, y > stepH ? stepH : 0.4, depth + 0.1, 'sandstone', { rx: 2, ry: 1, color: 0xdcc08c, bump: 0.04 });
    st.position.set(0, y, half * 0.94 - i * depth);
    g.add(st);
    const rise = tbox(stairW, y + 0.1, 0.22, 'sandstone', { rx: 2, ry: 1, color: 0xc9a86e });
    rise.position.set(0, (y + 0.1) * 0.5, half * 0.94 - i * depth - depth * 0.5);
    g.add(rise);
  }
  // 입구 — 어두운 문 + 상인방 + 횃불
  const doorZ = half * 0.86;
  const doorway = tbox(stairW * 0.78, 4.4, 1.2, 'stone_dark', { color: 0x1a1210 });
  doorway.position.set(0, 2.2, doorZ);
  const lintel = tbox(stairW * 1.02, 0.7, 1.6, 'sandstone', { color: 0xd0a860 });
  lintel.position.set(0, 4.6, doorZ);
  const jamL = tbox(0.8, 4.6, 1.5, 'sandstone', { color: 0xd8bc8a });
  jamL.position.set(-stairW * 0.44, 2.3, doorZ);
  const jamR = jamL.clone(); jamR.position.x = stairW * 0.44;
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(stairW * 0.5, 1.0), signMat('봉인', { bg: '#1a1210', fg: '#ffd870', border: '#c9a45c' }));
  rune.position.set(0, 3.5, doorZ + 0.7);
  g.add(doorway, lintel, jamL, jamR, rune);
  const gateGlow = glowSprite(0xffcf70, 8, 0.35);
  gateGlow.position.set(0, 2.6, doorZ + 0.6);
  g.add(gateGlow);
  // 좌우 수호상 (앉은 파수꾼)
  for (const side of [-1, 1]) {
    const st = new THREE.Group();
    const bb = tbox(2.2, 0.7, 2.6, 'sandstone', { rx: 2, ry: 1, color: 0xd8bc88 });
    bb.position.y = 0.35;
    const body = tbox(1.7, 2.2, 1.5, 'sandstone', { rx: 2, ry: 2, color: 0xe0c490 });
    body.position.y = 1.75;
    const head = tbox(1.1, 1.1, 1.0, 'hieroglyph', { rx: 1, ry: 1, color: 0xe8cc98 });
    head.position.y = 3.3;
    const headdress = tbox(1.5, 0.5, 1.3, 'sandstone', { color: 0xc9a86e });
    headdress.position.y = 3.85;
    const armL = tbox(0.42, 1.7, 0.45, 'sandstone', { color: 0xdcc08c });
    armL.position.set(-1.0, 1.9, 0.2);
    const armR = armL.clone(); armR.position.x = 1.0;
    st.add(bb, body, head, headdress, armL, armR);
    st.position.set(side * (stairW * 0.5 + 2.6), 0, half * 0.86);
    st.rotation.y = side * -0.25;
    g.add(st);
  }
  // 부각되는 주변 잔해
  for (let i = 0; i < 10; i++) {
    const a = R(-0.9, 0.9), r = base * (0.55 + R(0, 0.35));
    const block = tbox(R(1.2, 3.0), R(0.6, 1.4), R(1.2, 3.0), 'sandstone', { rx: 1, ry: 1, color: 0xd0b07a });
    block.position.set(Math.sin(a) * r, 0.4, Math.cos(a) * r);
    block.rotation.set(R(-0.1, 0.1), R(0, 3), R(-0.1, 0.1));
    g.add(block);
  }
  g.position.set(x, 0, z);
  g.userData.collide = base * 0.42;
  return g;
}

/* 일본식 무사관 — 기와 이층지붕 · 격자문 · 처마 · 등롱 */
function dojoHall(x, z, rot = 0) {
  const g = new THREE.Group();
  // 석조 기단
  const base = tbox(36, 1.0, 26, 'stone', { rx: 6, ry: 1, color: 0x9a9284, bump: 0.04 });
  base.position.y = 0.5;
  const base2 = tbox(32, 0.6, 22, 'stone_warm', { rx: 5, ry: 1, color: 0xb0a894 });
  base2.position.y = 1.15;
  // 툇마루 (나무 마루)
  const deck = tbox(30, 0.4, 20, 'wood', { rx: 8, ry: 4, color: 0x8a6a48 });
  deck.position.y = 1.62;
  g.add(base, base2, deck);
  // 본체 — 어두운 목벽
  const body = tbox(26, 7.2, 16, 'wood_dark', { rx: 8, ry: 3, color: 0x6a4a4a });
  body.position.y = 5.4;
  g.add(body);
  // 격자문 (쇼지) 3칸
  for (let i = 0; i < 3; i++) {
    const sx = -8 + i * 8;
    const panel = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.6, 0.16),
      tmat('shoji', { rx: 2, ry: 2, color: 0xf6e6c4, emissive: 0xffb860, emissiveIntensity: 0.3 }));
    panel.position.set(sx, 5.6, 8.1);
    const frameL = tbox(0.3, 5.9, 0.26, 'wood_dark', { color: 0x2a1616 });
    frameL.position.set(sx - 3.2, 5.6, 8.2);
    const frameR = frameL.clone(); frameR.position.x = sx + 3.2;
    const frameT = tbox(6.7, 0.3, 0.26, 'wood_dark', { color: 0x2a1616 });
    frameT.position.set(sx, 8.5, 8.2);
    const frameB = frameT.clone(); frameB.position.y = 2.75;
    g.add(panel, frameL, frameR, frameT, frameB);
  }
  // 붉은 기둥 · 대들보
  for (const sx of [-13, -6.5, 6.5, 13]) {
    for (const sz of [8.6, -8.6]) {
      const pil = tcyl(0.7, 0.82, 8.4, 'vermillion', { rx: 2, ry: 3, color: 0xd8c0c0 }, 10);
      pil.position.set(sx, 5.4, sz);
      const stone = tcyl(0.95, 1.1, 0.5, 'stone', { color: 0x8a8274 }, 8);
      stone.position.set(sx, 1.85, sz);
      g.add(pil, stone);
    }
  }
  const beam = tbox(29, 0.8, 0.9, 'vermillion', { rx: 8, ry: 1, color: 0xb8a0a0 });
  beam.position.set(0, 9.4, 8.6);
  const beam2 = beam.clone(); beam2.position.z = -8.6;
  g.add(beam, beam2);
  // 1층 지붕 (기와) — 넓은 처마
  const roof1 = new THREE.Mesh(new THREE.ConeGeometry(23.5, 5.2, 4),
    tmat('roof_dark', { rx: 8, ry: 2, color: 0x2a2228, bump: 0.05 }));
  roof1.position.y = 12.4; roof1.rotation.y = Math.PI / 4;
  const eave = tbox(36, 0.42, 26, 'roof_dark', { rx: 10, ry: 2, color: 0x241c22 });
  eave.position.y = 10.3;
  // 처마 끝 들림 (네 모서리)
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.6, 4), tmat('roof_dark', { rx: 2, ry: 1, color: 0x2a2228 }));
      tip.position.set(sx * 17.5, 11.6, sz * 12.5);
      tip.rotation.z = sx * -0.5; tip.rotation.x = sz * 0.4;
      g.add(tip);
    }
  }
  // 2층 지붕
  const upper = tbox(16, 3.0, 10, 'wood_dark', { rx: 4, ry: 2, color: 0x6a4a4a });
  upper.position.y = 14.6;
  const roof2 = new THREE.Mesh(new THREE.ConeGeometry(14.5, 5.6, 4),
    tmat('roof_dark', { rx: 6, ry: 2, color: 0x241c22, bump: 0.05 }));
  roof2.position.y = 18.0; roof2.rotation.y = Math.PI / 4;
  const ridge = tbox(21, 0.7, 1.1, 'wood_dark', { color: 0x1a1218 });
  ridge.position.y = 20.6;
  // 치미 (지붕 끝 장식)
  for (const sx of [-1, 1]) {
    const shibi = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.2, 4), tmat('stone', { color: 0xc9a45c, emissive: 0x6a4a20, emissiveIntensity: 0.4 }));
    shibi.position.set(sx * 10.2, 21.2, 0);
    shibi.rotation.z = sx * 0.5;
    g.add(shibi);
  }
  g.add(roof1, eave, upper, roof2, ridge);
  // 현판
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.5), signMat('무사관', { bg: '#1a1012', fg: '#f6e0a8', border: '#8f2a2a' }));
  plaque.position.set(0, 10.4, 13.2);
  g.add(plaque);
  // 문 앞 계단
  const steps = tbox(20, 0.55, 4.4, 'stone', { rx: 4, ry: 1, color: 0xa8a092 });
  steps.position.set(0, 1.35, 12.2);
  const steps2 = tbox(18, 0.5, 2.6, 'stone', { rx: 4, ry: 1, color: 0xb8b0a2 });
  steps2.position.set(0, 0.85, 14.4);
  g.add(steps, steps2);
  // 매달린 등롱
  for (const sx of [-9, 0, 9]) {
    const cord = tcyl(0.04, 0.04, 1.3, 'wood_dark', { color: 0x1a1010 }, 4);
    cord.position.set(sx, 9.9, 7.2);
    const paper = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10),
      tmat('shoji', { rx: 2, ry: 2, color: 0xffd8a8, emissive: 0xff9a50, emissiveIntensity: 1.0 }));
    paper.scale.y = 1.15;
    paper.position.set(sx, 9.0, 7.2);
    const glow = glowSprite(0xffb060, 3.2, 0.5);
    glow.position.set(sx, 9.0, 7.2);
    g.add(cord, paper, glow);
  }
  // 문 앞 사자상
  for (const side of [-1, 1]) {
    const lion = new THREE.Group();
    const plinth = tbox(1.8, 1.0, 2.2, 'stone', { rx: 2, ry: 1, color: 0x8a8478 });
    plinth.position.y = 0.5;
    const bodyL = tbox(1.3, 1.4, 1.8, 'stone_warm', { rx: 1, ry: 1, color: 0x9a9488 });
    bodyL.position.y = 1.7;
    const headL = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), tmat('stone_warm', { color: 0xa8a294, flat: true }));
    headL.position.set(0, 2.7, 0.55);
    const mane = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8, 1), tmat('stone_dark', { color: 0x6a6458, flat: true }));
    mane.position.set(0, 2.75, 0.2);
    mane.scale.set(1, 1, 0.7);
    lion.add(plinth, bodyL, mane, headL);
    lion.position.set(side * 12.5, 1.6, 13.6);
    lion.rotation.y = side * -0.3;
    g.add(lion);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 18;
  return g;
}

/* 겨울성 — 석조 성벽 · 룬 문 · 얼음 첨탑 · 배너 */
function winterCastle(x, z, scale = 1, gate = false) {
  const g = new THREE.Group();
  const baseH = 10, keepH = 26;
  const base = tbox(52 * scale, baseH, 30 * scale, 'stone', { rx: 10, ry: 3, color: 0xcddcea, bump: 0.06 });
  base.position.y = baseH / 2;
  const body = tbox(38 * scale, keepH * scale, 21 * scale, 'stone', { rx: 8, ry: 5, color: 0xe2eefa, bump: 0.05 });
  body.position.y = baseH + keepH * scale / 2;
  g.add(base, body);
  // 성벽 코니스
  for (let i = 0; i < 3; i++) {
    const corn = tbox((42 - i * 3) * scale, 0.7, (24 - i * 2) * scale, 'ice', { rx: 6, ry: 1, color: 0xd8ecfa });
    corn.position.y = baseH + (i + 1) * 6 * scale;
    g.add(corn);
  }
  // 창문 (발광 줄)
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.6, 0.3),
        tmat('rune', { rx: 1, ry: 1, color: 0x9fd8ff, emissive: 0x6fc0ff, emissiveIntensity: row === 3 ? 1.4 : 0.7 }));
      win.position.set(-13 + col * 8.7, baseH + 4 + row * 6.2, 10.7 * scale);
      g.add(win);
    }
  }
  // 지붕 — 뾰족한 얼음 지붕
  const roof = new THREE.Mesh(new THREE.ConeGeometry(27 * scale, 15 * scale, 4),
    tmat('roof_blue', { rx: 6, ry: 2, color: 0xa9d8f8, bump: 0.04 }));
  roof.position.y = baseH + keepH * scale + 6 * scale;
  roof.rotation.y = Math.PI / 4;
  const ridgeIce = new THREE.Mesh(new THREE.ConeGeometry(2.6 * scale, 9 * scale, 6),
    tmat('ice', { color: 0xdff4ff, emissive: 0x6fb8e0, emissiveIntensity: 0.3, transparent: true, opacity: 0.95 }));
  ridgeIce.position.y = baseH + keepH * scale + 16 * scale;
  g.add(roof, ridgeIce);
  // 네 모서리 탑
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tw = tcyl(3.4 * scale, 4.0 * scale, 32 * scale, 'stone', { rx: 3, ry: 6, color: 0xdceaf8, bump: 0.04 }, 8);
      tw.position.set(sx * 21 * scale, 16 * scale, sz * 12.5 * scale);
      const tr = new THREE.Mesh(new THREE.ConeGeometry(4.8 * scale, 9 * scale, 8),
        tmat('roof_blue', { rx: 3, ry: 2, color: 0xa9d8ff }));
      tr.position.set(sx * 21 * scale, 36 * scale, sz * 12.5 * scale);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.7 * scale, 5 * scale, 5),
        tmat('ice', { color: 0xd8f0ff, emissive: 0x6fb8e0, emissiveIntensity: 0.5, transparent: true, opacity: 0.95 }));
      spike.position.set(sx * 21 * scale, 42 * scale, sz * 12.5 * scale);
      // 배너
      const pole = tcyl(0.14 * scale, 0.16 * scale, 7, 'wood_dark', { color: 0x4a4a58 }, 5);
      pole.position.set(sx * 21 * scale + 3.0 * scale, 20 * scale, sz * 12.5 * scale);
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.8 * scale, 3.6 * scale),
        tmat('cloth_blue', { rx: 1, ry: 2, color: 0x6f9fc8, side: THREE.DoubleSide }));
      banner.position.set(sx * 21 * scale + 3.9 * scale, 19 * scale, sz * 12.5 * scale);
      g.add(tw, tr, spike, pole, banner);
    }
  }
  // 얼음 수정
  for (let i = 0; i < 8; i++) {
    const cx = -24 + i * 6.5;
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(R(1.0, 2.4) * scale, 0),
      tmat('ice', { color: 0xcfeaff, emissive: 0x6fc0e8, emissiveIntensity: 0.5, transparent: true, opacity: 0.92 }));
    shard.position.set(cx * scale, R(1, 3) * scale, 15.5 * scale);
    shard.rotation.z = R(-0.3, 0.3);
    g.add(shard);
  }
  if (gate) {
    // 거대한 룬 성문
    const hole = tbox(13 * scale, 17 * scale, 2.6, 'stone_dark', { color: 0x1a2634 });
    hole.position.set(0, 8.5 * scale, 10.4 * scale);
    const archRing = new THREE.Mesh(new THREE.TorusGeometry(6.6 * scale, 0.55 * scale, 8, 28, Math.PI),
      tmat('rune', { rx: 3, ry: 2, color: 0x9fe0ff, emissive: 0x6fc8ff, emissiveIntensity: 1.3 }));
    archRing.position.set(0, 9.0 * scale, 11.6 * scale);
    const bars = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const bar = tcyl(0.16 * scale, 0.16 * scale, 15 * scale, 'metal', { color: 0x8a98a8 }, 6);
      bar.position.set((-4.5 + i * 1.5) * scale, 7.5 * scale, 11.3 * scale);
      bars.add(bar);
    }
    const glow = glowSprite(0x8fd8ff, 16 * scale, 0.35);
    glow.position.set(0, 8 * scale, 12 * scale);
    const torches = [];
    for (const side of [-1, 1]) {
      const t = torch(side * 8.5 * scale, 13.0 * scale, 0x9fd8ff, 1.2 * scale);
      torches.push(t);
      g.add(t);
    }
    g.add(hole, archRing, bars, glow);
  }
  // 눈 얹힘
  const cap = tbox(52 * scale, 0.6, 30 * scale, 'snow', { rx: 8, ry: 2 });
  cap.position.y = baseH + 0.3;
  g.add(cap);
  g.position.set(x, 0, z);
  g.userData.collide = 22 * scale;
  return g;
}

function castleWall(x, z, a, w, h, d, color = 0xcfe2f0) {
  const g = new THREE.Group();
  const wall = tbox(w, h, d, 'stone', { rx: Math.max(2, Math.round(w / 3)), ry: Math.max(2, Math.round(h / 3)), color, bump: 0.06 });
  wall.position.y = h / 2;
  g.add(wall);
  // 흉벽 (merlon)
  const n = Math.max(2, Math.round(w / 2.6));
  for (let i = 0; i < n; i++) {
    const off = -w / 2 + (i + 0.5) * (w / n);
    const m = tbox(w / n * 0.55, h * 0.12, d * 0.9, 'stone', { rx: 1, ry: 1, color: new THREE.Color(color).multiplyScalar(0.92).getHex() });
    m.position.set(off, h + h * 0.06, 0);
    g.add(m);
  }
  // 눈 · 얼음 갓
  const snowCap = tbox(w * 1.01, h * 0.035, d * 1.02, 'snow', { rx: Math.max(2, Math.round(w / 3)), ry: 1 });
  snowCap.position.y = h + h * 0.02;
  g.add(snowCap);
  g.position.set(x, 0, z);
  g.rotation.y = -(a + Math.PI / 2);
  return g;
}

/* ══════════════════════════════════════════════════════════
   구역 생성
   ══════════════════════════════════════════════════════════ */
export function buildZone(zoneId, opts = {}) {
  const worldMode = !!opts.world;
  const group = new THREE.Group();
  const colliders = [];
  const portals = [];
  const ores = [];
  let ambient = null;
  let radius = 100;
  let groundColor = 0xa8dd8f;
  const zone = ZONE_BY_ID[zoneId] || ZONE_BY_ID.luna;

  const add = (obj) => {
    group.add(obj);
    if (obj.userData && obj.userData.collide) colliders.push({ x: obj.position.x, z: obj.position.z, r: obj.userData.collide });
    return obj;
  };
  const gates = opts.gates || GATES[zoneId] || [];
  GATE_CLEAR = gates;
  ROAD_CLEAR = gates;
  GRASS = [];
  FLOWERS = [];
  BUSHES = [];
  // 시작 카메라(스폰 뒤 13m)와 문 도착 지점이 나무·바위에 끼지 않도록 비워 둔다
  SPAWN_CLEAR = [
    { x: (zone.spawn || [0, 20])[0], z: (zone.spawn || [0, 20])[1] },
    { x: (zone.spawn || [0, 20])[0], z: (zone.spawn || [0, 20])[1] + 13 }
  ];
  for (const g of gates) {
    const len = Math.hypot(g.x, g.z) || 1;
    const ux = g.x / len, uz = g.z / len;
    SPAWN_CLEAR.push({ x: g.x - ux * 38, z: g.z - uz * 38 });
    SPAWN_CLEAR.push({ x: g.x - ux * 24.6, z: g.z - uz * 24.6 });
  }

  /* ── 루나마을: 중앙 섬 ───────────────────── */
  if (zoneId === 'luna') {
    radius = 42;
    group.add(water(worldMode ? 150 : 520, 0x2f8fc0, -0.24, { deep: true, tile: 30 }));
    add(ground(64, 'sand', { y: -0.05, tile: 4.5, color: 0xeadfc2 }));
    add(ground(57, 'cobble', { y: 0, tile: 3.2, color: 0xd8d4cc }));
    const plaza = ground(15, 'cobble', { y: 0.03, tile: 2.6, color: 0xeeeae2 });
    group.add(plaza);
    // 광장 경계 테두리
    const plazaRim = new THREE.Mesh(new THREE.RingGeometry(13, 13.6, 72), tmat('cobble', { rx: 16, ry: 16, color: 0xc9bda6 }));
    plazaRim.rotation.x = -Math.PI / 2; plazaRim.position.y = 0.04;
    group.add(plazaRim);
    add(fountain(0, 0, 1.2));
    // 스폰 지점 오른쪽 집 = 전당포 (시설 건물이 그 역할)
    add(house(-28, -6, 0.8, 0x9c5548, 0xd8cdb8, 1.2));
    add(house(28, -12, -0.8, 0x4f6076, 0xd8cdb8, 1.1));
    add(house(-12, 30, 0.4, 0x7a6a3f, 0xd8cdb8, 1.2));
    add(house(20, 30, -0.5, 0x5a4a5e, 0xd8cdb8, 1.1));
    add(house(-30, 18, 1.0, 0x6a5a4e, 0xd8cdb8, 1.0));
    add(campfire(-6, -8));
    for (const f of FACILITIES) {
      const len = Math.hypot(f.x, f.z) || 1;
      const nx = f.x / len, nz = f.z / len;
      const b = facilityBuilding(f.id, f.x + nx * 5.4, f.z + nz * 5.4, Math.atan2(-nx, -nz));
      b.userData.collide = 3.4;      // 카메라가 건물 안으로 파고들지 않게
      add(b);
    }
    // 남쪽 부두 (판자길)
    const pier = tbox(6, 0.28, 18, 'wood', { rx: 3, ry: 8, color: 0xa8825a });
    pier.position.set(0, 0.14, 50);
    group.add(pier);
    for (let i = 0; i < 6; i++) {
      const post = tcyl(0.18, 0.2, 1.8, 'bark', { rx: 1, ry: 2 }, 6);
      post.position.set(-3 + (i % 2) * 6, 0.9, 43 + Math.floor(i / 2) * 6);
      group.add(post);
    }
    for (const side of [-1, 1]) {
      const rope = tbox(0.08, 0.08, 17, 'cloth', { rx: 8, ry: 1, color: 0xd8c8a8 });
      rope.position.set(side * 2.9, 1.1, 50);
      group.add(rope);
    }
    // 용사 동상 — 루나마을의 전설
    const statue = new THREE.Group();
    const sp1 = tbox(4.4, 0.6, 4.4, 'stone', { rx: 3, ry: 1, color: 0xb8b2a4 });
    sp1.position.y = 0.3;
    const sp2 = tbox(3.4, 0.5, 3.4, 'marble', { rx: 3, ry: 1, color: 0xd8d2c4 });
    sp2.position.y = 0.8;
    const ped = tbox(2.6, 2.2, 2.6, 'stone', { rx: 2, ry: 2, color: 0xc8c2b2, bump: 0.04 });
    ped.position.y = 2.1;
    const hero = new THREE.Group();
    const hBody = tbox(1.1, 1.9, 0.7, 'stone', { color: 0xbfb8a8 });
    hBody.position.y = 1.0;
    const hCape = tbox(1.0, 1.7, 0.14, 'stone', { color: 0xa8a294 });
    hCape.position.set(0, 1.0, -0.45);
    const hHead = tbox(0.6, 0.66, 0.6, 'stone', { color: 0xcac2b0 });
    hHead.position.y = 2.25;
    const hArm = tbox(0.3, 1.2, 0.3, 'stone', { color: 0xb8b0a0 });
    hArm.position.set(0.72, 1.2, 0.1); hArm.rotation.z = -0.25;
    const hSword = tbox(0.14, 2.4, 0.05, 'stone', { color: 0xd8d2c2 });
    hSword.position.set(0.95, 1.55, 0.25); hSword.rotation.z = 0.18;
    hero.add(hBody, hCape, hHead, hArm, hSword);
    hero.position.y = 3.2;
    statue.add(sp1, sp2, ped, hero);
    const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.7), signMat('용사', { bg: '#2a2620', fg: '#efe0bc', border: '#8a8470', sub: '전설이 여기 잠들다' }));
    plaque.position.set(0, 1.5, 1.66);
    statue.add(plaque);
    statue.position.set(-11, 0, -13);
    statue.rotation.y = 0.5;
    add(statue);
    // 광장 주변 나무 울타리 · 벤치 · 우물
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2;
      if (Math.abs(((a + Math.PI) % (Math.PI * 2)) - Math.PI) < 0.35) continue;
      const x = Math.cos(a) * 18.5, z = Math.sin(a) * 18.5;
      if (gates.some((g) => Math.hypot(g.x - x, g.z - z) < 10)) continue;
      const post = tbox(0.14, 0.9, 0.14, 'wood', { rx: 1, ry: 1, color: 0x9a7a52 });
      post.position.set(x, 0.45, z);
      post.rotation.y = -a;
      group.add(post);
      if (i % 2 === 0) {
        const rail = tbox(0.1, 0.1, 2.6, 'wood', { rx: 1, ry: 2, color: 0x9a7a52 });
        rail.position.set(Math.cos(a + 0.12) * 18.5, 0.72, Math.sin(a + 0.12) * 18.5);
        rail.rotation.y = -(a + 0.12) + Math.PI / 2;
        group.add(rail);
      }
    }
    for (const [bx, bz, br] of [[9.5, 6.5, -0.6], [-9.5, 6.5, 0.6], [9.5, -7.5, 2.4]]) {
      const bench = new THREE.Group();
      const seat = tbox(2.6, 0.16, 0.7, 'wood', { rx: 2, ry: 1, color: 0xa88055 });
      seat.position.y = 0.52;
      for (const sx of [-1, 1]) {
        const leg = tbox(0.16, 0.5, 0.6, 'wood_dark', { color: 0x5a4228 });
        leg.position.set(sx * 1.0, 0.26, 0);
        bench.add(leg);
      }
      const back = tbox(2.6, 0.6, 0.12, 'wood', { rx: 2, ry: 1, color: 0xa88055 });
      back.position.set(0, 0.88, -0.3);
      bench.add(seat, back);
      bench.position.set(bx, 0, bz);
      bench.rotation.y = br;
      group.add(bench);
    }
    const boat = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 0.9, 4.2, 8, 1, false, 0, Math.PI), mat(0x8a6a45));
    hull.rotation.z = Math.PI / 2; hull.rotation.y = Math.PI / 2; hull.position.y = 0.4;
    const mast = cyl(0.08, 0.1, 3.2, 0x6a4a2a, 5); mast.position.y = 2.0;
    const sail = box(0.1, 2.2, 2.4, 0xfff4e0); sail.position.set(0, 2.2, 1.2);
    boat.add(hull, mast, sail);
    boat.position.set(8, -0.1, 52);
    group.add(boat);
    // 연못 + 폭포 지기
    const pond = water(6.5, 0xcff0ff, 0.02, { tile: 5 });
    pond.position.set(30, 0.02, 22);
    group.add(pond);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.3, 0.55), 0), tmat('stone', { color: 0xa8a294, flat: true }));
      stone.position.set(30 + Math.cos(a) * 6.2, 0.2, 22 + Math.sin(a) * 6.2);
      group.add(stone);
    }
    // 마을 바깥쪽 풀밭 띠 (제없알 루나마을처럼 돌바닥 둘레에 잔디)
    const lawn = new THREE.Mesh(new THREE.RingGeometry(30, 60, 64), tmat('grass_lush', { rx: 24, ry: 24, color: 0xe8f8d8 }));
    lawn.rotation.x = -Math.PI / 2; lawn.position.y = 0.005;
    group.add(lawn);
    scatter(group, 26, 34, 56, (x, z) => tree(x, z, R(1.2, 2.2), pick([0x5f9a4a, 0x74ad57])), { avoid: (x, z) => Math.hypot(x - 30, z - 22) < 8 });
    scatter(group, 34, 11, 54, (x, z) => flowerPatch(x, z, pick([0xffb7cd, 0xfff0b8, 0xbfe9ff, 0xd8c2ff, 0xffffff])));
    scatter(group, 26, 16, 50, (x, z) => bush(x, z, R(0.8, 1.6), pick([0x6fbf5a, 0x7fce66, 0x5fae4a])));
    for (const [x, z] of [[-6, -5], [6, -5], [-16, 0], [16, 0], [-5, 11], [5, 11], [0, -11]]) add(lantern(x, z));
    scatter(group, 12, 22, 52, (x, z) => rocks(x, z, R(0.8, 1.5), 0xb9b4a8));
    if (!worldMode) add(mountains(radius + 26, 0xa6d6a0, 1.1));
    ambient = { petal: petals(46, 0xffd0e0, 44, 16), fly: fireflies(50, 0xfff0a8, 40, 7) };
    groundColor = 0xa8dd8f;
  /* ── 고블린 마을 ─────────────────────────── */
  } else if (zoneId === 'goblin') {
    radius = 110;
    add(ground(worldMode ? radius + 16 : 320, 'grass_lush', { tile: 4.2, color: 0xe4ffd4 }));
    // 중앙 광장 겸 보스 자리
    const center = ground(16, 'path', { y: 0.02, tile: 2.6, color: 0xc9b088 });
    group.add(center);
    const centerRim = new THREE.Mesh(new THREE.RingGeometry(16, 16.5, 56), tmat('stone', { rx: 14, ry: 14, color: 0xa8a090 }));
    centerRim.rotation.x = -Math.PI / 2; centerRim.position.y = 0.03;
    group.add(centerRim);
    // 슬라임 굴 (서쪽 돌 지역)
    const stoneArea = ground(30, 'stone', { y: 0.03, tile: 3.4, color: 0xc8c4b4 });
    stoneArea.position.set(-70, 0.03, 26);
    group.add(stoneArea);
    for (let i = 0; i < 10; i++) {
      const a = R(0, Math.PI * 2), r = R(8, 28);
      add(rocks(-70 + Math.cos(a) * r, 26 + Math.sin(a) * r, R(1.2, 2.6), 0x8a8a82));
    }
    // 동쪽 호숫가 + 푸른 물로 이어지는 물길
    const shore = ground(40, 'sand', { y: -0.01, tile: 4, color: 0xead8ac });
    shore.position.set(76, -0.01, -6);
    group.add(shore);
    const lake = water(30, 0x6fcfd8, 0.02, { tile: 7 });
    lake.position.set(76, 0.02, -6);
    group.add(lake);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const reed = cyl(0.07, 0.1, R(1.6, 3.0), 0x6f9a52, 5);
      reed.position.set(70 + Math.cos(a) * 9, 0.8, -6 + Math.sin(a) * 9);
      group.add(reed);
      if (i % 2 === 0) {
        const pad = new THREE.Mesh(new THREE.CircleGeometry(R(0.5, 0.9), 9), colorMat(0x74b45a));
        pad.rotation.x = -Math.PI / 2; pad.position.set(70 + Math.cos(a + 0.5) * 12, 0.06, -6 + Math.sin(a + 0.5) * 12);
        group.add(pad);
      }
    }
    // 목책 울타리 — 고블린 마을 경계
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2;
      if (gates.some((g) => Math.abs(Math.atan2(Math.sin(a - Math.atan2(g.z, g.x)), Math.cos(a - Math.atan2(g.z, g.x)))) < 0.12)) continue;
      const x = Math.cos(a) * 88, z = Math.sin(a) * 88;
      const pole = tcyl(0.22, 0.28, R(3.0, 4.2), 'bark', { rx: 1, ry: 2 }, 6);
      pole.position.set(x, 1.8, z);
      pole.rotation.z = R(-0.08, 0.08);
      group.add(pole);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 6), tmat('bark', { color: 0x7a5a3a }));
      tip.position.set(x, 3.9, z);
      group.add(tip);
      if (i % 2 === 0) {
        const beam = tbox(0.14, 0.16, 6.9, 'wood', { rx: 1, ry: 3, color: 0x8a6a45 });
        beam.position.set(Math.cos(a) * 88.2, 2.2, Math.sin(a) * 88.2);
        beam.rotation.y = -a + Math.PI / 2;
        group.add(beam);
      }
    }
    // 오두막 6채 — 진흙벽 · 초가/이끼 지붕
    for (const [x, z] of [[-24, -40], [18, -46], [42, 18], [-44, 26], [10, 52], [-18, 58]]) {
      const hut = new THREE.Group();
      const base = tcyl(2.6, 2.9, 0.4, 'stone', { rx: 2, ry: 1, color: 0x9a9484 }, 9);
      base.position.y = 0.2;
      const b = tsph(2.4, 'plaster', { rx: 2, ry: 2, color: 0xcdb894 }, 10);
      b.scale.y = 0.85; b.position.y = 1.4;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 2.4, 9),
        tmat('leaf', { rx: 2, ry: 1.4, color: 0x83b06a, flat: true }));
      roof.position.y = 3.7;
      const roofTip = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 6), tmat('wood_dark', { color: 0x4a3a28 }));
      roofTip.position.y = 5.2;
      const door = tbox(0.9, 1.3, 0.18, 'wood', { rx: 1, ry: 2, color: 0x5a4028 });
      door.position.set(0, 0.9, 2.3);
      const frame = tbox(1.2, 1.5, 0.12, 'bark', { color: 0x6a5236 });
      frame.position.set(0, 0.95, 2.24);
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.4),
        tmat('cloth', { rx: 1, ry: 2, color: 0x8a3a3a, side: THREE.DoubleSide }));
      banner.position.set(1.6, 2.4, 2.2);
      const bannerPole = tcyl(0.05, 0.06, 2.6, 'wood_dark', { color: 0x4a3422 }, 4);
      bannerPole.position.set(1.6, 1.9, 2.2);
      hut.add(base, b, roof, roofTip, door, frame, banner, bannerPole);
      hut.position.set(x, 0, z);
      hut.userData.collide = 2.4;
      add(hut);
      add(campfire(x + 5, z + 2));
    }
    // 갑옷 고블린 토템 (중앙)
    const totem = new THREE.Group();
    const totemBase = tcyl(1.6, 2.0, 0.7, 'stone', { rx: 2, ry: 1, color: 0x8a8478 }, 8);
    totemBase.position.y = 0.35;
    const pole = tcyl(0.42, 0.55, 7, 'bark', { rx: 1, ry: 3 }, 7); pole.position.y = 3.9;
    const skull = tbox(2.0, 1.8, 1.5, 'stone', { rx: 1, ry: 1, color: 0xe0d8c0 }); skull.position.y = 7.8;
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.2, 5), tmat('stone', { color: 0xeee6cc }));
      horn.position.set(side * 1.15, 8.3, 0); horn.rotation.z = -side * 0.7;
      totem.add(horn);
    }
    for (const side of [-1, 1]) {
      const tusk = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 5), tmat('stone', { color: 0xfff6e0 }));
      tusk.position.set(side * 0.45, 7.4, 0.76);
      totem.add(tusk);
    }
    const totemGlow = glowSprite(0xff7a4a, 3.4, 0.35);
    totemGlow.position.y = 7.8;
    totem.add(totemBase, pole, skull, totemGlow);
    totem.position.set(0, 0, -8);
    totem.userData.collide = 1.8;
    add(totem);
    // 남쪽 루나마을 다리 (판자 + 난간)
    const bridgeDeck = tbox(9, 0.32, 16, 'wood', { rx: 6, ry: 8, color: 0xa8825a });
    bridgeDeck.position.set(0, 0.18, 94);
    group.add(bridgeDeck);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const post = tcyl(0.16, 0.2, 2.0, 'bark', { rx: 1, ry: 2 }, 5);
        post.position.set(side * 4.6, 1.0, 88 + i * 4.6);
        group.add(post);
        const lamp = glowSprite(0xffd08a, 1.1, 0.5);
        lamp.position.set(side * 4.6, 2.15, 88 + i * 4.6);
        group.add(lamp);
      }
      const rail = tbox(0.14, 0.14, 16, 'wood', { rx: 1, ry: 8, color: 0x8a6a45 });
      rail.position.set(side * 4.6, 1.9, 94);
      group.add(rail);
    }
    scatter(group, 76, 20, 106, (x, z) => tree(x, z, R(1.4, 2.8), pick([0x5f9a4a, 0x74ad57, 0x4f8a3f])), { center: [0, 88], clear: 18, avoid: (x, z) => Math.hypot(x - 76, z + 6) < 32 || Math.hypot(x + 70, z - 26) < 30 });
    scatter(group, 60, 12, 104, (x, z) => flowerPatch(x, z, pick([0xffb7cd, 0xfff0b8, 0xffffff, 0xc8b6ff])));
    scatter(group, 20, 16, 100, (x, z) => {
      const mush = new THREE.Group();
      const stem = cyl(0.14, 0.2, 0.6, 0xf3e6cc, 6); stem.position.y = 0.3;
      const cap = sph(0.5, pick([0xff9d9d, 0xffb7cd, 0xffe4a0]), {}, 10);
      cap.scale.y = 0.6; cap.position.y = 0.75;
      mush.add(stem, cap);
      mush.position.set(x, 0, z);
      return mush;
    });
    if (!worldMode) add(mountains(radius + 26, 0x92cc8b, 1.4));
    ambient = { petal: petals(70, 0xffe9b8, 110, 20), fly: fireflies(80, 0xfff7c0, 105, 8) };
    groundColor = 0x9ed98a;
  /* ── 푸른 색의 물 ────────────────────────── */
  } else if (zoneId === 'bluewater') {
    radius = 100;
    group.add(water(worldMode ? 168 : 520, 0x2f8fbc, -0.18, { deep: true, tile: 34 }));
    // 서쪽·동쪽 기슭
    for (const sx of [-1, 1]) {
      const shore = ground(38, 'sand', { y: 0.02, tile: 4, color: 0xeadcbc });
      shore.position.set(sx * 74, 0.02, 0);
      group.add(shore);
      const grass = ground(30, 'grass_lush', { y: 0.04, tile: 3.2 });
      grass.position.set(sx * 78, 0.04, 0);
      group.add(grass);
      for (let i = 0; i < 11; i++) {
        let x, z, tries = 0;
        do {
          const a = R(0, Math.PI * 2), r = R(10, 25);
          x = sx * 74 + Math.cos(a) * r; z = Math.sin(a) * r;
        } while ((Math.abs(z) < 20 || Math.hypot(x - sx * 82, z) < 18) && tries++ < 40);
        if (Math.abs(z) < 18) continue;
        add(tree(x, z, R(1.2, 2.0), pick([0x5f9a4a, 0x74ad57])));
      }
      // 기슭에서 다리로 이어지는 나무길
      const board = tbox(9, 0.22, 26, 'wood', { rx: 4, ry: 10, color: 0xa8825a });
      board.position.set(sx * 62, 0.12, 0);
      group.add(board);
      for (let i = 0; i < 6; i++) {
        const p = tcyl(0.14, 0.16, 1.4, 'bark', { rx: 1, ry: 1 }, 5);
        p.position.set(sx * 62 + (i % 2 ? 4.2 : -4.2), 0.6, -12 + Math.floor(i / 2) * 12);
        group.add(p);
      }
    }
    // 작은 섬
    const isl = ground(13, 'grass_lush', { y: 0.02, tile: 3 });
    group.add(isl);
    const islSand = ground(16, 'sand', { y: 0.0, tile: 4, color: 0xe6d6b0 });
    group.add(islSand);
    add(tree(0, 6, 2.0, 0x74ad57));
    add(rocks(-4, -2, 1.6, 0xb9b4a8));
    // 섬의 돌 제단 · 등롱
    const altar = new THREE.Group();
    const alt = tbox(2.2, 0.6, 2.2, 'stone', { rx: 2, ry: 1, color: 0xb8b2a4 });
    alt.position.y = 0.3;
    const alt2 = tbox(1.2, 0.9, 1.2, 'stone', { rx: 1, ry: 1, color: 0xd0c8b8 });
    alt2.position.y = 1.05;
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), tmat('rune', { color: 0xbfe9ff, emissive: 0x6fc8ff, emissiveIntensity: 1.2 }));
    orb.position.y = 1.7;
    altar.add(alt, alt2, orb);
    const altGlow = glowSprite(0xbfe9ff, 3.0, 0.5);
    altGlow.position.y = 1.7;
    altar.add(altGlow);
    altar.position.set(4, 0, -3);
    altar.userData.collide = 1.4;
    add(altar);
    // 긴 다리 (서 → 동) — 판자 · 난간 · 등
    for (let i = -10; i <= 10; i++) {
      const x = i * 4.6;
      const deck = tbox(4.7, 0.36, 7.5, 'wood', { rx: 3, ry: 5, color: i % 3 === 0 ? 0xa8804a : 0xc0a070 });
      deck.position.set(x, 0.36, 0);
      group.add(deck);
      if (i % 2 === 0) {
        for (const side of [-1, 1]) {
          const post = tcyl(0.18, 0.22, 2.4, 'bark', { rx: 1, ry: 2 }, 5);
          post.position.set(x, 1.0, side * 3.6);
          group.add(post);
          const cage = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.32, 0.26),
            tmat('shoji', { color: 0xffd8a0, emissive: 0xffb060, emissiveIntensity: 1.2 }));
          cage.position.set(x, 2.3, side * 3.6);
          const cap = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.2, 4), tmat('metal', { color: 0x4a4a52 }));
          cap.position.set(x, 2.56, side * 3.6);
          cap.rotation.y = Math.PI / 4;
          const halo = glowSprite(0xffc47a, 1.6, 0.5);
          halo.position.set(x, 2.3, side * 3.6);
          group.add(cage, cap, halo);
        }
      }
    }
    for (const side of [-1, 1]) {
      const rail = tbox(96, 0.16, 0.16, 'wood', { rx: 2, ry: 24, color: 0x8a6a45 });
      rail.position.set(0, 1.95, side * 3.6);
      group.add(rail);
    }
    // 수련잎과 물고기
    for (let i = 0; i < 40; i++) {
      const x = R(-80, 80), z = R(-70, 70);
      if (Math.abs(z) < 5 && Math.abs(x) < 50) continue;
      const pad = new THREE.Mesh(new THREE.CircleGeometry(R(0.8, 1.8), 8), mat(pick([0x7fc06a, 0x8fd17a]), { transparent: true, opacity: 0.9 }));
      pad.rotation.x = -Math.PI / 2; pad.position.set(x, 0.03, z);
      group.add(pad);
      if (i % 3 === 0) {
        const fish = sph(0.2, 0xffb27f, {}, 6);
        fish.position.set(x + R(-1, 1), 0.5, z + R(-1, 1));
        group.add(fish);
      }
    }
    if (!worldMode) add(mountains(radius + 26, 0x9fc8d8, 1.2));
    ambient = { petal: petals(60, 0xdff2ff, 95, 16, 0.18), fly: fireflies(60, 0xbff0ff, 90, 8) };
    groundColor = 0x6fb8c8;
  /* ── 지하 동굴 ───────────────────────────── */
  } else if (zoneId === 'cave') {
    radius = 112;
    add(ground(worldMode ? radius + 16 : 320, 'stone_dark', { tile: 5.0, color: 0xdfe6f2, bump: 0.07 }));
    // 입구 빛
    const lightShaft = new THREE.Mesh(new THREE.CylinderGeometry(7, 12, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false }));
    lightShaft.position.set(86, 20, 66);
    group.add(lightShaft);
    const entrance = ground(16, 'stone', { y: 0.02, tile: 3, color: 0xd8e0f0 });
    entrance.position.set(86, 0.02, 66);
    group.add(entrance);
    // 동굴 3구역을 나누는 바위 아치
    for (const [ax, az, ar] of [[-38, 0, 0.4], [34, -6, -0.5]]) {
      const arch = new THREE.Group();
      for (const side of [-1, 1]) {
        const pier = tcyl(1.8, 2.6, 11, 'stone_dark', { rx: 2, ry: 3, color: 0x8a99b4, bump: 0.06 }, 7);
        pier.position.set(side * 6.5, 5.5, 0);
        arch.add(pier);
      }
      const top = new THREE.Mesh(new THREE.TorusGeometry(6.6, 2.0, 6, 12, Math.PI), tmat('stone_dark', { rx: 2, ry: 2, color: 0x8a99b4 }));
      top.position.y = 10.6;
      arch.add(top);
      for (let i = 0; i < 4; i++) {
        const st = new THREE.Mesh(new THREE.ConeGeometry(0.4, R(1.4, 2.6), 5), tmat('stone_dark', { color: 0x9aa8c0 }));
        st.position.set(R(-4, 4), 12 + R(0, 1.6), 0);
        st.rotation.z = Math.PI;
        arch.add(st);
      }
      arch.position.set(ax, 0, az);
      arch.rotation.y = ar;
      group.add(arch);
    }
    // 종유석 · 석순 — 바닥과 천장
    scatter(group, 46, 20, 104, (x, z) => {
      const g = new THREE.Group();
      const h = R(1.2, 4.2);
      const st = new THREE.Mesh(new THREE.ConeGeometry(R(0.35, 0.9), h, 6), tmat('stone_dark', { rx: 1, ry: 2, color: 0x9aa8c2, flat: true }));
      st.position.y = h / 2;
      g.add(st);
      const top = new THREE.Mesh(new THREE.ConeGeometry(R(0.3, 0.8), h * 1.2, 6), tmat('stone_dark', { rx: 1, ry: 2, color: 0x8a98b2, flat: true }));
      top.position.y = 14 - h * 0.6;
      top.rotation.z = Math.PI;
      g.add(top);
      g.position.set(x, 0, z);
      return g;
    });
    scatter(group, 40, 16, 104, (x, z) => {
      const g = new THREE.Group();
      const n = 3 + Math.floor(R(0, 3));
      for (let i = 0; i < n; i++) {
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.4, 1.3), 0),
          tmat('ice', { rx: 1, ry: 2, color: pick([0x9fe8ff, 0xc8b6ff, 0xa8f0d8]), emissive: 0x4fa8d0, emissiveIntensity: 0.7, transparent: true, opacity: 0.95 }));
        c.position.set(R(-0.6, 0.6), R(0.3, 1.2), R(-0.6, 0.6));
        c.rotation.set(R(-0.3, 0.3), R(0, 3), R(-0.3, 0.3));
        g.add(c);
      }
      const glow = glowSprite(0x9fe8ff, 2.6, 0.4);
      glow.position.y = 0.9;
      g.add(glow);
      g.position.set(x, 0, z);
      return g;
    });
    for (const [x, z, r] of [[-30, 20, 12], [30, -30, 10], [6, 60, 8]]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 28),
        tmat('water', { rx: 3, ry: 3, type: 'phong', transparent: true, opacity: 0.8, color: 0x8fe0f8, emissive: 0x2f8aa8, emissiveIntensity: 0.45, shininess: 100 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.03, z);
      flow(pool.material, 0.01, 0.02);
      group.add(pool);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r + 0.2, 0.5, 5, 30), tmat('stone_dark', { color: 0x7a88a4 }));
      rim.rotation.x = Math.PI / 2; rim.position.set(x, 0.12, z);
      group.add(rim);
    }
    // 거대 석주
    for (const [x, z, s] of [[-56, -34, 2.6], [40, 24, 2.2], [-20, 62, 2.0], [62, -52, 2.8], [-74, 6, 2.1]]) {
      const col = tcyl(2.6 * s, 3.4 * s, 18 * s, 'stone_dark', { rx: 2, ry: 5, color: 0x8a99b4, bump: 0.05 }, 8);
      col.position.set(x, 9 * s, z);
      col.userData.collide = 3.2 * s;
      add(col);
      const cap = new THREE.Mesh(new THREE.DodecahedronGeometry(3.0 * s, 0), tmat('stone_dark', { color: 0x7a88a4, flat: true }));
      cap.position.set(x, 18.6 * s, z);
      cap.scale.y = 0.4;
      group.add(cap);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      add(torch(Math.cos(a) * 74, Math.sin(a) * 74, 0x9fe8ff, 1.2));
    }
    // 심층으로 이어지는 통로 표시
    const deep = new THREE.Mesh(new THREE.TorusGeometry(6, 1.6, 6, 12, Math.PI), mat(0x3a2a2a));
    deep.position.set(-92, 0, -72);
    deep.rotation.y = Math.PI / 2;
    group.add(deep);
    const deepGlow = sph(1.6, 0xff7a3a, { emissive: 0xff4a1a, emissiveIntensity: 1 }, 10);
    deepGlow.position.set(-92, 2.4, -70);
    group.add(deepGlow);
    // 광석 16개
    const spots = [[-70, -10], [-58, 46], [24, -62], [62, -8], [-20, -50], [10, 30], [46, 58], [-44, -74], [78, 40], [-84, -26], [0, 84], [66, -80], [-30, 10], [30, -6], [-8, -20], [50, 6]];
    spots.forEach(([x, z], i) => {
      const og = new THREE.Group();
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.3, 0), mat(0x6a7488));
      rock.position.y = 0.8; rock.scale.y = 0.85;
      const veinColor = i % 5 === 0 ? 0x9fe8ff : i % 3 === 0 ? 0xf5d67b : 0xcfd8e3;
      for (let k = 0; k < 4; k++) {
        const vein = box(0.16, 0.45, 0.16, veinColor, { emissive: veinColor, emissiveIntensity: 0.7 });
        vein.position.set(R(-0.6, 0.6), 0.8 + R(0, 0.6), R(-0.6, 0.6));
        vein.rotation.z = R(-0.5, 0.5);
        og.add(vein);
      }
      og.add(rock);
      og.position.set(x, 0, z);
      og.userData.ore = { idx: i, x, z };
      og.userData.dynamic = true;
      group.add(og);
      ores.push({ x, z, mesh: og, idx: i, mined: false, respawnT: 0 });
    });
    if (!worldMode) add(mountains(radius + 26, 0x8b98b2, 1.4));
    ambient = { fly: fireflies(90, 0x9fe8ff, 100, 12), petal: petals(40, 0xbfe9ff, 100, 18) };
    groundColor = 0x8e9cba;
  /* ── 고대 사막 ───────────────────────────── */
  } else if (zoneId === 'desert') {
    radius = 130;
    add(ground(worldMode ? radius + 16 : 360, 'sand', { tile: 6.0, color: 0xf6dcaa, bump: 0.05 }));
    // 거대 피라미드
    add(pyramid(20, -88, 50, 42));
    for (const [x, z, s] of [[-70, -50, 1.6], [62, -62, 1.2], [-96, 40, 1.4], [84, 44, 1.1]]) {
      add(pyramid(x, z, 16 * s, 12 * s));
    }
    // 오아시스
    const oasisShore = ground(20, 'path', { y: 0.01, tile: 3, color: 0xd8c49a });
    oasisShore.position.set(62, 0.02, 40);
    group.add(oasisShore);
    const oasisPond = water(15, 0x6fd8c8, 0.04, { tile: 6, deep: true });
    oasisPond.position.set(62, 0.04, 40);
    group.add(oasisPond);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const palm = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const seg = tcyl(0.17 + k * 0.01, 0.24, 1.3, 'bark', { rx: 1, ry: 1 },
          6);
        seg.position.set(Math.sin(k * 0.32) * 0.16 * (k + 1), 0.65 + k * 1.28, 0);
        palm.add(seg);
      }
      for (let k = 0; k < 8; k++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 3.0, 4),
          tmat('leaf', { rx: 1, ry: 2, color: pick([0x6fb85a, 0x7fc86a, 0x8fd67a]), flat: true }));
        leaf.position.set(Math.cos((k / 8) * 6.28) * 1.25, 6.6, Math.sin((k / 8) * 6.28) * 1.25);
        leaf.rotation.y = (k / 8) * 6.28;
        leaf.rotation.z = 0.9;
        palm.add(leaf);
      }
      for (let k = 0; k < 3; k++) {
        const nut = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), colorMat(0x9a6a30));
        nut.position.set(R(-0.3, 0.3), 6.3, R(-0.3, 0.3));
        palm.add(nut);
      }
      palm.position.set(62 + Math.cos(a) * 15, 0, 40 + Math.sin(a) * 15);
      palm.userData.collide = 0.6;
      add(palm);
    }
    // 모래 언덕 — 부드러운 곡면
    scatter(group, 22, 25, 120, (x, z) => {
      const g = new THREE.Group();
      const dune = new THREE.Mesh(new THREE.IcosahedronGeometry(R(10, 22), 2),
        tmat('sand', { rx: 4, ry: 4, color: 0xe8cf9e, flat: false, bump: 0.02 }));
      dune.scale.set(1, R(0.1, 0.2), R(0.6, 0.9));
      g.add(dune);
      g.position.set(x, 0.05, z);
      g.rotation.y = R(0, 3);
      return g;
    }, { avoid: (x, z) => Math.hypot(x - 20, z + 88) < 66 || (x < 0 && Math.abs(z) < 34) || (x > -30 && Math.abs(z + 34) < 30) });
    // 모래 물결과 잔돌 — 넓은 사막 바닥에 결을 준다
    for (let i = 0; i < 70; i++) {
      const a = R(0, Math.PI * 2), r = R(16, radius - 10);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.hypot(x - 20, z + 88) < 52) continue;
      const ripple = new THREE.Mesh(new THREE.CircleGeometry(R(2.4, 9), 12), tmat('sand', { rx: 3, ry: 3, color: 0xdcc188, transparent: true, opacity: 0.55 }));
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.set(x, 0.03, z);
      ripple.scale.y = R(0.3, 0.7);
      group.add(ripple);
    }
    scatter(group, 18, 20, radius - 12, (x, z) => rocks(x, z, R(0.8, 1.8), 0xb8a078));
    // 호숫가에서 피라미드로 이어지는 사막 길 (석재블록)
    const roadDir = new THREE.Vector2(110, -60);
    const roadLen = roadDir.length();
    const road = tbox(14, 0.08, roadLen, 'sandstone', { rx: 4, ry: 26, color: 0xd8b87a, bump: 0.03 });
    road.position.set(-55, 0.06, -30);
    road.rotation.y = Math.atan2(roadDir.x, roadDir.y);
    group.add(road);
    // 대상단 천막 숙소
    for (const [tx, tz, ts] of [[-52, 26, 1.2], [-58, 34, 0.9]]) {
      const tent = new THREE.Group();
      const canvas = new THREE.Mesh(new THREE.ConeGeometry(3.6 * ts, 3.2 * ts, 6),
        tmat('cloth', { rx: 2, ry: 2, color: 0xe8d4b0, side: THREE.DoubleSide }));
      canvas.position.y = 1.7 * ts;
      const poles = new THREE.Group();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p = tcyl(0.06, 0.08, 2.6 * ts, 'wood', { rx: 1, ry: 2, color: 0x8a6a45 }, 4);
        p.position.set(Math.cos(a) * 2.6 * ts, 1.2 * ts, Math.sin(a) * 2.6 * ts);
        poles.add(p);
      }
      const rug = tbox(3.2 * ts, 0.06, 2.4 * ts, 'cloth', { rx: 3, ry: 2, color: 0xb84a4a });
      rug.position.y = 0.04;
      tent.add(canvas, poles, rug);
      tent.position.set(tx, 0, tz);
      tent.userData.collide = 2.6 * ts;
      add(tent);
      add(campfire(tx + 5, tz + 3));
    }
    // 길잡이 오벨리스크 (상형문자 새김)
    for (const [x, z] of [[-70, 6], [-42, -14], [-14, -36]]) {
      const ob = new THREE.Group();
      const shaft = tbox(1.6, 9, 1.6, 'hieroglyph', { rx: 1, ry: 3, color: 0xe0c898 });
      shaft.position.y = 4.5;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.2, 4), tmat('stone', { color: 0xf0d898, emissive: 0x8a6a20, emissiveIntensity: 0.35 }));
      tip.position.y = 10.1; tip.rotation.y = Math.PI / 4;
      const plinth = tbox(2.2, 0.7, 2.2, 'sandstone', { color: 0xc9a86e });
      plinth.position.y = 0.35;
      ob.add(shaft, tip, plinth);
      ob.position.set(x, 0, z);
      ob.userData.collide = 1.3;
      add(ob);
    }
    // 유적 기둥
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const col = new THREE.Group();
      const base = tbox(2.2, 0.6, 2.2, 'sandstone', { color: 0xd8c197 }); base.position.y = 0.3;
      const shaft = tcyl(0.75, 0.9, 8.0, 'hieroglyph', { rx: 1, ry: 3, color: 0xe4cc9c }, 10); shaft.position.y = 4.3;
      const cap = tbox(2.0, 0.6, 2.0, 'sandstone', { color: 0xcbb488 }); cap.position.y = 8.4;
      col.add(base, shaft, cap);
      col.position.set(Math.cos(a) * 78, 0, Math.sin(a) * 78);
      col.userData.collide = 1.4;
      add(col);
    }
    // 서쪽 호숫가 (푸른 물로 이어짐)
    const shore = ground(28, 'sand', { y: 0.01, tile: 4, color: 0xd8d8c0 });
    shore.position.set(-116, 0.01, 0);
    group.add(shore);
    const shoreWater = water(14, 0x6fb8c8, 0.02, { tile: 6 });
    shoreWater.position.set(-122, 0.02, 0);
    group.add(shoreWater);
    if (!worldMode) add(mountains(radius + 28, 0xe4c99a, 1.4));
    ambient = { petal: petals(50, 0xfff0b8, 125, 18), fly: fireflies(40, 0xffffc0, 110, 5) };
    groundColor = 0xf3d8a4;
  /* ── 심층 용암 호수 ──────────────────────── */
  } else if (zoneId === 'lava') {
    radius = 112;
    add(ground(worldMode ? radius + 16 : 320, 'stone_dark', { tile: 5.0, color: 0xc8a898, bump: 0.07 }));
    // 큰 용암 호수 (흐르는 용암)
    for (const [x, z, r] of [[-30, -18, 34], [46, 26, 20], [-60, 46, 16], [20, -70, 14]]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r + 0.4, 0.9, 6, 42), tmat('stone_dark', { rx: 3, ry: 3, color: 0x3a3030 }));
      rim.rotation.x = Math.PI / 2; rim.position.set(x, 0.12, z);
      group.add(rim);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 44),
        tmat('lava', { rx: Math.max(2, Math.round(r / 6)), ry: Math.max(2, Math.round(r / 6)), type: 'phong', transparent: true, opacity: 0.97, emissive: 0xff5a1a, emissiveIntensity: 0.9, shininess: 30 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.05, z);
      flow(pool.material, 0.014, 0.008);
      group.add(pool);
      const glow = glowSprite(0xff6a2a, r * 1.5, 0.35);
      glow.position.set(x, r * 0.2, z);
      group.add(glow);
      for (let k = 0; k < 14; k++) {
        const ember = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.08, 0.2), 0),
          colorMat(0xffc07a, { emissive: 0xff6a2a, emissiveIntensity: 1.2 }));
        ember.position.set(x + R(-r * 0.7, r * 0.7), R(0.6, 3.4), z + R(-r * 0.7, r * 0.7));
        group.add(ember);
      }
    }
    // 북쪽 용암 폭포
    const fallBase = new THREE.Mesh(new THREE.BoxGeometry(14, 24, 2.0),
      tmat('lava', { rx: 3, ry: 6, type: 'phong', emissive: 0xff6a1a, emissiveIntensity: 1.0, transparent: true, opacity: 0.95 }));
    fallBase.position.set(0, 11, -98);
    flow(fallBase.material, 0, -0.22);
    group.add(fallBase);
    for (const side of [-1, 1]) {
      const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(9, 0), tmat('stone_dark', { color: 0x3a2a28, flat: true }));
      cliff.position.set(side * 12, 10, -99);
      cliff.scale.set(1.2, 2.0, 1);
      group.add(cliff);
    }
    const fallGlow = glowSprite(0xff7a2a, 26, 0.35);
    fallGlow.position.set(0, 10, -94);
    group.add(fallGlow);
    scatter(group, 60, 16, 106, (x, z) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(R(1.0, 2.8), 0), tmat('stone_dark', { rx: 1, ry: 1, color: pick([0x3a3234, 0x463c3e, 0x2e2628]), flat: true }));
      rock.position.set(x, R(0.2, 0.9), z);
      rock.scale.y = 0.8;
      rock.castShadow = true;
      return rock;
    });
    // 균열
    for (let i = 0; i < 12; i++) {
      const a = R(0, Math.PI * 2), r = R(30, 100);
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(R(6, 16), R(0.6, 1.4)),
        tmat('lava', { rx: 3, ry: 1, emissive: 0xff7a3a, emissiveIntensity: 1.2, color: 0xffa060, transparent: true, opacity: 0.9 }));
      crack.rotation.x = -Math.PI / 2;
      crack.rotation.z = R(0, 3);
      crack.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r);
      group.add(crack);
    }
    // 현무암 기둥
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.1;
      const h = R(4, 11);
      const col = tcyl(R(0.7, 1.3), R(0.9, 1.5), h, 'stone_dark', { rx: 1, ry: 3, color: 0x3a3032, flat: true }, 6);
      col.position.set(Math.cos(a) * 84, h / 2, Math.sin(a) * 84);
      group.add(col);
    }
    // 나락 구멍
    const hole = new THREE.Mesh(new THREE.CircleGeometry(9, 24), new THREE.MeshBasicMaterial({ color: 0x0a050c }));
    hole.rotation.x = -Math.PI / 2; hole.position.set(-88, 0.06, -44);
    group.add(hole);
    const rim2 = new THREE.Mesh(new THREE.TorusGeometry(9.4, 0.9, 6, 28), mat(0xf0e8ff, { emissive: 0xf0e0ff, emissiveIntensity: 0.9 }));
    rim2.rotation.x = -Math.PI / 2; rim2.position.set(-88, 0.2, -44);
    group.add(rim2);
    // 용암 굴길 (북쪽)
    const arch = new THREE.Mesh(new THREE.TorusGeometry(8, 2.2, 6, 14, Math.PI), mat(0x3a2a28));
    arch.position.set(0, 0, -96); arch.rotation.y = 0;
    group.add(arch);
    if (!worldMode) add(mountains(radius + 26, 0x8a5a4a, 1.4));
    ambient = { petal: petals(60, 0xffc2b0, 105, 20), fly: fireflies(80, 0xffd0a0, 100, 9) };
    groundColor = 0xb08a72;
  /* ── 홍월단 (80~120) ─────────────────────── */
  } else if (zoneId === 'hongwol') {
    radius = 110;
    add(ground(worldMode ? radius + 16 : 340, 'path', { tile: 4.6, color: 0xe8bcc4, bump: 0.03 }));
    // 붉은 벚꽃길 — 중앙 제단으로 이어지는 참배길
    const path = ground(16, 'path', { y: 0.02, tile: 2.8, color: 0xb08a86 });
    group.add(path);
    for (let i = 0; i < 14; i++) {
      const z = 78 - i * 10;
      const tile = tbox(10, 0.05, 1.2, 'stone_warm', { rx: 3, ry: 1, color: 0xc8a8a8 });
      tile.position.set(0, 0.05, z);
      group.add(tile);
    }
    // 낙화참 성배 제단
    const shrine = new THREE.Group();
    const base1 = tbox(12, 0.7, 12, 'stone_warm', { rx: 3, ry: 2, color: 0xb8a4a4 });
    base1.position.y = 0.35;
    const base2 = tbox(9, 0.6, 9, 'marble', { rx: 3, ry: 2, color: 0xd8caca });
    base2.position.y = 0.95;
    const base3 = tbox(6, 1.2, 6, 'stone_warm', { rx: 2, ry: 2, color: 0xa89090 });
    base3.position.y = 1.85;
    shrine.add(base1, base2, base3);
    const chalice = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.55, 1.5, 12), mat(0xffc2cc, { emissive: 0xff6080, emissiveIntensity: 0.7 }));
    cup.position.y = 1.0;
    const stem = cyl(0.16, 0.22, 1.0, 0xffd8e0, 8); stem.position.y = 0.2;
    const foot = cyl(0.7, 0.8, 0.16, 0xffd8e0, 12); foot.position.y = -0.28;
    chalice.add(cup, stem, foot);
    chalice.position.y = 3.1;
    shrine.add(chalice);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.11, 6, 32), mat(0xffe0e8, { emissive: 0xff7090, emissiveIntensity: 1.2 }));
    halo.rotation.x = -Math.PI / 2; halo.position.y = 3.0;
    shrine.add(halo);
    shrine.userData.collide = 7.5;
    shrine.position.set(0, 0, -56);
    add(shrine);
    // 사당 (일본식 본전)
    const hall = new THREE.Group();
    const floor = tbox(20, 0.6, 14, 'wood_dark', { rx: 4, ry: 2, color: 0x6a4a4a });
    floor.position.y = 0.3;
    const roofA = tbox(23, 0.8, 17, 'roof', { rx: 4, ry: 2, color: 0x4a2a32 });
    roofA.position.y = 6.4;
    const roofB = tbox(16, 0.7, 11, 'roof', { rx: 3, ry: 2, color: 0x3a2028 });
    roofB.position.y = 7.4;
    hall.add(floor, roofA, roofB);
    for (const [px, pz] of [[-8, -5], [8, -5], [-8, 5], [8, 5]]) {
      const pillar = cyl(0.55, 0.62, 6.2, 0x8a3a44, 8);
      pillar.position.set(px, 3.1, pz);
      hall.add(pillar);
    }
    hall.position.set(0, 0, -76);
    hall.rotation.y = 0;
    add(hall);
    // 붉은 벚나무 숲
    scatter(group, 34, 26, 100, (x, z) => tree(x, z, R(2.0, 3.0), pick([0xff9ab0, 0xe87a96, 0xffb8c8]), false), { avoid: (x, z) => Math.hypot(x, z + 60) < 22 || Math.abs(x) < 14 });
    scatter(group, 30, 16, 96, (x, z) => tree(x, z, R(1.2, 2.0), pick([0xff9ab0, 0xe87a96, 0xffb8c8])));
    scatter(group, 40, 12, 100, (x, z) => flowerPatch(x, z, pick([0xff9ab0, 0xffd0dc, 0xfff0f4])));
    scatter(group, 18, 30, 100, (x, z) => rocks(x, z, R(0.8, 1.8), 0x8a6a72));
    for (const [x, z] of [[-10, 30], [10, 30], [-10, -20], [10, -20], [-10, -44], [10, -44]]) {
      add(stoneLantern(x, z, 1.05));
    }
    add(mountains(radius + 26, 0x6a2a3a, 1.4));
    ambient = { petal: petals(180, 0xff9ab0, 108, 26, 0.26), fly: fireflies(40, 0xffd0a0, 90, 8) };
    groundColor = 0x7a4a54;
  /* ── ??? (2세계로 가는 봉인된 문) ─────────── */
  } else if (zoneId === 'gateway') {
    radius = 70;
    add(ground(worldMode ? radius + 16 : 260, 'stone_dark', { tile: 4.8, color: 0xc8d0e4, bump: 0.06 }));
    // 봉인문 — 거대한 문틀과 빛나는 봉인
    const frame = new THREE.Group();
    const l = tbox(3.2, 26, 4.4, 'stone', { rx: 2, ry: 4, color: 0x5a6480 });
    l.position.set(-9, 13, 0);
    const r2 = tbox(3.2, 26, 4.4, 'stone', { rx: 2, ry: 4, color: 0x5a6480 });
    r2.position.set(9, 13, 0);
    const top = tbox(24, 3.6, 5.0, 'stone', { rx: 3, ry: 2, color: 0x6a7490 });
    top.position.set(0, 26.5, 0);
    frame.add(l, r2, top);
    const seal = new THREE.Mesh(new THREE.PlaneGeometry(15, 24),
      tmat('rune', { rx: 4, ry: 4, color: 0xbfe0ff, emissive: 0x7fb8ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
    seal.position.set(0, 13, 0);
    frame.add(seal);
    frame.userData.collide = 12;
    frame.position.set(0, 0, -48);
    add(frame);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const pillar = cyl(1.4, 1.8, R(8, 16), 0x5a6480, 6);
      pillar.position.set(Math.cos(a) * 34, 6, Math.sin(a) * 34);
      group.add(pillar);
      if (i % 2 === 0) {
        const cry = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), mat(0xd8e8ff, { emissive: 0x8fc0ff, emissiveIntensity: 0.8 }));
        cry.position.set(Math.cos(a) * 34, 14, Math.sin(a) * 34);
        group.add(cry);
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      add(torch(Math.cos(a) * 20, Math.sin(a) * 20, 0x9fd0ff));
    }
    scatter(group, 26, 30, 66, (x, z) => rocks(x, z, R(1.0, 2.2), 0x7a8498));
    add(mountains(radius + 26, 0xc8d8f0, 1.2));
    ambient = { petal: petals(40, 0xdff0ff, 60, 18, 0.18), fly: fireflies(60, 0xbfe0ff, 58, 9) };
    groundColor = 0x8a94a8;
  /* ── 나락화 ──────────────────────────────── */
  } else if (zoneId === 'abyss') {
    radius = 100;
    add(ground(worldMode ? radius + 16 : 320, 'stone_abyss', { tile: 4.6, color: 0xd8c8e8, bump: 0.07 }));
    // 하얀 용암 균열
    for (let i = 0; i < 34; i++) {
      const a = R(0, Math.PI * 2), r = R(16, 96);
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(R(5, 16), R(0.8, 2.0)),
        tmat('rune', { rx: 2, ry: 1, color: 0xf0ecff, emissive: 0xd8d0ff, emissiveIntensity: 1.4, transparent: true, opacity: 0.9 }));
      crack.rotation.x = -Math.PI / 2;
      crack.rotation.z = R(0, 3);
      crack.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r);
      group.add(crack);
    }
    // 하얀 용암 폭포
    for (const [fx, fz, fw] of [[-52, -60, 9], [58, 30, 7]]) {
      const fall = new THREE.Mesh(new THREE.BoxGeometry(fw, 30, 1.6),
        tmat('rune', { rx: 2, ry: 6, emissive: 0xe8e0ff, emissiveIntensity: 1.1, transparent: true, opacity: 0.9 }));
      fall.position.set(fx, 14, fz);
      flow(fall.material, 0, -0.18);
      group.add(fall);
      const glow = glowSprite(0xd8d0ff, 18, 0.35);
      glow.position.set(fx, 10, fz + 2);
      group.add(glow);
    }
    // 떠 있는 암반 섬
    for (const [x, y, z, s] of [[-40, 24, 22, 5.0], [36, 30, -24, 6.0], [10, 20, 60, 3.6], [-64, 28, -10, 4.2]]) {
      const isle = new THREE.Group();
      const top = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), tmat('stone_abyss', { rx: 2, ry: 2, color: 0x4a3050, flat: true }));
      top.scale.set(1, 0.35, 1);
      const under = new THREE.Mesh(new THREE.ConeGeometry(s * 0.85, s * 1.5, 6), tmat('stone_abyss', { color: 0x3a2440, flat: true }));
      under.position.y = -s * 0.8;
      under.rotation.z = Math.PI;
      const glow = glowSprite(0xcfe8ff, s * 1.4, 0.3);
      glow.position.y = 0.2;
      isle.add(top, under, glow);
      isle.position.set(x, y, z);
      group.add(isle);
    }
    scatter(group, 50, 16, 96, (x, z) => {
      const h = R(8, 26);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(R(1.2, 3.0), h, 5), tmat('stone_abyss', { rx: 1, ry: 3, color: 0x4a3050, flat: true }));
      spike.position.set(x, h / 2 - 0.5, z);
      spike.rotation.z = R(-0.2, 0.2);
      return spike;
    });
    for (const [x, y, z, s] of [[-46, 16, -34, 4.0], [42, 22, 12, 5.0], [-18, 26, 48, 3.4], [56, 14, -52, 3.8]]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), tmat('stone_abyss', { rx: 2, ry: 2, color: 0x3a2440, flat: true }));
      rock.position.set(x, y, z);
      rock.scale.y = 0.6;
      group.add(rock);
      const glow = new THREE.PointLight(0xf0ecff, 0.9, 30, 2);
      glow.position.set(x, y + 2, z);
      group.add(glow);
    }
    const throne = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(11, 14, 3, 8), mat(0x2a1a30));
    base.position.y = 1.5;
    for (const side of [-1, 1]) {
      const horn = cone(2.0, 15, 0x4a1a2a, 5);
      horn.position.set(side * 6, 9, 0); horn.rotation.z = -side * 0.3;
      throne.add(horn);
    }
    const core = sph(2.2, 0xf0ecff, { emissive: 0xd8d0ff, emissiveIntensity: 1.3 }, 12);
    core.position.y = 5;
    throne.add(base, core);
    throne.position.set(0, 0, -46);
    throne.userData.collide = 9;
    add(throne);
    if (!worldMode) add(mountains(radius + 26, 0x2a1a2a, 1.4));
    ambient = { petal: petals(60, 0xf0ecff, 95, 20, 0.18), fly: fireflies(80, 0xffb0a0, 90, 10) };
    groundColor = 0x4a2a3a;
  /* ── 메이플 월드 ─────────────────────────── */
  } else if (zoneId === 'maple') {
    radius = 120;
    add(ground(worldMode ? radius + 16 : 340, 'grass_maple', { tile: 4.2, color: 0xf0f0d0, bump: 0.03 }));
    const path = tbox(16, 0.1, 220, 'path_cobble', { rx: 6, ry: 90, color: 0xd8ccb0 });
    path.position.set(0, 0.04, 0);
    group.add(path);
    for (const side of [-1, 1]) {
      const edge = tbox(0.4, 0.16, 220, 'stone_warm', { rx: 1, ry: 60, color: 0xa8a090 });
      edge.position.set(side * 8.1, 0.06, 0);
      group.add(edge);
    }
    // 거대 단풍나무
    add(giantMaple(34, 24, 2.4));
    add(giantMaple(-46, -18, 2.0));
    add(giantMaple(52, -66, 1.8));
    add(giantMaple(-30, 66, 1.7));
    scatter(group, 46, 18, 114, (x, z) => tree(x, z, R(1.8, 3.2), pick([0xd98fa6, 0xe3a8bb, 0xc97f98]), false), { clear: 10, avoid: (x, z) => Math.abs(x) < 10 });
    scatter(group, 50, 8, 110, (x, z) => flowerPatch(x, z, pick([0xffb7cd, 0xffffff, 0xffd6e4])));
    // 참배길 토리이 · 등롱
    for (const z of [-40, -78]) {
      const torii = new THREE.Group();
      for (const side of [-1, 1]) {
        const p1 = tcyl(0.5, 0.62, 11, 'vermillion', { rx: 2, ry: 4, color: 0xffffff }, 8);
        p1.position.set(side * 5.2, 5.5, 0);
        const base = tcyl(0.7, 0.85, 0.5, 'stone', { color: 0x8a8478 }, 8);
        base.position.set(side * 5.2, 0.25, 0);
        torii.add(p1, base);
      }
      const top = tbox(13, 0.7, 1.0, 'vermillion', { rx: 6, ry: 1, color: 0xffffff });
      top.position.y = 11.1;
      const top2 = tbox(11.4, 0.45, 0.7, 'vermillion', { rx: 6, ry: 1, color: 0xe8d0d0 });
      top2.position.y = 9.9;
      const plaque = tbox(1.6, 1.3, 0.18, 'wood_dark', { color: 0x2a1a18 });
      plaque.position.y = 10.2;
      const capL = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.2, 4), tmat('vermillion', { color: 0xffffff }));
      capL.position.set(-6.7, 11.6, 0); capL.rotation.z = -0.5;
      const capR = capL.clone(); capR.position.x = 6.7; capR.rotation.z = 0.5;
      torii.add(top, top2, plaque, capL, capR);
      torii.position.set(0, 0, z);
      group.add(torii);
    }
    for (let z = 92; z >= -96; z -= 18) {
      for (const side of [-1, 1]) add(stoneLantern(side * 7.4, z, 1.0));
    }
    const yard = ground(14, 'stone_warm', { y: 0.02, tile: 3, color: 0xd8c8b0 }); yard.position.set(44, 0.02, -12); group.add(yard);
    // 작은 사당
    const shrine = new THREE.Group();
    const shBase = tbox(5.2, 0.6, 4.2, 'stone', { rx: 2, ry: 1, color: 0xa8a090 }); shBase.position.y = 0.3;
    const shBody = tbox(4.4, 2.6, 3.4, 'wood_dark', { rx: 3, ry: 2, color: 0x6a4a52 }); shBody.position.y = 1.9;
    const shRoof = new THREE.Mesh(new THREE.ConeGeometry(3.9, 2.2, 4), tmat('roof_red', { rx: 3, ry: 1, color: 0x7a4a4a }));
    shRoof.position.y = 4.3; shRoof.rotation.y = Math.PI / 4;
    const shDoor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.8, 0.12), tmat('shoji', { color: 0xf6e4c0, emissive: 0xffb060, emissiveIntensity: 0.4 }));
    shDoor.position.set(0, 1.5, 1.76);
    const shGlow = glowSprite(0xffd090, 3.0, 0.4);
    shGlow.position.set(0, 1.6, 2.0);
    shrine.add(shBase, shBody, shRoof, shDoor, shGlow);
    shrine.position.set(44, 0, -12);
    shrine.userData.collide = 2.8;
    add(shrine);
    if (!worldMode) add(mountains(radius + 28, 0xbed3a6, 1.4));
    ambient = { petal: petals(160, 0xffc2d8, 118, 26, 0.26), fly: fireflies(50, 0xfff0c0, 100, 8) };
    groundColor = 0xc9dcae;
  /* ── 무사관 ──────────────────────────────── */
  } else if (zoneId === 'dojo') {
    radius = 110;
    add(ground(worldMode ? radius + 16 : 320, 'stone_warm', { tile: 4.4, color: 0xd8b8b0, bump: 0.05 }));
    const path = tbox(18, 0.1, 220, 'path', { rx: 5, ry: 80, color: 0xd8ccc0 });
    path.position.set(0, 0.07, 0);
    group.add(path);
    add(dojoHall(0, -74, 0));
    for (const side of [-1, 1]) {
      const wing = tbox(16, 5.4, 14, 'wood_dark', { rx: 4, ry: 2, color: 0x6a4a4e });
      wing.position.set(side * 30, 2.7, -60);
      wing.userData.collide = 8;
      add(wing);
      const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(13, 4.6, 4), tmat('roof_dark', { rx: 4, ry: 1.4, color: 0x241c22, bump: 0.04 }));
      wingRoof.position.set(side * 30, 8.0, -60);
      wingRoof.rotation.y = Math.PI / 4;
      group.add(wingRoof);
      const wingEave = tbox(18, 0.3, 16, 'roof_dark', { rx: 4, ry: 1, color: 0x1e161c });
      wingEave.position.set(side * 30, 5.7, -60);
      group.add(wingEave);
      for (const wz of [-66, -56]) {
        const paper = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.6, 0.12), tmat('shoji', { rx: 2, ry: 2, color: 0xf6e0b8, emissive: 0xffa860, emissiveIntensity: 0.5 }));
        paper.position.set(side * 30, 3.2, wz);
        group.add(paper);
      }
      const glow = new THREE.PointLight(0xff6a4a, 1.1, 26, 2);
      glow.position.set(side * 24, 5, -52);
      group.add(glow);
    }
    // 바닥 돌결
    for (let i = 0; i < 9; i++) {
      const z = 80 - i * 18;
      const tile = tbox(9.0, 0.04, 3.2, 'stone_warm', { rx: 4, ry: 2, color: 0xc8b8a8, transparent: true, opacity: 0.55 });
      tile.position.set(0, 0.13, z);
      group.add(tile);
    }
    // 참배길 토리이
    for (const z of [72, 44, 16, -12, -40]) {
      const torii = new THREE.Group();
      for (const side of [-1, 1]) {
        const p1 = tcyl(0.55, 0.7, 12, 'vermillion', { rx: 2, ry: 5, color: 0xffffff }, 8);
        p1.position.set(side * 6.4, 6, 0);
        const base = tcyl(0.85, 1.0, 0.6, 'stone', { color: 0x7a7468 }, 8);
        base.position.set(side * 6.4, 0.3, 0);
        torii.add(p1, base);
      }
      const top = tbox(15.5, 0.8, 1.0, 'vermillion', { rx: 8, ry: 1, color: 0xffffff });
      top.position.y = 12.1;
      const top2 = tbox(13.6, 0.5, 0.9, 'vermillion', { rx: 8, ry: 1, color: 0xe8d0d0 });
      top2.position.y = 10.8;
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 1.3), signMat('無', { bg: '#1a1012', fg: '#f2dca8', border: '#8f2a2a' }));
      plate.position.set(0, 11.4, 0.55);
      torii.add(top, top2, plate);
      torii.position.set(0, 0, z);
      group.add(torii);
    }
    for (let z = 80; z >= -60; z -= 20) {
      for (const side of [-1, 1]) add(stoneLantern(side * 11, z, 1.35));
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      const stone = box(1.4, R(2.2, 4.2), 0.7, 0x4a3a3a);
      stone.position.set(Math.cos(a) * 78, 1.2, Math.sin(a) * 78);
      stone.rotation.y = -a;
      group.add(stone);
    }
    scatter(group, 38, 16, 104, (x, z) => giantMaple(x, z, R(1.2, 1.8)), { avoid: (x, z) => Math.abs(x) < 14 || Math.hypot(x, z + 78) < 30 });
    for (const [x, z] of [[-10, 10], [10, 10], [-10, 36], [10, 36], [-14, -30], [14, -30]]) add(lantern(x, z, 0xff8a7a, 1.2));
    for (let i = 0; i < 14; i++) {
      const a = R(0, Math.PI * 2), r = R(14, 70);
      const blood = new THREE.Mesh(new THREE.CircleGeometry(R(1.0, 3.0), 10), mat(0x6a1018, { transparent: true, opacity: 0.75 }));
      blood.rotation.x = -Math.PI / 2; blood.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      group.add(blood);
    }
    // 대나무 숲
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + 0.1;
      const bamboo = new THREE.Group();
      for (let k = 0; k < 5; k++) {
        const st = tcyl(0.13, 0.17, R(8, 14), 'bamboo', { rx: 1, ry: 4, color: 0xc8e0a0 }, 6);
        st.position.set(R(-1.6, 1.6), 6, R(-1.6, 1.6));
        st.rotation.z = R(-0.06, 0.06);
        bamboo.add(st);
      }
      for (let k = 0; k < 7; k++) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.1, 3),
          tmat('leaf', { color: 0x8fbc62, flat: true, rx: 1, ry: 1 }));
        leaf.position.set(R(-1.8, 1.8), R(8, 12), R(-1.8, 1.8));
        leaf.rotation.z = R(0.6, 1.4);
        leaf.rotation.y = R(0, 3);
        bamboo.add(leaf);
      }
      bamboo.position.set(Math.cos(a) * 94, 0, Math.sin(a) * 94);
      group.add(bamboo);
    }
    if (!worldMode) add(mountains(radius + 26, 0x6a4a52, 1.4));
    ambient = { petal: petals(110, 0xff8a9a, 108, 22), fly: fireflies(60, 0xff9a6a, 100, 9) };
    groundColor = 0x7a5a52;
  /* ── 파라밤 빙하 ─────────────────────────── */
  } else if (zoneId === 'glacier') {
    radius = 120;
    add(ground(worldMode ? radius + 16 : 340, 'snow', { tile: 5.0, color: 0xf4fbff, bump: 0.02 }));
    const ice = new THREE.Mesh(new THREE.CircleGeometry(26, 40),
      tmat('ice', { rx: 5, ry: 5, type: 'phong', transparent: true, opacity: 0.92, color: 0xdff4ff, shininess: 110, specular: 0xffffff, bump: 0.03 }));
    ice.rotation.x = -Math.PI / 2; ice.position.set(-52, 0.03, 34);
    group.add(ice);
    const iceRim = new THREE.Mesh(new THREE.TorusGeometry(26.2, 0.7, 5, 44), tmat('snow', { color: 0xe8f4ff }));
    iceRim.rotation.x = Math.PI / 2; iceRim.position.set(-52, 0.15, 34);
    group.add(iceRim);
    scatter(group, 46, 16, 114, (x, z) => tree(x, z, R(1.6, 3.0), 0x8fbfa0, true), { avoid: (x, z) => Math.hypot(x + 52, z - 34) < 34 });
    scatter(group, 44, 18, 114, (x, z) => {
      const g = new THREE.Group();
      const n = 3 + Math.floor(R(0, 3));
      for (let i = 0; i < n; i++) {
        const cry = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.7, 2.2), 0),
          tmat('ice', { rx: 1, ry: 2, color: 0xbfe9ff, emissive: 0x6fb8e0, emissiveIntensity: 0.45, transparent: true, opacity: 0.94 }));
        cry.position.set(R(-0.7, 0.7), R(0.4, 1.4), R(-0.7, 0.7));
        cry.rotation.set(R(-0.2, 0.2), R(0, 3), R(-0.2, 0.2));
        g.add(cry);
      }
      g.position.set(x, 0, z);
      return g;
    });
    // 눈사람 — 목도리 · 팔 · 당근코
    for (const [x, z] of [[-12, 12], [14, 18], [-20, -14], [24, -6], [-4, 40], [30, 34]]) {
      const s = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.95, 2), tmat('snow', { rx: 2, ry: 2, color: 0xffffff })); b1.position.y = 0.95;
      const b2 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 2), tmat('snow', { rx: 2, ry: 2, color: 0xffffff })); b2.position.y = 2.2;
      const b3 = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 2), tmat('snow', { rx: 2, ry: 2, color: 0xffffff })); b3.position.y = 3.1;
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 6), colorMat(0xff8a3a));
      nose.rotation.x = Math.PI / 2; nose.position.set(0, 3.08, 0.55);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.13, 6, 16), tmat('cloth', { rx: 2, ry: 1, color: 0xc84a48 }));
      scarf.rotation.x = Math.PI / 2; scarf.position.y = 2.62;
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 1.2, 4), tmat('bark', { color: 0x6a4a30 }));
        arm.position.set(side * 0.85, 2.3, 0);
        arm.rotation.z = side * 1.15;
        s.add(arm);
      }
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.26, 10), tmat('cloth_blue', { color: 0x2a3a54 }));
      hat.position.y = 3.52;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 12), tmat('cloth_blue', { color: 0x2a3a54 }));
      brim.position.y = 3.38;
      s.add(b1, b2, b3, nose, scarf, hat, brim);
      s.position.set(x, 0, z);
      group.add(s);
    }
    // 이글루 · 텐트
    const igloo = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), tmat('snow', { rx: 3, ry: 2, color: 0xf8fcff }));
    const tunnel = tcyl(1.1, 1.2, 1.8, 'snow', { rx: 2, ry: 1, color: 0xf8fcff }, 12);
    tunnel.rotation.z = Math.PI / 2; tunnel.position.set(2.6, 1.0, 0);
    const door = new THREE.Mesh(new THREE.CircleGeometry(0.75, 14), new THREE.MeshBasicMaterial({ color: 0x1a2230 }));
    door.position.set(3.5, 1.0, 0); door.rotation.y = Math.PI / 2;
    igloo.add(dome, tunnel, door);
    igloo.position.set(46, 0, -30);
    igloo.userData.collide = 3.0;
    add(igloo);
    const tent = new THREE.Group();
    const canvas = new THREE.Mesh(new THREE.ConeGeometry(2.8, 3.4, 6), tmat('cloth', { rx: 2, ry: 2, color: 0xd8e0e8, side: THREE.DoubleSide }));
    canvas.position.y = 1.7;
    const pole = tcyl(0.06, 0.08, 3.2, 'wood', { color: 0x8a6a45 }, 4);
    pole.position.y = 1.6;
    tent.add(canvas, pole);
    tent.position.set(-24, 0, 44);
    tent.userData.collide = 2.2;
    add(tent);
    add(campfire(-10, 14));
    if (!worldMode) add(mountains(radius + 28, 0xdfeaf5, 1.4));
    ambient = { petal: petals(180, 0xffffff, 118, 26, 0.24), fly: fireflies(50, 0xbfe9ff, 100, 9) };
    groundColor = 0xeef6ff;
  /* ── 빙하의 일각지대 ─────────────────────── */
  } else if (zoneId === 'edge') {
    radius = 120;
    add(ground(worldMode ? radius + 16 : 340, 'snow', { tile: 5.2, color: 0xeef8ff, bump: 0.02 }));
    scatter(group, 42, 16, 114, (x, z) => {
      const g = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const h = R(8, 26);
        const spike = new THREE.Mesh(new THREE.ConeGeometry(R(1.2, 3.0), h, 5),
          tmat('ice', { rx: 1, ry: 3, color: 0xcfe8f7, transparent: true, opacity: 0.95, emissive: 0x6fb8e0, emissiveIntensity: 0.2 }));
        spike.position.set(R(-1.6, 1.6), h / 2 - 1, R(-1.6, 1.6));
        spike.rotation.z = R(-0.1, 0.1);
        g.add(spike);
      }
      g.position.set(x, 0, z);
      return g;
    });
    scatter(group, 40, 14, 112, (x, z) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(R(1.2, 3.2), 0), tmat('stone', { rx: 2, ry: 2, color: 0xb8ccdc, flat: true }));
      rock.position.set(x, R(0.3, 1.8), z);
      rock.scale.y = 1.2;
      return rock;
    });
    // 겨울성 성문 (거대)
    add(winterCastle(0, -96, 1.35, true));
    for (const side of [-1, 1]) {
      const wall = castleWall(side * 40, -96, Math.PI, 46, 20, 8, 0xd8e8f5);
      group.add(wall);
      const spire = cone(3.0, 12, 0xa9d8ff, 6);
      spire.position.set(side * 40, 26, -96);
      group.add(spire);
    }
    add(campfire(12, 20));
    if (!worldMode) add(mountains(radius + 28, 0xe8f2fa, 1.4));
    ambient = { petal: petals(200, 0xffffff, 118, 28, 0.24), fly: fireflies(40, 0xbfe9ff, 100, 8) };
    groundColor = 0xf2f8ff;
  /* ── 겨울성 1·2·3관문 ────────────────────── */
  } else if (zoneId === 'winter1' || zoneId === 'winter2' || zoneId === 'winter3') {
    const is3 = zoneId === 'winter3';
    const is2 = zoneId === 'winter2';
    radius = 105;
    add(ground(worldMode ? radius + 16 : 340, 'snow', { tile: 5.4, color: is3 ? 0xf4fbff : 0xeaf6ff, bump: 0.02 }));
    const courtyard = ground(72, 'ice', { y: 0.02, tile: 6, color: 0xe4f4ff });
    group.add(courtyard);
    const wallR = 92;
    const gateAngs = gates.map((g) => Math.atan2(g.z, g.x));
    const nearGateI = (a) => gateAngs.some((ga) => Math.abs(Math.atan2(Math.sin(a - ga), Math.cos(a - ga))) < 0.2);
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      if (worldMode && nearGateI(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      group.add(castleWall(x, z, a, 19, 22, 5, 0xbcd8ee));
      const trim = castleWall(x, z, a, 19.4, 1.4, 5.4, 0xa9c8dd);
      trim.position.y = 23;
      group.add(trim);
      if (i % 4 === 0) {
        const tower = cyl(3.0, 3.6, 30, 0xdfeefc, 8);
        tower.position.set(Math.cos(a) * wallR, 15, Math.sin(a) * wallR);
        group.add(tower);
        const roof = cone(4.2, 8, 0x9fc8e8, 8);
        roof.position.set(Math.cos(a) * wallR, 34, Math.sin(a) * wallR);
        group.add(roof);
      }
    }
    for (let i = 0; i < 30; i++) {
      const z = 74 - i * 5;
      const tile = tbox(22, 0.03, 0.55, 'ice', { rx: 6, ry: 1, color: i % 2 ? 0xcfe4f4 : 0xdfeffa });
      tile.position.set(0, 0.12, z);
      group.add(tile);
    }
    for (const rr of [[18, 18.8], [9, 9.5]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(rr[0], rr[1], 56),
        tmat('rune', { rx: 6, ry: 6, color: is3 ? 0xfff0a0 : 0x9fd8ff, emissive: is3 ? 0xffe070 : 0x6fc8ff, emissiveIntensity: 0.9, transparent: true, opacity: 0.8 }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04;
      group.add(ring);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const col = tcyl(1.3, 1.7, R(18, 26), 'ice', { rx: 2, ry: 4, color: 0xdff2ff, emissive: 0x6fb8e0, emissiveIntensity: 0.18, transparent: true, opacity: 0.96, bump: 0.03 }, 8);
      col.position.set(Math.cos(a) * 44, 12, Math.sin(a) * 44);
      col.userData.collide = 1.8;
      add(col);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), tmat('rune', { color: 0x8fd0f0, emissive: 0x4fa8d0, emissiveIntensity: 0.9 }));
      cap.position.set(Math.cos(a) * 44, 25, Math.sin(a) * 44);
      group.add(cap);
    }
    // 참배로 깃발과 얼음 기둥
    for (let z = 64; z >= -70; z -= 16) {
      for (const side of [-1, 1]) {
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6.5),
          tmat('cloth_blue', { rx: 1, ry: 3, color: is3 ? 0x9fd8ff : 0x6f9fc8, side: THREE.DoubleSide }));
        banner.position.set(side * 10, 3.4, z);
        group.add(banner);
        const pole = tcyl(0.1, 0.12, 7.5, 'metal', { color: 0xbfd8e8 }, 5);
        pole.position.set(side * 10, 3.7, z);
        const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), tmat('metal', { color: 0xd8ecff }));
        finial.position.set(side * 10, 7.6, z);
        group.add(pole, finial);
      }
    }
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      const z = 70 - Math.floor(i / 2) * 26;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4, 12, 5),
        tmat('ice', { rx: 1, ry: 3, color: 0xa8d8f0, transparent: true, opacity: 0.9, emissive: 0x6fb8e0, emissiveIntensity: 0.3 }));
      spire.position.set(side * 22, 6, z);
      group.add(spire);
      const base = tcyl(1.7, 2.2, 0.8, 'snow', { rx: 2, ry: 1, color: 0xe8f4ff }, 8);
      base.position.set(side * 22, 0.4, z);
      group.add(base);
    }
    if (zoneId === 'winter1') {
      // 1관문: 외성 문
      add(winterCastle(0, -70, 1.0, true));
      for (const side of [-1, 1]) {
        const wall = castleWall(side * 36, -70, Math.PI, 44, 30, 9, 0xbcd8ee);
        group.add(wall);
      }
    } else if (is2) {
      // 2관문: 긴 회랑과 파괴광선 기둥
      for (const [x, z] of [[-24, -10], [24, -10], [-30, 22], [30, 22], [-24, 52], [24, 52]]) {
        const p = cyl(1.6, 2.0, 34, 0xa8c8e8, 6);
        p.position.set(x, 17, z);
        p.userData.collide = 2.0;
        add(p);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 34, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
        beam.position.set(x, 17, z);
        group.add(beam);
      }
      add(winterCastle(0, -76, 0.95, false));
    } else {
      // 3관문: 왕좌
      const throne = new THREE.Group();
      const step = tbox(30, 2, 20, 'ice', { rx: 6, ry: 1, color: 0xcfe2f0, bump: 0.03 }); step.position.y = 1;
      const chair = tbox(14, 18, 10, 'stone', { rx: 4, ry: 4, color: 0xeaf6ff, bump: 0.04 }); chair.position.y = 11;
      const back = tbox(15, 20, 2, 'ice', { rx: 4, ry: 4, color: 0xd8ecfa }); back.position.set(0, 16, -5.5);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(6, 8, 6), tmat('ice', { color: 0x9fd8ff, emissive: 0x6fc8ff, emissiveIntensity: 0.5 })); crown.position.y = 26;
      const rune = new THREE.Mesh(new THREE.PlaneGeometry(7, 3), signMat('겨울성', { bg: '#0e1a26', fg: '#cfeaff', border: '#6fc8ff' }));
      rune.position.set(0, 14, 0.2);
      throne.add(step, chair, back, crown, rune);
      throne.position.set(0, 0, -68);
      throne.userData.collide = 12;
      add(throne);
      // 큐브 받침대
      const ped = tcyl(7, 8, 3, 'ice', { rx: 4, ry: 1, color: 0xbfe0f0 }, 10);
      ped.position.set(0, 1.5, -44);
      ped.userData.collide = 7;
      add(ped);
      const pedRing = new THREE.Mesh(new THREE.TorusGeometry(7.4, 0.16, 6, 40), tmat('rune', { rx: 4, ry: 1, color: 0xfff0a0, emissive: 0xffe070, emissiveIntensity: 1.1 }));
      pedRing.rotation.x = Math.PI / 2; pedRing.position.set(0, 3.0, -44);
      group.add(pedRing);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.8, 1.8), 0),
          tmat('ice', { color: 0xd8f0ff, emissive: 0x8fd0f0, emissiveIntensity: 0.7, transparent: true, opacity: 0.9 }));
        shard.position.set(Math.cos(a) * 26, R(8, 20), Math.sin(a) * 26);
        group.add(shard);
      }
    }
    add(campfire(-14, 20));
    if (!worldMode) add(mountains(radius + 26, 0xe4eef8, 1.3));
    ambient = { petal: petals(160, 0xffffff, 105, 24, 0.22), fly: fireflies(is3 ? 80 : 50, is3 ? 0xfff0a0 : 0xbfe9ff, 100, 10) };
    groundColor = 0xf2f8ff;
  }

  /* 덤불 */
  if (['luna', 'goblin', 'maple', 'glacier'].includes(zoneId)) {
    for (let i = 0; i < 90; i++) {
      const a = R(0, Math.PI * 2), r = R(14, radius - 4);
      const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
      if (GATE_CLEAR.some((g) => Math.hypot(bx - g.x, bz - g.z) < 16)) continue;
      if (SPAWN_CLEAR.some((g) => Math.hypot(bx - g.x, bz - g.z) < 7)) continue;
      BUSHES.push([bx, bz, zoneId === 'glacier' ? R(0.7, 1.2) : R(0.8, 1.6),
        zoneId === 'glacier' ? 0xdcecf5 : pick([0x7fc06a, 0x8fd17a, 0x6fbf6a])]);
    }
  }

  /* 먼 지평선 — 길(문) 위로는 세우지 않는다 */
  if (zoneId !== 'cave' && zoneId !== 'abyss' && zoneId !== 'bluewater' && !zoneId.startsWith('winter')) {
    const base = new THREE.Color(groundColor);
    const farCol = base.clone().multiplyScalar(0.82);
    const gateAngs = gates.map((g) => Math.atan2(g.z, g.x));
    for (let i = 0; i < 100; i++) {
      const a = R(0, Math.PI * 2), r = R(radius + 18, radius + 120);
      const near = gateAngs.some((ga) => Math.abs(Math.atan2(Math.sin(a - ga), Math.cos(a - ga))) < (worldMode ? 0.42 : 0.12));
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (near || gates.some((g) => Math.hypot(g.x - x, g.z - z) < 26)) continue;
      const b = sph(R(4, 10), farCol.getHex(), {}, 5);
      b.position.set(x, R(0.3, 1.8), z);
      b.scale.y = R(0.55, 0.95);
      group.add(b);
    }
  }

  /* 문 · 길 */
  for (const g of gates) {
    const col = {
      luna: 0xa8e6cf, goblin: 0x8fd17a, bluewater: 0x9fe0f0, cave: 0x9fe8ff, desert: 0xffe4a0,
      lava: 0xffb27f, maple: 0xffc2d4, dojo: 0xff8a9a, glacier: 0xbfe9ff, edge: 0xd8f0ff,
      winter1: 0xcfe8ff, winter2: 0xfff0a8, winter3: 0xfff6c0, abyss: 0xf0ecff
    }[g.to] || 0xa8e6cf;
    add(portal(g.x, g.z, col, g.label, Math.atan2(g.x, g.z), g.kind, worldMode));
    portals.push({ to: g.to, x: g.x, z: g.z, label: g.label, via: g.via, kind: g.kind });
    gateScenery(zoneId, g, group, radius);
    const len = Math.hypot(g.x, g.z);
    if (len > 12) {
      const roadCol = (zone.palette && zone.palette.path) || 0x9a8f78;
      const roadLen = Math.max(4, len - 10);
      const roadKind = zoneId === 'cave' || zoneId === 'lava' || zoneId === 'abyss' ? 'stone_dark'
        : zoneId === 'luna' ? 'cobble'
          : zoneId === 'desert' ? 'sand'
            : zoneId === 'glacier' || zoneId === 'edge' || zoneId.startsWith('winter') ? 'snow'
              : 'path';
      const roadW = zoneId === 'luna' ? 6 : 6;
      const road = new THREE.Mesh(new THREE.BoxGeometry(roadW, 0.06, roadLen),
        tmat(roadKind, { rx: 2, ry: Math.max(2, Math.round(roadLen / 5)), color: roadCol }));
      road.position.set(g.x / 2, 0.04, g.z / 2);
      road.rotation.y = Math.atan2(g.x, g.z);
      road.receiveShadow = true;
      group.add(road);
      // 길 가장자리 — 흙이 풀에 번지는 어두운 띠
      for (const side of [-1, 1]) {
        const verge = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.05, roadLen),
          tmat(roadKind, { rx: 1, ry: Math.max(2, Math.round(roadLen / 5)), color: new THREE.Color(roadCol).multiplyScalar(0.82).getHex() }));
        const ang = Math.atan2(g.x, g.z);
        verge.position.set(g.x / 2 + Math.cos(ang) * side * (roadW / 2), 0.035, g.z / 2 - Math.sin(ang) * side * (roadW / 2));
        verge.rotation.y = ang;
        group.add(verge);
      }
    }
  }

  groundDetail(zoneId, radius, group);
  perimeter(zoneId, radius, portals, group);

  /* 잔디 · 꽃 · 덤불 — 인스턴싱/포인트로 드로우콜 절약 */
  if (GRASS.length) {
    const blade = new THREE.ConeGeometry(0.07, 0.5, 3);
    const mat = tmat('leaf', { color: 0xffffff, flat: true, rx: 1, ry: 1 });
    const inst = new THREE.InstancedMesh(blade, mat, GRASS.length * 3);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    let k = 0;
    for (const [gx, gz, gs, gc] of GRASS) {
      for (let b = 0; b < 3; b++) {
        dummy.position.set(gx + R(-0.16, 0.16) * gs, R(0.14, 0.26) * gs, gz + R(-0.16, 0.16) * gs);
        dummy.rotation.set(R(-0.18, 0.18), R(0, 3), R(-0.18, 0.18));
        dummy.scale.setScalar(gs * R(0.7, 1.15));
        dummy.updateMatrix();
        inst.setMatrixAt(k, dummy.matrix);
        k++;
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }
  if (FLOWERS.length) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(FLOWERS.length * 3);
    const colArr = new Float32Array(FLOWERS.length * 3);
    const c = new THREE.Color();
    FLOWERS.forEach(([fx, fy, fz, fc], i) => {
      pos[i * 3] = fx; pos[i * 3 + 1] = fy; pos[i * 3 + 2] = fz;
      c.setHex(fc);
      colArr[i * 3] = c.r; colArr[i * 3 + 1] = c.g; colArr[i * 3 + 2] = c.b;
    });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.26, map: dotTexture(), vertexColors: true, transparent: true,
      opacity: 0.95, depthWrite: false, alphaTest: 0.02
    }));
    group.add(pts);
  }
  if (BUSHES.length) {
    const geo = new THREE.IcosahedronGeometry(0.62, 1);
    const mat = tmat('leaf', { color: 0xffffff, flat: true, rx: 2, ry: 2 });
    const inst = new THREE.InstancedMesh(geo, mat, BUSHES.length);
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    BUSHES.forEach(([bx, bz, bs, bc], i) => {
      dummy.position.set(bx, 0.34 * bs, bz);
      dummy.rotation.set(R(-0.2, 0.2), R(0, 3), R(-0.2, 0.2));
      dummy.scale.set(bs, bs * 0.78, bs);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    });
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    group.add(inst);
  }

  /* 하늘 · 햇빛 · 공기 */
  const pal = zone.palette || { sky: 0xbfe5ff, fog: 0xdcf1ff };
  const dark = ['cave', 'lava', 'abyss'].includes(zoneId);
  if (!worldMode) {
    group.add(skyDome(pal.sky, pal.fog, { radius: 248, band: dark ? 0.2 : 0.42, haze: dark ? 0.2 : 1 }));
    if (!dark) {
      const sunGlow = glowSprite(0xfff4d8, 90, 0.28);
      sunGlow.position.set(120, 130, -150);
      group.add(sunGlow);
    }
  }
  // 문(포탈) 링 · 파편 등록
  for (const obj of group.children) {
    if (obj.userData && obj.userData.portal) PORTAL_FX.push(obj);
  }

  if (worldMode) mergeStaticGroup(group);

  group.userData.colliders = colliders;
  group.userData.spawnRadius = radius - 8;
  group.userData.portals = portals;
  group.userData.radius = radius;
  group.userData.groundColor = groundColor;
  return { group, colliders, portals, ambient, radius, spawnRadius: radius - 8, ores };
}

function gateScenery(zoneId, g, group, radius) {
  const a = Math.atan2(g.x, g.z);
  const dx = Math.sin(a), dz = Math.cos(a);
  const px = Math.cos(a), pz = -Math.sin(a);
  if (g.kind === 'bridge') {
    // 다리는 문 바깥(맵 밖)으로만 뻗는다 — 안쪽 도착 카메라를 가리지 않게
    const deck = box(8.0, 0.26, 20, 0xb08a5a);
    deck.position.set(g.x + dx * 9, 0.16, g.z + dz * 9);
    deck.rotation.y = a;
    group.add(deck);
    for (const side of [-1, 1]) {
      for (let i = 0; i <= 4; i++) {
        const post = cyl(0.14, 0.18, 1.6, 0x8a6a45, 5);
        post.position.set(g.x + dx * (2 + i * 4) + px * side * 4, 0.9, g.z + dz * (2 + i * 4) + pz * side * 4);
        group.add(post);
      }
      const rail = box(0.16, 0.16, 19, 0x8a6a45);
      rail.position.set(g.x + dx * 9 + px * side * 4, 1.7, g.z + dz * 9 + pz * side * 4);
      rail.rotation.y = a;
      group.add(rail);
    }
  } else if (g.kind === 'cave') {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(7.5, 2.6, 6, 14, Math.PI), mat(0x4a5468));
    arch.position.set(g.x - dx * 3, 0, g.z - dz * 3);
    arch.rotation.y = a + Math.PI / 2;
    group.add(arch);
    for (const side of [-1, 1]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 0), mat(0x5a6274));
      rock.position.set(g.x - dx * 3 + px * side * 10, 1.4, g.z - dz * 3 + pz * side * 10);
      rock.scale.y = 1.3;
      group.add(rock);
    }
  } else if (g.kind === 'canyon') {
    for (const side of [-1, 1]) {
      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(4.6, 0), mat(0xc9a86e));
      c1.position.set(g.x + px * side * 9, 2.2, g.z + pz * side * 9);
      c1.scale.set(1, 1.8, 1);
      group.add(c1);
    }
  } else if (g.kind === 'snow') {
    for (const side of [-1, 1]) {
      const snow = cone(2.4, 7, 0xe8f4ff, 6);
      snow.position.set(g.x + px * side * 8, 3.4, g.z + pz * side * 8);
      group.add(snow);
    }
    const arch = box(12, 2.0, 1.6, 0xd8ecfa);
    arch.position.set(g.x, 7.4, g.z);
    arch.rotation.y = -(a + Math.PI / 2);
    group.add(arch);
  }
}

function groundDetail(zoneId, radius, group) {
  const tuft = (x, z, s = 1, col = 0x6fae4e) => {
    GRASS.push([x, z, s, col]);
    return new THREE.Group();
  };
  if (zoneId === 'luna') {
    for (let i = 1; i <= 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(5.4 * i, 5.54 * i, 56),
        tmat('cobble', { rx: 4 * i, ry: 4 * i, color: 0xcac0aa, transparent: true, opacity: 0.75 }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.035;
      group.add(ring);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const path = tbox(3.6, 0.06, 20, 'cobble', { rx: 2, ry: 8, color: 0xcfc4ac });
      path.position.set(Math.cos(a) * 20, 0.035, Math.sin(a) * 20);
      path.rotation.y = -(a + Math.PI / 2);
      group.add(path);
    }
    for (let i = 0; i < 120; i++) {
      const a = R(0, Math.PI * 2), r = R(15, 52);
      if (Math.hypot(Math.cos(a) * r, Math.sin(a) * r) < 14) continue;
      group.add(tuft(Math.cos(a) * r, Math.sin(a) * r, R(0.6, 1.1), 0x7fbe5a));
    }
    for (let i = 0; i < 24; i++) {
      const a = R(0, Math.PI * 2), r = R(24, 50);
      group.add(flowerPatch(Math.cos(a) * r, Math.sin(a) * r, pick([0xffb7cd, 0xfff0b8, 0xbfe9ff, 0xd8c2ff]), 6));
    }
    for (let i = 0; i < 16; i++) {
      const a = R(0, Math.PI * 2), r = R(14, 24);
      const bed = tbox(R(1.2, 1.8), 0.4, 0.55, 'wood', { rx: 2, ry: 1, color: 0xb08858 });
      bed.position.set(Math.cos(a) * r, 0.2, Math.sin(a) * r);
      bed.rotation.y = -a;
      group.add(bed);
      group.add(flowerPatch(Math.cos(a) * r, Math.sin(a) * r, pick([0xffb7cd, 0xfff0b8, 0xbfe9ff, 0xd8c2ff]), 7));
    }
  } else if (zoneId === 'goblin' || zoneId === 'maple') {
    for (let i = 0; i < 30; i++) {
      const a = R(0, Math.PI * 2), r = R(12, radius - 8);
      const patch = new THREE.Mesh(new THREE.CircleGeometry(R(2.0, 6.0), 12),
        tmat('grass', { rx: 3, ry: 3, color: zoneId === 'maple' ? 0xd8e0a8 : 0xb8d8a0, transparent: true, opacity: 0.55 }));
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      group.add(patch);
    }
    for (let i = 0; i < 130; i++) {
      const a = R(0, Math.PI * 2), r = R(9, radius - 6);
      group.add(tuft(Math.cos(a) * r, Math.sin(a) * r, R(0.7, 1.3), zoneId === 'maple' ? 0x94b060 : 0x7fbe5a));
    }
    for (let i = 0; i < 26; i++) {
      const a = R(0, Math.PI * 2), r = R(10, radius - 10);
      group.add(flowerPatch(Math.cos(a) * r, Math.sin(a) * r,
        pick(zoneId === 'maple' ? [0xffc2d8, 0xfff0b8, 0xf3bcce] : [0xfff0b8, 0xbfe9ff, 0xffb7cd]), 8));
    }
  } else if (zoneId === 'cave') {
    for (let i = 0; i < 40; i++) {
      const a = R(0, Math.PI * 2), r = R(18, radius - 6);
      const slab = new THREE.Mesh(new THREE.CircleGeometry(R(1.6, 3.6), 7),
        tmat('stone', { rx: 2, ry: 2, color: pick([0x9aa8c0, 0xa8b4c8, 0x8a98b0]) }));
      slab.rotation.x = -Math.PI / 2;
      slab.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      group.add(slab);
    }
    for (let i = 0; i < 26; i++) {
      const a = R(0, Math.PI * 2), r = R(16, radius - 8);
      const peb = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.15, 0.4), 0), tmat('stone_dark', { color: 0x8a98b2, flat: true }));
      peb.position.set(Math.cos(a) * r, 0.1, Math.sin(a) * r);
      group.add(peb);
    }
  } else if (zoneId === 'desert') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const stone = tbox(10, 0.08, 4.0, 'sandstone', { rx: 2, ry: 3, color: 0xd0b88a });
      stone.position.set(Math.cos(a) * 60, 0.04, Math.sin(a) * 60);
      stone.rotation.y = -(a + Math.PI / 2);
      group.add(stone);
    }
    for (let i = 0; i < 30; i++) {
      const a = R(0, Math.PI * 2), r = R(20, radius - 10);
      const dead = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const tw = tcyl(0.03, 0.06, R(0.4, 0.9), 'bark', { color: 0x9a7a52 }, 4);
        tw.position.set(R(-0.2, 0.2), 0.3, R(-0.2, 0.2));
        tw.rotation.z = R(-0.5, 0.5);
        dead.add(tw);
      }
      dead.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      group.add(dead);
    }
  } else if (zoneId === 'lava' || zoneId === 'abyss') {
    for (let i = 0; i < 36; i++) {
      const a = R(0, Math.PI * 2), r = R(10, radius - 6);
      const slab = new THREE.Mesh(new THREE.CircleGeometry(R(1.2, 3.0), 6),
        tmat('stone_dark', { rx: 2, ry: 2, color: zoneId === 'abyss' ? pick([0x5a3a60, 0x4a2e50, 0x3e2644]) : pick([0x4a3a3c, 0x564648, 0x3a2e30]) }));
      slab.rotation.x = -Math.PI / 2;
      slab.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      group.add(slab);
    }
  } else if (zoneId === 'glacier' || zoneId === 'edge' || zoneId.startsWith('winter')) {
    for (let i = 0; i < 24; i++) {
      const a = R(0, Math.PI * 2), r = R(12, radius - 8);
      const ice = new THREE.Mesh(new THREE.CircleGeometry(R(2.4, 7), 10),
        tmat('ice', { rx: 3, ry: 3, type: 'phong', transparent: true, opacity: 0.7, color: 0xdff4ff, shininess: 100 }));
      ice.rotation.x = -Math.PI / 2;
      ice.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      group.add(ice);
    }
    for (let i = 0; i < 40; i++) {
      const a = R(0, Math.PI * 2), r = R(14, radius - 6);
      const snowMound = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.6, 1.8), 1), tmat('snow', { rx: 2, ry: 2, color: 0xf8fcff }));
      snowMound.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r);
      snowMound.scale.y = R(0.2, 0.4);
      group.add(snowMound);
    }
  }
}

function perimeter(zoneId, radius, portals, group) {
  const wallR = radius + 5;
  const gatesAng = (portals || []).map((p) => Math.atan2(p.z, p.x));
  const nearGate = (a) => gatesAng.some((ga) => Math.abs(Math.atan2(Math.sin(a - ga), Math.cos(a - ga))) < 0.16);
  const N = 40;

  if (zoneId === 'luna') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      group.add(castleWall(x, z, a, 8.0, 5.0, 1.6, 0x9d9584));
      if (i % 2 === 0) {
        const merlon = castleWall(x, z, a, 1.8, 1.2, 1.8, 0x8d8879);
        merlon.position.y = 5.6;
        group.add(merlon);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const tw = cyl(2.6, 3.0, 11, 0x9a9488, 10);
      tw.position.set(Math.cos(a) * wallR, 5.5, Math.sin(a) * wallR);
      group.add(tw);
      const roof = cone(3.4, 3.0, 0x6a4a3a, 8);
      roof.position.set(Math.cos(a) * wallR, 12.5, Math.sin(a) * wallR);
      group.add(roof);
    }
  } else if (zoneId === 'goblin' || zoneId === 'maple') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * (wallR + R(-2, 4)), z = Math.sin(a) * (wallR + R(-2, 4));
      group.add(tree(x, z, R(3.4, 5.0), zoneId === 'maple' ? pick([0xc97f98, 0xd98fa6]) : 0x4f8a3f, false));
      if (i % 4 === 0) {
        const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(R(7, 12), 0), mat(0x5f6a58));
        cliff.position.set(x, R(2, 5), z);
        cliff.scale.y = 1.4;
        group.add(cliff);
      }
    }
  } else if (zoneId === 'bluewater') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * (wallR + 10), z = Math.sin(a) * (wallR + 10);
      const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(R(8, 16), 0), mat(0x7a9a88));
      cliff.position.set(x, R(2, 6), z);
      cliff.scale.y = 1.2;
      group.add(cliff);
      for (let k = 0; k < 2; k++) {
        const reed = cyl(0.12, 0.16, R(2.4, 4.6), 0x6f9a52, 5);
        reed.position.set(x + R(-4, 4), 1.4, z + R(-4, 4));
        group.add(reed);
      }
    }
  } else if (zoneId === 'cave' || zoneId === 'abyss') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      const h = R(22, 40);
      const col = cyl(R(7, 12), R(8, 14), h, zoneId === 'abyss' ? pick([0x2a1a2e, 0x34203a]) : pick([0x4f5a72, 0x58637c, 0x46506a]), 6);
      col.position.set(x, h / 2 - 3, z);
      group.add(col);
      if (i % 3 === 0) {
        const cry = new THREE.Mesh(new THREE.OctahedronGeometry(R(2.0, 4.0), 0), mat(zoneId === 'abyss' ? 0xf0ecff : 0x6fc8e8, { emissive: zoneId === 'abyss' ? 0xd8d0ff : 0x2f8ab0, emissiveIntensity: 0.5 }));
        cry.position.set(x * 0.96, R(2, 7), z * 0.96);
        group.add(cry);
      }
    }
  } else if (zoneId === 'desert') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * (wallR + R(0, 10)), z = Math.sin(a) * (wallR + R(0, 10));
      const dune = sph(R(24, 44), 0xe0c48f, {}, 10);
      dune.scale.y = R(0.28, 0.5);
      dune.position.set(x, -1, z);
      group.add(dune);
    }
  } else if (zoneId === 'lava') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      const h = R(14, 28);
      const cliff = cyl(R(8, 13), R(10, 15), h, pick([0x2e2a2c, 0x3a3336, 0x272326]), 6);
      cliff.position.set(x, h / 2 - 2, z);
      group.add(cliff);
      if (i % 5 === 0) {
        const lava = box(2.0, h * 0.7, 1.0, 0xff7a3a);
        lava.material = new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.85 });
        lava.position.set(x * 0.97, h * 0.35, z * 0.97);
        group.add(lava);
      }
    }
  } else if (zoneId === 'dojo') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      group.add(castleWall(x, z, a, 12, 5.0, 1.6, 0x6a4a52));
      const trim = castleWall(x, z, a, 12.4, 1.0, 2.0, 0x3a2a32);
      trim.position.y = 5.0;
      group.add(trim);
    }
  } else if (zoneId === 'glacier' || zoneId === 'edge') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      const h = R(12, 30);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(R(3, 6), h, 5), mat(0xd8ecf8));
      spike.position.set(x, h / 2 - 0.5, z);
      group.add(spike);
    }
  } else if (zoneId.startsWith('winter')) {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      const wall = castleWall(x, z, a, 19, 20, 5, 0xbcd8ee);
      group.add(wall);
      const trim = castleWall(x, z, a, 19.4, 1.4, 5.4, 0xa9c8dd);
      trim.position.y = 21;
      group.add(trim);
    }
  } else if (zoneId === 'hongwol') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * (wallR + R(-2, 6)), z = Math.sin(a) * (wallR + R(-2, 6));
      group.add(tree(x, z, R(3.0, 4.6), pick([0xff9ab0, 0xe87a96]), false));
      if (i % 3 === 0) {
        const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(R(4, 7), 0), mat(0x8a5a60));
        cliff.position.set(x, R(0.5, 2), z);
        cliff.scale.y = 0.8;
        group.add(cliff);
      }
    }
  } else if (zoneId === 'gateway') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      const h = R(16, 34);
      const col = cyl(R(4, 7), R(5, 8), h, pick([0x5a6480, 0x4a5470, 0x6a7490]), 6);
      col.position.set(x, h / 2 - 2, z);
      group.add(col);
    }
  }
}

export function makeClouds() {
  const g = new THREE.Group();
  // 하늘돔(반지름 248) 안쪽에 두어야 구름이 돔 뒤로 사라지지 않는다
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + R(-0.14, 0.14);
    const r = R(120, 200);
    const c = cloud(Math.cos(a) * r, R(44, 92), Math.sin(a) * r, R(4.2, 7.6));
    g.add(c);
  }
  for (let i = 0; i < 5; i++) {
    const c = cloud(R(-90, 90), R(38, 55), R(-120, 60), R(3.0, 4.6));
    g.add(c);
  }
  return g;
}

export function updateClouds(clouds, dt) {
  clouds.children.forEach((c) => {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 205) c.position.x = -205;
  });
}

/* 문 링 회전 · 파편 부유 · 불꽃 흔들림 */
export function updateWorldFX(dt, t) {
  for (const p of PORTAL_FX) {
    const d = p.userData.portal;
    if (d.ring) d.ring.rotation.z += dt * 0.35;
    if (d.ring2) d.ring2.rotation.z -= dt * 0.8;
    if (d.inner) {
      d.inner.rotation.z += dt * 0.3;
      if (d.inner.material) d.inner.material.opacity = 0.42 + Math.sin(t * 2.1) * 0.1;
    }
    if (d.core) {
      const k = 1 + Math.sin(t * 2.4) * 0.09;
      d.core.scale.set(4.6 * k, 4.6 * k, 1);
    }
    if (d.shards) {
      for (const s of d.shards) {
        s.a += dt * 0.55;
        s.mesh.position.set(Math.cos(s.a) * s.r, 2.7 + Math.sin(s.a * 1.3) * 2.3, 0.15 + Math.sin(s.a * 0.7) * 0.25);
        s.mesh.rotation.y += dt * 0.9;
      }
    }
    if (d.marker) d.marker.position.y = 6.5 + Math.sin(t * 1.7) * 0.28;
  }
  for (const f of FLAMES) {
    if (!f.mesh) continue;
    f.mesh.scale.y = f.base * (1 + Math.sin(t * 8.5 + f.base * 3) * 0.16);
    f.mesh.scale.x = f.mesh.scale.z = 1 + Math.sin(t * 6.2 + f.base) * 0.06;
  }
}

export function updateAmbient(ambient, dt, t) {
  if (!ambient) return;
  const update = (pts, isFly) => {
    if (!pts) return;
    const pos = pts.geometry.attributes.position;
    const data = pts.userData.data;
    for (let i = 0; i < data.length; i++) {
      const d = data[i];
      if (isFly) {
        d.ph += dt * d.sp;
        pos.setX(i, d.x + Math.sin(d.ph) * d.r);
        pos.setY(i, d.y + Math.sin(d.ph * 1.7) * 0.6);
        pos.setZ(i, d.z + Math.cos(d.ph * 0.8) * d.r);
      } else {
        d.y -= d.vy * dt;
        d.x += Math.sin(t * d.sp + d.ph) * dt * 0.8;
        if (d.y < 0.3) {
          d.y = pts.userData.height || 10;
          d.x = R(-(pts.userData.radius || 20), pts.userData.radius || 20);
          d.z = R(-(pts.userData.radius || 20), pts.userData.radius || 20);
        }
        pos.setX(i, d.x); pos.setY(i, d.y); pos.setZ(i, d.z);
      }
    }
    pos.needsUpdate = true;
  };
  update(ambient.petal, false);
  update(ambient.fly, true);
}
