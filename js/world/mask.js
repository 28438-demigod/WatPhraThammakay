// Raster land-use mask at 2 m resolution: used for tree/lamp placement, footstep
// surfaces, ghost navigation and spawn validity.
import { polyBounds } from '../util.js';

export const M = { BUILDING: 1, WATER: 2, ROAD: 4, PAVED: 8, STRUCT: 16, OUT: 32, PLAZA: 64, NOTREE: 128 };

export class LandMask {
  constructor(x0, z0, x1, z1, res = 2) {
    this.x0 = x0; this.z0 = z0; this.res = res;
    this.w = Math.ceil((x1 - x0) / res); this.h = Math.ceil((z1 - z0) / res);
    this.d = new Uint8Array(this.w * this.h);
  }
  idx(x, z) {
    const i = Math.floor((x - this.x0) / this.res), j = Math.floor((z - this.z0) / this.res);
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return -1;
    return j * this.w + i;
  }
  get(x, z) { const i = this.idx(x, z); return i < 0 ? M.OUT : this.d[i]; }
  has(x, z, bits) { return (this.get(x, z) & bits) !== 0; }
  // any cell within radius r has bits
  near(x, z, r, bits) {
    for (let dz = -r; dz <= r; dz += this.res) for (let dx = -r; dx <= r; dx += this.res) if (this.has(x + dx, z + dz, bits)) return true;
    return false;
  }
  // scanline polygon fill (cell centres), supports holes via even-odd
  fillPoly(rings, bit) {
    const all = Array.isArray(rings[0][0]) ? rings : [rings];
    const b = polyBounds(all[0]);
    const j0 = Math.max(0, Math.floor((b.z0 - this.z0) / this.res)), j1 = Math.min(this.h - 1, Math.floor((b.z1 - this.z0) / this.res));
    const xs = [];
    for (let j = j0; j <= j1; j++) {
      const z = this.z0 + (j + 0.5) * this.res;
      xs.length = 0;
      for (const pts of all) {
        for (let a = 0, c = pts.length - 1; a < pts.length; c = a++) {
          const [xa, za] = pts[a], [xc, zc] = pts[c];
          if ((za > z) !== (zc > z)) xs.push(xa + ((z - za) * (xc - xa)) / (zc - za));
        }
      }
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) {
        const i0 = Math.max(0, Math.ceil((xs[k] - this.x0) / this.res - 0.5)), i1 = Math.min(this.w - 1, Math.floor((xs[k + 1] - this.x0) / this.res - 0.5));
        for (let i = i0; i <= i1; i++) this.d[j * this.w + i] |= bit;
      }
    }
  }
  strokeLine(pts, width, bit) {
    const r = width / 2;
    for (let s = 0; s < pts.length - 1; s++) {
      const [ax, az] = pts[s], [bx, bz] = pts[s + 1];
      const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / (this.res * 0.5)));
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
        for (let dz = -r; dz <= r; dz += this.res * 0.5) for (let dx = -r; dx <= r; dx += this.res * 0.5) {
          if (dx * dx + dz * dz > r * r) continue;
          const i = this.idx(x + dx, z + dz); if (i >= 0) this.d[i] |= bit;
        }
      }
    }
  }
  fillCircle(cx, cz, r, bit) {
    for (let z = cz - r; z <= cz + r; z += this.res) for (let x = cx - r; x <= cx + r; x += this.res) {
      if ((x - cx) ** 2 + (z - cz) ** 2 > r * r) continue;
      const i = this.idx(x, z); if (i >= 0) this.d[i] |= bit;
    }
  }
  clearCircle(cx, cz, r, bit) {
    for (let z = cz - r; z <= cz + r; z += this.res) for (let x = cx - r; x <= cx + r; x += this.res) {
      if ((x - cx) ** 2 + (z - cz) ** 2 > r * r) continue;
      const i = this.idx(x, z); if (i >= 0) this.d[i] &= ~bit;
    }
  }
}
