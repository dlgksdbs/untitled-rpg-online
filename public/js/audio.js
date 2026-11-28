/* 힐링 BGM & 효과음 — Web Audio API로 직접 합성한다. 외부 오디오 파일 없음.
   잔잔한 패드 + 느린 아르페지오 + 가끔 울리는 벨. 음소거 토글 지원. */

const NOTE = (semi, base = 261.63) => base * Math.pow(2, semi / 12);

const SCALES = {
  village: { base: 0, chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]], melody: [7, 9, 11, 12, 14, 16, 19] },
  forest: { base: 2, chords: [[0, 4, 7], [5, 9, 12], [7, 11, 14], [2, 5, 9]], melody: [7, 9, 11, 12, 14, 16, 19] },
  cave: { base: -3, chords: [[0, 3, 7], [5, 8, 12], [-2, 3, 7], [3, 7, 10]], melody: [7, 10, 12, 14, 15, 19] },
  desert: { base: 1, chords: [[0, 3, 7], [7, 10, 14], [5, 8, 12], [0, 5, 7]], melody: [7, 10, 12, 14, 15, 19] },
  spring: { base: -1, chords: [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]], melody: [7, 9, 12, 14, 16, 19] },
  dojo: { base: -4, chords: [[0, 5, 7], [0, 3, 7], [-2, 4, 7], [5, 9, 12]], melody: [7, 9, 12, 12, 14, 16, 19] },
  winter: { base: 3, chords: [[0, 4, 9], [5, 9, 12], [2, 7, 11], [7, 11, 14]], melody: [12, 14, 16, 19, 21, 23] }
};

class Healer {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.zone = 'village';
    this.timer = null;
    this.nextTime = 0;
    this.chordIdx = 0;
    this.step = 0;
    this.playing = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;

    // 부드러운 잔향
    this.delay = this.ctx.createDelay(1.2);
    this.delay.delayTime.value = 0.42;
    this.fb = this.ctx.createGain();
    this.fb.gain.value = 0.32;
    this.wet = this.ctx.createGain();
    this.wet.gain.value = 0.3;
    this.lp = this.ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 2200;

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.16;
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.5;

    this.musicGain.connect(this.master);
    this.musicGain.connect(this.lp);
    this.lp.connect(this.delay);
    this.delay.connect(this.fb);
    this.fb.connect(this.delay);
    this.delay.connect(this.wet);
    this.wet.connect(this.master);
    this.sfxGain.connect(this.master);
    this.master.connect(this.ctx.destination);

    this.start();
  }

  setMuted(m) {
    this.muted = !!m;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, this.ctx.currentTime, 0.05);
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  start() {
    if (!this.ctx || this.playing) return;
    this.playing = true;
    this.nextTime = this.ctx.currentTime + 0.15;
    this.timer = setInterval(() => this.schedule(), 120);
  }

  setZone(id) {
    if (this.zone === id) return;
    this.zone = id;
    this.chordIdx = 0;
    this.step = 0;
  }

  schedule() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const bpm = this.zone === 'dojo' ? 68 : 56;
    const eighth = 30 / bpm;
    while (this.nextTime < this.ctx.currentTime + 0.6) {
      this.tick(this.nextTime, eighth);
      this.nextTime += eighth;
    }
  }

  tick(t, eighth) {
    const sc = SCALES[this.zone] || SCALES.village;
    const chord = sc.chords[this.chordIdx % sc.chords.length];
    if (this.step % 8 === 0) {
      // 패드: 코드가 바뀔 때마다 길게
      chord.forEach((semi, i) => this.pad(t, NOTE(semi + sc.base, 220), 4.3, i === 0 ? 0.11 : 0.055));
    }
    // 아르페지오
    const arpNotes = [...chord, chord[0] + 12];
    const semi = arpNotes[this.step % arpNotes.length] + sc.base + 12;
    this.pluck(t, NOTE(semi, 261.63), 0.045 + (this.step % 4 === 0 ? 0.02 : 0), 1.4);
    // 가끔 벨 멜로디
    if (this.step % 8 === 3 && Math.random() < 0.55) {
      const m = sc.melody[Math.floor(Math.random() * sc.melody.length)];
      this.bell(t + eighth * 0.5, NOTE(m + sc.base, 523.25), 0.05);
    }
    if (this.step % 8 === 7 && Math.random() < 0.3) {
      const m = sc.melody[Math.floor(Math.random() * sc.melody.length)];
      this.bell(t + eighth * 0.5, NOTE(m + sc.base, 523.25), 0.035);
    }
    this.step++;
    if (this.step % 8 === 0) this.chordIdx++;
  }

  pad(t, freq, dur, vol) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 1.1);
    g.gain.linearRampToValueAtTime(vol * 0.75, t + dur * 0.7);
    g.gain.linearRampToValueAtTime(0, t + dur);
    const o1 = c.createOscillator();
    const o2 = c.createOscillator();
    o1.type = 'sine';
    o2.type = 'triangle';
    o1.frequency.value = freq;
    o2.frequency.value = freq * 1.004;
    o1.detune.value = -4;
    o2.detune.value = 5;
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1200;
    o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.musicGain);
    o1.start(t); o2.start(t);
    o1.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  }

  pluck(t, freq, vol, dur) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    const o = c.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    o.connect(g);
    g.connect(this.musicGain);
    o.start(t); o.stop(t + dur + 0.02);
  }

  bell(t, freq, vol) {
    const c = this.ctx;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, t + 2.2);
    const o = c.createOscillator();
    const o2 = c.createOscillator();
    o.type = 'sine'; o.frequency.value = freq;
    o2.type = 'sine'; o2.frequency.value = freq * 2.005;
    const g2 = c.createGain(); g2.gain.value = 0.25;
    o.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(this.musicGain);
    o.start(t); o2.start(t);
    o.stop(t + 2.3); o2.stop(t + 2.3);
  }

  // ── 효과음 ─────────────────────────────────────────────
  noise(dur, vol, type, freq, q) {
    const c = this.ctx;
    const n = c.createBufferSource();
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    n.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.value = freq || 1200;
    f.Q.value = q || 1;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    n.connect(f); f.connect(g); g.connect(this.sfxGain);
    n.start(); n.stop(c.currentTime + dur);
  }

  tone(freq, dur, vol, type, slideTo) {
    if (!this.ctx) return;
    const c = this.ctx;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + dur + 0.02);
  }

  sfx(name) {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state !== 'running') return;
    switch (name) {
      case 'swing': this.noise(0.16, 0.16, 'bandpass', 1800, 1.2); this.tone(520, 0.12, 0.05, 'sine', 300); break;
      case 'hit': this.tone(300, 0.1, 0.16, 'sine', 170); this.noise(0.08, 0.1, 'lowpass', 900, 0.7); break;
      case 'crit': this.tone(520, 0.14, 0.18, 'triangle', 260); this.tone(780, 0.1, 0.1, 'sine', 520); break;
      case 'coin': this.tone(880, 0.09, 0.1, 'sine'); setTimeout(() => this.tone(1320, 0.14, 0.09, 'sine'), 70); break;
      case 'pickup': this.tone(700, 0.12, 0.08, 'triangle', 1100); break;
      case 'levelup': [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.5, 0.12, 'sine'), i * 110)); break;
      case 'craft': this.noise(0.12, 0.14, 'lowpass', 600, 0.8); setTimeout(() => this.tone(420, 0.18, 0.1, 'triangle', 620), 90); break;
      case 'enhance': this.tone(660, 0.3, 0.1, 'sine', 990); setTimeout(() => this.tone(1320, 0.4, 0.07, 'sine'), 130); break;
      case 'dash': this.noise(0.2, 0.1, 'highpass', 900, 0.7); break;
      case 'heal': [523, 659, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.4, 0.08, 'sine'), i * 80)); break;
      case 'skill': this.tone(420, 0.25, 0.11, 'triangle', 840); this.noise(0.2, 0.06, 'bandpass', 1600, 1); break;
      case 'boss': this.tone(110, 1.2, 0.11, 'sine', 90); setTimeout(() => this.tone(165, 1.4, 0.07, 'triangle'), 300); break;
      case 'hurt': this.tone(220, 0.18, 0.1, 'sine', 130); break;
      case 'quest': [659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.45, 0.1, 'triangle'), i * 120)); break;
      case 'uiux': this.tone(680, 0.06, 0.05, 'sine'); break;
      case 'fail': this.tone(240, 0.22, 0.09, 'triangle', 180); break;
      default: break;
    }
  }
}

export const audio = new Healer();
