/* 우매한 RPG — 절차적 재질(texture) 생성기
   단색 로우폴리 대신 캔버스로 잔디 결·석재 블록·나무 판자·모래 물결·눈/얼음 결정·
   용암 균열·물결·기와·다다미·룬 문양을 만들어 붙인다.
   텍스처·재질은 종류/반복 단위로 캐시해 폰에서도 업로드·드로우 비용이 늘지 않게 한다. */
import * as THREE from '../vendor/three.module.min.js';

const TEX = new Map();
const MATS = new Map();
let ANISO = 4;

export function setAnisotropy(v) {
  ANISO = Math.max(1, Math.min(8, Math.round(v || 4)));
}

/* 시드 고정 난수 — 같은 재질이 매번 같은 결을 갖게 */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas2d(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return { c, g: c.getContext('2d') };
}

function toTexture(c, { srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = ANISO;
  t.needsUpdate = true;
  return t;
}

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

/* ══════════════════════════════════════════════════════
   개별 결 그리기
   ══════════════════════════════════════════════════════ */

function paintGrass(g, s, seed, hue = 96, light = 40) {
  const r = rng(seed);
  g.fillStyle = hsl(hue, 34, light);
  g.fillRect(0, 0, s, s);
  // 큰 얼룩 — 멀리서 봐도 단색으로 안 보이게
  for (let i = 0; i < 26; i++) {
    const x = r() * s, y = r() * s, rad = s * (0.06 + r() * 0.18);
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    const up = r() > 0.5;
    grd.addColorStop(0, hsl(hue + (up ? 6 : -8), 40, light + (up ? 5 : -5), 0.5));
    grd.addColorStop(1, hsl(hue, 34, light, 0));
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // 잔디 결 (짧은 선)
  for (let i = 0; i < s * 14; i++) {
    const x = r() * s, y = r() * s, len = 1 + r() * 3.4;
    g.strokeStyle = hsl(hue + (r() * 22 - 11), 42 + r() * 22, light + (r() * 26 - 13), 0.4 + r() * 0.45);
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (r() - 0.5) * 2.2, y - len);
    g.stroke();
  }
  // 작은 풀꽃 / 클로버
  for (let i = 0; i < s / 14; i++) {
    const x = r() * s, y = r() * s;
    g.fillStyle = r() > 0.75 ? 'rgba(255,246,196,0.75)' : 'rgba(210,236,170,0.55)';
    g.fillRect(x, y, 1.6, 1.6);
  }
}

function paintSand(g, s, seed, base = 34, light = 74) {
  const r = rng(seed);
  g.fillStyle = hsl(base, 44, light);
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 24; i++) {
    const x = r() * s, y = r() * s, rad = s * (0.08 + r() * 0.2);
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, hsl(base + 4, 46, light + (r() * 8 - 4), 0.5));
    grd.addColorStop(1, hsl(base, 44, light, 0));
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // 알갱이
  for (let i = 0; i < s * s * 0.05; i++) {
    const x = r() * s, y = r() * s;
    g.fillStyle = r() > 0.5 ? 'rgba(255,244,214,0.35)' : 'rgba(148,112,66,0.3)';
    g.fillRect(x, y, 1, 1);
  }
  // 모래 물결
  for (let k = 0; k < 9; k++) {
    const baseY = r() * s;
    g.strokeStyle = hsl(base, 46, light - 8, 0.22);
    g.lineWidth = 1.4;
    g.beginPath();
    for (let x = -8; x <= s + 8; x += 6) {
      const y = baseY + Math.sin((x / s) * Math.PI * 2 * (1 + k * 0.3)) * (3 + r() * 2);
      if (x < 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
}

function paintStone(g, s, seed, hue = 220, light = 46) {
  const r = rng(seed);
  g.fillStyle = hsl(hue, 10, light);
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 90; i++) {
    const x = r() * s, y = r() * s, rad = s * (0.02 + r() * 0.12);
    g.fillStyle = hsl(hue + r() * 20 - 10, 8 + r() * 10, light + (r() * 26 - 13), 0.5);
    g.beginPath();
    g.ellipse(x, y, rad, rad * (0.5 + r()), r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 14; i++) {
    let x = r() * s, y = r() * s;
    g.strokeStyle = hsl(hue, 14, light - 18, 0.55);
    g.lineWidth = 0.8 + r();
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (r() - 0.5) * s * 0.18; y += (r() - 0.5) * s * 0.18; g.lineTo(x, y); }
    g.stroke();
  }
  // 이끼
  for (let i = 0; i < 10; i++) {
    g.fillStyle = hsl(96, 34, 34, 0.16 + r() * 0.14);
    g.beginPath();
    g.arc(r() * s, r() * s, s * (0.03 + r() * 0.08), 0, Math.PI * 2);
    g.fill();
  }
}

function paintCobble(g, s, seed, hue = 34) {
  const r = rng(seed);
  g.fillStyle = hsl(hue, 12, 40);
  g.fillRect(0, 0, s, s);
  const cols = 5, rows = 5;
  const cw = s / cols, ch = s / rows;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cx = x * cw + cw / 2 + (r() - 0.5) * cw * 0.16;
      const cy = y * ch + ch / 2 + (r() - 0.5) * ch * 0.16;
      const rx = cw * (0.38 + r() * 0.1), ry = ch * (0.36 + r() * 0.1);
      const l = 60 + r() * 14;
      const grd = g.createRadialGradient(cx - rx * 0.3, cy - ry * 0.35, 1, cx, cy, rx * 1.15);
      grd.addColorStop(0, hsl(hue + r() * 10 - 5, 14, l + 12));
      grd.addColorStop(0.75, hsl(hue, 12, l));
      grd.addColorStop(1, hsl(hue, 14, l - 14));
      g.fillStyle = grd;
      g.beginPath();
      g.roundRect ? g.roundRect(cx - rx, cy - ry, rx * 2, ry * 2, rx * 0.45) : g.rect(cx - rx, cy - ry, rx * 2, ry * 2);
      g.fill();
    }
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(255,255,255,${0.03 + r() * 0.05})`;
    g.fillRect(r() * s, r() * s, 2, 2);
  }
}

function paintBrick(g, s, seed, hue = 12) {
  const r = rng(seed);
  g.fillStyle = hsl(34, 16, 76);
  g.fillRect(0, 0, s, s);
  const rows = 8, cols = 4;
  const bh = s / rows, bw = s / cols;
  for (let y = 0; y < rows; y++) {
    const off = (y % 2) * bw * 0.5;
    for (let x = -1; x <= cols; x++) {
      const bx = x * bw + off + 1.5, by = y * bh + 1.5;
      const l = 48 + r() * 12;
      g.fillStyle = hsl(hue + r() * 8 - 4, 30 + r() * 12, l);
      g.fillRect(bx, by, bw - 3, bh - 3);
      g.fillStyle = `rgba(255,236,210,${0.1 + r() * 0.08})`;
      g.fillRect(bx, by, bw - 3, 1.4);
      g.fillStyle = 'rgba(20,10,6,0.16)';
      g.fillRect(bx, by + bh - 4.4, bw - 3, 1.6);
      for (let k = 0; k < 6; k++) {
        g.fillStyle = `rgba(40,20,12,${0.05 + r() * 0.08})`;
        g.fillRect(bx + r() * (bw - 4), by + r() * (bh - 4), 1 + r() * 3, 1);
      }
    }
  }
}

function paintPlaster(g, s, seed, hue = 40, light = 88) {
  const r = rng(seed);
  g.fillStyle = hsl(hue, 30, light);
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < s * s * 0.03; i++) {
    g.fillStyle = r() > 0.5 ? `rgba(255,255,255,${0.25 * r()})` : `rgba(120,96,66,${0.16 * r()})`;
    g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
  }
  for (let i = 0; i < 8; i++) {
    const x = r() * s, y = r() * s, rad = s * (0.06 + r() * 0.16);
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, `rgba(150,120,80,${0.05 + r() * 0.06})`);
    grd.addColorStop(1, 'rgba(150,120,80,0)');
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
}

function paintSandstone(g, s, seed, hue = 36, light = 76) {
  const r = rng(seed);
  paintSand(g, s, seed, hue, light);
  const rows = 4;
  const bh = s / rows;
  for (let y = 0; y < rows; y++) {
    const cols = 2 + (y % 2);
    const bw = s / cols;
    const off = (y % 2) * bw * 0.5;
    for (let x = -1; x <= cols; x++) {
      const bx = x * bw + off, by = y * bh;
      // 블록 음영 (이음매 안쪽 면)
      g.strokeStyle = 'rgba(120,86,42,0.35)';
      g.lineWidth = 2;
      g.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
      g.fillStyle = `rgba(255,246,214,${0.05 + r() * 0.06})`;
      g.fillRect(bx + 3, by + 2, bw - 6, 2.4);
      g.fillStyle = 'rgba(96,66,30,0.16)';
      g.fillRect(bx + 3, by + bh - 5, bw - 6, 3);
      for (let k = 0; k < 10; k++) {
        g.fillStyle = `rgba(120,90,50,${0.04 + r() * 0.07})`;
        g.fillRect(bx + r() * bw, by + r() * bh, 2 + r() * 8, 1 + r() * 2);
      }
    }
  }
}

function paintRoof(g, s, seed, hue = 16, light = 42) {
  const r = rng(seed);
  g.fillStyle = hsl(hue, 24, light - 10);
  g.fillRect(0, 0, s, s);
  const cols = 8, rows = 4;
  const cw = s / cols, rh = s / rows;
  for (let x = 0; x < cols; x++) {
    const grd = g.createLinearGradient(x * cw, 0, (x + 1) * cw, 0);
    grd.addColorStop(0, hsl(hue, 30, light - 12));
    grd.addColorStop(0.35, hsl(hue, 34, light + 12));
    grd.addColorStop(0.62, hsl(hue, 32, light + 2));
    grd.addColorStop(1, hsl(hue, 30, light - 14));
    g.fillStyle = grd;
    g.fillRect(x * cw, 0, cw - 0.6, s);
  }
  for (let y = 0; y < rows; y++) {
    g.strokeStyle = `rgba(0,0,0,${0.28 + r() * 0.1})`;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, y * rh + rh - 1);
    g.lineTo(s, y * rh + rh - 1);
    g.stroke();
    // 기와 끝 하이라이트
    g.fillStyle = `rgba(255,236,210,${0.16 + r() * 0.08})`;
    g.fillRect(0, y * rh + 0.5, s, 1.6);
  }
}

function paintWood(g, s, seed, hue = 28, light = 36, vertical = false) {
  const r = rng(seed);
  g.fillStyle = hsl(hue, 32, light);
  g.fillRect(0, 0, s, s);
  const planks = 4, pw = s / planks;
  g.save();
  if (vertical) { g.translate(s, 0); g.rotate(Math.PI / 2); }
  for (let p = 0; p < planks; p++) {
    const y0 = p * pw;
    g.fillStyle = hsl(hue + r() * 6 - 3, 30 + r() * 8, light + (r() * 10 - 5));
    g.fillRect(0, y0, s, pw - 1);
    // 나뭇결
    for (let k = 0; k < 22; k++) {
      const y = y0 + r() * (pw - 2);
      g.strokeStyle = `rgba(40,22,10,${0.08 + r() * 0.14})`;
      g.lineWidth = 0.8 + r() * 1.2;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= s; x += s / 6) g.lineTo(x, y + Math.sin(x * 0.08 + p) * 1.4);
      g.stroke();
    }
    // 옹이
    if (r() > 0.55) {
      const kx = r() * s, ky = y0 + pw * (0.3 + r() * 0.4);
      g.strokeStyle = 'rgba(48,26,12,0.4)';
      for (let k = 1; k <= 3; k++) {
        g.beginPath();
        g.ellipse(kx, ky, k * 2.4, k * 1.4, 0, 0, Math.PI * 2);
        g.stroke();
      }
    }
    // 판자 이음매
    g.fillStyle = 'rgba(18,10,6,0.4)';
    g.fillRect(0, y0 + pw - 2, s, 2);
    g.fillStyle = 'rgba(255,230,190,0.08)';
    g.fillRect(0, y0, s, 1);
    // 못
    for (const nx of [s * 0.12, s * 0.88]) {
      g.fillStyle = 'rgba(30,30,34,0.5)';
      g.beginPath(); g.arc(nx, y0 + pw * 0.5, 1.6, 0, Math.PI * 2); g.fill();
    }
  }
  g.restore();
}

function paintSnow(g, s, seed) {
  const r = rng(seed);
  g.fillStyle = '#eef6ff';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 40; i++) {
    const x = r() * s, y = r() * s, rad = s * (0.04 + r() * 0.16);
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, `rgba(178,206,236,${0.24 + r() * 0.2})`);
    grd.addColorStop(1, 'rgba(178,206,236,0)');
    g.fillStyle = grd;
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(255,255,255,${0.4 + r() * 0.6})`;
    g.fillRect(r() * s, r() * s, 1, 1);
  }
  // 발자국 느낌의 결
  for (let i = 0; i < 10; i++) {
    g.strokeStyle = `rgba(196,218,242,${0.2 + r() * 0.2})`;
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(r() * s, r() * s, 3 + r() * 8, 0, Math.PI * 2);
    g.stroke();
  }
}

function paintIce(g, s, seed) {
  const r = rng(seed);
  const grd = g.createLinearGradient(0, 0, s, s);
  grd.addColorStop(0, '#cfe8fa');
  grd.addColorStop(0.5, '#b7dcf4');
  grd.addColorStop(1, '#dff1ff');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 12; i++) {
    let x = r() * s, y = r() * s;
    g.strokeStyle = `rgba(255,255,255,${0.3 + r() * 0.4})`;
    g.lineWidth = 0.8 + r() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (r() - 0.5) * s * 0.3; y += (r() - 0.5) * s * 0.3; g.lineTo(x, y); }
    g.stroke();
    g.strokeStyle = 'rgba(120,176,214,0.35)';
    g.lineWidth = 0.7;
    g.stroke();
  }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.5})`;
    g.fillRect(r() * s, r() * s, 1 + r() * 2, 1);
  }
}

function paintLava(g, s, seed) {
  const r = rng(seed);
  g.fillStyle = '#2a1410';
  g.fillRect(0, 0, s, s);
  // 식은 암석 판
  for (let i = 0; i < 26; i++) {
    const x = r() * s, y = r() * s, rad = s * (0.05 + r() * 0.14);
    g.fillStyle = `rgba(${30 + r() * 24},${16 + r() * 12},${14 + r() * 10},0.85)`;
    g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill();
  }
  // 용암 균열
  for (let i = 0; i < 9; i++) {
    let x = r() * s, y = r() * s;
    g.strokeStyle = 'rgba(255,110,30,0.95)';
    g.shadowColor = 'rgba(255,90,20,0.95)';
    g.shadowBlur = 8 + r() * 8;
    g.lineWidth = 1.6 + r() * 3.4;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) { x += (r() - 0.5) * s * 0.26; y += (r() - 0.5) * s * 0.26; g.lineTo(x, y); }
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255,230,150,0.9)';
    g.lineWidth = 0.8;
    g.stroke();
  }
}

function paintWater(g, s, seed, hue = 199) {
  const r = rng(seed);
  const grd = g.createLinearGradient(0, 0, 0, s);
  grd.addColorStop(0, hsl(hue, 62, 40));
  grd.addColorStop(0.5, hsl(hue, 66, 48));
  grd.addColorStop(1, hsl(hue + 4, 60, 42));
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 26; i++) {
    const y0 = r() * s;
    g.strokeStyle = `rgba(255,255,255,${0.06 + r() * 0.16})`;
    g.lineWidth = 0.8 + r() * 1.6;
    g.beginPath();
    for (let x = 0; x <= s; x += 4) {
      const y = y0 + Math.sin((x / s) * Math.PI * 2 * (1 + r() * 0.4) + i) * (1.5 + r() * 2.5);
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 30; i++) {
    g.fillStyle = `rgba(220,248,255,${0.14 + r() * 0.3})`;
    g.fillRect(r() * s, r() * s, 2 + r() * 5, 1);
  }
}

function paintMarble(g, s, seed) {
  const r = rng(seed);
  g.fillStyle = '#f0ece0';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 7; i++) {
    let x = r() * s, y = r() * s;
    g.strokeStyle = `rgba(150,150,146,${0.18 + r() * 0.2})`;
    g.lineWidth = 0.8 + r() * 2;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 7; k++) { x += (r() - 0.3) * s * 0.22; y += (r() - 0.5) * s * 0.22; g.lineTo(x, y); }
    g.stroke();
  }
  for (let i = 0; i < 10; i++) {
    g.fillStyle = `rgba(206,200,186,${0.14 + r() * 0.16})`;
    g.beginPath(); g.arc(r() * s, r() * s, s * (0.03 + r() * 0.1), 0, Math.PI * 2); g.fill();
  }
}

function paintTatami(g, s, seed) {
  const r = rng(seed);
  g.fillStyle = '#c9c08a';
  g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 2) {
    g.strokeStyle = `rgba(${120 + r() * 40},${112 + r() * 34},${62 + r() * 26},0.35)`;
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
  }
  g.strokeStyle = 'rgba(52,46,30,0.55)';
  g.lineWidth = 3;
  g.strokeRect(1, 1, s - 2, s - 2);
  g.strokeStyle = 'rgba(30,60,40,0.4)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(s, 0); g.stroke();
}

function paintShoji(g, s, seed) {
  const r = rng(seed);
  g.fillStyle = '#f6ecd4';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 300; i++) {
    g.fillStyle = `rgba(210,190,150,${0.1 + r() * 0.15})`;
    g.fillRect(r() * s, r() * s, 2, 1);
  }
  g.strokeStyle = '#4a2f28';
  g.lineWidth = Math.max(3, s / 26);
  const n = 4;
  for (let i = 1; i < n; i++) {
    g.beginPath(); g.moveTo((s / n) * i, 0); g.lineTo((s / n) * i, s); g.stroke();
    g.beginPath(); g.moveTo(0, (s / n) * i); g.lineTo(s, (s / n) * i); g.stroke();
  }
  g.strokeRect(0, 0, s, s);
}

function paintBamboo(g, s, seed) {
  const r = rng(seed);
  const grd = g.createLinearGradient(0, 0, s, 0);
  grd.addColorStop(0, '#6f9440');
  grd.addColorStop(0.4, '#9dc05a');
  grd.addColorStop(0.7, '#7fa548');
  grd.addColorStop(1, '#5d8038');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 30; i++) {
    g.strokeStyle = `rgba(40,60,24,${0.06 + r() * 0.12})`;
    g.lineWidth = 0.8;
    const x = r() * s;
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 6, s); g.stroke();
  }
  // 마디
  for (let i = 0; i < 3; i++) {
    const y = (i + 0.5) * (s / 3);
    g.fillStyle = 'rgba(52,74,30,0.6)';
    g.fillRect(0, y - 1.5, s, 3);
    g.fillStyle = 'rgba(200,224,150,0.35)';
    g.fillRect(0, y + 1.5, s, 1.2);
  }
}

function paintBark(g, s, seed) {
  const r = rng(seed);
  g.fillStyle = '#7d5a3c';
  g.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 2) {
    g.strokeStyle = `rgba(${70 + r() * 40},${48 + r() * 26},${28 + r() * 18},${0.28 + r() * 0.36})`;
    g.lineWidth = 0.8 + r() * 1.6;
    g.beginPath();
    g.moveTo(x, 0);
    for (let y = 0; y <= s; y += s / 8) g.lineTo(x + Math.sin(y * 0.05 + x) * 2.2, y);
    g.stroke();
  }
  for (let i = 0; i < 14; i++) {
    g.fillStyle = 'rgba(28,18,10,0.4)';
    g.beginPath(); g.ellipse(r() * s, r() * s, 1.4, 3.4, r() * 3, 0, Math.PI * 2); g.fill();
  }
}

function paintLeaf(g, s, seed, hue = 104) {
  const r = rng(seed);
  g.fillStyle = hsl(hue, 32, 41);
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 150; i++) {
    const x = r() * s, y = r() * s, rad = 3 + r() * 9;
    g.fillStyle = hsl(hue + (r() * 24 - 12), 34 + r() * 24, 32 + r() * 28, 0.25 + r() * 0.4);
    g.beginPath();
    g.ellipse(x, y, rad, rad * (0.45 + r() * 0.4), r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(255,255,220,${0.05 + r() * 0.1})`;
    g.fillRect(r() * s, r() * s, 2, 2);
  }
}

function paintCloth(g, s, seed, hue = 350) {
  const r = rng(seed);
  g.fillStyle = hsl(hue, 36, 42);
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < s; i += 3) {
    g.fillStyle = `rgba(0,0,0,${0.05 + r() * 0.05})`;
    g.fillRect(0, i, s, 1);
    g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.04})`;
    g.fillRect(i, 0, 1, s);
  }
  for (let i = 0; i < 6; i++) {
    g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.05})`;
    g.beginPath(); g.arc(r() * s, r() * s, s * (0.08 + r() * 0.2), 0, Math.PI * 2); g.fill();
  }
}

function paintMetal(g, s, seed) {
  const r = rng(seed);
  const grd = g.createLinearGradient(0, 0, s, 0);
  grd.addColorStop(0, '#8a95a4');
  grd.addColorStop(0.35, '#cfdae8');
  grd.addColorStop(0.6, '#9aa7b8');
  grd.addColorStop(1, '#7c8796');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < s * 3; i++) {
    g.strokeStyle = `rgba(255,255,255,${0.02 + r() * 0.06})`;
    g.lineWidth = 0.6;
    const y = r() * s;
    g.beginPath(); g.moveTo(0, y); g.lineTo(s, y + (r() - 0.5) * 2); g.stroke();
  }
  for (let i = 0; i < 8; i++) {
    g.fillStyle = `rgba(70,80,94,${0.1 + r() * 0.14})`;
    g.beginPath(); g.arc(r() * s, r() * s, s * (0.03 + r() * 0.09), 0, Math.PI * 2); g.fill();
  }
}

function paintHieroglyph(g, s, seed) {
  const r = rng(seed);
  paintSandstone(g, s, seed, 38, 74);
  g.strokeStyle = 'rgba(96,64,26,0.55)';
  g.lineWidth = 1.6;
  const cell = s / 6;
  for (let y = 1; y < 5; y++) {
    for (let x = 1; x < 5; x++) {
      if (r() > 0.72) continue;
      const cx = x * cell + cell / 2, cy = y * cell + cell / 2;
      g.beginPath();
      const kind = Math.floor(r() * 4);
      if (kind === 0) { g.arc(cx, cy, cell * 0.22, 0, Math.PI * 2); g.stroke(); }
      else if (kind === 1) { g.moveTo(cx - cell * 0.2, cy + cell * 0.2); g.lineTo(cx, cy - cell * 0.24); g.lineTo(cx + cell * 0.2, cy + cell * 0.2); g.stroke(); }
      else if (kind === 2) { g.moveTo(cx, cy - cell * 0.24); g.lineTo(cx, cy + cell * 0.24); g.moveTo(cx - cell * 0.14, cy - cell * 0.2); g.lineTo(cx + cell * 0.14, cy - cell * 0.2); g.stroke(); }
      else { g.ellipse(cx, cy, cell * 0.2, cell * 0.09, 0.4, 0, Math.PI * 2); g.stroke(); }
    }
  }
}

function paintRune(g, s, seed) {
  const r = rng(seed);
  const grd = g.createLinearGradient(0, 0, s, s);
  grd.addColorStop(0, '#9fc4dd');
  grd.addColorStop(0.5, '#cfe6f7');
  grd.addColorStop(1, '#a9cfe8');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  // 룬은 밝은 청록 발광 — emissiveMap 으로도 쓴다
  g.strokeStyle = 'rgba(120,235,255,0.95)';
  g.shadowColor = 'rgba(120,225,255,0.95)';
  g.shadowBlur = 10;
  const n = 4;
  for (let i = 0; i < n; i++) {
    const cx = (i % 2) * (s / 2) + s / 4;
    const cy = Math.floor(i / 2) * (s / 2) + s / 4;
    const R = s * 0.13;
    g.lineWidth = s * 0.016;
    g.beginPath();
    g.arc(cx, cy, R, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    const k = Math.floor(r() * 3);
    if (k === 0) { g.moveTo(cx - R * 0.65, cy); g.lineTo(cx, cy - R * 0.8); g.lineTo(cx + R * 0.65, cy); g.moveTo(cx, cy - R * 0.8); g.lineTo(cx, cy + R * 0.75); }
    else if (k === 1) { g.moveTo(cx - R * 0.7, cy - R * 0.7); g.lineTo(cx + R * 0.7, cy + R * 0.7); g.moveTo(cx + R * 0.7, cy - R * 0.7); g.lineTo(cx - R * 0.55, cy + R * 0.55); }
    else { g.moveTo(cx, cy - R * 0.8); g.lineTo(cx, cy + R * 0.8); g.moveTo(cx - R * 0.6, cy + R * 0.3); g.lineTo(cx + R * 0.6, cy - R * 0.3); }
    g.stroke();
  }
  g.shadowBlur = 0;
  for (let i = 0; i < 200; i++) {
    g.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.4})`;
    g.fillRect(r() * s, r() * s, 1, 1);
  }
}

function paintVermillion(g, s, seed) {
  const r = rng(seed);
  const grd = g.createLinearGradient(0, 0, s, 0);
  grd.addColorStop(0, '#b8303c');
  grd.addColorStop(0.45, '#e05054');
  grd.addColorStop(1, '#a82a36');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = `rgba(80,20,24,${0.08 + r() * 0.14})`;
    g.lineWidth = 0.8 + r() * 1.4;
    const x = r() * s;
    g.beginPath();
    g.moveTo(x, 0);
    for (let y = 0; y <= s; y += s / 6) g.lineTo(x + Math.sin(y * 0.04 + x) * 1.6, y);
    g.stroke();
  }
  g.fillStyle = 'rgba(255,220,200,0.12)';
  g.fillRect(0, 0, s, 2);
}

function paintStripes(g, s, seed) {
  const r = rng(seed);
  g.fillStyle = '#f6f2e6';
  g.fillRect(0, 0, s, s);
  const n = 6;
  for (let i = 0; i < n; i++) {
    if (i % 2) continue;
    g.fillStyle = `rgba(120,110,96,${0.42 + r() * 0.08})`;
    g.fillRect((i / n) * s, 0, s / n, s);
  }
  for (let i = 0; i < 400; i++) {
    g.fillStyle = `rgba(255,255,255,${0.04 + r() * 0.06})`;
    g.fillRect(r() * s, r() * s, 1, 2);
  }
  g.fillStyle = 'rgba(70,60,48,0.18)';
  g.fillRect(0, s - 8, s, 8);
}

const PAINTERS = {
  stripes: (g, s) => paintStripes(g, s, 231),
  vermillion: (g, s) => paintVermillion(g, s, 241),
  grass: (g, s) => paintGrass(g, s, 11, 96, 39),
  grass_lush: (g, s) => paintGrass(g, s, 12, 100, 35),
  grass_maple: (g, s) => paintGrass(g, s, 13, 88, 38),
  grass_winter: (g, s) => paintGrass(g, s, 14, 130, 62),
  path: (g, s) => paintSand(g, s, 21, 36, 66),
  path_cobble: (g, s) => paintCobble(g, s, 22, 36),
  sand: (g, s) => paintSand(g, s, 31, 34, 74),
  sandstone: (g, s) => paintSandstone(g, s, 32, 36, 76),
  stone: (g, s) => paintStone(g, s, 41, 215, 54),
  stone_warm: (g, s) => paintStone(g, s, 42, 34, 58),
  stone_dark: (g, s) => paintStone(g, s, 43, 230, 42),
  stone_abyss: (g, s) => paintStone(g, s, 44, 285, 34),
  cobble: (g, s) => paintCobble(g, s, 51, 34),
  brick: (g, s) => paintBrick(g, s, 61, 12),
  plaster: (g, s) => paintPlaster(g, s, 71, 40, 88),
  roof: (g, s) => paintRoof(g, s, 81, 16, 40),
  roof_red: (g, s) => paintRoof(g, s, 82, 358, 38),
  roof_dark: (g, s) => paintRoof(g, s, 83, 250, 22),
  roof_blue: (g, s) => paintRoof(g, s, 84, 212, 52),
  wood: (g, s) => paintWood(g, s, 91, 28, 48),
  wood_light: (g, s) => paintWood(g, s, 92, 32, 62),
  wood_vert: (g, s) => paintWood(g, s, 93, 28, 46, true),
  wood_dark: (g, s) => paintWood(g, s, 94, 20, 30),
  bark: (g, s) => paintBark(g, s, 95),
  snow: (g, s) => paintSnow(g, s, 101),
  ice: (g, s) => paintIce(g, s, 111),
  lava: (g, s) => paintLava(g, s, 121),
  water: (g, s) => paintWater(g, s, 131),
  water_deep: (g, s) => paintWater(g, s, 132, 206),
  marble: (g, s) => paintMarble(g, s, 141),
  tatami: (g, s) => paintTatami(g, s, 151),
  shoji: (g, s) => paintShoji(g, s, 161),
  bamboo: (g, s) => paintBamboo(g, s, 171),
  leaf: (g, s) => paintLeaf(g, s, 181, 104),
  leaf_maple: (g, s) => paintLeaf(g, s, 182, 340),
  leaf_pine: (g, s) => paintLeaf(g, s, 183, 140),
  cloth: (g, s) => paintCloth(g, s, 191, 352),
  cloth_blue: (g, s) => paintCloth(g, s, 192, 218),
  metal: (g, s) => paintMetal(g, s, 201),
  hieroglyph: (g, s) => paintHieroglyph(g, s, 211),
  rune: (g, s) => paintRune(g, s, 221)
};

/* ══════════════════════════════════════════════════════
   공개 API
   ══════════════════════════════════════════════════════ */

export function hasTexture(kind) { return !!PAINTERS[kind]; }

const REPEATS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 40, 48, 56, 64, 80, 96, 120];
const q = (v) => {
  const a = Math.max(0.25, Math.abs(v));
  let best = REPEATS[0];
  for (const r of REPEATS) if (Math.abs(r - a) < Math.abs(best - a)) best = r;
  return best;
};

export function tex(kind, rx = 1, ry = rx) {
  rx = q(rx); ry = q(ry);
  const key = kind + '|' + rx + '|' + ry;
  let t = TEX.get(key);
  if (t) return t;
  const paint = PAINTERS[kind] || PAINTERS.grass;
  const S = 128;
  const { c, g } = canvas2d(S, S);
  paint(g, S);
  t = toTexture(c);
  t.repeat.set(rx, ry);
  TEX.set(key, t);
  TEX.set(kind + '|base', TEX.get(kind + '|base') || t);
  return t;
}

/* 데이터 텍스처(발광·범프용) — 색공간 없이 */
export function dataTex(kind, rx = 1, ry = rx) {
  rx = q(rx); ry = q(ry);
  const key = 'd:' + kind + '|' + rx + '|' + ry;
  let t = TEX.get(key);
  if (t) return t;
  const paint = PAINTERS[kind] || PAINTERS.stone;
  const { c, g } = canvas2d(128, 128);
  paint(g, 128);
  t = toTexture(c, { srgb: false });
  t.repeat.set(rx, ry);
  TEX.set(key, t);
  return t;
}

/* 텍스처 재질 (종류·반복·색조합으로 캐시) */
export function tmat(kind, opts = {}) {
  const {
    rx = 1, ry = rx, color = 0xffffff, type = 'lambert', opacity = 1, transparent = false,
    side = THREE.FrontSide, emissive = null, emissiveIntensity = 1, emissiveKind = null,
    bump = 0, shininess = 40, specular = 0x6a7480, flat = false, depthWrite = true, fog = true
  } = opts;
  const key = [kind, rx, ry, color, type, opacity, transparent, side, emissive, emissiveIntensity, emissiveKind, bump, shininess, specular, flat, depthWrite, fog].join('|');
  let m = MATS.get(key);
  if (m) return m;

  // 텍스처 자체가 색을 갖고 있으므로 틴트는 흰색 쪽으로 섞어 어두워지지 않게 한다
  const eff = new THREE.Color(color).lerp(new THREE.Color(0xffffff), color === 0xffffff ? 0 : 0.45);
  const params = {
    color: eff,
    map: tex(kind, rx, ry),
    transparent,
    opacity,
    side,
    flatShading: flat,
    depthWrite,
    fog
  };
  if (type === 'phong') {
    params.shininess = shininess;
    params.specular = new THREE.Color(specular);
    m = new THREE.MeshPhongMaterial(params);
  } else if (type === 'basic') {
    const bparams = { color: eff, map: params.map, transparent, opacity, side, depthWrite, fog };
    m = new THREE.MeshBasicMaterial(bparams);
  } else {
    m = new THREE.MeshLambertMaterial(params);
  }
  // 범프맵은 소프트웨어 렌더러에서 크래시를 일으켜 사용하지 않는다 (텍스처 음영으로 대체)
  if (false && bump) { m.bumpScale = bump; }
  if (emissive !== null) {
    m.emissive = new THREE.Color(emissive);
    m.emissiveIntensity = emissiveIntensity;
    if (emissiveKind) m.emissiveMap = tex(emissiveKind === kind ? kind : emissiveKind, rx, ry);
    else if (m.emissive) m.emissiveMap = params.map;
  }
  m.needsUpdate = true;
  m.userData.shared = true;
  MATS.set(key, m);
  return m;
}

/* 색 단색 재질도 캐시 (기존 mat() 대체용, 월드 정적 오브젝트 한정) */
export function flatMat(color, opts = {}) {
  const { type = 'lambert', ...rest } = opts;
  const key = 'c:' + color + '|' + JSON.stringify(rest);
  let m = MATS.get(key);
  if (m) return m;
  const P = type === 'phong' ? THREE.MeshPhongMaterial : type === 'basic' ? THREE.MeshBasicMaterial : THREE.MeshLambertMaterial;
  m = new P({ color, ...rest });
  m.needsUpdate = true;
  m.userData.shared = true;
  MATS.set(key, m);
  return m;
}

/* 간판·현판 — 한글 텍스트를 그려 넣는다 */
export function signTexture(text, opts = {}) {
  const { bg = '#2c2118', fg = '#f3dfa8', border = '#c9a45c', w = 256, h = 128, sub = '' } = opts;
  const key = 'sign:' + text + '|' + bg + fg + border + sub;
  let t = TEX.get(key);
  if (t) return t;
  const { c, g } = canvas2d(w, h);
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, bg);
  grd.addColorStop(1, '#120d09');
  g.fillStyle = grd;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = border;
  g.lineWidth = 5;
  g.strokeRect(4, 4, w - 8, h - 8);
  g.strokeStyle = 'rgba(255,255,255,0.12)';
  g.lineWidth = 1;
  g.strokeRect(9, 9, w - 18, h - 18);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${sub ? Math.round(h * 0.36) : Math.round(h * 0.46)}px "Noto Sans KR", "Apple SD Gothic Neo", sans-serif`;
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = 6;
  g.fillText(text, w / 2, sub ? h * 0.4 : h / 2);
  if (sub) {
    g.font = `700 ${Math.round(h * 0.2)}px "Noto Sans KR", sans-serif`;
    g.fillStyle = 'rgba(243,223,168,0.75)';
    g.fillText(sub, w / 2, h * 0.72);
  }
  g.shadowBlur = 0;
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = ANISO;
  TEX.set(key, t);
  return t;
}

export function signMat(text, opts = {}) {
  const key = 'signm:' + text + '|' + JSON.stringify(opts);
  let m = MATS.get(key);
  if (m) return m;
  m = new THREE.MeshLambertMaterial({ map: signTexture(text, opts), emissive: 0x2a1c10, emissiveIntensity: 0.35 });
  m.userData.shared = true;
  MATS.set(key, m);
  return m;
}

/* 하늘 그라디언트 (구역 팔레트) */
export function skyTexture(topHex, horizonHex, opts = {}) {
  const { bottomHex = horizonHex, band = 0.34, haze = 1, clouds = 1 } = opts;
  const key = 'sky:' + topHex + horizonHex + bottomHex + band + haze + clouds;
  let t = TEX.get(key);
  if (t) return t;
  const W = 512, H = 256;
  const { c, g } = canvas2d(W, H);
  const col = (h) => '#' + new THREE.Color(h).getHexString();
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, col(topHex));
  grd.addColorStop(Math.max(0.2, 0.62 - band * 0.3), col(topHex));
  grd.addColorStop(0.86, col(horizonHex));
  grd.addColorStop(1, col(bottomHex));
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  // 구름 — 위쪽 절반에 부드러운 덩어리
  if (clouds > 0) {
    const r = rng(777);
    for (let i = 0; i < 16 * clouds; i++) {
      const cx = r() * W;
      const cy = r() * H * 0.44 + H * 0.04;
      const cw = 40 + r() * 110;
      const chh = 8 + r() * 16;
      const a = (0.05 + r() * 0.18) * (1 - cy / (H * 0.6));
      const grd2 = g.createRadialGradient(cx, cy, 0, cx, cy, cw);
      grd2.addColorStop(0, `rgba(255,255,255,${Math.max(0, a)})`);
      grd2.addColorStop(0.6, `rgba(255,255,255,${Math.max(0, a * 0.4)})`);
      grd2.addColorStop(1, 'rgba(255,255,255,0)');
      g.save();
      g.translate(cx, cy);
      g.scale(1, chh / cw);
      g.fillStyle = grd2;
      g.beginPath();
      g.arc(0, 0, cw, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  // 지평선 근처 옅은 띠 (대기 원근)
  const grd3 = g.createLinearGradient(0, H * 0.6, 0, H);
  grd3.addColorStop(0, 'rgba(255,255,255,0)');
  grd3.addColorStop(0.8, `rgba(255,255,255,${0.18 * haze})`);
  grd3.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd3;
  g.fillRect(0, H * 0.6, W, H * 0.4);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  TEX.set(key, t);
  return t;
}

export function skyDome(topHex, horizonHex, opts = {}) {
  const geo = new THREE.SphereGeometry(opts.radius || 760, 28, 18);
  const m = new THREE.MeshBasicMaterial({
    map: skyTexture(topHex, horizonHex, opts),
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false
  });
  const mesh = new THREE.Mesh(geo, m);
  mesh.renderOrder = -10;
  mesh.position.y = -40;
  return mesh;
}

/* 부드러운 빛무리 스프라이트 (랜턴·횃불·마법진) */
export function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const key = 'glow:' + inner + outer;
  let t = TEX.get(key);
  if (t) return t;
  const { c, g } = canvas2d(64, 64);
  const grd = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  grd.addColorStop(0, inner);
  grd.addColorStop(0.4, inner.replace(/[\d.]+\)$/, '0.45)'));
  grd.addColorStop(1, outer);
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  TEX.set(key, t);
  return t;
}

export function glowSprite(color = 0xffe4a8, size = 2, opacity = 0.8) {
  const m = new THREE.SpriteMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false
  });
  const s = new THREE.Sprite(m);
  s.scale.set(size, size, 1);
  return s;
}

/* 문(포탈) 소용돌이 — 가운데가 밝고 바깥으로 말려 나가는 마법진 */
export function portalTexture(color = 0x9fd8ff) {
  const key = 'portal:' + color;
  let t = TEX.get(key);
  if (t) return t;
  const S = 256;
  const { c, g } = canvas2d(S, S);
  const r = rng(9091);
  const col = (a) => {
    const cc = new THREE.Color(color);
    return `rgba(${[cc.r, cc.g, cc.b].map((v) => Math.round(Math.min(1, v) * 255)).join(',')},${a})`;
  };
  g.clearRect(0, 0, S, S);
  const cx = S / 2, cy = S / 2;
  // 중심 광원
  const core = g.createRadialGradient(cx, cy, 0, cx, cy, S * 0.5);
  core.addColorStop(0, 'rgba(255,255,255,0.95)');
  core.addColorStop(0.16, col(0.6));
  core.addColorStop(0.55, col(0.18));
  core.addColorStop(1, col(0));
  g.fillStyle = core;
  g.beginPath(); g.arc(cx, cy, S * 0.5, 0, Math.PI * 2); g.fill();
  // 소용돌이 팔
  for (let k = 0; k < 5; k++) {
    g.beginPath();
    for (let i = 0; i <= 90; i++) {
      const a = (i / 90) * Math.PI * 2.2 + k * (Math.PI * 2 / 5);
      const rr = 6 + (i / 90) * S * 0.46;
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.strokeStyle = col(0.3 + r() * 0.2);
    g.lineWidth = 2 + r() * 3;
    g.stroke();
  }
  // 룬 눈금
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const rr = S * (0.34 + (i % 3) * 0.04);
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-4, 0); g.lineTo(0, -6); g.lineTo(4, 0);
    g.moveTo(0, -6); g.lineTo(0, 6);
    g.stroke();
    g.restore();
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  TEX.set(key, t);
  return t;
}

/* 구름 — 부드러운 원형 덩어리를 여러 겹 쌓아 만든 텍스처 (스프라이트용) */
export function cloudTexture() {
  const key = 'cloudtex';
  let t = TEX.get(key);
  if (t) return t;
  const W = 256, H = 128;
  const { c, g } = canvas2d(W, H);
  const r = rng(4242);
  g.clearRect(0, 0, W, H);
  for (let i = 0; i < 26; i++) {
    const x = W * (0.12 + r() * 0.76);
    const y = H * (0.42 + r() * 0.3);
    const rad = 14 + r() * 34;
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, 'rgba(255,255,255,0.5)');
    grd.addColorStop(0.55, 'rgba(252,254,255,0.24)');
    grd.addColorStop(1, 'rgba(250,252,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  // 아래쪽은 살짝 회색 그늘 (가장자리로 갈수록 다시 투명하게 — 스프라이트 테두리가 보이지 않도록)
  const sh = g.createLinearGradient(0, H * 0.45, 0, H);
  sh.addColorStop(0, 'rgba(196,212,228,0)');
  sh.addColorStop(0.62, 'rgba(186,204,222,0.24)');
  sh.addColorStop(1, 'rgba(186,204,222,0)');
  g.fillStyle = sh;
  g.fillRect(0, 0, W, H);
  // 사방 테두리를 부드럽게 지운다
  const mask = g.createRadialGradient(W / 2, H / 2, H * 0.28, W / 2, H / 2, W * 0.52);
  mask.addColorStop(0, 'rgba(0,0,0,0)');
  mask.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = mask;
  g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  TEX.set(key, t);
  return t;
}

/* 천천히 흐르는 텍스처 애니메이션 등록 (물·용암) */
const FLOWERS = [];
export function flow(material, dx = 0.02, dy = 0.01) {
  if (!material || !material.map || material.userData.flowing) return material;
  material.userData.flowing = { dx, dy };
  material.userData.base = material.map;
  FLOWERS.push(material);
  return material;
}
export function updateTextures(dt) {
  for (const m of FLOWERS) {
    const f = m.userData.flowing;
    if (!f || !m.map) continue;
    m.map.offset.x = (m.map.offset.x + f.dx * dt) % 1;
    m.map.offset.y = (m.map.offset.y + f.dy * dt) % 1;
  }
}
