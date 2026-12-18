// Shared pieces for the hall interiors: glowing lamps, chandeliers, ceiling fans, painted
// ceilings and wall panels, museum boards, flower vases and instancing helpers.
import * as THREE from 'three';
import { merge, box, cyl } from './geom.js';
import { canvas, FONT_TH } from '../textures.js';

// lamp glass that reads as lit at night (bloom picks it up)
export function lampMaterial(color = 0xffe2a8, k = 1.6) {
  return new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: color, emissiveIntensity: k, roughness: 0.4 });
}

// many copies of one geometry: list of [x, y, z, ry] (or a function filling a Matrix4)
export function instances(geo, mat, list, { cast = false, receive = true, scale = null } = {}) {
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(1, 1, 1);
  list.forEach((e, i) => {
    q.setFromAxisAngle(up, e[3] || 0); p.set(e[0], e[1], e[2]);
    if (scale) s.setScalar(typeof scale === 'function' ? scale(e, i) : scale); else if (e[4]) s.setScalar(e[4]); else s.setScalar(1);
    m4.compose(p, q, s); im.setMatrixAt(i, m4);
  });
  im.castShadow = cast; im.receiveShadow = receive; im.computeBoundingSphere();
  return im;
}

// a Thai-style chandelier: tiers of gold rings hung with glowing drops, a finial below.
// Returns { frame, glow } geometries, origin at the hanging point, hanging down by ~h.
export function chandelier(r = 1.2, h = 2.2, tiers = 3) {
  const frame = [], glow = [];
  frame.push(cyl(0.025, 0.025, h * 0.35, 6, 0, -h * 0.175, 0));
  for (let t = 0; t < tiers; t++) {
    const rr = r * (1 - t * 0.28), y = -h * 0.4 - t * h * 0.18;
    const ring = new THREE.TorusGeometry(rr, 0.035, 6, 32); ring.rotateX(Math.PI / 2); ring.translate(0, y, 0);
    frame.push(ring);
    const n = Math.max(8, Math.round(rr * 10));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      glow.push(new THREE.SphereGeometry(0.055, 6, 4).translate(rr * Math.cos(a), y - 0.1, rr * Math.sin(a)));
      if (k % 2 === 0) frame.push(cyl(0.012, 0.012, 0.18, 4, rr * Math.cos(a), y - 0.03, rr * Math.sin(a)));
    }
    // spokes up to the stem
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + t * 0.4, g = new THREE.CylinderGeometry(0.015, 0.015, rr, 4);
      g.rotateZ(Math.PI / 2); g.rotateY(-a); g.translate((rr / 2) * Math.cos(a), y + 0.06, (rr / 2) * Math.sin(a));
      frame.push(g);
    }
  }
  const yb = -h * 0.4 - (tiers - 1) * h * 0.18;
  frame.push(new THREE.LatheGeometry([[0, 0], [0.16, -0.05], [0.12, -0.25], [0.05, -0.45], [0, -0.6]].map(([x, y]) => new THREE.Vector2(x, y)), 12).translate(0, yb - 0.05, 0));
  glow.push(new THREE.SphereGeometry(0.14, 10, 8).translate(0, yb - 0.1, 0));
  return { frame: merge(frame), glow: merge(glow) };
}

// a ceiling fan (three blades, hub, rod); origin at the ceiling
export function ceilingFan(rod = 0.8, blade = 0.75) {
  const parts = [cyl(0.02, 0.02, rod, 4, 0, -rod / 2, 0), cyl(0.14, 0.11, 0.16, 8, 0, -rod - 0.05, 0)];
  for (let k = 0; k < 3; k++) {
    const g = box(blade, 0.015, 0.13, blade / 2 + 0.1, -rod - 0.05, 0); g.rotateY((k / 3) * Math.PI * 2 + 0.3);
    parts.push(g);
  }
  return merge(parts);
}

// a brass vase with a mound of flowers (two geometries: vase, flowers)
export function flowerVase(h = 0.45) {
  const vase = new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.1, 0.03], [0.06, 0.1], [0.07, h * 0.55], [0.12, h * 0.85], [0.1, h], [0, h]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  const fl = [];
  for (let k = 0; k < 9; k++) {
    const a = k * 2.4, rr = k === 0 ? 0 : 0.09 + (k % 3) * 0.03;
    fl.push(new THREE.SphereGeometry(0.06, 6, 4).translate(rr * Math.cos(a), h + 0.07 + (k === 0 ? 0.06 : 0) - rr * 0.3, rr * Math.sin(a)));
  }
  return { vase, flowers: merge(fl) };
}

// tall standing candelabrum (เชิงเทียน) with a candle on top; origin on the floor
export function candelabrum(h = 1.6) {
  return {
    frame: new THREE.LatheGeometry([[0, 0], [0.22, 0], [0.22, 0.04], [0.08, 0.12], [0.04, 0.3], [0.05, h * 0.5], [0.035, h * 0.55], [0.035, h - 0.08], [0.12, h - 0.04], [0.12, h], [0, h]].map(([x, y]) => new THREE.Vector2(x, y)), 14),
    candle: cyl(0.04, 0.04, 0.3, 8, 0, h + 0.15, 0),
    flame: new THREE.SphereGeometry(0.035, 6, 5).scale(1, 1.8, 1).translate(0, h + 0.36, 0),
  };
}

// ---------------- painted surfaces ----------------

// deep red ceiling with gold eight-pointed stars in coffers (ดาวเพดาน); one coffer per repeat
export function starCeiling() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#5a1712'; g.fillRect(0, 0, S, S);
  const gr = g.createRadialGradient(S / 2, S / 2, 10, S / 2, S / 2, S * 0.7);
  gr.addColorStop(0, 'rgba(140,40,28,0.6)'); gr.addColorStop(1, 'rgba(30,6,4,0.4)');
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#d4a548'; g.lineWidth = 6; g.strokeRect(3, 3, S - 6, S - 6);
  g.lineWidth = 2; g.strokeRect(14, 14, S - 28, S - 28);
  const star = (cx, cy, R, r, n) => {
    g.beginPath();
    for (let k = 0; k < n * 2; k++) { const a = (k / (n * 2)) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? r : R; g.lineTo(cx + rr * Math.cos(a), cy + rr * Math.sin(a)); }
    g.closePath(); g.fill();
  };
  g.fillStyle = '#e6b955'; star(S / 2, S / 2, 70, 30, 8);
  g.fillStyle = '#7a2016'; star(S / 2, S / 2, 34, 15, 8);
  g.fillStyle = '#f3cf72'; g.beginPath(); g.arc(S / 2, S / 2, 10, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#d4a548'; for (const [x, y] of [[14, 14], [S - 14, 14], [14, S - 14], [S - 14, S - 14]]) star(x, y, 16, 7, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// a cream wall with a dado, gold-lined panels and a cornice band; u repeats every 4 m, v spans the wall height
export function panelWall() {
  const W = 256, H = 512, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, W, H);
  // dado (lower 1.2 m of an 8 m wall)
  g.fillStyle = '#7b3a26'; g.fillRect(0, H * 0.85, W, H * 0.15);
  g.fillStyle = '#c99a45'; g.fillRect(0, H * 0.85, W, 4); g.fillRect(0, H - 4, W, 4);
  // a tall panel with a gold line and a small lotus at the top
  g.strokeStyle = 'rgba(190,140,60,0.85)'; g.lineWidth = 3; g.strokeRect(30, H * 0.12, W - 60, H * 0.68);
  g.lineWidth = 1.5; g.strokeRect(40, H * 0.14, W - 80, H * 0.64);
  g.fillStyle = 'rgba(200,150,62,0.9)';
  g.beginPath(); g.moveTo(W / 2, H * 0.155); g.quadraticCurveTo(W / 2 + 16, H * 0.19, W / 2, H * 0.215); g.quadraticCurveTo(W / 2 - 16, H * 0.19, W / 2, H * 0.155); g.fill();
  // cornice
  g.fillStyle = '#c99a45'; g.fillRect(0, 0, W, H * 0.05); g.fillStyle = '#8c2a1c'; g.fillRect(0, H * 0.05, W, H * 0.02);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// a museum board: year band, Thai title, English line, short text in both languages
export function museumBoard({ year, th, en, body = '', bodyEn = '' }, { cw = 1024, ch = 768 } = {}) {
  const c = canvas(cw, ch), g = c.getContext('2d');
  g.scale(cw / 1024, ch / 768);
  const w = 1024, h = 768;
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#2a1d10'); bg.addColorStop(1, '#120c06');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#d6a74a'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
  g.lineWidth = 2; g.strokeRect(34, 34, w - 68, h - 68);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const fit = (s, size, weight, maxW) => { let z = size; g.font = `${weight} ${z}px ${FONT_TH}`; while (g.measureText(s).width > maxW && z > 14) { z -= 2; g.font = `${weight} ${z}px ${FONT_TH}`; } return z; };
  const wrap = (s, x, y, size, maxW, lh, color, weight = 500) => {
    g.fillStyle = color; g.font = `${weight} ${size}px ${FONT_TH}`;
    const words = /[\u0E00-\u0E7F]/.test(s) ? s.split(/(?<=\s)|(?=\s)/) : s.split(/(?<= )/);
    let line = '';
    for (const wd of words) {
      if (g.measureText(line + wd).width > maxW && line) { g.fillText(line.trim(), x, y); y += lh; line = wd.trimStart(); } else line += wd;
    }
    if (line.trim()) { g.fillText(line.trim(), x, y); y += lh; }
    return y;
  };
  const X = 70, MW = w - 140;
  if (year) { fit(year, 76, 700, MW); g.fillStyle = '#f0c660'; g.fillText(year, X, 130); }
  let y = year ? 210 : 140;
  fit(th, 62, 700, MW); g.fillStyle = '#fff3dc'; g.fillText(th, X, y); y += 52;
  fit(en, 36, 500, MW); g.fillStyle = '#d9c4a0'; g.fillText(en, X, y); y += 30;
  g.fillStyle = '#d6a74a'; g.fillRect(X, y, 120, 4); y += 56;
  if (body) y = wrap(body, X, y, 34, MW, 46, '#efe2c8') + 14;
  if (bodyEn) wrap(bodyEn, X, y, 27, MW, 37, '#bfae90', 400);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// a vertical plane on the segment A–B, facing the point `toward`; u repeats every uRep metres
export function wallPlane(ax, az, bx, bz, y0, y1, toward, uRep = 4) {
  const L = Math.hypot(bx - ax, bz - az);
  let th = Math.atan2(bz - az, bx - ax);
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  if (-Math.sin(th) * (toward[0] - mx) + Math.cos(th) * (toward[1] - mz) < 0) th += Math.PI;
  const g = new THREE.PlaneGeometry(L, y1 - y0);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) * L) / uRep);
  g.rotateY(-th); g.translate(mx, (y0 + y1) / 2, mz);
  return g;
}

// soft radiance behind a principal image: deep red field, gold rays and rings
export function haloBackdrop() {
  const W = 512, H = 768, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#4a120d'; g.fillRect(0, 0, W, H);
  const cx = W / 2, cy = H * 0.36;
  const gr = g.createRadialGradient(cx, cy, 20, cx, cy, W * 0.75);
  gr.addColorStop(0, 'rgba(255,200,110,0.85)'); gr.addColorStop(0.25, 'rgba(200,110,50,0.5)'); gr.addColorStop(1, 'rgba(40,8,5,0)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(240,196,96,0.55)'; g.lineWidth = 2;
  for (let k = 0; k < 72; k++) { const a = (k / 72) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 120, cy + Math.sin(a) * 120); g.lineTo(cx + Math.cos(a) * 420, cy + Math.sin(a) * 420); g.stroke(); }
  g.lineWidth = 6; g.strokeStyle = '#e9bd5a';
  for (const r of [110, 128]) { g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
  g.lineWidth = 14; g.strokeStyle = '#d6a74a'; g.strokeRect(7, 7, W - 14, H - 14);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
