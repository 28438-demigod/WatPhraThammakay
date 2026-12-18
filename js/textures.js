// Procedural canvas textures: everything in the game is generated at load time,
// so the project ships with no image assets.
import * as THREE from 'three';
import { makeNoise, rng, clamp } from './util.js';

const noise = makeNoise(7);
export const FONT_TH = '"Sarabun", "Noto Sans Thai", "Loma", "Tahoma", sans-serif';
export const FONT_TITLE = '"Srisakdi", "Sarabun", "Noto Sans Thai", serif';

export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function tex(c, { repeat = true, srgb = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

// Fill a canvas from a per-pixel function returning [r,g,b] (0..255).
function paint(w, h, fn) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b, a = 255] = fn(x, y);
    const i = (y * w + x) * 4;
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = a;
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

// Convert the luminance of a canvas into a tangent-space normal map.
export function normalFromHeight(src, strength = 2, channel = -1) {
  const w = src.width, h = src.height;
  const sd = src.getContext('2d').getImageData(0, 0, w, h).data;
  const H = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) H[i] = channel >= 0 ? sd[i * 4 + channel] / 255 : (sd[i * 4] + sd[i * 4 + 1] + sd[i * 4 + 2]) / 765;
  return paint(w, h, (x, y) => {
    const l = H[y * w + ((x - 1 + w) % w)], r = H[y * w + ((x + 1) % w)];
    const u = H[((y - 1 + h) % h) * w + x], d = H[((y + 1) % h) * w + x];
    let nx = (l - r) * strength, ny = (u - d) * strength, nz = 1;
    const len = Math.hypot(nx, ny, nz);
    return [((nx / len) * 0.5 + 0.5) * 255, ((ny / len) * 0.5 + 0.5) * 255, ((nz / len) * 0.5 + 0.5) * 255];
  });
}

export function makeTextures(quality = 1) {
  const S = quality > 0 ? 512 : 256;
  const T = {};
  const R = rng(11);

  // --- grass / earth (temple lawns, dry season) ---
  const grass = paint(S, S, (x, y) => {
    const n = noise.tile(x / S * 8, y / S * 8, 8, 5);
    const m = noise.tile(x / S * 2 + 3, y / S * 2 + 7, 2, 3);
    const k = clamp(0.5 + n * 1.4, 0, 1);
    const dirt = clamp(0.5 + m * 2.2, 0, 1);
    const g = [38 + 30 * k, 52 + 40 * k, 26 + 16 * k];
    const e = [58 + 30 * k, 48 + 24 * k, 36 + 16 * k];
    return g.map((v, i) => v * (1 - dirt * 0.6) + e[i] * dirt * 0.6);
  });
  { const ctx = grass.getContext('2d'); for (let i = 0; i < S * 6; i++) { const x = R() * S, y = R() * S; ctx.strokeStyle = `rgba(${60 + R() * 40},${80 + R() * 50},${30 + R() * 20},0.5)`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (R() - 0.5) * 3, y - 2 - R() * 5); ctx.stroke(); } }
  T.grass = tex(grass);

  // --- asphalt ---
  const asphalt = paint(S, S, (x, y) => {
    const n = noise.tile(x / S * 16, y / S * 16, 16, 3), s = R();
    const v = 46 + n * 30 + (s > 0.97 ? 30 : 0) - (s < 0.02 ? 12 : 0);
    return [v, v, v + 2];
  });
  { const ctx = asphalt.getContext('2d'); ctx.strokeStyle = 'rgba(20,20,20,0.6)'; for (let i = 0; i < 6; i++) { ctx.beginPath(); let x = R() * S, y = R() * S; ctx.moveTo(x, y); for (let k = 0; k < 12; k++) { x += (R() - 0.5) * 30; y += (R() - 0.5) * 30; ctx.lineTo(x, y); } ctx.stroke(); } }
  T.asphalt = tex(asphalt);

  // --- concrete slabs (paths, ring floor) : tile = 4 m ---
  const concrete = paint(S, S, (x, y) => {
    const n = noise.tile(x / S * 12, y / S * 12, 12, 4);
    const st = noise.tile(x / S * 3 + 9, y / S * 3, 3, 3);
    let v = 150 + n * 40 - Math.max(0, st) * 60;
    const sx = x % (S / 2), sy = y % (S / 2);
    if (sx < 2 || sy < 2) v -= 55;
    return [v, v * 0.98, v * 0.95];
  });
  T.concrete = tex(concrete);
  T.concreteN = tex(normalFromHeight(concrete, 3), { srgb: false });

  // --- meditation plaza: pale granite with painted seating grid, tile = 8 m ---
  const plaza = paint(S, S, (x, y) => {
    const n = noise.tile(x / S * 20, y / S * 20, 20, 3);
    const st = noise.tile(x / S * 2 + 1, y / S * 2 + 4, 2, 4);
    let v = 165 + n * 26 - Math.max(0, st) * 50;
    const cell = S / 8; // 1 m
    const sx = x % cell, sy = y % cell;
    if (sx < 1.2 || sy < 1.2) v -= 30;            // stone joints
    const big = S / 2; const bx = x % big, by = y % big;
    if (bx < 2.5 || by < 2.5) return [v + 60, v + 62, v + 66];  // painted white lines every 4 m
    return [v, v, v * 0.98];
  });
  T.plaza = tex(plaza);
  T.plazaN = tex(normalFromHeight(plaza, 1.5), { srgb: false });

  // --- granite steps (Sangha-ratanam) ---
  const granite = paint(S / 2, S / 2, (x, y) => {
    const n = noise.tile(x / (S / 2) * 30, y / (S / 2) * 30, 30, 2), s = R();
    const v = 95 + n * 40 + (s > 0.9 ? 40 : 0) - (s < 0.08 ? 30 : 0);
    return [v, v, v + 4];
  });
  T.granite = tex(granite);

  // --- white marble (Dhamma-ratanam ring) ---
  const marble = paint(S / 2, S / 2, (x, y) => {
    const n = noise.tile(x / (S / 2) * 4, y / (S / 2) * 4, 4, 5);
    const vein = Math.abs(Math.sin((x / (S / 2)) * 12 + n * 9));
    const v = 205 + n * 20 - (vein < 0.08 ? 35 : 0);
    return [v, v, v - 4];
  });
  T.marble = tex(marble);

  // --- plaster walls with windows (generic temple buildings): 12 m wide x 12 m tall ---
  const wall = canvas(S, S), wc = wall.getContext('2d');
  wc.drawImage(paint(S, S, (x, y) => { const n = noise.tile(x / S * 6, y / S * 6, 6, 4); const st = Math.max(0, noise.tile(x / S * 2, y / S * 8, 2, 3)); const v = 196 + n * 22 - st * 70 * (y / S); return [v, v * 0.97, v * 0.9]; }), 0, 0);
  const fl = S / 3;
  for (let f = 0; f < 3; f++) {
    wc.fillStyle = 'rgba(120,110,100,0.5)'; wc.fillRect(0, f * fl + fl - 6, S, 6);
    for (let k = 0; k < 4; k++) {
      const x = k * (S / 4) + S / 16, y = f * fl + fl * 0.28, w = S / 8, h = fl * 0.45;
      wc.fillStyle = '#0d1014'; wc.fillRect(x, y, w, h);
      wc.fillStyle = 'rgba(80,100,120,0.25)'; wc.fillRect(x + 3, y + 3, w / 2 - 4, h - 6);
      wc.strokeStyle = '#6b6258'; wc.lineWidth = 4; wc.strokeRect(x, y, w, h);
      wc.beginPath(); wc.moveTo(x + w / 2, y); wc.lineTo(x + w / 2, y + h); wc.stroke();
    }
  }
  T.wall = tex(wall);

  // --- Thai roof tiles ---
  const roof = paint(S / 2, S / 2, (x, y) => {
    const row = Math.floor(y / 16), off = row % 2 ? 8 : 0;
    const tx = (x + off) % 16, ty = y % 16;
    const n = noise.tile(x / (S / 2) * 8, y / (S / 2) * 8, 8, 2);
    let v = 0.75 + n * 0.3 - (ty > 12 ? 0.35 : 0) - (tx < 1 ? 0.2 : 0);
    return [70 * v, 82 * v, 80 * v];
  });
  T.roof = tex(roof);
  const roofRed = paint(S / 2, S / 2, (x, y) => {
    const row = Math.floor(y / 16), off = row % 2 ? 8 : 0;
    const tx = (x + off) % 16, ty = y % 16;
    const n = noise.tile(x / (S / 2) * 8, y / (S / 2) * 8, 8, 2);
    let v = 0.75 + n * 0.3 - (ty > 12 ? 0.35 : 0) - (tx < 1 ? 0.2 : 0);
    return [150 * v, 70 * v, 40 * v];
  });
  T.roofRed = tex(roofRed);

  // --- brushed stainless steel (amphitheatre pyramids) ---
  const steel = paint(S / 2, S / 2, (x, y) => { const n = noise.tile(x / (S / 2) * 64, y / (S / 2) * 2, 64, 2); const v = 150 + n * 50; return [v, v + 2, v + 6]; });
  T.steel = tex(steel);

  // --- hammered gold (statues, finials) ---
  const gold = paint(S / 2, S / 2, (x, y) => { const n = noise.tile(x / (S / 2) * 10, y / (S / 2) * 10, 10, 4); const v = 0.8 + n * 0.4; return [255 * v, 190 * v, 80 * v]; });
  T.gold = tex(gold);

  // --- water normal ---
  const wn = paint(256, 256, (x, y) => { const n = noise.tile(x / 256 * 8, y / 256 * 8, 8, 4); const v = 128 + n * 127; return [v, v, v]; });
  T.waterN = tex(normalFromHeight(wn, 4), { srgb: false });

  // --- preta skin: grey-brown, stretched, ribbed ---
  const skin = paint(256, 256, (x, y) => {
    const n = noise.tile(x / 256 * 6, y / 256 * 18, 6, 5);
    const rib = Math.pow(Math.abs(Math.sin((y / 256) * Math.PI * 14)), 6) * (Math.abs(x - 128) < 90 ? 1 : 0);
    const v = 56 + n * 40 - rib * 25;
    return [v * 1.05, v * 0.98, v * 0.9];
  });
  T.skin = tex(skin);
  T.skinN = tex(normalFromHeight(skin, 4), { srgb: false });

  // --- sprites ---
  const flame = canvas(64, 128), fc = flame.getContext('2d');
  const fg = fc.createRadialGradient(32, 84, 2, 32, 76, 40);
  fg.addColorStop(0, 'rgba(255,255,235,1)'); fg.addColorStop(0.25, 'rgba(255,215,120,0.95)'); fg.addColorStop(0.6, 'rgba(255,120,30,0.5)'); fg.addColorStop(1, 'rgba(255,60,0,0)');
  fc.fillStyle = fg; fc.beginPath(); fc.moveTo(32, 6); fc.bezierCurveTo(58, 60, 54, 120, 32, 120); fc.bezierCurveTo(10, 120, 6, 60, 32, 6); fc.fill();
  T.flame = tex(flame, { repeat: false });

  const glow = canvas(128, 128), gc = glow.getContext('2d');
  const gg = gc.createRadialGradient(64, 64, 0, 64, 64, 64);
  gg.addColorStop(0, 'rgba(255,255,255,1)'); gg.addColorStop(0.3, 'rgba(255,255,255,0.45)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
  gc.fillStyle = gg; gc.fillRect(0, 0, 128, 128);
  T.glow = tex(glow, { repeat: false });

  T.buddha = makeBuddhaTile();
  return T;
}

// Rows of tiny seated Dhammakaya Buddha images, as on the cetiya's dome.
// One cell = one image. RGB = colour, A = relief height (used for bump shading).
function makeBuddhaTile() {
  const W = 128, H = 160;
  const c = canvas(W, H), ctx = c.getContext('2d');
  // relief mask
  const m = canvas(W, H), mc = m.getContext('2d');
  mc.fillStyle = '#000'; mc.fillRect(0, 0, W, H);
  const fig = (g) => {
    g.beginPath();
    // lotus base
    g.ellipse(64, 146, 56, 10, 0, 0, Math.PI * 2);
    g.moveTo(10, 146); g.lineTo(118, 146); g.lineTo(110, 132); g.lineTo(18, 132); g.closePath();
    // crossed legs
    g.moveTo(14, 132); g.bezierCurveTo(14, 112, 40, 104, 64, 106); g.bezierCurveTo(88, 104, 114, 112, 114, 132); g.closePath();
    // torso / robe
    g.moveTo(34, 112); g.bezierCurveTo(30, 84, 36, 62, 50, 56); g.lineTo(78, 56); g.bezierCurveTo(92, 62, 98, 84, 94, 112); g.closePath();
    // head + ushnisha (smooth, rounded — Dhammakaya style)
    g.moveTo(64 + 17, 40); g.arc(64, 40, 17, 0, Math.PI * 2);
    g.moveTo(64 + 8, 18); g.arc(64, 20, 8, 0, Math.PI * 2);
    g.moveTo(64 + 3, 8); g.arc(64, 9, 3.5, 0, Math.PI * 2);
  };
  mc.filter = 'blur(3px)'; mc.fillStyle = '#fff'; fig(mc); mc.fill();
  mc.filter = 'none';
  // colour
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#3a2a10'); bg.addColorStop(1, '#22180a');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const gold = ctx.createLinearGradient(20, 0, 108, H);
  gold.addColorStop(0, '#fff0b0'); gold.addColorStop(0.35, '#f0c050'); gold.addColorStop(0.7, '#c08a28'); gold.addColorStop(1, '#8a5a14');
  ctx.fillStyle = gold; fig(ctx); ctx.fill();
  // hands in lap (meditation mudra) and robe line
  ctx.strokeStyle = 'rgba(90,55,10,0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(64, 104, 16, 5, 0, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(50, 58); ctx.bezierCurveTo(60, 80, 78, 92, 92, 100); ctx.stroke();
  // merge relief into alpha
  const cd = ctx.getImageData(0, 0, W, H), md = mc.getImageData(0, 0, W, H).data;
  for (let i = 0; i < W * H; i++) cd.data[i * 4 + 3] = md[i * 4];
  ctx.putImageData(cd, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.premultiplyAlpha = false;
  return t;
}

// Thai temple signboard (white text on deep blue, gold frame), returns texture + aspect.
export function makeSign(lines, { w = 1024, h = 384, bg = '#173a6b', fg = '#ffffff', arrow = null, sub = null } = {}) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = '#b8902f'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = bg; ctx.fillRect(14, 14, w - 28, h - 28);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const n = lines.length + (sub ? 0.6 : 0);
  let size = Math.min(120, (h - 60) / n * 0.82);
  lines.forEach((ln, i) => {
    ctx.font = `700 ${size}px ${FONT_TH}`;
    let s = size;
    while (ctx.measureText(ln).width > w - (arrow ? 260 : 80) && s > 20) { s -= 4; ctx.font = `700 ${s}px ${FONT_TH}`; }
    ctx.fillText(ln, arrow === 'left' ? w / 2 + 70 : arrow ? w / 2 - 70 : w / 2, 30 + (i + 0.5) * ((h - 60 - (sub ? size * 0.6 : 0)) / lines.length));
  });
  if (sub) { ctx.font = `500 ${size * 0.42}px ${FONT_TH}`; ctx.fillStyle = '#cfe0ff'; ctx.fillText(sub, w / 2, h - 30 - size * 0.32); }
  if (arrow) {
    ctx.save(); ctx.translate(arrow === 'left' ? 110 : w - 110, h / 2);
    ctx.rotate({ right: 0, left: Math.PI, up: -Math.PI / 2, down: Math.PI / 2 }[arrow] || 0);
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.moveTo(60, 0); ctx.lineTo(0, -50); ctx.lineTo(0, -20); ctx.lineTo(-60, -20); ctx.lineTo(-60, 20); ctx.lineTo(0, 20); ctx.lineTo(0, 50); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { tex: t, aspect: w / h };
}

// Painted text on transparent background (e.g. "คอร์ 12" on amphitheatre pillars).
export function makeLabel(text, { w = 256, h = 128, color = '#f2efe6', font = FONT_TH, weight = 700 } = {}) {
  const c = canvas(w, h), ctx = c.getContext('2d');
  ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let s = h * 0.7; ctx.font = `${weight} ${s}px ${font}`;
  while (ctx.measureText(text).width > w * 0.92 && s > 10) { s -= 2; ctx.font = `${weight} ${s}px ${font}`; }
  ctx.fillText(text, w / 2, h / 2);
  return c;
}
