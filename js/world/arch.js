// Shared pieces of temple architecture: offset outlines, balustrades, lotus-capital columns,
// and the modern Thai gable seen on the temple's ordination hall (white sweeping bargeboards
// that rise past the ridge as two horns, a white fluted pediment, a charcoal roof).
import * as THREE from 'three';
import { box, cyl } from './geom.js';
import { polyArea } from '../util.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// A box stretched between two 3D points; w across (horizontal), h up.
export function beam(A, B, w, h) {
  const d = B.clone().sub(A), len = d.length();
  const g = new THREE.BoxGeometry(w, h, len + 0.04);
  const m = new THREE.Matrix4().lookAt(A, B, Math.abs(d.y) / len > 0.98 ? v3(1, 0, 0) : v3(0, 1, 0));
  g.applyMatrix4(m);
  const c = A.clone().add(B).multiplyScalar(0.5);
  g.translate(c.x, c.y, c.z);
  return g;
}

// Grow (d > 0) or shrink a closed polygon with mitred corners.
export function offsetPoly(pts, d) {
  const P = polyArea(pts) < 0 ? pts.slice().reverse() : pts;
  const n = P.length, out = [];
  const nrm = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l]; };
  for (let i = 0; i < n; i++) {
    const a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n];
    const n1 = nrm(a, b), n2 = nrm(b, c);
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    const s = k < 0.2 ? d / 0.6 : d / k;
    out.push([b[0] + (n1[0] + n2[0]) * s, b[1] + (n1[1] + n2[1]) * s]);
  }
  return out;
}

// Balustrade (posts + rails) along a polyline; skip(mx, mz) leaves gaps.
export function balustrade(pts, y, { h = 1.0, closed = true, step = 1.5, post = 0.18, skip = null } = {}) {
  const parts = [], segs = [];
  const m = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < m; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 0.05) continue;
    if (skip && skip((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) continue;
    const ang = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
    parts.push(box(len + 0.1, 0.12, 0.26, cx, y + h - 0.06, cz, ang));
    parts.push(box(len + 0.1, 0.1, 0.2, cx, y + 0.12, cz, ang));
    const n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, x = a[0] + (b[0] - a[0]) * t, z = a[1] + (b[1] - a[1]) * t;
      parts.push(box(post, h - 0.12, post, x, y + (h - 0.12) / 2, z, ang));
    }
    segs.push([a[0], a[1], b[0], b[1]]);
  }
  return { parts, segs };
}

// White round column with a lotus-bud capital (บัวแวง), as on the ubosot porches.
export function lotusColumn(h, r = 0.42) {
  const parts = [];
  parts.push(cyl(r * 1.3, r * 1.4, 0.4, 16, 0, 0.2, 0));
  const shaft = h - 1.75;
  parts.push(cyl(r, r * 1.04, shaft, 16, 0, 0.4 + shaft / 2, 0));
  parts.push(cyl(r * 1.18, r * 1.18, 0.14, 16, 0, 0.4 + shaft, 0));
  const prof = [[r * 1.02, 0], [r * 1.3, 0.12], [r * 1.55, 0.4], [r * 1.72, 0.72], [r * 1.6, 0.9], [r * 1.85, 1.08], [r * 1.95, 1.2], [0.01, 1.22]];
  const cap = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 24);
  const p = cap.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
    const k = 1 + (y > 0.1 && y < 1.1 ? 0.09 * Math.pow(Math.abs(Math.cos(a * 6)), 0.6) : 0);
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  cap.computeVertexNormals();
  cap.translate(0, 0.47 + shaft, 0);
  parts.push(cap);
  parts.push(box(r * 4, 0.12, r * 4, 0, h - 0.06, 0));
  return parts;
}

// Vertical fluting for the white pediments.
let flutedTex = null;
export function fluted() {
  if (flutedTex) return flutedTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 8;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, '#b9b8b4'); gr.addColorStop(0.25, '#f4f3ef'); gr.addColorStop(0.7, '#e7e6e1'); gr.addColorStop(1, '#a9a8a4');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 8);
  flutedTex = new THREE.CanvasTexture(c);
  flutedTex.wrapS = flutedTex.wrapT = THREE.RepeatWrapping; flutedTex.colorSpace = THREE.SRGBColorSpace;
  return flutedTex;
}

// Modern Thai gable roof between u0..u1 along `axis`, ridge over vc, eaves at yE, rise H.
// Pushes into roofParts (charcoal), trimParts (white bargeboards, horns) and gableParts (pediments).
export function thaiRoof({ u0, u1, vc, W, yE, H, axis = 'x', over = 1.6, ext = 1.0, curve = 1.25, horn = 2.6, roofParts, trimParts, gableParts, ends = [true, true] }) {
  const map = (u, y, v) => (axis === 'x' ? v3(u, y, v) : v3(v, y, u));
  const hw = W / 2, ua = u0 - ext, ub = u1 + ext;
  const prof = (v) => (v <= hw ? yE + H * Math.pow(1 - v / hw, curve) : yE - 0.32 * (v - hw));
  const N = 10, vs = [];
  for (let k = 0; k <= N; k++) vs.push(hw * Math.pow(k / N, 0.8));
  vs.push(hw + over * 0.5, hw + over);
  // roof surfaces
  const pos = [], uv = [];
  for (const s of [-1, 1]) {
    let sl = 0;
    for (let k = 0; k < vs.length - 1; k++) {
      const v0 = vs[k], v1 = vs[k + 1], y0 = prof(v0), y1 = prof(v1);
      const l = Math.hypot(v1 - v0, y1 - y0);
      const A = map(ua, y0, vc + s * v0), B = map(ub, y0, vc + s * v0), C = map(ub, y1, vc + s * v1), D = map(ua, y1, vc + s * v1);
      const quad = s > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C];
      const qu = s > 0 ? [[0, sl], [1, sl], [1, sl + l], [0, sl], [1, sl + l], [0, sl + l]] : [[0, sl], [1, sl + l], [1, sl], [0, sl], [0, sl + l], [1, sl + l]];
      quad.forEach((p, i) => { pos.push(p.x, p.y, p.z); uv.push(qu[i][0] * (ub - ua) / 3, qu[i][1] / 3); });
      sl += l;
    }
  }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  rg.computeVertexNormals();
  roofParts.push(rg);
  const yTop = prof(0);
  // ridge cap
  trimParts.push(beam(map(ua, yTop + 0.12, vc), map(ub, yTop + 0.12, vc), 0.55, 0.3));
  ends.forEach((on, ei) => {
    if (!on) return;
    const ue = ei === 0 ? ua : ub, sgn = ei === 0 ? -1 : 1;
    // bargeboards following the curve, the hang-hong flick at the eave and the horn past the ridge
    for (const s of [-1, 1]) {
      const pts = [];
      pts.push([hw + over + 0.25, prof(hw + over) + 0.85], [hw + over + 0.1, prof(hw + over) + 0.3]);
      for (let k = vs.length - 1; k >= 0; k--) pts.push([Math.max(vs[k], 0.45), prof(vs[k]) + 0.35]);
      for (let k = 1; k <= 5; k++) { const t = k / 5; pts.push([0.45 + 0.25 * t * t, yTop + 0.35 + horn * t]); }
      for (let k = 0; k < pts.length - 1; k++) {
        trimParts.push(beam(map(ue, pts[k][1], vc + s * pts[k][0]), map(ue, pts[k + 1][1], vc + s * pts[k + 1][0]), 0.5, 0.55));
      }
    }
    // pediment, set back from the bargeboards
    const shape = new THREE.Shape();
    shape.moveTo(-hw, yE - 0.2);
    for (let k = N; k >= 0; k--) shape.lineTo(-vs[k], prof(vs[k]) - 0.05);
    for (let k = 1; k <= N; k++) shape.lineTo(vs[k], prof(vs[k]) - 0.05);
    shape.lineTo(hw, yE - 0.2);
    const pg = new THREE.ShapeGeometry(shape, 1);
    const pp = pg.attributes.position, puv = pg.attributes.uv;
    const ui = ue - sgn * 0.6;
    for (let i = 0; i < pp.count; i++) {
      const v = pp.getX(i), y = pp.getY(i), w = map(ui, y, vc + v);
      puv.setXY(i, v / 0.5, y / 4);
      pp.setXYZ(i, w.x, w.y, w.z);
    }
    pg.computeVertexNormals();
    // face outwards
    const nrm = pg.attributes.normal.getX(0) * (axis === 'x' ? 1 : 0) + pg.attributes.normal.getZ(0) * (axis === 'z' ? 1 : 0);
    if (Math.sign(nrm) !== sgn) { const idx = pg.index.array; for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 2]; idx[i + 2] = t; } pg.computeVertexNormals(); }
    gableParts.push(pg);
    // a beam under the pediment
    trimParts.push(beam(map(ui, yE - 0.5, vc - hw), map(ui, yE - 0.5, vc + hw), 0.7, 0.6));
  });
}
