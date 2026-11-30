/* 우매한 RPG — 지오메트리 도구
   · 프리미티브 캐시: 같은 치수의 지오메트리를 한 번만 만든다.
   · Sculpt: 관절 하나에 들어가는 수십 개 조각을 재질별로 하나의 메시로 합친다.
     → 디테일을 크게 늘려도 드로우콜은 오히려 줄어든다 (폰 60fps 유지). */
import * as THREE from '../vendor/three.module.min.js';

const CACHE = new Map();
const K = (tag, ...a) => tag + a.join(',');

function cached(key, make) {
  let g = CACHE.get(key);
  if (!g) { g = make(); CACHE.set(key, g); }
  return g;
}

export const boxG = (w, h, d) => cached(K('b', w, h, d), () => new THREE.BoxGeometry(w, h, d));
export const cylG = (rt, rb, h, seg = 10) => cached(K('c', rt, rb, h, seg), () => new THREE.CylinderGeometry(rt, rb, h, seg));
export const sphG = (r, ws = 12, hs = 9) => cached(K('s', r, ws, hs), () => new THREE.SphereGeometry(r, ws, hs));
export const domeG = (r, ws = 12, hs = 6) => cached(K('d', r, ws, hs), () => new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, Math.PI / 2));
export const coneG = (r, h, seg = 8) => cached(K('k', r, h, seg), () => new THREE.ConeGeometry(r, h, seg));
export const icoG = (r, detail = 1) => cached(K('i', r, detail), () => new THREE.IcosahedronGeometry(r, detail));
export const octaG = (r, detail = 0) => cached(K('o', r, detail), () => new THREE.OctahedronGeometry(r, detail));
export const torusG = (r, tube, rs = 6, ts = 16, arc = Math.PI * 2) => cached(K('t', r, tube, rs, ts, arc), () => new THREE.TorusGeometry(r, tube, rs, ts, arc));
export const ringG = (ri, ro, seg = 20, arc = Math.PI * 2) => cached(K('r', ri, ro, seg, arc), () => new THREE.RingGeometry(ri, ro, seg, 1, 0, arc));
export const planeG = (w, h) => cached(K('p', w, h), () => new THREE.PlaneGeometry(w, h));
/* 위가 좁은 사다리꼴 판 (허리 받침·갑옷 조각) — 4각 기둥을 45° 돌려 쓴다 */
export const plateG = (wTop, wBot, h, thick = 1) => cached(K('q', wTop, wBot, h, thick),
  () => {
    const g = new THREE.CylinderGeometry(wTop / Math.SQRT2, wBot / Math.SQRT2, h, 4, 1, false);
    g.rotateY(Math.PI / 4);
    g.scale(1, 1, thick);
    return g;
  });

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/* 조각들을 재질별로 합쳐 주는 빌더 */
export class Sculpt {
  constructor() {
    this.groups = new Map();   // material -> [{geo, matrix}]
  }

  /* geo: 캐시된 프리미티브, mat: 재질, p/r/s: 위치·회전(라디안)·크기 */
  add(geo, mat, p, r, s) {
    if (!geo || !mat) return this;
    _p.set(p ? p[0] || 0 : 0, p ? p[1] || 0 : 0, p ? p[2] || 0 : 0);
    _e.set(r ? r[0] || 0 : 0, r ? r[1] || 0 : 0, r ? r[2] || 0 : 0);
    _q.setFromEuler(_e);
    _s.set(s ? s[0] : 1, s ? s[1] : 1, s ? s[2] : 1);
    _m4.compose(_p, _q, _s);
    let list = this.groups.get(mat);
    if (!list) { list = []; this.groups.set(mat, list); }
    list.push({ geo, matrix: _m4.clone() });
    return this;
  }

  /* 대칭으로 두 번 (x 반전) — s[0] < 0 이면 좌우 반전 */
  pair(geo, mat, p, r, s, flipRotZ = true) {
    this.add(geo, mat, p, r, s);
    this.add(geo, mat, [-p[0], p[1], p[2]],
      r ? [r[0], -r[1], -r[2]] : null, s ? [-s[0], s[1], s[2]] : null);
    return this;
  }

  build(parent, opts = {}) {
    const g = parent || new THREE.Group();
    for (const [mat, list] of this.groups) {
      const geo = mergeList(list);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = opts.shadow !== false;
      mesh.receiveShadow = false;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      g.add(mesh);
    }
    this.groups.clear();
    return g;
  }
}

function mergeList(list) {
  let total = 0;
  const parts = [];
  for (const it of list) {
    const src = it.geo.index ? it.geo.toNonIndexed() : it.geo.clone();
    src.applyMatrix4(it.matrix);
    parts.push(src);
    total += src.attributes.position.count;
  }
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of parts) {
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    pos.set(P.array, o * 3);
    if (N) nor.set(N.array, o * 3);
    if (U) uv.set(U.array, o * 2);
    o += P.count;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.computeBoundingSphere();
  return geo;
}

/* 메시 여러 개를 재질별로 합쳐 하나의 그룹으로 — 나무·덤불처럼 조각이 많은 정적 오브젝트의 드로우콜을 줄인다 */
export function mergeByMaterial(meshes) {
  const groups = new Map();
  for (const m of meshes) {
    if (!m || !m.geometry || !m.material) continue;
    let list = groups.get(m.material);
    if (!list) { list = []; groups.set(m.material, list); }
    m.updateMatrix();
    list.push({ geo: m.geometry, matrix: m.matrix.clone() });
  }
  const out = new THREE.Group();
  for (const [mat, list] of groups) {
    const mesh = new THREE.Mesh(mergeList(list), mat);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    out.add(mesh);
  }
  return out;
}

/* 재질 팔레트 — 캐릭터마다 따로 만들어 피격 섬광이 다른 캐릭터로 번지지 않게 한다 */
export function matSet(defs) {
  const out = {};
  for (const [key, d] of Object.entries(defs)) {
    const m = new THREE.MeshLambertMaterial({
      color: d.color,
      flatShading: d.flat !== false,
      transparent: !!d.transparent,
      opacity: d.opacity === undefined ? 1 : d.opacity,
      side: d.side || THREE.FrontSide,
      depthWrite: d.depthWrite === undefined ? true : d.depthWrite
    });
    if (d.emissive !== undefined) { m.emissive = new THREE.Color(d.emissive); m.emissiveIntensity = d.ei || 1; }
    m.userData.shared = true;   // 구역 교체 때 텍스처·재질을 지우지 않도록 표시
    out[key] = m;
  }
  return out;
}

/* 구역 정적 지형을 재질별로 통째로 합친다 — 폰에서 한 화면에 그려지는 드로우콜을 크게 줄인다.
   dynamic 표시된 것(포탈·불꽃·광맥·움직이는 것)과 인스턴싱/포인트는 건드리지 않는다. */
export function mergeStaticGroup(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const byMat = new Map();
  const drop = [];
  const walk = (obj, parentDynamic) => {
    const dyn = parentDynamic || (obj.userData && obj.userData.dynamic);
    if (obj.isMesh && !dyn && !obj.isInstancedMesh && !obj.isSkinnedMesh) {
      const m = obj.material;
      if (m && !Array.isArray(m) && !m.transparent) {
        const local = new THREE.Matrix4().multiplyMatrices(inv, obj.matrixWorld);
        const geo = obj.geometry.index ? obj.geometry.toNonIndexed() : obj.geometry.clone();
        geo.applyMatrix4(local);
        let list = byMat.get(m);
        if (!list) { list = []; byMat.set(m, list); }
        list.push(geo);
        drop.push(obj);
        return;
      }
    }
    for (const c of obj.children.slice()) walk(c, dyn);
  };
  walk(group, false);
  for (const [mat, list] of byMat) {
    let total = 0;
    for (const g of list) total += g.attributes.position.count;
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const uv = new Float32Array(total * 2);
    let o = 0;
    for (const g of list) {
      const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
      pos.set(P.array, o * 3);
      if (N) nor.set(N.array, o * 3);
      if (U) uv.set(U.array, o * 2);
      o += P.count;
      g.dispose();
    }
    const geo2 = new THREE.BufferGeometry();
    geo2.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo2.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo2.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo2.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo2, mat);
    group.add(mesh);
  }
  for (const obj of drop) if (obj.parent) obj.parent.remove(obj);
  return group;
}
