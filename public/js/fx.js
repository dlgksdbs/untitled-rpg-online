/* 전투·감성 이펙트: 꽃잎 검기, 부드러운 타격 불꽃, 데미지 숫자, 예고 장판, 회복 반짝임 */
import * as THREE from '../vendor/three.module.min.js';

const tmpV = new THREE.Vector3();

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
      color, size: 0.14 * size, transparent: true, opacity: 1, depthWrite: false, blending: THREE.AdditiveBlending
    });
    const pts = new THREE.Points(geo, m);
    this.scene.add(pts);
    this.bursts.push({ pts, vel, t: 0, life: 0.7, gravity });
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

  slash(pos, yaw, color = 0xffffff, range = 3.4, arc = 120, dur = 0.26) {
    const geo = new THREE.RingGeometry(range * 0.35, range, 24, 1, -arc / 2 * Math.PI / 180, arc * Math.PI / 180);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(geo, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = yaw - Math.PI / 2;
    mesh.position.set(pos.x, 0.85, pos.z);
    this.scene.add(mesh);
    this.slashes.push({ mesh, t: 0, life: dur });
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

  hitFlash(obj, color = 0xffffff, dur = 0.12) {
    obj.traverse((c) => {
      if (c.isMesh && c.material && c.material.emissive) {
        if (c.userData._eo === undefined) {
          c.userData._eo = c.material.emissive.getHex();
          c.userData._ei = c.material.emissiveIntensity;
        }
        c.material.emissive.setHex(color);
        c.material.emissiveIntensity = 0.9;
      }
    });
    const list = this.bursts;
    // 간단히 timers 배열로 복구
    (this._flashes || (this._flashes = [])).push({ obj, t: 0, dur });
  }

  update(dt) {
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
      s.mesh.material.opacity = Math.max(0, 0.85 * (1 - k * k));
      s.mesh.scale.setScalar(1 + k * 0.35);
      s.mesh.position.y = 0.85 + k * 0.5;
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
          f.obj.traverse((c) => {
            if (c.isMesh && c.material && c.userData._eo !== undefined) {
              c.material.emissive.setHex(c.userData._eo);
              c.material.emissiveIntensity = c.userData._ei;
            }
          });
          this._flashes.splice(i, 1);
        }
      }
    }
  }
}
