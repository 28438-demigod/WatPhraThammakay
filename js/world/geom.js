// Geometry builders for procedural architecture.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { polyArea } from '../util.js';

// Generic geometry from flat arrays.
export function geo(pos, nor, uv, idx, extra = {}) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  for (const k in extra) g.setAttribute(k, new THREE.Float32BufferAttribute(extra[k], extra[k].itemSize || 1));
  if (idx) g.setIndex(idx);
  return g;
}

// Conical/flat/cylindrical band between circle (r0,y0) and circle (r1,y1).
// Normals are flat across the band (good for steps); set smooth=false.
export function ringBand(r0, y0, r1, y1, segs = 128, { uvScale = 2, a0 = 0, a1 = Math.PI * 2, flip = false, arc0 = 0 } = {}) {
  const pos = [], nor = [], uv = [], idx = [], arc = [];
  const dr = r1 - r0, dy = y1 - y0, len = Math.hypot(dr, dy) || 1;
  // profile normal (outward for band facing away from axis or up)
  let pnr = dy / len, pny = -dr / len;
  if (flip) { pnr = -pnr; pny = -pny; }
  const ravg = (r0 + r1) / 2;
  for (let i = 0; i <= segs; i++) {
    const a = a0 + ((a1 - a0) * i) / segs, c = Math.cos(a), s = Math.sin(a);
    pos.push(r0 * c, y0, r0 * s, r1 * c, y1, r1 * s);
    nor.push(pnr * c, pny, pnr * s, pnr * c, pny, pnr * s);
    const u = (a * ravg) / uvScale;
    uv.push(u, 0, u, len / uvScale);
    arc.push(arc0, arc0 + len);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
  }
  const g = geo(pos, nor, uv, idx);
  g.setAttribute('arc', new THREE.Float32BufferAttribute(arc, 1));
  return g;
}

// Surface of revolution from profile [[r,y],...] with smooth normals and an 'arc' attribute.
export function lathe(profile, segs = 128, { uvScale = 2, arc0 = 0 } = {}) {
  const pos = [], nor = [], uv = [], idx = [], arc = [];
  const n = profile.length;
  const s = [arc0];
  for (let k = 1; k < n; k++) s.push(s[k - 1] + Math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1]));
  // profile normals
  const pn = profile.map((p, k) => {
    const a = profile[Math.max(0, k - 1)], b = profile[Math.min(n - 1, k + 1)];
    const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l];
  });
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2, c = Math.cos(a), si = Math.sin(a);
    for (let k = 0; k < n; k++) {
      const [r, y] = profile[k];
      pos.push(r * c, y, r * si);
      nor.push(pn[k][0] * c, pn[k][1], pn[k][0] * si);
      uv.push((a * Math.max(r, 1)) / uvScale, s[k] / uvScale);
      arc.push(s[k]);
    }
  }
  for (let i = 0; i < segs; i++) for (let k = 0; k < n - 1; k++) {
    const a = i * n + k, b = a + 1, c = a + n, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = geo(pos, nor, uv, idx);
  g.setAttribute('arc', new THREE.Float32BufferAttribute(arc, 1));
  return g;
}

// Ensure counter-clockwise (in x,z with z down => visually clockwise...) – we want outward normals.
export function ccw(pts) { return polyArea(pts) < 0 ? pts.slice().reverse() : pts; }

// Vertical walls along a closed polygon. Outward normals; u along perimeter, v up.
export function walls(pts, y0, y1, { uvScale = 12, closed = true, inward = false } = {}) {
  pts = ccw(pts);
  const pos = [], nor = [], uv = [], idx = [];
  let u = 0;
  const m = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < m; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 1e-3) continue;
    // after ccw() (counter-clockwise seen from +Y) the outward normal is (-dz, dx)
    let nx = -(bz - az) / len, nz = (bx - ax) / len;
    if (inward) { nx = -nx; nz = -nz; }
    const b = pos.length / 3;
    pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
    for (let k = 0; k < 4; k++) nor.push(nx, 0, nz);
    uv.push(u / uvScale, y0 / uvScale, (u + len) / uvScale, y0 / uvScale, (u + len) / uvScale, y1 / uvScale, u / uvScale, y1 / uvScale);
    if (inward) idx.push(b, b + 2, b + 1, b, b + 3, b + 2); else idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    u += len;
  }
  return geo(pos, nor, uv, idx);
}

// Flat horizontal polygon (with holes) at height y; up=true faces +Y.
export function cap(pts, y, { holes = [], up = true, uvScale = 8 } = {}) {
  const contour = pts.map((p) => new THREE.Vector2(p[0], p[1]));
  const hs = holes.map((h) => h.map((p) => new THREE.Vector2(p[0], p[1])));
  let tris;
  try { tris = THREE.ShapeUtils.triangulateShape(contour, hs); } catch (e) { return null; }
  const all = contour.concat(...hs);
  const pos = [], nor = [], uv = [], idx = [];
  for (const v of all) { pos.push(v.x, y, v.y); nor.push(0, up ? 1 : -1, 0); uv.push(v.x / uvScale, -v.y / uvScale); }
  for (const t of tris) {
    // determine winding so normal faces the right way
    const [a, b, c] = t;
    const ax = all[a].x, az = all[a].y, bx = all[b].x, bz = all[b].y, cx = all[c].x, cz = all[c].y;
    const cross = (bx - ax) * (cz - az) - (bz - az) * (cx - ax); // >0 => clockwise seen from +Y
    const faceUp = cross < 0;
    if (faceUp === up) idx.push(a, b, c); else idx.push(a, c, b);
  }
  return geo(pos, nor, uv, idx);
}

// Hipped/pyramid roof over polygon: each edge to the centroid apex.
export function pyramidRoof(pts, y, h, { uvScale = 4 } = {}) {
  pts = ccw(pts);
  let cx = 0, cz = 0; for (const p of pts) { cx += p[0]; cz += p[1]; } cx /= pts.length; cz /= pts.length;
  const pos = [], nor = [], uv = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    const A = new THREE.Vector3(ax, y, az), B = new THREE.Vector3(bx, y, bz), C = new THREE.Vector3(cx, y + h, cz);
    const n = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A)).normalize();
    if (n.y < 0) n.negate();
    const b = pos.length / 3;
    pos.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
    for (let k = 0; k < 3; k++) nor.push(n.x, n.y, n.z);
    const len = A.distanceTo(B), sl = Math.hypot(h, Math.hypot((ax + bx) / 2 - cx, (az + bz) / 2 - cz));
    uv.push(0, 0, len / uvScale, 0, len / 2 / uvScale, sl / uvScale);
    // ensure facing outward/up
    const cr = new THREE.Vector3().subVectors(B, A).cross(new THREE.Vector3().subVectors(C, A));
    if (cr.y >= 0) idx.push(b, b + 1, b + 2); else idx.push(b, b + 2, b + 1);
  }
  return geo(pos, nor, uv, idx);
}

export function box(w, h, d, x = 0, y = 0, z = 0, ry = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (ry) g.rotateY(ry);
  g.translate(x, y, z);
  return g;
}

export function cyl(rt, rb, h, seg, x = 0, y = 0, z = 0, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  g.translate(x, y, z);
  return g;
}

// Merge geometries keeping only position/normal/uv (+ optional attrs present on all).
export function merge(list) {
  const gs = list.filter(Boolean).map((g) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    return g;
  });
  if (!gs.length) return new THREE.BufferGeometry();
  return mergeGeometries(gs, false);
}

export function mesh(g, m, { cast = true, receive = true } = {}) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = cast; o.receiveShadow = receive;
  return o;
}
