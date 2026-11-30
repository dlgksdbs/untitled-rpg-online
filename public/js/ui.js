/* HUD · 마을 시설 패널(제작/강화/전당포/잡화점/조합소/분해소/1일 보상/대시) · 퀘스트 · 거래소 · 조이스틱 */
import {
  WEAPONS, MATERIALS, SKILLS, ZONES, ZONE_BY_ID, QUESTS, SHOP_ITEMS, ALCHEMY, GATES, FACILITIES,
  MAX_ENHANCE, enhanceCost, enhanceRate, weaponAtk, qualityMult, STATS, DAILY_REWARD,
  DASH_UPGRADE_COST, RECOMBINE_COST, XP_TABLE,
  ACCESSORIES, ACCESSORY_BY_ID, ACC_SLOTS, accStats, ACC_ENHANCE_COST, WORLD
} from './data.js';
import { audio } from './audio.js';
import { createFullscreenToggle } from './fullscreen.js';

const $ = (id) => document.getElementById(id);
const W = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));
const fmt = (n) => Number(n || 0).toLocaleString();
const pct = (n) => Math.round(n * 100) + '%';

const PANEL_TITLES = {
  inv: '🎒 가방 · 캐릭터', skills: '✨ 스킬', map: '🗺️ 사냥터 지도',
  craft: '⚒️ 무기 제작소', enhance: '✨ 강화소', pawn: '💰 전당포',
  general: '🛒 잡화점', alchemy: '🧪 조합소', salvage: '🔨 분해소',
  daily: '🎁 1일 보상', dash: '💨 대시 업그레이드',
  quest: '🧚 길잡이 이슬', market: '🏪 모험가 거래소'
};

export class UI {
  constructor() {
    this.game = null;
    this.modalOpen = false;
    this.panel = null;
    this.joystickEl = $('stickBase');
    this.knob = $('stickKnob');
    this.joystick = { active: false, dx: 0, dy: 0, id: null };
    this.bind();
    setInterval(() => this.tickCooldowns(), 90);
  }

  attach(game) {
    this.game = game;
    game.joystick = this.joystick;
    this.updateHUD();
    this.updateSkillBar();
    this.updateQuest();
  }

  bind() {
    const g = () => this.game;

    $('startBtn').addEventListener('click', () => {
      audio.init();
      $('startOverlay').classList.add('hidden');
      g().begin();
      this.begin();
    });

    const base = this.joystickEl;
    const setStick = (e) => {
      const r = base.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      let dx = (e.clientX - cx) / (r.width / 2 - 12);
      let dy = (e.clientY - cy) / (r.height / 2 - 12);
      const m = Math.hypot(dx, dy);
      if (m > 1) { dx /= m; dy /= m; }
      this.joystick.dx = dx;
      this.joystick.dy = dy;
      this.knob.style.transform = `translate(${dx * 34}px, ${dy * 34}px)`;
    };
    base.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.init();
      this.joystick.active = true;
      this.joystick.id = e.pointerId;
      base.setPointerCapture(e.pointerId);
      setStick(e);
    });
    base.addEventListener('pointermove', (e) => {
      if (!this.joystick.active || e.pointerId !== this.joystick.id) return;
      setStick(e);
    });
    const endStick = (e) => {
      if (e.pointerId !== this.joystick.id) return;
      this.joystick = { active: false, dx: 0, dy: 0, id: null };
      this.game.joystick = this.joystick;
      this.knob.style.transform = 'translate(0,0)';
    };
    base.addEventListener('pointerup', endStick);
    base.addEventListener('pointercancel', endStick);

    const atk = $('atkBtn');
    let holdTimer = null;
    atk.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      audio.init();
      g().attack();
      clearInterval(holdTimer);
      holdTimer = setInterval(() => g().attack(), 220);
    });
    const stopHold = () => { clearInterval(holdTimer); holdTimer = null; };
    atk.addEventListener('pointerup', stopHold);
    atk.addEventListener('pointercancel', stopHold);
    atk.addEventListener('pointerleave', stopHold);

    $('dashBtn').addEventListener('pointerdown', (e) => { e.preventDefault(); audio.init(); g().dash(); });
    document.querySelectorAll('.skill').forEach((btn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        audio.init();
        g().castSkill(Number(btn.dataset.slot));
      });
    });
    $('hpPot').addEventListener('pointerdown', (e) => { e.preventDefault(); g().usePotion('hp'); });
    $('mpPot').addEventListener('pointerdown', (e) => { e.preventDefault(); g().usePotion('mp'); });

    $('btnMap').addEventListener('click', () => this.openPanel('map'));
    $('btnInv').addEventListener('click', () => this.openPanel('inv'));
    $('btnSkills').addEventListener('click', () => this.openPanel('skills'));
    $('btnMarket').addEventListener('click', () => { this.openPanel('market'); g().refreshMarket(); });
    if ($('btnReturn')) $('btnReturn').addEventListener('click', () => { audio.init(); g().returnToTown(); });
    $('btnMute').addEventListener('click', () => {
      audio.init();
      const m = audio.toggleMute();
      g().state.muted = m;
      $('btnMute').textContent = m ? '🔕' : '🔔';
      this.toast(m ? '소리를 껐어요 🔕' : '잔잔한 음악을 켰어요 🔔', 'good', 1300);
      g().save();
    });

    $('promptBtn').addEventListener('click', () => { audio.init(); g().interact(); });

    const fsBtn = $('btnFull');
    if (fsBtn) {
      const fs = createFullscreenToggle({
        buttons: [fsBtn],
        onChange: (on) => {
          fsBtn.textContent = on ? '⤡' : '⛶';
          fsBtn.classList.toggle('is-on', on);
          setTimeout(() => { if (g() && g().resize) g().resize(); }, 120);
        },
        onError: (why) => {
          if (why === 'unsupported') this.toast('이 브라우저에서는 전체화면을 지원하지 않아요. 홈 화면에 추가하면 더 넓게 즐길 수 있어요', 'warn', 2400);
          else this.toast('전체화면 전환이 거부됐어요. 잠시 후 다시 눌러 주세요', 'warn', 2000);
        }
      });
      fsBtn.addEventListener('click', (e) => {
        e.preventDefault();
        audio.init();
        fsBtn.classList.remove('pulse');
        void fsBtn.offsetWidth;
        fsBtn.classList.add('pulse');
        fs.toggle();
      });
    }
    $('modalClose').addEventListener('click', () => this.closeAll());
    $('modalWrap').addEventListener('click', (e) => { if (e.target === $('modalWrap')) this.closeAll(); });

    $('modalBody').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]');
      if (!btn) return;
      const act = btn.dataset.act;
      const id = btn.dataset.id;
      const gg = g();
      audio.init();
      audio.sfx('uiux');
      const refresh = () => this.openPanel(this.panel);
      if (act === 'close') this.closeAll();
      else if (act === 'equip') { gg.equipWeapon(id); refresh(); }
      else if (act === 'accEquip') { const r = gg.equipAccessory(id); if (!r.ok) this.toast(r.msg, 'warn', 1600); refresh(); }
      else if (act === 'accUnequip') { gg.unequipAccessory(id); refresh(); }
      else if (act === 'accEnh') {
        const r = gg.enhanceAccessory(id);
        this.toast(r.ok ? `장신구 +${r.enh} 강화!` : r.msg, r.ok ? 'good' : 'warn', 1600);
        refresh();
      }
      else if (act === 'craft') {
        const r = gg.craft(id);
        if (!r.ok) this.toast(r.msg, 'warn', 2200);
        refresh();
      } else if (act === 'recombine') {
        const r = gg.recombine(id);
        if (!r.ok) this.toast(r.msg, 'warn', 2000);
        refresh();
      } else if (act === 'enhance' || act === 'enhanceProtect') {
        const r = gg.enhance(id, act === 'enhanceProtect');
        if (!r.ok) this.toast(r.msg, 'warn', 1900);
        refresh();
      } else if (act === 'shopbuy') {
        const r = gg.buy(id);
        this.toast(r.ok ? `${r.name} 구매 완료` : r.msg, r.ok ? 'good' : 'warn', 1500);
        refresh();
      } else if (act === 'travel') {
        gg.travel(id);
      } else if (act === 'rename') {
        const input = $('nameIn');
        const r = gg.renamePlayer(input ? input.value : '');
        this.toast(r.ok ? `이름을 「${gg.state.name}」로 바꿨어요` : r.msg, r.ok ? 'good' : 'warn', 1800);
        refresh();
      } else if (act === 'stat') {
        gg.spendStat(id);
        refresh();
      } else if (act === 'soup') {
        const r = gg.useForgetSoup();
        if (!r.ok) this.toast(r.msg, 'warn', 1800);
        refresh();
      } else if (act === 'slot') {
        const slot = Number(btn.dataset.slot);
        const sid = btn.dataset.skill;
        gg.equipSkill(slot, sid);
        refresh();
      } else if (act === 'unequip') {
        const slot = Number(btn.dataset.slot);
        gg.state.skillsEquipped[slot] = null;
        gg.ui.updateSkillBar();
        gg.save();
        refresh();
      } else if (act === 'sell1') {
        gg.sellMaterial(id, 1);
        refresh();
      } else if (act === 'sellAll') {
        gg.sellMaterial(id, gg.state.materials[id] || 1);
        refresh();
      } else if (act === 'sellWeapon') {
        gg.sellWeaponItem(id);
        refresh();
      } else if (act === 'alchemy') {
        const r = gg.alchemy(id);
        if (!r.ok) this.toast(r.msg, 'warn', 2000);
        refresh();
      } else if (act === 'salvage') {
        const r = gg.salvage(id);
        if (!r.ok) this.toast(r.msg, 'warn', 2000);
        refresh();
      } else if (act === 'salvageMat') {
        const r = gg.salvageMaterial(id, gg.state.materials[id] || 1);
        if (!r.ok) this.toast(r.msg, 'warn', 1600);
        refresh();
      } else if (act === 'daily') {
        const r = gg.claimDaily();
        if (!r.ok) this.toast(r.msg, 'warn', 2000);
        refresh();
      } else if (act === 'dashUp') {
        const r = gg.upgradeDash();
        if (!r.ok) this.toast(r.msg, 'warn', 2200);
        refresh();
      } else if (act === 'list') {
        const card = btn.closest('.card');
        const input = card ? card.querySelector('.priceIn') : null;
        const price = input ? Number(input.value) : 0;
        if (!price || price < 1) { this.toast('가격을 입력해 주세요', 'warn', 1600); return; }
        const qty = Number(btn.dataset.qty) || 1;
        gg.listItem(btn.dataset.kind, btn.dataset.id, qty, price, Number(btn.dataset.q) || 0, Number(btn.dataset.e) || 0);
      } else if (act === 'buy') {
        gg.buyListing(btn.dataset.id);
      } else if (act === 'cancel') {
        gg.cancelListing(btn.dataset.id);
      } else if (act === 'refresh') {
        gg.refreshMarket();
        this.toast('거래소를 새로고침했어요', 'good', 1200);
      } else if (act === 'openMarket') {
        this.openPanel('market');
        gg.refreshMarket();
      } else if (act === 'jumpQuest') {
        const i = Number(btn.dataset.idx);
        gg.state.questIndex = i;
        gg.state.questProgress = 0;
        gg.ui.updateQuest();
        refresh();
      }
    });
  }

  begin() {
    const g = this.game;
    this.updateHUD();
    this.updateQuest();
    this.startMinimap();
    this.toast('루나마을 · 왼쪽 위 길잡이 이슬에게 말을 걸어 보세요', 'good', 3200);
    setTimeout(() => this.toast('무기 제작소 · 강화소 · 전당포 · 잡화점 · 조합소 · 분해소 · 1일 보상이 광장을 둘러싸고 있어요', 'good', 4200), 2400);
  }

  /* ── HUD ──────────────────────────────── */
  updateHUD() {
    if (!this.game) return;
    const g = this.game, s = g.state;
    $('plv').textContent = 'Lv.' + s.level;
    if ($('pname')) $('pname').textContent = s.name || '모험가';
    $('gold').textContent = fmt(s.gold);
    $('hpPotN').textContent = s.potions.hp || 0;
    $('mpPotN').textContent = s.potions.mp || 0;
    if ($('qualityChip')) {
      const w = g.weaponDef;
      $('qualityChip').innerHTML = `${w.name} <b>품질 ${g.quality}%</b>${g.enh ? ` <i>+${g.enh}</i>` : ''}`;
    }
    if ($('btnReturn')) $('btnReturn').classList.toggle('hidden', s.zone === 'luna');
    this.updateBars();
    this.updateSkillBar();
    this.updateQuest();
    this.updateCraft();
  }

  updateBars() {
    if (!this.game) return;
    const g = this.game, s = g.state;
    const hp = Math.max(0, s.hp), mhp = g.maxHp;
    const mp = Math.max(0, s.mp), mmp = g.maxMp;
    $('hpfill').style.transform = `scaleX(${Math.min(1, hp / mhp)})`;
    $('mpfill').style.transform = `scaleX(${Math.min(1, mp / mmp)})`;
    $('hptext').textContent = `${Math.round(hp)}/${mhp}`;
    $('mptext').textContent = `${Math.round(mp)}/${mmp}`;
    $('xpfill').style.transform = `scaleX(${Math.min(1, s.exp / g.xpNeed)})`;
    $('xptext').textContent = `${Math.floor(s.exp)}/${g.xpNeed}`;
  }

  updateSkillBar() {
    if (!this.game) return;
    const g = this.game, s = g.state;
    document.querySelectorAll('.skill').forEach((btn, i) => {
      const sid = s.skillsEquipped[i];
      const sk = sid ? SKILLS[sid] : null;
      const ico = btn.querySelector('.ico');
      ico.textContent = sk ? sk.icon : '＋';
      btn.classList.toggle('empty', !sk);
      btn.title = sk ? sk.name : '빈 슬롯';
      btn.querySelector('.key').textContent = String(i + 1);
    });
    $('hpPotN').textContent = s.potions.hp || 0;
    $('mpPotN').textContent = s.potions.mp || 0;
  }

  tickCooldowns() {
    if (!this.game) return;
    const g = this.game;
    document.querySelectorAll('.skill').forEach((btn, i) => {
      const sid = g.state.skillsEquipped[i];
      const sk = sid ? SKILLS[sid] : null;
      const mask = btn.querySelector('.cdmask');
      const left = g.cd.skills[i] || 0;
      if (sk && left > 0) {
        mask.classList.add('on');
        mask.style.setProperty('--a', `${(left / sk.cd) * 360}deg`);
      } else mask.classList.remove('on');
    });
    const dm = $('dashBtn').querySelector('.cdmask');
    if (g.cd.dash > 0 && g.dashConfig.cd > 0) { dm.classList.add('on'); dm.style.setProperty('--a', `${(g.cd.dash / g.dashConfig.cd) * 360}deg`); }
    else dm.classList.remove('on');
  }

  updateCraft() {
    if (!this.game) return;
    const c = this.game.state.crafting;
    const chip = $('craftChip');
    if (!chip) return;
    if (!c) { chip.classList.add('hidden'); return; }
    const w = W[c.id];
    const total = Math.max(1, c.endsAt - c.startedAt);
    const left = Math.max(0, c.endsAt - Date.now());
    const p = 1 - left / total;
    chip.classList.remove('hidden');
    chip.innerHTML = `<span>⚒️ ${w ? w.name : c.id}</span><i style="transform:scaleX(${p})"></i><em>${Math.ceil(left / 1000)}초</em>`;
  }

  setZone(z) {
    $('zoneName').textContent = z.name;
    $('zoneSub').textContent = z.sub;
    const label = z.id === 'luna' ? '중앙 섬' : `${z.range || z.num}구역`;
    $('zoneBadge').textContent = label;
    $('mmZone').textContent = z.name;
    if ($('btnReturn')) $('btnReturn').classList.toggle('hidden', z.id === 'luna');
    audio.setZone(z.id);
    this.updateQuest();
    this.drawMinimap();
  }

  startMinimap() {
    if (this._mmTimer) return;
    this._mmTimer = setInterval(() => this.drawMinimap(), 200);
  }

  drawMinimap() {
    const g = this.game;
    const cv = $('minimap');
    if (!g || !g.hero || !cv || !g.zoneRadius) return;
    const ctx = cv.getContext('2d');
    const W2 = cv.width, H2 = cv.height, cx = W2 / 2, cy = H2 / 2;
    const R = W2 / 2 - 4;
    const scale = R / (g.zoneRadius + 6);
    const zc = {
      luna: '#2e4a33', goblin: '#2b4a2a', bluewater: '#2a4a5a', cave: '#2a3348', desert: '#5a4a30', lava: '#4a3030',
      maple: '#4a2f3a', dojo: '#3a2028', glacier: '#3a4d5e', edge: '#3a4d5e',
      winter1: '#3a4758', winter2: '#3a4758', winter3: '#3a4758', abyss: '#241426'
    };
    ctx.clearRect(0, 0, W2, H2);
    ctx.fillStyle = zc[g.state.zone] || '#26303a';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(201,164,92,0.5)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
    for (const rr of [0.33, 0.66]) { ctx.beginPath(); ctx.arc(cx, cy, R * rr, 0, Math.PI * 2); ctx.stroke(); }
    const px = g.hero.position.x, pz = g.hero.position.z;
    const toMap = (x, z) => [cx + (x - px) * scale, cy + (z - pz) * scale];
    // 시설
    if (g.state.zone === 'luna') {
      for (const f of FACILITIES) {
        const [mx, my] = toMap(f.x, f.z);
        if (Math.hypot(mx - cx, my - cy) > R - 5) continue;
        ctx.fillStyle = 'rgba(238,217,163,0.85)';
        ctx.beginPath(); ctx.arc(mx, my, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    for (const pt of g.zonePortals || []) {
      const [mx, my] = toMap(pt.x, pt.z);
      if (Math.hypot(mx - cx, my - cy) > R - 4) continue;
      ctx.fillStyle = '#6fc8ff';
      ctx.fillRect(mx - 4, my - 4, 8, 8);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(mx - 4, my - 4, 8, 8);
    }
    for (const m of g.monsters) {
      if (m.dead) continue;
      const [mx, my] = toMap(m.mesh.position.x, m.mesh.position.z);
      if (Math.hypot(mx - cx, my - cy) > R - 3) continue;
      ctx.fillStyle = '#d9534f';
      ctx.beginPath(); ctx.arc(mx, my, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    for (const a of g.aiAgents || []) {
      const [mx, my] = toMap(a.mesh.position.x, a.mesh.position.z);
      if (Math.hypot(mx - cx, my - cy) > R - 3) continue;
      ctx.fillStyle = a.goal === 'strength' ? '#ffb07a' : '#8fe0a0';
      ctx.beginPath(); ctx.arc(mx, my, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(10,14,12,0.8)'; ctx.lineWidth = 1; ctx.stroke();
    }
    if (g.boss && !g.boss.dead) {
      const [mx, my] = toMap(g.boss.mesh.position.x, g.boss.mesh.position.z);
      if (Math.hypot(mx - cx, my - cy) <= R - 3) {
        ctx.fillStyle = '#ffd24a';
        ctx.beginPath(); ctx.arc(mx, my, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#7a1d1d'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-g.heroYaw);
    ctx.fillStyle = '#f4f0e2';
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#c9a45c'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
  }

  showBossBar(b) {
    const el = $('bossBar');
    el.classList.remove('hidden');
    $('bossName').textContent = b.def.name;
    const mech = {
      armorGoblin: '빨간 장판을 피하세요',
      bloodSamurai: '일섬은 대시로! 슬래쉬는 딜 타임',
      titan: '발밑 장판·순간이동 주의',
      incarnation: '광명이 오면 뒤를 돌아보세요',
      winterGuardian: b.yellow ? '🌟 지금 공격!' : '큐브가 노랗게 변할 때까지 대기',
      abyssGuardian: '돌진을 피하고 각성에 대비'
    }[b.mechanic] || (b.phase === 2 ? '격노' : (b.def.title || ''));
    $('bossPhase').textContent = mech;
    $('bossFill').style.transform = `scaleX(${Math.max(0, b.hp / b.maxHp)})`;
    $('bossBar').classList.toggle('yellow', !!b.yellow);
  }

  hideBossBar() { $('bossBar').classList.add('hidden'); }

  bossDefeated(name, dropHint) {
    this.banner(`⚔️ ${name} 격파!`, dropHint || '전리품이 떨어졌어요');
  }

  gwangmyeong(on) {
    const el = $('gmWarning');
    if (!el) return;
    el.classList.toggle('hidden', !on);
    if (on) {
      el.innerHTML = '<b>☀️ 광명</b><span>뒤를 돌아보세요! (화면을 돌려 보스를 등지기)</span>';
      audio.sfx('boss');
    }
  }

  banner(title, sub, ms = 2600) {
    const div = document.createElement('div');
    div.style.cssText = `position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);z-index:25;
      background:rgba(255,252,246,0.96);border:2px solid #fff;border-radius:22px;padding:18px 24px;text-align:center;
      box-shadow:0 16px 40px rgba(110,90,120,0.28);animation:toastIn .4s ease-out;max-width:84vw;pointer-events:none`;
    div.innerHTML = `<div style="font-size:17px;font-weight:900;margin-bottom:4px">${title}</div>
      <div style="font-size:11px;color:#7d7389">${sub || ''}</div>`;
    $('app').appendChild(div);
    setTimeout(() => { div.style.transition = 'opacity .4s'; div.style.opacity = '0'; }, ms);
    setTimeout(() => div.remove(), ms + 500);
  }

  levelUpEffect() {
    const f = document.createElement('div');
    f.className = 'levelup-flash';
    $('app').appendChild(f);
    setTimeout(() => f.remove(), 950);
  }

  toast(msg, kind = '', ms = 1900) {
    const el = document.createElement('div');
    el.className = 'toast ' + kind;
    el.textContent = msg;
    el.style.setProperty('--life', (ms / 1000) + 's');
    $('toasts').appendChild(el);
    setTimeout(() => el.remove(), ms + 350);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
  }

  setPrompt(near) {
    const el = $('prompt');
    if (!near) { el.classList.add('hidden'); return; }
    el.classList.remove('hidden');
    $('promptBtn').textContent = near.label;
  }

  fade(on) { $('fade').classList.toggle('on', !!on); }

  updateQuest() {
    if (!this.game) return;
    const g = this.game;
    const q = g.quest;
    const card = $('questCard');
    if (!q) {
      $('questTitle').textContent = '길잡이의 여정을 마쳤어요';
      $('questText').textContent = '루나마을과 1세계를 자유롭게 누벼 보세요 🌸';
      $('questCount').textContent = '완료';
      card.classList.add('done');
      return;
    }
    card.classList.remove('done');
    $('questTitle').textContent = q.title;
    const need = q.goal.count || 1;
    const cur = Math.min(need, g.state.questProgress);
    $('questCount').textContent = `${cur}/${need}`;
    $('questText').textContent = q.text;
  }

  questComplete(q) {
    const r = q.reward || {};
    const rewards = [];
    if (r.gold) rewards.push(`🪙 ${fmt(r.gold)}`);
    if (r.exp) rewards.push(`✨ ${fmt(r.exp)} EXP`);
    if (r.items) Object.entries(r.items).forEach(([m, n]) => rewards.push(`${MATERIALS[m] ? MATERIALS[m].icon + MATERIALS[m].name : m} ×${n}`));
    if (r.tickets) Object.entries(r.tickets).forEach(([k, n]) => rewards.push(`${k === 'protect' ? '🧿 하락 방지권' : k} ×${n}`));
    if (r.potions) Object.entries(r.potions).forEach(([k, n]) => rewards.push(`${k === 'hp' ? '🍓 체력 포션' : '🫐 마나 포션'} ×${n}`));
    if (r.skills) r.skills.forEach((s) => rewards.push(`${SKILLS[s] ? SKILLS[s].icon + SKILLS[s].name : s} 스킬북`));
    this.banner(`📖 ${q.title} 완료!`, rewards.join(' · ') || '보상 획득', 3000);
    audio.sfx('quest');
  }

  craftComplete(w, q, good) {
    const color = q >= 85 ? '#ffd24a' : q >= 70 ? '#a8e6cf' : q >= 40 ? '#d8d8d8' : '#d98b8b';
    this.banner(`⚒️ ${w.name} 완성!`, `품질 <b style="color:${color}">${q}%</b> · ${good}`, 3200);
  }

  /* ── 모달 ─────────────────────────────── */
  openQuest() { this.openPanel('quest'); }

  openPanel(name) {
    this.panel = name;
    this.modalOpen = true;
    $('modalTitle').textContent = PANEL_TITLES[name] || name;
    $('modalBody').innerHTML = this.renderPanel(name);
    $('modalWrap').classList.remove('hidden');
    $('modalWrap').style.display = 'flex';
    audio.sfx('uiux');
  }

  closeAll() {
    this.modalOpen = false;
    $('modalWrap').classList.add('hidden');
    if (this.panel === 'quest') this.game.ui.updateQuest();
    this.panel = null;
  }

  renderPanel(name) {
    const g = this.game;
    if (name === 'inv') return this.renderInv(g);
    if (name === 'skills') return this.renderSkills(g);
    if (name === 'map') return this.renderMap(g);
    if (name === 'craft') return this.renderCraft(g);
    if (name === 'enhance') return this.renderEnhance(g);
    if (name === 'pawn') return this.renderPawn(g);
    if (name === 'general') return this.renderGeneral(g);
    if (name === 'alchemy') return this.renderAlchemy(g);
    if (name === 'salvage') return this.renderSalvage(g);
    if (name === 'daily') return this.renderDaily(g);
    if (name === 'dash') return this.renderDash(g);
    if (name === 'quest') return this.renderQuest(g);
    if (name === 'market') return this.renderMarket(g);
    return '';
  }

  renderInv(g) {
    const s = g.state;
    const w = g.weaponDef;
    const q = g.quality;
    const enh = g.enh;
    let html = '';
    html += `<div class="sec"><h3>⚔️ 장착한 무기</h3>
      <div class="card equipped"><div class="row">
        <div class="grow">
          <div class="name">${w.name}${enh ? ` <span class="tag gold">+${enh}</span>` : ''} <span class="tag">품질 ${q}%</span></div>
          <div class="sub">공격력 ${weaponAtk(w, enh, q)} (품질 배율 ${pct(qualityMult(q))}) · 공속 ${w.aspd}s · ${w.desc}</div>
        </div>
        <span class="tag">장착 중</span>
      </div></div></div>`;

    html += `<div class="sec"><h3>🎒 보유 무기 <i>탭해서 장착</i></h3>`;
    for (const id of s.owned) {
      const wd = W[id];
      if (id === s.weapon) continue;
      const e = s.enh[id] || 0;
      const qq = s.qual[id] || 100;
      html += `<div class="card"><div class="row">
        <div class="grow"><div class="name">${wd.name}${e ? ` <span class="tag gold">+${e}</span>` : ''}</div>
        <div class="sub">공격력 ${weaponAtk(wd, e, qq)} · 품질 ${qq}% · 필요 Lv.${wd.level}</div></div>
        <button class="btn ghost" data-act="equip" data-id="${id}">장착</button>
      </div></div>`;
    }
    html += `</div>`;

    // 장신구 3슬롯 (제없알 악세사리)
    html += `<div class="sec"><h3>💍 장신구 <i>3슬롯 · 품질 · 골드 강화</i></h3><div class="grid2" style="gap:6px">`;
    for (const slot of ACC_SLOTS) {
      const uid = (s.accEquipped || [])[ACC_SLOTS.findIndex((x) => x.id === slot.id)];
      const inst = uid && s.acc ? s.acc[uid] : null;
      const def = inst ? ACCESSORY_BY_ID[inst.id] : null;
      const b = def ? accStats(def, inst.q, inst.enh) : null;
      html += `<div class="card"><div class="row"><span style="font-size:18px">${slot.icon}</span>
        <div class="grow"><div class="name">${def ? def.name : slot.name + ' (비어 있음)'}${inst && inst.enh ? ` <span class="tag gold">+${inst.enh}</span>` : ''}</div>
        <div class="sub">${def ? `품질 ${inst.q}% · 공격 +${b.atk} · 체력 +${b.hp} · 방어 +${b.def} · 마나 +${b.mp}` : '조합소에서 제작해 장착하세요'}</div></div>
      </div>${inst ? `<div class="row" style="gap:5px;margin-top:6px;justify-content:flex-end">
        <button class="btn ghost" data-act="accEnh" data-id="${uid}">강화 🪙${ACC_ENHANCE_COST(inst.enh || 0).toLocaleString()}</button>
        <button class="btn ghost" data-act="accUnequip" data-id="${uid}">해제</button></div>` : ''}</div>`;
    }
    html += `</div>`;
    const accUids = Object.keys(s.acc || {});
    if (accUids.length) {
      html += `<div class="sec"><h3>🎒 보유 장신구</h3>`;
      for (const uid of accUids) {
        const inst = s.acc[uid];
        const def = ACCESSORY_BY_ID[inst.id];
        if (!def) continue;
        const b = accStats(def, inst.q, inst.enh);
        const equipped = (s.accEquipped || []).includes(uid);
        html += `<div class="card"><div class="row"><span style="font-size:18px">${def.icon}</span>
          <div class="grow"><div class="name">${def.name}${inst.enh ? ` <span class="tag gold">+${inst.enh}</span>` : ''} <span class="tag">품질 ${inst.q}%</span></div>
          <div class="sub">공격 +${b.atk} · 체력 +${b.hp} · 방어 +${b.def} · 마나 +${b.mp}</div></div>
          <button class="btn ${equipped ? 'ghost' : ''}" data-act="${equipped ? 'accUnequip' : 'accEquip'}" data-id="${uid}">${equipped ? '해제' : '장착'}</button>
        </div></div>`;
      }
      html += `</div>`;
    }

    html += `<div class="sec"><h3>🧪 회복 · 아이템</h3><div class="grid2">
      <div class="card"><div class="row"><i class="flask hp" style="margin:0"></i><div class="grow"><div class="name">체력 포션</div><div class="sub">체력 45% 회복</div></div><b>${s.potions.hp || 0}</b></div></div>
      <div class="card"><div class="row"><i class="flask mp" style="margin:0"></i><div class="grow"><div class="name">마나 포션</div><div class="sub">마나 50% 회복</div></div><b>${s.potions.mp || 0}</b></div></div>
      <div class="card"><div class="row"><span style="font-size:18px">🍲</span><div class="grow"><div class="name">망각의 스프</div><div class="sub">스탯 초기화</div></div><b>${s.items.soup || 0}</b></div>
        <button class="btn ghost" data-act="soup" ${(s.items.soup || 0) > 0 ? '' : 'disabled'} style="margin-top:6px;width:100%">사용하기</button></div>
      <div class="card"><div class="row"><span style="font-size:18px">🧿</span><div class="grow"><div class="name">하락 방지권</div><div class="sub">강화 실패 보호</div></div><b>${s.items.protect || 0}</b></div></div>
    </div></div>`;

    html += `<div class="sec"><h3>🍀 재료 · 전리품</h3><div class="mats">`;
    const entries = Object.entries(s.materials).filter(([, n]) => n > 0);
    if (!entries.length) html += `<span class="hintline">아직 모은 재료가 없습니다. 사냥터에서 몬스터를 처치해 보세요.</span>`;
    for (const [id, n] of entries) {
      const m = MATERIALS[id];
      if (!m) continue;
      html += `<span class="mat">${m.icon} ${m.name} <b>×${n}</b></span>`;
    }
    html += `</div></div>`;

    html += `<div class="sec"><h3>💪 능력치 <span class="spchip">포인트 ${s.sp}</span></h3>
      <div class="hintline" style="margin-bottom:8px">레벨이 오를 때마다 3포인트. 망각의 스프로 언제든 초기화할 수 있어요.</div>`;
    for (const st of STATS) {
      html += `<div class="statrow"><span class="nm">${st.icon} ${st.name}</span>
        <span class="vl">${s.stats[st.id]}</span>
        <button class="spbtn" data-act="stat" data-id="${st.id}" ${s.sp <= 0 ? 'disabled' : ''}>+</button>
        <span class="sub">${st.desc}</span></div>`;
    }
    html += `<div class="hintline" style="margin-top:8px">공격력 <b>${g.atk}</b> · 체력 <b>${g.maxHp}</b> · 마나 <b>${g.maxMp}</b> · 방어 <b>${Math.round(g.def)}</b> · 치명타 <b>${Math.round(g.crit * 100)}%</b></div>`;
    html += `</div>`;

    html += `<div class="sec"><h3>📜 기록</h3><div class="hintline">Lv.${s.level} · 처치 ${s.kills} · 플레이 ${Math.floor(s.playSec / 60)}분 · 길잡이 ${s.questIndex}/${QUESTS.length} · 보스 ${Object.values(s.bossKilled).reduce((a, b) => a + b, 0)}회 · 대시 ${s.dashUpgraded ? '업그레이드' : '기본'}</div></div>`;
    return html;
  }

  renderSkills(g) {
    const s = g.state;
    let html = `<div class="sec"><h3>🎯 장착 슬롯 <i>빈 슬롯을 눌러 해제</i></h3><div class="slotrow">`;
    for (let i = 0; i < 4; i++) {
      const sid = s.skillsEquipped[i];
      const sk = sid ? SKILLS[sid] : null;
      html += `<div class="slot ${sk ? 'filled' : ''}" data-act="${sk ? 'unequip' : 'noop'}" data-slot="${i}">
        <span>${sk ? sk.icon : '＋'}</span><small>${i + 1}</small></div>`;
    }
    html += `</div></div>`;

    html += `<div class="sec"><h3>📚 보유 스킬 <i>1~4번 버튼으로 장착</i></h3>`;
    for (const id of s.skillsOwned) {
      const sk = SKILLS[id];
      if (!sk) continue;
      const equippedAt = s.skillsEquipped.indexOf(id);
      html += `<div class="card"><div class="skillrow">
        <div class="ic">${sk.icon}</div>
        <div class="grow"><div class="name">${sk.name} ${equippedAt >= 0 ? `<span class="tag">${equippedAt + 1}번 슬롯</span>` : ''}</div>
        <div class="sub">${sk.desc}</div>
        <div class="sub" style="margin-top:3px">💧 ${sk.mana} · ⏱ ${sk.cd}초</div></div>
      </div>
      <div class="row" style="justify-content:flex-end;gap:5px;margin-top:6px">
        ${[0, 1, 2, 3].map((i) => `<button class="btn ${s.skillsEquipped[i] === id ? '' : 'ghost'}" data-act="slot" data-slot="${i}" data-skill="${id}">${i + 1}</button>`).join('')}
      </div></div>`;
    }
    html += `</div>`;

    const locked = Object.values(SKILLS).filter((sk) => !s.skillsOwned.includes(sk.id));
    if (locked.length) {
      html += `<div class="sec"><h3>🔒 아직 없는 스킬 <i>사냥터 드롭 · 퀘스트 보상</i></h3>`;
      for (const sk of locked) {
        html += `<div class="card locked"><div class="skillrow"><div class="ic">❔</div>
          <div class="grow"><div class="name">???</div><div class="sub">${sk.name}의 스킬북을 찾아보세요</div></div></div></div>`;
      }
      html += `</div>`;
    }
    return html;
  }

  /* 1세계 전체 지도 — 실제 월드 좌표 그대로 */
  worldMapSVG(s) {
    const Z = WORLD.zones || {};
    const ids = Object.keys(Z);
    if (!ids.length) return '';
    const xs = ids.map((i) => Z[i].x), zs = ids.map((i) => Z[i].z);
    const pad = 170;
    const minX = Math.min(...xs) - pad, maxX = Math.max(...xs) + pad;
    const minZ = Math.min(...zs) - pad, maxZ = Math.max(...zs) + pad;
    const VW = 340, VH = 470;
    const k = Math.min(VW / (maxX - minX), VH / (maxZ - minZ));
    const ox = (VW - (maxX - minX) * k) / 2, oz = (VH - (maxZ - minZ) * k) / 2;
    const px = (x) => ox + (x - minX) * k;
    const pz = (z) => oz + (z - minZ) * k;
    const hex = (n) => '#' + ('000000' + (n || 0x7a8a6a).toString(16)).slice(-6);
    let out = `<svg viewBox="0 0 ${VW} ${VH}" style="width:100%;height:auto;display:block;border-radius:12px;background:radial-gradient(circle at 50% 40%, #223040, #141b24 70%);border:1px solid rgba(200,170,110,.35)">`;
    // 바다 느낌의 격자
    for (let i = 1; i < 6; i++) out += `<line x1="0" y1="${i * VH / 6}" x2="${VW}" y2="${i * VH / 6}" stroke="rgba(120,160,200,.08)" />`;
    // 연결로
    const seen = new Set();
    for (const [from, list] of Object.entries(GATES)) {
      for (const gt of list) {
        if (!Z[from] || !Z[gt.to]) continue;
        const key = [from, gt.to].sort().join('|');
        if (seen.has(key)) continue; seen.add(key);
        const a = Z[from], b = Z[gt.to];
        out += `<line x1="${px(a.x).toFixed(1)}" y1="${pz(a.z).toFixed(1)}" x2="${px(b.x).toFixed(1)}" y2="${pz(b.z).toFixed(1)}" stroke="rgba(230,205,150,.45)" stroke-width="2" stroke-dasharray="5 4" />`;
      }
    }
    // 구역
    for (const id of ids) {
      const cfg = Z[id], zd = ZONE_BY_ID[id];
      if (!zd) continue;
      const r = Math.max(7, cfg.r * k);
      const cur = s.zone === id;
      const visited = (s.visited || []).includes(id) || cur;
      const col = hex(zd.palette && zd.palette.ground);
      out += `<circle cx="${px(cfg.x).toFixed(1)}" cy="${pz(cfg.z).toFixed(1)}" r="${r.toFixed(1)}" fill="${col}" fill-opacity="${visited ? 0.85 : 0.28}" stroke="${cur ? '#ffd25e' : 'rgba(230,220,190,.45)'}" stroke-width="${cur ? 3 : 1.2}" />`;
      out += `<text x="${px(cfg.x).toFixed(1)}" y="${(pz(cfg.z) + 4).toFixed(1)}" text-anchor="middle" font-size="10" fill="#fff8e0" style="paint-order:stroke;stroke:#1a1a1a;stroke-width:2.5px">${zd.name.trim().length > 6 ? zd.name.trim().slice(0, 6) : zd.name.trim()}</text>`;
      if (cur) out += `<circle cx="${px(cfg.x).toFixed(1)}" cy="${pz(cfg.z).toFixed(1)}" r="${(r + 5).toFixed(1)}" fill="none" stroke="#ffd25e" stroke-width="1.2" stroke-dasharray="4 4" /><circle id="mappin" cx="${px(cfg.x).toFixed(1)}" cy="${pz(cfg.z).toFixed(1)}" r="1" fill="#ffd25e" />`;
    }
    out += `</svg>`;
    return `<div class="sec"><h3>🗺️ 1세계 전체 지도</h3>${out}</div>`;
  }

  renderMap(g) {
    const s = g.state;
    let html = `<div class="sec"><h3>🪪 모험가 이름</h3>
      <div class="card"><div class="row" style="gap:6px">
        <input class="priceIn" id="nameIn" maxlength="10" value="${(s.name || '모험가').replace(/"/g, '&quot;')}" style="flex:1;min-width:0;text-align:left" />
        <button class="btn" data-act="rename">저장</button>
      </div></div></div>`;
    html += `<div class="hintline" style="margin-bottom:10px">1세계는 한 장의 땅이다. 루나마을에서 북쪽 다리를 건너면 고블린 마을, 동쪽 호수를 건너면 고대 사막. 문 앞까지 걸어가면 그대로 넘어가고, 아래 지도로 바로 이동할 수도 있다.</div>`;
    html += this.worldMapSVG(s);
    html += `<div class="hintline" style="margin:8px 0 12px">🟡 지금 있는 곳 · 회색 원 = 아직 안 가 본 구역</div>`;
    for (const z of ZONES) {
      const cur = s.zone === z.id;
      const icon = {
        luna: '🏡', goblin: '🌳', bluewater: '🌊', cave: '⛏️', desert: '🏜️', lava: '🌋', maple: '🌸', dojo: '⛩️',
        glacier: '❄️', edge: '🧊', winter1: '🏰', winter2: '🔆', winter3: '👑', abyss: '🕳️'
      }[z.id] || '🌿';
      const out = (GATES[z.id] || []).map((gt) => `<span class="mat">${ZONE_BY_ID[gt.to].name}</span>`).join(' ');
      const locked = !z.safe && s.level < (z.rec || 1) - 3;
      html += `<div class="card zonecard ${cur ? 'cur' : ''}">
        <div class="dot">${icon}</div>
        <div class="grow"><div class="name">${z.name} ${cur ? '<span class="tag">지금 여기</span>' : ''}</div>
        <div class="sub">${z.sub}</div>
        <div class="sub" style="margin-top:2px">${z.range ? `${z.id === 'luna' ? '시작 마을' : 'Lv.' + z.range}` : `${z.rec}레벨 권장`} ${z.boss ? `· 보스 ${z.boss.name}` : ''} ${z.ores ? '· 광석 채굴' : ''}</div>
        ${z.route ? `<div class="sub" style="margin-top:2px;color:#c9b98a">🧭 ${z.route}</div>` : ''}
        ${out ? `<div class="sub" style="margin-top:3px;opacity:.85">↔ ${out}</div>` : ''}</div>
        ${cur ? '<span class="tag">✓</span>' : `<button class="btn ${locked ? 'ghost' : ''}" data-act="travel" data-id="${z.id}">이동</button>`}
      </div>`;
    }
    return html;
  }

  renderCraft(g) {
    const s = g.state;
    const c = s.crafting;
    let html = '';
    if (c) {
      const w = W[c.id];
      const left = Math.max(0, c.endsAt - Date.now());
      const total = Math.max(1, c.endsAt - c.startedAt);
      html += `<div class="sec"><h3>⏳ 제작 중</h3><div class="card equipped">
        <div class="name">${w ? w.name : c.id}</div>
        <div class="craftbar"><i style="width:${Math.round((1 - left / total) * 100)}%"></i></div>
        <div class="sub" style="margin-top:4px">${Math.ceil(left / 1000)}초 남았어요. 완성되면 품질이 1~100% 사이에서 결정됩니다.</div>
      </div></div>`;
    }
    html += `<div class="sec"><h3>⚒️ 무기 제작 <i>재료 + 골드 + 제작 시간 · 품질 1~100%</i></h3>`;
    for (const w of WEAPONS) {
      if (w.id === 'wood') continue;
      const owned = s.owned.includes(w.id);
      const goldOk = s.gold >= w.cost;
      const mats = Object.entries(w.mats || {});
      const matsOk = mats.every(([m, n]) => (s.materials[m] || 0) >= n);
      const qq = s.qual[w.id];
      html += `<div class="card ${owned ? 'locked' : ''}">
        <div class="row"><div class="grow">
          <div class="name">${w.name} ${owned ? `<span class="tag">보유 · 품질 ${qq}%</span>` : ''}</div>
          <div class="sub">기본 공격력 ${w.atk} · 공속 ${w.aspd}s · 사거리 ${w.reach} · 레벨 제한 없음</div>
          <div class="sub">${w.desc}</div>
        </div>
        ${owned ? `<span class="tag">제작 완료</span>` : `<button class="btn" data-act="craft" data-id="${w.id}" ${(!goldOk || !matsOk || c) ? 'disabled' : ''}>제작 ${w.craft}초</button>`}
        </div>
        <div class="mats" style="margin-top:7px">
          <span class="mat ${goldOk ? '' : 'miss'}">🪙 ${fmt(w.cost)}</span>
          ${mats.map(([m, n]) => `<span class="mat ${(s.materials[m] || 0) >= n ? '' : 'miss'}">${MATERIALS[m] ? MATERIALS[m].icon + MATERIALS[m].name : m} ${s.materials[m] || 0}/${n}</span>`).join('')}
          <span class="mat">⏳ ${w.craft}초</span>

        </div>
      </div>`;
    }
    html += `</div>`;

    html += `<div class="sec"><h3>🔄 재조합 <i>품질을 1~100%로 다시 뽑는다</i></h3>
      <div class="hintline" style="margin-bottom:8px">품질이 낮게 나왔을 때 재조합으로 다시 뽑으세요. 골드만 들고, 강화 수치는 유지됩니다.</div>`;
    for (const id of s.owned) {
      const wd = W[id];
      const qq = s.qual[id] || 100;
      const cost = RECOMBINE_COST(wd);
      html += `<div class="card"><div class="row"><div class="grow">
        <div class="name">${wd.name} <span class="tag ${qq >= 70 ? 'gold' : ''}">품질 ${qq}%</span></div>
        <div class="sub">공격력 ${weaponAtk(wd, s.enh[id] || 0, qq)} · 재조합 비용 🪙 ${fmt(cost)}</div>
      </div>
      <button class="btn pink" data-act="recombine" data-id="${id}" ${s.gold < cost ? 'disabled' : ''}>재조합</button>
      </div></div>`;
    }
    html += `</div>`;
    return html;
  }

  renderEnhance(g) {
    const s = g.state;
    let html = `<div class="hintline" style="margin-bottom:10px">강화는 <b>골드만</b> 있으면 상한 없이 계속할 수 있어요. 단계가 높을수록 성공률이 낮아지고 실패하면 <b>한 단계 하락</b>할 수 있습니다. 🧿 하락 방지권을 함께 쓰면 하락을 막습니다.</div>`;
    html += `<div class="sec"><h3>🧿 하락 방지권 <i>보유 ${s.items.protect || 0}개</i></h3></div>`;
    html += `<div class="sec"><h3>✨ 강화할 무기</h3>`;
    for (const id of s.owned) {
      const wd = W[id];
      const e = s.enh[id] || 0;
      const qq = s.qual[id] || 100;
      const c = enhanceCost(wd, e);
      const rate = enhanceRate(e);
      const ok = s.gold >= c.gold;
      const canProtect = (s.items.protect || 0) > 0;
      html += `<div class="card"><div class="row"><div class="grow">
        <div class="name">${wd.name} ${e ? `<span class="tag gold">+${e}</span>` : ''} <span class="tag">품질 ${qq}%</span></div>
        <div class="sub">공격력 ${weaponAtk(wd, e, qq)} → <b>${weaponAtk(wd, e + 1, qq)}</b></div>
        <div class="sub">성공 ${pct(rate.success)} · 유지 ${pct(rate.stay)} · 하락 ${pct(rate.drop)}</div>
        <div class="mats" style="margin-top:5px">
          <span class="mat ${s.gold >= c.gold ? '' : 'miss'}">🪙 ${fmt(c.gold)}</span>
          <span class="mat">상한 없음 · +${e + 1} 도전</span>
        </div></div>
        <div class="colbtns">
          <button class="btn pink" data-act="enhance" data-id="${id}" ${ok ? '' : 'disabled'}>강화</button>
          <button class="btn ghost" data-act="enhanceProtect" data-id="${id}" ${(ok && canProtect) ? '' : 'disabled'}>🧿 방지권</button>
        </div>
      </div></div>`;
    }
    html += `</div>`;
    return html;
  }

  renderPawn(g) {
    const s = g.state;
    let html = `<div class="hintline" style="margin-bottom:10px">전리품을 팔아 골드로 바꿉니다. 🪙 ${fmt(s.gold)}</div>`;
    html += `<div class="sec"><h3>🍀 전리품 판매</h3>`;
    const entries = Object.entries(s.materials).filter(([, n]) => n > 0);
    if (!entries.length) html += `<div class="hintline">팔 전리품이 없어요.</div>`;
    for (const [id, n] of entries) {
      const m = MATERIALS[id];
      if (!m) continue;
      html += `<div class="card"><div class="row"><span style="font-size:18px">${m.icon}</span>
        <div class="grow"><div class="name">${m.name} ×${n}</div><div class="sub">개당 ${fmt(m.price)}G · 전부 ${fmt(m.price * n)}G</div></div>
        <button class="btn ghost" data-act="sell1" data-id="${id}">1개</button>
        <button class="btn" data-act="sellAll" data-id="${id}">전부</button>
      </div></div>`;
    }
    html += `</div>`;

    const spare = s.owned.filter((id) => id !== s.weapon && id !== 'wood');
    if (spare.length) {
      html += `<div class="sec"><h3>⚔️ 남는 무기 판매</h3>`;
      for (const id of spare) {
        const wd = W[id];
        const qq = s.qual[id] || 100;
        const price = Math.round(wd.cost * 0.45 * qualityMult(qq) + 100);
        html += `<div class="card"><div class="row"><div class="grow"><div class="name">${wd.name} <span class="tag">품질 ${qq}%</span></div>
          <div class="sub">판매가 🪙 ${fmt(price)}</div></div>
          <button class="btn" data-act="sellWeapon" data-id="${id}">팔기</button></div></div>`;
      }
      html += `</div>`;
    }
    return html;
  }

  renderGeneral(g) {
    const s = g.state;
    let html = `<div class="hintline" style="margin-bottom:10px">잡화점. 포션·재료·방지권을 골드로 삽니다. 🪙 ${fmt(s.gold)}</div>`;
    html += `<div class="sec"><h3>🧪 물약 · 아이템</h3>`;
    for (const item of SHOP_ITEMS.filter((x) => x.kind !== 'material')) {
      html += `<div class="card"><div class="row"><span style="font-size:20px">${item.icon}</span>
        <div class="grow"><div class="name">${item.name}</div><div class="sub">${item.desc}</div></div>
        <button class="btn" data-act="shopbuy" data-id="${item.id}" ${s.gold < item.price ? 'disabled' : ''}>🪙 ${fmt(item.price)}</button></div></div>`;
    }
    html += `</div>`;
    html += `<div class="sec"><h3>🍀 재료</h3>`;
    for (const item of SHOP_ITEMS.filter((x) => x.kind === 'material')) {
      const m = MATERIALS[item.mat];
      html += `<div class="card"><div class="row"><b style="font-size:18px">${m.icon}</b>
        <div class="grow"><div class="name">${m.name} <span class="sub">(보유 ${s.materials[item.mat] || 0})</span></div>
        <div class="sub">${item.desc}</div></div>
        <button class="btn ghost" data-act="shopbuy" data-id="${item.id}" ${s.gold < item.price ? 'disabled' : ''}>🪙 ${fmt(item.price)}</button></div></div>`;
    }
    html += `</div>`;
    return html;
  }

  renderAlchemy(g) {
    const s = g.state;
    let html = `<div class="hintline" style="margin-bottom:10px">전리품으로 포션·망각의 스프·부러진 선혈도·태초의 암석·장신구를 조합합니다. 🪙 ${fmt(s.gold)}</div>`;
    html += `<div class="sec"><h3>🧪 조합 목록</h3>`;
    for (const r of ALCHEMY) {
      const mats = Object.entries(r.mats || {});
      const ok = s.gold >= (r.gold || 0) && mats.every(([m, n]) => (s.materials[m] || 0) >= n);
      html += `<div class="card"><div class="row"><span style="font-size:20px">${r.icon}</span>
        <div class="grow"><div class="name">${r.name}</div><div class="sub">${r.desc}</div>
        <div class="mats" style="margin-top:5px">
          <span class="mat ${s.gold >= (r.gold || 0) ? '' : 'miss'}">🪙 ${fmt(r.gold || 0)}</span>
          ${mats.map(([m, n]) => `<span class="mat ${(s.materials[m] || 0) >= n ? '' : 'miss'}">${MATERIALS[m] ? MATERIALS[m].icon + MATERIALS[m].name : m} ${s.materials[m] || 0}/${n}</span>`).join('')}
        </div></div>
        <button class="btn" data-act="alchemy" data-id="${r.id}" ${ok ? '' : 'disabled'}>조합</button>
      </div></div>`;
    }
    html += `</div>`;
    return html;
  }

  renderSalvage(g) {
    const s = g.state;
    let html = `<div class="hintline" style="margin-bottom:10px">남는 무기는 제작 재료의 40%와 골드로, 전리품은 절반 가격의 골드로 돌려받습니다.</div>`;
    html += `<div class="sec"><h3>⚔️ 무기 분해</h3>`;
    const spare = s.owned.filter((id) => id !== s.weapon);
    if (!spare.length) html += `<div class="hintline">분해할 무기가 없어요.</div>`;
    for (const id of spare) {
      const wd = W[id];
      const mats = Object.entries(wd.mats || {}).map(([m, n]) => `${MATERIALS[m] ? MATERIALS[m].icon : ''}${MATERIALS[m] ? MATERIALS[m].name : m} ×${Math.max(1, Math.floor(n * 0.4))}`).join(' ');
      html += `<div class="card"><div class="row"><div class="grow"><div class="name">${wd.name} <span class="tag">품질 ${s.qual[id] || 100}%</span></div>
        <div class="sub">${mats || '재료 없음'} · 🪙 ${fmt(Math.round(wd.cost * 0.3))}</div></div>
        <button class="btn ghost" data-act="salvage" data-id="${id}">분해</button></div></div>`;
    }
    html += `</div>`;
    html += `<div class="sec"><h3>🍀 전리품 분해</h3>`;
    const entries = Object.entries(s.materials).filter(([, n]) => n > 0);
    if (!entries.length) html += `<div class="hintline">분해할 전리품이 없어요.</div>`;
    for (const [id, n] of entries) {
      const m = MATERIALS[id];
      if (!m) continue;
      html += `<div class="card"><div class="row"><span style="font-size:18px">${m.icon}</span>
        <div class="grow"><div class="name">${m.name} ×${n}</div><div class="sub">전부 분해 시 🪙 ${fmt(Math.round(m.price * 0.5 * n))}</div></div>
        <button class="btn ghost" data-act="salvageMat" data-id="${id}">전부</button></div></div>`;
    }
    html += `</div>`;
    return html;
  }

  renderDaily(g) {
    const s = g.state;
    const avail = g.dailyAvailable();
    return `<div class="questbox">
      <div class="row" style="margin-bottom:8px"><span style="font-size:34px">🎁</span>
        <div><h2>1일 보상</h2><div class="sub">하루 한 번, 루나마을의 보물 상자</div></div></div>
      <p>매일 자정(한국 시간)이 지나면 다시 받을 수 있어요. 오늘의 보상은 <b>${fmt(DAILY_REWARD)} G</b>입니다.</p>
      <div class="reward"><span class="mat">🪙 ${fmt(DAILY_REWARD)}</span><span class="mat">📅 ${s.daily || '아직 없음'}</span></div>
      <button class="btn" data-act="daily" ${avail ? '' : 'disabled'} style="width:100%">${avail ? '오늘의 보상 받기' : '오늘은 받았어요 · 내일 다시'}</button>
      <div class="hintline" style="margin-top:12px">보상은 즉시 가방의 골드로 들어갑니다.</div>
    </div>`;
  }

  renderDash(g) {
    const s = g.state;
    return `<div class="questbox">
      <div class="row" style="margin-bottom:8px"><span style="font-size:34px">💨</span>
        <div><h2>대시 업그레이드</h2><div class="sub">폭포 지기 · 루나마을 연못가</div></div></div>
      <p>대시는 <b>쿨타임 없이</b> 마나 4만 있으면 연속으로 쓸 수 있습니다. 업그레이드하면 <b>더 빠르고 멀리</b>, 무적 시간도 길어집니다. (${DASH_UPGRADE_COST.toLocaleString()}G)</p>
      <div class="reward">
        <span class="mat">기본 · 마나 4</span>
        <span class="mat">업그레이드 · 마나 4 · 거리 +</span>
        <span class="mat">🪙 ${fmt(DASH_UPGRADE_COST)}</span>
      </div>
      <button class="btn" data-act="dashUp" ${s.dashUpgraded || s.gold < DASH_UPGRADE_COST ? 'disabled' : ''} style="width:100%">${s.dashUpgraded ? '이미 업그레이드 완료' : '대시 업그레이드'}</button>
      <div class="hintline" style="margin-top:12px">선혈의 사무라이의 일섬은 대시로 피하는 것이 정석입니다.</div>
    </div>`;
  }

  renderQuest(g) {
    const s = g.state;
    const q = g.quest;
    const steps = QUESTS.map((qq, i) => {
      const done = i < s.questIndex;
      const cur = i === s.questIndex;
      return `<div class="qstep ${done ? 'done' : ''} ${cur ? 'cur' : ''}">
        <span class="qnum">${done ? '✓' : i + 1}</span>
        <div class="grow"><div class="name">${qq.title}</div><div class="sub">${qq.text}</div></div>
        ${cur ? `<b>${Math.min(qq.goal.count || 1, s.questProgress)}/${qq.goal.count || 1}</b>` : ''}
      </div>`;
    }).join('');
    if (!q) {
      return `<div class="questbox"><div class="row" style="margin-bottom:8px"><span style="font-size:34px">🌸</span>
        <div><h2>길잡이의 여정을 마쳤어요</h2><div class="sub">길잡이 이슬 · ${QUESTS.length}단계 완료</div></div></div>
        <p>선혈의 사무라이까지 쓰러뜨렸어요. 이제 겨울성과 나락화, 그리고 더 깊은 곳이 기다립니다.</p>
        <div class="qsteps">${steps}</div>
        <button class="btn" data-act="close" style="width:100%;margin-top:10px">마을로 돌아가기</button></div>`;
    }
    const r = q.reward || {};
    const need = q.goal.count || 1;
    const cur = Math.min(need, s.questProgress);
    const rewards = [];
    if (r.gold) rewards.push(`🪙 ${fmt(r.gold)}`);
    if (r.exp) rewards.push(`✨ ${fmt(r.exp)} EXP`);
    if (r.items) Object.entries(r.items).forEach(([m, n]) => rewards.push(`${MATERIALS[m] ? MATERIALS[m].icon + MATERIALS[m].name : m} ×${n}`));
    if (r.tickets) Object.entries(r.tickets).forEach(([k, n]) => rewards.push(`${k === 'protect' ? '🧿 하락 방지권' : k} ×${n}`));
    if (r.potions) Object.entries(r.potions).forEach(([k, n]) => rewards.push(`${k === 'hp' ? '🍓 체력 포션' : '🫐 마나 포션'} ×${n}`));
    if (r.skills) r.skills.forEach((sk) => rewards.push(`${SKILLS[sk] ? SKILLS[sk].icon + SKILLS[sk].name : sk}`));

    return `<div class="questbox">
      <div class="row" style="margin-bottom:8px"><span style="font-size:34px">🧚</span>
        <div><h2>${q.title}</h2><div class="sub">길잡이 이슬 · ${s.questIndex + 1}번째 이야기</div></div></div>
      <p>${q.text}</p>
      <div class="progress"><i style="width:${(cur / need) * 100}%"></i></div>
      <div class="sub" style="margin-bottom:10px">진행 ${cur} / ${need}</div>
      <div class="reward">${rewards.map((x) => `<span class="mat">${x}</span>`).join('')}</div>
      <button class="btn ghost" data-act="close" style="width:100%">알겠어요 · 계속 사냥하기</button>
      <div class="sec" style="margin-top:14px"><h3>📜 전체 여정 <i>${s.questIndex}/${QUESTS.length}</i></h3></div>
      <div class="qsteps">${steps}</div>
      <div class="hintline" style="margin-top:10px">완료는 자동이에요. 목표를 채우면 보상이 바로 들어옵니다.</div>
    </div>`;
  }

  onMarketUpdate() {
    if (this.panel === 'market' && this.modalOpen) {
      const body = $('modalBody');
      const scroll = body.scrollTop;
      body.innerHTML = this.renderMarket(this.game);
      body.scrollTop = scroll;
    }
    // 강화/제작 패널에서도 품질 변경 반영
    if (this.modalOpen && (this.panel === 'inv' || this.panel === 'enhance')) {
      this.openPanel(this.panel);
    }
  }

  /* AI 명단이 1초마다 갱신된다 — 가격 입력창을 건드리지 않게 AI 블록만 다시 그린다 */
  onAiUpdate() {
    if (this.panel !== 'market' || !this.modalOpen) return;
    const cur = $('aiBlock');
    if (!cur) return;
    const tmp = document.createElement('div');
    tmp.innerHTML = this.renderAiBlock(this.game);
    const next = tmp.firstElementChild;
    if (next) cur.replaceWith(next);
  }

  /* 🤖 AI 모험가 · 모험가 랭킹 */
  renderAiBlock(g) {
    const roster = (g.aiRoster || []).slice();
    const ranking = (g.aiRanking || []).slice();
    const s = g.state;
    const goalIcon = (goal) => (goal === 'strength' ? '⚔️' : '🎒');
    let html = `<div class="sec" id="aiBlock"><h3>🤖 살아 움직이는 AI 모험가 <i>${roster.length}명</i></h3>
      <div class="hintline" style="margin:0 0 6px">각자 목적을 가지고 사냥하며 레벨이 오르고, 거래소에 물건을 올리거나 적정 가격의 매물을 사 갑니다.</div>`;
    if (!roster.length) html += `<div class="hintline">AI 모험가를 불러오는 중…</div>`;
    else {
      html += `<div class="mlist">`;
      for (const a of roster) {
        const mine = a.zone === s.zone;
        html += `<span class="mat">${goalIcon(a.goal)} ${a.name} <b>Lv.${a.level}</b> · ${a.zoneName}${mine ? ' (이 구역)' : ''} · ${a.status}</span>`;
      }
      html += `</div>`;
    }
    if (ranking.length) {
      html += `<div class="sec" style="margin-top:10px"><h3>🏆 모험가 랭킹</h3><div class="mlist">`;
      ranking.slice(0, 8).forEach((r, i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : (i + 1) + '.';
        const tag = r.ai ? '🤖' : '🧑';
        html += `<span class="mat">${medal} ${tag} ${r.name} <b>Lv.${r.level}</b> · ${r.zoneName || '모험 중'}</span>`;
      });
      html += `</div></div>`;
    }
    html += `</div>`;
    return html;
  }

  renderMarket(g) {
    const s = g.state;
    const m = g.market || { listings: [], mine: [], online: [] };
    const others = (m.online || []).filter((o) => o.key !== g.playerKey());
    let html = `<div class="marketHead">
      <span class="onlineDot"></span>
      <div class="grow"><div class="name">${(m.online || []).length}명 접속 중</div>
      <div class="sub">${m.connected ? '실시간으로 거래가 반영돼요' : '연결 중…'}</div></div>
      <div class="tag gold">🪙 ${fmt(s.gold)}</div>
      <button class="smallbtn" data-act="refresh">새로고침</button>
    </div>`;

    html += `<div class="sec"><h3>🏷️ 내 물건 출품 <i>가격은 자유롭게 · 품질까지 거래</i></h3>`;
    const sellables = g.sellableItems();
    if (!sellables.length) html += `<div class="hintline">출품할 수 있는 물건이 없어요. 사냥터에서 재료를 모으거나 무기를 만들어 보세요.</div>`;
    for (const it of sellables) {
      const suggest = it.kind === 'weapon' ? Math.max(500, Math.round((W[it.id] ? W[it.id].cost : 500) * 0.8 * qualityMult(it.quality || 100)))
        : it.kind === 'skill' ? 3000 : Math.max(20, Math.round((MATERIALS[it.id].price || 100) * 0.9));
      html += `<div class="card sellcard">
        <div class="row"><span style="font-size:20px">${it.icon}</span>
          <div class="grow"><div class="name">${it.label}${it.kind === 'material' && it.qty > 1 ? ` ×${it.qty}` : ''}</div>
          <div class="sub">${it.sub || ''}</div></div>
        </div>
        <div class="priceRow">
          <input class="priceIn" type="number" inputmode="numeric" min="1" value="${suggest}" />
          <button class="btn" data-act="list" data-kind="${it.kind}" data-id="${it.id}" data-qty="${it.qty}" data-q="${it.quality || 0}" data-e="${it.enh || 0}">출품</button>
        </div>
      </div>`;
    }
    html += `</div>`;

    if ((m.mine || []).length) {
      html += `<div class="sec"><h3>📤 내가 올린 물건</h3>`;
      for (const l of m.mine) {
        html += `<div class="card"><div class="row">
          <div class="grow"><div class="name">${l.label}${l.item.kind === 'material' ? ` ×${l.qty}` : ''}</div>
          <div class="sub">🪙 ${fmt(l.price)} · 판매 대기 중</div></div>
          <button class="btn ghost" data-act="cancel" data-id="${l.id}">취소</button>
        </div></div>`;
      }
      html += `</div>`;
    }

    html += `<div class="sec"><h3>🛒 거래소 물건 <i>${(m.listings || []).length}건</i></h3>`;
    if (!(m.listings || []).length) html += `<div class="hintline">아직 올라온 물건이 없어요. 첫 물건을 출품해 보세요!</div>`;
    for (const l of m.listings || []) {
      const mine = l.sellerName === s.name;
      const owned = l.item.kind === 'weapon' ? s.owned.includes(l.item.id)
        : l.item.kind === 'skill' ? s.skillsOwned.includes(l.item.id) : false;
      const canBuy = !mine && !owned && s.gold >= l.price;
      html += `<div class="card">
        <div class="row">
          <div class="grow"><div class="name">${l.label}${l.item.kind === 'material' ? ` ×${l.qty}` : ''}</div>
          <div class="sub">판매자 ${l.sellerName}${mine ? ' (나)' : ''}${l.aiSeller ? ' · 🤖 AI 모험가' : ''}</div></div>
          <button class="btn pink" data-act="buy" data-id="${l.id}" ${canBuy ? '' : 'disabled'}>🪙 ${fmt(l.price)}</button>
        </div>
        ${owned ? '<div class="sub" style="margin-top:4px;color:#c06a7a">이미 가지고 있어요</div>' : ''}
        ${mine ? '<div class="sub" style="margin-top:4px;color:#c06a7a">내 물건은 취소 후 다시 출품할 수 있어요</div>' : ''}
      </div>`;
    }
    html += `</div>`;

    html += `<div class="sec"><h3>👥 지금 접속한 모험가 <i>${others.length}명</i></h3><div class="mlist">`;
    if (!others.length) html += `<span class="hintline">혼자 접속 중이에요. 친구에게 주소를 보내 함께 거래해 보세요.</span>`;
    for (const o of others) {
      const z = ZONE_BY_ID[o.zone] ? ZONE_BY_ID[o.zone].name : '모험 중';
      html += `<span class="mat">🧑‍🌾 ${o.name} <b>Lv.${o.level}</b> · ${z}</span>`;
    }
    html += `</div></div>`;
    html += this.renderAiBlock(g);
    html += `<div class="hintline">출품한 물건은 내 가방에서 빠지고, 누구든 사면 골드가 바로 들어와요. AI 모험가도 적정 가격이면 몇십 초 안에 사 가요. 무기는 품질과 강화 수치 그대로 거래됩니다.</div>`;
    return html;
  }

  renderStats() { if (this.panel === 'inv') this.openPanel('inv'); }
  renderSkillsPanel() { if (this.panel === 'skills') this.openPanel('skills'); }
}
