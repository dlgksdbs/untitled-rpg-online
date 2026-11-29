/* 전투·감성 이펙트: 검기 궤적(블레이드 트레일), 타격 불꽃, 데미지 숫자, 예고 장판, 회복 반짝임 */
import * as THREE from '../vendor/three.module.min.js';
import { glowTexture } from './textures.js';

const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();

/* ── 검끝이 지나간 자리를 리본으로 남기는 궤적 ───────────── */
export class BladeTrail {
  constructor(scene, color = 0xffffff, max = 16) {
    this.scene = scene;
    this.max = max;
    this.samples = [];
    this.color = new THREE.Color(color);
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(max * 2 * 3);
    const col = new Float32Array(max * 2 * 3);
    const idx = [];
    for (let i = 0; i < max - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idx.push(a, b, c, b, d, c);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.setDrawRange(0, 0);
    const mat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    scene.add(this.mesh);
    this.geo = geo;
  }

  setColor(hex) { this.color.setHex(hex); }

  push(base, tip, strength = 1) {
    this.samples.push({
      base: base.clone(),
      tip: tip.clone(),
      life: 0.3,
      a: Math.min(1, strength)
    });
    if (this.samples.length > this.max) this.samples.shift();
  }

  update(dt) {
    for (const s of this.samples) s.life -= dt;
    while (this.samples.length && this.samples[0].life <= 0) this.samples.shift();
    const n = this.samples.length;
    if (n < 2) {
      this.geo.setDrawRange(0, 0);
      return;
    }
    const pos = this.geo.attributes.position.array;
    const col = this.geo.attributes.color.array;
    for (let i = 0; i < n; i++) {
      const s = this.samples[i];
      const k = Math.max(0, s.life / 0.3);
      // 끝으로 갈수록 가늘어지고 투명하게 (색을 어둡게 = 가산 혼합에서 투명)
      const taper = 0.25 + 0.75 * (i / Math.max(1, n - 1));
      const bright = k * k * s.a * taper;
      pos[i * 6 + 0] = s.base.x; pos[i * 6 + 1] = s.base.y; pos[i * 6 + 2] = s.base.z;
      pos[i * 6 + 3] = s.tip.x; pos[i * 6 + 4] = s.tip.y; pos[i * 6 + 5] = s.tip.z;
      col[i * 6 + 0] = this.color.r * bright * 0.85;
      col[i * 6 + 1] = this.color.g * bright * 0.85;
      col[i * 6 + 2] = this.color.b * bright * 0.85;
      col[i * 6 + 3] = this.color.r * bright;
      col[i * 6 + 4] = this.color.g * bright;
      col[i * 6 + 5] = this.color.b * bright;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.setDrawRange(0, (n - 1) * 6);
  }
}

export class FX {
  constructor(scene, camera, domLayer) {
    this.scene = scene;
    this.camera = camera;
    this.layer = domLayer;
    this.bursts = [];
    this.rings = [];
    this.slashes = [];
    this.popups = [];
    this.layerEl = domLayer;
    this.pool = [];
    this.motes = [];
    this.trail = new BladeTrail(scene, 0xfff3c8);
  }

  worldToScreen(pos) {
    tmpV.copy(pos).project(this.camera);
    const w = window.innerWidth, h = window.innerHeight;
    return { x: (tmpV.x * 0.5 + 0.5) * w, y: (-tmpV.y * 0.5 + 0.5) * h, behind: tmpV.z > 1 };
  }

  popup(pos, text, cls = '') {
    let el = this.pool.pop();
    if (!el) {
      el = document.createElement('div');
      el.className = 'dmg';
    }
    el.className = 'dmg ' + cls;
    el.textContent = text;
    el.style.opacity = '1';
    el.style.transform = 'translate(-50%,-50%) scale(1)';
    this.layer.appendChild(el);
    const s = this.worldToScreen(pos);
    el.style.left = s.x + 'px';
    el.style.top = s.y + 'px';
    this.popups.push({ el, t: 0, x: s.x, y: s.y, dx: (Math.random() - 0.5) * 26 });
  }

  damage(pos, amount, kind = 'normal') {
    const cls = kind === 'crit' ? 'crit' : kind === 'heal' ? 'heal' : kind === 'player' ? 'hurt' : kind === 'miss' ? 'miss' : '';
    this.popup(pos, (kind === 'heal' ? '+' : kind === 'player' ? '-' : '') + Math.round(amount), cls);
  }

  burst(pos, color, count = 12, speed = 4, size = 0.9, gravity = 8) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x; positions[i * 3 + 1] = pos.y; positions[i * 3 + 2] = pos.z;
      vel.push(new THREE.Vector3((Math.random() - 0.5) * speed, Math.random() * speed * 0.9, (Math.random() - 0.5) * speed));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const m = new THREE.PointsMaterial({
      color, size: 0.14 * size, map: glowTexture(), transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const pts = new THREE.Points(geo, m);
    this.scene.add(pts);
    this.bursts.push({ pts, vel, t: 0, life: 0.7, gravity });
  }

  /* 타격 순간 — 섬광 + 사방 파편 + 충격 링 */
  impact(pos, color = 0xfff0c0, power = 1) {
    this.burst(pos, color, Math.round(8 + 6 * power), 5 + 3 * power, 0.9 + 0.4 * power, 9);
    this.ring(pos, color, 0.8 + power * 0.25, 0.24, 0.4);
    const g = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    g.scale.setScalar(1.6 + power);
    g.position.copy(pos);
    this.scene.add(g);
    this.motes.push({ mesh: g, t: 0, life: 0.18, kind: 'flash' });
  }

  /* 대시 잔상 — 진행 방향으로 늘어난 빛줄기 */
  dashStreak(pos, yaw, color = 0xbfe9ff, len = 3.2) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, len),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = -yaw;
    mesh.position.set(pos.x, 1.0, pos.z);
    this.scene.add(mesh);
    this.motes.push({ mesh, t: 0, life: 0.28, kind: 'fade', yaw });
  }

  petalBurst(pos, color = 0xffc2d8, count = 14) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const vel = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x; positions[i * 3 + 1] = pos.y; positions[i * 3 + 2] = pos.z;
      vel.push(new THREE.Vector3((Math.random() - 0.5) * 5, Math.random() * 3 + 1, (Math.random() - 0.5) * 5));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const m = new THREE.PointsMaterial({ color, size: 0.2, transparent: true, opacity: 0.95, depthWrite: false });
    const pts = new THREE.Points(geo, m);
    this.scene.add(pts);
    this.bursts.push({ pts, vel, t: 0, life: 1.3, gravity: 1.4 });
  }

  /* 검기 — 칼이 지나간 평면을 따라 기울어진 초승달.
     바깥 연무 · 중간 광채 · 안쪽 심지 3겹으로 두께를 줘서 한 번에 눈에 들어오게 한다 */
  slash(pos, yaw, color = 0xffffff, range = 3.4, arc = 120, dur = 0.26, tilt = 1.02) {
    const a0 = -arc / 2 * Math.PI / 180;
    const a1 = arc * Math.PI / 180;
    const layers = [
      { ri: 0.5, ro: 1.0, col: color, op: 0.1, dy: 0 },
      { ri: 0.72, ro: 0.99, col: color, op: 0.2, dy: 0.012 },
      { ri: 0.93, ro: 1.0, col: 0xffffff, op: 0.42, dy: 0.024 }
    ];
    for (const L of layers) {
      const geo = new THREE.RingGeometry(range * L.ri, range * L.ro, 30, 1, a0, a1);
      const m = new THREE.MeshBasicMaterial({
        color: L.col, transparent: true, opacity: L.op, side: THREE.DoubleSide,
        depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      });
      const mesh = new THREE.Mesh(geo, m);
      mesh.rotation.set(-Math.PI / 2 + tilt, 0, yaw - Math.PI / 2, 'YXZ');
      mesh.position.set(pos.x, 1.05 + L.dy, pos.z);
      this.scene.add(mesh);
      this.slashes.push({ mesh, t: 0, life: dur * (L.ri > 0.85 ? 0.7 : 1), spin: (Math.random() > 0.5 ? 1 : -1) * (1.6 + L.ri) });
    }
    // 칼이 출발한 자리의 섬광
    const f = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTexture(), color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    f.scale.setScalar(1.4 + range * 0.12);
    f.position.set(pos.x + Math.sin(yaw) * range * 0.55, 1.05, pos.z + Math.cos(yaw) * range * 0.55);
    this.scene.add(f);
    this.motes.push({ mesh: f, t: 0, life: dur * 0.8, kind: 'flash' });
  }

  /* 방향성 스파크 — AI·몬스터 타격에 방향을 실어 준다 */
  spark(pos, dirYaw, color = 0xffe6c8, count = 10, power = 1) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    const vel = [];
    const dx = Math.sin(dirYaw), dz = Math.cos(dirYaw);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x; positions[i * 3 + 1] = pos.y; positions[i * 3 + 2] = pos.z;
      const spread = 1.2;
      vel.push(new THREE.Vector3(
        dx * (2 + Math.random() * 3 * power) + (Math.random() - 0.5) * spread,
        Math.random() * 2.6 * power + 0.4,
        dz * (2 + Math.random() * 3 * power) + (Math.random() - 0.5) * spread
      ));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const m = new THREE.PointsMaterial({
      color, size: 0.11 + 0.05 * power, map: glowTexture(), transparent: true, opacity: 1,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    });
    const pts = new THREE.Points(geo, m);
    this.scene.add(pts);
    this.bursts.push({ pts, vel, t: 0, life: 0.42, gravity: 10 });
  }

  /* 발밑 먼지 — 달리기·대시·죽음에 땅의 무게를 준다 */
  dust(pos, color = 0xc9bda4, n = 8, power = 1) {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(n * 3);
    const vel = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      positions[i * 3] = pos.x + Math.cos(a) * 0.3;
      positions[i * 3 + 1] = 0.15 + Math.random() * 0.2;
      positions[i * 3 + 2] = pos.z + Math.sin(a) * 0.3;
      vel.push(new THREE.Vector3(Math.cos(a) * (1.2 + Math.random() * 2) * power, 0.6 + Math.random() * 1.2, Math.sin(a) * (1.2 + Math.random() * 2) * power));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const m = new THREE.PointsMaterial({ color, size: 0.3, map: glowTexture(), transparent: true, opacity: 0.55, depthWrite: false, fog: false });
    const pts = new THREE.Points(geo, m);
    this.scene.add(pts);
    this.bursts.push({ pts, vel, t: 0, life: 0.6, gravity: -0.4 });
  }

  /* 몬스터가 쓰러질 때 — 혼이 위로
   */
  soulRise(pos, color = 0xbfe9ff) {
    const geo = new THREE.BufferGeometry();
    const n = 12;
    const positions = new Float32Array(n * 3);
    const vel = [];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 0.4;
      positions[i * 3] = pos.x + Math.cos(a) * r;
      positions[i * 3 + 1] = pos.y + Math.random() * 0.4;
      positions[i * 3 + 2] = pos.z + Math.sin(a) * r;
      vel.push(new THREE.Vector3((Math.random() - 0.5) * 0.5, 1.6 + Math.random() * 1.8, (Math.random() - 0.5) * 0.5));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const m = new THREE.PointsMaterial({ color, size: 0.22, map: glowTexture(), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const pts = new THREE.Points(geo, m);
    this.scene.add(pts);
    this.bursts.push({ pts, vel, t: 0, life: 1.1, gravity: -1.2 });
  }

  ring(pos, color = 0xffffff, radius = 5, life = 0.6, startScale = 0.2) {
    const geo = new THREE.RingGeometry(radius * 0.86, radius, 32);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(geo, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.1, pos.z);
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);
    this.rings.push({ mesh, t: 0, life, grow: 1 });
    return mesh;
  }

  shockwave(pos, color = 0xbfe9ff, radius = 6, life = 0.5) {
    return this.ring(pos, color, radius, life, 0.15);
  }

  beam(from, to, color = 0xffa9bd, width = 0.6, life = 0.4) {
    const dir = new THREE.Vector3().subVectors(to, from);
    dir.y = 0;
    const len = Math.max(0.4, dir.length());
    const geo = new THREE.BoxGeometry(width, 0.9, len);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.copy(from).add(to).multiplyScalar(0.5);
    mesh.position.y = 1.0;
    mesh.rotation.y = Math.atan2(dir.x, dir.z);
    this.scene.add(mesh);
    this.rings.push({ mesh, t: 0, life, grow: 0, fade: true });
  }

  heal(pos) {
    const group = new THREE.Group();
    for (let i = 0; i < 10; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: 0xb8ffd8, transparent: true, opacity: 0.9 }));
      s.position.set((Math.random() - 0.5) * 1.2, Math.random() * 0.5, (Math.random() - 0.5) * 1.2);
      s.userData.vy = 1.2 + Math.random() * 1.6;
      group.add(s);
    }
    group.position.copy(pos);
    this.scene.add(group);
    this.rings.push({ mesh: group, t: 0, life: 1.1, grow: 0, fade: true, rise: true });
  }

  levelUp(pos) {
    const geo = new THREE.RingGeometry(0.9, 1.15, 32);
    const m = new THREE.MeshBasicMaterial({ color: 0xfff0a8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(geo, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.1, pos.z);
    this.scene.add(mesh);
    this.rings.push({ mesh, t: 0, life: 1.2, grow: 5 });
    this.petalBurst(new THREE.Vector3(pos.x, pos.y + 1.2, pos.z), 0xfff0a8, 22);
  }

  /* 피격 섬광 — 재질은 관절끼리 공유되므로 '재질' 단위로 원래 값을 기억한다.
     (메시 단위로 기억하면 같은 재질을 두 번 덮어써서 흰색으로 굳는다) */
  hitFlash(obj, color = 0xffffff, dur = 0.12) {
    const mats = new Set();
    obj.traverse((c) => {
      if (!c.isMesh || !c.material) return;
      const m = c.material;
      if (!m.emissive) return;
      if (!m.userData._flashOrigin) {
        m.userData._flashOrigin = { hex: m.emissive.getHex(), ei: m.emissiveIntensity };
      }
      m.emissive.setHex(color);
      m.emissiveIntensity = 0.5;
      mats.add(m);
    });
    if (!mats.size) return;
    (this._flashes || (this._flashes = [])).push({ mats: [...mats], t: 0, dur });
  }

  update(dt) {
    this.trail.update(dt);
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.t += dt;
      const pos = b.pts.geometry.attributes.position;
      for (let k = 0; k < b.vel.length; k++) {
        const v = b.vel[k];
        v.y -= b.gravity * dt;
        pos.setX(k, pos.getX(k) + v.x * dt);
        pos.setY(k, pos.getY(k) + v.y * dt);
        pos.setZ(k, pos.getZ(k) + v.z * dt);
        if (pos.getY(k) < 0.05) { pos.setY(k, 0.05); v.y *= -0.3; v.x *= 0.7; v.z *= 0.7; }
      }
      pos.needsUpdate = true;
      b.pts.material.opacity = Math.max(0, 1 - b.t / b.life);
      if (b.t >= b.life) {
        this.scene.remove(b.pts);
        b.pts.geometry.dispose();
        b.pts.material.dispose();
        this.bursts.splice(i, 1);
      }
    }
    for (let i = this.motes.length - 1; i >= 0; i--) {
      const m = this.motes[i];
      m.t += dt;
      const k = m.t / m.life;
      if (m.kind === 'flash') {
        m.mesh.material.opacity = Math.max(0, 0.9 * (1 - k));
        m.mesh.scale.setScalar(1.6 + k * 1.8);
      } else if (m.kind === 'fade') {
        m.mesh.material.opacity = Math.max(0, 0.42 * (1 - k));
        m.mesh.position.y = 1.0 + k * 0.4;
      }
      if (m.t >= m.life) {
        this.scene.remove(m.mesh);
        if (m.mesh.geometry) m.mesh.geometry.dispose();
        if (m.mesh.material) m.mesh.material.dispose();
        this.motes.splice(i, 1);
      }
    }
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.t += dt;
      const k = r.t / r.life;
      if (r.rise) {
        r.mesh.position.y += dt * 1.4;
        r.mesh.children.forEach((c) => { c.material.opacity = Math.max(0, 0.9 * (1 - k)); });
      } else if (r.grow) {
        r.mesh.scale.setScalar(1 + k * r.grow);
        if (r.mesh.material) r.mesh.material.opacity = Math.max(0, 0.75 * (1 - k));
      } else if (r.fade) {
        r.mesh.traverse ? r.mesh.traverse((c) => { if (c.material) c.material.opacity = Math.max(0, 0.8 * (1 - k)); }) : null;
        if (r.mesh.material) r.mesh.material.opacity = Math.max(0, 0.8 * (1 - k));
      }
      if (r.t >= r.life) {
        this.scene.remove(r.mesh);
        r.mesh.traverse((c) => { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
        this.rings.splice(i, 1);
      }
    }
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const s = this.slashes[i];
      s.t += dt;
      const k = s.t / s.life;
      s.mesh.material.opacity = Math.max(0, 0.9 * (1 - Math.pow(k, 1.6)));
      s.mesh.scale.setScalar(1 + k * 0.28);
      if (s.spin) s.mesh.rotation.z += s.spin * dt * (1 - k);
      s.mesh.position.y = 1.05 + k * 0.35;
      if (s.t >= s.life) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        s.mesh.material.dispose();
        this.slashes.splice(i, 1);
      }
    }
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.t += dt;
      const k = p.t / 0.95;
      p.el.style.top = (p.y - k * 58) + 'px';
      p.el.style.left = (p.x + p.dx * k) + 'px';
      p.el.style.opacity = String(Math.max(0, 1 - k * k));
      p.el.style.transform = `translate(-50%,-50%) scale(${1 + (1 - k) * 0.15})`;
      if (p.t >= 0.95) {
        p.el.remove();
        if (this.pool.length < 40) this.pool.push(p.el);
        this.popups.splice(i, 1);
      }
    }
    if (this._flashes) {
      for (let i = this._flashes.length - 1; i >= 0; i--) {
        const f = this._flashes[i];
        f.t += dt;
        if (f.t >= f.dur) {
          for (const m of f.mats) {
            const o = m.userData._flashOrigin;
            if (!o) continue;
            m.emissive.setHex(o.hex);
            m.emissiveIntensity = o.ei;
            delete m.userData._flashOrigin;
          }
          this._flashes.splice(i, 1);
        }
      }
    }
  }
}
