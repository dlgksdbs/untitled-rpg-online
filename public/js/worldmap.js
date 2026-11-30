/* 우매한 RPG — 1세계 한 장의 땅
   제목 없는 RPG(제없알)의 1세계를 끊김 없이 걸어서 이동하는 하나의 월드로 펼친다.
   루나마을 → 북문 다리 → 고블린 마을 → (서쪽) 지하 동굴 → 심층 용암 호수 → 나락화
                                  → (동쪽) 푸른 색의 물 → 고대 사막 → 메이플 월드
                                  → 무사관 → (동쪽) 홍월단 / (북쪽) 파라밤 빙하
                                  → 빙하의 일각지대 → 겨울성 1·2·3관문 → ???
   구역 사이는 다리·모래길·동굴 통로·성문으로 실제로 이어져 있고, 페이드 없이 걸어서 넘어간다. */
import * as THREE from '../vendor/three.module.min.js';
import { box, cyl, cone, sph, mat } from './actors.js';
import { tmat } from './textures.js';
import { ZONES, ZONE_BY_ID, GATES, WORLD, LINK_KIND } from './data.js';
import { buildZone, distantMountains } from './world.js';
import { mergeByMaterial } from './geo.js';

const R = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* 구역 경계에서 이웃 구역을 향하는 문 위치 (구역 로컬 좌표) */
export function gatesFor(zoneId) {
  const cfg = WORLD.zones[zoneId];
  const list = GATES[zoneId] || [];
  if (!cfg) return list;
  return list.map((g) => {
    const n = WORLD.zones[g.to];
    if (!n) return g;
    const dx = n.x - cfg.x, dz = n.z - cfg.z;
    const len = Math.hypot(dx, dz) || 1;
    const dist = Math.hypot(g.x, g.z) || cfg.r * 0.9;
    return {
      ...g,
      x: (dx / len) * dist,
      z: (dz / len) * dist
    };
  });
}

/* 문 사이 실제 거리 (코리도르 반폭 포함) */
export function linkEnds(zoneA, zoneB) {
  const ga = (WORLD.zones[zoneA] && gatesFor(zoneA).find((g) => g.to === zoneB)) || null;
  const gb = (WORLD.zones[zoneB] && gatesFor(zoneB).find((g) => g.to === zoneA)) || null;
  if (!ga || !gb) return null;
  const a = { x: WORLD.zones[zoneA].x + ga.x, z: WORLD.zones[zoneA].z + ga.z };
  const b = { x: WORLD.zones[zoneB].x + gb.x, z: WORLD.zones[zoneB].z + gb.z };
  return { a, b, ga, gb };
}

const GROUND_KIND = {
  luna: 'grass_lush', goblin: 'grass_lush', bluewater: 'sand', desert: 'sand', maple: 'grass_maple',
  dojo: 'stone_warm', hongwol: 'path', glacier: 'snow', edge: 'snow',
  winter1: 'snow', winter2: 'snow', winter3: 'snow', gateway: 'stone_dark',
  cave: 'stone_dark', lava: 'stone_dark', abyss: 'stone_abyss'
};

const ROAD_KIND = {
  luna: 'path', goblin: 'path', bluewater: 'sand', desert: 'sand', maple: 'path',
  dojo: 'stone_warm', hongwol: 'stone_warm', glacier: 'snow', edge: 'snow',
  winter1: 'snow', winter2: 'snow', winter3: 'snow', gateway: 'stone_dark',
  cave: 'stone_dark', lava: 'stone_dark', abyss: 'stone_abyss'
};

/* ── 연결로: 다리 · 모래길 · 동굴 통로 · 성문 ────────────── */
function buildLink(root, zoneA, zoneB) {
  const ends = linkEnds(zoneA, zoneB);
  if (!ends) return null;
  const { a, b } = ends;
  const dx = b.x - a.x, dz = b.z - a.z;
  const len = Math.hypot(dx, dz);
  if (len < 1) return null;
  const ang = Math.atan2(dx, dz);
  const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
  const kind = LINK_KIND[`${zoneA}>${zoneB}`] || (zoneA === 'luna' || zoneB === 'luna' ? 'bridge' : 'road');
  const pad = 3;
  const parts = [];
  const g = { add: (m) => parts.push(m) };
  const W = kind === 'bridge' ? 8.5 : 11;

  // 길바닥 — 다리는 나무 판자, 나머지는 구역 바닥 재질
  const roadKind = kind === 'bridge' ? 'wood' : (ROAD_KIND[zoneA] || 'path');
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(W, 0.22, len + pad * 2),
    tmat(roadKind, { rx: 2, ry: Math.max(2, Math.round(len / 3.2)), color: kind === 'bridge' ? 0xc8a878 : 0xffffff, bump: 0.05 })
  );
  road.position.set(mx, 0.02, mz);
  road.rotation.y = ang;
  road.receiveShadow = true;
  g.add(road);


  if (kind === 'bridge') {
    // 난간 · 말뚝 · 물 위 다리
    for (const side of [-1, 1]) {
      const rail = box(0.24, 0.24, len + pad, 0xa8805a);
      rail.position.set(mx + Math.cos(ang) * side * (W / 2 - 0.3), 1.15, mz - Math.sin(ang) * side * (W / 2 - 0.3));
      rail.rotation.y = ang;
      g.add(rail);
      const rail2 = box(0.16, 0.16, len + pad, 0xc8a070);
      rail2.position.set(mx + Math.cos(ang) * side * (W / 2 - 0.3), 0.62, mz - Math.sin(ang) * side * (W / 2 - 0.3));
      rail2.rotation.y = ang;
      g.add(rail2);
      const n = Math.max(3, Math.round(len / 3.4));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const px = a.x + dx * t + Math.cos(ang) * side * (W / 2 - 0.3);
        const pz = a.z + dz * t - Math.sin(ang) * side * (W / 2 - 0.3);
        const post = cyl(0.14, 0.17, 1.3, 0x8a6a45, 5);
        post.position.set(px, 0.65, pz);
        g.add(post);
      }
    }
    // 다리 기둥 — 물속까지
    const nd = Math.max(2, Math.round(len / 8));
    for (let i = 0; i <= nd; i++) {
      const t = i / nd;
      for (const side of [-1, 1]) {
        const px = a.x + dx * t + Math.cos(ang) * side * (W / 2 - 1.2);
        const pz = a.z + dz * t - Math.sin(ang) * side * (W / 2 - 1.2);
        const pile = cyl(0.42, 0.5, 6, 0x6a4a30, 6);
        pile.position.set(px, -2.6, pz);
        g.add(pile);
      }
    }
  } else if (kind === 'cave') {
    // 동굴 통로 — 양옆 암벽 + 천장 아치 + 횃불
    addCaveWalls(g, a, b, ang, len, W);
  } else if (kind === 'gate') {
    // 성문 진입로 — 양옆 성벽
    for (const side of [-1, 1]) {
      const n = Math.max(2, Math.round(len / 9));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const px = a.x + dx * t + Math.cos(ang) * side * (W / 2 + 2.2);
        const pz = a.z + dz * t - Math.sin(ang) * side * (W / 2 + 2.2);
        const wall = box(4.4, 7.2, 8.0, 0xbcd0e4);
        wall.position.set(px, 3.4, pz);
        wall.rotation.y = ang;
        g.add(wall);
        const cap = box(4.8, 0.9, 8.4, 0x9fbcd6);
        cap.position.set(px, 7.2, pz);
        cap.rotation.y = ang;
        g.add(cap);
      }
    }
  } else if (kind === 'snow') {
    for (const side of [-1, 1]) {
      const n = Math.max(3, Math.round(len / 7));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const px = a.x + dx * t + Math.cos(ang) * side * (W / 2 + R(1.5, 4));
        const pz = a.z + dz * t - Math.sin(ang) * side * (W / 2 + R(1.5, 4));
        const h = R(3, 9);
        const spike = cone(R(1.6, 3.2), h, 0xd8ecf8, 5);
        spike.position.set(px, h / 2 - 0.4, pz);
        g.add(spike);
      }
    }
  } else {
    // 일반 길 — 가장자리 돌 · 풀
    for (const side of [-1, 1]) {
      const n = Math.max(2, Math.round(len / 6));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const px = a.x + dx * t + Math.cos(ang) * side * (W / 2 + R(1.0, 2.4));
        const pz = a.z + dz * t - Math.sin(ang) * side * (W / 2 + R(1.0, 2.4));
        const st = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.3, 0.7), 0), tmat('stone', { color: 0xa8a092, flat: true }));
        st.position.set(px, 0.16, pz);
        g.add(st);
      }
    }
  }

  // 길가 풍경 — 빈 들판으로 보이지 않게 양옆으로 숲과 바위를 세운다
  addRoadside(parts, a, b, ang, len, W, zoneA, zoneB, kind);

  // 길 위에 서는 이정표 — 어느 구역으로 가는지
  const label = `${ZONE_BY_ID[zoneB] ? ZONE_BY_ID[zoneB].name : zoneB}`;
  const sign = makeSignpost(label, a, b, ang);
  root.add(mergeByMaterial(parts));
  root.add(sign);
  return { zoneA, zoneB, kind, a, b, len, ang };
}

/* 연결로 양옆 풍경 — 구역 색에 맞춘 나무·바위·풀 */
function addRoadside(parts, a, b, ang, len, W, zoneA, zoneB, kind) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const nx = Math.cos(ang), nz = -Math.sin(ang);        // 길의 법선
  const snow = ['glacier', 'edge', 'winter1', 'winter2', 'winter3', 'gateway'].includes(zoneA)
    || ['glacier', 'edge', 'winter1', 'winter2', 'winter3', 'gateway'].includes(zoneB);
  const desert = zoneA === 'desert' || zoneB === 'desert';
  const lava = zoneA === 'lava' || zoneB === 'lava' || zoneA === 'abyss' || zoneB === 'abyss';
  const cave = kind === 'cave';
  const n = Math.max(6, Math.round(len / 3.4));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    for (const side of [-1, 1]) {
      if (Math.random() < 0.35) continue;
      const off = W / 2 + R(3.5, 26);
      const px = a.x + dx * t + nx * side * off;
      const pz = a.z + dz * t + nz * side * off;
      const r = Math.random();
      if (cave || lava) {
        const h = R(6, 18);
        const col = cyl(R(2, 4.2), R(2.6, 5.2), h, cave ? 0x46506a : 0x3a3336, 6);
        col.position.set(px, h / 2 - 1.5, pz);
        parts.push(col);
        if (r < 0.35) {
          const glow = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.5, 1.0), 0),
            mat(cave ? 0x7fd6f0 : 0xff8a5a, { emissive: cave ? 0x3fa8d8 : 0xd8502a, emissiveIntensity: 1.0 }));
          glow.position.set(px, R(1.4, 3.4), pz);
          parts.push(glow);
        }
      } else if (snow) {
        const h = R(3, 10);
        const spike = cone(R(1.6, 3.4), h, 0xd8ecf8, 5);
        spike.position.set(px, h / 2 - 0.4, pz);
        parts.push(spike);
        if (r < 0.25) {
          const trunk = cyl(0.28, 0.4, 2.2, 0x6a4a30, 5);
          trunk.position.set(px, 1.1, pz);
          parts.push(trunk);
          for (let k = 0; k < 3; k++) {
            const lay = cone(2.0 - k * 0.45, 2.4, 0xe8f4ff, 7);
            lay.position.set(px, 2.6 + k * 1.5, pz);
            parts.push(lay);
          }
        }
      } else if (desert) {
        if (r < 0.4) {
          const dune = sph(R(6, 16), 0xe0c48f, {}, 8);
          dune.scale.y = R(0.25, 0.45);
          dune.position.set(px, -0.6, pz);
          parts.push(dune);
        } else {
          const st = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.6, 1.6), 0),
            tmat('stone', { color: 0xb8a082, flat: true }));
          st.position.set(px, 0.3, pz);
          parts.push(st);
        }
      } else {
        if (r < 0.55) {
          const trunk = cyl(0.18 * 1.5, 0.3 * 1.5, 3.6, 0x6a4a30, 6);
          trunk.position.set(px, 1.8, pz);
          parts.push(trunk);
          const leafCol = zoneA === 'hongwol' || zoneB === 'hongwol'
            ? 0xff9ab0
            : (zoneA === 'maple' || zoneB === 'maple' ? 0xd98fa6 : 0x5f9a4a);
          for (let k = 0; k < 3; k++) {
            const blob = new THREE.Mesh(new THREE.IcosahedronGeometry(R(1.2, 1.9), 0),
              zoneA === 'hongwol' || zoneB === 'hongwol' || zoneA === 'maple' || zoneB === 'maple'
                ? mat(leafCol, { flat: true })
                : tmat('leaf', { color: leafCol, flat: true, rx: 1, ry: 1 }));
            blob.position.set(px + R(-1.2, 1.2), 3.4 + k * 0.9 + R(-0.3, 0.3), pz + R(-1.2, 1.2));
            parts.push(blob);
          }
        } else {
          const st = new THREE.Mesh(new THREE.IcosahedronGeometry(R(0.5, 1.3), 0),
            tmat('stone', { color: 0x9f9a8c, flat: true }));
          st.position.set(px, 0.25, pz);
          parts.push(st);
        }
      }
    }
  }
}

function makeSignpost(label, a, b, ang) {
  const g = new THREE.Group();
  const t = 0.5;
  const px = a.x + (b.x - a.x) * t + Math.cos(ang) * 8.4;
  const pz = a.z + (b.z - a.z) * t - Math.sin(ang) * 8.4;
  const post = cyl(0.16, 0.2, 2.6, 0x8a6a45, 6);
  post.position.set(0, 1.3, 0);
  g.add(post);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 96;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a2018';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#c8a86a';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#f0e0b8';
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label.length > 8 ? label.slice(0, 8) : label, 128, 52);
  const tex = new THREE.CanvasTexture(c);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.1), new THREE.MeshBasicMaterial({ map: tex }));
  board.position.set(0, 2.35, 0.06);
  g.add(board);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.1), new THREE.MeshBasicMaterial({ map: tex }));
  back.rotation.y = Math.PI;
  back.position.set(0, 2.35, -0.06);
  g.add(back);
  g.position.set(px, 0, pz);
  g.rotation.y = ang;
  return g;
}

function addCaveWalls(g, a, b, ang, len, W) {
  const dx = b.x - a.x, dz = b.z - a.z;
  for (const side of [-1, 1]) {
    const n = Math.max(3, Math.round(len / 7));
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const px = a.x + dx * t + Math.cos(ang) * side * (W / 2 + 3.0);
      const pz = a.z + dz * t - Math.sin(ang) * side * (W / 2 + 3.0);
      const h = R(12, 26);
      const col = cyl(R(3.2, 5.4), R(4.2, 6.6), h, 0x4a5468, 6);
      col.position.set(px, h / 2 - 1, pz);
      g.add(col);
      if (i % 2 === 0) {
        const glow = new THREE.Mesh(new THREE.OctahedronGeometry(R(0.5, 1.0), 0),
          mat(0x7fd6f0, { emissive: 0x3fa8d8, emissiveIntensity: 1.0 }));
        glow.position.set(px - Math.cos(ang) * side * 1.4, R(2.2, 4.4), pz + Math.sin(ang) * side * 1.4);
        g.add(glow);
      }
    }
  }
  // 천장 아치 — 어둡고 낮은 통로
  const n2 = Math.max(2, Math.round(len / 12));
  for (let i = 0; i < n2; i++) {
    const t = (i + 0.5) / n2;
    const px = a.x + dx * t, pz = a.z + dz * t;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(W * 0.62, 1.5, 6, 12, Math.PI), mat(0x3a4152));
    arch.position.set(px, 9.5, pz);
    arch.rotation.y = ang;
    arch.rotation.x = 0;
    g.add(arch);
  }
}

/* ── 월드 조립 ─────────────────────────────────────────── */
export function buildWorld(activeId = 'luna') {
  const root = new THREE.Group();
  root.name = 'world';
  const zones = {};
  const links = [];

  // 바탕 땅 — 구역 사이를 메우는 광활한 들판
  const [cx, cz] = WORLD.center || [0, 0];
  const base = new THREE.Mesh(
    new THREE.PlaneGeometry(5200, 5200, 1, 1),
    tmat('grass_lush', { rx: 320, ry: 320, color: 0xa8b890, bump: 0.03 })
  );
  base.rotation.x = -Math.PI / 2;
  base.position.set(cx, -0.35, cz);
  base.receiveShadow = true;
  root.add(base);

  const buildOne = (id) => {
    const entry = zones[id];
    if (!entry || entry.built) return entry;
    const gates = gatesFor(id);
    const built = buildZone(id, { world: true, gates });
    built.group.position.set(entry.x, 0, entry.z);
    root.add(built.group);
    // 구역 바닥이 들판 위에 툭 떠 보이지 않게 — 가장자리를 비탈로 이어 준다
    const zd = ZONE_BY_ID[id];
    const col = (zd && zd.palette && zd.palette.ground) || 0x8a9a72;
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(entry.r + 15, entry.r + 46, 0.9, 64, 1, true),
      tmat(GROUND_KIND[id] || 'grass_lush', { rx: 10, ry: 3, color: col, side: THREE.DoubleSide })
    );
    skirt.position.set(entry.x, -0.45, entry.z);
    skirt.receiveShadow = true;
    root.add(skirt);
    entry.group = built.group;
    entry.local = built;
    entry.gates = gates;
    entry.radius = built.radius || entry.r;
    entry.built = true;
    return entry;
  };

  for (const zone of ZONES) {
    const cfg = WORLD.zones[zone.id];
    if (!cfg) continue;
    zones[zone.id] = {
      id: zone.id, x: cfg.x, z: cfg.z, r: cfg.r,
      group: null, local: null, gates: gatesFor(zone.id), radius: cfg.r, built: false, visible: false
    };
  }

  // 연결로 — 지형보다 가볍다. 전부 미리 만든다(문 위치만 알면 됨).
  const seen = new Set();
  for (const zone of ZONES) {
    const cfg = WORLD.zones[zone.id];
    if (!cfg) continue;
    for (const g of gatesFor(zone.id)) {
      if (!WORLD.zones[g.to]) continue;
      const key = [zone.id, g.to].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      const link = buildLink(root, zone.id, g.to);
      if (link) links.push(link);
    }
  }

  // 먼 지평선 — 월드 전체를 감싸는 산맥
  root.add(distantMountains(1250, 0x9fb6c8, 3.4));

  // 시작 구역과 바로 옆 구역부터 세운다 (폰에서 첫 화면이 빨리 뜨게)
  buildOne(activeId);
  for (const g of gatesFor(activeId)) buildOne(g.to);

  return { root, zones, links, buildOne };
}

/* 문 코리도르 안인지 — 구역 밖으로 나갈 때 길 위인지 판정 */
export function inGateCorridor(zoneId, lx, lz) {
  const cfg = WORLD.zones[zoneId];
  if (!cfg) return null;
  for (const g of gatesFor(zoneId)) {
    const len = Math.hypot(g.x, g.z);
    if (!len) continue;
    const ux = g.x / len, uz = g.z / len;
    const t = lx * ux + lz * uz;
    if (t < len - 6) continue;                     // 문 앞까지
    const perp = Math.abs(lx * uz - lz * ux);      // 길에서 벗어난 거리
    if (perp > 8.5) continue;
    return { gate: g, t, perp };
  }
  return null;
}

export { clamp };
