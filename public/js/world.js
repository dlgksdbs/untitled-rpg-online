/* 광활한 단계별 사냥터 — 파스텔 자연 풍경, 먼 산·구름·꽃잎/반딧불
   마을 → 고블린 숲 → 수정 동굴 → 사막 오아시스 → 온천 용암 호수 → 단풍 무림관 → 서리 성채 */
import * as THREE from '../vendor/three.module.min.js';
import { box, sph, cone, cyl, mat } from './actors.js';
import { ZONE_BY_ID, GATES } from './data.js';

const R = (a, b) => a + Math.random() * (b - a);
let DOT_TEX = null;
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
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
let GATE_CLEAR = [];   // 문·길을 비워 둘 위치(구역을 만들 때 설정)

function groundDisc(radius, color, y = 0) {
  const g = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), mat(color));
  g.rotation.x = -Math.PI / 2;
  g.position.y = y;
  g.receiveShadow = true;
  return g;
}

function tree(x, z, s = 1, blossom = false, pine = false) {
  const g = new THREE.Group();
  const trunk = cyl(0.18 * s, 0.28 * s, 1.7 * s, 0x9a7350, 7);
  trunk.position.y = 0.85 * s;
  if (pine) {
    for (let i = 0; i < 3; i++) {
      const layer = cone((1.25 - i * 0.3) * s, 1.4 * s, i === 0 ? 0x6fae7c : 0x82c08a, 7);
      layer.position.y = (1.5 + i * 0.85) * s;
      g.add(layer);
    }
  } else {
    const leafColors = blossom ? [0xd98fa6, 0xe3a8bb, 0xc97f98] : [0x5f9a4a, 0x74ad57, 0x4f8a3f];
    for (let i = 0; i < 3; i++) {
      const blob = sph(R(0.7, 1.05) * s, pick(leafColors), {}, 10);
      blob.position.set(R(-0.5, 0.5) * s, (1.7 + i * 0.45) * s, R(-0.5, 0.5) * s);
      blob.scale.y = 0.82;
      g.add(blob);
    }
  }
  g.add(trunk);
  g.position.set(x, 0, z);
  g.userData.collide = 0.45 * s;
  return g;
}

function flowerPatch(x, z, color, n = 7) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const f = sph(0.08, color, {}, 6);
    f.position.set(R(-1.1, 1.1), 0.09, R(-1.1, 1.1));
    const stem = cyl(0.014, 0.014, 0.2, 0x6fbf6a, 4);
    stem.position.copy(f.position).y += 0.02;
    g.add(f, stem);
  }
  g.position.set(x, 0, z);
  return g;
}

function house(x, z, rot, roofColor, wallColor = 0xfff2d8, s = 1) {
  const g = new THREE.Group();
  const body = box(3.6 * s, 2.4 * s, 3.0 * s, wallColor);
  body.position.y = 1.2 * s;
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.9 * s, 1.9 * s, 4), mat(roofColor));
  roof.position.y = 3.3 * s;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  const door = box(0.9 * s, 1.4 * s, 0.1 * s, 0x9a7350);
  door.position.set(0, 0.7 * s, 1.53 * s);
  const win1 = box(0.6 * s, 0.55 * s, 0.06 * s, 0xa8d8f0);
  win1.position.set(-1.1 * s, 1.5 * s, 1.53 * s);
  const win2 = win1.clone(); win2.position.x = 1.1 * s;
  const chimney = box(0.4 * s, 1.0 * s, 0.4 * s, 0xe8b8a8);
  chimney.position.set(1.0 * s, 3.3 * s, -0.6 * s);
  g.add(body, roof, door, win1, win2, chimney);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 2.3 * s;
  return g;
}

function shopStall(x, z, rot) {
  const g = new THREE.Group();
  const counter = box(2.6, 0.95, 1.1, 0xd8b98a);
  counter.position.y = 0.48;
  const post1 = box(0.13, 2.3, 0.13, 0x9a7350); post1.position.set(-1.2, 1.15, -0.5);
  const post2 = post1.clone(); post2.position.x = 1.2;
  const roof = box(3.1, 0.18, 1.7, 0xffb7cd);
  roof.position.y = 2.35;
  const roof2 = box(1.5, 0.18, 1.7, 0xffd6e4);
  roof2.position.set(0, 2.55, 0);
  g.add(counter, post1, post2, roof, roof2);
  for (let i = 0; i < 4; i++) {
    const jar = cyl(0.1, 0.12, 0.24, [0xffa9bd, 0xa8e6cf, 0xffe4a0, 0xbfe9ff][i], 8);
    jar.position.set(-0.75 + i * 0.5, 1.08, 0.1);
    g.add(jar);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 1.5;
  return g;
}

function anvilSet(x, z, rot) {
  const g = new THREE.Group();
  const base = cyl(0.36, 0.48, 0.75, 0x6a6a72, 8);
  base.position.y = 0.38;
  const top = box(0.95, 0.26, 0.48, 0x8a8a94);
  top.position.y = 0.86;
  const horn = cone(0.15, 0.42, 0x8a8a94, 8);
  horn.rotation.z = -Math.PI / 2;
  horn.position.set(0.64, 0.88, 0);
  const fire = sph(0.45, 0xffb27f, { emissive: 0xff7a3a, emissiveIntensity: 0.9 }, 10);
  fire.position.set(-1.7, 0.55, -0.5);
  fire.scale.y = 0.7;
  const stone = cyl(0.55, 0.68, 0.32, 0x9a9aa2, 8);
  stone.position.set(-1.7, 0.2, -0.5);
  g.add(base, top, horn, fire, stone);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData.collide = 1.1;
  return g;
}

function fountain(x, z) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.6, 0.6, 24), mat(0xd8d2c2));
  ring.position.y = 0.3;
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.15, 28), mat(0x9fe0f0, { transparent: true, opacity: 0.86 }));
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.55;
  const pillar = cyl(0.32, 0.44, 1.3, 0xe6e0d0, 10);
  pillar.position.y = 1.1;
  const top = sph(0.46, 0xa8e8f8, { transparent: true, opacity: 0.9 }, 12);
  top.position.y = 1.95;
  g.add(ring, water, pillar, top);
  g.position.set(x, 0, z);
  g.userData.collide = 2.4;
  return g;
}

function lantern(x, z, color = 0xffe4a8) {
  const g = new THREE.Group();
  const post = cyl(0.08, 0.1, 2.6, 0x7a6a5a, 6);
  post.position.y = 1.3;
  const lamp = sph(0.24, color, { emissive: color, emissiveIntensity: 0.9 }, 10);
  lamp.position.y = 2.65;
  const cap = cone(0.33, 0.22, 0x7a6a5a, 8);
  cap.position.y = 2.92;
  g.add(post, lamp, cap);
  g.position.set(x, 0, z);
  return g;
}

function torch(x, z, color = 0xffb27f) {
  const g = new THREE.Group();
  const pole = cyl(0.07, 0.09, 1.9, 0x8a6a45, 6);
  pole.position.y = 0.95;
  const flame = sph(0.2, color, { emissive: color, emissiveIntensity: 1 }, 8);
  flame.position.y = 2.0;
  flame.scale.y = 1.5;
  const light = new THREE.PointLight(color, 0.9, 12, 2);
  light.position.y = 2.0;
  g.add(pole, flame, light);
  g.position.set(x, 0, z);
  return g;
}

function portal(x, z, color, label, rot = 0) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.2, 10, 32), mat(color, { emissive: color, emissiveIntensity: 0.4 }));
  ring.position.y = 1.9;
  const inner = new THREE.Mesh(new THREE.CircleGeometry(1.32, 28), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, side: THREE.DoubleSide }));
  inner.position.y = 1.9;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 2.0, 0.28, 18), mat(0xe6e0d0));
  base.position.y = 0.14;
  const marker = new THREE.Group();
  const mBall = sph(0.23, color, { emissive: color, emissiveIntensity: 1 }, 8);
  marker.add(mBall);
  marker.position.y = 3.6;
  g.add(ring, inner, base, marker);
  g.position.set(x, 0, z);
  g.rotation.y = rot;
  g.userData = { portal: { label, color }, marker, ring };
  return g;
}

function campfire(x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const s = sph(0.17, 0x9a9aa2, {}, 6);
    s.position.set(Math.cos(a) * 0.6, 0.08, Math.sin(a) * 0.6);
    g.add(s);
  }
  const wood1 = box(0.75, 0.13, 0.13, 0x8a6a45); wood1.position.y = 0.13; wood1.rotation.y = 0.6;
  const wood2 = wood1.clone(); wood2.rotation.y = -0.6;
  const flame = sph(0.32, 0xffb27f, { emissive: 0xff7a3a, emissiveIntensity: 1 }, 10);
  flame.position.y = 0.38; flame.scale.y = 1.5;
  const light = new THREE.PointLight(0xffb27f, 1.3, 14, 2);
  light.position.y = 0.9;
  g.add(wood1, wood2, flame, light);
  g.position.set(x, 0, z);
  g.userData.flame = flame;
  return g;
}

function cloud(x, y, z, s) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const p = sph(R(1.0, 1.8) * s, 0xffffff, { transparent: true, opacity: 0.9, depthWrite: false }, 10);
    p.position.set(R(-1.9, 1.9) * s, R(-0.2, 0.5) * s, R(-0.8, 0.8) * s);
    p.scale.y = 0.5;
    g.add(p);
  }
  g.position.set(x, y, z);
  g.userData.speed = R(0.3, 0.8);
  return g;
}

function mountains(radius, color) {
  const g = new THREE.Group();
  // 완만한 구릉: 지평선을 부드럽게
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2 + R(-0.05, 0.05);
    const r = radius * 0.82 + R(-10, 40);
    const hill = sph(R(40, 80), color, {}, 16);
    hill.scale.set(1, R(0.05, 0.1), 0.9);
    hill.position.set(Math.cos(a) * r, -2.5, Math.sin(a) * r);
    g.add(hill);
  }
  return g;
}

function rocks(x, z, s = 1, color = 0x9a9aa2) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(R(0.35, 0.75) * s, 0), mat(color));
    r.position.set(R(-0.7, 0.7) * s, R(0.1, 0.3) * s, R(-0.7, 0.7) * s);
    r.castShadow = true;
    g.add(r);
  }
  g.position.set(x, 0, z);
  g.userData.collide = 0.6 * s;
  return g;
}

function petals(count, color, radius, height) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const data = [];
  for (let i = 0; i < count; i++) {
    const x = R(-radius, radius), y = R(0.4, height), z = R(-radius, radius);
    pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
    data.push({ x, y, z, vy: R(0.3, 0.9), ph: R(0, 6.28), sp: R(0.5, 1.2) });
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color, size: 0.2, map: dotTexture(), alphaTest: 0.02, transparent: true, opacity: 0.8, depthWrite: false, sizeAttenuation: true });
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
  const m = new THREE.PointsMaterial({ color, size: 0.26, map: dotTexture(), transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending });
  const p = new THREE.Points(geo, m);
  p.userData = { data, kind: 'firefly', radius };
  return p;
}

function scatter(group, count, rMin, rMax, make, opts = {}) {
  let placed = 0, guard = 0;
  while (placed < count && guard++ < count * 8) {
    const a = R(0, Math.PI * 2), r = R(rMin, rMax);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.hypot(x, z - 22) < 12) continue;
    if (GATE_CLEAR.some((g) => Math.hypot(x - g.x, z - g.z) < 14)) continue;
    if (opts.avoid && opts.avoid(x, z)) continue;
    group.add(make(x, z));
    placed++;
  }
}

export function buildZone(zoneId) {
  const group = new THREE.Group();
  const colliders = [];
  const portals = [];
  let ambient = null;
  let radius = 70;
  let groundColor = 0xa8dd8f;

  const add = (obj) => {
    group.add(obj);
    if (obj.userData && obj.userData.collide) colliders.push({ x: obj.position.x, z: obj.position.z, r: obj.userData.collide });
    return obj;
  };

  const far = (dist) => (x, z) => Math.hypot(x, z) > dist;
  const nearCenter = (d) => (x, z) => Math.hypot(x, z) < d;
  const gates = GATES[zoneId] || [];
  GATE_CLEAR = gates;

  if (zoneId === 'village') {
    // 아담하고 알찬 마을: 길잡이·대장장이·상인·거래소가 한눈에 모인 중심 광장
    radius = 34;
    add(groundDisc(220, 0x8cc964));
    const plaza = groundDisc(9, 0xe2d0a6, 0.01);
    group.add(plaza);
    add(fountain(0, 0));
    add(house(-14, -8, 0.5, 0x9c5548, 0xd8cdb8, 1.0));
    add(house(13, -9, -0.5, 0x4f6076, 0xd8cdb8, 0.95));
    add(house(-15, 9, 1.1, 0x7a6a3f, 0xd8cdb8, 1.05));
    add(house(15, 8, -1.0, 0x5a4a5e, 0xd8cdb8, 0.95));
    add(shopStall(9, 4, -0.9));
    add(anvilSet(-8, 5, 0.9));
    add(campfire(-4, -6));
    // 작은 연못
    const pond = new THREE.Mesh(new THREE.CircleGeometry(4.5, 24), mat(0x9fe0f0, { transparent: true, opacity: 0.88 }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(16, 0.02, -15);
    group.add(pond);
    scatter(group, 20, 13, 33, (x, z) => tree(x, z, R(0.9, 1.5), Math.random() < 0.3), { avoid: nearCenter(13) });
    scatter(group, 26, 5, 32, (x, z) => flowerPatch(x, z, pick([0xffb7cd, 0xfff0b8, 0xbfe9ff, 0xd8c2ff, 0xffffff])));
    for (const [x, z] of [[-5, -3], [5, -3], [-13, 0], [13, 0], [-4, 8], [4, 8]]) add(lantern(x, z));
    scatter(group, 8, 12, 32, (x, z) => rocks(x, z, R(0.6, 1.1), 0xb9b4a8));
    add(mountains(178, 0xa6d6a0));
    ambient = { petal: petals(34, 0xffd0e0, 34, 14), fly: fireflies(40, 0xfff0a8, 30, 6) };
    groundColor = 0xa8dd8f;
  } else if (zoneId === 'forest') {
    radius = 70;
    add(groundDisc(220, 0x5e8a44));
    const pond = new THREE.Mesh(new THREE.CircleGeometry(8, 28), mat(0x9fe0f0, { transparent: true, opacity: 0.9 }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(-26, 0.02, 24);
    group.add(pond);
    scatter(group, 95, 14, 68, (x, z) => tree(x, z, R(1.1, 2.0), Math.random() < 0.12), { avoid: (x, z) => Math.hypot(x, z - 22) < 13 });
    scatter(group, 14, 15, 60, (x, z) => {
      const mush = new THREE.Group();
      const stem = cyl(0.1, 0.14, 0.34, 0xf3e6cc, 6); stem.position.y = 0.17;
      const cap = sph(0.28, pick([0xff9d9d, 0xffb7cd, 0xffe4a0]), {}, 10);
      cap.scale.y = 0.6; cap.position.y = 0.4;
      mush.add(stem, cap);
      mush.position.set(x, 0, z);
      return mush;
    });
    scatter(group, 34, 6, 64, (x, z) => flowerPatch(x, z, pick([0xffb7cd, 0xfff0b8, 0xffffff, 0xc8b6ff])));
    // 고블린 야영지 오두막
    for (const [x, z] of [[-20, -24], [16, -32], [30, 10], [-34, 18], [8, 34]]) {
      const hut = new THREE.Group();
      const b = sph(1.6, 0xc9b08a, {}, 10); b.scale.y = 0.85; b.position.y = 1.0;
      const roof = cone(2.0, 1.4, 0x8fbf7a, 10); roof.position.y = 2.4;
      const door = box(0.6, 0.9, 0.12, 0x6a5236); door.position.set(0, 0.6, 1.45);
      hut.add(b, roof, door);
      hut.position.set(x, 0, z);
      hut.userData.collide = 1.5;
      add(hut);
      add(campfire(x + 3.4, z + 1.5));
    }
    add(mountains(178, 0x92cc8b));
    ambient = { petal: petals(45, 0xffe9b8, 68, 16), fly: fireflies(60, 0xfff7c0, 60, 6) };
    groundColor = 0x9ed98a;
  } else if (zoneId === 'cave') {
    radius = 68;
    add(groundDisc(220, 0x5a6579));
    scatter(group, 54, 16, 64, (x, z) => {
      const stal = new THREE.Mesh(new THREE.ConeGeometry(R(0.4, 1.0), R(1.8, 5), 6), mat(0x7c8aa8));
      stal.position.set(x, R(0.9, 2.4), z);
      stal.castShadow = true;
      return stal;
    });
    scatter(group, 48, 14, 64, (x, z) => {
      const c = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.35, 1.2), 0), mat(pick([0x9fe8ff, 0xc8b6ff, 0xa8f0d8]), { emissive: 0x4fa8d0, emissiveIntensity: 0.35, transparent: true, opacity: 0.95 }));
      c.position.set(x, R(0.2, 1.6), z);
      c.rotation.y = R(0, 3);
      return c;
    });
    const pool = new THREE.Mesh(new THREE.CircleGeometry(9, 28), mat(0x7fd6e8, { transparent: true, opacity: 0.75, emissive: 0x2f8aa8, emissiveIntensity: 0.35 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(22, 0.03, -18);
    group.add(pool);
    // 거대 기둥
    for (const [x, z, s] of [[-30, -20, 2], [28, 18, 1.7], [-14, 34, 1.5], [36, -30, 2.2]]) {
      const col = cyl(2.2 * s, 2.8 * s, 10 * s, 0x7a88a6, 8);
      col.position.set(x, 5 * s, z);
      col.castShadow = true;
      col.userData.collide = 2.6 * s;
      add(col);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      add(torch(Math.cos(a) * 44, Math.sin(a) * 44, 0x9fe8ff));
    }
    add(mountains(178, 0x8b98b2));
    ambient = { fly: fireflies(70, 0x9fe8ff, 62, 9), petal: petals(30, 0xbfe9ff, 62, 14) };
    groundColor = 0x8e9cba;
  } else if (zoneId === 'desert') {
    radius = 74;
    add(groundDisc(220, 0xc9a86e));
    const oasis = new THREE.Mesh(new THREE.CircleGeometry(10, 30), mat(0x7fd6c6, { transparent: true, opacity: 0.9 }));
    oasis.rotation.x = -Math.PI / 2; oasis.position.set(26, 0.02, 20);
    group.add(oasis);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const palm = new THREE.Group();
      const trunk = cyl(0.15, 0.26, 3.8, 0xb08a5a, 6);
      trunk.position.y = 1.9;
      trunk.rotation.z = R(-0.14, 0.14);
      palm.add(trunk);
      for (let k = 0; k < 6; k++) {
        const leaf = box(1.6, 0.09, 0.46, 0x7fc06a);
        leaf.position.set(Math.cos((k / 6) * 6.28) * 0.7, 3.85, Math.sin((k / 6) * 6.28) * 0.7);
        leaf.rotation.y = (k / 6) * 6.28;
        leaf.rotation.z = 0.35;
        palm.add(leaf);
      }
      palm.position.set(26 + Math.cos(a) * 9.4, 0, 20 + Math.sin(a) * 9.4);
      palm.userData.collide = 0.45;
      add(palm);
    }
    scatter(group, 14, 18, 70, (x, z) => {
      const dune = sph(R(4, 9), 0xf0cf9a, {}, 10);
      dune.scale.y = R(0.2, 0.36);
      dune.position.set(x, 0.05, z);
      return dune;
    });
    for (const [x, z, s] of [[-40, -34, 1.8], [-18, -50, 1.2], [-56, -6, 1.4], [44, -40, 1.5]]) {
      const pyr = new THREE.Mesh(new THREE.ConeGeometry(4.2 * s, 5.4 * s, 4), mat(0xe8c98a));
      pyr.position.set(x, 2.7 * s, z);
      pyr.rotation.y = Math.PI / 4;
      pyr.castShadow = true;
      pyr.userData.collide = 3 * s;
      add(pyr);
    }
    add(campfire(-2, 6));
    add(mountains(178, 0xe4c99a));
    ambient = { petal: petals(36, 0xfff0b8, 72, 14), fly: fireflies(30, 0xffffc0, 64, 4) };
    groundColor = 0xf3d8a4;
  } else if (zoneId === 'spring') {
    radius = 70;
    add(groundDisc(220, 0x6a4a40));
    scatter(group, 22, 16, 66, (x, z) => {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(R(0.6, 1.4), 0), mat(0xa88a7a));
      rock.position.set(x, R(0.1, 0.5), z);
      rock.scale.y = 0.7;
      rock.castShadow = true;
      return rock;
    });
    for (const [x, z, r] of [[-18, 16, 7.5], [22, -16, 6], [6, 44, 5]]) {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(r, 30), mat(0x8fe0d8, { transparent: true, opacity: 0.86, emissive: 0x2fa8a0, emissiveIntensity: 0.2 }));
      pool.rotation.x = -Math.PI / 2; pool.position.set(x, 0.03, z);
      group.add(pool);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r + 0.25, 0.26, 6, 28), mat(0xb9a89a));
      rim.rotation.x = -Math.PI / 2; rim.position.set(x, 0.13, z);
      group.add(rim);
      for (let k = 0; k < 7; k++) {
        const st = sph(R(0.4, 0.75), 0xffffff, { transparent: true, opacity: 0.18, depthWrite: false }, 8);
        st.position.set(x + R(-r * 0.6, r * 0.6), R(1.0, 3.2), z + R(-r * 0.6, r * 0.6));
        group.add(st);
      }
    }
    scatter(group, 48, 12, 66, (x, z) => tree(x, z, R(1.0, 1.7), true), { avoid: (x, z) => Math.hypot(x, z - 22) < 13 });
    scatter(group, 18, 15, 62, (x, z) => {
      const lr = new THREE.Mesh(new THREE.DodecahedronGeometry(R(0.4, 0.9), 0), mat(0xffa15c, { emissive: 0xff6a2a, emissiveIntensity: 0.45 }));
      lr.position.set(x, 0.25, z);
      return lr;
    });
    for (const [x, z, rot] of [[0, 8, 0], [-30, -10, 0.5], [34, 20, -0.4]]) {
      const deck = box(9, 0.16, 4, 0xd8b98a); deck.position.set(x, 0.09, z); deck.rotation.y = rot;
      group.add(deck);
    }
    add(campfire(3, 3));
    add(mountains(178, 0xcda796));
    ambient = { petal: petals(44, 0xffc2b0, 68, 16), fly: fireflies(52, 0xffd0a0, 60, 6) };
    groundColor = 0xd9b09a;
  } else if (zoneId === 'dojo') {
    radius = 70;
    add(groundDisc(220, 0x87975f));
    const path = box(9, 0.06, 78, 0xe6d3b8);
    path.position.set(0, 0.03, 0);
    group.add(path);
    const hall = new THREE.Group();
    const base = box(14, 0.8, 10, 0x9a7a5a); base.position.y = 0.4;
    const bodyB = box(12, 4.6, 8.5, 0xf3e6cc); bodyB.position.y = 3.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(10.5, 3.4, 4), mat(0x6a4a62)); roof.position.y = 7.1; roof.rotation.y = Math.PI / 4;
    const steps = box(8, 0.5, 1.6, 0xc9b08a); steps.position.set(0, 0.25, 5.2);
    hall.add(base, bodyB, roof, steps);
    hall.position.set(0, 0, -52);
    hall.userData.collide = 7;
    add(hall);
    for (const z of [-24, 6, 34, 52]) {
      const torii = new THREE.Group();
      const pil1 = cyl(0.24, 0.3, 5.2, 0xe05a6a, 8); pil1.position.set(-2.8, 2.6, 0);
      const pil2 = pil1.clone(); pil2.position.x = 2.8;
      const top = box(6.8, 0.32, 0.46, 0xe05a6a); top.position.y = 5.3;
      const top2 = box(5.8, 0.24, 0.4, 0xd04a5a); top2.position.y = 4.7;
      torii.add(pil1, pil2, top, top2);
      torii.position.set(0, 0, z);
      group.add(torii);
    }
    scatter(group, 62, 12, 68, (x, z) => tree(x, z, R(1.1, 1.9), true), { avoid: (x, z) => Math.abs(x) < 8 || Math.hypot(x, z - 22) < 13 });
    scatter(group, 26, 6, 64, (x, z) => flowerPatch(x, z, pick([0xffb7cd, 0xffffff, 0xffd6e4])));
    for (const [x, z] of [[-6, 0], [6, 0], [-6, 20], [6, 20], [-9, -30], [9, -30]]) add(lantern(x, z, 0xffc2d4));
    add(mountains(178, 0xbed3a6));
    ambient = { petal: petals(90, 0xffc2d8, 70, 18), fly: fireflies(40, 0xfff0c0, 62, 6) };
    groundColor = 0xc9dcae;
  } else if (zoneId === 'winter') {
    radius = 72;
    add(groundDisc(220, 0xd8e4ee));
    const ice = new THREE.Mesh(new THREE.CircleGeometry(10, 30), mat(0xbfe9ff, { transparent: true, opacity: 0.82, emissive: 0x6fb8e0, emissiveIntensity: 0.2 }));
    ice.rotation.x = -Math.PI / 2; ice.position.set(-28, 0.03, 24);
    group.add(ice);
    const castle = new THREE.Group();
    const cbase = box(16, 6, 13, 0xe6f2ff); cbase.position.y = 3;
    const cbody = box(11, 8, 9, 0xf2f9ff); cbody.position.y = 10;
    const croof = new THREE.Mesh(new THREE.ConeGeometry(9, 6, 4), mat(0x9fc3e8)); croof.position.y = 17; croof.rotation.y = Math.PI / 4;
    castle.add(cbase, cbody, croof);
    for (const [x, z] of [[-7, 6], [7, 6], [-7, -6], [7, -6]]) {
      const tw = cyl(1.5, 1.8, 12, 0xe6f2ff, 8); tw.position.set(x, 6, z);
      const tr = cone(2.0, 3.2, 0xa9d8ff, 8); tr.position.set(x, 13.5, z);
      castle.add(tw, tr);
    }
    castle.position.set(0, 0, -56);
    castle.userData.collide = 8;
    add(castle);
    scatter(group, 54, 12, 68, (x, z) => tree(x, z, R(1.0, 1.8), false, true), { avoid: (x, z) => Math.hypot(x, z + 50) < 12 || Math.hypot(x, z - 30) < 13 });
    scatter(group, 24, 15, 66, (x, z) => {
      const cry = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.4, 1.1), 0), mat(0xbfe9ff, { emissive: 0x6fb8e0, emissiveIntensity: 0.4, transparent: true, opacity: 0.95 }));
      cry.position.set(x, R(0.2, 0.9), z);
      return cry;
    });
    const wallRing = 14;
    for (let i = 0; i < wallRing; i++) {
      const a = (i / wallRing) * Math.PI * 2;
      if (Math.abs(a - Math.PI * 1.5) < 0.3) continue;
      const wall = box(6, 4, 1.5, 0xd8e8f5);
      wall.position.set(Math.cos(a) * 58, 2, Math.sin(a) * 58);
      wall.rotation.y = -a;
      group.add(wall);
      const spire = cone(0.7, 2.2, 0xa9d8ff, 6);
      spire.position.set(Math.cos(a) * 58, 5, Math.sin(a) * 58);
      group.add(spire);
    }
    add(campfire(-6, 8));
    add(mountains(178, 0xdfeaf5));
    ambient = { petal: petals(110, 0xffffff, 70, 20), fly: fireflies(40, 0xbfe9ff, 64, 7) };
    groundColor = 0xeef6ff;
  }

  // 가까운 덤불
  if (zoneId !== 'cave' && zoneId !== 'desert') {
    const spawnY = zoneId === 'winter' ? 30 : (zoneId === 'village' ? 10 : 22);
    for (let i = 0; i < 70; i++) {
      const a = R(0, Math.PI * 2), r = R(10, 64);
      if (Math.hypot(Math.cos(a) * r, Math.sin(a) * r - spawnY) < 9) continue;
      const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
      if (GATE_CLEAR.some((g) => Math.hypot(bx - g.x, bz - g.z) < 12)) continue;
      const bush = sph(R(0.35, 0.85), zoneId === 'winter' ? 0xdcecf5 : pick([0x7fc06a, 0x8fd17a, 0x6fbf6a]), {}, 6);
      bush.position.set(bx, R(0.1, 0.25), bz);
      bush.scale.y = 0.7;
      group.add(bush);
    }
  }

  // 먼 숲 실루엣으로 지평선에 깊이를 준다
  if (zoneId !== 'cave') {
    const base = new THREE.Color(groundColor);
    const farCol = base.clone().multiplyScalar(zoneId === 'winter' ? 0.97 : 0.82);
    for (let i = 0; i < 90; i++) {
      const a = R(0, Math.PI * 2), r = R(76, 165);
      const b = sph(R(2.6, 6.5), farCol.getHex(), {}, 5);
      b.position.set(Math.cos(a) * r, R(0.3, 1.2), Math.sin(a) * r);
      b.scale.y = R(0.55, 0.95);
      group.add(b);
    }
  }

  /* 주변 구조물·길 */
  for (const g of gates) {
    const col = { village: 0xa8e6cf, forest: 0x8fd17a, cave: 0x9fe8ff, desert: 0xffe4a0, spring: 0xffb27f, dojo: 0xffc2d4, winter: 0xbfe9ff }[g.to] || 0xa8e6cf;
    add(portal(g.x, g.z, col, g.label, Math.atan2(g.x, g.z)));
    portals.push({ to: g.to, x: g.x, z: g.z, label: g.label, via: g.via, kind: g.kind });
    gateScenery(zoneId, g, group, radius);
    // 마을 광장에서 문까지 이어지는 길
    const len = Math.hypot(g.x, g.z);
    if (len > 9) {
      const roadCol = (ZONE_BY_ID[zoneId] && ZONE_BY_ID[zoneId].palette.path) || 0x9a8f78;
      const road = box(zoneId === 'village' ? 5.2 : 4.6, 0.05, len - 4, roadCol);
      road.position.set(g.x / 2, 0.03, g.z / 2);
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
  return { group, colliders, portals, ambient, radius, spawnRadius: radius - 8 };
}


/* ── 문 종류별 풍경: 성문 · 다리 · 동굴 입구 · 협곡 · 설산 길 ── */
function gateScenery(zoneId, g, group, radius) {
  const a = Math.atan2(g.x, g.z);
  const dx = Math.sin(a), dz = Math.cos(a);
  const px = Math.cos(a), pz = -Math.sin(a); // 문과 수직 방향
  if (g.kind === 'bridge') {
    // 나무 다리 + 난간
    const deck = box(6.2, 0.18, 16, 0xb08a5a);
    deck.position.set(g.x - dx * 5, 0.12, g.z - dz * 5);
    deck.rotation.y = a;
    group.add(deck);
    for (const side of [-1, 1]) {
      for (let i = -3; i <= 3; i++) {
        const post = cyl(0.1, 0.12, 1.1, 0x8a6a45, 5);
        post.position.set(g.x - dx * (5 + i * 2) + px * side * 3, 0.65, g.z - dz * (5 + i * 2) + pz * side * 3);
        group.add(post);
      }
      const rail = box(0.12, 0.12, 15, 0x8a6a45);
      rail.position.set(g.x - dx * 5 + px * side * 3, 1.2, g.z - dz * 5 + pz * side * 3);
      rail.rotation.y = a;
      group.add(rail);
    }
  } else if (g.kind === 'cave') {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(5.4, 1.8, 6, 12, Math.PI), mat(0x4a5468));
    arch.position.set(g.x - dx * 2.5, 0, g.z - dz * 2.5);
    arch.rotation.y = a + Math.PI / 2;
    group.add(arch);
    for (const side of [-1, 1]) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.4, 0), mat(0x5a6274));
      rock.position.set(g.x + px * side * 7 - dx * 2, 1.0, g.z + pz * side * 7 - dz * 2);
      rock.scale.y = 1.3;
      group.add(rock);
    }
  } else if (g.kind === 'canyon') {
    const wallCol = zoneId === 'desert' ? 0xc9a86e : 0x9a8a72;
    for (const side of [-1, 1]) {
      const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(3.2, 0), mat(wallCol));
      c1.position.set(g.x + px * side * 6, 1.6, g.z + pz * side * 6);
      c1.scale.set(1, 1.6, 1);
      group.add(c1);
      const c2 = c1.clone();
      c2.scale.set(1.3, 2.0, 1.3);
      c2.position.set(g.x + px * side * 9 - dx * 3, 2.4, g.z + pz * side * 9 - dz * 3);
      group.add(c2);
    }
  } else if (g.kind === 'snow') {
    for (const side of [-1, 1]) {
      const snow = cone(1.5, 4.2, 0xe8f4ff, 6);
      snow.position.set(g.x + px * side * 5, 2.1, g.z + pz * side * 5);
      group.add(snow);
    }
  }
}

/* ── 구역 경계 구조물 · 바닥 디테일 ───────────────────── */
function wallBox(w, h, d, color, x, z, a, y = 0) {
  const m = box(w, h, d, color);
  m.position.set(x, y + h / 2, z);
  m.rotation.y = -(a + Math.PI / 2);
  m.castShadow = true;
  return m;
}

function gateSign(x, z, a, color) {
  const g = new THREE.Group();
  const pole = cyl(0.08, 0.1, 2.2, 0x4a3626, 6);
  pole.position.y = 1.1;
  const board = box(1.1, 0.55, 0.08, 0x3a2b1e);
  board.position.y = 2.0;
  const trim = box(1.16, 0.06, 0.1, color);
  trim.position.y = 2.24;
  const face = box(0.9, 0.34, 0.02, 0xd8c9a8);
  face.position.set(0, 1.98, 0.06);
  g.add(pole, board, trim, face);
  g.position.set(x, 0, z);
  g.rotation.y = -(a + Math.PI / 2);
  return g;
}

export function groundDetail(zoneId, radius, group) {
  if (zoneId === 'village') {
    const plaza = groundDisc(10.5, 0xc0b295, 0.015);
    group.add(plaza);
    for (let i = 1; i <= 3; i++) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(3.8 * i, 3.92 * i, 40), mat(0x9d917b));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      group.add(ring);
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const path = box(3.0, 0.03, 8, 0xc0b295);
      path.position.set(Math.cos(a) * 15, 0.02, Math.sin(a) * 15);
      path.rotation.y = -(a + Math.PI / 2);
      group.add(path);
    }
  } else if (zoneId === 'forest') {
    const path = box(4.2, 0.04, 44, 0x8a6f4a);
    path.position.set(0, 0.02, -8);
    group.add(path);
    for (let i = 0; i < 26; i++) {
      const a = R(0, Math.PI * 2), r = R(8, 58);
      const patch = new THREE.Mesh(new THREE.CircleGeometry(R(1.5, 4.5), 10), mat(0x6f9a52, { transparent: true, opacity: 0.55 }));
      patch.rotation.x = -Math.PI / 2;
      patch.position.set(Math.cos(a) * r, 0.015, Math.sin(a) * r);
      group.add(patch);
    }
  } else if (zoneId === 'cave') {
    for (let i = 0; i < 34; i++) {
      const a = R(0, Math.PI * 2), r = R(16, 60);
      const slab = new THREE.Mesh(new THREE.CircleGeometry(R(1.2, 2.6), 7), mat(pick([0x525d72, 0x5a6579, 0x495264])));
      slab.rotation.x = -Math.PI / 2;
      slab.position.set(Math.cos(a) * r, 0.015, Math.sin(a) * r);
      group.add(slab);
    }
  } else if (zoneId === 'desert') {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const stone = box(6, 0.04, 2.6, 0xcbb488);
      stone.position.set(Math.cos(a) * 30, 0.02, Math.sin(a) * 30);
      stone.rotation.y = -(a + Math.PI / 2);
      group.add(stone);
    }
    for (let i = 0; i < 6; i++) {
      const col = new THREE.Group();
      const base = box(1.4, 0.4, 1.4, 0xd8c197); base.position.y = 0.2;
      const shaft = cyl(0.45, 0.55, 5.2, 0xd8c197, 8); shaft.position.y = 2.8;
      const cap = box(1.3, 0.4, 1.3, 0xcbb488); cap.position.y = 5.5;
      col.add(base, shaft, cap);
      const a = (i / 6) * Math.PI * 2 + 0.4;
      col.position.set(Math.cos(a) * 44, 0, Math.sin(a) * 44);
      col.userData.collide = 1.1;
      group.add(col);
    }
  } else if (zoneId === 'spring') {
    for (let i = 0; i < 22; i++) {
      const a = R(0, Math.PI * 2), r = R(8, 60);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(R(0.6, 2.2), 0), mat(0x3a3336));
      rock.position.set(Math.cos(a) * r, R(0.1, 0.4), Math.sin(a) * r);
      rock.scale.y = 0.5;
      group.add(rock);
    }
    for (let i = 0; i < 7; i++) {
      const a = R(0, Math.PI * 2), r = R(16, 52);
      const crack = box(R(3, 8), 0.03, R(0.4, 0.9), 0xff7a3a);
      crack.material = new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.65 });
      crack.position.set(Math.cos(a) * r, 0.03, Math.sin(a) * r);
      crack.rotation.y = R(0, 3);
      group.add(crack);
    }
  } else if (zoneId === 'dojo') {
    const path = box(8, 0.05, 70, 0x9a9488);
    path.position.set(0, 0.03, 0);
    group.add(path);
    for (let i = 0; i < 20; i++) {
      const a = R(0, Math.PI * 2), r = R(10, 60);
      const tile = box(R(1.5, 3), 0.03, R(1.5, 3), 0x8a857a);
      tile.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      tile.rotation.y = R(0, 3);
      group.add(tile);
    }
  } else if (zoneId === 'winter') {
    const path = box(6, 0.05, 70, 0xb9c9d6);
    path.position.set(0, 0.03, 0);
    group.add(path);
    for (let i = 0; i < 18; i++) {
      const a = R(0, Math.PI * 2), r = R(10, 58);
      const ice = new THREE.Mesh(new THREE.CircleGeometry(R(2, 5), 8), mat(0xcfe8f7, { transparent: true, opacity: 0.75 }));
      ice.rotation.x = -Math.PI / 2;
      ice.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      group.add(ice);
    }
  }
}

export function perimeter(zoneId, radius, portals, group) {
  const wallR = radius + 4;
  const gates = (portals || []).map((p) => Math.atan2(p.z, p.x));
  const nearGate = (a) => gates.some((ga) => Math.abs(Math.atan2(Math.sin(a - ga), Math.cos(a - ga))) < 0.2);
  const N = 56;

  if (zoneId === 'village') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      group.add(wallBox(8.4, 3.2, 1.2, 0x9d9584, x, z, a));
      group.add(wallBox(1.4, 0.9, 1.4, 0x8d8879, x, z, a, 3.2));
      if (i % 2 === 0) group.add(wallBox(1.6, 1.0, 1.2, 0x8a8578, Math.cos(a + 0.055) * wallR, Math.sin(a + 0.055) * wallR, a + 0.055, 2.2));
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const tw = cyl(2.1, 2.4, 7, 0x9a9488, 10);
      tw.position.set(Math.cos(a) * wallR, 3.5, Math.sin(a) * wallR);
      group.add(tw);
      const roof = cone(2.8, 2.2, 0x6a4a3a, 8);
      roof.position.set(Math.cos(a) * wallR, 8.1, Math.sin(a) * wallR);
      group.add(roof);
    }
    // 성문 (포박 방향)
    const vg = (portals || [])[0] || { x: 0, z: -30 };
    const ga = Math.atan2(vg.z, vg.x);
    const gx = Math.cos(ga) * wallR, gz = Math.sin(ga) * wallR;
    group.add(wallBox(7, 5.4, 1.6, 0x9a9488, gx, gz, ga));
    const arch = box(7.6, 1.2, 2.4, 0x8a8578);
    arch.position.set(gx, 6.0, gz); arch.rotation.y = -(ga + Math.PI / 2);
    group.add(arch);
    const t1 = cyl(2.4, 2.6, 8, 0x9a9488, 10);
    t1.position.set(gx + Math.cos(ga + Math.PI / 2) * 5.4, 4, gz + Math.sin(ga + Math.PI / 2) * 5.4);
    const t2 = t1.clone();
    t2.position.set(gx - Math.cos(ga + Math.PI / 2) * 5.4, 4, gz - Math.sin(ga + Math.PI / 2) * 5.4);
    group.add(t1, t2);
    group.add(gateSign(vg.x + 3.6, vg.z + 4, Math.PI, 0xc9a45c));
  } else if (zoneId === 'forest') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * (wallR + R(-1, 2)), z = Math.sin(a) * (wallR + R(-1, 2));
      group.add(tree(x, z, R(1.9, 2.8), Math.random() < 0.1, false));
      if (i % 4 === 0) {
        const cliff = new THREE.Mesh(new THREE.DodecahedronGeometry(R(4, 7), 0), mat(0x5f6a58));
        cliff.position.set(x, R(1, 3), z);
        cliff.scale.y = 1.4;
        group.add(cliff);
      }
    }
    for (const p of portals) {
      const a = Math.atan2(p.z, p.x);
      const gx = Math.cos(a) * (radius + 1.5), gz = Math.sin(a) * (radius + 1.5);
      for (let k = -3; k <= 3; k++) {
        const px = Math.cos(a + k * 0.09) * (radius + 1.2), pz = Math.sin(a + k * 0.09) * (radius + 1.2);
        const post = cyl(0.22, 0.26, 3.2, 0x5f4632, 6);
        post.position.set(px, 1.6, pz);
        group.add(post);
      }
      group.add(gateSign(gx - Math.cos(a) * 2.5, gz - Math.sin(a) * 2.5, a, 0x7cae62));
    }
  } else if (zoneId === 'cave') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * (wallR + R(-1, 1)), z = Math.sin(a) * (wallR + R(-1, 1));
      const h = R(14, 26);
      const col = cyl(R(4, 7), R(5, 8), h, pick([0x4f5a72, 0x58637c, 0x46506a]), 6);
      col.position.set(x, h / 2 - 2, z);
      col.rotation.y = R(0, 3);
      group.add(col);
      if (i % 3 === 0) {
        const cry = new THREE.Mesh(new THREE.OctahedronGeometry(R(1.2, 2.4), 0), mat(0x6fc8e8, { emissive: 0x2f8ab0, emissiveIntensity: 0.45 }));
        cry.position.set(x * 0.96, R(1, 4), z * 0.96);
        group.add(cry);
      }
    }
    // 동굴 입구 아치
    for (const p of portals) {
      const a = Math.atan2(p.z, p.x);
      const gx = Math.cos(a) * (radius - 1), gz = Math.sin(a) * (radius - 1);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(6, 2.2, 6, 12, Math.PI), mat(0x4a5468));
      arch.position.set(gx, 0, gz);
      arch.rotation.y = -(a + Math.PI / 2);
      group.add(arch);
    }
  } else if (zoneId === 'desert') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * (wallR + R(0, 6)), z = Math.sin(a) * (wallR + R(0, 6));
      const dune = sph(R(16, 30), 0xe0c48f, {}, 10);
      dune.scale.y = R(0.28, 0.5);
      dune.position.set(x, -1, z);
      group.add(dune);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.3;
      const ob = new THREE.Group();
      const shaft = cyl(0.7, 1.1, 9, 0xd8c197, 4); shaft.position.y = 4.5;
      const tip = cone(0.9, 1.6, 0xc9a45c, 4); tip.position.y = 9.8;
      ob.add(shaft, tip);
      ob.position.set(Math.cos(a) * (wallR - 6), 0, Math.sin(a) * (wallR - 6));
      ob.userData.collide = 1.0;
      group.add(ob);
    }
    group.add(gateSign(-4, -52, Math.PI, 0xc9a45c));
  } else if (zoneId === 'spring') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * (wallR + R(-1, 1)), z = Math.sin(a) * (wallR + R(-1, 1));
      const h = R(8, 17);
      const cliff = cyl(R(5, 8), R(6, 9), h, pick([0x2e2a2c, 0x3a3336, 0x272326]), 6);
      cliff.position.set(x, h / 2 - 1, z);
      cliff.rotation.y = R(0, 3);
      group.add(cliff);
      if (i % 5 === 0) {
        const lava = box(1.2, h * 0.7, 0.6, 0xff7a3a);
        lava.material = new THREE.MeshBasicMaterial({ color: 0xff7a3a, transparent: true, opacity: 0.85 });
        lava.position.set(x * 0.97, h * 0.35, z * 0.97);
        lava.rotation.y = -(a + Math.PI / 2);
        group.add(lava);
      }
    }
    for (const p of portals) {
      const a = Math.atan2(p.z, p.x);
      const gx = Math.cos(a) * (radius - 2), gz = Math.sin(a) * (radius - 2);
      for (const side of [-1, 1]) {
        const col = cyl(1.2, 1.5, 9, 0x2e2a2c, 6);
        col.position.set(gx + Math.cos(a + Math.PI / 2) * side * 4, 4.5, gz + Math.sin(a + Math.PI / 2) * side * 4);
        group.add(col);
      }
    }
  } else if (zoneId === 'dojo') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      group.add(wallBox(8.4, 2.6, 0.9, 0xe4d8bf, x, z, a));
      group.add(wallBox(8.6, 0.5, 1.2, 0x5a4a52, x, z, a, 2.6));
      if (i % 2 === 0) {
        group.add(wallBox(0.5, 3.4, 1.0, 0x4a3a32, x, z, a, 0));
      }
    }
    for (const p of portals) {
      const a = Math.atan2(p.z, p.x);
      const gx = Math.cos(a) * (radius + 1), gz = Math.sin(a) * (radius + 1);
      const torii = new THREE.Group();
      const p1 = cyl(0.35, 0.42, 7, 0x9c3f45, 8); p1.position.set(-4, 3.5, 0);
      const p2 = p1.clone(); p2.position.x = 4;
      const top = box(10, 0.4, 0.6, 0x9c3f45); top.position.y = 7.1;
      const top2 = box(8.4, 0.3, 0.5, 0x8a343a); top2.position.y = 6.3;
      torii.add(p1, p2, top, top2);
      torii.position.set(gx, 0, gz);
      torii.rotation.y = -(a + Math.PI / 2);
      group.add(torii);
    }
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + 0.2;
      const bamboo = new THREE.Group();
      for (let k = 0; k < 3; k++) {
        const st = cyl(0.12, 0.14, R(5, 8), 0x7fa05a, 5);
        st.position.set(R(-0.8, 0.8), 3, R(-0.8, 0.8));
        bamboo.add(st);
      }
      bamboo.position.set(Math.cos(a) * (radius - 3), 0, Math.sin(a) * (radius - 3));
      group.add(bamboo);
    }
  } else if (zoneId === 'winter') {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (nearGate(a)) continue;
      const x = Math.cos(a) * wallR, z = Math.sin(a) * wallR;
      group.add(wallBox(8.4, 4.2, 1.4, 0xcfe2f0, x, z, a));
      group.add(wallBox(8.6, 0.6, 1.6, 0xa9c8dd, x, z, a, 4.2));
      if (i % 3 === 0) {
        const spire = cone(0.8, R(3, 5.5), 0xbfe0f0, 6);
        spire.position.set(x, 6, z);
        group.add(spire);
      }
    }
    for (const p of portals) {
      const a = Math.atan2(p.z, p.x);
      const gx = Math.cos(a) * (radius + 1), gz = Math.sin(a) * (radius + 1);
      const t1 = cyl(2.2, 2.6, 9, 0xdcecf7, 8); t1.position.set(gx + Math.cos(a + Math.PI / 2) * 4.2, 4.5, gz + Math.sin(a + Math.PI / 2) * 4.2);
      const t2 = t1.clone(); t2.position.set(gx - Math.cos(a + Math.PI / 2) * 4.2, 4.5, gz - Math.sin(a + Math.PI / 2) * 4.2);
      const r1 = cone(3, 3, 0xa9d8ff, 8); r1.position.set(t1.position.x, 10.5, t1.position.z);
      const r2 = r1.clone(); r2.position.set(t2.position.x, 10.5, t2.position.z);
      group.add(t1, t2, r1, r2);
    }
    group.add(gateSign(-4, 54, Math.PI / 2, 0xbfe9ff));
  }
}

export function makeClouds() {
  const g = new THREE.Group();
  for (let i = 0; i < 16; i++) {
    const c = cloud(R(-150, 150), R(46, 78), R(-150, 150), R(2.2, 4.6));
    g.add(c);
  }
  return g;
}

export function updateClouds(clouds, dt) {
  clouds.children.forEach((c) => {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 150) c.position.x = -150;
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
