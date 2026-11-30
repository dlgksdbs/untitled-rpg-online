/* 우매한 RPG — 제목 없는 RPG(제없알) 1세계 재현
   루나마을 7시설 · 품질(1~100%) 제작 · 강화/재조합 · 길잡이 퀘스트
   13개 사냥터 · 보스 기믹(갑옷 고블린/선혈의 사무라이/타이탄/인큐네이션 광명/겨울성 수호신 큐브/나락화) */
import * as THREE from '../vendor/three.module.min.js';
import {
  WEAPONS, WEAPON_BY_ID, MATERIALS, SKILLS, ZONES, ZONE_BY_ID, QUESTS, GATES, FACILITIES,
  SHOP_ITEMS, ALCHEMY, XP_TABLE, MAX_ENHANCE, enhanceCost, enhanceRate, weaponAtk, qualityMult,
  STATS, DAILY_REWARD, DASH_UPGRADE_COST, DASH_UPGRADE, salvageWeapon, RECOMBINE_COST, STARTER_SKILLS,
  ACCESSORIES, ACCESSORY_BY_ID, ACC_SLOTS, accStats, ACC_ENHANCE_COST
} from './data.js';
import { makeHero, setHeroWeapon, makeMonster, makeNpc, makeAdventurer, sph } from './actors.js';
import { makeClouds, updateClouds, updateAmbient, updateWorldFX } from './world.js';
import { buildWorld, gatesFor, inGateCorridor } from './worldmap.js';
import { updateTextures, setAnisotropy } from './textures.js';
import { FX } from './fx.js';
import { Nameplates } from './plates.js';
import { audio } from './audio.js';

const SAVE_KEY = 'urg.save.v3';
const KEY_KEY = 'urg.key';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const ri = (a, b) => Math.floor(rand(a, b + 1));
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _vDesired = new THREE.Vector3();

const kstDate = () => {
  const d = new Date(Date.now() + 9 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
};

export class Game {
  constructor(ui) {
    this.ui = ui;
    this.canvas = document.getElementById('scene');
    this.layer = document.getElementById('dmgLayer');
    this.state = this.defaultState();
    this.monsters = [];
    this.boss = null;
    this.telegraphs = [];
    this.fields = [];
    this.projectiles = [];
    this.pillars = [];
    this.oreNodes = [];
    this.near = null;
    this.promptLock = 0;
    this.keys = {};
    this.clock = new THREE.Clock();
    this.time = 0;
    this.paused = true;
    this.started = false;
    this.cd = { attack: 0, dash: 0, skills: [0, 0, 0, 0], potion: 0 };
    this.combo = 0;
    this.attackAnim = 0;
    this.attackDur = 0.34;
    this.attackStage = 0;
    this.walkPhase = 0;
    this.hurtT = 0;
    this.heroDown = 0;
    this.portalLock = 0;
    this.dashT = 0;
    this.invuln = 0;
    this.buffs = { def: 0, defT: 0, speedT: 0, healT: 0, healRate: 0 };
    this.debuffs = { slowT: 0, curseT: 0, curseDps: 0, curseTick: 0 };
    this.hitStop = 0;
    this.shake = 0;
    this.cameraYaw = Math.PI;
    this.cameraPitch = 0.16;
    this.cameraDist = 15.5;
    this.castT = 0;
    this.look = { yaw: 0, pitch: 0 };
    this.camPivot = null;
    this.cameraPos = new THREE.Vector3();
    this.camTarget = new THREE.Vector3();
    this.tipsShown = {};
    this.market = { listings: [], mine: [], online: [], connected: false, busy: false };
    this.facLabels = [];
    this.aiRoster = [];          // 서버가 내려주는 AI 모험가 명단
    this.aiRanking = [];
    this.aiAgents = [];          // 이 구역에 실제로 그려지는 AI
    this.aiKillCount = 0;
    this.aiHitCount = 0;
    this.dashConfig = { cd: 0, dur: 0.30, speed: 42, iframes: 0.55, mana: 4 };
  }

  defaultState() {
    return {
      name: '한윤',
      level: 1,
      exp: 0,
      sp: 0,
      gold: 150,
      stats: { hp: 0, atk: 0, def: 0, mp: 0 },
      hp: 138,
      mp: 100,
      weapon: 'wood',
      owned: ['wood'],
      qual: { wood: 100 },
      enh: { wood: 0 },
      materials: {},
      potions: { hp: 3, mp: 2 },
      items: { soup: 0, protect: 1 },
      acc: {},                 // uid → { id, q, enh }
      accEquipped: [null, null, null],
      accSeq: 1,
      visited: ['luna'],
      skillsOwned: STARTER_SKILLS.slice(),
      skillsEquipped: ['strike', 'regen', null, null],
      questIndex: 0,
      questProgress: 0,
      questDone: [],
      zone: 'luna',
      playSec: 0,
      bossKilled: {},
      kills: 0,
      sellCount: 0,
      muted: false,
      dashUpgraded: false,
      daily: '',
      crafting: null,
      version: 3
    };
  }

  /* ── 파생 능력치 ─────────────────────────── */
  get weaponDef() { return WEAPON_BY_ID[this.state.weapon] || WEAPONS[0]; }
  get quality() { const q = this.state.qual && this.state.qual[this.state.weapon]; return q || 100; }
  get enh() { return (this.state.enh && this.state.enh[this.state.weapon]) || 0; }
  /* 장신구 3슬롯 합산 */
  get accBonus() {
    const out = { atk: 0, hp: 0, def: 0, mp: 0 };
    for (const uid of this.state.accEquipped || []) {
      const inst = uid && this.state.acc && this.state.acc[uid];
      if (!inst) continue;
      const b = accStats(ACCESSORY_BY_ID[inst.id], inst.q, inst.enh);
      out.atk += b.atk; out.hp += b.hp; out.def += b.def; out.mp += b.mp;
    }
    return out;
  }
  get atk() {
    const s = this.state;
    return Math.round(weaponAtk(this.weaponDef, this.enh, this.quality) + s.level * 1.2 + s.stats.atk * 3 + this.accBonus.atk);
  }
  get maxHp() { const s = this.state; return Math.round(120 + s.level * 16 + s.stats.hp * 18 + this.accBonus.hp); }
  get maxMp() { const s = this.state; return Math.round(100 + (s.level - 1) * 5 + s.stats.mp * 8 + this.accBonus.mp); }
  get def() { const s = this.state; return 5 + s.level * 1.5 + s.stats.def * 2 + this.accBonus.def; }
  get speed() { return 10.5 * (this.buffs.speedT > 0 ? 1.55 : 1) * (this.debuffs.slowT > 0 ? 0.58 : 1); }
  get crit() { return 0.05; }
  get zoneDef() { return ZONE_BY_ID[this.state.zone] || ZONES[0]; }
  get xpNeed() { return XP_TABLE(this.state.level); }

  /* ── 시작 ─────────────────────────────── */
  async boot() {
    this.setupRenderer();
    this.clouds = makeClouds();
    this.scene.add(this.clouds);
    this.fx = new FX(this.scene, this.camera, this.layer);
    this.plates = new Nameplates(document.getElementById('plateLayer'), this.camera);
    this.hero = makeHero(this.weaponDef);
    // 접지 그림자 — 실시간 그림자 없이도 캐릭터가 땅에 붙어 보이게
    {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g2 = c.getContext('2d');
      const gr = g2.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0, 'rgba(0,0,0,0.55)');
      gr.addColorStop(0.6, 'rgba(0,0,0,0.28)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
      const tex2 = new THREE.CanvasTexture(c);
      this.blobShadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2.2, 1.5),
        new THREE.MeshBasicMaterial({ map: tex2, transparent: true, opacity: 0.85, depthWrite: false })
      );
      this.blobShadow.rotation.x = -Math.PI / 2;
      this.blobShadow.renderOrder = 2;
      this.scene.add(this.blobShadow);
    }
    this.hero.position.set(3, 0, 16);
    this.scene.add(this.hero);
    this.playerPos = this.hero.position;
    this.heroYaw = Math.PI;
    this.bindInput();
    this.bindWindow();

    await this.loadSave();
    this.applyMute();
    this.world = buildWorld(this.state.zone);
    this.scene.add(this.world.root);
    this.enterZone(this.state.zone, true);
    this.buildFacilityLabels();

    this.paused = true;
    this.started = true;
    this.ui.updateHUD();
    this.ui.updateSkillBar();
    this.ui.setZone(this.zoneDef);
    this.loop();
    this.prebuildWorld();
  }

  /* 다가오는 구역을 미리 한 칸씩 세운다 — 문을 넘는 순간에 짓느라 멈추지 않게.
     걷는 방향의 구역은 40초 이상 먼저 지어지므로 체감 끊김이 없다. */
  prebuildWorld() { /* 호환용 — 실제 준비는 updateZoneVisibility 에서 거리 기준으로 한다 */ }

  begin() {
    if (!this.state.name || this.state.name === '한윤') {
      this.state.name = '모험가-' + this.playerKey().slice(-4).toUpperCase();
    }
    this.paused = false;
    this.ui.updateHUD();
    this.ui.updateQuest();
    this.ui.startMinimap();
    this.ui.drawMinimap();
    this.save();
    this.connectMarket();
    this.fetchAi();
    if (this.state.crafting) this.ui.toast('제작 중이던 무기를 마저 만들어요 ⚒️', 'good', 2200);
  }

  /* ── 실시간 거래소 ─────────────────────────── */
  connectMarket() {
    if (this.ws) { try { this.ws.close(); } catch (e) { /* ignore */ } }
    const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
    let ws;
    try { ws = new WebSocket(proto + location.host + '/ws'); } catch (e) { return; }
    this.ws = ws;
    ws.onopen = () => {
      this.market.connected = true;
      this.sendPresence();
      this.refreshMarket();
      this.fetchAi();
    };
    ws.onmessage = (ev) => {
      let msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (msg.type === 'market') {
        this.market.listings = msg.listings || [];
        this.market.online = msg.online || [];
        this.ui.onMarketUpdate();
      } else if (msg.type === 'presence') {
        this.market.online = msg.online || [];
        this.ui.onMarketUpdate();
      } else if (msg.type === 'ai') {
        this.onAiUpdate(msg.ai, msg.ranking);
      } else if (msg.type === 'wallet') {
        if (msg.bought && msg.wallet) this.applyWallet(msg.wallet);
        if (msg.bought) {
          this.ui.toast(`「${msg.bought.label}」이(가) 팔렸어요! 🪙 ${msg.bought.price.toLocaleString()}${msg.buyerName ? ' · ' + msg.buyerName : ''}`, 'good', 3200);
          audio.sfx('coin');
          this.refreshMarket();
        }
      } else if (msg.type === 'trade') {
        if (msg.buyerKey === this.playerKey()) {
          this.ui.toast(`「${msg.listing.label}」을(를) 구매했어요`, 'good', 2600);
        }
        if (msg.buyerKey === this.playerKey() || msg.sellerKey === this.playerKey()) this.refreshMarket();
      }
    };
    ws.onclose = () => {
      this.market.connected = false;
      clearTimeout(this._wsRetry);
      this._wsRetry = setTimeout(() => { if (!this.paused || this.started) this.connectMarket(); }, 2500);
    };
    ws.onerror = () => { };
  }

  sendPresence() {
    if (!this.ws || this.ws.readyState !== 1) return;
    this.ws.send(JSON.stringify({
      type: 'hello', key: this.playerKey(), name: this.state.name, level: this.state.level, zone: this.state.zone
    }));
  }

  async pushSave() {
    try {
      await fetch('/api/save', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: this.playerKey(), name: this.state.name, save: this.state })
      });
    } catch (e) { /* offline */ }
  }

  async refreshMarket() {
    try {
      const [all, mine] = await Promise.all([
        fetch('/api/market').then((r) => r.json()),
        fetch('/api/market/mine?key=' + encodeURIComponent(this.playerKey())).then((r) => r.json())
      ]);
      if (all && all.ok) {
        this.market.listings = all.listings || [];
        this.market.online = all.online || this.market.online;
      }
      if (mine && mine.ok) {
        this.market.mine = mine.listings || [];
      }
      this.ui.onMarketUpdate();
    } catch (e) { /* offline */ }
  }

  applyWallet(w, quiet) {
    if (!w) return;
    const s = this.state;
    if (typeof w.gold === 'number') s.gold = w.gold;
    if (w.materials) s.materials = { ...w.materials };
    if (Array.isArray(w.owned)) s.owned = w.owned.slice();
    if (w.qual) s.qual = { ...s.qual, ...w.qual };
    if (w.enh) s.enh = { ...s.enh, ...w.enh };
    if (w.potions) s.potions = { ...s.potions, ...w.potions };
    if (w.items) s.items = { ...s.items, ...w.items };
    if (Array.isArray(w.skillsOwned)) s.skillsOwned = w.skillsOwned.slice();
    if (Array.isArray(w.skillsEquipped)) s.skillsEquipped = w.skillsEquipped.slice(0, 4);
    if (w.weapon && WEAPON_BY_ID[w.weapon]) s.weapon = w.weapon;
    if (!s.owned.includes('wood')) s.owned.unshift('wood');
    if (!s.owned.includes(s.weapon)) s.weapon = 'wood';
    for (const id of s.owned) { if (s.qual[id] === undefined) s.qual[id] = 100; if (s.enh[id] === undefined) s.enh[id] = 0; }
    setHeroWeapon(this.hero, this.weaponDef, this.enh);
    this.ui.updateHUD();
    this.ui.updateSkillBar();
    if (!quiet) this.save();
  }

  sellableItems() {
    const s = this.state;
    const out = [];
    for (const id of s.owned) {
      if (id === s.weapon || id === 'wood') continue;
      const w = WEAPON_BY_ID[id];
      if (w) out.push({ kind: 'weapon', id, label: w.name, icon: '⚔️', qty: 1, quality: s.qual[id] || 100, enh: s.enh[id] || 0, sub: `품질 ${s.qual[id] || 100}% · 공격력 ${weaponAtk(w, s.enh[id] || 0, s.qual[id] || 100)}` });
    }
    for (const sid of s.skillsOwned) {
      if (s.skillsEquipped.includes(sid)) continue;
      const sk = SKILLS[sid];
      if (sk) out.push({ kind: 'skill', id: sid, label: sk.name + ' 스킬북', icon: sk.icon, qty: 1, sub: `마나 ${sk.mana} · 쿨 ${sk.cd}초` });
    }
    for (const [id, n] of Object.entries(s.materials)) {
      if (!n || !MATERIALS[id]) continue;
      out.push({ kind: 'material', id, label: MATERIALS[id].name, icon: MATERIALS[id].icon, qty: n, sub: `${n}개 보유 · 개당 ${MATERIALS[id].price}G` });
    }
    return out;
  }

  async listItem(kind, id, qty, price, quality, enh) {
    if (this.market.busy) return;
    this.market.busy = true;
    await this.pushSave();
    try {
      const res = await fetch('/api/market/list', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: this.playerKey(), item: { kind, id, quality, enh }, qty, price })
      });
      const j = await res.json();
      if (j.ok) {
        if (j.wallet) this.applyWallet(j.wallet);
        this.ui.toast('거래소에 출품했어요 🏷️', 'good', 2000);
        audio.sfx('coin');
      } else {
        this.ui.toast(j.message || '출품하지 못했어요', 'warn', 2200);
        audio.sfx('fail');
      }
      await this.refreshMarket();
    } catch (e) {
      this.ui.toast('거래소에 연결하지 못했어요', 'warn', 2000);
    } finally { this.market.busy = false; }
  }

  async buyListing(id) {
    if (this.market.busy) return;
    this.market.busy = true;
    await this.pushSave();
    try {
      const res = await fetch('/api/market/buy', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: this.playerKey(), listingId: id })
      });
      const j = await res.json();
      if (j.ok) {
        if (j.wallet) this.applyWallet(j.wallet);
        this.ui.toast(`「${j.listing.label}」구매 완료!`, 'good', 2400);
        audio.sfx('quest');
        await this.refreshMarket();
      } else {
        this.ui.toast(j.message || '구매하지 못했어요', 'warn', 2400);
        audio.sfx('fail');
      }
    } catch (e) {
      this.ui.toast('거래소에 연결하지 못했어요', 'warn', 2000);
    } finally { this.market.busy = false; }
  }

  async cancelListing(id) {
    if (this.market.busy) return;
    this.market.busy = true;
    await this.pushSave();
    try {
      const res = await fetch('/api/market/cancel', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: this.playerKey(), listingId: id })
      });
      const j = await res.json();
      if (j.ok) {
        if (j.wallet) this.applyWallet(j.wallet);
        this.ui.toast('출품을 취소하고 돌려받았어요', 'good', 2000);
      } else {
        this.ui.toast(j.message || '취소하지 못했어요', 'warn', 2000);
      }
      await this.refreshMarket();
    } catch (e) { /* offline */ } finally { this.market.busy = false; }
  }

  setupRenderer() {
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    setAnisotropy(this.renderer.capabilities.getMaxAnisotropy());
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xbfe5ff);
    this.scene.fog = new THREE.Fog(0xdcf1ff, 100, 300);

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 270);
    this.camera.position.set(0, 10, 22);

    this.hemi = new THREE.HemisphereLight(0xdff3ff, 0x9fbf8f, 0.95);
    this.scene.add(this.hemi);
    this.ambientLight = new THREE.AmbientLight(0x2a3446, 0.35);
    this.scene.add(this.ambientLight);
    const sun = new THREE.DirectionalLight(0xfff2d0, 1.85);
    sun.position.set(18, 26, 12);
    sun.castShadow = false;   // 소프트웨어/저사양 렌더러에서도 안정적이도록 실시간 그림자 대신 접지 그림자 사용
    sun.shadow.mapSize.set(512, 512);
    sun.shadow.camera.left = -26;
    sun.shadow.camera.right = 26;
    sun.shadow.camera.top = 26;
    sun.shadow.camera.bottom = -26;
    sun.shadow.camera.far = 90;
    sun.shadow.bias = -0.0008;
    this.sun = sun;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xbfe0ff, 0.55);
    fill.position.set(-14, 10, -10);
    this.scene.add(fill);
    // 뒤쪽에서 비추는 차가운 빛 — 캐릭터·몬스터 윤곽이 배경과 분리돼 보이게
    const rim = new THREE.DirectionalLight(0xa9c8ff, 0.52);
    rim.position.set(-22, 12, -26);
    this.rim = rim;
    this.scene.add(rim);
  }

  applyMute() {
    audio.muted = !!this.state.muted;
    if (audio.master) audio.setMuted(this.state.muted);
  }

  /* ── 저장 / 불러오기 ───────────────────────── */
  playerKey() {
    let k = localStorage.getItem(KEY_KEY);
    if (!k) {
      k = 'p' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-5);
      localStorage.setItem(KEY_KEY, k);
    }
    return k;
  }

  async loadSave() {
    let raw = null;
    try { raw = localStorage.getItem(SAVE_KEY); } catch (e) { /* ignore */ }
    if (raw) {
      try { this.applySave(JSON.parse(raw)); } catch (e) { /* ignore */ }
    } else {
      // v2 저장(구 버전)에서 옮겨오기
      try {
        const old = localStorage.getItem('urg.save.v2');
        if (old) {
          const o = JSON.parse(old);
          this.applySave(Object.assign({}, o, {
            stats: { hp: (o.stats && o.stats.vit) || 0, atk: (o.stats && o.stats.str) || 0, def: 0, mp: (o.stats && o.stats.int) || 0 },
            qual: Object.fromEntries((o.owned || ['wood']).map((id) => [id, 100])),
            zone: 'luna'
          }));
          this.ui.toast('이전 모험 기록을 옮겨 왔어요 ☁️', 'good', 2600);
        }
      } catch (e) { /* ignore */ }
    }
    if (!raw) {
      try {
        const res = await fetch('/api/load?key=' + encodeURIComponent(this.playerKey()));
        const j = await res.json();
        if (j && j.found && j.save) {
          this.applySave(j.save);
          this.ui.toast('저장된 모험을 이어서 시작해요 ☁️', 'good');
        }
      } catch (e) { /* offline */ }
    }
    // 안전 보정
    const s = this.state;
    s.hp = clamp(s.hp || this.maxHp, 1, this.maxHp);
    s.mp = clamp(s.mp ?? this.maxMp, 0, this.maxMp);
    if (!WEAPON_BY_ID[s.weapon]) s.weapon = 'wood';
    if (!Array.isArray(s.owned) || !s.owned.length) s.owned = ['wood'];
    if (!Array.isArray(s.skillsEquipped) || s.skillsEquipped.length !== 4) s.skillsEquipped = ['strike', 'regen', null, null];
    for (const id of s.owned) { if (s.qual[id] === undefined) s.qual[id] = 100; if (s.enh[id] === undefined) s.enh[id] = 0; }
    if (s.stats && s.stats.str !== undefined && s.stats.atk === undefined) {
      s.stats = { hp: s.stats.vit || 0, atk: s.stats.str || 0, def: 0, mp: s.stats.int || 0 };
    }
    if (!s.items) s.items = { soup: 0, protect: 1 };
    if (!s.acc || typeof s.acc !== 'object') s.acc = {};
    if (!Array.isArray(s.visited)) s.visited = ['luna'];
    if (!Array.isArray(s.accEquipped) || s.accEquipped.length !== 3) s.accEquipped = [null, null, null];
    s.accEquipped = s.accEquipped.map((u) => (u && s.acc[u] ? u : null));
    if (!s.accSeq) s.accSeq = Object.keys(s.acc).length + 1;
    if (!ZONE_BY_ID[s.zone]) s.zone = 'luna';
    if (s.zone === 'village') s.zone = 'luna';
    s.skillsOwned = (s.skillsOwned || []).filter((id) => SKILLS[id]);
    for (const id of STARTER_SKILLS) if (!s.skillsOwned.includes(id)) s.skillsOwned.unshift(id);
    s.skillsEquipped = (s.skillsEquipped || []).map((id) => (SKILLS[id] ? id : null));
    while (s.skillsEquipped.length < 4) s.skillsEquipped.push(null);
    s.skillsEquipped = s.skillsEquipped.slice(0, 4);
    if (!Object.values(s.stats).some((v) => v > 0) && s.sp === undefined) s.sp = 0;
    if (s.dashUpgraded) this.dashConfig = { ...DASH_UPGRADE };
  }

  applySave(save) {
    const d = this.defaultState();
    this.state = Object.assign(d, save);
    this.state.stats = Object.assign({ hp: 0, atk: 0, def: 0, mp: 0 }, save.stats || {});
    this.state.qual = Object.assign({}, save.qual || {});
    this.state.enh = Object.assign({}, save.enh || {});
    this.state.potions = Object.assign({ hp: 0, mp: 0 }, save.potions || {});
    this.state.items = Object.assign({ soup: 0, protect: 0 }, save.items || {});
    this.state.skillsEquipped = (save.skillsEquipped || ['strike', null, null, null]).slice(0, 4);
    while (this.state.skillsEquipped.length < 4) this.state.skillsEquipped.push(null);
    if (save.dashUpgraded) this.dashConfig = { ...DASH_UPGRADE };
  }

  save(silent = true) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch (e) { /* ignore */ }
    this.saveServer();
    if (!silent) this.ui.toast('저장했어요 🍃', 'good', 1400);
  }

  saveServer() {
    if (this._saveTimer) return;
    this._saveTimer = setTimeout(async () => {
      this._saveTimer = null;
      try {
        await fetch('/api/save', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: this.playerKey(), name: this.state.name, save: this.state })
        });
      } catch (e) { /* offline */ }
    }, 1200);
  }

  /* ── AI 모험가 (가짜 플레이어) ─────────────────
     성장·거래는 서버가 권위를 가진다. 여기서는 같은 구역의 AI를
     3D로 세우고, 자기 레벨에 맞는 몬스터를 실제로 때려 잡게 한다. */
  async fetchAi() {
    try {
      const r = await fetch('/api/ai');
      const j = await r.json();
      if (j && j.ok) this.onAiUpdate(j.ai, j.ranking);
    } catch (e) { /* offline */ }
  }

  onAiUpdate(list, ranking) {
    if (Array.isArray(list)) this.aiRoster = list;
    if (Array.isArray(ranking)) this.aiRanking = ranking;
    this.ui.onAiUpdate();
    this.syncAiPlayers();
  }

  aiInZone() {
    return (this.aiRoster || []).filter((a) => a.zone === this.state.zone);
  }

  disposeAiMesh(mesh) {
    if (!mesh) return;
    if (mesh.parent) mesh.parent.remove(mesh);
    mesh.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) {
        const ms = Array.isArray(o.material) ? o.material : [o.material];
        // 캐시해 공유하는 재질(tmat)은 지우지 않는다
        ms.forEach((m) => { if (!(m.userData && m.userData.shared)) m.dispose(); });
      }
    });
  }

  clearAiPlayers(dispose = true) {
    for (const a of this.aiAgents) {
      const mesh = a.mesh;
      if (!mesh) continue;
      if (dispose) this.disposeAiMesh(mesh);
      else if (mesh.parent) mesh.parent.remove(mesh);
    }
    this.aiAgents = [];
  }

  /* 같은 구역의 AI를 최대 2명만 그린다 (드로우콜·프레임 보호) */
  syncAiPlayers() {
    if (!this.zoneGroup) return;
    const want = this.aiInZone().slice().sort((a, b) => b.level - a.level).slice(0, 2);
    const ids = new Set(want.map((w) => w.id));
    for (const a of this.aiAgents.slice()) {
      if (ids.has(a.id)) continue;
      this.disposeAiMesh(a.mesh);
      this.aiAgents = this.aiAgents.filter((x) => x !== a);
      this.plates && this.plates.drop && this.plates.drop(a);
    }
    for (const rec of want) {
      const ex = this.aiAgents.find((a) => a.id === rec.id);
      if (ex) { this.applyAiRecord(ex, rec); continue; }
      this.spawnAiAgent(rec);
    }
  }

  applyAiRecord(a, rec) {
    a.record = rec;
    a.name = rec.name;
    a.goal = rec.goal;
    a.goalName = rec.goalName;
    a.level = rec.level;
    a.status = rec.status;
    a.weaponTotal = (rec.weapon && rec.weapon.total) || a.weaponTotal;
    if (a.badge) a.badge.rotation.y = this.time * 1.6 + a.phase;
  }

  aiPalette(id) {
    const PALETTES = [
      { cape: 0x7a4a6a, hair: 0x2a2028 },
      { cape: 0x3f6a5a, hair: 0x4a3324 },
      { cape: 0x6a5a3a, hair: 0x2f2a1e },
      { cape: 0x4a5a7a, hair: 0x1e2430 },
      { cape: 0x86503c, hair: 0x3a2418 },
      { cape: 0x5a4a7a, hair: 0x332a3a },
      { cape: 0x3a6a7a, hair: 0x243038 },
      { cape: 0x7a3a4a, hair: 0x2a1a20 }
    ];
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 9973;
    return PALETTES[h % PALETTES.length];
  }

  spawnAiAgent(rec) {
    const wdef = WEAPON_BY_ID[rec.weapon && rec.weapon.id] || WEAPONS[0];
    const pal = this.aiPalette(rec.id || 'ai');
    const mesh = makeAdventurer(wdef, {
      cape: pal.cape, hair: pal.hair, goal: rec.goal,
      badge: rec.goal === 'strength' ? 0xff9a5a : 0x8fe0a0
    });
    if (rec.weapon && rec.weapon.enh) setHeroWeapon(mesh, wdef, rec.weapon.enh);
    mesh.userData.height = 1.9;

    // 서버가 알려준 위치 근처의 몬스터 자리에서 등장 — 되도록이면 플레이어 시야 근처
    const lim = Math.max(20, (this.zoneRadius || 60) - 14);
    let sx = rec.pos ? rec.pos.x : 0, sz = rec.pos ? rec.pos.z : 0;
    let near = null;
    const local = this.monsters.filter((m) => {
      if (m.dead || m.deadT > 0 || m.hurtByPlayerT > 0) return false;
      const d = Math.hypot(m.mesh.position.x - this.hero.position.x, m.mesh.position.z - this.hero.position.z);
      return d > 11 && d < 46;
    });
    if (local.length) near = local[Math.floor(Math.random() * local.length)];
    if (!near) near = this.nearestMonsterTo(sx, sz) || this.nearestMonsterTo(sx, sz, 1e9);
    if (near) {
      const ang = rand(0, Math.PI * 2), r = rand(3.4, 6.5);
      sx = near.mesh.position.x + Math.cos(ang) * r;
      sz = near.mesh.position.z + Math.sin(ang) * r;
      if (Math.hypot(sx, sz) > lim) { sx *= lim / Math.hypot(sx, sz); sz *= lim / Math.hypot(sx, sz); }
    }
    for (let i = 0; i < 10; i++) {
      const dp = Math.hypot(sx - this.hero.position.x, sz - this.hero.position.z);
      if (dp > 9) break;
      const a = Math.atan2(sz - this.hero.position.z, sx - this.hero.position.x) + rand(-1.2, 1.2);
      sx = this.hero.position.x + Math.cos(a) * 12;
      sz = this.hero.position.z + Math.sin(a) * 12;
    }
    const rr = Math.hypot(sx, sz);
    if (rr > lim) { sx *= lim / rr; sz *= lim / rr; }
    mesh.position.set(sx, 0, sz);
    mesh.rotation.y = rand(0, Math.PI * 2);
    this.scene.add(mesh);

    const a = {
      id: rec.id, name: rec.name, goal: rec.goal, goalName: rec.goalName, level: rec.level,
      status: rec.status, mesh, badge: mesh.userData.badge,
      yaw: mesh.rotation.y, walking: 0, walkPh: rand(0, 6.28), phase: rand(0, 6.28),
      attackT: 0, atkCd: rand(0.3, 1.4), target: null, weaponTotal: (rec.weapon && rec.weapon.total) || 12,
      dest: { x: sx, z: sz }, destT: 0, localStatus: rec.status
    };
    this.applyAiRecord(a, rec);
    this.aiAgents.push(a);
    return a;
  }

  nearestMonsterTo(x, z, maxDist = 26) {
    let best = null, bd = maxDist;
    for (const m of this.monsters) {
      if (m.dead || m.deadT > 0) continue;
      const d = Math.hypot(m.mesh.position.x - x, m.mesh.position.z - z);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  /* AI가 칠 몬스터 고르기 — 플레이어가 벌써 때린 몬스터와 같은 몬스터는 피한다 */
  aiPickTarget(a) {
    const pos = a.mesh.position;
    let best = null, bd = 1e9;
    let soft = null, sd = 1e9;
    for (const m of this.monsters) {
      if (m.dead || m.deadT > 0) continue;
      if (this.aiAgents.some((o) => o !== a && o.target === m)) continue;
      if (m.hurtByPlayerT > 0) continue;          // 플레이어가 손댄 몬스터는 양보
      const d = Math.hypot(m.mesh.position.x - pos.x, m.mesh.position.z - pos.z);
      if (d < sd) { sd = d; soft = m; }
      const dp = Math.hypot(m.mesh.position.x - this.hero.position.x, m.mesh.position.z - this.hero.position.z);
      if (dp < 7) continue;                      // 플레이어 바로 옆 몬스터도 양보
      if (d < bd) { bd = d; best = m; }
    }
    return best || (sd < 90 ? soft : null);
  }

  updateAiPlayers(dt, active) {
    if (!this.aiAgents.length) return;
    const hp = this.hero.position;
    for (const a of this.aiAgents) {
      const mesh = a.mesh;
      if (!mesh.parent) continue;
      if (active === false) { this.animateAi(a, dt, false); continue; }
      let t = a.target;
      if (!t || t.dead || t.deadT > 0 || t.hurtByPlayerT > 0) t = this.aiPickTarget(a);
      a.target = t;
      if (t) {
        const dx = t.mesh.position.x - mesh.position.x, dz = t.mesh.position.z - mesh.position.z;
        const d = Math.hypot(dx, dz);
        const stop = 1.3 * (t.def.scale || 1) + 0.9;
        if (d > stop + 0.12) {
          const sp = 5.7;
          const step = Math.min(d - stop, sp * dt);
          mesh.position.x += (dx / d) * step;
          mesh.position.z += (dz / d) * step;
          a.walking = Math.min(1, a.walking + dt * 6);
          a.localStatus = '사냥 중';
        } else {
          a.walking = Math.max(0, a.walking - dt * 7);
          a.atkCd -= dt;
          if (a.atkCd <= 0) {
            a.atkCd = rand(1.0, 1.45);
            a.attackT = 0.34;
            this.aiStrike(a, t);
          }
          a.localStatus = '사냥 중';
        }
        a.yaw = this.lerpAngle(a.yaw, Math.atan2(dx, dz), Math.min(1, dt * 9));
      } else {
        // 주변에 몬스터가 없으면 서버가 알려준 자리 근처를 서성인다
        a.destT -= dt;
        if (a.destT <= 0) {
          a.destT = rand(3, 7);
          const base = a.record && a.record.pos ? a.record.pos : { x: 0, z: 0 };
          const ang = rand(0, Math.PI * 2), r = rand(2, 10);
          a.dest = { x: base.x + Math.cos(ang) * r, z: base.z + Math.sin(ang) * r };
        }
        const dx = a.dest.x - mesh.position.x, dz = a.dest.z - mesh.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.4) {
          const sp = 4.2;
          mesh.position.x += (dx / d) * Math.min(d, sp * dt);
          mesh.position.z += (dz / d) * Math.min(d, sp * dt);
          a.walking = Math.min(1, a.walking + dt * 5);
          a.yaw = this.lerpAngle(a.yaw, Math.atan2(dx, dz), Math.min(1, dt * 6));
        } else {
          a.walking = Math.max(0, a.walking - dt * 6);
        }
        a.localStatus = (a.record && a.record.status) || '이동 중';
      }

      const rr = Math.hypot(mesh.position.x, mesh.position.z);
      const lim = Math.max(12, (this.zoneRadius || 60) - 5);
      if (rr > lim) { mesh.position.x *= lim / rr; mesh.position.z *= lim / rr; }
      // 플레이어와 겹치지 않게 가볍게 밀어낸다
      const pdx = mesh.position.x - hp.x, pdz = mesh.position.z - hp.z;
      const pd = Math.hypot(pdx, pdz);
      if (pd < 1.2 && pd > 0.001) {
        mesh.position.x = hp.x + (pdx / pd) * 1.2;
        mesh.position.z = hp.z + (pdz / pd) * 1.2;
      }
      mesh.rotation.y = a.yaw;
      this.animateAi(a, dt, true);
    }
  }

  aiStrike(a, m) {
    const power = Math.max(3, a.weaponTotal || 12);
    const dmg = Math.max(1, Math.round(power * rand(0.8, 1.15)));
    const pos = m.mesh.position.clone().setY(1.1 * (m.def.scale || 1) + 0.4);
    const yaw = a.yaw;
    // AI 모험가의 칼끝 궤적 — 플레이어처럼 눈에 보이게
    this.fx.slash(a.mesh.position.clone().add(new THREE.Vector3(0, 0.15, 0)), yaw, 0xdff0ff, 2.6, 95, 0.2);
    this.fx.spark(pos, yaw, 0xdff0ff, 8, 0.8);
    this.fx.burst(pos, 0xd8ecff, 5, 2.6, 0.7, 7);
    this.fx.hitFlash(m.mesh, 0x9fc4e8, 0.09);
    this.damageMonsterByAi(m, dmg);
  }

  /* AI의 공격 — 플레이어처럼 타격감은 주되 경험치·골드·퀘스트는 가져가지 않는다 */
  damageMonsterByAi(m, dmg) {
    if (!m || m.dead || m.deadT > 0) return;
    if (m === this.boss) return;
    m.hp -= dmg;
    m.hitT = 0.16;
    m.flinch = 0.24;
    this.aiHitCount++;
    const pos = m.mesh.position.clone();
    pos.y += (m.mesh.userData.height || 1.5) * 0.55;
    this.fx.popup(pos, dmg, 'ai');
    this.fx.hitFlash(m.mesh, 0x9fc4e8, 0.1);
    if (m.hp <= 0) this.killMonsterByAi(m);
  }

  killMonsterByAi(m) {
    if (!m || m.dead) return;
    m.dead = true;
    m.deadT = 0;
    m.respawnT = rand(9, 15);
    this.aiKillCount++;
    this.fx.burst(m.mesh.position.clone().setY(0.8), 0xcfe6ff, 8, 3, 0.8, 8);
    this.fx.soulRise(m.mesh.position.clone().setY(0.6), 0xcfe6ff);
  }

  /* AI 이동·공격 모션 — 플레이어보다 가벼운 관절 애니메이션 */
  animateAi(a, dt, active = true) {
    const p = a.mesh.userData.parts;
    if (!p || !p.legL) return;
    const w = active ? (a.walking || 0) : 0;
    const t = this.time + a.phase;
    a.walkPh += dt * (4.2 + w * 5.2);
    const s1 = Math.sin(a.walkPh);
    const stride = (0.6 + w * 0.24) * w;
    p.legL.rotation.x = -s1 * stride;
    p.legR.rotation.x = s1 * stride;
    if (p.shinL) p.shinL.rotation.x = Math.max(0, -s1) * 0.8 * w;
    if (p.shinR) p.shinR.rotation.x = Math.max(0, s1) * 0.8 * w;
    p.armL.rotation.x = s1 * 0.4 * w - 0.04;
    p.armL.rotation.z = 0.09;
    p.armR.rotation.x = -s1 * 0.26 * w - 0.12;
    p.armR.rotation.z = 0.05;
    if (p.foreArmR) p.foreArmR.rotation.x = -0.3 - 0.2 * w;
    if (p.torso) {
      p.torso.rotation.y = -s1 * 0.1 * w;
      p.torso.rotation.x = 0.05 * w + Math.sin(t * 1.4) * 0.012;
    }
    if (p.head) {
      p.head.rotation.y = -s1 * 0.03 * w + Math.sin(t * 0.6) * 0.06;
      p.head.rotation.x = -0.02;
    }
    if (p.body) p.body.position.y = Math.abs(Math.cos(a.walkPh)) * 0.05 * w;
    if (p.cape) p.cape.rotation.x = 0.1 + w * 0.18 + Math.sin(t * 3) * 0.03;
    if (p.cape2) p.cape2.rotation.x = 0.04 + w * 0.1 + Math.sin(t * 3 - 0.7) * 0.04;
    if (p.cape3) p.cape3.rotation.x = 0.02 + w * 0.07 + Math.sin(t * 3 - 1.3) * 0.04;
    if (a.badge) {
      a.badge.rotation.y = this.time * 1.6 + a.phase;
      a.badge.position.y = 2.3 + Math.sin(t * 2) * 0.06;
    }
    if (a.attackT > 0) {
      a.attackT = Math.max(0, a.attackT - dt);
      const k = 1 - a.attackT / 0.34;
      const wind = Math.min(1, k / 0.3);
      const swing = Math.min(1, Math.max(0, (k - 0.28) / 0.4));
      p.armR.rotation.x = -0.4 - wind * 1.7 + swing * 2.9;
      p.armR.rotation.z = 0.1 + wind * 0.4 - swing * 0.55;
      if (p.foreArmR) p.foreArmR.rotation.x = -0.45 - wind * 0.5 + swing * 0.35;
      if (p.torso) p.torso.rotation.y = wind * 0.22 - swing * 0.35;
      if (p.body) p.body.rotation.x = -0.06 * wind + swing * 0.12;
    } else if (p.body) {
      p.body.rotation.x = 0;
    }
  }

  /* ── 사냥터 이동 (한 장의 땅 · 페이드 없음) ───────────
     active zone 을 좌표 원점으로 삼는다: 월드 좌표 = 구역 로컬 + 구역 원점.
     구역이 바뀌면 worldRoot 를 -원점 만큼 밀고 히어로를 같은 만큼 밀어
     화면이 그대로 이어진 채 좌표계만 갈아 끼운다. */
  enterZone(zoneId, instant = false, from = null) {
    const id = ZONE_BY_ID[zoneId] ? zoneId : 'luna';
    const z = ZONE_BY_ID[id];
    const w = this.world;
    if (!w) return;
    const entry = w.zones[id];
    if (!entry) return;
    w.buildOne(id);
    // 이웃 구역 지형을 미리 세워 둔다 (걸어서 넘어갈 때 끊김 없이)
    for (const g of gatesFor(id)) w.buildOne(g.to);

    const prev = this.state.zone;
    const prevEntry = w.zones[prev];
    const dx = prevEntry ? entry.x - prevEntry.x : 0;
    const dz = prevEntry ? entry.z - prevEntry.z : 0;

    this.state.zone = id;
    if (!Array.isArray(this.state.visited)) this.state.visited = [];
    if (!this.state.visited.includes(id)) this.state.visited.push(id);
    this.zoneChanging = false;
    this.zoneGroup = entry.group;
    this.zoneEntry = entry;
    this.ambient = entry.local && entry.local.ambient;
    this.zoneColliders = entry.local.colliders;
    this.zoneRadius = entry.radius || entry.r;
    this.zonePortals = entry.local.portals;
    this.oreNodes = entry.local.ores || [];

    // 월드를 현재 구역 기준으로 재배치
    w.root.position.set(-entry.x, 0, -entry.z);

    // 동적 개체 정리
    this.monsters.forEach((m) => {
      this.scene.remove(m.mesh);
      m.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    });
    this.monsters = [];
    (this.npcs || []).forEach((n) => { this.scene.remove(n.mesh); });
    this.npcs = [];
    this.aiRoster = this.aiRoster || [];
    this.clearAiPlayers(true);
    this.plates.clear();
    if (this.boss) { this.scene.remove(this.boss.mesh); this.boss = null; }
    this.telegraphs.forEach((t) => { this.scene.remove(t.mesh); if (t.mesh.geometry) t.mesh.geometry.dispose(); });
    this.telegraphs = [];
    this.fields.forEach((f) => { this.scene.remove(f.mesh); if (f.mesh.geometry) f.mesh.geometry.dispose(); });
    this.fields = [];
    this.projectiles.forEach((p) => { this.scene.remove(p.mesh); });
    this.projectiles = [];
    this.pillars.forEach((p) => { this.scene.remove(p.mesh); });
    this.pillars = [];
    this.ui.hideBossBar();

    // 하늘 · 빛 · 안개
    this.setZoneLook(z, instant);

    this.spawnNpcs(id);
    // 도착 지점(문 안쪽)을 넘겨 사냥감이 바로 보이게
    let arriveNear = null;
    if (from) {
      const g = (entry.local && entry.local.portals ? entry.local.portals : []).find((pt) => pt.to === from);
      if (g) arriveNear = { x: g.x, z: g.z };
    }
    this.spawnMonsters(z, arriveNear);
    this.spawnBoss(z);

    if (from && prevEntry && prev !== id) {
      // 문으로 걸어 넘어온 경우 — 월드 위 위치는 그대로, 좌표계만 갈아 끼운다
      this.hero.position.x -= dx;
      this.hero.position.z -= dz;
      // 문 아치에 카메라가 끼지 않도록 안쪽으로 조금 더 들어선다
      const g0 = (entry.local && entry.local.portals ? entry.local.portals : []).find((pt) => pt.to === from);
      if (g0) {
        const gl = Math.hypot(g0.x, g0.z) || 1;
        const ux = g0.x / gl, uz = g0.z / gl;
        const cur = this.hero.position;
        const t = cur.x * ux + cur.z * uz;          // 문 바깥 방향 거리
        const want = gl - 8;                        // 문에서 8m 안쪽에 서게
        if (t > want) { cur.x -= ux * (t - want); cur.z -= uz * (t - want); }
      }
    } else {
      const sp = z.spawn || [0, 26];
      this.hero.position.set(sp[0], 0, sp[1]);
      this.cameraYaw = 0;
      this.cameraPitch = 0.16;
      this.camPivot = null;
      this._camDist = undefined;
      this.snapCamera();
    }
    this.heroYaw = this.cameraYaw + Math.PI;
    this.hero.rotation.set(0, this.heroYaw, 0);
    this.heroDown = 0;
    this.portalLock = 0.6;
    this.syncAiPlayers();
    this.state.hp = clamp(this.state.hp, 1, this.maxHp);
    this.debuffs = { slowT: 0, curseT: 0, curseDps: 0, curseTick: 0 };
    audio.setZone(id);
    this.sendPresence();
    this.ui.setZone(z);
    this.ui.updateHUD();
    this.ui.updateSkillBar();
    this.ui.closeAll();
    this.save();
    this.updateZoneVisibility();
  }

  setZoneLook(z, instant = false) {
    const lightCfg = {
      luna: [1.0, 1.9, 0xfff1d6], goblin: [0.95, 1.7, 0xfff1d6],
      bluewater: [1.0, 1.8, 0xffe8c8], cave: [1.0, 0.7, 0xa8c8e8], desert: [1.05, 2.0, 0xffe2b0],
      lava: [0.9, 1.3, 0xffb48a], maple: [0.95, 1.7, 0xffe6e8],
      dojo: [1.02, 1.65, 0xffc8c8], hongwol: [0.9, 1.5, 0xffb0c0], glacier: [1.05, 1.6, 0xe8f4ff],
      edge: [1.05, 1.7, 0xe8f4ff], winter1: [1.05, 1.7, 0xe8f4ff],
      winter2: [1.05, 1.8, 0xfff4d8], winter3: [1.0, 1.9, 0xfff6d0], gateway: [1.0, 1.4, 0xbcd8ff],
      abyss: [0.8, 1.0, 0xff9a7a]
    }[z.id] || [1.0, 1.7, 0xffffff];
    this.sun.intensity = lightCfg[1];
    this.sun.color.setHex(lightCfg[2]);
    this.hemi.intensity = lightCfg[0];
    const dark = ['cave', 'abyss'].includes(z.id);
    this.ambientLight.intensity = dark ? 1.25 : 0.3;
    this.ambientLight.color.setHex(dark ? 0x8fa8c8 : 0x2a3446);
    this.camera.far = dark ? 300 : 420;
    this.camera.updateProjectionMatrix();

    const target = {
      sky: z.palette.sky, fog: z.palette.fog, ground: z.palette.ground
    };
    if (instant || !this.skyLerp) {
      this.scene.background.setHex(target.sky);
      this.scene.fog.color.setHex(target.fog);
      this.hemi.color.setHex(target.sky);
      this.hemi.groundColor.setHex(target.ground);
      this.skyLerp = null;
    } else {
      this.skyLerp = {
        t: 0, dur: 1.6,
        from: {
          sky: this.scene.background.getHex(), fog: this.scene.fog.color.getHex(),
          ground: this.hemi.groundColor.getHex()
        },
        to: target
      };
    }
  }

  updateSkyLerp(dt) {
    const l = this.skyLerp;
    if (!l) return;
    l.t += dt;
    const k = Math.min(1, l.t / l.dur);
    const a = new THREE.Color(l.from.sky), b = new THREE.Color(l.to.sky);
    const a2 = new THREE.Color(l.from.fog), b2 = new THREE.Color(l.to.fog);
    const a3 = new THREE.Color(l.from.ground), b3 = new THREE.Color(l.to.ground);
    this.scene.background.copy(a.lerp(b, k));
    this.scene.fog.color.copy(a2.lerp(b2, k));
    this.hemi.color.copy(a.lerp(b, k));
    this.hemi.groundColor.copy(a3.lerp(b3, k));
    if (k >= 1) this.skyLerp = null;
  }

  /* 가까운 구역만 보이게 — 폰에서 16개 구역을 한꺼번에 그리지 않는다 */
  updateZoneVisibility() {
    const w = this.world;
    if (!w) return;
    const hx = this.hero.position.x + this.zoneEntry.x;
    const hz = this.hero.position.z + this.zoneEntry.z;
    for (const id in w.zones) {
      const e = w.zones[id];
      if (!e.built) continue;
      const d = Math.hypot(e.x - hx, e.z - hz);
      const vis = d < e.r + 45;
      if (e.group.visible !== vis) e.group.visible = vis;
    }
    // 아직 안 지은 구역 중 가장 가까운 곳 하나를 미리 짓는다
    if (this._building) return;
    let best = null, bd = 460;
    for (const id in w.zones) {
      const e = w.zones[id];
      if (e.built) continue;
      const d = Math.hypot(e.x - hx, e.z - hz) - e.r;
      if (d < bd) { bd = d; best = id; }
    }
    if (best) {
      this._building = true;
      setTimeout(() => {
        try { w.buildOne(best); } catch (err) { /* ignore */ }
        this._building = false;
      }, 30);
    }
  }

  updateZoneVisibilityTick(dt) {
    this._visAcc = (this._visAcc || 0) + dt;
    if (this._visAcc < 0.8) return;
    this._visAcc = 0;
    this.updateZoneVisibility();
  }

  /* 구역 경계를 실제로 걸어서 넘었는지 */
  checkZoneCross() {
    const w = this.world;
    if (!w || this.zoneChanging) return;
    const cur = this.zoneEntry;
    if (!cur) return;
    const p = this.hero.position;
    // 현재 구역 안이면 넘어갈 필요 없음
    const r = this.zoneRadius || cur.r;
    if (Math.hypot(p.x, p.z) < r * 0.99) return;
    let best = null, bd = 1e9;
    for (const g of gatesFor(cur.id)) {
      const e = w.zones[g.to];
      if (!e) continue;
      const cx = e.x - cur.x, cz = e.z - cur.z;
      const d = Math.hypot(p.x - cx, p.z - cz);
      // 문 길 위에서 경계를 막 넘어선 순간 — 너무 깊이 들어가면 도착 카메라가 문에 끼인다
      if (d > e.r - 3 || d >= bd) continue;
      const glen = Math.hypot(g.x, g.z) || 1;
      const perp = Math.abs(p.x * (g.z / glen) - p.z * (g.x / glen));
      if (perp > 13) continue;
      bd = d; best = { id: g.to, d };
    }
    if (best) {
      this.enterZone(best.id, false, cur.id);
    }
  }

  /* ── 마을 시설 NPC ───────────────────────── */
  spawnNpcs(zoneId) {
    this.npcs = [];
    if (zoneId !== 'luna') return;
    for (const f of FACILITIES) {
      const mesh = makeNpc(f.id);
      mesh.position.set(f.x, 0, f.z);
      const len = Math.hypot(f.x, f.z) || 1;
      mesh.rotation.y = Math.atan2(-f.x / len, -f.z / len);
      this.scene.add(mesh);
      const mark = new THREE.Group();
      const ball = sph(0.16, 0xffe4a0, { emissive: 0xffd060, emissiveIntensity: 1 }, 8);
      mark.add(ball);
      mark.position.y = 2.35;
      mesh.add(mark);
      this.npcs.push({ kind: f.id, mesh, r: f.r, label: f.name, panel: f.panel, mark });
    }
  }

  spawnMonsters(z, near = null) {
    if (z.safe) return;
    const radius = this.zoneRadius || 68;
    const camps = [];
    const gatesNow = this.zonePortals || [];
    const spawnAt = z.spawn || [0, 26];
    // 들어온 문 바로 앞(안쪽)에도 무리를 둔다 — 도착하자마자 사냥감이 보이게
    if (near) {
      const gl = Math.hypot(near.x, near.z) || 1;
      const ux = near.x / gl, uz = near.z / gl;      // 문 바깥 방향
      const px = -uz, pz = ux;                       // 문 기준 옆 방향
      for (const [d, side] of [[16, 0], [26, -16], [26, 16], [38, -6], [38, 12], [52, 4]]) {
        const x = near.x - ux * d + px * side;
        const zz = near.z - uz * d + pz * side;
        if (Math.hypot(x, zz) > radius - 8) continue;
        if (camps.some((c) => Math.hypot(c.x - x, c.z - zz) < 12)) continue;
        camps.push({ x, z: zz });
      }
    }
    let guard = 0;
    while (camps.length < 9 && guard++ < 200) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(24, radius - 8);
      const x = Math.cos(a) * r, zz = Math.sin(a) * r;
      if (Math.hypot(x - spawnAt[0], zz - spawnAt[1]) < 18) continue;
      if (gatesNow.some((g) => Math.hypot(g.x - x, g.z - zz) < 16)) continue;
      if (camps.some((c) => Math.hypot(c.x - x, c.z - zz) < 20)) continue;
      camps.push({ x, z: zz });
    }
    let k = 0;
    for (const def of z.monsters || []) {
      for (let i = 0; i < def.count; i++) {
        const camp = camps[k % Math.max(1, camps.length)] || { x: 0, z: 60 };
        k++;
        const a = Math.random() * Math.PI * 2;
        const d = rand(2, 13);
        this.addMonster(def, z, camp.x + Math.cos(a) * d, camp.z + Math.sin(a) * d);
      }
    }
    for (const grp of z.fixed || []) {
      const [cx, cz] = grp.at || [0, 0];
      for (let i = 0; i < (grp.count || 1); i++) {
        const a = (i / Math.max(1, grp.count)) * Math.PI * 2;
        const d = rand(2, grp.spread || 8);
        this.addMonster(grp, z, cx + Math.cos(a) * d, cz + Math.sin(a) * d);
      }
    }
  }

  monsterKind(def) {
    if (def.type === 'caveGolem') return 'golem';
    if (def.type === 'lavaGolem') return 'golem';
    if (def.type === 'pyramidGuardian') return 'guardian';
    return def.type;
  }

  addMonster(def, zone, atX, atZ) {
    const kind = this.monsterKind(def);
    const style = {
      scale: def.scale || 1,
      armor: def.armor,
      crystal: def.type === 'caveGolem',
      magma: def.type === 'lavaGolem',
      elite: def.elite,
      color: def.color
    };
    const mesh = makeMonster(kind, style);
    mesh.position.set(atX, def.fly ? 2.2 : 0, atZ);
    this.scene.add(mesh);
    const m = {
      def, mesh, kind,
      hp: def.hp, maxHp: def.hp,
      anchor: mesh.position.clone(),
      state: 'idle', attackCd: rand(1, 3), shootCd: rand(1.5, 3), wanderT: 0, wanderDir: rand(0, 6.28),
      dead: false, respawnT: 0, bob: rand(0, 6.28), slowT: 0, hitT: 0, deadT: 0, bleedT: 0,
      yaw: rand(0, 6.28)
    };
    mesh.rotation.y = m.yaw;
    this.monsters.push(m);
    return m;
  }

  spawnBoss(z) {
    if (!z.boss) return;
    const b = z.boss;
    this.bossDead = this.state.bossKilled[z.id] || 0;
    const kind = b.type === 'bloodSamurai' ? 'bloodSamurai' : b.type;
    const mesh = makeMonster(kind, { scale: (b.scale || 1.5) * 0.86, eyeColor: 0xff6a5a });
    const at = b.bossAt || z.bossAt || [0, -24];
    const pos = new THREE.Vector3(at[0], 0, at[1]);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.boss = {
      def: b, mesh, hp: b.hp, maxHp: b.hp, state: 'idle', patternT: 3, attackCd: 2,
      anchor: pos.clone(), dead: false, deadT: 0, respawnT: 0, hitT: 0, phase: 1, yaw: 0, slowT: 0,
      casting: false, mechanic: b.mechanic || 'generic', yellow: false, cycleT: 0, vulnerable: 1,
      bleedT: 0, summoned: false, gmT: 0
    };
    this.ui.hideBossBar();
  }

  respawnBoss() {
    const b = this.boss;
    if (!b) return;
    b.hp = b.maxHp;
    b.dead = false;
    b.deadT = 0;
    b.respawnT = 0;
    b.phase = 1;
    b.yellow = false;
    b.cycleT = 0;
    b.summoned = false;
    b.casting = false;
    b.vulnerable = 1;
    b.mesh.position.copy(b.anchor);
    b.mesh.rotation.set(0, 0, 0);
    b.mesh.scale.setScalar((b.def.scale || 1.5) * 0.86);
    if (!b.mesh.parent) this.scene.add(b.mesh);
    this.ui.hideBossBar();
  }

  /* ── 업데이트 루프 ───────────────────────── */
  loop() {
    requestAnimationFrame(() => this.loop());
    const dtRaw = Math.min(this.clock.getDelta(), 0.1);   // 저사양 폰(10fps)에서도 제 속도로 움직이게
    if (this.paused || (this.ui && this.ui.modalOpen)) { this.renderer.render(this.scene, this.camera); return; }
    const dt = this.hitStop > 0 ? dtRaw * 0.15 : dtRaw;
    this.hitStop = Math.max(0, this.hitStop - dtRaw);
    this.time += dt;
    this.state.playSec += dtRaw;

    this.updatePlayer(dt);
    this.updateAiPlayers(dt, !this.zoneChanging);
    this.updateMonsters(dt);
    this.updateBoss(dt);
    this.updateProjectiles(dt);
    this.updateTelegraphs(dt);
    this.updateFields(dt);
    this.updateCamera(dt);
    if (this.blobShadow) {
      const p = this.hero.position;
      this.blobShadow.position.set(p.x, 0.045, p.z);
    }
    this.plates.update(this.monsters, this.boss, this.hero, this.state.name, this.state.level, this.aiAgents);
    this.updateAmbientWorld(dt);
    this.updateSkyLerp(dtRaw);
    this.checkZoneCross();
    this.updateZoneVisibilityTick(dtRaw);
    this.updateFacilityLabels();
    this.fx.update(dtRaw);
    this.updateCooldowns(dtRaw);
    this.updateProximity();
    this.autoSaveTick(dtRaw);
    this.checkCraft();
    this._fr = (this._fr || 0) + 1;
    this._ft = (this._ft || 0) + dtRaw;
    if (this._ft >= 1) { this.fps = Math.round(this._fr / this._ft); this._fr = 0; this._ft = 0; }
    this.renderer.render(this.scene, this.camera);
  }

  updateCooldowns(dt) {
    this.cd.attack = Math.max(0, this.cd.attack - dt);
    this.cd.dash = Math.max(0, this.cd.dash - dt);
    this.cd.potion = Math.max(0, this.cd.potion - dt);
    this.cd.skills = this.cd.skills.map((c) => Math.max(0, c - dt));
    this.invuln = Math.max(0, this.invuln - dt);
    this.attackAnim = Math.max(0, this.attackAnim - dt);
    this.dashT = Math.max(0, this.dashT - dt);
    if (this.buffs.defT > 0) this.buffs.defT -= dt;
    if (this.buffs.speedT > 0) this.buffs.speedT -= dt;
    if (this.buffs.healT > 0) {
      this.buffs.healT -= dt;
      this.healPlayer(this.buffs.healRate * dt, true);
    }
    this.debuffs.slowT = Math.max(0, this.debuffs.slowT - dt);
    if (this.debuffs.curseT > 0) {
      this.debuffs.curseT -= dt;
      this.debuffs.curseTick -= dt;
      if (this.debuffs.curseTick <= 0) {
        this.debuffs.curseTick = 1;
        this.state.hp = Math.max(0, this.state.hp - this.debuffs.curseDps);
        this.fx.damage(this.hero.position.clone().setY(2.2), Math.round(this.debuffs.curseDps), 'player');
        if (this.state.hp <= 0) this.onDeath();
      }
    }
    this.shake = Math.max(0, this.shake - dt * 3);
    if (this.promptLock > 0) this.promptLock -= dt;
    if (this.portalLock > 0) this.portalLock -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;

    const s = this.state;
    if (s.hp < this.maxHp) s.hp = Math.min(this.maxHp, s.hp + this.maxHp * 0.004 * (this.inCombat ? 0.5 : 1.6) * dt);
    if (s.mp < this.maxMp) s.mp = Math.min(this.maxMp, s.mp + (1.8 + s.stats.mp * 0.1) * dt);
    this.ui.updateBars();
  }

  autoSaveTick(dt) {
    this._saveAcc = (this._saveAcc || 0) + dt;
    if (this._saveAcc > 15) {
      this._saveAcc = 0;
      this.save();
    }
    this._craftAcc = (this._craftAcc || 0) + dt;
    if (this._craftAcc > 0.25) {
      this._craftAcc = 0;
      this.ui.updateCraft();
    }
  }

  updateAmbientWorld(dt) {
    updateClouds(this.clouds, dt);
    updateAmbient(this.ambient, dt, this.time);
    updateWorldFX(dt, this.time);
    updateTextures(dt);
    if (this.npcs) this.npcs.forEach((n) => { if (n.mark) n.mark.position.y = 2.35 + Math.sin(this.time * 2) * 0.12; });
    if (this.boss && this.boss.mechanic === 'winterGuardian' && !this.boss.dead) {
      const core = this.boss.mesh.userData.parts && this.boss.mesh.userData.parts.core;
      if (core) core.rotation.y += dt * 1.2;
    }
  }

  /* ── 플레이어 ─────────────────────────── */
  updatePlayer(dt) {
    const hero = this.hero;
    const p = hero.position;
    let mx = 0, mz = 0;
    if (this.joystick && this.joystick.active) {
      mx = this.joystick.dx; mz = this.joystick.dy;
    } else {
      if (this.keys['w'] || this.keys['ArrowUp']) mz -= 1;
      if (this.keys['s'] || this.keys['ArrowDown']) mz += 1;
      if (this.keys['a'] || this.keys['ArrowLeft']) mx -= 1;
      if (this.keys['d'] || this.keys['ArrowRight']) mx += 1;
      const l = Math.hypot(mx, mz);
      if (l > 1) { mx /= l; mz /= l; }
    }
    const mag = Math.hypot(mx, mz);
    const fwd = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
    const right = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
    const moveDir = new THREE.Vector3().addScaledVector(fwd, -mz).addScaledVector(right, mx);

    let speed = this.speed;
    if (this.dashT > 0) {
      speed = this.dashConfig.speed;
      moveDir.copy(this.dashDir);
    }
    if (mag > 0.08 || this.dashT > 0) {
      const v = moveDir.clone().normalize().multiplyScalar(speed * dt);
      p.add(v);
      this.walking = Math.min(1, (this.walking || 0) + dt * 8);
    } else {
      this.walking = Math.max(0, (this.walking || 0) - dt * 8);
    }

    const lockYaw = this.cameraYaw + Math.PI;
    if (this.shiftLock !== false) this.heroYaw = this.lerpAngle(this.heroYaw, lockYaw, Math.min(1, dt * 16));

    const rr = Math.hypot(p.x, p.z);
    const limit = this.zoneRadius || 26;
    if (rr > limit) {
      // 구역 경계를 넘어가는 길(다리·성문·동굴) 위에서는 그대로 걸어 나간다
      const corridor = this.world ? inGateCorridor(this.state.zone, p.x, p.z) : null;
      if (!corridor) { p.x *= limit / rr; p.z *= limit / rr; }
    }
    for (const c of this.zoneColliders || []) {
      const dx = p.x - c.x, dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + 0.45;
      if (d < min && d > 0.001) {
        p.x = c.x + (dx / d) * min;
        p.z = c.z + (dz / d) * min;
      }
    }
    for (const m of this.monsters) {
      if (m.dead) continue;
      const dx = p.x - m.mesh.position.x, dz = p.z - m.mesh.position.z;
      const d = Math.hypot(dx, dz);
      const min = 0.75 * (m.def.scale || 1);
      if (d < min && d > 0.001) {
        p.x = m.mesh.position.x + (dx / d) * min;
        p.z = m.mesh.position.z + (dz / d) * min;
      }
    }
    if (this.boss && !this.boss.dead) {
      const dx = p.x - this.boss.mesh.position.x, dz = p.z - this.boss.mesh.position.z;
      const d = Math.hypot(dx, dz);
      const min = 1.9 * ((this.boss.def.scale || 1.5) * 0.86);
      if (d < min && d > 0.001) {
        p.x = this.boss.mesh.position.x + (dx / d) * min;
        p.z = this.boss.mesh.position.z + (dz / d) * min;
      }
    }

    hero.position.y = 0;
    hero.rotation.y = this.heroYaw;
    this.animateHero(dt);

    const w = this.walking || 0;
    if (w > 0.6 && Math.random() < dt * 8) {
      this.fx.petalBurst(new THREE.Vector3(p.x, 0.1, p.z), 0xffe9f0, 2);
    }
    // 달릴 때 발밑 먼지
    if (w > 0.82 && Math.random() < dt * 5) {
      this.fx.dust(new THREE.Vector3(p.x, 0.05, p.z), 0xcfc6b0, 3, 0.5);
    }
  }

  animateHero(dt) {
    const p = this.hero.userData.parts;
    const w = this.walking || 0;
    const t = this.time;
    const run = Math.max(0, (w - 0.55) / 0.45);
    const idle = 1 - Math.min(1, w);
    const to = (obj, key, target, speed = 16) => { obj[key] = lerp(obj[key], target, Math.min(1, dt * speed)); };

    this.walkPhase += dt * (4.6 + w * 5.4 + run * 1.6);
    const ph = this.walkPhase;
    const s1 = Math.sin(ph), c1 = Math.cos(ph), s2 = Math.sin(ph * 2);
    const breathe = Math.sin(t * (this.inCombat ? 2.6 : 1.5)) * (this.inCombat ? 0.006 : 0.011);

    // 몸을 돌릴 때의 관성 기울기
    let dyaw = this.heroYaw - (this._prevHeroYaw === undefined ? this.heroYaw : this._prevHeroYaw);
    dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw));
    this._prevHeroYaw = this.heroYaw;
    const turnTarget = clamp((dt > 0 ? dyaw / dt : 0) * 0.045, -0.28, 0.28);
    this._turn = lerp(this._turn || 0, turnTarget, Math.min(1, dt * 7));

    const legPhase = Math.min(1, w * 1.25);
    const stride = 0.66 + run * 0.3;
    // 다리 — 앞으로 내디딜 때 무릎을 펴고, 뒤로 밀 때 접는다
    to(p.legL.rotation, 'x', -s1 * stride * legPhase - run * 0.05, 18);
    to(p.legR.rotation, 'x', s1 * stride * legPhase - run * 0.05, 18);
    to(p.legL.rotation, 'z', -0.035 - run * 0.02, 12);
    to(p.legR.rotation, 'z', 0.035 + run * 0.02, 12);
    to(p.shinL.rotation, 'x', Math.max(0, -s1) * (0.9 + run * 0.5) * legPhase + 0.05 * legPhase, 22);
    to(p.shinR.rotation, 'x', Math.max(0, s1) * (0.9 + run * 0.5) * legPhase + 0.05 * legPhase, 22);
    to(p.legL.rotation, 'y', -0.03 * idle, 8);
    to(p.legR.rotation, 'y', 0.03 * idle, 8);

    // 팔 — 반대쪽 다리와 엇갈리게, 팔꿈치도 함께
    to(p.armL.rotation, 'x', s1 * (0.52 + run * 0.25) * legPhase - 0.05 - idle * 0.03, 16);
    to(p.armL.rotation, 'z', 0.09 + w * 0.06 + idle * Math.sin(t * 1.3) * 0.01, 10);
    to(p.armL.rotation, 'y', -0.06 - w * 0.04, 10);
    to(p.foreArmL.rotation, 'x', -0.28 - 0.26 * w - Math.max(0, -s1) * 0.2 * legPhase, 16);
    to(p.armR.rotation, 'x', -s1 * (0.24 + run * 0.14) * legPhase - 0.14, 14);
    to(p.armR.rotation, 'z', 0.06 + Math.sin(t * 1.4) * 0.015, 10);
    to(p.armR.rotation, 'y', 0.05, 10);
    to(p.foreArmR.rotation, 'x', -0.32 - 0.18 * w, 14);

    // 몸통 · 허리 · 머리
    to(p.torso.rotation, 'y', -s1 * 0.15 * legPhase + this._turn * 0.4, 14);
    to(p.torso.rotation, 'x', (0.025 + run * 0.13) * legPhase, 12);
    to(p.torso.rotation, 'z', s2 * 0.028 * legPhase, 12);
    to(p.body.rotation, 'y', s1 * 0.05 * w, 12);
    to(p.body.rotation, 'x', run * 0.05, 10);
    to(p.body.rotation, 'z', -this._turn * 0.55, 10);
    to(p.head.rotation, 'y', -s1 * 0.045 * w - this._turn * 0.3 + idle * Math.sin(t * 0.5) * 0.09, 10);
    to(p.head.rotation, 'x', -0.02 - w * 0.04 + idle * Math.sin(t * 0.7) * 0.02, 10);
    to(p.hips.rotation, 'z', s1 * 0.03 * w, 10);

    // 망토 — 마디별로 시차를 두고 흔들린다
    const swish = 0.08 + w * 0.2 + run * 0.14;
    to(p.cape.rotation, 'x', swish + Math.sin(t * 3.4) * (0.03 + w * 0.05), 10);
    to(p.cape.rotation, 'z', Math.sin(t * 1.7) * 0.03 + this._turn * 1.1, 8);
    to(p.cape2.rotation, 'x', 0.02 + w * 0.13 + Math.sin(t * 3.4 - 0.7) * (0.04 + w * 0.07), 9);
    to(p.cape2.rotation, 'z', Math.sin(t * 1.5 - 0.4) * 0.05 + this._turn * 0.8, 7);
    to(p.cape3.rotation, 'x', 0.01 + w * 0.1 + Math.sin(t * 3.4 - 1.4) * (0.05 + w * 0.09), 8);
    to(p.cape3.rotation, 'z', Math.sin(t * 1.3 - 0.8) * 0.07 + this._turn * 0.6, 6);

    // 걷기 · 달리기 상하 진동
    p.body.position.y = Math.abs(c1) * 0.055 * w + breathe * idle;
    p.body.position.z = lerp(p.body.position.z, 0, Math.min(1, dt * 12));

    // ── 3연타: 가로 → 대각 → 내려찍기 ─────────────────
    if (this.attackAnim > 0) {
      const k = Math.min(1, 1 - this.attackAnim / this.attackDur);
      const idx = this.attackStage || 0;
      const wind = Math.min(1, k / 0.3);
      const snap = Math.min(1, Math.max(0, (k - 0.24) / 0.34));
      const settle = Math.min(1, Math.max(0, (k - 0.58) / 0.42));
      const e = Math.sin(Math.min(1, k * 1.05) * Math.PI);
      const ease = 1 - Math.pow(1 - snap, 3);
      const back = ease * (1 - settle * 0.55);
      const aR = p.armR.rotation, tR = p.torso.rotation, fR = p.foreArmR.rotation;
      if (idx === 0) {
        // 오른쪽 위 → 왼쪽 아래 가로 베기
        aR.x = -0.5 - wind * 1.15 + ease * 2.15;
        aR.z = -0.5 + wind * 0.35 + ease * 1.35;
        aR.y = -0.55 + ease * 1.05;
        fR.x = -0.5 - wind * 0.55 + ease * 0.25;
        tR.y = -0.38 * wind + 0.85 * back;
        tR.z = -0.12 * wind + 0.16 * back;
        p.armL.rotation.x = -0.2 - e * 0.55;
        p.armL.rotation.z = 0.2 + e * 0.3;
        p.body.rotation.y = -0.14 * wind + 0.3 * back;
        p.legL.rotation.x = -0.18 * e;
        p.legR.rotation.x = 0.22 * e;
      } else if (idx === 1) {
        // 왼쪽 아래 → 오른쪽 위로 올려 베기
        aR.x = -1.5 + wind * 1.25 - ease * 0.55;
        aR.z = 0.55 - wind * 1.1 + ease * 0.35;
        aR.y = 0.35 - ease * 0.9;
        fR.x = -0.65 + ease * 0.5;
        tR.y = 0.28 * wind - 0.95 * back;
        tR.z = 0.12 * wind - 0.2 * back;
        p.armL.rotation.x = -0.35 - wind * 0.5 + ease * 0.4;
        p.body.rotation.y = 0.12 * wind - 0.26 * back;
        p.body.rotation.z = -0.06 * e;
        p.legL.rotation.x = 0.2 * e;
        p.legR.rotation.x = -0.24 * e;
      } else {
        // 머리 위 → 정면 내려찍기
        aR.x = -3.05 * wind + Math.pow(ease, 1.4) * 3.3;
        aR.z = -0.1;
        aR.y = 0;
        fR.x = -0.3 - wind * 0.5 + ease * 0.55;
        tR.x = -0.22 * wind + ease * 0.5;
        tR.y = -ease * 0.12;
        p.armL.rotation.x = -0.95 * wind + ease * 0.65;
        p.armL.rotation.z = 0.3 * wind;
        p.body.rotation.x = -0.1 * wind + ease * 0.3;
        p.body.position.y -= ease * 0.12;
        p.body.position.z = 0.18 * Math.sin(k * Math.PI);
        p.legL.rotation.x = 0.34 * e;
        p.legR.rotation.x = -0.38 * e;
        p.shinL.rotation.x = 0.3 * e;
        p.shinR.rotation.x = 0.22 * e;
        p.cape.rotation.x = swish + wind * 0.25;
      }
      // 칼끝 궤적
      this.hero.updateMatrixWorld(true);
      const tipV = _v1.set(0, this.weaponDef.len + 0.36, 0);
      const baseV = _v2.set(0, 0.42, 0);
      p.weapon.localToWorld(tipV);
      p.weapon.localToWorld(baseV);
      this.fx.trail.push(baseV, tipV, 0.5 + 0.5 * e);
      // 공격할 때 앞으로 반보 내딛는다 (무게감)
      p.body.position.z = Math.max(p.body.position.z, 0.2 * e);
    }

    // ── 스킬 시전 자세 ──────────────────────────────
    if (this.castT > 0) {
      this.castT = Math.max(0, this.castT - dt);
      const c = Math.min(1, this.castT / 0.42);
      const rise = Math.sin(c * Math.PI);
      p.armL.rotation.x = -1.1 - rise * 0.9;
      p.armL.rotation.z = 0.5 + rise * 0.5;
      p.foreArmL.rotation.x = -0.5 - rise * 0.6;
      p.armR.rotation.x = -0.6 - rise * 0.4;
      p.torso.rotation.x = -0.1 - rise * 0.12;
      p.head.rotation.x = -0.1 - rise * 0.15;
      p.cape.rotation.x = swish + rise * 0.3;
    }

    // ── 대시 ───────────────────────────────────────
    if (this.dashT > 0) {
      const d = Math.min(1, this.dashT / this.dashConfig.dur);
      p.body.rotation.x = 0.5 * d;
      p.body.position.y -= 0.1 * d;
      p.armL.rotation.x = 1.0 * d;
      p.armR.rotation.x = 0.85 * d;
      p.armR.rotation.z = -0.3 * d;
      p.foreArmR.rotation.x = -0.15;
      p.legL.rotation.x = 0.8 * d;
      p.legR.rotation.x = -0.7 * d;
      p.shinL.rotation.x = 0.9 * d;
      p.shinR.rotation.x = 0.5 * d;
      p.cape.rotation.x = 0.12 + d * 0.55;
      p.cape2.rotation.x = 0.06 + d * 0.35;
      p.cape3.rotation.x = 0.03 + d * 0.25;
    }

    // ── 피격 ───────────────────────────────────────
    if (this.hurtT > 0) {
      const h = this.hurtT / 0.3;
      p.body.rotation.z = Math.sin(this.hurtT * 42) * 0.1 * h;
      p.torso.rotation.x = 0.18 * h;
      p.head.rotation.x = 0.22 * h;
      p.armL.rotation.x = 0.3 * h;
      p.armR.rotation.x = 0.25 * h;
    }

    // ── 쓰러짐 ─────────────────────────────────────
    if (this.heroDown > 0) {
      this.heroDown = Math.max(0, this.heroDown - dt);
      const fall = 1 - this.heroDown / 0.7;
      this.hero.rotation.z = Math.min(1.45, fall * 2.2);
      p.body.position.y = -Math.min(0.75, fall * 1.1);
      p.legL.rotation.x = 0.5 * fall;
      p.legR.rotation.x = -0.35 * fall;
      p.armL.rotation.z = 0.5 * fall;
      p.armR.rotation.z = -0.4 * fall;
    } else if (this.hero.rotation.z !== 0) {
      this.hero.rotation.z = lerp(this.hero.rotation.z, 0, Math.min(1, dt * 8));
      p.body.position.y = lerp(p.body.position.y, 0, Math.min(1, dt * 8));
    }
  }

  lerpAngle(a, b, t) {
    let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return a + d * t;
  }

  /* ── 몬스터 ───────────────────────────── */
  updateMonsters(dt) {
    const p = this.hero.position;
    this.inCombat = false;
    for (const m of this.monsters) {
      const mesh = m.mesh;
      if (m.dead) {
        m.deadT += dt;
        mesh.rotation.z = lerp(mesh.rotation.z, 1.5, Math.min(1, dt * 7));
        mesh.position.y = lerp(mesh.position.y, -0.15, Math.min(1, dt * 5));
        mesh.scale.multiplyScalar(1 - dt * 1.6);
        if (m.deadT > 0.9) {
          this.zoneGroup.remove(mesh);
          m.dead = true;
        }
        if (m.respawnT !== undefined) {
          m.respawnT -= dt;
          if (m.respawnT <= 0) {
            const a = Math.random() * Math.PI * 2, r = rand(2, 9);
            mesh.position.set(m.anchor.x + Math.cos(a) * r, m.def.fly ? 2.2 : 0, m.anchor.z + Math.sin(a) * r);
            mesh.scale.setScalar(m.def.scale || 1);
            mesh.rotation.z = 0;
            m.hp = m.maxHp;
            m.dead = false;
            m.deadT = 0;
            m.state = 'idle';
            m.anchor.copy(mesh.position);
            this.zoneGroup.add(mesh);
          }
        }
        continue;
      }
      m.hitT = Math.max(0, m.hitT - dt);
      if (m.hurtByPlayerT > 0) m.hurtByPlayerT -= dt;
      if (m.slowT > 0) m.slowT -= dt;
      if (m.bleedT > 0) {
        m.bleedT -= dt;
        m.bleedTick = (m.bleedTick || 0) - dt;
        if (m.bleedTick <= 0) {
          m.bleedTick = 1;
          this.damageMonster(m, Math.max(3, this.atk * 0.12), { silent: true, color: 0xff6a7a });
        }
        if (m.dead) continue;
      }
      const dx = p.x - mesh.position.x, dz = p.z - mesh.position.z;
      const dist = Math.hypot(dx, dz);
      m.bob += dt * 3;
      const parts = mesh.userData.parts || {};
      const baseY = m.def.fly ? 2.2 + Math.sin(m.bob) * 0.3 : Math.abs(Math.sin(m.bob)) * 0.06;

      if (dist < 14 && dist > 0.1) {
        this.inCombat = true;
        m.state = 'chase';
        const sp = (m.def.speed || 2) * 1.08 * (m.slowT > 0 ? 0.45 : 1);
        const stop = m.def.ranged ? 9 : 1.35 * (m.def.scale || 1);
        if (dist > stop) {
          mesh.position.x += (dx / dist) * sp * dt;
          mesh.position.z += (dz / dist) * sp * dt;
          m.yaw = this.lerpAngle(m.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
        }
        if (m.def.ranged) {
          m.shootCd -= dt;
          if (m.shootCd <= 0 && dist < 16) {
            m.shootCd = rand(1.9, 2.9);
            this.shootAtPlayer(mesh.position, m.def.atk * 0.8, m.def.type === 'snowman' ? 0xbfe9ff : 0xff7a3a);
          }
        } else {
          m.attackCd -= dt;
          if (dist < 2.0 + (m.def.scale || 1) * 0.4 && m.attackCd <= 0) {
            m.attackCd = rand(1.45, 2.25);
            m.windup = 0.35;
            m.attackAnim = 0.4;
          }
          if (m.windup > 0) {
            m.windup -= dt;
            if (m.windup <= 0 && dist < 2.6 + (m.def.scale || 1) * 0.4) {
              this.hurtPlayer((m.def.atk || 5) * rand(0.85, 1.15), mesh.position, m.def);
            }
          }
        }
      } else {
        m.state = 'idle';
        m.wanderT -= dt;
        if (m.wanderT <= 0) {
          m.wanderT = rand(2.5, 5);
          m.wanderDir = rand(0, Math.PI * 2);
        }
        const wd = 0.5 * dt;
        const nx = mesh.position.x + Math.cos(m.wanderDir) * wd;
        const nz = mesh.position.z + Math.sin(m.wanderDir) * wd;
        if (Math.hypot(nx - m.anchor.x, nz - m.anchor.z) < 5) {
          mesh.position.x = nx;
          mesh.position.z = nz;
        }
        m.yaw = this.lerpAngle(m.yaw, m.wanderDir, Math.min(1, dt * 3));
      }
      mesh.rotation.y = m.yaw;
      if (m.def.fly) {
        mesh.position.y = baseY;
      } else {
        mesh.position.y += (baseY - mesh.position.y) * Math.min(1, dt * 10);
      }
      if (m.hitT > 0) {
        const k = m.hitT / 0.18;
        mesh.position.x += Math.sin(m.hitT * 90) * 0.012 * k;
      }
      // 피격 넉백 — 밀려나고 곧 다시 다가온다
      if (m.knockT > 0) {
        m.knockT = Math.max(0, m.knockT - dt);
        const kn = m.knockT / 0.26;
        const kb = (m === this.boss ? 1.8 : 4.2) * kn * dt;
        mesh.position.x += m.knockX * kb;
        mesh.position.z += m.knockZ * kb;
      }
      // 숨쉬기 · 슬라임 흔들림
      if (parts.body && m.flinch <= 0) {
        parts.body.scale.y = 1 + Math.sin(m.bob * 1.4) * 0.012;
      }
      if (parts.jelly) {
        const sq = Math.sin(m.bob * 2.6);
        parts.jelly.scale.set(1 + sq * 0.035, 1 - sq * 0.05, 1 + sq * 0.035);
      }
      // 피격 경직 — 맞은 순간 몸이 젖혀지고 머리가 튕긴다
      if (m.flinch > 0) {
        m.flinch = Math.max(0, m.flinch - dt);
        const f = m.flinch / 0.26;
        if (parts.body) {
          parts.body.rotation.x = -0.3 * f;
          parts.body.rotation.z = Math.sin(this.time * 60) * 0.05 * f;
        }
        if (parts.head) parts.head.rotation.x = -0.28 * f;
        mesh.position.y += 0.05 * f;
      } else if (parts.body) {
        parts.body.rotation.x = lerp(parts.body.rotation.x, 0, Math.min(1, dt * 8));
        parts.body.rotation.z = Math.sin(m.bob * 1.6) * 0.06;
      }
      const chase = m.state === 'chase';
      m.walkPh = (m.walkPh || 0) + dt * (chase ? (m.def.speed || 2) * 2.6 : 1.6);
      const sw = Math.sin(m.walkPh) * (chase ? 0.46 : 0.12);
      if (parts.legL) parts.legL.rotation.x = sw;
      if (parts.legR) parts.legR.rotation.x = -sw;
      if (parts.armL) parts.armL.rotation.x = -sw * 0.8;
      if (m.attackAnim > 0) {
        const k = 1 - m.attackAnim / 0.4;
        if (parts.armR) {
          if (k < 0.32) {
            // 예비동작 — 팔을 뒤로 크게 젖힌다
            const w = k / 0.32;
            parts.armR.rotation.x = -0.3 - w * 1.9;
            parts.armR.rotation.z = 0.1 + w * 0.45;
            if (parts.body) parts.body.rotation.y = w * 0.25;
          } else {
            const sweep = Math.sin(((k - 0.32) / 0.68) * Math.PI);
            parts.armR.rotation.x = -2.2 + sweep * 2.9;
            parts.armR.rotation.z = 0.55 - sweep * 0.7;
            if (parts.body) parts.body.rotation.y = 0.25 * (1 - sweep);
          }
        }
        if (parts.head) parts.head.rotation.x = 0.12;
      } else {
        if (parts.armR) {
          parts.armR.rotation.x = sw * 0.5 + 0.05;
          parts.armR.rotation.z = 0.04;
        }
        if (parts.head) parts.head.rotation.x = lerp(parts.head.rotation.x, 0, Math.min(1, dt * 8));
      }
      if (parts.wingL) {
        parts.wingL.rotation.z = Math.sin(this.time * 14) * 0.5;
        parts.wingR.rotation.z = -Math.sin(this.time * 14) * 0.5;
      }
      if (m.attackAnim > 0) {
        m.attackAnim -= dt;
        mesh.position.y += Math.sin(m.attackAnim * 20) * 0.02;
      }
    }

    // 광석 재생
    for (const ore of this.oreNodes) {
      if (ore.mined) {
        ore.respawnT -= dt;
        if (ore.respawnT <= 0) {
          ore.mined = false;
          if (ore.mesh) ore.mesh.visible = true;
        }
      }
    }
  }

  shootAtPlayer(from, dmg, color) {
    const geo = new THREE.SphereGeometry(0.22, 8, 6);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(from.x, 1.5, from.z);
    this.scene.add(mesh);
    const target = this.hero.position.clone().setY(1.2);
    const dir = target.sub(mesh.position).normalize();
    this.projectiles.push({ mesh, dir, speed: 16, dmg, t: 0 });
  }

  updateProjectiles(dt) {
    const p = this.hero.position;
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.t += dt;
      pr.mesh.position.addScaledVector(pr.dir, pr.speed * dt);
      const d = Math.hypot(pr.mesh.position.x - p.x, pr.mesh.position.z - p.z);
      if (d < 1.1 && Math.abs(pr.mesh.position.y - 1.2) < 1.6) {
        this.hurtPlayer(pr.dmg, pr.mesh.position);
        this.fx.burst(pr.mesh.position, 0xffd0a0, 8, 3);
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      } else if (pr.t > 2.2) {
        this.scene.remove(pr.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  /* ── 보스 ─────────────────────────────── */
  updateBoss(dt) {
    const b = this.boss;
    if (!b) return;
    if (b.dead) {
      b.deadT += dt;
      b.mesh.rotation.z = lerp(b.mesh.rotation.z, 1.4, Math.min(1, dt * 3));
      b.mesh.position.y = lerp(b.mesh.position.y, -0.5, Math.min(1, dt * 1.6));
      if (b.deadT > 2.2) this.ui.hideBossBar();
      if (b.respawnT > 0) {
        b.respawnT -= dt;
        if (b.respawnT <= 0) this.respawnBoss();
      }
      return;
    }
    const p = this.hero.position;
    const mesh = b.mesh;
    const dx = p.x - mesh.position.x, dz = p.z - mesh.position.z;
    const dist = Math.hypot(dx, dz);
    b.hitT = Math.max(0, b.hitT - dt);
    if (b.slowT > 0) b.slowT -= dt;
    if (b.bleedT > 0) {
      b.bleedT -= dt;
      b.bleedTick = (b.bleedTick || 0) - dt;
      if (b.bleedTick <= 0) {
        b.bleedTick = 1;
        this.damageMonster(b, Math.max(5, this.atk * 0.1), { silent: true, color: 0xff6a7a });
        if (b.dead) return;
      }
    }

    // 겨울성의 수호신: 8초 주기로 3초간 노란색 = 딜 타임
    if (b.mechanic === 'winterGuardian') {
      b.cycleT += dt;
      const cycle = 9;
      if (b.cycleT > cycle) b.cycleT = 0;
      const yellow = b.cycleT > 6;
      if (yellow !== b.yellow) {
        b.yellow = yellow;
        this.setGuardianColor(b, yellow);
        if (yellow) {
          this.ui.toast('큐브가 노란색으로 변했어요! 지금 공격! 🌟', 'good', 1800);
          audio.sfx('quest');
        }
      }
    }
    if (b.gmT > 0) {
      b.gmT -= dt;
      if (b.gmT <= 0) this.resolveGwangmyeong(b);
    }

    if (dist < 30) {
      this.inCombat = true;
      this.ui.showBossBar(b);
      b.yaw = this.lerpAngle(b.yaw, Math.atan2(dx, dz), Math.min(1, dt * 4));
      mesh.rotation.y = b.yaw;
      mesh.position.y = Math.sin(this.time * 2) * 0.03;

      if (b.mechanic === 'winterGuardian' && b.yellow) {
        // 노란색 동안은 공격하지 않는다 (딜 타임)
      } else if (dist > 3.2 && !b.casting) {
        const sp = (b.def.scale > 1.7 ? 2.4 : 3.2) * (b.slowT > 0 ? 0.5 : 1);
        mesh.position.x += (dx / dist) * sp * dt;
        mesh.position.z += (dz / dist) * sp * dt;
      }

      b.phase = b.hp / b.maxHp < 0.5 ? 2 : 1;
      b.patternT -= dt;
      if (b.patternT <= 0 && !b.casting && b.gmT <= 0) {
        b.patternT = b.phase === 2 ? rand(2.6, 3.6) : rand(3.4, 4.6);
        this.bossPattern(b, dist);
      }
      b.attackCd -= dt;
      if (dist < 3.4 && b.attackCd <= 0 && !b.casting && !(b.mechanic === 'winterGuardian' && b.yellow)) {
        b.attackCd = rand(2.2, 3.2);
        this.bossMelee(b);
      }
    } else {
      this.ui.hideBossBar();
      b.patternT = Math.max(b.patternT, 2);
    }
  }

  setGuardianColor(b, yellow) {
    const parts = b.mesh.userData.parts || {};
    b.mesh.traverse((o) => {
      if (o.isMesh && o.material && o.material.color) {
        if (!o.userData._c) o.userData._c = o.material.color.getHex();
        o.material.color.setHex(yellow ? 0xffe45a : o.userData._c);
        if (o.material.emissive) {
          if (!o.userData._e) o.userData._e = o.material.emissive.getHex();
          o.material.emissive.setHex(yellow ? 0xffc000 : o.userData._e);
        }
      }
    });
    if (parts.core) parts.core.scale.setScalar(yellow ? 1.6 : 1);
  }

  bossMelee(b) {
    const p = this.hero.position;
    const dx = p.x - b.mesh.position.x, dz = p.z - b.mesh.position.z;
    if (Math.hypot(dx, dz) > 4.2) return;
    this.fx.slash(b.mesh.position, b.yaw, 0xffb7cd, 3.6, 120, 0.3);
    this.hurtPlayer(b.def.atk * 0.4, b.mesh.position, b.def);
  }

  bossPattern(b, dist) {
    const mech = b.mechanic;
    const p = this.hero.position.clone();
    const dir = new THREE.Vector3(p.x - b.mesh.position.x, 0, p.z - b.mesh.position.z).normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    audio.sfx('boss');

    const circleAt = (pos, radius, dur, color, power, after) => {
      this.telegraphCircle(pos, radius, dur, color, () => {
        const d = Math.hypot(this.hero.position.x - pos.x, this.hero.position.z - pos.z);
        if (d < radius) this.hurtPlayer(b.def.atk * power, pos, b.def);
        this.fx.shockwave(pos, color, radius * 1.1, 0.6);
        this.shake = 0.5;
        if (after) after();
      });
    };
    const lineAt = (center, yaw2, len, width, dur, color, power, onHit) => {
      this.telegraphRect(center, yaw2, len, width, dur, color, () => {
        if (this.playerInRect(p, center, yaw2, len, width)) this.hurtPlayer(b.def.atk * power, b.mesh.position, b.def);
        this.fx.beam(new THREE.Vector3(b.mesh.position.x, 0, b.mesh.position.z), center.clone().addScaledVector(dir, len / 2), color, 1.4, 0.35);
        this.shake = 0.5;
        if (onHit) onHit();
      });
    };

    if (mech === 'armorGoblin') {
      const pickPat = Math.random();
      if (pickPat < 0.55) {
        // 빨간 장판 내려찍기
        circleAt(p, 4.2, 1.15, 0xff5a4a, 1.5, () => {
          this.fx.burst(p.clone().setY(1), 0xffb27f, 16, 5);
        });
        b.casting = true;
        setTimeout(() => { b.casting = false; }, 1500);
      } else {
        const len = Math.hypot(p.x - b.mesh.position.x, p.z - b.mesh.position.z) + 6;
        const center = new THREE.Vector3((b.mesh.position.x + p.x) / 2, 0, (b.mesh.position.z + p.z) / 2);
        lineAt(center, yaw, len, 3.2, 1.0, 0xff7a4a, 1.2, () => {
          b.mesh.position.set(p.x - dir.x * 2, 0, p.z - dir.z * 2);
        });
        b.casting = true;
        setTimeout(() => { b.casting = false; }, 1350);
      }
      if (b.phase === 2 && !b.summoned) {
        b.summoned = true;
        const gz = ZONE_BY_ID.goblin;
        for (let i = 0; i < 2; i++) {
          const gdef = { type: 'goblin', name: '고블린 졸개', lv: 4, hp: 90, atk: 10, speed: 2.2, exp: 15, gold: 10, drops: [['goblinBlood', 0.5]], scale: 0.9 };
          this.addMonster(gdef, gz, b.mesh.position.x + rand(-4, 4), b.mesh.position.z + rand(-4, 4));
        }
        this.ui.toast('갑옷 고블린이 졸개를 불러냈어요!', 'warn', 2000);
      }
    } else if (mech === 'bloodSamurai') {
      const roll = Math.random();
      if (roll < 0.55) {
        // 일섬: 연속 3회 돌진 선
        b.casting = true;
        for (let i = 0; i < 3; i++) {
          setTimeout(() => {
            if (b.dead || !this.boss) return;
            const pp = this.hero.position.clone();
            const d2 = new THREE.Vector3(pp.x - b.mesh.position.x, 0, pp.z - b.mesh.position.z).normalize();
            const y2 = Math.atan2(d2.x, d2.z);
            const len = Math.hypot(pp.x - b.mesh.position.x, pp.z - b.mesh.position.z) + 8;
            const center = new THREE.Vector3(b.mesh.position.x + d2.x * len / 2, 0, b.mesh.position.z + d2.z * len / 2);
            this.telegraphRect(center, y2, len, 2.8, 0.65, 0xff8fa8, () => {
              b.mesh.position.set(pp.x - d2.x * 2, 0, pp.z - d2.z * 2);
              if (this.playerInRect(this.hero.position, center, y2, len, 2.8)) this.hurtPlayer(b.def.atk * 2.4, b.mesh.position, b.def);
              this.fx.slash(b.mesh.position, y2, 0xffc2d8, 5, 160, 0.3);
              this.fx.petalBurst(b.mesh.position.clone().setY(1.4), 0xffa9bd, 22);
              this.shake = 0.7;
            });
            this.ui.toast('일섬! 대시로 피하세요 ⚡', 'warn', 900);
            audio.sfx('dash');
          }, i * 850);
        }
        setTimeout(() => { b.casting = false; }, 2700);
      } else {
        // 선혈 슬래쉬: 시전 중 딜 타임
        b.casting = true;
        b.vulnerable = 1.7;
        this.telegraphCone(b.mesh.position.clone(), yaw, 8, 160, 2.4, 0xff8fa8, () => {
          const pa = this.hero.position;
          const dd = Math.hypot(pa.x - b.mesh.position.x, pa.z - b.mesh.position.z);
          const aa = Math.atan2(pa.x - b.mesh.position.x, pa.z - b.mesh.position.z);
          if (dd < 8 && Math.abs(this.angDiff(aa, yaw)) < (160 * Math.PI / 180) / 2) {
            this.hurtPlayer(b.def.atk * 1.3, b.mesh.position, b.def);
            this.applyDebuff('bleed', 6, b.def.atk * 0.25);
          }
          for (let i = 0; i < 7; i++) {
            setTimeout(() => {
              if (this.boss) this.fx.slash(this.hero.position.clone(), yaw + R(-0.5, 0.5), 0xff8fa8, 6, 120, 0.2);
            }, i * 80);
          }
        });
        this.ui.toast('선혈 슬래쉬 — 지금이 딜 타임! 🌸', 'good', 2200);
        setTimeout(() => { b.casting = false; b.vulnerable = 1; }, 2600);
      }
    } else if (mech === 'titan') {
      const roll = Math.random();
      if (roll < 0.45) {
        circleAt(p, 4.6, 1.25, 0x9fd8ff, 1.6);
        b.casting = true;
        setTimeout(() => { b.casting = false; }, 1600);
      } else if (roll < 0.78) {
        // 순간이동 후 발밑 장판
        b.mesh.position.set(p.x + rand(-2, 2), 0, p.z + rand(-2, 2));
        this.fx.burst(b.mesh.position.clone().setY(1.6), 0xbfe9ff, 20, 5);
        circleAt(p, 4.0, 0.9, 0xbfe9ff, 1.4);
        b.casting = true;
        setTimeout(() => { b.casting = false; }, 1300);
      } else {
        const len = Math.hypot(p.x - b.mesh.position.x, p.z - b.mesh.position.z) + 6;
        const center = new THREE.Vector3((b.mesh.position.x + p.x) / 2, 0, (b.mesh.position.z + p.z) / 2);
        lineAt(center, yaw, len, 3.0, 1.0, 0x9fd8ff, 1.3, () => {
          b.mesh.position.set(p.x - dir.x * 1.5, 0, p.z - dir.z * 1.5);
        });
        b.casting = true;
        setTimeout(() => { b.casting = false; }, 1350);
      }
    } else if (mech === 'incarnation') {
      const roll = Math.random();
      if (roll < 0.3) {
        // 광명: 뒤를 돌아보지 않으면 즉사급
        b.casting = true;
        b.gmT = 2.6;
        this.ui.gwangmyeong(true);
        audio.sfx('boss');
        setTimeout(() => { b.casting = false; }, 2800);
      } else if (roll < 0.7) {
        // 파괴광선: 하늘에서 내리꽂히는 원통
        b.casting = true;
        for (let i = 0; i < 3; i++) {
          const spot = this.hero.position.clone().add(new THREE.Vector3(rand(-6, 6), 0, rand(-6, 6)));
          this.pillarAt(spot, 1.6, 1.3, 0xfff0a8, b.def.atk * 1.4);
        }
        setTimeout(() => { b.casting = false; }, 1800);
      } else {
        const len = 20, width = 2.6;
        const center = new THREE.Vector3(b.mesh.position.x + dir.x * len / 2, 0, b.mesh.position.z + dir.z * len / 2);
        lineAt(center, yaw, len, width, 1.2, 0xfff0a8, 1.5);
        b.casting = true;
        setTimeout(() => { b.casting = false; }, 1600);
      }
    } else if (mech === 'winterGuardian') {
      const roll = Math.random();
      if (roll < 0.5) {
        circleAt(p, 5.0, 1.2, 0xfff0a0, 1.7);
      } else {
        for (let i = 0; i < 3; i++) {
          const spot = this.hero.position.clone().add(new THREE.Vector3(rand(-7, 7), 0, rand(-7, 7)));
          circleAt(spot, 3.0, 1.0 + i * 0.15, 0xbfe9ff, 1.3);
        }
      }
      b.casting = true;
      setTimeout(() => { b.casting = false; }, 1500);
    } else if (mech === 'abyssGuardian') {
      const roll = Math.random();
      if (roll < 0.45) {
        const len = Math.hypot(p.x - b.mesh.position.x, p.z - b.mesh.position.z) + 6;
        const center = new THREE.Vector3((b.mesh.position.x + p.x) / 2, 0, (b.mesh.position.z + p.z) / 2);
        lineAt(center, yaw, len, 3.4, 0.95, 0xff5a3a, 1.5, () => {
          b.mesh.position.set(p.x - dir.x * 1.5, 0, p.z - dir.z * 1.5);
        });
      } else if (b.phase === 2) {
        // 용암 각성: 발밑 연속 장판
        for (let i = 0; i < 4; i++) {
          const spot = this.hero.position.clone().add(new THREE.Vector3(rand(-8, 8), 0, rand(-8, 8)));
          this.telegraphCircle(spot, 3.4, 1.0 + i * 0.2, 0xff5a3a, () => {
            if (Math.hypot(this.hero.position.x - spot.x, this.hero.position.z - spot.z) < 3.4) this.hurtPlayer(b.def.atk * 1.1, spot, b.def);
          });
        }
        this.ui.toast('나락화 수호자가 용암으로 각성했습니다!', 'warn', 1800);
      } else {
        circleAt(p, 4.4, 1.1, 0xff5a3a, 1.5);
      }
      b.casting = true;
      setTimeout(() => { b.casting = false; }, 1600);
    } else {
      circleAt(p, 4.0, 1.2, 0x9fd8ff, 1.4);
      b.casting = true;
      setTimeout(() => { b.casting = false; }, 1500);
    }
  }

  resolveGwangmyeong(b) {
    this.ui.gwangmyeong(false);
    const toBoss = new THREE.Vector3(b.mesh.position.x - this.hero.position.x, 0, b.mesh.position.z - this.hero.position.z).normalize();
    const camFwd = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
    const dot = camFwd.dot(toBoss);
    const looking = dot > 0.15;
    this._gmDebug = { camYaw: this.cameraYaw, camFwd: camFwd.toArray(), toBoss: toBoss.toArray(), dot, looking };
    this.fx.burst(this.hero.position.clone().setY(1.6), 0xfff6c0, 40, 8);
    if (looking) {
      this.state.hp = Math.max(0, this.state.hp - 2000);
      this.fx.damage(this.hero.position.clone().setY(2.4), 2000, 'player');
      this.ui.toast('광명을 정면으로 맞았습니다! 뒤를 돌아봐야 했어요 ☀️', 'warn', 3000);
      this.shake = 1.2;
      this.ui.updateBars();
      if (this.state.hp <= 0) this.onDeath();
    } else {
      this.state.hp = Math.max(0, this.state.hp - 100);
      this.fx.damage(this.hero.position.clone().setY(2.4), 100, 'player');
      this.ui.toast('뒤를 돌아봤다! 광명 피해가 100으로 줄었어요 ✅', 'good', 2200);
      this.ui.updateBars();
      if (this.state.hp <= 0) this.onDeath();
    }
  }

  pillarAt(pos, radius, dur, color, power) {
    const geo = new THREE.CylinderGeometry(radius, radius, 22, 16, 1, true);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(pos.x, 11, pos.z);
    this.scene.add(mesh);
    const ring = new THREE.Mesh(new THREE.CircleGeometry(radius, 20), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(pos.x, 0.07, pos.z);
    this.scene.add(ring);
    this.pillars.push({ mesh, ring, t: 0, dur, pos, radius, power, color });
  }

  updateFields(dt) {
    // 광선 기둥
    for (let i = this.pillars.length - 1; i >= 0; i--) {
      const f = this.pillars[i];
      f.t += dt;
      const k = f.t / f.dur;
      f.mesh.material.opacity = 0.18 + (1 - k) * 0.3;
      f.mesh.scale.set(1 + k * 0.2, 1, 1 + k * 0.2);
      if (f.t >= f.dur) {
        if (Math.hypot(this.hero.position.x - f.pos.x, this.hero.position.z - f.pos.z) < f.radius) {
          this.hurtPlayer(f.power, f.pos, this.boss ? this.boss.def : null);
        }
        this.fx.burst(f.pos.clone().setY(1), f.color, 20, 6);
        this.scene.remove(f.mesh); this.scene.remove(f.ring);
        f.mesh.geometry.dispose(); f.mesh.material.dispose();
        f.ring.geometry.dispose(); f.ring.material.dispose();
        this.pillars.splice(i, 1);
      }
    }
    // 지속 장판
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      f.t += dt;
      f.tickT -= dt;
      f.mesh.material.opacity = 0.3 + Math.sin(f.t * 6) * 0.08;
      f.mesh.rotation.z += dt * 0.4;
      if (f.tickT <= 0) {
        f.tickT = f.dur / f.ticks;
        this.damageInRadius(f.pos, f.radius, f.power, { color: 0xffb27f, kind: 'skill' });
        this.fx.ring(f.pos, 0xffc2a0, f.radius * 0.9, 0.5, 0.4);
      }
      if (f.t >= f.dur) {
        this.scene.remove(f.mesh);
        f.mesh.geometry.dispose();
        f.mesh.material.dispose();
        this.fields.splice(i, 1);
      }
    }
  }

  /* ── 예고 장판 ─────────────────────────── */
  telegraphCircle(pos, radius, dur, color, onDone) {
    const geo = new THREE.RingGeometry(radius * 0.92, radius, 36);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(geo, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(pos.x, 0.08, pos.z);
    const fillGeo = new THREE.CircleGeometry(radius, 36);
    const fillMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false });
    const fill = new THREE.Mesh(fillGeo, fillMat);
    fill.position.y = 0.002;
    mesh.add(fill);
    this.scene.add(mesh);
    this.telegraphs.push({ mesh, t: 0, dur, onDone, type: 'circle', fill });
  }

  telegraphRect(center, yaw, len, width, dur, color, onDone) {
    const geo = new THREE.PlaneGeometry(width, len);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(geo, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = yaw + Math.PI;
    mesh.position.set(center.x, 0.07, center.z);
    const edgeGeo = new THREE.EdgesGeometry(geo);
    const edge = new THREE.LineSegments(edgeGeo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
    mesh.add(edge);
    this.scene.add(mesh);
    this.telegraphs.push({ mesh, t: 0, dur, onDone, type: 'rect' });
  }

  telegraphCone(pos, yaw, radius, arc, dur, color, onDone) {
    const geo = new THREE.CircleGeometry(radius, 28, -arc / 2 * Math.PI / 180, arc * Math.PI / 180);
    const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
    const mesh = new THREE.Mesh(geo, m);
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = yaw - Math.PI / 2;
    mesh.position.set(pos.x, 0.07, pos.z);
    this.scene.add(mesh);
    this.telegraphs.push({ mesh, t: 0, dur, onDone, type: 'cone' });
  }

  updateTelegraphs(dt) {
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.t += dt;
      const k = Math.min(1, t.t / t.dur);
      t.mesh.material.opacity = 0.18 + Math.sin(k * Math.PI * 6) * 0.05 + k * 0.22;
      if (t.type === 'circle' && t.fill) {
        t.fill.scale.setScalar(0.15 + k * 0.85);
        t.fill.material.opacity = 0.08 + k * 0.22;
      }
      if (t.t >= t.dur) {
        this.scene.remove(t.mesh);
        if (t.mesh.geometry) t.mesh.geometry.dispose();
        if (t.mesh.material) t.mesh.material.dispose();
        this.telegraphs.splice(i, 1);
        try { t.onDone && t.onDone(); } catch (e) { /* ignore */ }
      }
    }
  }

  angDiff(a, b) {
    return ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  }

  playerInRect(p, center, yaw, len, width) {
    const dx = p.x - center.x, dz = p.z - center.z;
    const cos = Math.cos(-yaw), sin = Math.sin(-yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    return Math.abs(lx) < width / 2 && Math.abs(lz) < len / 2;
  }

  /* ── 전투 ─────────────────────────────── */
  canAct() { return !this.ui.modalOpen && this.state.hp > 0; }

  attack() {
    if (!this.canAct() || this.cd.attack > 0 || this.dashT > 0) return;
    this.cd.attack = this.weaponDef.aspd || 0.44;
    this.attackDur = Math.min(0.4, this.cd.attack * 0.8);
    this.attackAnim = this.attackDur;
    this.combo = (this.combo + 1) % 3;
    this.attackStage = this.combo;
    if (this.fx && this.fx.trail) this.fx.trail.setColor(this.combo === 2 ? 0xffe6a8 : 0xfff4dc);
    audio.sfx('swing');

    const yaw = this.heroYaw;
    const range = (this.weaponDef.reach || 2.5) + 0.5;
    const arcR = range * 0.72;
    this.fx.slash(this.hero.position.clone().add(new THREE.Vector3(0, 0.2, 0)), yaw, 0xfff3d6, arcR, 105, 0.24);
    if (this.combo === 1) {
      this.fx.slash(this.hero.position.clone().add(new THREE.Vector3(0, 0.7, 0)), yaw + 0.5, 0xffffff, arcR * 0.85, 80, 0.18);
    } else if (this.combo === 2) {
      this.fx.slash(this.hero.position.clone().add(new THREE.Vector3(0, 0.4, 0)), yaw, 0xffe9b8, arcR * 1.15, 120, 0.26);
    }
    const weaponBonus = this.weaponDef.bonus || {};
    this.hitArc(yaw, range + 0.6, this.combo === 2 ? 130 : 115, this.atk * (this.combo === 2 ? 1.3 : 1), {});
    if (weaponBonus.bleed) {
      for (const m of this.monsters) {
        if (!m.dead && Math.hypot(m.mesh.position.x - this.hero.position.x, m.mesh.position.z - this.hero.position.z) < range + 1) m.bleedT = 4;
      }
      if (this.boss && !this.boss.dead && Math.hypot(this.boss.mesh.position.x - this.hero.position.x, this.boss.mesh.position.z - this.hero.position.z) < range + 1) this.boss.bleedT = 4;
    }
  }

  hitArc(yaw, radius, arcDeg, power, opts = {}) {
    const p = this.hero.position;
    let hits = 0;
    const list = this.monsters.filter((m) => !m.dead);
    if (this.boss && !this.boss.dead) list.push(this.boss);
    for (const m of list) {
      const mp = m.mesh.position;
      const dx = mp.x - p.x, dz = mp.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > radius + 0.6) continue;
      const a = Math.atan2(dx, dz);
      if (Math.abs(this.angDiff(a, yaw)) > (arcDeg * Math.PI / 180) / 2 && d > 1.2) continue;
      this.damageMonster(m, power, opts);
      hits++;
    }
    return hits;
  }

  damageInRadius(pos, radius, power, opts = {}) {
    let hits = 0;
    const list = this.monsters.filter((m) => !m.dead);
    if (this.boss && !this.boss.dead) list.push(this.boss);
    for (const m of list) {
      const d = Math.hypot(m.mesh.position.x - pos.x, m.mesh.position.z - pos.z);
      if (d <= radius + 0.4) {
        this.damageMonster(m, power, { ...opts, center: pos });
        hits++;
      }
    }
    return hits;
  }

  nearestMonster(range, filter) {
    let best = null, bd = range;
    const p = this.hero.position;
    for (const m of this.monsters) {
      if (m.dead) continue;
      if (filter && !filter(m)) continue;
      const d = Math.hypot(m.mesh.position.x - p.x, m.mesh.position.z - p.z);
      if (d < bd) { bd = d; best = m; }
    }
    if (this.boss && !this.boss.dead) {
      const d = Math.hypot(this.boss.mesh.position.x - p.x, this.boss.mesh.position.z - p.z);
      if (d < bd) best = this.boss;
    }
    return best;
  }

  damageMonster(m, power, opts = {}) {
    const isBoss = m === this.boss;
    // 플레이어가 손댄 몬스터는 AI가 잠시 비켜준다 (사낭감 뻇기기 방지)
    if (!isBoss) m.hurtByPlayerT = 6;
    // 겨울성의 수호신: 노란색일 때만 피해
    if (isBoss && m.mechanic === 'winterGuardian' && !m.yellow) {
      if (!opts.silent) {
        this.fx.popup(m.mesh.position.clone().setY(3.2), '면역', 'miss');
        this.fx.burst(m.mesh.position.clone().setY(2), 0x9fd8ff, 6, 3);
        audio.sfx('fail');
      }
      return;
    }
    let mult = rand(0.94, 1.06);
    const crit = Math.random() < this.crit;
    if (crit) mult *= 1.8;
    let dmg = Math.max(2, power * mult);
    if (isBoss && m.vulnerable && m.vulnerable !== 1) dmg *= m.vulnerable;
    if (opts.vs && m.def.type === opts.vs) dmg *= opts.mult || 1.5;
    dmg = Math.round(dmg);
    m.hp -= dmg;
    m.hitT = 0.18;

    const pos = m.mesh.position.clone();
    pos.y += (m.mesh.userData.height || 1.5) * 0.6;
    if (!opts.silent) {
      this.fx.damage(pos, dmg, crit ? 'crit' : opts.kind === 'player' ? 'player' : 'normal');
      this.fx.burst(pos, crit ? 0xfff0a8 : (opts.color || 0xffd6e4), crit ? 16 : 9, 3.2, 0.9, 7);
      this.fx.impact(pos, crit ? 0xfff0b0 : 0xffe6c8, crit ? 1.4 : 0.85);
      this.fx.hitFlash(m.mesh, 0xffffff, 0.12);
      m.flinch = 0.26;
      m.knockT = isBoss ? 0.14 : 0.26;
      const kdx = m.mesh.position.x - this.hero.position.x, kdz = m.mesh.position.z - this.hero.position.z;
      const kd = Math.hypot(kdx, kdz) || 1;
      m.knockX = kdx / kd; m.knockZ = kdz / kd;
      audio.sfx(crit ? 'crit' : 'hit');
      this.hitStop = Math.max(this.hitStop, crit ? 0.06 : 0.03);
      this.shake = Math.max(this.shake, crit ? 0.32 : 0.12);
    }
    if (opts.lifesteal) this.healPlayer(Math.round(dmg * opts.lifesteal));
    if (opts.slow) m.slowT = Math.max(m.slowT, opts.slow);
    if (opts.bleed) m.bleedT = Math.max(m.bleedT || 0, opts.bleed);

    if (m.hp <= 0) this.killMonster(m, isBoss);
  }

  killMonster(m, isBoss) {
    if (m.dead) return;
    if (isBoss) {
      m.dead = true;
      m.deadT = 0;
      m.respawnT = m.def.respawn || 60;
      const b = m.def;
      this.fx.petalBurst(m.mesh.position.clone().setY(1.5), 0xffc2d8, 40);
      this.fx.shockwave(m.mesh.position, 0xffe4ec, 8, 1.2);
      this.giveExp(b.exp, m.mesh.position);
      this.state.gold += b.gold;
      this.fx.popup(m.mesh.position.clone().setY(2.2), '+' + b.gold + ' G', 'gold');
      audio.sfx('levelup');
      (b.drops || []).forEach((d) => {
        const [mat, chance, min = 1, max = 2] = d;
        if (Math.random() < chance) this.addMaterial(mat, ri(min, max));
      });
      this.state.bossKilled[this.state.zone] = (this.state.bossKilled[this.state.zone] || 0) + 1;
      this.ui.hideBossBar();
      this.ui.bossDefeated(b.name, this.bossDropHint(b));
      this.questEvent('boss', this.state.zone);
      this.save();
      return;
    }
    m.dead = true;
    m.deadT = 0;
    m.respawnT = rand(8, 14);
    this.state.kills++;
    this.fx.petalBurst(m.mesh.position.clone().setY(0.9), 0xffd6e4, 12);
    this.fx.soulRise(m.mesh.position.clone().setY(0.7), 0xcfe6ff);
    this.fx.dust(m.mesh.position, 0xb8ae98, 10, 1.1);
    this.giveExp(m.def.exp, m.mesh.position);
    const gold = m.def.gold + Math.floor(Math.random() * 5);
    this.state.gold += gold;
    this.fx.popup(m.mesh.position.clone().setY((m.mesh.userData.height || 1.5) + 0.4), '+' + gold + ' G', 'gold');
    (m.def.drops || []).forEach((d) => {
      const [mat, chance, min = 1, max = 1] = d;
      if (Math.random() < chance) this.addMaterial(mat, ri(min, max));
    });
    const zone = ZONE_BY_ID[this.state.zone];
    if (zone && zone.skills) {
      for (const [sid, chance] of zone.skills) {
        if (!this.state.skillsOwned.includes(sid) && Math.random() < chance) {
          this.learnSkill(sid);
          break;
        }
      }
    }
    this.questEvent('kill', { zone: this.state.zone, type: m.def.type });
    if (ZONE_BY_ID[this.state.zone] && ZONE_BY_ID[this.state.zone].boss && !this.boss) { /* noop */ }
  }

  bossDropHint(b) {
    return (b.drops || []).map(([id, ch]) => `${MATERIALS[id] ? MATERIALS[id].icon + MATERIALS[id].name : id} ${Math.round(ch * 100)}%`).join(' · ');
  }

  giveExp(amount, pos) {
    const s = this.state;
    s.exp += amount;
    this.fx.popup((pos || this.hero.position).clone().setY(2.6), '+' + amount + ' EXP', 'exp');
    while (s.exp >= this.xpNeed) {
      s.exp -= this.xpNeed;
      s.level++;
      s.sp += 3;
      s.hp = this.maxHp;
      s.mp = this.maxMp;
      audio.sfx('levelup');
      this.fx.levelUp(this.hero.position.clone());
      this.fx.popup(this.hero.position.clone().setY(3), 'LEVEL UP!', 'level');
      this.ui.toast(`레벨 ${s.level}! 스탯 포인트 3개를 받았어요 ✨`, 'good', 2600);
      this.ui.levelUpEffect();
      this.ui.updateHUD();
      this.save();
    }
  }

  renamePlayer(raw) {
    const name = String(raw || '').replace(/[<>]/g, '').trim().slice(0, 10);
    if (name.length < 1) return { ok: false, msg: '이름을 한 글자 이상 입력해 주세요' };
    this.state.name = name;
    this.save();
    this.ui.updateHUD();
    this.sendPresence();
    return { ok: true };
  }

  healPlayer(amount, quiet) {
    const before = this.state.hp;
    this.state.hp = Math.min(this.maxHp, this.state.hp + amount);
    const healed = Math.round(this.state.hp - before);
    if (healed > 0 && !quiet) {
      this.fx.damage(this.hero.position.clone().setY(2.2), healed, 'heal');
      this.fx.heal(this.hero.position.clone());
    }
  }

  hurtPlayer(amount, source, def) {
    if (this.invuln > 0 || this.state.hp <= 0) return;
    let dmg = amount * rand(0.9, 1.1);
    const defv = this.def;
    dmg *= 1 - defv / (defv + 90);
    if (this.buffs.defT > 0) dmg *= 0.4;
    dmg = Math.max(1, Math.round(dmg));
    this.state.hp = Math.max(0, this.state.hp - dmg);
    this.invuln = 0.35;
    this.hurtT = 0.3;
    this.shake = Math.max(this.shake, 0.5);
    this.fx.damage(this.hero.position.clone().setY(2.2), dmg, 'player');
    this.fx.hitFlash(this.hero, 0xff8f8f, 0.16);
    audio.sfx('hurt');
    this.ui.updateBars();
    if (def && def.slow && Math.random() < 0.6) {
      this.debuffs.slowT = 3;
      this.fx.popup(this.hero.position.clone().setY(2.6), '슬로우', 'miss');
    }
    if (def && def.curse && Math.random() < 0.5) {
      this.debuffs.curseT = 8;
      this.debuffs.curseDps = Math.max(2, Math.round(def.atk * 0.22));
      this.debuffs.curseTick = 1;
      this.fx.popup(this.hero.position.clone().setY(2.6), '저주!', 'player');
      this.ui.toast('미라의 저주! 8초 동안 체력이 계속 깎여요 🧻', 'warn', 2000);
    }
    if (this.state.hp <= 0) this.onDeath();
  }

  applyDebuff(kind, dur, dps) {
    if (kind === 'bleed') {
      this.debuffs.curseT = Math.max(this.debuffs.curseT, dur);
      this.debuffs.curseDps = Math.max(this.debuffs.curseDps, Math.round(dps));
      this.debuffs.curseTick = 1;
    }
  }

  onDeath() {
    this.state.hp = Math.round(this.maxHp * 0.5);
    this.state.mp = Math.round(this.maxMp * 0.5);
    this.heroDown = 0.7;
    this.debuffs = { slowT: 0, curseT: 0, curseDps: 0, curseTick: 0 };
    this.ui.toast('쓰러졌지만… 루나마을의 샘물이 일으켜 줬어요 💧', 'warn', 3200);
    setTimeout(() => this.enterZone('luna'), 700);
    this.save();
  }

  dash() {
    if (!this.canAct()) return;
    const cost = this.dashConfig.mana || 0;
    // 대시는 쿨타임이 없다 — 마나만 있으면 바로 이어서 쓸 수 있다
    if (this.state.mp < cost) {
      this.ui.toast('마나가 부족해요 💧', 'warn', 1100);
      audio.sfx('fail');
      return;
    }
    this.state.mp -= cost;
    const mx = this.joystick && this.joystick.active ? this.joystick.dx : 0;
    const mz = this.joystick && this.joystick.active ? this.joystick.dy : 0;
    let dir;
    if (Math.hypot(mx, mz) > 0.15) {
      const fwd = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
      const right = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
      dir = new THREE.Vector3().addScaledVector(fwd, -mz).addScaledVector(right, mx).normalize();
    } else {
      dir = new THREE.Vector3(Math.sin(this.heroYaw), 0, Math.cos(this.heroYaw));
    }
    this.dashDir = dir;
    this.dashT = this.dashConfig.dur;
    this.invuln = this.dashConfig.iframes;
    this.heroYaw = Math.atan2(dir.x, dir.z);
    audio.sfx('dash');
    this.fx.petalBurst(this.hero.position.clone(), 0xffe4ec, 10);
    this.fx.dashStreak(this.hero.position, this.heroYaw, 0xcfeaff, 4.0);
    this.fx.ring(this.hero.position, 0xffffff, 2.4, 0.3, 0.5);
    this.fx.dust(this.hero.position, 0xd8d0c0, 9, 1.3);
  }

  castSkill(slot) {
    if (!this.canAct()) return;
    const sid = this.state.skillsEquipped[slot];
    if (!sid) { this.ui.toast('스킬 슬롯이 비어 있어요. 스킬 탭에서 장착해 보세요.', 'warn'); return; }
    const sk = SKILLS[sid];
    if (!sk) return;
    if (this.cd.skills[slot] > 0) return;
    if (this.state.mp < sk.mana) { this.ui.toast('마나가 부족해요 💧', 'warn', 1200); audio.sfx('fail'); return; }
    this.state.mp -= sk.mana;
    this.cd.skills[slot] = sk.cd;
    this.attackAnim = this.attackDur = 0.4;
    this.attackStage = 2;
    this.castT = 0.42;
    audio.sfx('skill');

    const yaw = this.heroYaw;
    const p = this.hero.position.clone();

    switch (sk.type) {
      case 'strike':
        this.fx.slash(p, yaw, 0xffe4a0, 4.4, 100, 0.3);
        this.fx.burst(p.clone().setY(1.2).add(new THREE.Vector3(Math.sin(yaw) * 2.4, 0, Math.cos(yaw) * 2.4)), 0xfff0a8, 16, 4);
        this.hitArc(yaw, 4.4, 100, this.atk * sk.power, { color: 0xfff0a8 });
        break;
      case 'multi': {
        for (let i = 0; i < sk.hits; i++) {
          setTimeout(() => {
            if (this.state.hp <= 0 || this.paused) return;
            this.fx.slash(this.hero.position.clone(), this.heroYaw, 0xd8f0ff, 4.6, 140, 0.18);
            this.hitArc(this.heroYaw, 4.6, 140, this.atk * sk.power, { color: 0xd8f0ff });
            audio.sfx('swing');
          }, i * 120);
        }
        break;
      }
      case 'iai': {
        const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        const start = p.clone();
        const end = p.clone().addScaledVector(dir, sk.range);
        this.dashT = 0.2;
        this.dashDir = dir;
        this.invuln = 0.4;
        this.fx.beam(start.clone().setY(1), end.clone().setY(1), 0xffe4a0, 1.2, 0.4);
        const list = this.monsters.filter((m) => !m.dead);
        if (this.boss && !this.boss.dead) list.push(this.boss);
        for (const m of list) {
          const mp = m.mesh.position;
          const t = clamp(((mp.x - start.x) * dir.x + (mp.z - start.z) * dir.z), 0, sk.range);
          const cx = start.x + dir.x * t, cz = start.z + dir.z * t;
          if (Math.hypot(mp.x - cx, mp.z - cz) < sk.width) {
            this.damageMonster(m, this.atk * sk.power, { color: 0xfff0a8, bleed: 4 });
            m.bleedT = 4;
          }
        }
        this.hero.position.x = clamp(end.x, -this.zoneRadius, this.zoneRadius);
        this.hero.position.z = clamp(end.z, -this.zoneRadius, this.zoneRadius);
        this.fx.petalBurst(this.hero.position.clone(), 0xffc2d8, 18);
        break;
      }
      case 'cone': {
        this.fx.slash(p, yaw, 0xffb7cd, sk.radius, sk.arc, 0.35);
        this.fx.petalBurst(p.clone().setY(1.2).add(new THREE.Vector3(Math.sin(yaw) * 3, 0, Math.cos(yaw) * 3)), 0xffc2d8, 24);
        for (let i = 0; i < (sk.hits || 1); i++) {
          setTimeout(() => {
            if (this.state.hp <= 0 || this.paused) return;
            this.hitArc(this.heroYaw, sk.radius, sk.arc, this.atk * sk.power, { lifesteal: 0.08, color: 0xffb7cd, bleed: 4 });
            audio.sfx('swing');
          }, i * 85);
        }
        break;
      }
      case 'storm': {
        this.buffs.speedT = sk.dur;
        this.fx.shockwave(p, 0xd8c48a, sk.radius, 0.7);
        this.fx.petalBurst(p.clone().setY(1), 0xd8c48a, 26);
        for (let i = 0; i < sk.hits; i++) {
          setTimeout(() => {
            if (this.state.hp <= 0 || this.paused) return;
            this.damageInRadius(this.hero.position.clone(), sk.radius, this.atk * sk.power, { color: 0xd8c48a });
            this.fx.ring(this.hero.position.clone(), 0xe0cf9a, sk.radius, 0.35, 0.4);
          }, i * 260);
        }
        break;
      }
      case 'ground': {
        const center = p.clone().addScaledVector(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), 3);
        center.y = 0;
        const geo = new THREE.CircleGeometry(sk.radius, 28);
        const mm = new THREE.MeshBasicMaterial({ color: 0xffb27f, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });
        const mesh = new THREE.Mesh(geo, mm);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(center.x, 0.06, center.z);
        this.scene.add(mesh);
        this.fields.push({ mesh, pos: center, radius: sk.radius, t: 0, dur: sk.duration, tickT: 0.1, ticks: sk.ticks, power: this.atk * sk.power });
        this.fx.shockwave(center, 0xffb27f, sk.radius, 0.6);
        break;
      }
      case 'beam': {
        const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
        const center = p.clone().addScaledVector(dir, sk.range / 2);
        this.fx.beam(p.clone().setY(1.2), center.clone().setY(1.2), 0xfff0a8, 1.8, 0.5);
        this.fx.shockwave(p, 0xfff0a8, 3, 0.4);
        const list = this.monsters.filter((m) => !m.dead);
        if (this.boss && !this.boss.dead) list.push(this.boss);
        for (const m of list) {
          const mp = m.mesh.position;
          const t = clamp(((mp.x - p.x) * dir.x + (mp.z - p.z) * dir.z), 0, sk.range);
          const cx = p.x + dir.x * t, cz = p.z + dir.z * t;
          if (Math.hypot(mp.x - cx, mp.z - cz) < sk.width) this.damageMonster(m, this.atk * sk.power, { color: 0xfff0a8 });
        }
        break;
      }
      case 'wave': {
        this.fx.shockwave(p, 0xbfe9ff, sk.radius, 0.7);
        this.fx.petalBurst(p.clone().setY(0.5), 0xbfe9ff, 20);
        this.damageInRadius(p, sk.radius, this.atk * sk.power, { color: 0xbfe9ff, slow: 3 });
        break;
      }
      case 'heal':
      case 'regen':
        this.buffs.healT = sk.dur || 2;
        this.buffs.healRate = (this.maxHp * (sk.heal || 0.3)) / (sk.dur || 2);
        this.fx.ring(p, 0x8fe0a0, 2.6, 0.8, 0.4);
        this.ui.toast('재생의 기운이 감돌아요 🌱', 'good', 1400);
        break;
      case 'buff':
        this.buffs.defT = sk.buff.dur;
        this.fx.ring(p, 0xc8b6ff, 3, 0.8, 0.3);
        this.fx.petalBurst(p.clone().setY(1), 0xc8b6ff, 14);
        this.ui.toast(sk.name === '고무 피부' ? '몸이 고무처럼 늘어났어요 🟣' : '몸이 단단해졌어요 🛡️', 'good', 1400);
        break;
      case 'gwangmyeong': {
        const spent = Math.floor(this.state.mp * 0.5);
        this.state.mp -= spent;
        const dmg = Math.max(1, spent * 5);
        this.fx.burst(p.clone().setY(2), 0xfff6c0, 30, 7);
        this.fx.ring(p, 0xfff6c0, 7, 0.6, 0.3);
        this.damageInRadius(p, 7, dmg, { color: 0xfff6c0 });
        this.ui.toast(`광명! 마나 ${spent}을 태워 ${dmg} 피해 ☀️`, 'good', 1600);
        break;
      }
      default:
        break;
    }
    this.ui.updateHUD();
    this.ui.updateSkillBar();
  }

  usePotion(kind) {
    if (!this.canAct()) return;
    const s = this.state;
    if ((s.potions[kind] || 0) <= 0) { this.ui.toast(kind === 'hp' ? '체력 포션이 없어요 🍓' : '마나 포션이 없어요 🫐', 'warn', 1300); audio.sfx('fail'); return; }
    if (kind === 'hp' && s.hp >= this.maxHp) { this.ui.toast('체력이 가득해요', 'warn', 1000); return; }
    if (kind === 'mp' && s.mp >= this.maxMp) { this.ui.toast('마나가 가득해요', 'warn', 1000); return; }
    s.potions[kind]--;
    if (kind === 'hp') {
      this.healPlayer(this.maxHp * 0.45);
      audio.sfx('heal');
    } else {
      s.mp = Math.min(this.maxMp, s.mp + this.maxMp * 0.5);
      this.fx.damage(this.hero.position.clone().setY(2.2), Math.round(this.maxMp * 0.5), 'heal');
      this.fx.ring(this.hero.position, 0x9fe8ff, 2.4, 0.5, 0.4);
      audio.sfx('heal');
    }
    this.ui.updateHUD();
    this.ui.updateSkillBar();
  }

  /* ── 재료·스킬 ───────────────────────────── */
  addMaterial(id, n = 1) {
    const s = this.state;
    s.materials[id] = (s.materials[id] || 0) + n;
    const mat = MATERIALS[id];
    this.fx.popup(this.hero.position.clone().setY(2.9), `${mat ? mat.icon : '🍀'} ${mat ? mat.name : id} +${n}`, 'item');
    this.save();
  }

  learnSkill(id) {
    const s = this.state;
    if (s.skillsOwned.includes(id)) return;
    s.skillsOwned.push(id);
    const sk = SKILLS[id];
    if (!sk) return;
    for (let i = 0; i < 4; i++) {
      if (!s.skillsEquipped[i]) { s.skillsEquipped[i] = id; break; }
    }
    this.ui.toast(`스킬북을 얻었어요! 「${sk.name}」 ${sk.icon}`, 'good', 2800);
    audio.sfx('quest');
    this.ui.updateSkillBar();
    this.save();
  }

  /* ── 제작소: 품질 1~100% + 제작 시간 + 재조합 ───────── */
  craft(id) {
    const w = WEAPON_BY_ID[id];
    const s = this.state;
    if (!w) return { ok: false, msg: '없는 무기' };
    if (s.crafting) return { ok: false, msg: '이미 제작 중인 무기가 있어요' };
    if (s.owned.includes(id)) return { ok: false, msg: '이미 보유 중이에요. 재조합으로 품질을 다시 뽑아 보세요' };
    // 제작에 레벨 제한 없음 — 재료와 골드만 있으면 된다
    if (s.gold < w.cost) return { ok: false, msg: '골드가 부족해요' };
    for (const [mat, n] of Object.entries(w.mats || {})) {
      if ((s.materials[mat] || 0) < n) return { ok: false, msg: `${MATERIALS[mat] ? MATERIALS[mat].name : mat}이(가) 부족해요` };
    }
    s.gold -= w.cost;
    for (const [mat, n] of Object.entries(w.mats || {})) s.materials[mat] -= n;
    const now = Date.now();
    s.crafting = { id, startedAt: now, endsAt: now + (w.craft || 20) * 1000 };
    audio.sfx('craft');
    this.ui.toast(`「${w.name}」 제작을 시작했어요 · ${w.craft}초 ⚒️`, 'good', 2200);
    this.ui.updateHUD();
    this.ui.openPanel('craft');
    this.save();
    return { ok: true, id, endsAt: s.crafting.endsAt };
  }

  checkCraft() {
    const c = this.state.crafting;
    if (!c) return;
    if (Date.now() < c.endsAt) return;
    this.finishCraft();
  }

  finishCraft() {
    const c = this.state.crafting;
    if (!c) return;
    const w = WEAPON_BY_ID[c.id];
    this.state.crafting = null;
    const q = ri(1, 100);
    this.state.owned.push(c.id);
    this.state.qual[c.id] = q;
    this.state.enh[c.id] = 0;
    audio.sfx('levelup');
    const good = q >= 85 ? '전설급!' : q >= 70 ? '훌륭해요!' : q >= 40 ? '쓸 만해요' : '아쉽네요…';
    this.ui.craftComplete(w, q, good);
    this.questEvent('craft', c.id);
    this.ui.updateHUD();
    if (this.ui.panel === 'craft') this.ui.openPanel('craft');
    this.save();
  }

  craftNow(id) {
    // 디버그/테스트: 즉시 완성
    if (this.state.crafting) this.finishCraft();
    const r = this.craft(id);
    if (r.ok) this.finishCraft();
    return r;
  }

  recombine(id) {
    const w = WEAPON_BY_ID[id];
    const s = this.state;
    if (!w || !s.owned.includes(id)) return { ok: false, msg: '없는 무기예요' };
    if (s.crafting) return { ok: false, msg: '제작 중에는 재조합할 수 없어요' };
    const cost = RECOMBINE_COST(w);
    if (s.gold < cost) return { ok: false, msg: `골드가 부족해요 (${cost.toLocaleString()}G)` };
    s.gold -= cost;
    const before = s.qual[id] || 100;
    const q = ri(1, 100);
    s.qual[id] = q;
    audio.sfx('enhance');
    this.ui.toast(`재조합! 품질 ${before}% → ${q}%${q > before ? ' (상승!)' : q < before ? ' (하락…)' : ''}`, q >= before ? 'good' : 'warn', 2600);
    if (s.weapon === id) setHeroWeapon(this.hero, this.weaponDef, this.enh);
    this.ui.updateHUD();
    this.ui.openPanel('craft');
    this.save();
    return { ok: true, quality: q, before };
  }

  /* ── 강화소 ───────────────────────────── */
  enhance(id, useProtect) {
    const w = WEAPON_BY_ID[id];
    const s = this.state;
    if (!w || !s.owned.includes(id)) return { ok: false, msg: '없는 무기예요' };
    const cur = s.enh[id] || 0;
    const cost = enhanceCost(w, cur);
    if (s.gold < cost.gold) return { ok: false, msg: `골드가 부족해요 (${cost.gold.toLocaleString()}G)` };
    s.gold -= cost.gold;
    const rate = enhanceRate(cur);
    const roll = Math.random();
    let result;
    let protectedUsed = false;
    if (roll < rate.success) {
      s.enh[id] = cur + 1;
      result = 'success';
    } else if (roll < rate.success + rate.stay) {
      result = 'stay';
    } else if (useProtect && (s.items.protect || 0) > 0) {
      s.items.protect--;
      protectedUsed = true;
      result = 'protected';
    } else {
      s.enh[id] = Math.max(0, cur - 1);
      result = 'drop';
    }
    audio.sfx(result === 'success' ? 'enhance' : result === 'drop' ? 'fail' : 'uiux');
    if (s.weapon === id) setHeroWeapon(this.hero, w, s.enh[id]);
    const msg = {
      success: `「${w.name}」 +${s.enh[id]} 강화 성공! ✨`,
      stay: `「${w.name}」 강화 유지… (${cur}강 그대로)`,
      protected: `하락 방지권으로 +${cur} 유지! 🧿`,
      drop: `강화 실패… +${cur} → +${s.enh[id]} 하락 💥`
    }[result];
    this.ui.toast(msg, result === 'success' || result === 'protected' ? 'good' : 'warn', 2400);
    this.ui.updateHUD();
    this.ui.openPanel('enhance');
    this.save();
    return { ok: true, result, from: cur, to: s.enh[id], protectedUsed };
  }

  equipWeapon(id) {
    const s = this.state;
    if (!s.owned.includes(id)) return;
    s.weapon = id;
    setHeroWeapon(this.hero, this.weaponDef, this.enh);
    audio.sfx('pickup');
    this.ui.toast(`「${this.weaponDef.name}」 품질 ${this.quality}%${this.enh ? ' +' + this.enh : ''} 장착`, 'good', 1800);
    this.ui.updateHUD();
    this.save();
  }

  equipSkill(slot, skillId) {
    const s = this.state;
    if (!s.skillsOwned.includes(skillId)) return;
    const prev = s.skillsEquipped.indexOf(skillId);
    if (prev >= 0 && prev !== slot) s.skillsEquipped[prev] = s.skillsEquipped[slot];
    s.skillsEquipped[slot] = skillId;
    this.cd.skills[slot] = 0;
    this.ui.updateSkillBar();
    if (this.ui.modalOpen) this.ui.openPanel('skills');
    this.save();
  }

  spendStat(stat) {
    const s = this.state;
    if (s.sp <= 0) return;
    if (!STATS.find((x) => x.id === stat)) return;
    s.sp--;
    s.stats[stat]++;
    if (s.hp > this.maxHp) s.hp = this.maxHp;
    if (s.mp > this.maxMp) s.mp = this.maxMp;
    audio.sfx('uiux');
    this.ui.updateHUD();
    this.ui.renderStats();
    this.save();
  }

  useForgetSoup() {
    const s = this.state;
    if ((s.items.soup || 0) <= 0) return { ok: false, msg: '망각의 스프가 없어요' };
    const total = s.stats.hp + s.stats.atk + s.stats.def + s.stats.mp;
    if (total <= 0) return { ok: false, msg: '초기화할 스탯이 없어요' };
    s.items.soup--;
    s.sp += total;
    s.stats = { hp: 0, atk: 0, def: 0, mp: 0 };
    s.hp = Math.min(s.hp, this.maxHp);
    s.mp = Math.min(s.mp, this.maxMp);
    audio.sfx('quest');
    this.ui.toast(`스탯을 초기화했어요. 포인트 ${total}개를 돌려받았어요 🍲`, 'good', 2600);
    this.ui.updateHUD();
    this.ui.openPanel('inv');
    this.save();
    return { ok: true, refunded: total };
  }

  /* ── 잡화점 ───────────────────────────── */
  buy(itemId) {
    const s = this.state;
    const item = SHOP_ITEMS.find((x) => x.id === itemId);
    if (!item) return { ok: false, msg: '없는 물건' };
    if (s.gold < item.price) return { ok: false, msg: '골드가 부족해요' };
    s.gold -= item.price;
    if (item.kind === 'potion') s.potions[item.potion] = (s.potions[item.potion] || 0) + 1;
    else if (item.kind === 'item') s.items[item.item] = (s.items[item.item] || 0) + 1;
    else if (item.kind === 'material') s.materials[item.mat] = (s.materials[item.mat] || 0) + 1;
    audio.sfx('coin');
    this.ui.updateHUD();
    this.save();
    return { ok: true, name: item.name };
  }

  /* ── 전당포 ───────────────────────────── */
  sellMaterial(id, qty) {
    const s = this.state;
    const n = Math.min(s.materials[id] || 0, Math.max(1, qty || 1));
    if (n <= 0) return { ok: false, msg: '팔 것이 없어요' };
    const gold = (MATERIALS[id] ? MATERIALS[id].price : 10) * n;
    s.materials[id] -= n;
    if (s.materials[id] <= 0) delete s.materials[id];
    s.gold += gold;
    s.sellCount = (s.sellCount || 0) + 1;
    audio.sfx('coin');
    this.ui.toast(`${MATERIALS[id].icon} ${MATERIALS[id].name} ${n}개 판매 +${gold.toLocaleString()}G`, 'good', 1800);
    this.questEvent('sell', n);
    this.ui.updateHUD();
    this.ui.openPanel('pawn');
    this.save();
    return { ok: true, gold };
  }

  sellWeaponItem(id) {
    const s = this.state;
    const w = WEAPON_BY_ID[id];
    if (!w || !s.owned.includes(id) || id === s.weapon) return { ok: false, msg: '장착 중이거나 없는 무기예요' };
    const q = s.qual[id] || 100;
    const gold = Math.round(w.cost * 0.45 * qualityMult(q) + 100);
    s.owned = s.owned.filter((x) => x !== id);
    delete s.qual[id];
    delete s.enh[id];
    s.gold += gold;
    s.sellCount = (s.sellCount || 0) + 1;
    audio.sfx('coin');
    this.ui.toast(`「${w.name}」 판매 +${gold.toLocaleString()}G`, 'good', 1800);
    this.questEvent('sell', 1);
    this.ui.updateHUD();
    this.ui.openPanel('pawn');
    this.save();
    return { ok: true, gold };
  }

  /* ── 조합소 ───────────────────────────── */
  alchemy(recipeId) {
    const r = ALCHEMY.find((x) => x.id === recipeId);
    const s = this.state;
    if (!r) return { ok: false, msg: '없는 조합' };
    if (s.gold < (r.gold || 0)) return { ok: false, msg: '골드가 부족해요' };
    for (const [mat, n] of Object.entries(r.mats || {})) {
      if ((s.materials[mat] || 0) < n) return { ok: false, msg: `${MATERIALS[mat].name}이(가) 부족해요` };
    }
    s.gold -= r.gold || 0;
    for (const [mat, n] of Object.entries(r.mats || {})) s.materials[mat] -= n;
    const out = r.out;
    if (out.kind === 'potion') s.potions[out.potion] = (s.potions[out.potion] || 0) + out.n;
    else if (out.kind === 'item') s.items[out.item] = (s.items[out.item] || 0) + out.n;
    else if (out.kind === 'material') s.materials[out.mat] = (s.materials[out.mat] || 0) + out.n;
    else if (out.kind === 'acc') {
      const q = 1 + Math.floor(Math.random() * 100);
      const uid = 'a' + (s.accSeq = (s.accSeq || 1) + 1);
      s.acc[uid] = { id: out.acc, q, enh: 0 };
      this.ui.toast(`${r.icon} ${r.name} 제작! 품질 ${q}%`, q >= 80 ? 'good' : 'warn', 2400);
      audio.sfx('craft');
      this.ui.updateHUD();
      this.ui.openPanel('alchemy');
      this.save();
      return { ok: true, quality: q };
    }
    audio.sfx('craft');
    this.ui.toast(`${r.icon} ${r.name} ×${out.n} 조합 완료!`, 'good', 2000);
    this.ui.updateHUD();
    this.ui.openPanel('alchemy');
    this.save();
    return { ok: true };
  }

  /* ── 장신구 ───────────────────────────── */
  equipAccessory(uid) {
    const s = this.state;
    const inst = s.acc && s.acc[uid];
    if (!inst) return { ok: false, msg: '없는 장신구' };
    const def = ACCESSORY_BY_ID[inst.id];
    if (!def) return { ok: false, msg: '없는 장신구' };
    const slotIdx = ACC_SLOTS.findIndex((x) => x.id === def.slot);
    if (slotIdx < 0) return { ok: false, msg: '슬롯 없음' };
    // 같은 장신구가 다른 슬롯에 있으면 빼 준다
    for (let i = 0; i < s.accEquipped.length; i++) if (s.accEquipped[i] === uid) s.accEquipped[i] = null;
    s.accEquipped[slotIdx] = uid;
    this.ui.updateHUD();
    this.save();
    return { ok: true };
  }

  unequipAccessory(uid) {
    const s = this.state;
    for (let i = 0; i < s.accEquipped.length; i++) if (s.accEquipped[i] === uid) s.accEquipped[i] = null;
    this.ui.updateHUD();
    this.save();
    return { ok: true };
  }

  enhanceAccessory(uid) {
    const s = this.state;
    const inst = s.acc && s.acc[uid];
    if (!inst) return { ok: false, msg: '없는 장신구' };
    const cost = ACC_ENHANCE_COST(inst.enh || 0);
    if (s.gold < cost) return { ok: false, msg: `골드 ${cost.toLocaleString()} 필요` };
    s.gold -= cost;
    inst.enh = (inst.enh || 0) + 1;
    audio.sfx('enhance');
    this.ui.updateHUD();
    this.save();
    return { ok: true, enh: inst.enh };
  }

  /* ── 분해소 ───────────────────────────── */
  salvage(id) {
    const s = this.state;
    const w = WEAPON_BY_ID[id];
    if (!w || !s.owned.includes(id) || id === s.weapon) return { ok: false, msg: '장착 중이거나 없는 무기예요' };
    const out = salvageWeapon(w);
    s.owned = s.owned.filter((x) => x !== id);
    delete s.qual[id];
    delete s.enh[id];
    for (const [k, n] of Object.entries(out.mats)) s.materials[k] = (s.materials[k] || 0) + n;
    s.gold += out.gold;
    audio.sfx('craft');
    const labels = Object.entries(out.mats).map(([k, n]) => `${MATERIALS[k].icon}${MATERIALS[k].name} ×${n}`).join(' ');
    this.ui.toast(`「${w.name}」 분해 → ${labels} +${out.gold.toLocaleString()}G`, 'good', 2400);
    this.ui.updateHUD();
    this.ui.openPanel('salvage');
    this.save();
    return { ok: true, ...out };
  }

  salvageMaterial(id, qty) {
    const s = this.state;
    const n = Math.min(s.materials[id] || 0, Math.max(1, qty || 1));
    if (n <= 0) return { ok: false, msg: '분해할 것이 없어요' };
    const gold = Math.round((MATERIALS[id].price * 0.5) * n);
    s.materials[id] -= n;
    if (s.materials[id] <= 0) delete s.materials[id];
    s.gold += gold;
    audio.sfx('coin');
    this.ui.toast(`${MATERIALS[id].name} ${n}개 분해 +${gold.toLocaleString()}G`, 'good', 1800);
    this.ui.updateHUD();
    this.ui.openPanel('salvage');
    this.save();
    return { ok: true, gold };
  }

  /* ── 1일 보상 · 대시 업그레이드 · 귀환 ───────────── */
  claimDaily() {
    const s = this.state;
    const today = kstDate();
    if (s.daily === today) return { ok: false, msg: '오늘은 이미 받았어요. 내일 다시 와요!', claimed: false };
    s.daily = today;
    s.gold += DAILY_REWARD;
    audio.sfx('levelup');
    this.fx.popup(this.hero.position.clone().setY(2.6), `+${DAILY_REWARD.toLocaleString()} G`, 'gold');
    this.ui.toast(`1일 보상! 🎁 +${DAILY_REWARD.toLocaleString()} G`, 'good', 2600);
    this.ui.updateHUD();
    this.ui.openPanel('daily');
    this.save();
    return { ok: true, gold: DAILY_REWARD };
  }

  dailyAvailable() { return this.state.daily !== kstDate(); }

  upgradeDash() {
    const s = this.state;
    if (s.dashUpgraded) return { ok: false, msg: '이미 업그레이드했어요' };
    if (s.gold < DASH_UPGRADE_COST) return { ok: false, msg: `골드가 부족해요 (${DASH_UPGRADE_COST.toLocaleString()}G)` };
    s.gold -= DASH_UPGRADE_COST;
    s.dashUpgraded = true;
    this.dashConfig = { ...DASH_UPGRADE };
    audio.sfx('levelup');
    this.ui.toast('대시 업그레이드! 더 빠르고 멀리, 무적 시간도 길어졌어요 💨', 'good', 2800);
    this.ui.updateHUD();
    this.ui.openPanel('dash');
    this.save();
    return { ok: true };
  }

  returnToTown() {
    if (this.state.zone === 'luna') { this.ui.toast('이미 루나마을에 있어요 🏡', 'warn', 1400); return; }
    if (this.zoneChanging) return;
    audio.sfx('dash');
    this.ui.toast('루나마을로 귀환합니다 🏡', 'good', 1600);
    this.enterZone('luna');
  }

  /* ── 퀘스트 ───────────────────────────── */
  get quest() { return QUESTS[this.state.questIndex] || null; }

  questEvent(kind, value) {
    const q = this.quest;
    if (!q) return;
    const g = q.goal;
    if (g.kind !== kind) return;
    if (kind === 'kill') {
      if (g.zone !== value.zone) return;
      if (g.type && g.type !== value.type) return;
    }
    if (kind === 'boss' && g.zone !== value) return;
    if (kind === 'craft' && g.weapon !== value) return;
    this.state.questProgress++;
    const need = g.count || 1;
    if (this.state.questProgress >= need) this.completeQuest();
    else {
      this.ui.toast(`퀘스트: ${q.title} (${this.state.questProgress}/${need})`, 'good', 1600);
      this.ui.updateQuest();
    }
  }

  completeQuest() {
    const q = this.quest;
    if (!q) return;
    const s = this.state;
    s.questDone.push(q.id);
    s.gold += q.reward.gold || 0;
    s.exp += q.reward.exp || 0;
    if (q.reward.items) for (const [m, n] of Object.entries(q.reward.items)) s.materials[m] = (s.materials[m] || 0) + n;
    if (q.reward.potions) for (const [k, n] of Object.entries(q.reward.potions)) s.potions[k] = (s.potions[k] || 0) + n;
    if (q.reward.tickets) for (const [k, n] of Object.entries(q.reward.tickets)) s.items[k] = (s.items[k] || 0) + n;
    if (q.reward.skills) q.reward.skills.forEach((sk) => this.learnSkill(sk));
    s.questIndex++;
    s.questProgress = 0;
    audio.sfx('quest');
    this.ui.questComplete(q);
    this.ui.updateQuest();
    this.ui.updateHUD();
    this.ui.updateSkillBar();
    this.save();
    setTimeout(() => {
      if (this.quest) this.ui.toast(`새 퀘스트: ${this.quest.title}`, 'good', 2600);
    }, 1800);
  }

  /* ── 상호작용 ─────────────────────────── */
  updateProximity() {
    if (this.paused || this.zoneChanging) return;
    const p = this.hero.position;
    let near = null;
    if (this.state.zone === 'luna') {
      for (const n of this.npcs || []) {
        const d = Math.hypot(n.mesh.position.x - p.x, n.mesh.position.z - p.z);
        if (d < n.r) { near = { type: n.kind, label: n.label, action: () => this.talkTo(n.kind, n.panel) }; break; }
      }
    }
    if (!near && this.oreNodes) {
      for (const ore of this.oreNodes) {
        if (ore.mined) continue;
        const d = Math.hypot(ore.x - p.x, ore.z - p.z);
        if (d < 3.0) { near = { type: 'ore', label: '광석 캐기 ⛏️', action: () => this.mine(ore) }; break; }
      }
    }
    const key = near && near.type + near.label;
    if (key !== this._nearKey) {
      this._nearKey = key;
      this.near = near;
      this.ui.setPrompt(near);
    }
  }

  mine(ore) {
    if (ore.mined) return;
    const zone = ZONE_BY_ID[this.state.zone];
    const table = (zone && zone.ores && zone.ores.types) || [['iron', 0.6], ['goldOre', 0.3], ['diamond', 0.1]];
    const roll = Math.random();
    let acc = 0, mat = table[0][0];
    for (const [id, ch] of table) { acc += ch; if (roll <= acc) { mat = id; break; } }
    const n = ri(1, mat === 'diamond' ? 1 : 2);
    ore.mined = true;
    ore.respawnT = 25;
    if (ore.mesh) ore.mesh.visible = false;
    this.addMaterial(mat, n);
    audio.sfx('pickup');
    this.fx.burst(new THREE.Vector3(ore.x, 1, ore.z), 0xcfd8e3, 14, 4);
    this.ui.toast(`${MATERIALS[mat].icon} ${MATERIALS[mat].name} ×${n} 채굴!`, 'good', 1600);
    this.questEvent('mine', n);
  }

  talkTo(kind, panel) {
    if (kind === 'guide') this.ui.openQuest();
    else if (kind === 'market') { this.ui.openPanel('market'); this.refreshMarket(); }
    else if (kind === 'daily') this.ui.openPanel('daily');
    else if (kind === 'dashMaster') this.ui.openPanel('dash');
    else this.ui.openPanel(panel || 'craft');
  }

  interact() {
    if (this.near && this.near.action) this.near.action();
  }

  travel(zoneId) {
    if (!ZONE_BY_ID[zoneId]) return;
    this.ui.closeAll();
    this.enterZone(zoneId, true);
  }

  /* ── 시설 이름 라벨 ───────────────────── */
  buildFacilityLabels() {
    const layer = document.getElementById('plateLayer');
    this.facLabels = FACILITIES.map((f) => {
      const el = document.createElement('div');
      el.className = 'faclabel';
      el.innerHTML = `<b>${f.icon} ${f.name}</b><small>${f.desc}</small>`;
      layer.appendChild(el);
      return { f, el };
    });
  }

  updateFacilityLabels() {
    if (!this.facLabels || !this.facLabels.length) return;
    const show = this.state.zone === 'luna';
    const w = window.innerWidth, h = window.innerHeight;
    const v = new THREE.Vector3();
    const list = [];
    for (const { f, el } of this.facLabels) {
      if (!show) { el.style.display = 'none'; continue; }
      v.set(f.x, 2.9, f.z).project(this.camera);
      const d = Math.hypot(f.x - this.hero.position.x, f.z - this.hero.position.z);
      if (v.z > 1 || d > 34) { el.style.display = 'none'; continue; }
      list.push({ el, d, x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h });
    }
    list.sort((a, b) => a.d - b.d);
    // 가까운 4곳만 — 라벨이 서로 겹쳐 마을이 답답해 보이지 않게
    list.forEach((it, i) => {
      if (i >= 4) { it.el.style.display = 'none'; return; }
      it.el.style.display = 'block';
      it.el.style.transform = `translate(-50%,-100%) translate(${it.x}px,${it.y}px)`;
      it.el.style.opacity = String(clamp(1.25 - it.d / 40, 0.35, 1));
      it.el.classList.toggle('near', it.d < 15);
    });
  }

  /* ── 카메라 ───────────────────────────── */
  snapCamera() {
    const p = this.hero.position;
    if (!this.camPivot) this.camPivot = new THREE.Vector3();
    this.camPivot.set(p.x, p.y + 2.55, p.z);
    const cp = Math.cos(this.cameraPitch);
    this.camera.position.set(
      this.camPivot.x + Math.sin(this.cameraYaw) * this.cameraDist * cp,
      this.camPivot.y + Math.sin(this.cameraPitch) * this.cameraDist - 1.9,
      this.camPivot.z + Math.cos(this.cameraYaw) * this.cameraDist * cp
    );
    this.camTarget.copy(this.camPivot);
    this.camera.lookAt(this.camTarget);
  }

  updateCamera(dt) {
    const p = this.hero.position;
    if (!this.camPivot) this.camPivot = new THREE.Vector3(p.x, p.y + 3.2, p.z);

    // 손가락 움직임을 그대로 따라간다 (1:1). 남은 입력만 아주 살짝 다듬는다.
    if (this.look.yaw !== 0 || this.look.pitch !== 0) {
      const ease = 1 - Math.exp(-dt * 60);
      this.cameraYaw += this.look.yaw * ease;
      this.cameraPitch = clamp(this.cameraPitch + this.look.pitch * ease, 0.03, 1.12);
      this.look.yaw *= (1 - ease);
      this.look.pitch *= (1 - ease);
      if (Math.abs(this.look.yaw) < 0.0002) this.look.yaw = 0;
      if (Math.abs(this.look.pitch) < 0.0002) this.look.pitch = 0;
    }

    // 시작점(pivot)만 부드럽게 따라가고, 회전은 지연 없이 (카메라가 손가락을 즉시 따라온다)
    const follow = 1 - Math.exp(-dt * 18);
    this.camPivot.x += (p.x - this.camPivot.x) * follow;
    this.camPivot.z += (p.z - this.camPivot.z) * follow;
    this.camPivot.y += (p.y + 2.55 - this.camPivot.y) * (1 - Math.exp(-dt * 10));

    const cp = Math.cos(this.cameraPitch);
    // 카메라가 건물·바위에 파묻히지 않게 — 시선 방향 벽까지만 물러난다
    const dirX = Math.sin(this.cameraYaw) * cp, dirZ = Math.cos(this.cameraYaw) * cp;
    let wantDist = this.cameraDist;
    if (this.zoneColliders && this.zoneColliders.length) {
      const ox = this.camPivot.x, oz = this.camPivot.z;
      for (const c of this.zoneColliders) {
        const r = (c.r || 1) + 0.9;
        const sx = ox - c.x, sz = oz - c.z;
        const b = sx * dirX + sz * dirZ;
        const cc = sx * sx + sz * sz - r * r;
        const disc = b * b - cc;
        if (disc < 0) continue;
        const t = -b - Math.sqrt(disc);
        if (t > 0.6 && t < wantDist) wantDist = t;
      }
    }
    // 너무 가까워지면 캐릭터가 화면을 덮으므로 최소 거리를 둔다
    if (wantDist < 6.2) wantDist = Math.min(this.cameraDist, 6.2);
    // 벽에 닿으면 즉시 당기고, 벗어나면 천천히 돌아온다
    const curDist = this._camDist === undefined ? wantDist : this._camDist;
    this._camDist = wantDist < curDist ? wantDist : lerp(curDist, wantDist, 1 - Math.exp(-dt * 3.2));
    const dist = this._camDist;
    _vDesired.set(
      this.camPivot.x + Math.sin(this.cameraYaw) * dist * cp,
      this.camPivot.y + Math.sin(this.cameraPitch) * dist - 1.9,
      this.camPivot.z + Math.cos(this.cameraYaw) * dist * cp
    );
    this.camera.position.copy(_vDesired);
    const shakeAmt = this.shake * 0.12;
    if (shakeAmt > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * shakeAmt;
      this.camera.position.y += (Math.random() - 0.5) * shakeAmt;
      this.camera.position.z += (Math.random() - 0.5) * shakeAmt * 0.5;
    }
    this.camTarget.copy(this.camPivot);
    this.camera.lookAt(this.camTarget);
    if (this.camera.position.y < 1.25) this.camera.position.y = 1.25;
  }

  /* ── 입력 ─────────────────────────────── */
  bindInput() {
    const el = this.canvas;
    const SENS = 0.0042;
    let lookId = null, lastX = 0, lastY = 0, moved = 0, lastT = 0;
    el.addEventListener('pointerdown', (e) => {
      audio.init();
      if (lookId !== null) return; // 두 번째 손가락은 시점 회전을 건드리지 않는다
      lookId = e.pointerId;
      lastX = e.clientX; lastY = e.clientY; moved = 0;
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lookId) return;
      const now = performance.now();
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      // 손가락 이동량을 그대로 회전으로 — 빠르게 돌려도 잘리지 않는다
      this.look.yaw -= dx * SENS;
      this.look.pitch += dy * SENS * 0.55;
      lastT = now;
    });
    const end = (e) => {
      if (lookId === null) return;
      if (e && e.pointerId !== undefined && e.pointerId !== lookId) return;
      const dist = moved;
      lookId = null;
      if (dist < 10) this.attack();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', (e) => { if (e.pointerId === lookId) lookId = null; });
    el.addEventListener('pointerleave', (e) => { if (e.pointerId === lookId) lookId = null; });

    window.addEventListener('keydown', (e) => {
      audio.init();
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === ' ') { e.preventDefault(); this.attack(); }
      if (e.key === 'Shift') this.dash();
      if (e.key === '1') this.castSkill(0);
      if (e.key === '2') this.castSkill(1);
      if (e.key === '3') this.castSkill(2);
      if (e.key === '4') this.castSkill(3);
      if (e.key === 'q') this.usePotion('hp');
      if (e.key === 'e') this.usePotion('mp');
      if (e.key === 'r') this.returnToTown();
      if (e.key === 'Escape') this.ui.closeAll();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
  }

  bindWindow() {
    this.resize = () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', this.resize);
    window.addEventListener('orientationchange', () => setTimeout(this.resize, 180));
    document.addEventListener('fullscreenchange', () => setTimeout(this.resize, 120));
    document.addEventListener('webkitfullscreenchange', () => setTimeout(this.resize, 120));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.save();
    });
    window.addEventListener('beforeunload', () => this.save());
  }

  /* ── 디버그/테스트 API ─────────────────── */
  debug() {
    const g = this;
    return {
      state: () => g.state,
      set: (patch) => { Object.assign(g.state, patch); g.ui.updateHUD(); g.ui.updateSkillBar(); },
      grant: (mats = {}, gold = 0) => {
        for (const [k, v] of Object.entries(mats)) {
          if (k === 'protect' || k === 'soup') g.state.items[k] = (g.state.items[k] || 0) + v;
          else g.state.materials[k] = (g.state.materials[k] || 0) + v;
        }
        g.state.gold += gold;
        g.ui.updateHUD();
      },
      levelTo: (n) => {
        while (g.state.level < n) { g.state.level++; g.state.sp += 3; }
        g.state.exp = 0;
        g.state.hp = g.maxHp;
        g.state.mp = g.maxMp;
        g.ui.updateHUD();
        g.save();
      },
      attack: () => g.attack(),
      cast: (i) => g.castSkill(i),
      dash: () => g.dash(),
      travel: (z) => g.travel(z),
      enter: (z) => g.enterZone(z, true),
      enterFrom: (z, from) => g.enterZone(z, true, from),
      craft: (id) => g.craft(id),
      craftNow: (id) => g.craftNow(id),
      finishCraft: () => g.finishCraft(),
      recombine: (id) => g.recombine(id),
      enhance: (id, p) => g.enhance(id, p),
      equip: (id) => g.equipWeapon(id),
      equipSkill: (slot, id) => g.equipSkill(slot, id),
      learnSkill: (id) => g.learnSkill(id),
      potion: (k) => g.usePotion(k),
      buy: (id) => g.buy(id),
      sell: (id, n) => g.sellMaterial(id, n),
      alchemy: (id) => g.alchemy(id),
      accessories: () => ({ owned: g.state.acc, equipped: g.state.accEquipped }),
      craftAcc: (id) => g.alchemy('acc_' + id),
      equipAcc: (uid) => g.equipAccessory(uid),
      unequipAcc: (uid) => g.unequipAccessory(uid),
      enhanceAcc: (uid) => g.enhanceAccessory(uid),
      salvage: (id) => g.salvage(id),
      daily: () => g.claimDaily(),
      upgradeDash: () => g.upgradeDash(),
      returnTown: () => g.returnToTown(),
      resetStats: () => g.useForgetSoup(),
      setQuality: (id, q) => { g.state.qual[id] = q; if (g.state.weapon === id) setHeroWeapon(g.hero, g.weaponDef, g.enh); g.ui.updateHUD(); },
      setEnh: (id, n) => { g.state.enh[id] = n; if (g.state.weapon === id) setHeroWeapon(g.hero, g.weaponDef, g.enh); g.ui.updateHUD(); },
      questJump: (i) => { g.state.questIndex = i; g.state.questProgress = 0; g.ui.updateQuest(); },
      questEvent: (kind, v) => g.questEvent(kind, v),
      killNearby: (n = 99) => {
        let count = 0;
        for (const m of g.monsters) {
          if (!m.dead && count < n) {
            const d = Math.hypot(m.mesh.position.x - g.hero.position.x, m.mesh.position.z - g.hero.position.z);
            if (d < 16) { m.hp = 1; g.damageMonster(m, 999999, {}); count++; }
          }
        }
        return count;
      },
      gatherAll: () => {
        g.monsters.forEach((m) => {
          if (m.dead) return;
          const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 3;
          m.mesh.position.set(g.hero.position.x + Math.cos(a) * r, 0, g.hero.position.z + Math.sin(a) * r);
        });
      },
      hurtBoss: (amt) => { if (g.boss && !g.boss.dead) g.damageMonster(g.boss, amt, {}); },
      forcePattern: () => { if (g.boss && !g.boss.dead) g.bossPattern(g.boss, 10); },
      forceGwangmyeong: () => { if (g.boss) { g.boss.gmT = 0.4; g.ui.gwangmyeong(true); } },
      setGuardianCycle: (t) => { if (g.boss) { g.boss.cycleT = t; } },
      bossYellow: () => !!(g.boss && g.boss.yellow),
      nearestFacility: () => { let best = null, bd = 1e9; for (const f of FACILITIES) { const d = Math.hypot(f.x - g.hero.position.x, f.z - g.hero.position.z); if (d < bd) { bd = d; best = f; } } return best; },
      bossInfo: () => (g.boss ? {
        name: g.boss.def.name, hp: g.boss.hp, maxHp: g.boss.maxHp, dead: g.boss.dead,
        casting: !!g.boss.casting, yellow: !!g.boss.yellow, vulnerable: g.boss.vulnerable,
        gmT: g.boss.gmT, pos: g.boss.mesh.position.toArray(), mechanic: g.boss.mechanic,
        respawnT: g.boss.respawnT
      } : null),
      gwangmyeongDebug: () => g._gmDebug || null,
      teleport: (x, z) => { g.hero.position.set(x, 0, z); },
      save: () => g.save(false),
      monsters: () => g.monsters.map((m) => ({ name: m.def.name, type: m.def.type, hp: m.hp, maxHp: m.maxHp, dead: m.dead, x: m.mesh.position.x, z: m.mesh.position.z })),
      npcPos: () => (g.npcs || []).map((n) => ({ kind: n.kind, x: n.mesh.position.x, z: n.mesh.position.z, label: n.label })),
      facilityPos: () => FACILITIES.map((f) => ({ id: f.id, x: f.x, z: f.z, name: f.name, panel: f.panel })),
      portalPos: () => g.zonePortals,
      orePos: () => (g.oreNodes || []).map((o) => ({ x: o.x, z: o.z, mined: o.mined })),
      mineNearest: () => { const o = (g.oreNodes || []).find((x) => !x.mined); if (o) g.mine(o); return !!o; },
      near: () => g._nearKey,
      interact: () => { if (g.near) g.near.action(); },
      openPanel: (p) => g.ui.openPanel(p),
      openQuest: () => g.ui.openQuest(),
      fx: () => g.fx,
      hero: () => g.hero.position.toArray(),
      camera: () => ({ yaw: g.cameraYaw, pitch: g.cameraPitch }),
      setCamera: (yaw, pitch) => { g.cameraYaw = yaw; g.cameraPitch = pitch; },
      faceAway: () => { if (g.boss) { const dx = g.boss.mesh.position.x - g.hero.position.x, dz = g.boss.mesh.position.z - g.hero.position.z; g.cameraYaw = Math.atan2(dx, dz); } },
      faceBoss: () => { if (g.boss) { const dx = g.boss.mesh.position.x - g.hero.position.x, dz = g.boss.mesh.position.z - g.hero.position.z; g.cameraYaw = Math.atan2(-dx, -dz); } },
      inCombat: () => g.inCombat,
      fps: () => g.fps || 0,
      shiftLock: (on) => { g.shiftLock = on !== false; },
      setHeroYaw: (y) => { g.heroYaw = y; g.hero.rotation.y = y; },
      setWalking: (w) => { g.walking = w; },
      drawCalls: () => g.renderer.info.render.calls,
      attackPower: () => g.atk,
      weaponInfo: () => ({ id: g.state.weapon, name: g.weaponDef.name, quality: g.quality, enh: g.enh, atk: weaponAtk(g.weaponDef, g.enh, g.quality), total: g.atk }),
      listItem: (kind, id, qty, price, q, e) => g.listItem(kind, id, qty, price, q, e),
      refreshMarket: () => g.refreshMarket(),
      market: () => g.market,
      aiRoster: () => g.aiRoster,
      aiRanking: () => g.aiRanking,
      aiAgents: () => g.aiAgents.map((a) => ({
        id: a.id, name: a.name, goal: a.goal, level: a.level, status: a.localStatus,
        x: a.mesh.position.x, z: a.mesh.position.z, target: a.target ? a.target.def.name : null,
        targetHp: a.target ? a.target.hp : null, attacking: a.attackT > 0
      })),
      aiStats: () => ({ kills: g.aiKillCount, hits: g.aiHitCount }),
      weakenMonsters: (hp = 1) => { g.monsters.forEach((m) => { if (!m.dead) m.hp = Math.min(m.hp, hp); }); },
      fetchAi: () => g.fetchAi(),
      goAi: (i = 0, d = 8) => {
        const a = g.aiAgents[i];
        if (!a) return null;
        const ang = rand(0, Math.PI * 2);
        g.hero.position.set(a.mesh.position.x + Math.cos(ang) * d, 0, a.mesh.position.z + Math.sin(ang) * d);
        g.snapCamera();
        return { x: a.mesh.position.x, z: a.mesh.position.z };
      },
      lookAi: (i = 0) => {
        const a = g.aiAgents[i];
        if (!a) return false;
        const dx = a.mesh.position.x - g.hero.position.x, dz = a.mesh.position.z - g.hero.position.z;
        g.cameraYaw = Math.atan2(dx, dz) + Math.PI;
        g.snapCamera();
        return true;
      },
      buffs: () => ({ ...g.buffs }),
      debuffs: () => ({ ...g.debuffs }),
      hurt: (n) => g.hurtPlayer(n, g.hero.position),
      craftInfo: () => g.state.crafting,
      dailyAvailable: () => g.dailyAvailable()
    };
  }
}
