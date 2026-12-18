// 2D collision world: wall segments + circles on a spatial hash, plus floor-height providers.
// The game world is essentially flat, so the player is a vertical capsule pushed out of
// walls in the XZ plane, and its Y comes from floorAt().
import { clamp } from './util.js';

export const SOLID = 1;   // blocks the player
export const OPAQUE = 2;  // blocks line of sight
export const WATER = 4;   // pond / canal edge (blocks player, not sight, not ghosts)
export const GHOST = 8;   // also blocks ghosts

export class Collision {
  constructor(x0, z0, x1, z1, cell = 8) {
    this.x0 = x0; this.z0 = z0; this.cell = cell;
    this.nx = Math.ceil((x1 - x0) / cell); this.nz = Math.ceil((z1 - z0) / cell);
    this.cells = new Array(this.nx * this.nz);
    this.segs = [];   // [ax,az,bx,bz,flags]
    this.circles = []; // [x,z,r,flags]
    this.floors = [];
    this.stamp = 1;
    this.segStamp = new Uint32Array(1024);
    this.cirStamp = new Uint32Array(1024);
  }
  _cellIdx(x, z) {
    const ix = Math.floor((x - this.x0) / this.cell), iz = Math.floor((z - this.z0) / this.cell);
    if (ix < 0 || iz < 0 || ix >= this.nx || iz >= this.nz) return -1;
    return iz * this.nx + ix;
  }
  _push(idx, v) { if (idx < 0) return; (this.cells[idx] ||= []).push(v); }
  addSeg(ax, az, bx, bz, flags = SOLID | OPAQUE) {
    const id = this.segs.length;
    this.segs.push([ax, az, bx, bz, flags]);
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(len / (this.cell * 0.4)));
    const seen = new Set();
    const m = 1.0;
    for (let i = 0; i <= n; i++) {
      const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
      for (const ox of [-m, 0, m]) for (const oz of [-m, 0, m]) {
        const c = this._cellIdx(x + ox, z + oz);
        if (c >= 0 && !seen.has(c)) { seen.add(c); this._push(c, id); }
      }
    }
    return id;
  }
  addPoly(pts, flags = SOLID | OPAQUE, closed = true) {
    const n = pts.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      this.addSeg(a[0], a[1], b[0], b[1], flags);
    }
  }
  addCircle(x, z, r, flags = SOLID) {
    const id = this.circles.length;
    this.circles.push([x, z, r, flags]);
    const seen = new Set();
    for (let ox = -r - 0.5; ox <= r + 0.5; ox += Math.min(this.cell * 0.5, r + 0.5)) for (let oz = -r - 0.5; oz <= r + 0.5; oz += Math.min(this.cell * 0.5, r + 0.5)) {
      const c = this._cellIdx(x + ox, z + oz);
      if (c >= 0 && !seen.has(c)) { seen.add(c); this._push(c, -1 - id); }
    }
    return id;
  }
  // floor provider: fn(x,z) returns height or null
  addFloor(x0, z0, x1, z1, fn) { this.floors.push({ x0, z0, x1, z1, fn }); }
  floorAt(x, z) {
    let h = 0;
    for (const f of this.floors) {
      if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
      const v = f.fn(x, z);
      if (v != null && v > h) h = v;
    }
    return h;
  }
  _grow() {
    if (this.segStamp.length < this.segs.length) { const a = new Uint32Array(this.segs.length * 2); a.set(this.segStamp); this.segStamp = a; }
    if (this.cirStamp.length < this.circles.length) { const a = new Uint32Array(this.circles.length * 2); a.set(this.cirStamp); this.cirStamp = a; }
  }
  // Push a circle of radius r at p={x,z} out of everything matching mask.
  resolve(p, r, mask = SOLID) {
    this._grow();
    for (let iter = 0; iter < 3; iter++) {
      const st = ++this.stamp;
      let moved = false;
      const ix0 = Math.floor((p.x - r - this.x0) / this.cell), ix1 = Math.floor((p.x + r - this.x0) / this.cell);
      const iz0 = Math.floor((p.z - r - this.z0) / this.cell), iz1 = Math.floor((p.z + r - this.z0) / this.cell);
      for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) {
        if (ix < 0 || iz < 0 || ix >= this.nx || iz >= this.nz) continue;
        const list = this.cells[iz * this.nx + ix];
        if (!list) continue;
        for (const id of list) {
          if (id >= 0) {
            if (this.segStamp[id] === st) continue; this.segStamp[id] = st;
            const s = this.segs[id];
            if (!(s[4] & mask)) continue;
            const dx = s[2] - s[0], dz = s[3] - s[1];
            const l2 = dx * dx + dz * dz || 1e-9;
            const t = clamp(((p.x - s[0]) * dx + (p.z - s[1]) * dz) / l2, 0, 1);
            const qx = s[0] + t * dx, qz = s[1] + t * dz;
            let ex = p.x - qx, ez = p.z - qz;
            const d = Math.hypot(ex, ez);
            if (d < r) {
              if (d < 1e-6) { const l = Math.sqrt(l2); ex = -dz / l; ez = dx / l; } else { ex /= d; ez /= d; }
              p.x = qx + ex * r; p.z = qz + ez * r; moved = true;
            }
          } else {
            const cid = -1 - id;
            if (this.cirStamp[cid] === st) continue; this.cirStamp[cid] = st;
            const c = this.circles[cid];
            if (!(c[3] & mask)) continue;
            const ex = p.x - c[0], ez = p.z - c[1], d = Math.hypot(ex, ez), rr = r + c[2];
            if (d < rr) {
              if (d < 1e-6) { p.x += rr; } else { p.x = c[0] + (ex / d) * rr; p.z = c[1] + (ez / d) * rr; }
              moved = true;
            }
          }
        }
      }
      if (!moved) break;
    }
    return p;
  }
  // True if the straight line a->b crosses any segment matching mask.
  blocked(ax, az, bx, bz, mask = OPAQUE) {
    this._grow();
    const st = ++this.stamp;
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(len / (this.cell * 0.5)));
    let last = -2;
    for (let i = 0; i <= n; i++) {
      const c = this._cellIdx(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n);
      if (c === last || c < 0) continue; last = c;
      const list = this.cells[c];
      if (!list) continue;
      for (const id of list) {
        if (id < 0) continue;
        if (this.segStamp[id] === st) continue; this.segStamp[id] = st;
        const s = this.segs[id];
        if (!(s[4] & mask)) continue;
        if (segIntersect(ax, az, bx, bz, s[0], s[1], s[2], s[3])) return true;
      }
    }
    return false;
  }
}

function segIntersect(ax, az, bx, bz, cx, cz, dx, dz) {
  const d1x = bx - ax, d1z = bz - az, d2x = dx - cx, d2z = dz - cz;
  const den = d1x * d2z - d1z * d2x;
  if (Math.abs(den) < 1e-9) return false;
  const t = ((cx - ax) * d2z - (cz - az) * d2x) / den;
  const u = ((cx - ax) * d1z - (cz - az) * d1x) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1;
}
