/* 몬스터·플레이어 머리 위 이름표: 이름 + Lv + 체력바 (3D 월드 좌표 → 화면 투영 HUD)
   · 몬스터: 이름 + Lv + 체력바 / 플레이어: 내 이름 + Lv (체력바는 HUD에 있음)
   · 가까운 것부터 배치하고, 서로 겹치면 뒤쪽 이름표는 잠시 숨겨 시야를 가리지 않는다. */
import * as THREE from '../vendor/three.module.min.js';

const tmpV = new THREE.Vector3();
const HERO_KEY = { self: true };

export class Nameplates {
  constructor(layer, camera) {
    this.layer = layer;
    this.camera = camera;
    this.map = new Map();      // 몬스터 객체 -> record
    this.pool = [];
    this.max = 16;             // 한 화면 최대 이름표 수
    this.cull = 40;            // 일반 몬스터 표시 거리(m)
    this.bossCull = 62;        // 보스는 멀리서도 보이게
  }

  /* 구역 이동 등으로 대상이 통째로 바뀔 때 */
  clear() {
    for (const rec of this.map.values()) {
      rec.el.classList.remove('show');
      this.pool.push(rec.el);
    }
    this.map.clear();
  }

  hideAll() {
    for (const rec of this.map.values()) rec.el.classList.remove('show');
  }

  acquire(target, kind) {
    let rec = this.map.get(target);
    if (rec) return rec;
    const el = this.pool.pop() || document.createElement('div');
    el.className = 'plate' + (kind === 'boss' ? ' boss' : kind === 'self' ? ' self' : kind === 'ai' ? ' ai' : '');
    el.innerHTML = '<div class="prow"><span class="pnm"></span><span class="plv"></span></div><div class="pst"></div><div class="php"><i></i></div>';
    if (!el.parentNode) this.layer.appendChild(el);
    rec = {
      el,
      nameEl: el.querySelector('.pnm'),
      lvEl: el.querySelector('.plv'),
      stEl: el.querySelector('.pst'),
      barEl: el.querySelector('.php'),
      fillEl: el.querySelector('.php i'),
      key: '',
      status: '',
      w: 0,
      h: 0,
      ratio: -1,
      tone: ''
    };
    this.map.set(target, rec);
    return rec;
  }

  label(rec, name, lv, status) {
    const key = name + '|' + lv + '|' + (status || '');
    if (rec.key === key) return;
    rec.key = key;
    rec.nameEl.textContent = name;
    rec.lvEl.textContent = 'Lv.' + lv;
    if (rec.stEl) {
      rec.stEl.textContent = status || '';
      rec.stEl.style.display = status ? 'block' : 'none';
    }
    rec.el.classList.add('show');   // 측정하려면 레이아웃이 살아 있어야 한다
    const w = rec.el.offsetWidth, h = rec.el.offsetHeight;
    rec.w = w || 60;
    rec.h = h || 22;
  }

  /* 대상이 사라졌을 때 (AI 제거 등) — 다음에 재사용하도록 돌려놓는다 */
  drop(target) {
    const rec = this.map.get(target);
    if (!rec) return;
    rec.el.classList.remove('show');
    this.map.delete(target);
    this.pool.push(rec.el);
  }

  health(rec, ratio) {
    const r = Math.max(0, Math.min(1, ratio));
    if (Math.abs(rec.ratio - r) < 0.002 && rec.tone) return;
    rec.ratio = r;
    rec.fillEl.style.transform = 'scaleX(' + r.toFixed(3) + ')';
    const tone = r < 0.28 ? 'low' : r < 0.62 ? 'mid' : '';
    if (tone !== rec.tone) {
      rec.tone = tone;
      rec.barEl.classList.remove('low', 'mid');
      if (tone) rec.barEl.classList.add(tone);
    }
  }

  /* monsters: Game.monsters, boss: Game.boss, hero: Game.hero, aiList: Game.aiAgents */
  update(monsters, boss, hero, heroName, heroLv, aiList) {
    if (!this.layer || !this.camera) return;
    this.camera.updateMatrixWorld();
    const vw = window.innerWidth, vh = window.innerHeight;
    const live = new Set();
    const cand = [];

    const consider = (target, mesh, name, lv, hp, maxHp, kind, dead, status) => {
      live.add(target);
      const rec = this.acquire(target, kind);
      if (dead || !mesh || !mesh.parent) { rec.el.classList.remove('show'); return; }
      this.label(rec, name || (kind === 'self' ? '모험가' : '몬스터'), lv || 1, status);
      if (kind !== 'self' && kind !== 'ai') this.health(rec, maxHp ? hp / maxHp : 1);
      const isBoss = kind === 'boss';

      const headY = (mesh.userData.height || 1.8) + (isBoss ? 0.5 : kind === 'self' ? 0.42 : kind === 'ai' ? 0.6 : 0.32);
      tmpV.copy(mesh.position);
      tmpV.y += headY;
      const dist = this.camera.position.distanceTo(tmpV);
      if (dist > (isBoss ? this.bossCull : this.cull)) { rec.el.classList.remove('show'); return; }
      tmpV.project(this.camera);
      if (tmpV.z >= 1) { rec.el.classList.remove('show'); return; }
      const x = (tmpV.x * 0.5 + 0.5) * vw;
      const y = (-tmpV.y * 0.5 + 0.5) * vh;
      if (x < -70 || x > vw + 70 || y < -30 || y > vh + 40) { rec.el.classList.remove('show'); return; }
      const scale = Math.max(0.62, Math.min(1, 1.12 - dist * 0.016)) * (isBoss ? 1.06 : 1);
      const fade = Math.max(0.15, Math.min(1, ((isBoss ? this.bossCull : this.cull) - dist) / 8));
      cand.push({ rec, x, y, dist, scale, fade });
    };

    for (const m of monsters) {
      consider(m, m.mesh, m.def.name, m.def.lv, m.hp, m.maxHp, 'monster', m.dead || m.deadT > 0);
    }
    if (boss) consider(boss, boss.mesh, boss.def.name, boss.def.lv, boss.hp, boss.maxHp, 'boss', boss.dead || boss.deadT > 0);
    if (hero) consider(HERO_KEY, hero, heroName, heroLv, 1, 1, 'self', false);
    if (aiList) {
      for (const a of aiList) {
        if (!a || !a.mesh) continue;
        const goalIcon = a.goal === 'strength' ? '⚔️' : '🎒';
        consider(a, a.mesh, '🤖 ' + a.name, a.level, 1, 1, 'ai', false,
          `${goalIcon} ${a.goalName || ''} · ${a.localStatus || a.status || '사냥 중'}`);
      }
    }

    // 사라진 대상 정리
    for (const [target, rec] of this.map) {
      if (live.has(target)) continue;
      rec.el.classList.remove('show');
      this.map.delete(target);
      this.pool.push(rec.el);
    }

    // 가까운 순으로 배치, 화면에서 겹치면 뒤쪽은 숨긴다
    cand.sort((a, b) => a.dist - b.dist);
    const placed = [];
    let shown = 0;
    for (const c of cand) {
      const r = c.rec;
      const bw = r.w * c.scale, bh = r.h * c.scale;
      const box = { x0: c.x - bw / 2, x1: c.x + bw / 2, y0: c.y - bh, y1: c.y };
      // 화면 밖으로 잘리거나 상단 HUD·하단 버튼 영역을 가리면 숨긴다
      if (box.x0 < 4 || box.x1 > vw - 4 || box.y0 < 88 || box.y1 > vh - 6) {
        r.el.classList.remove('show'); continue;
      }
      let blocked = shown >= this.max;
      if (!blocked) {
        for (const p of placed) {
          if (box.x0 - 2 < p.x1 && box.x1 + 2 > p.x0 && box.y0 - 2 < p.y1 && box.y1 + 2 > p.y0) { blocked = true; break; }
        }
      }
      if (blocked) { r.el.classList.remove('show'); continue; }
      placed.push(box);
      shown++;
      r.el.classList.add('show');
      r.el.style.opacity = c.fade.toFixed(2);
      // transform-origin: 0 0 기준으로 좌하단(이름표 아래 중앙)이 머리 위에 오도록 배치
      r.el.style.transform = 'translate(' + (c.x - bw / 2).toFixed(1) + 'px,' + (c.y - bh).toFixed(1) + 'px) scale(' + c.scale.toFixed(3) + ')';
    }
  }
}
