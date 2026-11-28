/* HUD · 메뉴(가방/스킬/지도/대장간/상점/퀘스트) · 조이스틱 & 버튼 */
import { WEAPONS, MATERIALS, SKILLS, ZONES, ZONE_BY_ID, QUESTS, SHOP, SHOP_MATS, MAX_ENHANCE, enhanceCost, weaponAtk, STATS, GATES } from './data.js';
import { audio } from './audio.js';
import { createFullscreenToggle } from './fullscreen.js';

const $ = (id) => document.getElementById(id);
const W = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

export class UI {
  constructor() {
    this.game = null;
    this.modalOpen = false;
    this.panel = null;
    this.joystickEl = $('stickBase');
    this.knob = $('stickKnob');
    this.joystick = { active: false, dx: 0, dy: 0, id: null };
    this._lastCd = [0, 0, 0];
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

    // 시작
    $('startBtn').addEventListener('click', () => {
      audio.init();
      $('startOverlay').classList.add('hidden');
      g().begin();
    });

    // 조이스틱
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

    // 전투 버튼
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

    // 상단 버튼
    $('btnMap').addEventListener('click', () => this.openPanel('map'));
    $('btnInv').addEventListener('click', () => this.openPanel('inv'));
    $('btnSkills').addEventListener('click', () => this.openPanel('skills'));
    $('btnMarket').addEventListener('click', () => { this.openPanel('market'); g().refreshMarket(); });
    $('btnMute').addEventListener('click', () => {
      audio.init();
      const m = audio.toggleMute();
      g().state.muted = m;
      $('btnMute').textContent = m ? '🔕' : '🔔';
      this.toast(m ? '소리를 껐어요 🔕' : '잔잔한 음악을 켰어요 🔔', 'good', 1300);
      g().save();
    });

    $('promptBtn').addEventListener('click', () => { audio.init(); g().interact(); });

    // 전체화면 토글 (우측 상단 ⛶)
    const fsBtn = $('btnFull');
    if (fsBtn) {
      const fs = createFullscreenToggle({
        buttons: [fsBtn],
        onChange: (on) => {
          fsBtn.textContent = on ? '⤡' : '⛶';
          fsBtn.classList.toggle('is-on', on);
          // 전체화면 전환 뒤 캔버스 크기 다시 맞추기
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
      if (act === 'close') this.closeAll();
      else if (act === 'equip') { gg.equipWeapon(id); this.openPanel(this.panel); }
      else if (act === 'craft') {
        const r = gg.craft(id);
        this.toast(r.ok ? '제작 완료! ⚒️' : r.msg, r.ok ? 'good' : 'warn', 1800);
        this.openPanel(this.panel);
      } else if (act === 'enhance') {
        const r = gg.enhance(id);
        this.toast(r.ok ? '강화 성공! ✨' : r.msg, r.ok ? 'good' : 'warn', 1700);
        this.openPanel(this.panel);
      } else if (act === 'shopbuy') {
        const r = gg.buy(id);
        this.toast(r.ok ? `${r.name} 구매 완료` : r.msg, r.ok ? 'good' : 'warn', 1500);
        this.openPanel(this.panel);
      } else if (act === 'travel') {
        gg.travel(id);
      } else if (act === 'rename') {
        const input = $('nameIn');
        const r = gg.renamePlayer(input ? input.value : '');
        this.toast(r.ok ? `이름을 「${gg.state.name}」로 바꿨어요` : r.msg, r.ok ? 'good' : 'warn', 1800);
        this.openPanel('map');
      } else if (act === 'stat') {
        gg.spendStat(id);
        this.openPanel(this.panel);
      } else if (act === 'slot') {
        const slot = Number(btn.dataset.slot);
        const sid = btn.dataset.skill;
        gg.equipSkill(slot, sid);
        this.openPanel(this.panel);
      } else if (act === 'list') {
        const card = btn.closest('.card');
        const input = card ? card.querySelector('.priceIn') : null;
        const price = input ? Number(input.value) : 0;
        if (!price || price < 1) { this.toast('가격을 입력해 주세요', 'warn', 1600); return; }
        const qty = Number(btn.dataset.qty) || 1;
        gg.listItem(btn.dataset.kind, btn.dataset.id, qty, price);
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
      } else if (act === 'unequip') {
        const slot = Number(btn.dataset.slot);
        gg.state.skillsEquipped[slot] = null;
        gg.ui.updateSkillBar();
        gg.save();
        this.openPanel(this.panel);
      }
    });
  }

  /* ── 시작 ─────────────────────────────── */
  begin() {
    const g = this.game;
    g.paused = false;
    g.save();
    this.updateHUD();
    this.updateQuest();
    this.startMinimap();
    this.toast('초록바람 마을. 북문으로 걸어 나가면 고블린 숲이에요', 'good', 3200);
    setTimeout(() => this.toast('길잡이 이슬·대장장이 포포·상인 코코가 광장에 모여 있어요', 'good', 3000), 2200);
  }

  /* ── HUD ──────────────────────────────── */
  updateHUD() {
    if (!this.game) return;
    const g = this.game, s = g.state;
    $('plv').textContent = 'Lv.' + s.level;
    if ($('pname')) $('pname').textContent = s.name || '모험가';
    $('gold').textContent = s.gold.toLocaleString();
    $('hpPotN').textContent = s.potions.hp || 0;
    $('mpPotN').textContent = s.potions.mp || 0;
    this.updateBars();
    this.updateSkillBar();
    this.updateQuest();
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
    if (g.cd.dash > 0) { dm.classList.add('on'); dm.style.setProperty('--a', `${(g.cd.dash / 2) * 360}deg`); }
    else dm.classList.remove('on');
  }

  setZone(z) {
    $('zoneName').textContent = z.name;
    $('zoneSub').textContent = z.sub;
    $('zoneBadge').textContent = (z.num === 0 ? '마을' : z.num + '구역');
    $('mmZone').textContent = z.num === 0 ? '마을' : z.num + '구역';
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
    const W = cv.width, H = cv.height, cx = W / 2, cy = H / 2;
    const R = W / 2 - 4;
    const scale = R / (g.zoneRadius + 6);
    const zc = { village: '#2e4a33', forest: '#2b4a2a', cave: '#2a3348', desert: '#5a4a30', spring: '#4a3030', dojo: '#4a2f34', winter: '#3a4d5e' };
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = zc[g.state.zone] || '#26303a';
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(201,164,92,0.5)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
    for (const rr of [0.33, 0.66]) { ctx.beginPath(); ctx.arc(cx, cy, R * rr, 0, Math.PI * 2); ctx.stroke(); }
    const px = g.hero.position.x, pz = g.hero.position.z;
    const toMap = (x, z) => [cx + (x - px) * scale, cy + (z - pz) * scale];
    // 포탈
    for (const pt of g.zonePortals || []) {
      const [mx, my] = toMap(pt.x, pt.z);
      if (Math.hypot(mx - cx, my - cy) > R - 4) continue;
      ctx.fillStyle = '#6fc8ff';
      ctx.fillRect(mx - 4, my - 4, 8, 8);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1; ctx.strokeRect(mx - 4, my - 4, 8, 8);
    }
    // 몬스터
    for (const m of g.monsters) {
      if (m.dead) continue;
      const [mx, my] = toMap(m.mesh.position.x, m.mesh.position.z);
      if (Math.hypot(mx - cx, my - cy) > R - 3) continue;
      ctx.fillStyle = '#d9534f';
      ctx.beginPath(); ctx.arc(mx, my, 2.4, 0, Math.PI * 2); ctx.fill();
    }
    if (g.boss && !g.boss.dead) {
      const [mx, my] = toMap(g.boss.mesh.position.x, g.boss.mesh.position.z);
      if (Math.hypot(mx - cx, my - cy) <= R - 3) {
        ctx.fillStyle = '#ffd24a';
        ctx.beginPath(); ctx.arc(mx, my, 5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#7a1d1d'; ctx.lineWidth = 2; ctx.stroke();
      }
    }
    // 플레이어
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
    $('bossPhase').textContent = b.phase === 2 ? '격노' : (b.def.title || '');
    $('bossFill').style.transform = `scaleX(${Math.max(0, b.hp / b.maxHp)})`;
  }

  hideBossBar() { $('bossBar').classList.add('hidden'); }

  bossDefeated(name) {
    this.banner(`🌸 ${name} 격파!`, '흩날리는 꽃잎 속에서 조용히 고개를 숙였어요');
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
      $('questTitle').textContent = '모든 이야기를 마쳤어요';
      $('questText').textContent = '초록바람 마을과 사냥터를 자유롭게 산책해 보세요 🌸';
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
    if (r.gold) rewards.push(`🪙 ${r.gold}`);
    if (r.exp) rewards.push(`✨ ${r.exp} EXP`);
    if (r.items) Object.entries(r.items).forEach(([m, n]) => rewards.push(`${MATERIALS[m] ? MATERIALS[m].icon + MATERIALS[m].name : m} ×${n}`));
    if (r.skills) r.skills.forEach((s) => rewards.push(`${SKILLS[s].icon} ${SKILLS[s].name} 스킬북`));
    this.banner(`📖 ${q.title} 완료!`, rewards.join(' · ') || '보상 획득', 2800);
    audio.sfx('quest');
  }

  /* ── 모달 ─────────────────────────────── */
  openQuest() { this.openPanel('quest'); }

  openPanel(name) {
    this.panel = name;
    this.modalOpen = true;
    const titles = { inv: '🎒 가방 · 캐릭터', skills: '✨ 스킬', map: '🗺️ 사냥터 지도', forge: '⚒️ 대장간', shop: '🛒 상점', quest: '📖 길잡이 이슬', market: '🏪 모험가 거래소', settings: '⚙️ 설정' };
    $('modalTitle').textContent = titles[name] || name;
    $('modalBody').innerHTML = this.renderPanel(name);
    $('modalWrap').classList.remove('hidden');
    $('modalWrap').style.display = 'flex';
    audio.sfx('uiux');
  }

  closeAll() {
    this.modalOpen = false;
    $('modalWrap').classList.add('hidden');
    this.panel = null;
  }

  renderPanel(name) {
    const g = this.game;
    if (name === 'inv') return this.renderInv(g);
    if (name === 'skills') return this.renderSkills(g);
    if (name === 'map') return this.renderMap(g);
    if (name === 'forge') return this.renderForge(g);
    if (name === 'shop') return this.renderShop(g);
    if (name === 'quest') return this.renderQuest(g);
    if (name === 'market') return this.renderMarket(g);
    return '';
  }

  renderInv(g) {
    const s = g.state;
    const w = g.weaponDef;
    const enh = g.enh;
    let html = '';
    html += `<div class="sec"><h3>⚔️ 장착한 무기</h3>
      <div class="card equipped"><div class="row">
        <div class="grow">
          <div class="name">${w.name}${enh ? ` <span class="tag gold">+${enh}</span>` : ''}</div>
          <div class="sub">공격력 ${weaponAtk(w, enh)} · ${w.desc}</div>
        </div>
        <span class="tag">장착 중</span>
      </div></div></div>`;

    html += `<div class="sec"><h3>🎒 보유 무기 <i>탭해서 장착</i></h3>`;
    for (const id of s.owned) {
      const wd = W[id];
      if (id === s.weapon) continue;
      const e = s.enh[id] || 0;
      html += `<div class="card"><div class="row">
        <div class="grow"><div class="name">${wd.name}${e ? ` <span class="tag gold">+${e}</span>` : ''}</div>
        <div class="sub">공격력 ${weaponAtk(wd, e)} · 필요 Lv.${wd.level}</div></div>
        <button class="btn ghost" data-act="equip" data-id="${id}">장착</button>
      </div></div>`;
    }
    html += `</div>`;

    html += `<div class="sec"><h3>🧪 물약</h3><div class="grid2">
      <div class="card"><div class="row"><i class="flask hp" style="margin:0"></i><div class="grow"><div class="name">회복 물약</div><div class="sub">체력 45% 회복</div></div><b>${s.potions.hp || 0}</b></div></div>
      <div class="card"><div class="row"><i class="flask mp" style="margin:0"></i><div class="grow"><div class="name">마나 물약</div><div class="sub">마나 50% 회복</div></div><b>${s.potions.mp || 0}</b></div></div>
    </div></div>`;

    html += `<div class="sec"><h3>🍀 재료</h3><div class="mats">`;
    const entries = Object.entries(s.materials).filter(([, n]) => n > 0);
    if (!entries.length) html += `<span class="hintline">아직 모은 재료가 없습니다. 사냥터에서 몬스터를 처치해 보세요.</span>`;
    for (const [id, n] of entries) {
      const m = MATERIALS[id];
      if (!m) continue;
      html += `<span class="mat">${m.icon} ${m.name} <b>×${n}</b></span>`;
    }
    html += `</div></div>`;

    html += `<div class="sec"><h3>🏪 거래</h3>
      <div class="card"><div class="row"><div class="grow"><div class="name">모험가 거래소</div>
      <div class="sub">무기·재료·스킬북을 골드로 사고팔 수 있어요</div></div>
      <button class="btn ghost" data-act="openMarket">열기</button></div></div></div>`;

    html += `<div class="sec"><h3>💪 능력치 <span class="spchip">포인트 ${s.sp}</span></h3>
      <div class="hintline" style="margin-bottom:8px">레벨이 오를 때마다 3포인트를 받아요.</div>`;
    for (const st of STATS) {
      html += `<div class="statrow"><span class="nm">${st.icon} ${st.name}</span>
        <span class="vl">${s.stats[st.id]}</span>
        <button class="spbtn" data-act="stat" data-id="${st.id}" ${s.sp <= 0 ? 'disabled' : ''}>+</button>
        <span class="sub">${st.desc}</span></div>`;
    }
    html += `<div class="hintline" style="margin-top:8px">공격력 <b>${g.atk}</b> · 체력 <b>${g.maxHp}</b> · 마나 <b>${g.maxMp}</b> · 이동 <b>${g.speed.toFixed(1)}</b> · 치명타 <b>${Math.round(g.crit * 100)}%</b></div>`;
    html += `</div>`;

    html += `<div class="sec"><h3>📜 기록</h3><div class="hintline">Lv.${s.level} · 처치 ${s.kills} · 플레이 ${Math.floor(s.playSec / 60)}분 · 퀘스트 ${s.questIndex}/${QUESTS.length}</div></div>`;
    return html;
  }

  renderSkills(g) {
    const s = g.state;
    let html = '';
    html += `<div class="sec"><h3>🎯 장착 슬롯 <i>빈 슬롯을 눌러 해제</i></h3><div class="slotrow">`;
    for (let i = 0; i < 3; i++) {
      const sid = s.skillsEquipped[i];
      const sk = sid ? SKILLS[sid] : null;
      html += `<div class="slot ${sk ? 'filled' : ''}" data-act="${sk ? 'unequip' : 'noop'}" data-slot="${i}">
        <span>${sk ? sk.icon : '＋'}</span><small>${i + 1}</small></div>`;
    }
    html += `</div></div>`;

    html += `<div class="sec"><h3>📚 보유 스킬 <i>슬롯 버튼으로 장착</i></h3>`;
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
        ${[0, 1, 2].map((i) => `<button class="btn ${s.skillsEquipped[i] === id ? '' : 'ghost'}" data-act="slot" data-slot="${i}" data-skill="${id}">${i + 1}</button>`).join('')}
      </div></div>`;
    }
    html += `</div>`;

    const locked = Object.values(SKILLS).filter((sk) => !s.skillsOwned.includes(sk.id));
    if (locked.length) {
      html += `<div class="sec"><h3>🔒 아직 없는 스킬 <i>사냥터에서 스킬북 획득</i></h3>`;
      for (const sk of locked) {
        html += `<div class="card locked"><div class="skillrow"><div class="ic">❔</div>
          <div class="grow"><div class="name">???</div><div class="sub">${sk.name}의 스킬북을 찾아보세요</div></div></div></div>`;
      }
      html += `</div>`;
    }
    return html;
  }

  renderMap(g) {
    const s = g.state;
    let html = `<div class="sec"><h3>🪪 모험가 이름</h3>
      <div class="card"><div class="row" style="gap:6px">
        <input class="priceIn" id="nameIn" maxlength="10" value="${(s.name || '모험가').replace(/"/g, '&quot;')}" style="flex:1;min-width:0" />
        <button class="btn" data-act="rename">저장</button>
      </div></div></div>`;
    html += `<div class="hintline" style="margin-bottom:10px">마을 북문을 걸어 나가면 고블린 숲, 그 숲에서 서쪽 동굴·남동쪽 협곡·북쪽 다리로 이어진다. 문 앞까지 걸어가면 다음 지역으로 넘어가고, 지도로 바로 이동할 수도 있다 🌿</div>`;
    for (const z of ZONES) {
      const cur = s.zone === z.id;
      const icon = { village: '🏡', forest: '🌳', cave: '💎', desert: '🌴', spring: '♨️', dojo: '🌸', winter: '❄️' }[z.id] || '🌿';
      const out = (GATES[z.id] || []).map((gt) => `<span class="mat">${ZONE_BY_ID[gt.to].name} · ${gt.via}</span>`).join(' ');
      html += `<div class="card zonecard ${cur ? 'cur' : ''}">
        <div class="dot">${icon}</div>
        <div class="grow"><div class="name">${z.name} ${cur ? '<span class="tag">지금 여기</span>' : ''}</div>
        <div class="sub">${z.sub}</div>
        <div class="sub" style="margin-top:2px">${z.safe ? '안전한 마을' : `권장 Lv.${z.rec}`} ${z.boss ? `· 보스 ${z.boss.name}` : ''}</div>
        ${out ? `<div class="sub" style="margin-top:3px;opacity:.85">↔ ${out}</div>` : ''}</div>
        ${cur ? '<span class="tag">✓</span>' : `<button class="btn" data-act="travel" data-id="${z.id}">이동</button>`}
      </div>`;
    }
    return html;
  }

  renderForge(g) {
    const s = g.state;
    let html = `<div class="sec"><h3>🛠️ 무기 제작 <i>재료 + 골드</i></h3>`;
    for (const w of WEAPONS) {
      if (w.id === 'wood') continue;
      const owned = s.owned.includes(w.id);
      const lvOk = s.level >= w.level;
      const goldOk = s.gold >= w.cost;
      const mats = Object.entries(w.mats || {});
      const matsOk = mats.every(([m, n]) => (s.materials[m] || 0) >= n);
      html += `<div class="card ${owned ? 'locked' : ''}">
        <div class="row"><div class="grow">
          <div class="name">${w.name} ${owned ? '<span class="tag">보유</span>' : ''}</div>
          <div class="sub">공격력 ${w.atk} · 필요 Lv.${w.level}</div>
        </div>
        ${owned ? `<span class="tag">제작 완료</span>` : `<button class="btn" data-act="craft" data-id="${w.id}" ${(!lvOk || !goldOk || !matsOk) ? 'disabled' : ''}>제작</button>`}
        </div>
        <div class="mats" style="margin-top:7px">
          <span class="mat ${goldOk ? '' : 'miss'}">🪙 ${w.cost.toLocaleString()}</span>
          ${mats.map(([m, n]) => `<span class="mat ${(s.materials[m] || 0) >= n ? '' : 'miss'}">${MATERIALS[m].icon} ${MATERIALS[m].name} ${s.materials[m] || 0}/${n}</span>`).join('')}
          ${!lvOk ? `<span class="mat miss">Lv.${w.level} 필요</span>` : ''}
        </div>
      </div>`;
    }
    html += `</div>`;

    html += `<div class="sec"><h3>✨ 강화 <i>실패 없음 · 최대 +${MAX_ENHANCE}</i></h3>`;
    for (const id of s.owned) {
      const wd = W[id];
      const e = s.enh[id] || 0;
      if (e >= MAX_ENHANCE) {
        html += `<div class="card"><div class="row"><div class="grow"><div class="name">${wd.name} <span class="tag gold">+${e} MAX</span></div>
          <div class="sub">공격력 ${weaponAtk(wd, e)}</div></div></div></div>`;
        continue;
      }
      const c = enhanceCost(wd, e);
      const ok = s.gold >= c.gold && (s.materials.stone || 0) >= c.stone;
      html += `<div class="card"><div class="row"><div class="grow">
        <div class="name">${wd.name} ${e ? `<span class="tag gold">+${e}</span>` : ''}</div>
        <div class="sub">공격력 ${weaponAtk(wd, e)} → <b>${weaponAtk(wd, e + 1)}</b></div>
        <div class="mats" style="margin-top:5px">
          <span class="mat ${s.gold >= c.gold ? '' : 'miss'}">🪙 ${c.gold.toLocaleString()}</span>
          <span class="mat ${(s.materials.stone || 0) >= c.stone ? '' : 'miss'}">🔮 강화석 ${s.materials.stone || 0}/${c.stone}</span>
        </div></div>
        <button class="btn pink" data-act="enhance" data-id="${id}" ${ok ? '' : 'disabled'}>강화</button>
      </div></div>`;
    }
    html += `</div>`;
    return html;
  }

  renderShop(g) {
    const s = g.state;
    let html = `<div class="hintline" style="margin-bottom:10px">상인 코코의 작은 노점이에요. 골드로 물약과 재료를 살 수 있어요 🪙 ${s.gold.toLocaleString()}</div>`;
    html += `<div class="sec"><h3>🧪 물약</h3>`;
    for (const item of SHOP.filter((x) => x.kind === 'potion')) {
      html += `<div class="card"><div class="row"><span style="font-size:22px">${item.icon}</span>
        <div class="grow"><div class="name">${item.name}</div><div class="sub">${item.desc}</div></div>
        <button class="btn" data-act="shopbuy" data-id="${item.id}" ${s.gold < item.price ? 'disabled' : ''}>🪙 ${item.price}</button></div></div>`;
    }
    html += `</div>`;
    html += `<div class="sec"><h3>🍀 재료</h3>`;
    for (const mid of ['stone', ...SHOP_MATS]) {
      const m = MATERIALS[mid];
      const price = mid === 'stone' ? 400 : m.price;
      html += `<div class="card"><div class="row"><b style="font-size:18px">${m.icon}</b>
        <div class="grow"><div class="name">${m.name} <span class="sub">(보유 ${s.materials[mid] || 0})</span></div></div>
        <button class="btn ghost" data-act="shopbuy" data-id="${mid}" ${s.gold < price ? 'disabled' : ''}>🪙 ${price}</button></div></div>`;
    }
    html += `</div>`;
    return html;
  }

  renderQuest(g) {
    const s = g.state;
    const q = g.quest;
    if (!q) {
      return `<div class="questbox"><h2>모든 이야기를 마쳤어요 🌸</h2>
        <p>초록바람 마을과 사냥터를 자유롭게 산책해 보세요. 언제든 다시 찾아와 주세요.</p>
        <button class="btn" data-act="close">마을로 돌아가기</button></div>`;
    }
    const r = q.reward || {};
    const need = q.goal.count || 1;
    const cur = Math.min(need, s.questProgress);
    const rewards = [];
    if (r.gold) rewards.push(`🪙 ${r.gold.toLocaleString()}`);
    if (r.exp) rewards.push(`✨ ${r.exp} EXP`);
    if (r.items) Object.entries(r.items).forEach(([m, n]) => rewards.push(`${MATERIALS[m].icon} ${MATERIALS[m].name} ×${n}`));
    if (r.potions) Object.entries(r.potions).forEach(([k, n]) => rewards.push(`${k === 'hp' ? 'HP 물약' : 'MP 물약'} ×${n}`));
    if (r.skills) r.skills.forEach((sk) => rewards.push(`${SKILLS[sk].name}`));

    return `<div class="questbox">
      <div class="row" style="margin-bottom:8px"><span style="font-size:34px">🧚‍♀️</span>
        <div><h2>${q.title}</h2><div class="sub">길잡이 이슬 · ${QUESTS.indexOf(q) + 1}번째 이야기</div></div></div>
      <p>${q.text}</p>
      <div class="progress"><i style="width:${(cur / need) * 100}%"></i></div>
      <div class="sub" style="margin-bottom:10px">진행 ${cur} / ${need}</div>
      <div class="reward">${rewards.map((x) => `<span class="mat">${x}</span>`).join('')}</div>
      <div class="row" style="gap:8px">
        <button class="btn ghost" data-act="close" style="flex:1">다음에 할게요</button>
        <button class="btn" data-act="close" style="flex:1">알겠어요!</button>
      </div>
      <div class="hintline" style="margin-top:12px">완료는 자동이에요. 목표를 채우면 보상이 바로 들어와요 🌿</div>
    </div>`;
  }

  onMarketUpdate() {
    if (this.panel === 'market' && this.modalOpen) {
      const body = $('modalBody');
      const scroll = body.scrollTop;
      body.innerHTML = this.renderMarket(this.game);
      body.scrollTop = scroll;
    }
  }

  renderMarket(g) {
    const s = g.state;
    const m = g.market || { listings: [], mine: [], online: [] };
    const others = (m.online || []).filter((o) => o.key !== g.playerKey());
    let html = `<div class="marketHead">
      <span class="onlineDot"></span>
      <div class="grow"><div class="name">${(m.online || []).length}명 접속 중</div>
      <div class="sub">${m.connected ? '실시간으로 거래가 반영돼요' : '연결 중…'}</div></div>
      <div class="tag gold">🪙 ${s.gold.toLocaleString()}</div>
      <button class="smallbtn" data-act="refresh">새로고침</button>
    </div>`;

    html += `<div class="sec"><h3>🏷️ 내 물건 출품 <i>가격은 자유롭게</i></h3>`;
    const sellables = g.sellableItems();
    if (!sellables.length) {
      html += `<div class="hintline">출품할 수 있는 물건이 없어요. 사냥터에서 재료를 모으거나 무기를 만들어 보세요.</div>`;
    }
    for (const it of sellables) {
      const suggest = it.kind === 'weapon' ? Math.max(200, Math.round((W[it.id] ? W[it.id].cost : 500) * 0.7))
        : it.kind === 'skill' ? 3000 : Math.max(20, Math.round((MATERIALS[it.id].price || 100) * 0.9)) * (it.qty > 1 ? 1 : 1);
      html += `<div class="card sellcard">
        <div class="row"><span style="font-size:20px">${it.icon}</span>
          <div class="grow"><div class="name">${it.label}${it.kind === 'material' && it.qty > 1 ? ` ×${it.qty}` : ''}</div>
          <div class="sub">${it.sub || ''}</div></div>
        </div>
        <div class="priceRow">
          <input class="priceIn" type="number" inputmode="numeric" min="1" value="${suggest}" />
          <button class="btn" data-act="list" data-kind="${it.kind}" data-id="${it.id}" data-qty="${it.qty}">출품</button>
        </div>
      </div>`;
    }
    html += `</div>`;

    if ((m.mine || []).length) {
      html += `<div class="sec"><h3>📤 내가 올린 물건</h3>`;
      for (const l of m.mine) {
        html += `<div class="card"><div class="row">
          <div class="grow"><div class="name">${l.label}${l.item.kind === 'material' ? ` ×${l.qty}` : ''}</div>
          <div class="sub">🪙 ${l.price.toLocaleString()} · 판매 대기 중</div></div>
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
          <div class="sub">판매자 ${l.sellerName}${mine ? ' (나)' : ''}</div></div>
          <button class="btn pink" data-act="buy" data-id="${l.id}" ${canBuy ? '' : 'disabled'}>🪙 ${l.price.toLocaleString()}</button>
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
    html += `<div class="hintline">출품한 물건은 내 가방에서 빠지고, 누군가 사면 골드가 바로 들어와요. 1:1 거래 대신 모두가 함께 쓰는 거래소예요.</div>`;
    return html;
  }

  renderStats() { if (this.panel === 'inv') this.openPanel('inv'); }
  renderSkillsPanel() { if (this.panel === 'skills') this.openPanel('skills'); }
}
