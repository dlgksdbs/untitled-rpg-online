/* 게임 코어: 3D 판타지 액션 RPG — 이동·전투·스킬·구역·보스·저장 */
import * as THREE from '../vendor/three.module.min.js';
import {
  WEAPONS, MATERIALS, SKILLS, ZONES, ZONE_BY_ID, QUESTS, SHOP, SHOP_MATS, GATES,
  XP_TABLE, MAX_ENHANCE, enhanceCost, weaponAtk, STATS
} from './data.js';
import { makeHero, setHeroWeapon, makeMonster, makeNpc, box, sph } from './actors.js';
import { buildZone, makeClouds, updateClouds, updateAmbient } from './world.js';
import { FX } from './fx.js';
import { Nameplates } from './plates.js';
import { audio } from './audio.js';

const SAVE_KEY = 'urg.save.v2';
const KEY_KEY = 'urg.key';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const WEAPON_BY_ID = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

export class Game {
  constructor(ui) {
    this.ui = ui;
    this.canvas = document.getElementById('scene');
    this.layer = document.getElementById('dmgLayer');
    this.state = this.defaultState();
    this.selected = { weapon: 'wood' };
    this.monsters = [];
    this.boss = null;
    this.telegraphs = [];
    this.fields = [];
    this.near = null;
    this.promptLock = 0;
    this.keys = {};
    this.clock = new THREE.Clock();
    this.time = 0;
    this.paused = true;
    this.started = false;
    this.cd = { attack: 0, dash: 0, skills: [0, 0, 0], potion: 0 };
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
    this.buffs = { def: 0, defT: 0 };
    this.hitStop = 0;
    this.shake = 0;
    this.cameraYaw = Math.PI;
    this.cameraPitch = 0.5;
    this.cameraDist = 11.6;
    this.cameraPos = new THREE.Vector3();
    this.camTarget = new THREE.Vector3();
    this.tipsShown = {};
    this.fpsAcc = 0;
    this.debugFast = false;
    this.market = { listings: [], mine: [], online: [], connected: false, busy: false };
  }

  defaultState() {
    return {
      name: '한윤',
      level: 1,
      exp: 0,
      sp: 0,
      gold: 150,
      stats: { str: 0, vit: 0, int: 0, dex: 0 },
      hp: 134,
      mp: 64,
      weapon: 'wood',
      owned: ['wood'],
      enh: {},
      materials: {},
      potions: { hp: 3, mp: 2 },
      skillsOwned: ['strike'],
      skillsEquipped: ['strike', null, null],
      questIndex: 0,
      questProgress: 0,
      questDone: [],
      zone: 'village',
      playSec: 0,
      bossKilled: {},
      kills: 0,
      muted: false
    };
  }

  /* ── 파생 능력치 ─────────────────────────── */
  get weaponDef() { return WEAPON_BY_ID[this.state.weapon] || WEAPONS[0]; }
  get enh() { return this.state.enh[this.state.weapon] || 0; }
  get atk() {
    const s = this.state;
    return Math.round(weaponAtk(this.weaponDef, this.enh) * (1 + s.stats.str * 0.03) + s.level * 0.9);
  }
  get maxHp() {
    const s = this.state;
    return Math.round(120 + s.level * 14 + s.stats.vit * 16);
  }
  get maxMp() {
    const s = this.state;
    return Math.round(60 + s.level * 4 + s.stats.int * 10);
  }
  get def() { return 4 + this.state.level * 1.2 + this.state.stats.vit * 0.6; }
  get speed() { return 8.6 + this.state.stats.dex * 0.12; }
  get crit() { return clamp(0.05 + this.state.stats.dex * 0.012, 0, 0.55); }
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
    this.hero.position.set(0, 0, 4);
    this.scene.add(this.hero);
    this.playerPos = this.hero.position;
    this.heroYaw = Math.PI;
    this.bindInput();
    this.bindWindow();

    await this.loadSave();
    this.applyMute();
    this.enterZone(this.state.zone, true);

    this.paused = true; // 시작 카드에서 '모험 시작'을 누르면 움직인다
    this.started = true;
    this.ui.updateHUD();
    this.ui.updateSkillBar();
    this.ui.setZone(this.zoneDef);
    this.loop();
  }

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
      } else if (msg.type === 'wallet') {
        if (msg.bought && msg.wallet) this.applyWallet(msg.wallet);
        if (msg.bought) {
          this.ui.toast(`「${msg.bought.label}」이(가) 팔렸어요! 🪙 ${msg.bought.price.toLocaleString()}`, 'good', 3200);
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
    if (w.enh) s.enh = { ...w.enh };
    if (w.potions) s.potions = { ...w.potions };
    if (Array.isArray(w.skillsOwned)) s.skillsOwned = w.skillsOwned.slice();
    if (Array.isArray(w.skillsEquipped)) s.skillsEquipped = w.skillsEquipped.slice(0, 3);
    if (w.weapon && WEAPON_BY_ID[w.weapon]) s.weapon = w.weapon;
    if (!s.owned.includes('wood')) s.owned.unshift('wood');
    if (!s.owned.includes(s.weapon)) s.weapon = 'wood';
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
      if (w) out.push({ kind: 'weapon', id, label: w.name, icon: '⚔️', qty: 1, sub: `공격력 ${weaponAtk(w, s.enh[id] || 0)}` });
    }
    for (const sid of s.skillsOwned) {
      if (s.skillsEquipped.includes(sid)) continue;
      const sk = SKILLS[sid];
      if (sk) out.push({ kind: 'skill', id: sid, label: sk.name + ' 스킬북', icon: sk.icon, qty: 1, sub: `마나 ${sk.mana} · 쿨 ${sk.cd}초` });
    }
    for (const [id, n] of Object.entries(s.materials)) {
      if (!n || !MATERIALS[id]) continue;
      out.push({ kind: 'material', id, label: MATERIALS[id].name, icon: MATERIALS[id].icon, qty: n, sub: `${n}개 보유` });
    }
    return out;
  }

  async listItem(kind, id, qty, price) {
    if (this.market.busy) return;
    this.market.busy = true;
    await this.pushSave();
    try {
      const res = await fetch('/api/market/list', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: this.playerKey(), item: { kind, id }, qty, price })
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xbfe5ff);
    this.scene.fog = new THREE.Fog(0xdcf1ff, 80, 300);

    this.camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 420);
    this.camera.position.set(0, 10, 22);

    this.hemi = new THREE.HemisphereLight(0xdff3ff, 0x9fbf8f, 0.95);
    this.scene.add(this.hemi);
    this.ambientLight = new THREE.AmbientLight(0x2a3446, 0.35);
    this.scene.add(this.ambientLight);
    const sun = new THREE.DirectionalLight(0xfff2d0, 1.85);
    sun.position.set(18, 26, 12);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -48;
    sun.shadow.camera.right = 48;
    sun.shadow.camera.top = 48;
    sun.shadow.camera.bottom = -48;
    sun.shadow.camera.far = 140;
    sun.shadow.bias = -0.0008;
    this.sun = sun;
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xbfe0ff, 0.55);
    fill.position.set(-14, 10, -10);
    this.scene.add(fill);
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
      try {
        const s = JSON.parse(raw);
        this.state = Object.assign(this.defaultState(), s);
        this.state.stats = Object.assign({ str: 0, vit: 0, int: 0, dex: 0 }, s.stats || {});
        this.state.atkCache = undefined;
      } catch (e) { /* ignore */ }
    } else {
      try {
        const res = await fetch('/api/load?key=' + encodeURIComponent(this.playerKey()));
        const j = await res.json();
        if (j && j.found && j.save) {
          this.state = Object.assign(this.defaultState(), j.save);
          this.ui.toast('저장된 모험을 이어서 시작해요 ☁️', 'good');
        }
      } catch (e) { /* offline */ }
    }
    // 안전 보정
    this.state.hp = clamp(this.state.hp || this.maxHp, 1, this.maxHp);
    this.state.mp = clamp(this.state.mp ?? this.maxMp, 0, this.maxMp);
    if (!WEAPON_BY_ID[this.state.weapon]) this.state.weapon = 'wood';
    if (!Array.isArray(this.state.owned) || !this.state.owned.length) this.state.owned = ['wood'];
    if (!Array.isArray(this.state.skillsEquipped)) this.state.skillsEquipped = ['strike', null, null];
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
          body: JSON.stringify({
            key: this.playerKey(), name: this.state.name, save: this.state
          })
        });
      } catch (e) { /* offline */ }
    }, 1200);
  }

  /* ── 사냥터 이동 ─────────────────────────── */
  enterZone(zoneId, instant = false, from = null) {
    const z = ZONE_BY_ID[zoneId] || ZONES[0];
    if (this.zoneChanging) return;          // 페이드 중 재진입 방지
    const prevZone = this.state.zone;
    const doIt = () => {
      this.state.zone = zoneId;
      this.zoneChanging = false;
      // 정리
      if (this.zoneGroup) {
        this.scene.remove(this.zoneGroup);
        this.zoneGroup.traverse((o) => {
          if (o.geometry) o.geometry.dispose();
          if (o.material) {
            const ms = Array.isArray(o.material) ? o.material : [o.material];
            ms.forEach((m) => m.dispose());
          }
        });
      }
      this.monsters.forEach((m) => {
        this.zoneGroup && this.zoneGroup.remove(m.mesh);
        this.scene.remove(m.mesh);
        m.mesh.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
      });
      this.monsters = [];
      this.plates.clear();
      if (this.boss) { this.scene.remove(this.boss.mesh); this.boss = null; }
      this.telegraphs.forEach((t) => { this.scene.remove(t.mesh); if (t.mesh.geometry) t.mesh.geometry.dispose(); });
      this.telegraphs = [];
      this.fields.forEach((f) => { this.scene.remove(f.mesh); if (f.mesh.geometry) f.mesh.geometry.dispose(); });
      this.fields = [];
      this.ui.hideBossBar();

      const built = buildZone(zoneId);
      this.zoneGroup = built.group;
      this.scene.add(this.zoneGroup);
      this.ambient = built.ambient;
      this.zoneColliders = built.colliders;
      this.zoneRadius = built.radius || (zoneId === 'village' ? 60 : 68);
      this.zonePortals = built.portals;

      this.scene.background.setHex(z.palette.sky);
      this.scene.fog.color.setHex(z.palette.fog);
      this.hemi.color.setHex(z.palette.sky);
      this.hemi.groundColor.setHex(z.palette.ground);
      const lightCfg = {
        village: [1.0, 1.9, 0xfff1d6], forest: [0.95, 1.7, 0xfff1d6],
        cave: [1.0, 0.6, 0xa8c8e8], desert: [1.05, 2.0, 0xffe2b0],
        spring: [0.85, 1.2, 0xffb48a], dojo: [0.95, 1.6, 0xffe6d8],
        winter: [1.05, 1.5, 0xdfeeff]
      }[zoneId] || [1.0, 1.7, 0xffffff];
      this.hemi.intensity = lightCfg[0];
      this.sun.intensity = lightCfg[1];
      this.sun.color.setHex(lightCfg[2]);
      this.ambientLight.intensity = zoneId === 'cave' ? 1.0 : 0.3;
      this.ambientLight.color.setHex(zoneId === 'cave' ? 0x6f88a8 : 0x2a3446);
      this.camera.far = zoneId === 'cave' ? 260 : 420;
      this.camera.updateProjectionMatrix();

      this.spawnNpcs(zoneId);
      this.spawnMonsters(z);
      this.spawnBoss(z);

      // 사냥터별 입구 지점: 걸어 들어온 문이 있으면 그 안쪽에서 시작한다
      const spawns = {
        village: [3.4, 12], forest: [0, 26], cave: [0, 22], desert: [0, 22],
        spring: [0, 22], dojo: [0, 26], winter: [0, 26]
      };
      const sp = spawns[zoneId] || [0, 10];
      let sx = sp[0], sz = sp[1];
      let camYaw = 0;
      if (from) {
        const gate = (built.portals || []).find((pt) => pt.to === from);
        if (gate) {
          const len = Math.hypot(gate.x, gate.z) || 1;
          const inx = -gate.x / len, inz = -gate.z / len;
          sx = gate.x + inx * 7.5;
          sz = gate.z + inz * 7.5;
          camYaw = Math.atan2(-inx, -inz);
        }
      }
      this.hero.position.set(sx, 0, sz);
      this.heroYaw = camYaw + Math.PI;      // 카메라 정면(안쪽)을 바라본다
      this.hero.rotation.set(0, this.heroYaw, 0);
      this.heroDown = 0;
      this.cameraYaw = camYaw;
      this.cameraPitch = 0.42;
      this.portalLock = 1.8;                // 문에 바로 다시 빨려들지 않도록
      this.state.hp = clamp(this.state.hp, 1, this.maxHp);
      audio.setZone(zoneId);
      this.sendPresence();
      this.ui.setZone(z);
      this.ui.updateHUD();
      this.ui.updateSkillBar();
      this.ui.closeAll();
      this.save();
    };
    if (instant) { this.zoneChanging = false; return doIt(); }
    this.zoneChanging = true;
    this.ui.fade(true);
    setTimeout(() => { doIt(); this.ui.fade(false); }, 330);
  }

  spawnNpcs(zoneId) {
    this.npcs = [];
    if (zoneId !== 'village') return;
    const luna = makeNpc('luna');
    luna.position.set(3.0, 0, -3.0);
    luna.rotation.y = Math.PI;
    this.zoneGroup.add(luna);
    this.npcs.push({ kind: 'luna', mesh: luna, r: 2.6, label: '길잡이 이슬' });

    const popo = makeNpc('popo');
    popo.position.set(-8.6, 0, 6.2);
    popo.rotation.y = -0.7;
    this.zoneGroup.add(popo);
    this.npcs.push({ kind: 'popo', mesh: popo, r: 2.8, label: '대장장이 포포' });

    const merchant = makeNpc('merchant');
    merchant.position.set(8.4, 0, 2.4);
    merchant.rotation.y = Math.PI;
    this.zoneGroup.add(merchant);
    this.npcs.push({ kind: 'shop', mesh: merchant, r: 2.6, label: '상인 코코' });

    const broker = makeNpc('broker');
    broker.position.set(11.6, 0, -5.6);
    broker.rotation.y = Math.PI;
    this.zoneGroup.add(broker);
    this.npcs.push({ kind: 'market', mesh: broker, r: 2.8, label: '거래소 지기 미로' });

    // 반짝이는 안내 표시
    this.npcs.forEach((n) => {
      const mark = new THREE.Group();
      const ball = sph(0.16, 0xffe4a0, { emissive: 0xffd060, emissiveIntensity: 1 }, 8);
      mark.add(ball);
      mark.position.y = 2.35;
      n.mesh.add(mark);
      n.mark = mark;
    });
  }

  spawnMonsters(z) {
    if (z.safe) return;
    const radius = this.zoneRadius || 68;
    // 몬스터 무리(야영지) 5곳을 잡고 그 주변에 배치한다
    const camps = [];
    const gatesNow = this.zonePortals || [];
    let guard = 0;
    while (camps.length < 5 && guard++ < 60) {
      const a = Math.random() * Math.PI * 2;
      const r = rand(24, radius - 12);
      const x = Math.cos(a) * r, zz = Math.sin(a) * r;
      if (Math.hypot(x, zz - 24) < 16) continue;                 // 입구 앞은 비워 둔다
      if (gatesNow.some((g) => Math.hypot(g.x - x, g.z - zz) < 20)) continue;  // 문·길 위에는 무리 금지
      if (camps.some((c) => Math.hypot(c.x - x, c.z - zz) < 18)) continue;
      camps.push({ x, z: zz });
    }
    let k = 0;
    for (const def of z.monsters || []) {
      for (let i = 0; i < def.count; i++) {
        const camp = camps[k % camps.length] || { x: 0, z: 30 };
        k++;
        const a = Math.random() * Math.PI * 2;
        const d = rand(1.5, 9);
        this.addMonster(def, z, camp.x + Math.cos(a) * d, camp.z + Math.sin(a) * d);
      }
    }
  }
  addMonster(def, zone, atX, atZ) {
    const style = {
      scale: def.scale || 1,
      armor: def.armor,
      crystal: def.crystal,
      magma: def.magma,
      elite: def.elite,
      color: def.color
    };
    const mesh = makeMonster(def.type, style);
    let px = atX, pz = atZ;
    if (px === undefined) {
      let guard = 0;
      do {
        const a = Math.random() * Math.PI * 2;
        const r = rand(16, Math.max(24, (this.zoneRadius || 68) - 10));
        px = Math.cos(a) * r; pz = Math.sin(a) * r;
      } while (Math.hypot(px, pz - 22) < 12 && guard++ < 20);
    }
    mesh.position.set(px, 0, pz);
    this.zoneGroup.add(mesh);
    const hpScale = 1 + (zone.rec || 1) * 0.01;
    const m = {
      def, mesh,
      hp: Math.round(def.hp * hpScale), maxHp: Math.round(def.hp * hpScale),
      anchor: mesh.position.clone(),
      state: 'idle', attackCd: rand(1, 3), wanderT: 0, wanderDir: rand(0, 6.28),
      dead: false, respawnT: 0, bob: rand(0, 6.28), slowT: 0, hitT: 0, deadT: 0,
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
    const mesh = makeMonster(b.type, { scale: (b.scale || 1.5) * 0.86 });
    const pos = z.id === 'dojo' ? new THREE.Vector3(0, 0, -16) : new THREE.Vector3(0, 0, -26);
    mesh.position.copy(pos);
    this.zoneGroup.add(mesh);
    this.boss = {
      def: b, mesh, hp: b.hp, maxHp: b.hp, state: 'idle', patternT: 3, attackCd: 2,
      anchor: pos.clone(), dead: false, hitT: 0, deadT: 0, phase: 1, yaw: 0, slowT: 0
    };
    this.ui.hideBossBar();
  }

  /* ── 업데이트 루프 ───────────────────────── */
  loop() {
    requestAnimationFrame(() => this.loop());
    const dtRaw = Math.min(this.clock.getDelta(), 0.05);
    if (this.paused || (this.ui && this.ui.modalOpen)) { this.renderer.render(this.scene, this.camera); return; }
    const dt = this.hitStop > 0 ? dtRaw * 0.15 : dtRaw;
    this.hitStop = Math.max(0, this.hitStop - dtRaw);
    this.time += dt;
    this.state.playSec += dtRaw;

    this.updatePlayer(dt);
    this.updateMonsters(dt);
    this.updateBoss(dt);
    this.updateTelegraphs(dt);
    this.updateFields(dt);
    this.updateCamera(dt);
    this.plates.update(this.monsters, this.boss, this.hero, this.state.name, this.state.level);
    this.updateAmbientWorld(dt);
    this.fx.update(dtRaw);
    this.updateCooldowns(dtRaw);
    this.updateProximity();
    this.autoSaveTick(dtRaw);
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
    this.shake = Math.max(0, this.shake - dt * 3);
    if (this.promptLock > 0) this.promptLock -= dt;
    if (this.portalLock > 0) this.portalLock -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    if (this.boss && this.boss.slowT > 0) this.boss.slowT -= dt;

    // 자연 회복: 체력은 천천히, 마나는 전투 중에도 조금씩
    const s = this.state;
    if (s.hp < this.maxHp) s.hp = Math.min(this.maxHp, s.hp + this.maxHp * 0.006 * (this.inCombat ? 0.5 : 1.6) * dt);
    if (s.mp < this.maxMp) s.mp = Math.min(this.maxMp, s.mp + (1.6 + s.stats.int * 0.12) * dt);
    this.ui.updateBars();
  }

  autoSaveTick(dt) {
    this._saveAcc = (this._saveAcc || 0) + dt;
    if (this._saveAcc > 15) {
      this._saveAcc = 0;
      this.save();
    }
  }

  updateAmbientWorld(dt) {
    updateClouds(this.clouds, dt);
    updateAmbient(this.ambient, dt, this.time);
    // 온천 김, 모닥불 흔들림
    if (this.zoneGroup) {
      this.zoneGroup.traverse((o) => {
        if (o.userData && o.userData.flame) {
          o.userData.flame.scale.y = 1.4 + Math.sin(this.time * 8) * 0.15;
        }
      });
    }
    if (this.ambient && this.ambient.petal) {
      const l = this.ambient.petal.material;
      if (l) l.opacity = 0.55 + Math.sin(this.time * 0.7) * 0.1;
    }
    if (this.npcs) this.npcs.forEach((n) => { if (n.mark) n.mark.position.y = 2.35 + Math.sin(this.time * 2) * 0.12; });
  }

  /* ── 플레이어 ─────────────────────────── */
  updatePlayer(dt) {
    const s = this.state;
    const hero = this.hero;
    const p = hero.position;
    let mx = 0, mz = 0;
    if (this.joystick.active) {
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
      speed = 34;
      moveDir.copy(this.dashDir);
    }
    if (mag > 0.08 || this.dashT > 0) {
      const v = moveDir.clone().normalize().multiplyScalar(speed * dt);
      p.add(v);
      this.walking = Math.min(1, (this.walking || 0) + dt * 8);
    } else {
      this.walking = Math.max(0, (this.walking || 0) - dt * 8);
    }

    /* 쉬프트락: 캐릭터 정면은 항상 카메라가 보는 방향으로 고정.
       이동은 카메라 기준 전후·좌우(스트레이프), 공격도 정면으로 나간다. */
    const lockYaw = this.cameraYaw + Math.PI;
    if (this.shiftLock !== false) this.heroYaw = this.lerpAngle(this.heroYaw, lockYaw, Math.min(1, dt * 16));

    // 경계·장애물
    const rr = Math.hypot(p.x, p.z);
    const limit = this.zoneRadius || 26;
    if (rr > limit) { p.x *= limit / rr; p.z *= limit / rr; }
    for (const c of this.zoneColliders || []) {
      const dx = p.x - c.x, dz = p.z - c.z;
      const d = Math.hypot(dx, dz);
      const min = c.r + 0.45;
      if (d < min && d > 0.001) {
        p.x = c.x + (dx / d) * min;
        p.z = c.z + (dz / d) * min;
      }
    }
    // 몬스터와는 살짝 밀쳐지기만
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

    // 먼지/꽃잎 발자국
    const w = this.walking || 0;
    if (w > 0.6 && Math.random() < dt * 8) {
      this.fx.petalBurst(new THREE.Vector3(p.x, 0.1, p.z), 0xffe9f0, 2);
    }
  }

  /* ── 전사 모션: 대기 · 걷기 · 3단 콤보 · 대시 · 피격 · 쓰러짐 ── */
  animateHero(dt) {
    const parts = this.hero.userData.parts;
    const w = this.walking || 0;
    const t = this.time;
    const run = w * w;

    // 걷기 위상: 걸음이 빨라질수록 빨라지고, 쉴 때는 천천히 흔들린다
    this.walkPhase += dt * (4.6 + w * 5.6);
    const ph = this.walkPhase;
    const step = Math.sin(ph);
    const step2 = Math.sin(ph * 2);
    const breathe = Math.sin(t * 1.6) * 0.012;

    // 기본 자세로 부드럽게 복귀
    const ease = Math.min(1, dt * 12);
    const to = (obj, prop, target) => { obj[prop] = lerp(obj[prop], target, ease); };

    // 다리
    to(parts.legL.rotation, 'x', step * 0.72 * w + run * 0.08);
    to(parts.legR.rotation, 'x', -step * 0.72 * w - run * 0.08);
    to(parts.legL.rotation, 'z', 0.03 + step2 * 0.03 * w);
    to(parts.legR.rotation, 'z', -0.03 - step2 * 0.03 * w);

    // 팔: 왼팔은 크게, 검을 쥔 오른팔은 무게감 있게
    to(parts.armL.rotation, 'x', -step * 0.62 * w - 0.06 + Math.sin(t * 1.6 + 0.8) * 0.025);
    to(parts.armL.rotation, 'z', 0.08 + w * 0.05);
    to(parts.armR.rotation, 'x', step * 0.2 * w - 0.16);
    to(parts.armR.rotation, 'z', 0.05 + Math.sin(t * 1.4) * 0.02);

    // 몸통·어깨 비틀기, 머리 반대 흔들림
    to(parts.torso.rotation, 'y', -step * 0.13 * w);
    to(parts.torso.rotation, 'z', step * 0.05 * w);
    to(parts.torso.rotation, 'x', 0);
    to(parts.body.rotation, 'y', step * 0.05 * w);
    to(parts.body.rotation, 'x', 0);
    to(parts.body.rotation, 'z', 0);
    to(parts.head.rotation, 'y', -step * 0.05 * w + Math.sin(t * 0.55) * 0.07 * (1 - w));
    to(parts.head.rotation, 'x', -w * 0.05);
    parts.body.position.y = Math.abs(Math.cos(ph)) * 0.055 * w + breathe;

    // 망토: 바람 + 걸음에 따라 펄럭
    parts.cape.rotation.x = 0.12 + w * 0.32 + Math.sin(t * 2.6 + 0.5) * 0.05;
    parts.cape.rotation.z = Math.sin(t * 1.9 + 0.3) * 0.05 + step * 0.04 * w;

    // 공격 모션 (3단 콤보: 횡베기 → 대각베기 → 내려베기)
    if (this.attackAnim > 0) {
      const k = Math.min(1, 1 - this.attackAnim / this.attackDur);
      const e = Math.sin(k * Math.PI);
      const wind = Math.sin(Math.min(1, k * 2.6) * Math.PI * 0.5);
      const idx = this.attackStage || 0;
      const aR = parts.armR.rotation, tR = parts.torso.rotation;
      if (idx === 0) {
        aR.x = -0.5 - e * 1.15;
        aR.z = -0.55 + e * 1.5;
        tR.y = -0.22 + e * 0.66;
        tR.z = -0.06 + e * 0.12;
        parts.armL.rotation.x = -0.15 - e * 0.5;
        parts.legL.rotation.x = 0.18 * e;
        parts.legR.rotation.x = -0.22 * e;
      } else if (idx === 1) {
        aR.x = -1.55 + e * 1.5;
        aR.z = 0.6 - e * 1.15;
        tR.y = 0.24 - e * 0.55;
        tR.z = 0.08 - e * 0.12;
        parts.armL.rotation.x = -0.5 - e * 0.35;
        parts.legL.rotation.x = -0.2 * e;
        parts.legR.rotation.x = 0.24 * e;
      } else {
        aR.x = -3.05 * wind + Math.pow(e, 1.6) * 3.25;
        aR.z = -0.1;
        tR.x = -0.2 * wind + e * 0.36;
        tR.y = -e * 0.12;
        tR.z = 0;
        parts.armL.rotation.x = -0.9 * wind + e * 0.55;
        parts.body.rotation.x = -0.06 + e * 0.22;
        parts.legL.rotation.x = 0.3 * e;
        parts.legR.rotation.x = -0.34 * e;
      }
    }

    // 대시: 앞으로 숙이며 팔을 뒤로
    if (this.dashT > 0) {
      const d = Math.min(1, this.dashT / 0.28);
      parts.body.rotation.x = -0.42 * d;
      parts.armL.rotation.x = 1.1 * d;
      parts.armR.rotation.x = 0.9 * d;
      parts.legL.rotation.x = 0.6 * d;
      parts.legR.rotation.x = -0.5 * d;
      parts.cape.rotation.x = 0.12 + d * 0.7;
    }

    // 피격: 짧은 움츠림
    if (this.hurtT > 0) {
      const h = this.hurtT / 0.3;
      parts.body.rotation.z = Math.sin(this.hurtT * 42) * 0.1 * h;
      parts.torso.rotation.x = 0.18 * h;
      parts.head.rotation.x = 0.22 * h;
    }

    // 쓰러짐: 옆으로 넘어가며 주저앉음
    if (this.heroDown > 0) {
      this.heroDown = Math.max(0, this.heroDown - dt);
      const fall = 1 - this.heroDown / 0.7;
      this.hero.rotation.z = Math.min(1.45, fall * 2.2);
      parts.body.position.y = -Math.min(0.75, fall * 1.1);
      parts.legL.rotation.x = 0.5 * fall;
      parts.legR.rotation.x = -0.35 * fall;
    } else if (this.hero.rotation.z !== 0) {
      this.hero.rotation.z = lerp(this.hero.rotation.z, 0, Math.min(1, dt * 8));
      parts.body.position.y = lerp(parts.body.position.y, 0, Math.min(1, dt * 8));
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
            mesh.position.set(m.anchor.x + Math.cos(a) * r, 0, m.anchor.z + Math.sin(a) * r);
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
      if (m.slowT > 0) m.slowT -= dt;
      const dx = p.x - mesh.position.x, dz = p.z - mesh.position.z;
      const dist = Math.hypot(dx, dz);
      m.bob += dt * 3;
      const parts = mesh.userData.parts || {};
      const baseY = m.def.fly ? 1.6 + Math.sin(m.bob) * 0.25 : Math.abs(Math.sin(m.bob)) * 0.06;

      if (dist < 14 && dist > 0.1) {
        this.inCombat = true;
        m.state = 'chase';
        const sp = (m.def.speed || 2) * (m.slowT > 0 ? 0.45 : 1);
        if (dist > 1.35 * (m.def.scale || 1)) {
          mesh.position.x += (dx / dist) * sp * dt;
          mesh.position.z += (dz / dist) * sp * dt;
          m.yaw = this.lerpAngle(m.yaw, Math.atan2(dx, dz), Math.min(1, dt * 8));
        }
        m.attackCd -= dt;
        if (dist < 2.0 + (m.def.scale || 1) * 0.4 && m.attackCd <= 0) {
          m.attackCd = rand(1.7, 2.6);
          m.windup = 0.35;
          m.attackAnim = 0.4;
        }
        if (m.windup > 0) {
          m.windup -= dt;
          if (m.windup <= 0 && dist < 2.6 + (m.def.scale || 1) * 0.4) {
            this.hurtPlayer((m.def.atk || 5) * rand(0.85, 1.15), mesh.position);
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
      // 피격 흔들림
      if (m.hitT > 0) {
        const k = m.hitT / 0.18;
        mesh.position.x += Math.sin(m.hitT * 90) * 0.012 * k;
      }
      // 걷기 흔들
      if (parts.body) {
        parts.body.rotation.z = Math.sin(m.bob * 1.6) * 0.06;
      }
      // 다리·팔 스윙 (걷기/추격) · 공격 휘두름
      const chase = m.state === 'chase';
      m.walkPh = (m.walkPh || 0) + dt * (chase ? (m.def.speed || 2) * 2.6 : 1.6);
      const sw = Math.sin(m.walkPh) * (chase ? 0.46 : 0.12);
      if (parts.legL) parts.legL.rotation.x = sw;
      if (parts.legR) parts.legR.rotation.x = -sw;
      if (parts.armL) parts.armL.rotation.x = -sw * 0.8;
      if (m.attackAnim > 0) {
        if (parts.armR) {
          const sweep = Math.sin((1 - m.attackAnim / 0.4) * Math.PI);
          parts.armR.rotation.x = -1.6 + sweep * 2.2;
          parts.armR.rotation.z = 0.1 + sweep * 0.5;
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
  }

  /* ── 보스 ─────────────────────────────── */
  updateBoss(dt) {
    const b = this.boss;
    if (!b || b.dead) {
      if (b && b.dead) {
        b.deadT += dt;
        b.mesh.rotation.z = lerp(b.mesh.rotation.z, 1.4, Math.min(1, dt * 3));
        b.mesh.position.y = lerp(b.mesh.position.y, -0.5, Math.min(1, dt * 1.6));
        if (b.deadT > 2.2) this.ui.hideBossBar();
      }
      return;
    }
    const p = this.hero.position;
    const mesh = b.mesh;
    const dx = p.x - mesh.position.x, dz = p.z - mesh.position.z;
    const dist = Math.hypot(dx, dz);
    b.hitT = Math.max(0, b.hitT - dt);
    if (b.slowT > 0) b.slowT -= dt;

    if (dist < 26) {
      this.inCombat = true;
      this.ui.showBossBar(b);
      if (b.yaw === undefined) b.yaw = 0;
      b.yaw = this.lerpAngle(b.yaw, Math.atan2(dx, dz), Math.min(1, dt * 4));
      mesh.rotation.y = b.yaw;
      mesh.position.y = Math.sin(this.time * 2) * 0.03;

      // 접근
      if (dist > 3.2 && !b.casting) {
        const sp = (b.def.scale > 1.7 ? 2.4 : 3.2) * (b.slowT > 0 ? 0.5 : 1);
        mesh.position.x += (dx / dist) * sp * dt;
        mesh.position.z += (dz / dist) * sp * dt;
      }

      b.phase = b.hp / b.maxHp < 0.5 ? 2 : 1;
      b.patternT -= dt;
      if (b.patternT <= 0 && !b.casting) {
        b.patternT = b.phase === 2 ? rand(2.4, 3.4) : rand(3.2, 4.4);
        this.bossPattern(b, dist);
      }
      // 근접 콤보
      b.attackCd -= dt;
      if (dist < 3.4 && b.attackCd <= 0 && !b.casting) {
        b.attackCd = rand(2.2, 3.2);
        this.bossMelee(b);
      }
    } else {
      this.ui.hideBossBar();
      b.patternT = Math.max(b.patternT, 2);
    }
  }

  bossMelee(b) {
    const p = this.hero.position;
    const dx = p.x - b.mesh.position.x, dz = p.z - b.mesh.position.z;
    if (Math.hypot(dx, dz) > 4.2) return;
    this.fx.slash(b.mesh.position, b.yaw, 0xffb7cd, 3.6, 120, 0.3);
    this.hurtPlayer(b.def.atk * 0.55 * rand(0.9, 1.1), b.mesh.position);
  }

  bossPattern(b, dist) {
    const p = this.hero.position.clone();
    const isSamurai = b.def.type === 'bossSamurai';
    const patterns = isSamurai
      ? ['line', 'cone', 'line', 'dashStrike']
      : ['circle', 'beam', 'charge', 'circle'];
    let pickIdx = Math.floor(Math.random() * patterns.length);
    let pat = patterns[pickIdx];
    if (dist < 4 && (pat === 'beam' || pat === 'charge')) pat = isSamurai ? 'cone' : 'circle';

    b.casting = true;
    const dir = new THREE.Vector3(p.x - b.mesh.position.x, 0, p.z - b.mesh.position.z).normalize();
    const yaw = Math.atan2(dir.x, dir.z);
    audio.sfx('boss');

    if (pat === 'line') {
      const len = 16, width = 2.6;
      const center = new THREE.Vector3(b.mesh.position.x + dir.x * len / 2, 0, b.mesh.position.z + dir.z * len / 2);
      this.telegraphRect(center, yaw, len, width, 1.15, isSamurai ? 0xff8fa8 : 0x9fd8ff, () => {
        if (this.playerInRect(p, center, yaw, len, width)) {
          this.hurtPlayer(b.def.atk * 1.4, b.mesh.position);
        }
        this.fx.beam(new THREE.Vector3(b.mesh.position.x, 0, b.mesh.position.z), center.clone().addScaledVector(dir, len / 2), isSamurai ? 0xffa9bd : 0xbfe9ff, 1.4, 0.35);
      });
      setTimeout(() => { b.casting = false; }, 1400);
    } else if (pat === 'cone') {
      const radius = 7.5, arc = 150;
      this.telegraphCone(b.mesh.position.clone(), yaw, radius, arc, 1.0, 0xff8fa8, () => {
        const dx = this.hero.position.x - b.mesh.position.x;
        const dz = this.hero.position.z - b.mesh.position.z;
        const d = Math.hypot(dx, dz);
        const a = Math.atan2(dx, dz);
        if (d < radius && Math.abs(this.angDiff(a, yaw)) < (arc * Math.PI / 180) / 2) {
          this.hurtPlayer(b.def.atk * 1.1, b.mesh.position);
        }
        this.fx.slash(b.mesh.position, yaw, 0xffc2d8, radius, arc, 0.35);
      });
      setTimeout(() => { b.casting = false; }, 1250);
    } else if (pat === 'dashStrike') {
      const target = p.clone();
      const center = new THREE.Vector3((b.mesh.position.x + target.x) / 2, 0, (b.mesh.position.z + target.z) / 2);
      const len = Math.hypot(target.x - b.mesh.position.x, target.z - b.mesh.position.z) + 5;
      this.telegraphRect(center, yaw, len, 3.0, 1.0, 0xff8fa8, () => {
        b.mesh.position.x = target.x - dir.x * 1.5;
        b.mesh.position.z = target.z - dir.z * 1.5;
        if (this.playerInRect(p, center, yaw, len, 3.0)) this.hurtPlayer(b.def.atk * 1.6, b.mesh.position);
        this.fx.petalBurst(new THREE.Vector3(b.mesh.position.x, 1.2, b.mesh.position.z), 0xffa9bd, 26);
        this.fx.slash(b.mesh.position, yaw, 0xffc2d8, 4, 160, 0.3);
        this.shake = 0.6;
      });
      setTimeout(() => { b.casting = false; }, 1250);
    } else if (pat === 'circle') {
      const radius = 3.6;
      this.telegraphCircle(p, radius, 1.35, 0x9fd8ff, () => {
        const d = Math.hypot(this.hero.position.x - p.x, this.hero.position.z - p.z);
        if (d < radius) this.hurtPlayer(b.def.atk * 1.2, p);
        this.fx.shockwave(p, 0xbfe9ff, radius * 1.2, 0.6);
      });
      setTimeout(() => { b.casting = false; }, 1600);
    } else if (pat === 'beam') {
      const len = 18, width = 1.8;
      const center = new THREE.Vector3(b.mesh.position.x + dir.x * len / 2, 0, b.mesh.position.z + dir.z * len / 2);
      this.telegraphRect(center, yaw, len, width, 1.35, 0x9fd8ff, () => {
        if (this.playerInRect(p, center, yaw, len, width)) this.hurtPlayer(b.def.atk * 1.3, b.mesh.position);
        this.fx.beam(new THREE.Vector3(b.mesh.position.x, 0, b.mesh.position.z), center.clone().addScaledVector(dir, len / 2), 0xbfe9ff, 1.2, 0.4);
      });
      setTimeout(() => { b.casting = false; }, 1650);
    } else if (pat === 'charge') {
      const target = p.clone();
      const len = Math.hypot(target.x - b.mesh.position.x, target.z - b.mesh.position.z) + 3;
      const center = new THREE.Vector3((b.mesh.position.x + target.x) / 2, 0, (b.mesh.position.z + target.z) / 2);
      this.telegraphRect(center, yaw, len, 2.4, 1.2, 0xbfe9ff, () => {
        b.mesh.position.x = target.x - dir.x * 1.2;
        b.mesh.position.z = target.z - dir.z * 1.2;
        if (this.playerInRect(p, center, yaw, len, 2.4)) this.hurtPlayer(b.def.atk * 1.15, b.mesh.position);
        this.fx.shockwave(target, 0xbfe9ff, 4, 0.5);
        this.shake = 0.45;
      });
      setTimeout(() => { b.casting = false; }, 1450);
    }
  }

  angDiff(a, b) {
    let d = ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    return d;
  }

  playerInRect(p, center, yaw, len, width) {
    const dx = p.x - center.x, dz = p.z - center.z;
    const cos = Math.cos(-yaw), sin = Math.sin(-yaw);
    const lx = dx * cos - dz * sin;
    const lz = dx * sin + dz * cos;
    return Math.abs(lx) < width / 2 && Math.abs(lz) < len / 2;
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

  /* ── 지속 장판(스킬) ─────────────────────── */
  updateFields(dt) {
    for (let i = this.fields.length - 1; i >= 0; i--) {
      const f = this.fields[i];
      f.t += dt;
      f.tickT -= dt;
      f.mesh.material.opacity = 0.35 + Math.sin(f.t * 6) * 0.08;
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

  /* ── 전투 ─────────────────────────────── */
  canAct() { return !this.ui.modalOpen && this.state.hp > 0; }

  attack() {
    if (!this.canAct() || this.cd.attack > 0 || this.dashT > 0) return;
    const s = this.state;
    this.cd.attack = 0.44;
    this.attackDur = 0.34;
    this.attackAnim = this.attackDur;
    this.combo = (this.combo + 1) % 3;
    this.attackStage = this.combo;   // 0 횡베기 · 1 대각베기 · 2 내려베기
    audio.sfx('swing');

    // 쉬프트락: 공격은 항상 카메라가 보는 정면으로
    const yaw = this.heroYaw;
    const range = 2.5 + (this.weaponDef.len || 1.4) * 0.9;
    this.fx.slash(this.hero.position.clone().add(new THREE.Vector3(0, 0.2, 0)), yaw, 0xfff3d6, range + 0.6, 110, 0.24);
    // 검 궤적 트레일 (콤보마다 방향을 달리)
    if (this.combo === 1) {
      this.fx.slash(this.hero.position.clone().add(new THREE.Vector3(0, 0.7, 0)), yaw + 0.5, 0xffffff, range * 0.9, 80, 0.18);
    } else if (this.combo === 2) {
      this.fx.slash(this.hero.position.clone().add(new THREE.Vector3(0, 0.4, 0)), yaw, 0xffe9b8, range + 0.9, 130, 0.26);
    }
    this.hitArc(yaw, range + 0.6, this.combo === 2 ? 130 : 115, this.atk * (this.combo === 2 ? 1.3 : 1), { });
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
    const s = this.state;
    const crit = Math.random() < this.crit;
    let mult = rand(0.94, 1.06);
    if (crit) mult *= 1.8;
    if (this.buffs.defT > 0) mult *= 1.0;
    let dmg = Math.max(2, power * mult);
    const isBoss = m === this.boss;
    if (isBoss) dmg *= 1.0;
    dmg = Math.round(dmg);
    m.hp -= dmg;
    m.hitT = 0.18;
    if (m.slowT === undefined) m.slowT = 0;

    const pos = m.mesh.position.clone();
    pos.y += (m.mesh.userData.height || 1.5) * 0.6;
    this.fx.damage(pos, dmg, crit ? 'crit' : opts.kind === 'player' ? 'player' : 'normal');
    this.fx.burst(pos, crit ? 0xfff0a8 : (opts.color || 0xffd6e4), crit ? 16 : 9, 3.2, 0.9, 7);
    this.fx.hitFlash(m.mesh, 0xffffff, 0.12);
    audio.sfx(crit ? 'crit' : 'hit');
    this.hitStop = Math.max(this.hitStop, crit ? 0.06 : 0.035);
    this.shake = Math.max(this.shake, crit ? 0.32 : 0.14);

    if (opts.lifesteal) {
      const heal = Math.round(dmg * opts.lifesteal);
      this.healPlayer(heal);
    }
    if (opts.slow) m.slowT = Math.max(m.slowT, opts.slow);

    if (m.hp <= 0) this.killMonster(m, isBoss);
  }

  killMonster(m, isBoss) {
    if (isBoss) {
      m.dead = true;
      m.deadT = 0;
      const b = m.def;
      this.fx.petalBurst(m.mesh.position.clone().setY(1.5), 0xffc2d8, 40);
      this.fx.shockwave(m.mesh.position, 0xffe4ec, 8, 1.2);
      this.giveExp(b.exp, m.mesh.position);
      this.state.gold += b.gold;
      this.fx.popup(m.mesh.position.clone().setY(2.2), '+' + b.gold + ' G', 'gold');
      audio.sfx('levelup');
      (b.drops || []).forEach(([mat, chance]) => {
        if (Math.random() < chance) this.addMaterial(mat, 1 + Math.floor(Math.random() * 2));
      });
      this.state.bossKilled[this.state.zone] = (this.state.bossKilled[this.state.zone] || 0) + 1;
      this.ui.hideBossBar();
      this.ui.bossDefeated(b.name);
      this.questEvent('boss', this.state.zone);
      this.save();
      return;
    }
    m.dead = true;
    m.deadT = 0;
    m.respawnT = rand(9, 15);
    this.state.kills++;
    this.fx.petalBurst(m.mesh.position.clone().setY(0.9), 0xffd6e4, 12);
    this.giveExp(m.def.exp, m.mesh.position);
    const gold = m.def.gold + Math.floor(Math.random() * 5);
    this.state.gold += gold;
    this.fx.popup(m.mesh.position.clone().setY((m.mesh.userData.height || 1.5) + 0.4), '+' + gold + ' G', 'gold');
    (m.def.drops || []).forEach(([mat, chance]) => {
      if (Math.random() < chance) this.addMaterial(mat, 1);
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
    this.questEvent('kill', this.state.zone);
    if (!this.tipsShown.firstKill) {
      this.tipsShown.firstKill = true;
      this.ui.toast('몬스터를 처치하면 재료와 골드를 얻습니다', 'good', 2200);
    }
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

  /* ── 이름 변경 ─────────────────────────── */
  renamePlayer(raw) {
    const name = String(raw || '').replace(/[<>]/g, '').trim().slice(0, 10);
    if (name.length < 1) return { ok: false, msg: '이름을 한 글자 이상 입력해 주세요' };
    this.state.name = name;
    this.save();
    this.ui.updateHUD();
    this.sendPresence();
    return { ok: true };
  }

  healPlayer(amount) {
    const before = this.state.hp;
    this.state.hp = Math.min(this.maxHp, this.state.hp + amount);
    const healed = Math.round(this.state.hp - before);
    if (healed > 0) {
      this.fx.damage(this.hero.position.clone().setY(2.2), healed, 'heal');
      this.fx.heal(this.hero.position.clone());
    }
  }

  hurtPlayer(amount, source) {
    if (this.invuln > 0 || this.state.hp <= 0) return;
    let dmg = amount * rand(0.9, 1.1);
    const def = this.def;
    dmg *= 1 - def / (def + 55);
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
    if (this.state.hp <= 0) this.onDeath();
  }

  onDeath() {
    this.state.hp = Math.round(this.maxHp * 0.5);
    this.state.mp = Math.round(this.maxMp * 0.5);
    this.heroDown = 0.7;
    this.ui.toast('잠깐 쓰러졌지만… 마을 샘물이 일으켜 줬어요 💧', 'warn', 3200);
    setTimeout(() => this.enterZone('village'), 700);
    this.save();
  }

  dash() {
    if (!this.canAct() || this.cd.dash > 0 || this.dashT > 0) return;
    const mx = this.joystick.active ? this.joystick.dx : 0;
    const mz = this.joystick.active ? this.joystick.dy : 0;
    let dir;
    if (Math.hypot(mx, mz) > 0.15) {
      const fwd = new THREE.Vector3(-Math.sin(this.cameraYaw), 0, -Math.cos(this.cameraYaw));
      const right = new THREE.Vector3(Math.cos(this.cameraYaw), 0, -Math.sin(this.cameraYaw));
      dir = new THREE.Vector3().addScaledVector(fwd, -mz).addScaledVector(right, mx).normalize();
    } else {
      dir = new THREE.Vector3(Math.sin(this.heroYaw), 0, Math.cos(this.heroYaw));
    }
    this.dashDir = dir;
    this.dashT = 0.28;
    this.invuln = 0.5;
    this.cd.dash = 2.0;
    this.heroYaw = Math.atan2(dir.x, dir.z);
    audio.sfx('dash');
    this.fx.petalBurst(this.hero.position.clone(), 0xffe4ec, 10);
    this.fx.ring(this.hero.position, 0xffffff, 2.4, 0.3, 0.5);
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
    audio.sfx('skill');

    const yaw = this.heroYaw;   // 스킬도 카메라 정면으로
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
          if (Math.hypot(mp.x - cx, mp.z - cz) < sk.width) this.damageMonster(m, this.atk * sk.power, { color: 0xfff0a8 });
        }
        this.hero.position.x = clamp(end.x, -this.zoneRadius, this.zoneRadius);
        this.hero.position.z = clamp(end.z, -this.zoneRadius, this.zoneRadius);
        break;
      }
      case 'cone':
        this.fx.slash(p, yaw, 0xffb7cd, sk.radius, sk.arc, 0.35);
        this.fx.petalBurst(p.clone().setY(1.2).add(new THREE.Vector3(Math.sin(yaw) * 3, 0, Math.cos(yaw) * 3)), 0xffc2d8, 24);
        this.hitArc(yaw, sk.radius, sk.arc, this.atk * sk.power, { lifesteal: sk.lifesteal, color: 0xffb7cd });
        break;
      case 'ground': {
        const center = target ? target.mesh.position.clone() : p.clone().addScaledVector(new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), 3);
        center.y = 0;
        const geo = new THREE.CircleGeometry(sk.radius, 28);
        const m = new THREE.MeshBasicMaterial({ color: 0xffb27f, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });
        const mesh = new THREE.Mesh(geo, m);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(center.x, 0.06, center.z);
        this.scene.add(mesh);
        this.fields.push({ mesh, pos: center, radius: sk.radius, t: 0, dur: sk.duration, tickT: 0.1, ticks: sk.ticks, power: this.atk * sk.power });
        this.fx.shockwave(center, 0xffb27f, sk.radius, 0.6);
        break;
      }
      case 'wave': {
        this.fx.shockwave(p, 0xbfe9ff, sk.radius, 0.7);
        this.fx.petalBurst(p.clone().setY(0.5), 0xbfe9ff, 20);
        this.damageInRadius(p, sk.radius, this.atk * sk.power, { color: 0xbfe9ff, slow: 3 });
        break;
      }
      case 'heal':
        this.healPlayer(this.maxHp * sk.heal);
        audio.sfx('heal');
        break;
      case 'buff':
        this.buffs.defT = sk.buff.dur;
        this.fx.ring(p, 0xc8b6ff, 3, 0.8, 0.3);
        this.fx.petalBurst(p.clone().setY(1), 0xc8b6ff, 14);
        this.ui.toast('몸이 단단해졌어요 🛡️', 'good', 1400);
        break;
      default:
        break;
    }
    this.ui.updateHUD();
    this.ui.updateSkillBar();
  }

  usePotion(kind) {
    if (!this.canAct()) return;
    const s = this.state;
    if ((s.potions[kind] || 0) <= 0) { this.ui.toast(kind === 'hp' ? '회복 물약이 없어요 🍓' : '마나 물약이 없어요 🫐', 'warn', 1300); audio.sfx('fail'); return; }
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

  /* ── 재료·스킬·제작 ───────────────────── */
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
    // 빈 슬롯에 자동 장착
    for (let i = 0; i < 3; i++) {
      if (!s.skillsEquipped[i]) { s.skillsEquipped[i] = id; break; }
    }
    this.ui.toast(`스킬북을 얻었어요! 「${sk.name}」 ${sk.icon}`, 'good', 2800);
    audio.sfx('quest');
    this.ui.updateSkillBar();
    this.save();
  }

  craft(weaponId) {
    const w = WEAPON_BY_ID[weaponId];
    const s = this.state;
    if (!w) return { ok: false, msg: '없는 무기' };
    if (s.owned.includes(weaponId)) return { ok: false, msg: '이미 가지고 있어요' };
    if (s.level < w.level) return { ok: false, msg: `레벨 ${w.level} 이상 필요해요` };
    if (s.gold < w.cost) return { ok: false, msg: '골드가 부족해요' };
    for (const [mat, n] of Object.entries(w.mats || {})) {
      if ((s.materials[mat] || 0) < n) return { ok: false, msg: `${MATERIALS[mat].name}이(가) 부족해요` };
    }
    s.gold -= w.cost;
    for (const [mat, n] of Object.entries(w.mats || {})) s.materials[mat] -= n;
    s.owned.push(weaponId);
    s.enh[weaponId] = 0;
    audio.sfx('craft');
    this.ui.toast(`「${w.name}」을(를) 만들었어요! ⚒️`, 'good', 2400);
    this.questEvent('craft', weaponId);
    this.ui.updateHUD();
    this.save();
    return { ok: true };
  }

  enhance(weaponId) {
    const w = WEAPON_BY_ID[weaponId];
    const s = this.state;
    if (!w || !s.owned.includes(weaponId)) return { ok: false, msg: '없는 무기예요' };
    const cur = s.enh[weaponId] || 0;
    if (cur >= MAX_ENHANCE) return { ok: false, msg: '+10이 최대예요' };
    const cost = enhanceCost(w, cur);
    if (s.gold < cost.gold) return { ok: false, msg: '골드가 부족해요' };
    if ((s.materials.stone || 0) < cost.stone) return { ok: false, msg: '강화석이 부족해요' };
    s.gold -= cost.gold;
    s.materials.stone -= cost.stone;
    s.enh[weaponId] = cur + 1;
    audio.sfx('enhance');
    this.ui.toast(`「${w.name}」 +${cur + 1} 강화 성공! ✨`, 'good', 2200);
    if (s.weapon === weaponId) setHeroWeapon(this.hero, w, s.enh[weaponId]);
    this.ui.updateHUD();
    this.save();
    return { ok: true };
  }

  equipWeapon(id) {
    const s = this.state;
    if (!s.owned.includes(id)) return;
    s.weapon = id;
    setHeroWeapon(this.hero, this.weaponDef, this.enh);
    audio.sfx('pickup');
    this.ui.toast(`「${this.weaponDef.name}」${this.enh ? ' +' + this.enh : ''} 장착`, 'good', 1600);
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

  buy(itemId) {
    const s = this.state;
    let item = SHOP.find((x) => x.id === itemId);
    if (!item && SHOP_MATS.includes(itemId)) {
      const m = MATERIALS[itemId];
      item = { id: itemId, name: m.name, icon: m.icon, price: m.price, kind: 'material', mat: itemId };
    }
    if (!item) return { ok: false, msg: '없는 물건' };
    if (s.gold < item.price) return { ok: false, msg: '골드가 부족해요' };
    s.gold -= item.price;
    if (item.kind === 'potion') s.potions[item.potion] = (s.potions[item.potion] || 0) + 1;
    else if (item.kind === 'material') s.materials[item.mat] = (s.materials[item.mat] || 0) + 1;
    audio.sfx('coin');
    this.ui.updateHUD();
    this.save();
    return { ok: true, name: item.name };
  }

  rest() {
    const s = this.state;
    s.hp = this.maxHp;
    s.mp = this.maxMp;
    this.fx.heal(this.hero.position.clone());
    this.fx.ring(this.hero.position, 0xfff0c0, 4, 0.9, 0.3);
    audio.sfx('heal');
    this.ui.toast('모닥불 곁에서 잠깐 쉬었어요. 체력과 마나가 가득 찼어요 🔥', 'good', 2400);
    this.ui.updateHUD();
    this.save();
  }

  /* ── 퀘스트 ───────────────────────────── */
  get quest() { return QUESTS[this.state.questIndex] || null; }

  questEvent(kind, value) {
    const q = this.quest;
    if (!q) return;
    const g = q.goal;
    if (g.kind !== kind) return;
    if (kind === 'kill' && g.zone !== value) return;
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
    if (q.reward.skills) q.reward.skills.forEach((sk) => this.learnSkill(sk));
    s.questIndex++;
    s.questProgress = 0;
    audio.sfx('quest');
    this.ui.questComplete(q);
    this.ui.updateQuest();
    this.ui.updateHUD();
    this.ui.updateSkillBar();
    this.save();
    // 다음 퀘스트 안내
    setTimeout(() => {
      if (this.quest) this.ui.toast(`새 퀘스트: ${this.quest.title}`, 'good', 2600);
    }, 1800);
  }

  /* ── 상호작용 ─────────────────────────── */
  updateProximity() {
    if (this.paused || this.zoneChanging) return;
    const p = this.hero.position;
    let near = null;
    if (this.state.zone === 'village') {
      for (const n of this.npcs || []) {
        const d = Math.hypot(n.mesh.position.x - p.x, n.mesh.position.z - p.z);
        if (d < n.r) { near = { type: n.kind, label: n.label, action: () => this.talkTo(n.kind) }; break; }
      }
      if (!near) {
        // 모닥불
        const fire = this.zoneGroup && this.zoneGroup.children.find((c) => c.userData && c.userData.flame);
        if (fire) {
          const d = Math.hypot(fire.position.x - p.x, fire.position.z - p.z);
          if (d < 3.2) near = { type: 'rest', label: '모닥불에서 쉬기', action: () => this.rest() };
        }
      }
    }
    if (!near && this.zonePortals) {
      for (const pt of this.zonePortals) {
        const d = Math.hypot(pt.x - p.x, pt.z - p.z);
        if (d < 4.8 && this.portalLock <= 0) {
          // 문을 직접 걸어 들어가면 다음 구역으로 이어진다
          this.enterZone(pt.to, false, this.state.zone);
          return;
        }
      }
    }
    if (JSON.stringify(near && near.type + near.label) !== JSON.stringify(this._nearKey)) {
      this._nearKey = near && near.type + near.label;
      this.near = near;
      this.ui.setPrompt(near);
    }
  }

  patMonster(m) {
    if (m.dead) return;
    this.fx.petalBurst(m.mesh.position.clone().setY(1), 0xffd6e4, 8);
    this.fx.damage(m.mesh.position.clone().setY(1.8), '💗', 'heal');
    audio.sfx('pickup');
  }

  talkTo(kind) {
    if (kind === 'luna') {
      this.ui.openQuest();
    } else if (kind === 'popo') {
      this.ui.openPanel('forge');
    } else if (kind === 'shop') {
      this.ui.openPanel('shop');
    } else if (kind === 'market') {
      this.ui.openPanel('market');
    }
  }

  interact() {
    if (this.near && this.near.action) this.near.action();
  }

  travel(zoneId) {
    if (zoneId === this.state.zone) { this.ui.closeAll(); return; }
    if (!ZONE_BY_ID[zoneId]) return;
    this.ui.closeAll();
    this.enterZone(zoneId, false, this.state.zone);
  }

  /* ── 카메라 ───────────────────────────── */
  updateCamera(dt) {
    const p = this.hero.position;
    const targetYaw = this.cameraYaw;
    const dist = this.cameraDist;
    const cp = Math.cos(this.cameraPitch);
    const desired = new THREE.Vector3(
      p.x + Math.sin(targetYaw) * dist * cp,
      p.y + 1.3 + Math.sin(this.cameraPitch) * dist,
      p.z + Math.cos(targetYaw) * dist * cp
    );
    const k = 1 - Math.pow(0.001, dt);
    this.camera.position.lerp(desired, Math.min(1, k * 1.6));
    const shakeAmt = this.shake * 0.12;
    if (shakeAmt > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * shakeAmt;
      this.camera.position.y += (Math.random() - 0.5) * shakeAmt;
    }
    this.camTarget.set(p.x, p.y + 1.55, p.z);
    this.camera.lookAt(this.camTarget);
    if (this.camera.position.y < 1.4) this.camera.position.y = 1.4;
  }

  /* ── 입력 ─────────────────────────────── */
  bindInput() {
    const el = this.canvas;
    let dragging = false, lastX = 0, lastY = 0, moved = 0;
    el.addEventListener('pointerdown', (e) => {
      audio.init();
      dragging = true; lastX = e.clientX; lastY = e.clientY; moved = 0;
      el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      lastX = e.clientX; lastY = e.clientY;
      moved += Math.abs(dx) + Math.abs(dy);
      this.cameraYaw -= dx * 0.006;
      this.cameraPitch = clamp(this.cameraPitch + dy * 0.003, 0.12, 1.05);
    });
    const end = (e) => {
      if (!dragging) return;
      dragging = false;
      if (moved < 8) this.attack();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', () => { dragging = false; });

    window.addEventListener('keydown', (e) => {
      audio.init();
      this.keys[e.key.toLowerCase()] = true;
      if (e.key === ' ') { e.preventDefault(); this.attack(); }
      if (e.key === 'Shift') this.dash();
      if (e.key === '1') this.castSkill(0);
      if (e.key === '2') this.castSkill(1);
      if (e.key === '3') this.castSkill(2);
      if (e.key === 'q') this.usePotion('hp');
      if (e.key === 'e') this.usePotion('mp');
      if (e.key === 'Escape') this.ui.closeAll();
    });
    window.addEventListener('keyup', (e) => { this.keys[e.key.toLowerCase()] = false; });
  }

  bindWindow() {
    this.resize = () => {
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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
        for (const [k, v] of Object.entries(mats)) g.state.materials[k] = (g.state.materials[k] || 0) + v;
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
      craft: (id) => g.craft(id),
      enhance: (id) => g.enhance(id),
      equip: (id) => g.equipWeapon(id),
      equipSkill: (slot, id) => g.equipSkill(slot, id),
      learnSkill: (id) => g.learnSkill(id),
      potion: (k) => g.usePotion(k),
      buy: (id) => g.buy(id),
      killNearby: (n = 99) => {
        let count = 0;
        for (const m of g.monsters) {
          if (!m.dead && count < n) {
            const d = Math.hypot(m.mesh.position.x - g.hero.position.x, m.mesh.position.z - g.hero.position.z);
            if (d < 14) { m.hp = 1; g.damageMonster(m, 99999, {}); count++; }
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
      bossInfo: () => (g.boss ? { hp: g.boss.hp, maxHp: g.boss.maxHp, dead: g.boss.dead, casting: !!g.boss.casting, pos: g.boss.mesh.position.toArray() } : null),
      teleport: (x, z) => { g.hero.position.set(x, 0, z); },
      save: () => g.save(false),
      monsters: () => g.monsters.map((m) => ({ name: m.def.name, hp: m.hp, dead: m.dead, x: m.mesh.position.x, z: m.mesh.position.z })),
      npcPos: () => (g.npcs || []).map((n) => ({ kind: n.kind, x: n.mesh.position.x, z: n.mesh.position.z })),
      portalPos: () => g.zonePortals,
      near: () => g._nearKey,
      interact: () => { if (g.near) g.near.action(); },
      fx: () => g.fx,
      hero: () => g.hero.position.toArray(),
      camera: () => ({ yaw: g.cameraYaw, pitch: g.cameraPitch }),
      setCamera: (yaw, pitch) => { g.cameraYaw = yaw; g.cameraPitch = pitch; },
      inCombat: () => g.inCombat,
      fps: () => g.fps || 0,
      shiftLock: (on) => { g.shiftLock = on !== false; },
      setHeroYaw: (y) => { g.heroYaw = y; g.hero.rotation.y = y; },
      setWalking: (w) => { g.walking = w; },
      drawCalls: () => g.renderer.info.render.calls
    };
  }
}
