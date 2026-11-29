/* 우매한 RPG — 제없알 1세계 지형 재현 (광활한 스케일)
   중앙 섬 루나마을 → 북문 다리 → 고블린 마을
     서쪽 슬라임 굴 돌길 → 지하 동굴 → 가장 깊은 통로 → 심층 용암 호수 → 나락화
     동쪽 호숫가 → 푸른 색의 물(긴 다리) → 고대 사막(거대 피라미드)
   용암 굴길 → 메이플 월드 → 무사관 → 파라밤 빙하 → 빙하의 일각지대
   → 겨울성 1관문 → 2관문 → 3관문 */
import * as THREE from '../vendor/three.module.min.js';
import { box, sph, cone, cyl, mat } from './actors.js';
import { ZONE_BY_ID, GATES, FACILITIES } from './data.js';

const R = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
let DOT_TEX = null;
let GATE_CLEAR = [];
let SPAWN_CLEAR = [];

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

function disc(radius, color, y = 0, opts = {}) {
  const g = new THREE.Mesh(new THREE.CircleGeometry(radius, 72), mat(color, opts));
  g.rotation.x = -Math.PI / 2;
  g.position.y = y;
  g.receiveShadow = true;
  return g;
}

function water(radius, color = 0x4f9fc8, y = -0.15) {
  const g = new THREE.Mesh(new THREE.CircleGeometry(radius, 72), mat(color, { transparent: true, opacity: 0.94 }));
  g.rotation.x = -Math.PI / 2;
  g.position.y = y;
  return g;
}

function tree(x, z, s = 1, leaf = 0x5f9a4a, pine = false) {
  const g = new THREE.Group();
  const trunk = cyl(0.22 * s, 0.34 * s, 2.0 * s, 0x9a7350, 7);
  trunk.position.y = 1.0 * s;
  if (pine) {
    for (let i = 0; i < 2; i++) {
      const layer = cone((1.55 - i * 0.5) * s, 2.6 * s, i === 0 ? 0x5f8f6c : 0x7aae84, 7);
      layer.position.y = (2.2 + i * 1.7) * s;
      g.add(layer);
    }
  } else {
    const blob = sph(1.35 * s, leaf, {}, 10);
    blob.position.y = 2.8 * s;
    blob.scale.set(1, 0.85, 1);
    const blob2 = sph(0.9 * s, leaf, {}, 8);
    blob2.position.set(0.45 * s, 2.2 * s, -0.3 * s);
    blob2.scale.y = 0.8;
    g.add(blob, blob2);
  }
  g.add(trunk);
  g.position.set(x, 0, z);
  g.userData.collide = 0.5 * s;
  return g;
}

function giantMaple(x, z, s = 1) {
  const g = new THREE.Group();
  const trunk = cyl(0.55 * s, 0.9 * s, 6 * s, 0x7a5236, 8);
  trunk.position.y = 3 * s;
  g.add(trunk);
  for (let i = 0; i < 4; i++) {
    const blob = sph(R(2.0, 3.2) * s, pick([0xd98fa6, 0xe3a8bb, 0xc97f98, 0xf0b8c8]), {}, 10);
    blob.position.set(R(-2.6, 2.6) * s, (5.4 + R(0, 2.6)) * s, R(-2.6, 2.6) * s);
    blob.scale.y = 0.8;
    g.add(blob);
  }
  g.position.set(x, 0, z);
  g.userData.collide = 1.0 * s;
  return g;
}

function flowerPatch(x, z, color, n = 9) {
  // 한 번의 드로우콜로 여러 송이 (성능)
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = R(-1.4, 1.4);
    pos[i * 3 + 1] = R(0.08, 0.3);
    pos[i * 3 + 2] = R(-1.4, 1.4);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color, size: 0.24, map: dotTexture(), transparent: true, opacity: 0.95, depthWrite: false, alphaTest: 0.02 });
  const pts = new THREE.Points(geo, m);
  pts.position.set(x, 0, z);
  return pts;
}

function house(x, z, rot, roofColor, wallColor = 0xfff2d8, s = 1) {
  const g = new THREE.Group();
  const body = box(5.2 * s, 3.4 * s, 4.2 * s, wallColor);
  body.position.y = 1.7 * s;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.0 * s, 2.6 * s, 4), mat(roofColor));
  roof.position.y = 4.6 * s;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  const door = box(1.3 * s, 2.0 * s, 0.14 * s, 0x9a7350);
  door.position.set(0, 1.0 * s, 2.14 * s);
  const win1 = box(0.9 * s, 0.8 * s, 0.08 * s, 0xa8d8f0);
  win1.position.set(-1.6 * s, 2.1 * s, 2.14 * s);
  const win2 = win1.clone(); win2.position.x = 1.6 * s;
  const chimney = box(0.55 * s, 1.4 * s, 0.55 * s, 0xe8b8a8);
  chimney.position.set(1.4 * s, 4.6 * s, -0.8 * s);
  g.add(body, roof, door, win1, win2, chimney);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 3.0 * s;
  return g;
}

function shopStall(x, z, rot, cloth = 0xffb7cd, s = 1) {
  const g = new THREE.Group();
  const counter = box(3.6 * s, 1.1 * s, 1.5 * s, 0xd8b98a);
  counter.position.y = 0.55 * s;
  const post1 = box(0.16 * s, 3.0 * s, 0.16 * s, 0x9a7350); post1.position.set(-1.7 * s, 1.5 * s, -0.7 * s);
  const post2 = post1.clone(); post2.position.x = 1.7 * s;
  const roof = box(4.3 * s, 0.22 * s, 2.3 * s, cloth);
  roof.position.y = 3.05 * s;
  const roof2 = box(2.1 * s, 0.22 * s, 2.3 * s, 0xfff0e0);
  roof2.position.set(0, 3.3 * s, 0);
  g.add(counter, post1, post2, roof, roof2);
  for (let i = 0; i < 4; i++) {
    const jar = cyl(0.13 * s, 0.16 * s, 0.3 * s, [0xffa9bd, 0xa8e6cf, 0xffe4a0, 0xbfe9ff][i], 8);
    jar.position.set((-1.05 + i * 0.7) * s, 1.25 * s, 0.15 * s);
    g.add(jar);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 2.0 * s;
  return g;
}

function anvilSet(x, z, rot, s = 1) {
  const g = new THREE.Group();
  const base = cyl(0.42 * s, 0.55 * s, 0.85 * s, 0x6a6a72, 8);
  base.position.y = 0.42 * s;
  const top = box(1.1 * s, 0.3 * s, 0.55 * s, 0x8a8a94);
  top.position.y = 0.98 * s;
  const horn = cone(0.17 * s, 0.5 * s, 0x8a8a94, 8);
  horn.rotation.z = -Math.PI / 2;
  horn.position.set(0.74 * s, 1.0 * s, 0);
  const fire = sph(0.6 * s, 0xffb27f, { emissive: 0xff7a3a, emissiveIntensity: 0.9 }, 10);
  fire.position.set(-2.0 * s, 0.7 * s, -0.6 * s);
  fire.scale.y = 0.7;
  const stone = cyl(0.65 * s, 0.8 * s, 0.4 * s, 0x9a9aa2, 8);
  stone.position.set(-2.0 * s, 0.25 * s, -0.6 * s);
  g.add(base, top, horn, fire, stone);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 1.4 * s;
  return g;
}

function fountain(x, z, s = 1) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(3.2 * s, 3.5 * s, 0.8 * s, 24), mat(0xd8d2c2));
  ring.position.y = 0.4 * s;
  const w = new THREE.Mesh(new THREE.CircleGeometry(2.9 * s, 28), mat(0x9fe0f0, { transparent: true, opacity: 0.86 }));
  w.rotation.x = -Math.PI / 2;
  w.position.y = 0.72 * s;
  const pillar = cyl(0.4 * s, 0.55 * s, 1.7 * s, 0xe6e0d0, 10);
  pillar.position.y = 1.4 * s;
  const top = sph(0.6 * s, 0xa8e8f8, { transparent: true, opacity: 0.9 }, 12);
  top.position.y = 2.5 * s;
  g.add(ring, w, pillar, top);
  g.position.set(x, 0, z);
  g.userData.collide = 3.2 * s;
  return g;
}

function lantern(x, z, color = 0xffe4a8, s = 1) {
  const g = new THREE.Group();
  const post = cyl(0.1 * s, 0.13 * s, 3.4 * s, 0x7a6a5a, 6);
  post.position.y = 1.7 * s;
  const lamp = sph(0.3 * s, color, { emissive: color, emissiveIntensity: 0.9 }, 10);
  lamp.position.y = 3.5 * s;
  const cap = cone(0.42 * s, 0.28 * s, 0x7a6a5a, 8);
  cap.position.y = 3.8 * s;
  g.add(post, lamp, cap);
  g.position.set(x, 0, z);
  return g;
}

function torch(x, z, color = 0xffb27f, s = 1) {
  const g = new THREE.Group();
  const pole = cyl(0.08 * s, 0.11 * s, 2.4 * s, 0x5a4a3a, 6);
  pole.position.y = 1.2 * s;
  const flame = sph(0.26 * s, color, { emissive: color, emissiveIntensity: 1 }, 8);
  flame.position.y = 2.5 * s;
  flame.scale.y = 1.5;
  const light = new THREE.PointLight(color, 1.1, 24, 2);
  light.position.y = 2.5 * s;
  g.add(pole, flame, light);
  g.position.set(x, 0, z);
  g.userData.flame = flame;
  return g;
}

function portal(x, z, color, label, rot = 0, kind = 'gate') {
  const g = new THREE.Group();
  if (kind === 'cave') {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.7, 6, 14, Math.PI), mat(0x4a5468));
    arch.position.y = 0.1;
    arch.rotation.z = Math.PI;
    g.add(arch);
    const dark = new THREE.Mesh(new THREE.CircleGeometry(2.1, 20), new THREE.MeshBasicMaterial({ color: 0x0a0c12, transparent: true, opacity: 0.92 }));
    dark.position.set(0, 2.2, -0.1);
    g.add(dark);
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.28, 10, 32), mat(color, { emissive: color, emissiveIntensity: 0.45 }));
  ring.position.y = 2.6;
  const inner = new THREE.Mesh(new THREE.CircleGeometry(1.85, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, side: THREE.DoubleSide }));
  inner.position.y = 2.6;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.8, 0.4, 18), mat(0xe6e0d0));
  base.position.y = 0.2;
  const marker = new THREE.Group();
  const mBall = sph(0.3, color, { emissive: color, emissiveIntensity: 1 }, 8);
  marker.add(mBall);
  marker.position.y = 5.2;
  g.add(ring, inner, base, marker);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData = { portal: { label, color }, marker, ring };
  return g;
}

function campfire(x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const s = sph(0.22, 0x9a9aa2, {}, 6);
    s.position.set(Math.cos(a) * 0.85, 0.1, Math.sin(a) * 0.85);
    g.add(s);
  }
  const wood1 = box(1.0, 0.16, 0.16, 0x8a6a45); wood1.position.y = 0.16; wood1.rotation.y = 0.6;
  const wood2 = wood1.clone(); wood2.rotation.y = -0.6;
  const flame = sph(0.4, 0xffb27f, { emissive: 0xff7a3a, emissiveIntensity: 1 }, 10);
  flame.position.y = 0.5; flame.scale.y = 1.6;
  const light = new THREE.PointLight(0xffb27f, 1.4, 20, 2);
  light.position.y = 1.1;
  g.add(wood1, wood2, flame, light);
  g.position.set(x, 0, z);
  g.userData.flame = flame;
  return g;
}

function cloud(x, y, z, s) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const p = sph(R(2.2, 3.6) * s, 0xffffff, { transparent: true, opacity: 0.9, depthWrite: false }, 10);
    p.position.set(R(-2.4, 2.4) * s, R(-0.2, 0.5) * s, R(-0.9, 0.9) * s);
    p.scale.y = 0.5;
    g.add(p);
  }
  g.position.set(x, y, z);
  g.userData.speed = R(0.3, 0.8);
  return g;
}

function mountains(clearRadius, color, s = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + R(-0.05, 0.05);
    const size = R(40, 85) * s;
    const r = clearRadius + size * 0.85 + R(4, 55);
    const hill = sph(size, color, {}, 16);
    hill.scale.set(1, R(0.10, 0.20), 0.9);
    hill.position.set(Math.cos(a) * r, -size * 0.06, Math.sin(a) * r);
    g.add(hill);
  }
  return g;
}

function rocks(x, z, s = 1, color = 0x9a9aa2) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(R(0.4, 0.95) * s, 0), mat(color));
    r.position.set(R(-0.9, 0.9) * s, R(0.1, 0.4) * s, R(-0.9, 0.9) * s);
    r.castShadow = true;
    g.add(r);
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

function scatter(group, count, rMin, rMax, make, opts = {}) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < count * 10) {
    const a = R(0, Math.PI * 2), r = R(rMin, rMax);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (opts.center && Math.hypot(x - opts.center[0], z - opts.center[1]) < (opts.clear || 14)) continue;
    if (GATE_CLEAR.some((g) => Math.hypot(x - g.x, z - g.z) < (opts.gateClear || 18))) continue;
    if (opts.avoid && opts.avoid(x, z)) continue;
    if (SPAWN_CLEAR.some((c) => Math.hypot(x - c.x, z - c.z) < (opts.spawnClear || 12))) continue;
    group.add(make(x, z));
    placed++;
  }
}

/* ── 마을 시설 건물 ─────────────────────────────────────── */
function facilityBuilding(kind, x, z, rot) {
  const g = new THREE.Group();
  let collide = 2.6;
  const signPole = (color = 0xc9a45c) => {
    const pole = cyl(0.08, 0.1, 2.6, 0x6a5236, 5);
    pole.position.set(2.6, 1.3, 1.5);
    const board = box(1.3, 0.7, 0.09, 0x3a2b1e);
    board.position.set(2.6, 2.8, 1.5);
    const trim = box(1.38, 0.09, 0.12, color);
    trim.position.set(2.6, 3.1, 1.52);
    const glow = sph(0.13, color, { emissive: color, emissiveIntensity: 0.9 }, 8);
    glow.position.set(2.6, 2.78, 1.58);
    g.add(pole, board, trim, glow);
  };

  if (kind === 'craft') {
    const body = box(6.2, 3.6, 4.8, 0xb8906a);
    body.position.y = 1.8;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.4, 4), mat(0x5a3a2a));
    roof.position.y = 4.7; roof.rotation.y = Math.PI / 4;
    const chimney = box(0.9, 2.6, 0.9, 0x8a7a6a); chimney.position.set(-2.0, 4.6, -0.9);
    const door = box(1.7, 2.4, 0.16, 0x4a2a1a); door.position.set(0, 1.2, 2.44);
    const glow = sph(0.45, 0xffb27f, { emissive: 0xff5a1a, emissiveIntensity: 1.2 }, 8);
    glow.position.set(-1.5, 1.4, 2.5);
    g.add(body, roof, chimney, door, glow);
    g.add(anvilSet(2.3, 3.6, -0.4, 1.2));
    collide = 3.8;
    signPole(0xff9a5a);
  } else if (kind === 'enhance') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.8, 0.7, 8), mat(0x8a93a6));
    base.position.y = 0.35;
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 4.0, 6), mat(0xb8c0cc));
    pillar.position.y = 2.3;
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), mat(0xbfe9ff, { emissive: 0x6fb8e0, emissiveIntensity: 1.2 }));
    gem.position.y = 4.8;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.11, 6, 24), mat(0xbfe9ff, { emissive: 0x6fb8e0, emissiveIntensity: 0.8 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 4.8;
    g.add(base, pillar, gem, ring);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.3, 0), mat(0x9fe0ff, { emissive: 0x4fa8d0, emissiveIntensity: 0.9 }));
      st.position.set(Math.cos(a) * 2.6, 1.1, Math.sin(a) * 2.6);
      g.add(st);
    }
    collide = 3.2;
    signPole(0x9fe0ff);
  } else if (kind === 'pawn') {
    // 스폰 지점 오른쪽 집 — 전당포
    const body = box(5.6, 3.4, 4.4, 0xc9b08a);
    body.position.y = 1.7;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 2.2, 4), mat(0x6a5a3a));
    roof.position.y = 4.4; roof.rotation.y = Math.PI / 4;
    const door = box(1.6, 2.3, 0.16, 0x5a4228); door.position.set(0, 1.15, 2.24);
    const counter = box(3.4, 1.1, 0.7, 0x8a6a45); counter.position.set(0, 0.55, 2.6);
    const scale = new THREE.Group();
    const beam = box(1.3, 0.08, 0.08, 0xc9a45c); beam.position.y = 1.6;
    const panL = cyl(0.32, 0.32, 0.06, 0xc9a45c, 8); panL.position.set(-0.65, 1.5, 0);
    const panR = panL.clone(); panR.position.x = 0.65;
    scale.add(beam, panL, panR); scale.position.set(0, 2.4, 1.9);
    g.add(body, roof, door, counter, scale);
    collide = 3.4;
    signPole(0xf0c45a);
  } else if (kind === 'general') {
    g.add(shopStall(0, 2.0, 0, 0x8fc0a0, 1.2));
    const back = box(4.4, 2.8, 0.7, 0xc9b08a); back.position.set(0, 1.4, -1.1);
    g.add(back);
    for (let i = 0; i < 6; i++) {
      const crate = box(0.7, 0.7, 0.7, i % 2 ? 0xb08a5a : 0x9a7a4a);
      crate.position.set(-1.9 + (i % 3) * 1.2, 0.38, -1.2 + Math.floor(i / 3) * 0.9);
      crate.rotation.y = R(0, 1);
      g.add(crate);
    }
    collide = 2.8;
    signPole(0x8fd1a0);
  } else if (kind === 'alchemy') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 3.4, 10), mat(0xcfc0d8));
    body.position.y = 1.7;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 2.8, 10), mat(0x5a3a6a));
    roof.position.y = 4.6;
    const door = box(1.4, 2.1, 0.16, 0x3a2a4a); door.position.set(0, 1.05, 2.84);
    const cauldron = new THREE.Mesh(new THREE.SphereGeometry(0.75, 12, 8, 0, Math.PI * 2, 0, Math.PI / 1.6), mat(0x2a2a30));
    cauldron.position.set(2.6, 1.0, 2.0);
    const brew = sph(0.55, 0x8fe0a0, { emissive: 0x3fa86a, emissiveIntensity: 0.9, transparent: true, opacity: 0.9 }, 10);
    brew.position.set(2.6, 1.2, 2.0); brew.scale.y = 0.35;
    g.add(body, roof, door, cauldron, brew);
    for (let i = 0; i < 3; i++) {
      const st = sph(0.34, 0xffffff, { transparent: true, opacity: 0.16, depthWrite: false }, 6);
      st.position.set(2.6 + R(-0.3, 0.3), 1.9 + i * 0.55, 2.0);
      g.add(st);
    }
    collide = 3.2;
    signPole(0x8fe0a0);
  } else if (kind === 'salvage') {
    const shed = box(5.2, 2.6, 4.0, 0x8a7a6a);
    shed.position.y = 1.3;
    const roof = box(6.0, 0.3, 4.8, 0x4a443e); roof.position.y = 2.75;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.26, 12), mat(0x7a7a82));
    wheel.rotation.z = Math.PI / 2; wheel.position.set(2.6, 1.3, 2.4);
    const handle = box(1.7, 0.14, 0.14, 0x5a4a3a); handle.position.set(2.6, 2.4, 2.4);
    g.add(shed, roof, wheel, handle);
    for (let i = 0; i < 6; i++) {
      const scrap = box(R(0.5, 1.0), R(0.12, 0.4), R(0.4, 0.9), pick([0x6a6a72, 0x8a8a92, 0x5a4a3a]));
      scrap.position.set(R(-2.2, 2.0), 0.25 + i * 0.15, R(1.8, 3.0));
      scrap.rotation.y = R(0, 3);
      g.add(scrap);
    }
    collide = 3.2;
    signPole(0xb0b0b8);
  } else if (kind === 'daily') {
    const chest = box(2.2, 1.4, 1.6, 0xb07a32);
    chest.position.y = 0.7;
    const lid = box(2.35, 0.6, 1.75, 0xd0a050);
    lid.position.y = 1.6;
    const band = box(2.4, 0.16, 1.8, 0xffe4a0); band.position.y = 1.6;
    const lock = box(0.36, 0.46, 0.14, 0xfff0b0); lock.position.set(0, 1.2, 0.86);
    g.add(chest, lid, band, lock);
    for (let i = 0; i < 10; i++) {
      const coin = cyl(0.14, 0.14, 0.04, 0xffd060, 8);
      coin.position.set(R(-1.2, 1.2), 0.05, R(1.0, 2.4));
      coin.rotation.x = Math.PI / 2;
      g.add(coin);
    }
    collide = 1.6;
    signPole(0xffd060);
  } else if (kind === 'market') {
    g.add(shopStall(0, 2.0, 0, 0x6f8fbf, 1.2));
    const board = box(4.6, 1.6, 0.16, 0x3a2b1e);
    board.position.set(0, 3.4, -0.9);
    const trim = box(4.7, 0.12, 0.2, 0xc9a45c); trim.position.set(0, 4.2, -0.9);
    g.add(board, trim);
    for (let i = 0; i < 5; i++) {
      const scroll = box(0.55, 0.66, 0.03, 0xf2e8d0);
      scroll.position.set(-1.6 + i * 0.8, 3.4, -0.8);
      g.add(scroll);
    }
    collide = 2.8;
    signPole(0x8fb0e0);
  } else if (kind === 'dashMaster') {
    const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(3.6, 0), mat(0x7a8a9a));
    cliff.position.set(0, 2.6, -1.6); cliff.scale.set(1.3, 1.6, 0.9);
    const fall = box(2.0, 5.0, 0.3, 0xbfe9ff, { transparent: true, opacity: 0.72 });
    fall.position.set(0, 2.5, -0.75);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(3.6, 22), mat(0x9fe0f0, { transparent: true, opacity: 0.85 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(0, 0.04, 1.1);
    const post = cyl(0.18, 0.24, 3.0, 0x8a6a45, 6); post.position.set(2.5, 1.5, 2.2);
    const dummy = sph(0.5, 0xd8b98a, {}, 8); dummy.position.set(2.5, 3.0, 2.2);
    g.add(cliff, fall, pool, post, dummy);
    collide = 3.2;
    signPole(0x9fe0ff);
  } else if (kind === 'guide') {
    for (let i = 0; i < 18; i++) {
      const a = R(0, Math.PI * 2), r = R(1.4, 4.2);
      const f = sph(0.12, pick([0xffb7cd, 0xfff0b8, 0xbfe9ff, 0xd8c2ff, 0xffffff]), {}, 6);
      f.position.set(Math.cos(a) * r, 0.12, Math.sin(a) * r);
      g.add(f);
    }
    const ribbon = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 6, 22), mat(0xffe4a0, { emissive: 0xffcf60, emissiveIntensity: 0.5 }));
    ribbon.rotation.x = Math.PI / 2; ribbon.position.y = 3.8;
    g.add(ribbon);
    collide = 0;
  } else {
    g.add(shopStall(0, 1.4, 0, 0xffb7cd, 1.2));
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  if (collide) g.userData.collide = collide;
  return g;
}

/* ── 랜드마크 ──────────────────────────────────────────── */
function pyramid(x, z, base = 34, height = 46) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.ConeGeometry(base, height, 4), mat(0xe4c68e));
  body.position.y = height / 2;
  body.rotation.y = Math.PI / 4;
  body.castShadow = true;
  const cap = new THREE.Mesh(new THREE.ConeGeometry(base * 0.22, height * 0.16, 4), mat(0xf0d898, { emissive: 0x8a6a20, emissiveIntensity: 0.15 }));
  cap.position.y = height * 0.95; cap.rotation.y = Math.PI / 4;
  g.add(body, cap);
  // 계단
  for (let i = 0; i < 12; i++) {
    const step = box(base * 0.5 * (1 - i * 0.04), 0.5, 1.3, 0xd8b87a);
    step.position.set(0, 0.25 + i * 0.5, base * 0.62 - i * 0.55);
    g.add(step);
  }
  // 입구
  const door = box(base * 0.16, base * 0.28, 0.6, 0x2a1a10);
  door.position.set(0, base * 0.14, base * 0.6);
  const lintel = box(base * 0.24, base * 0.04, 0.9, 0xd0a860);
  lintel.position.set(0, base * 0.29, base * 0.6);
  g.add(door, lintel);
  g.position.set(x, 0, z);
  g.userData.collide = base * 0.42;
  return g;
}

function dojoHall(x, z, rot = 0) {
  const g = new THREE.Group();
  const base = box(34, 1.2, 24, 0x8a6a52); base.position.y = 0.6;
  const body = box(28, 9, 19, 0x2a1a20); body.position.y = 5.4;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(24, 9, 4), mat(0x181014));
  roof.position.y = 14.2; roof.rotation.y = Math.PI / 4;
  const ridge = box(26, 0.7, 1.0, 0x3a2430); ridge.position.y = 18.4;
  const steps = box(20, 0.9, 4.0, 0xc9b08a); steps.position.set(0, 0.45, 11.6);
  g.add(base, body, roof, ridge, steps);
  for (const sx of [-6, 0, 6]) {
    const paper = box(4.6, 5.2, 0.18, 0xfff0e0); paper.position.set(sx, 5.0, 9.6);
    const frame = box(4.9, 0.16, 0.24, 0x4a2a30); frame.position.set(sx, 7.7, 9.7);
    g.add(paper, frame);
  }
  for (const side of [-1, 1]) {
    const pillar = cyl(0.85, 1.0, 13, 0x6a2a2a, 8);
    pillar.position.set(side * 15, 6.5, 9);
    g.add(pillar);
    const lanternBig = sph(0.75, 0xff5a4a, { emissive: 0xff3a2a, emissiveIntensity: 1.1 }, 10);
    lanternBig.position.set(side * 15, 11.2, 9.4);
    g.add(lanternBig);
  }
  const crest = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.3, 6, 20), mat(0xd8b04a, { emissive: 0x8a6a20, emissiveIntensity: 0.4 }));
  crest.position.set(0, 16.5, 8.6);
  g.add(crest);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 17;
  return g;
}

function winterCastle(x, z, scale = 1, gate = false) {
  const g = new THREE.Group();
  const base = box(46 * scale, 10, 26 * scale, 0xcfe2f0); base.position.y = 5;
  const body = box(36 * scale, 26 * scale, 20 * scale, 0xe6f2ff); body.position.y = 10 + 13 * scale;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(28 * scale, 14 * scale, 4), mat(0x9fc3e8));
  roof.position.y = 10 + 26 * scale + 7 * scale; roof.rotation.y = Math.PI / 4;
  g.add(base, body, roof);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const tw = cyl(3.2 * scale, 3.8 * scale, 30 * scale, 0xdfeefc, 8);
      tw.position.set(sx * 20 * scale, 15 * scale, sz * 12 * scale);
      const tr = cone(4.4 * scale, 7 * scale, 0xa9d8ff, 8);
      tr.position.set(sx * 20 * scale, 33 * scale, sz * 12 * scale);
      g.add(tw, tr);
    }
  }
  if (gate) {
    const hole = box(12 * scale, 16 * scale, 2, 0x2a3a4a);
    hole.position.set(0, 8 * scale, 10.2 * scale);
    const arch = box(16 * scale, 2, 3, 0xbfe0f0);
    arch.position.set(0, 17 * scale, 10.2 * scale);
    g.add(hole, arch);
  }
  g.position.set(x, 0, z);
  g.userData.collide = 20 * scale;
  return g;
}

function castleWall(x, z, a, w, h, d, color = 0xcfe2f0) {
  const m = box(w, h, d, color);
  m.position.set(x, h / 2, z);
  m.rotation.y = -(a + Math.PI / 2);
  m.castShadow = true;
  return m;
}

/* ══════════════════════════════════════════════════════════
   구역 생성
   ══════════════════════════════════════════════════════════ */
export function buildZone(zoneId) {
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
  const gates = GATES[zoneId] || [];
  GATE_CLEAR = gates;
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
    group.add(water(520, 0x4f9fc8, -0.22));
    add(disc(64, 0xe8d8ae, -0.04));
    add(disc(57, 0x86c061, 0));
    const plaza = disc(13, 0xe2d0a6, 0.02);
    group.add(plaza);
    add(fountain(0, 0, 1.2));
    // 스폰 지점 오른쪽 집 = 전당포 (시설 건물이 그 역할)
    add(house(-28, -6, 0.8, 0x9c5548, 0xd8cdb8, 1.2));
    add(house(28, -12, -0.8, 0x4f6076, 0xd8cdb8, 1.1));
    add(house(-12, 30, 0.4, 0x7a6a3f, 0xd8cdb8, 1.2));
    add(house(20, 30, -0.5, 0x5a4a5e, 0xd8cdb8, 1.1));
    add(house(-30, 18, 1.0, 0x6a5a4e, 0xd8cdb8, 1.0));
    add(campfire(-6, -8));
    for (const f of FACILITIES) {
      if (f.id === 'guide') { add(facilityBuilding('guide', 0, 14, 0)); continue; }
      const len = Math.hypot(f.x, f.z) || 1;
      const nx = f.x / len, nz = f.z / len;
      add(facilityBuilding(f.id, f.x + nx * 5.4, f.z + nz * 5.4, Math.atan2(-nx, -nz)));
    }
    // 남쪽 부두
    const pier = box(6, 0.3, 18, 0xb08a5a); pier.position.set(0, 0.1, 50);
    group.add(pier);
    for (let i = 0; i < 6; i++) {
      const post = cyl(0.18, 0.2, 1.6, 0x8a6a45, 6);
      post.position.set(-3 + (i % 2) * 6, 0.8, 43 + Math.floor(i / 2) * 6);
      group.add(post);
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
    const pond = disc(6.5, 0x9fe0f0, 0.01);
    pond.position.set(30, 0.01, 22);
    group.add(pond);
    scatter(group, 26, 22, 54, (x, z) => tree(x, z, R(1.2, 2.2), pick([0x5f9a4a, 0x74ad57])), { avoid: (x, z) => Math.hypot(x - 30, z - 22) < 8 });
    scatter(group, 34, 11, 54, (x, z) => flowerPatch(x, z, pick([0xffb7cd, 0xfff0b8, 0xbfe9ff, 0xd8c2ff, 0xffffff])));
    for (const [x, z] of [[-6, -5], [6, -5], [-16, 0], [16, 0], [-5, 11], [5, 11], [0, -11]]) add(lantern(x, z));
    scatter(group, 12, 22, 52, (x, z) => rocks(x, z, R(0.8, 1.5), 0xb9b4a8));
    add(mountains(radius + 26, 0xa6d6a0, 1.1));
    ambient = { petal: petals(46, 0xffd0e0, 44, 16), fly: fireflies(50, 0xfff0a8, 40, 7) };
    groundColor = 0xa8dd8f;
  /* ── 고블린 마을 ─────────────────────────── */
  } else if (zoneId === 'goblin') {
    radius = 110;
    add(disc(320, 0x5e8a44));
    // 중앙 광장 겸 보스 자리
    const center = disc(16, 0x8a7a52, 0.02);
    group.add(center);
    // 슬라임 굴 (서쪽 돌 지역)
    const stoneArea = disc(30, 0x8a8578, 0.03);
    stoneArea.position.set(-70, 0.03, 26);
    group.add(stoneArea);
    for (let i = 0; i < 10; i++) {
      const a = R(0, Math.PI * 2), r = R(8, 28);
      add(rocks(-70 + Math.cos(a) * r, 26 + Math.sin(a) * r, R(1.2, 2.6), 0x8a8a82));
    }
    // 동쪽 호숫가 + 푸른 물로 이어지는 물길
    const lake = disc(30, 0x6fbfd8, 0.02);
    lake.position.set(76, 0.02, -6);
    group.add(lake);
    const shore = disc(36, 0xe0cfa0, -0.02);
    shore.position.set(76, -0.02, -6);
    group.add(shore);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const reed = cyl(0.07, 0.1, R(1.6, 3.0), 0x6f9a52, 5);
      reed.position.set(70 + Math.cos(a) * 9, 0.8, -6 + Math.sin(a) * 9);
      group.add(reed);
    }
    // 오두막 6채
    for (const [x, z] of [[-24, -40], [18, -46], [42, 18], [-44, 26], [10, 52], [-18, 58]]) {
      const hut = new THREE.Group();
      const b = sph(2.4, 0xc9b08a, {}, 10); b.scale.y = 0.85; b.position.y = 1.4;
      const roof = cone(3.1, 2.1, 0x8fbf7a, 10); roof.position.y = 3.6;
      const door = box(0.9, 1.3, 0.16, 0x6a5236); door.position.set(0, 0.9, 2.2);
      hut.add(b, roof, door);
      hut.position.set(x, 0, z);
      hut.userData.collide = 2.2;
      add(hut);
      add(campfire(x + 5, z + 2));
    }
    // 갑옷 고블린 토템 (중앙)
    const totem = new THREE.Group();
    const pole = cyl(0.45, 0.55, 7, 0x5a4a32, 6); pole.position.y = 3.5;
    const skull = box(2.0, 1.8, 1.5, 0xd8d0b8); skull.position.y = 7.6;
    for (const side of [-1, 1]) {
      const horn = cone(0.22, 1.1, 0xe8e0c8, 5);
      horn.position.set(side * 1.15, 8.1, 0); horn.rotation.z = -side * 0.7;
      totem.add(horn);
    }
    totem.add(pole, skull);
    totem.position.set(0, 0, -8);
    totem.userData.collide = 1.4;
    add(totem);
    // 남쪽 루나마을 다리
    const bridgeDeck = box(9, 0.3, 16, 0xb08a5a);
    bridgeDeck.position.set(0, 0.18, 94);
    group.add(bridgeDeck);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const post = cyl(0.16, 0.2, 2.0, 0x8a6a45, 5);
        post.position.set(side * 4.6, 1.0, 88 + i * 4.6);
        group.add(post);
      }
      const rail = box(0.14, 0.14, 16, 0x8a6a45);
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
    add(mountains(radius + 26, 0x92cc8b, 1.4));
    ambient = { petal: petals(70, 0xffe9b8, 110, 20), fly: fireflies(80, 0xfff7c0, 105, 8) };
    groundColor = 0x9ed98a;
  /* ── 푸른 색의 물 ────────────────────────── */
  } else if (zoneId === 'bluewater') {
    radius = 100;
    group.add(water(520, 0x4f9fc0, -0.18));
    // 서쪽·동쪽 기슭
    for (const sx of [-1, 1]) {
      const shore = disc(34, 0xe8d8ae, 0.02);
      shore.position.set(sx * 74, 0.02, 0);
      group.add(shore);
      const grass = disc(26, 0x86c061, 0.04);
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
      const board = box(9, 0.2, 26, 0xb08a5a);
      board.position.set(sx * 62, 0.12, 0);
      group.add(board);
    }
    // 작은 섬
    const isl = disc(12, 0x86c061, 0.03);
    group.add(isl);
    add(tree(0, 6, 2.0, 0x74ad57));
    add(rocks(-4, -2, 1.6, 0xb9b4a8));
    // 긴 다리 (서 → 동)
    for (let i = -10; i <= 10; i++) {
      const x = i * 4.6;
      const deck = box(4.7, 0.36, 7.5, i % 3 === 0 ? 0xb08a5a : 0xc9a45c);
      deck.position.set(x, 0.36, 0);
      group.add(deck);
      if (i % 2 === 0) {
        for (const side of [-1, 1]) {
          const post = cyl(0.18, 0.22, 2.2, 0x8a6a45, 5);
          post.position.set(x, 1.0, side * 3.6);
          group.add(post);
          const light = sph(0.2, 0xffe4a8, { emissive: 0xffd060, emissiveIntensity: 0.9 }, 6);
          light.position.set(x, 2.2, side * 3.6);
          group.add(light);
        }
      }
    }
    for (const side of [-1, 1]) {
      const rail = box(96, 0.16, 0.16, 0x8a6a45);
      rail.position.set(0, 1.85, side * 3.6);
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
    add(mountains(radius + 26, 0x9fc8d8, 1.2));
    ambient = { petal: petals(60, 0xdff2ff, 95, 16, 0.18), fly: fireflies(60, 0xbff0ff, 90, 8) };
    groundColor = 0x6fb8c8;
  /* ── 지하 동굴 ───────────────────────────── */
  } else if (zoneId === 'cave') {
    radius = 112;
    add(disc(320, 0x4a5468));
    // 입구 빛
    const lightShaft = new THREE.Mesh(new THREE.CylinderGeometry(7, 12, 40, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
    lightShaft.position.set(86, 20, 66);
    group.add(lightShaft);
    const entrance = disc(16, 0x6a7488, 0.02);
    entrance.position.set(86, 0.02, 66);
    group.add(entrance);
    scatter(group, 60, 20, 104, (x, z) => {
      const stal = new THREE.Mesh(new THREE.ConeGeometry(R(0.6, 1.4), R(3, 9), 6), mat(0x7c8aa8));
      stal.position.set(x, R(1.2, 4), z);
      stal.castShadow = true;
      return stal;
    });
    scatter(group, 54, 16, 104, (x, z) => {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.5, 1.8), 0), mat(pick([0x9fe8ff, 0xc8b6ff, 0xa8f0d8]), { emissive: 0x4fa8d0, emissiveIntensity: 0.35, transparent: true, opacity: 0.95 }));
      c.position.set(x, R(0.3, 2.4), z);
      c.rotation.y = R(0, 3);
      return c;
    });
    for (const [x, z, r] of [[-30, 20, 12], [30, -30, 10], [6, 60, 8]]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat(0x7fd6e8, { transparent: true, opacity: 0.75, emissive: 0x2f8aa8, emissiveIntensity: 0.35 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.03, z);
      group.add(pool);
    }
    for (const [x, z, s] of [[-56, -34, 2.6], [40, 24, 2.2], [-20, 62, 2.0], [62, -52, 2.8], [-74, 6, 2.1]]) {
      const col = cyl(3.0 * s, 3.8 * s, 16 * s, 0x7a88a6, 8);
      col.position.set(x, 8 * s, z);
      col.castShadow = true;
      col.userData.collide = 3.4 * s;
      add(col);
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
      group.add(og);
      ores.push({ x, z, mesh: og, idx: i, mined: false, respawnT: 0 });
    });
    add(mountains(radius + 26, 0x8b98b2, 1.4));
    ambient = { fly: fireflies(90, 0x9fe8ff, 100, 12), petal: petals(40, 0xbfe9ff, 100, 18) };
    groundColor = 0x8e9cba;
  /* ── 고대 사막 ───────────────────────────── */
  } else if (zoneId === 'desert') {
    radius = 130;
    add(disc(360, 0xc9a86e));
    // 거대 피라미드
    add(pyramid(20, -88, 50, 42));
    for (const [x, z, s] of [[-70, -50, 1.6], [62, -62, 1.2], [-96, 40, 1.4], [84, 44, 1.1]]) {
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(8 * s, 10 * s, 4), mat(0xe0c48f));
      pyr.position.set(x, 5 * s, z);
      pyr.rotation.y = Math.PI / 4;
      pyr.userData.collide = 5 * s;
      add(pyr);
    }
    // 오아시스
    const oasis = disc(18, 0x7fd6c6, 0.03);
    oasis.position.set(62, 0.03, 40);
    group.add(oasis);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const palm = new THREE.Group();
      const trunk = cyl(0.22, 0.36, 6.2, 0xb08a5a, 6);
      trunk.position.y = 3.1; trunk.rotation.z = R(-0.14, 0.14);
      palm.add(trunk);
      for (let k = 0; k < 7; k++) {
        const leaf = box(2.6, 0.12, 0.7, 0x7fc06a);
        leaf.position.set(Math.cos((k / 7) * 6.28) * 1.1, 6.3, Math.sin((k / 7) * 6.28) * 1.1);
        leaf.rotation.y = (k / 7) * 6.28;
        leaf.rotation.z = 0.35;
        palm.add(leaf);
      }
      palm.position.set(62 + Math.cos(a) * 15, 0, 40 + Math.sin(a) * 15);
      palm.userData.collide = 0.6;
      add(palm);
    }
    scatter(group, 20, 25, 120, (x, z) => {
      const dune = sph(R(10, 22), 0xf0cf9a, {}, 12);
      dune.scale.y = R(0.22, 0.4);
      dune.position.set(x, 0.05, z);
      return dune;
    }, { avoid: (x, z) => Math.hypot(x - 20, z + 88) < 66 || (x < 0 && Math.abs(z) < 34) || (x > -30 && Math.abs(z + 34) < 30) });
    // 모래 물결과 잔돌 — 넓은 사막 바닥에 결을 준다
    for (let i = 0; i < 90; i++) {
      const a = R(0, Math.PI * 2), r = R(16, radius - 10);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.hypot(x - 20, z + 88) < 52) continue;
      const ripple = new THREE.Mesh(new THREE.CircleGeometry(R(2.4, 9), 12), mat(pick([0xd0b07a, 0xd8bc84, 0xc9a86e]), { transparent: true, opacity: 0.55 }));
      ripple.rotation.x = -Math.PI / 2;
      ripple.position.set(x, 0.025, z);
      ripple.scale.y = R(0.3, 0.7);
      group.add(ripple);
    }
    scatter(group, 18, 20, radius - 12, (x, z) => rocks(x, z, R(0.8, 1.8), 0xb8a078));
    // 호숫가에서 피라미드로 이어지는 사막 길
    const roadDir = new THREE.Vector2(110, -60);
    const roadLen = roadDir.length();
    const road = box(14, 0.05, roadLen, 0xd8b87a);
    road.position.set(-55, 0.04, -30);
    road.rotation.y = Math.atan2(roadDir.x, roadDir.y);
    group.add(road);
    // 길잡이 오벨리스크
    for (const [x, z] of [[-70, 6], [-42, -14], [-14, -36]]) {
      const ob = new THREE.Group();
      const shaft = box(1.6, 9, 1.6, 0xd8c197); shaft.position.y = 4.5;
      const tip = cone(1.0, 2.2, 0xf0d898, 4); tip.position.y = 10.1; tip.rotation.y = Math.PI / 4;
      ob.add(shaft, tip);
      ob.position.set(x, 0, z);
      ob.userData.collide = 1.2;
      add(ob);
    }
    // 유적 기둥
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const col = new THREE.Group();
      const base = box(2.2, 0.6, 2.2, 0xd8c197); base.position.y = 0.3;
      const shaft = cyl(0.75, 0.9, 8.0, 0xd8c197, 8); shaft.position.y = 4.3;
      const cap = box(2.0, 0.6, 2.0, 0xcbb488); cap.position.y = 8.4;
      col.add(base, shaft, cap);
      col.position.set(Math.cos(a) * 78, 0, Math.sin(a) * 78);
      col.userData.collide = 1.4;
      add(col);
    }
    // 서쪽 호숫가 (푸른 물로 이어짐)
    const shore = disc(26, 0x6fb8c8, 0.01);
    shore.position.set(-116, 0.01, 0);
    group.add(shore);
    add(mountains(radius + 28, 0xe4c99a, 1.4));
    ambient = { petal: petals(50, 0xfff0b8, 125, 18), fly: fireflies(40, 0xffffc0, 110, 5) };
    groundColor = 0xf3d8a4;
  /* ── 심층 용암 호수 ──────────────────────── */
  } else if (zoneId === 'lava') {
    radius = 112;
    add(disc(320, 0x3a2a28));
    // 큰 용암 호수
    for (const [x, z, r] of [[-30, -18, 34], [46, 26, 20], [-60, 46, 16], [20, -70, 14]]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 40), mat(0xff7a3a, { transparent: true, opacity: 0.95, emissive: 0xff4a1a, emissiveIntensity: 0.8 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.04, z);
      group.add(pool);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r + 0.4, 0.7, 6, 36), mat(0x2a2222));
      rim.rotation.x = -Math.PI / 2; rim.position.set(x, 0.15, z);
      group.add(rim);
      for (let k = 0; k < 14; k++) {
        const ember = sph(R(0.1, 0.25), 0xffc07a, { emissive: 0xff6a2a, emissiveIntensity: 1 }, 6);
        ember.position.set(x + R(-r * 0.7, r * 0.7), R(0.6, 3.4), z + R(-r * 0.7, r * 0.7));
        group.add(ember);
      }
    }
    scatter(group, 60, 16, 106, (x, z) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(R(1.0, 2.8), 0), mat(pick([0x2e2a2c, 0x3a3336, 0x272326])));
      rock.position.set(x, R(0.2, 0.9), z);
      rock.scale.y = 0.8;
      rock.castShadow = true;
      return rock;
    });
    for (let i = 0; i < 12; i++) {
      const a = R(0, Math.PI * 2), r = R(30, 100);
      const crack = box(R(6, 16), 0.06, R(0.6, 1.4), 0xff7a3a);
      crack.material = new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.8 });
      crack.position.set(Math.cos(a) * r, 0.04, Math.sin(a) * r);
      crack.rotation.y = R(0, 3);
      group.add(crack);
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
    add(mountains(radius + 26, 0x8a5a4a, 1.4));
    ambient = { petal: petals(60, 0xffc2b0, 105, 20), fly: fireflies(80, 0xffd0a0, 100, 9) };
    groundColor = 0xb08a72;
  /* ── 나락화 ──────────────────────────────── */
  } else if (zoneId === 'abyss') {
    radius = 100;
    add(disc(320, 0x241a2e));
    // 하얀 용암 균열
    for (let i = 0; i < 34; i++) {
      const a = R(0, Math.PI * 2), r = R(16, 96);
      const crack = box(R(5, 16), 0.06, R(0.8, 2.0), 0xf0ecff);
      crack.material = new THREE.MeshBasicMaterial({ color: 0xf0ecff, transparent: true, opacity: 0.85 });
      crack.position.set(Math.cos(a) * r, 0.05, Math.sin(a) * r);
      crack.rotation.y = R(0, 3);
      group.add(crack);
    }
    scatter(group, 50, 16, 96, (x, z) => {
      const h = R(8, 26);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(R(1.2, 3.0), h, 5), mat(0x3a2438));
      spike.position.set(x, h / 2 - 0.5, z);
      spike.rotation.z = R(-0.2, 0.2);
      return spike;
    });
    for (const [x, y, z, s] of [[-46, 16, -34, 4.0], [42, 22, 12, 5.0], [-18, 26, 48, 3.4], [56, 14, -52, 3.8]]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), mat(0x3a2438));
      rock.position.set(x, y, z);
      rock.scale.y = 0.6;
      group.add(rock);
      const glow = new THREE.PointLight(0xf0ecff, 1.0, 34, 2);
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
    add(mountains(radius + 26, 0x2a1a2a, 1.4));
    ambient = { petal: petals(60, 0xf0ecff, 95, 20, 0.18), fly: fireflies(80, 0xffb0a0, 90, 10) };
    groundColor = 0x4a2a3a;
  /* ── 메이플 월드 ─────────────────────────── */
  } else if (zoneId === 'maple') {
    radius = 120;
    add(disc(340, 0x87975f));
    const path = box(16, 0.08, 220, 0xe6d3b8);
    path.position.set(0, 0.03, 0);
    group.add(path);
    // 거대 단풍나무
    add(giantMaple(34, 24, 2.4));
    add(giantMaple(-46, -18, 2.0));
    add(giantMaple(52, -66, 1.8));
    add(giantMaple(-30, 66, 1.7));
    scatter(group, 46, 18, 114, (x, z) => tree(x, z, R(1.8, 3.2), pick([0xd98fa6, 0xe3a8bb, 0xc97f98]), false), { clear: 10, avoid: (x, z) => Math.abs(x) < 10 });
    scatter(group, 50, 8, 110, (x, z) => flowerPatch(x, z, pick([0xffb7cd, 0xffffff, 0xffd6e4])));
    // 도조로 가는 토리이
    for (const z of [-40, -78]) {
      const torii = new THREE.Group();
      const p1 = cyl(0.5, 0.62, 11, 0xd04a5a, 8); p1.position.set(-5.2, 5.5, 0);
      const p2 = p1.clone(); p2.position.x = 5.2;
      const top = box(13, 0.6, 0.9, 0xd04a5a); top.position.y = 11.1;
      const top2 = box(11.4, 0.45, 0.8, 0xb83a4a); top2.position.y = 9.9;
      torii.add(p1, p2, top, top2);
      torii.position.set(0, 0, z);
      group.add(torii);
    }
    const yard = disc(14, 0xcbb488, 0.02); yard.position.set(44, 0.02, -12); group.add(yard);
    add(mountains(radius + 28, 0xbed3a6, 1.4));
    ambient = { petal: petals(160, 0xffc2d8, 118, 26, 0.26), fly: fireflies(50, 0xfff0c0, 100, 8) };
    groundColor = 0xc9dcae;
  /* ── 무사관 ──────────────────────────────── */
  } else if (zoneId === 'dojo') {
    radius = 110;
    add(disc(320, 0x5a3a3a));
    const path = box(18, 0.10, 220, 0xb0a090);
    path.position.set(0, 0.07, 0);
    group.add(path);
    add(dojoHall(0, -74, 0));
    for (const side of [-1, 1]) {
      const wing = box(16, 5.4, 14, 0x2a1a20);
      wing.position.set(side * 30, 2.7, -60);
      wing.userData.collide = 8;
      add(wing);
      const wingRoof = new THREE.Mesh(new THREE.ConeGeometry(12.5, 4.2, 4), mat(0x181014));
      wingRoof.position.set(side * 30, 7.8, -60);
      wingRoof.rotation.y = Math.PI / 4;
      group.add(wingRoof);
      const glow = new THREE.PointLight(0xff6a4a, 1.2, 26, 2);
      glow.position.set(side * 24, 5, -52);
      group.add(glow);
    }
    // 바닥 돌결
    for (let i = 0; i < 26; i++) {
      const z = 86 - i * 6;
      const tile = box(16.4, 0.02, 0.55, i % 2 ? 0x8a7a70 : 0x9a8a7e);
      tile.position.set(0, 0.13, z);
      group.add(tile);
    }
    // 참배길 토리이
    for (const z of [72, 44, 16, -12, -40]) {
      const torii = new THREE.Group();
      const p1 = cyl(0.55, 0.7, 12, 0xd04a5a, 8); p1.position.set(-6.4, 6, 0);
      const p2 = p1.clone(); p2.position.x = 6.4;
      const top = box(15.5, 0.7, 1.0, 0xd04a5a); top.position.y = 12.1;
      const top2 = box(13.6, 0.5, 0.9, 0xb83a4a); top2.position.y = 10.8;
      torii.add(p1, p2, top, top2);
      torii.position.set(0, 0, z);
      group.add(torii);
    }
    for (let z = 80; z >= -60; z -= 20) {
      for (const side of [-1, 1]) add(lantern(side * 11, z, 0xff8a7a, 1.3));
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
      for (let k = 0; k < 4; k++) {
        const st = cyl(0.16, 0.2, R(8, 14), 0x7fa05a, 5);
        st.position.set(R(-1.4, 1.4), 6, R(-1.4, 1.4));
        bamboo.add(st);
      }
      bamboo.position.set(Math.cos(a) * 94, 0, Math.sin(a) * 94);
      group.add(bamboo);
    }
    add(mountains(radius + 26, 0x6a4a52, 1.4));
    ambient = { petal: petals(110, 0xff8a9a, 108, 22), fly: fireflies(60, 0xff9a6a, 100, 9) };
    groundColor = 0x7a5a52;
  /* ── 파라밤 빙하 ─────────────────────────── */
  } else if (zoneId === 'glacier') {
    radius = 120;
    add(disc(340, 0xd8e4ee));
    const ice = disc(26, 0xbfe9ff, 0.02);
    ice.position.set(-52, 0.02, 34);
    group.add(ice);
    scatter(group, 46, 16, 114, (x, z) => tree(x, z, R(1.6, 3.0), 0x8fbfa0, true), { avoid: (x, z) => Math.hypot(x + 52, z - 34) < 34 });
    scatter(group, 44, 18, 114, (x, z) => {
      const cry = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.8, 2.6), 0), mat(0xbfe9ff, { emissive: 0x6fb8e0, emissiveIntensity: 0.4, transparent: true, opacity: 0.95 }));
      cry.position.set(x, R(0.4, 2.0), z);
      return cry;
    });
    for (const [x, z] of [[-12, 12], [14, 18], [-20, -14], [24, -6], [-4, 40], [30, 34]]) {
      const s = new THREE.Group();
      const b1 = sph(0.9, 0xf4fbff, {}, 10); b1.position.y = 0.9;
      const b2 = sph(0.66, 0xf4fbff, {}, 10); b2.position.y = 2.1;
      const b3 = sph(0.48, 0xf4fbff, {}, 9); b3.position.y = 3.0;
      const nose = cone(0.09, 0.4, 0xff8a3a, 5); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.96, 0.54);
      const hat = cyl(0.3, 0.34, 0.24, 0x2a2a34, 8); hat.position.y = 3.5;
      s.add(b1, b2, b3, nose, hat);
      s.position.set(x, 0, z);
      group.add(s);
    }
    add(campfire(-10, 14));
    add(mountains(radius + 28, 0xdfeaf5, 1.4));
    ambient = { petal: petals(180, 0xffffff, 118, 26, 0.24), fly: fireflies(50, 0xbfe9ff, 100, 9) };
    groundColor = 0xeef6ff;
  /* ── 빙하의 일각지대 ─────────────────────── */
  } else if (zoneId === 'edge') {
    radius = 120;
    add(disc(340, 0xdce8f4));
    scatter(group, 42, 16, 114, (x, z) => {
      const h = R(10, 34);
      const spike = new THREE.Mesh(new THREE.ConeGeometry(R(1.4, 3.4), h, 5), mat(0xcfe8f7, { transparent: true, opacity: 0.96, emissive: 0x6fb8e0, emissiveIntensity: 0.15 }));
      spike.position.set(x, h / 2 - 1, z);
      return spike;
    });
    scatter(group, 40, 14, 112, (x, z) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(R(1.2, 3.2), 0), mat(0x9fb8cc));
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
    add(mountains(radius + 28, 0xe8f2fa, 1.4));
    ambient = { petal: petals(200, 0xffffff, 118, 28, 0.24), fly: fireflies(40, 0xbfe9ff, 100, 8) };
    groundColor = 0xf2f8ff;
  /* ── 겨울성 1·2·3관문 ────────────────────── */
  } else if (zoneId === 'winter1' || zoneId === 'winter2' || zoneId === 'winter3') {
    const is3 = zoneId === 'winter3';
    const is2 = zoneId === 'winter2';
    radius = 105;
    add(disc(340, is3 ? 0xe0ecf8 : 0xd8e8f5));
    const wallR = 92;
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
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
      const tile = box(22, 0.02, 0.5, i % 2 ? 0xa8c4dc : 0xb8d4e8);
      tile.position.set(0, 0.12, z);
      group.add(tile);
    }
    for (const rr of [[18, 18.6], [9, 9.4]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(rr[0], rr[1], 56), mat(is3 ? 0xfff0a0 : 0x9fd8ff, { transparent: true, opacity: 0.55 }));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
      group.add(ring);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const col = cyl(1.4, 1.7, R(18, 26), 0xcfe4f4, 8);
      col.position.set(Math.cos(a) * 44, 12, Math.sin(a) * 44);
      col.userData.collide = 1.8;
      add(col);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), mat(0x8fd0f0, { emissive: 0x4fa8d0, emissiveIntensity: 0.7 }));
      cap.position.set(Math.cos(a) * 44, 25, Math.sin(a) * 44);
      group.add(cap);
    }
    // 참배로 깃발과 얼음 기둥
    for (let z = 64; z >= -70; z -= 16) {
      for (const side of [-1, 1]) {
        const banner = box(0.16, 6.5, 2.6, is3 ? 0x9fd8ff : 0x6f9fc8);
        banner.position.set(side * 10, 3.4, z);
        group.add(banner);
        const pole = cyl(0.1, 0.12, 7.5, 0xbfd8e8, 5);
        pole.position.set(side * 10, 3.7, z);
        group.add(pole);
      }
    }
    for (let i = 0; i < 10; i++) {
      const side = i % 2 ? 1 : -1;
      const z = 70 - Math.floor(i / 2) * 26;
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.4, 12, 5), mat(0xa8d8f0, { transparent: true, opacity: 0.9, emissive: 0x6fb8e0, emissiveIntensity: 0.2 }));
      spire.position.set(side * 22, 6, z);
      group.add(spire);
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
      const step = box(30, 2, 20, 0xcfe2f0); step.position.y = 1;
      const chair = box(14, 18, 10, 0xeaf6ff); chair.position.y = 11;
      const back = box(15, 20, 2, 0xd8ecfa); back.position.set(0, 16, -5.5);
      const crown = cone(6, 8, 0x9fd8ff, 6); crown.position.y = 26;
      throne.add(step, chair, back, crown);
      throne.position.set(0, 0, -68);
      throne.userData.collide = 12;
      add(throne);
      // 큐브 받침대
      const ped = cyl(7, 8, 3, 0xbfe0f0, 8);
      ped.position.set(0, 1.5, -44);
      ped.userData.collide = 7;
      add(ped);
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.8, 1.8), 0), mat(0xd8f0ff, { emissive: 0x8fd0f0, emissiveIntensity: 0.6, transparent: true, opacity: 0.9 }));
        shard.position.set(Math.cos(a) * 26, R(8, 20), Math.sin(a) * 26);
        group.add(shard);
      }
    }
    add(campfire(-14, 20));
    add(mountains(radius + 26, 0xe4eef8, 1.3));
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
      const bush = sph(R(0.5, 1.2), zoneId === 'glacier' ? 0xdcecf5 : pick([0x7fc06a, 0x8fd17a, 0x6fbf6a]), {}, 6);
      bush.position.set(bx, R(0.1, 0.3), bz);
      bush.scale.y = 0.7;
      group.add(bush);
    }
  }

  /* 먼 지평선 */
  if (zoneId !== 'cave' && zoneId !== 'abyss' && zoneId !== 'bluewater' && !zoneId.startsWith('winter')) {
    const base = new THREE.Color(groundColor);
    const farCol = base.clone().multiplyScalar(0.82);
    for (let i = 0; i < 100; i++) {
      const a = R(0, Math.PI * 2), r = R(radius + 18, radius + 120);
      const b = sph(R(4, 10), farCol.getHex(), {}, 5);
      b.position.set(Math.cos(a) * r, R(0.3, 1.8), Math.sin(a) * r);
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
    add(portal(g.x, g.z, col, g.label, Math.atan2(g.x, g.z), g.kind));
    portals.push({ to: g.to, x: g.x, z: g.z, label: g.label, via: g.via, kind: g.kind });
    gateScenery(zoneId, g, group, radius);
    const len = Math.hypot(g.x, g.z);
    if (len > 12) {
      const roadCol = (zone.palette && zone.palette.path) || 0x9a8f78;
      const road = box(zoneId === 'luna' ? 7 : 6, 0.06, len - 10, roadCol);
      road.position.set(g.x / 2, 0.04, g.z / 2);
      road.rotation.y = Math.atan2(g.x, g.z);
      group.add(road);
    }
  }

  groundDetail(zoneId, radius, group);
  perimeter(zoneId, radius, portals, group);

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
  if (zoneId === 'luna') {
    for (let i = 1; i <= 4; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(5.4 * i, 5.55 * i, 48), mat(0x9d917b));
      ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
      group.add(ring);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const path = box(3.4, 0.04, 20, 0xc0b295);
      path.position.set(Math.cos(a) * 20, 0.03, Math.sin(a) * 20);
      path.rotation.y = -(a + Math.PI / 2);
      group.add(path);
    }
  } else if (zoneId === 'goblin' || zoneId === 'maple') {
    for (let i = 0; i < 30; i++) {
      const a = R(0, Math.PI * 2), r = R(12, radius - 8);
      const patch = new THREE.Mesh(new THREE.CircleGeometry(R(2.0, 6.0), 10), mat(0x6f9a52, { transparent: true, opacity: 0.55 }));
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      group.add(patch);
    }
  } else if (zoneId === 'cave') {
    for (let i = 0; i < 40; i++) {
      const a = R(0, Math.PI * 2), r = R(18, radius - 6);
      const slab = new THREE.Mesh(new THREE.CircleGeometry(R(1.6, 3.6), 7), mat(pick([0x525d72, 0x5a6579, 0x495264])));
      slab.rotation.x = -Math.PI / 2;
      slab.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      group.add(slab);
    }
  } else if (zoneId === 'desert') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const stone = box(10, 0.06, 4.0, 0xcbb488);
      stone.position.set(Math.cos(a) * 60, 0.03, Math.sin(a) * 60);
      stone.rotation.y = -(a + Math.PI / 2);
      group.add(stone);
    }
  } else if (zoneId === 'lava' || zoneId === 'abyss') {
    for (let i = 0; i < 36; i++) {
      const a = R(0, Math.PI * 2), r = R(10, radius - 6);
      const slab = new THREE.Mesh(new THREE.CircleGeometry(R(1.2, 3.0), 6), mat(zoneId === 'abyss' ? pick([0x2a1a2a, 0x34203a, 0x231626]) : pick([0x2e2a2c, 0x3a3336, 0x272326])));
      slab.rotation.x = -Math.PI / 2;
      slab.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      group.add(slab);
    }
  } else if (zoneId === 'glacier' || zoneId === 'edge' || zoneId.startsWith('winter')) {
    for (let i = 0; i < 24; i++) {
      const a = R(0, Math.PI * 2), r = R(12, radius - 8);
      const ice = new THREE.Mesh(new THREE.CircleGeometry(R(2.4, 7), 8), mat(0xcfe8f7, { transparent: true, opacity: 0.7 }));
      ice.rotation.x = -Math.PI / 2;
      ice.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      group.add(ice);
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
  }
}

export function makeClouds() {
  const g = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const c = cloud(R(-200, 200), R(60, 100), R(-200, 200), R(3, 6));
    g.add(c);
  }
  return g;
}

export function updateClouds(clouds, dt) {
  clouds.children.forEach((c) => {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 210) c.position.x = -210;
  });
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
