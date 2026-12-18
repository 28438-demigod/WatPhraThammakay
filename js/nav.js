// Coarse navigation grid + A* for the ghosts. Cells touched by solid walls are blocked;
// water does not block (pretas drift over the ponds).
import { SOLID, WATER } from './collision.js';
import { MASK_BOUNDS } from './world/config.js';

export class Nav {
  constructor(col, res = 2.5) {
    const B = MASK_BOUNDS;
    this.x0 = B.x0; this.z0 = B.z0; this.res = res;
    this.w = Math.ceil((B.x1 - B.x0) / res); this.h = Math.ceil((B.z1 - B.z0) / res);
    const N = this.w * this.h;
    this.block = new Uint8Array(N);
    for (const s of col.segs) {
      if (!(s[4] & SOLID) || (s[4] & WATER)) continue;
      const len = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.max(1, Math.ceil(len / (res * 0.4)));
      for (let k = 0; k <= n; k++) { const i = this.idx(s[0] + ((s[2] - s[0]) * k) / n, s[1] + ((s[3] - s[1]) * k) / n); if (i >= 0) this.block[i] = 1; }
    }
    this.g = new Float32Array(N); this.f = new Float32Array(N); this.from = new Int32Array(N);
    this.seen = new Uint32Array(N); this.closed = new Uint32Array(N); this.gen = 1;
    this.heap = new Int32Array(N);
  }
  idx(x, z) {
    const i = Math.floor((x - this.x0) / this.res), j = Math.floor((z - this.z0) / this.res);
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return -1;
    return j * this.w + i;
  }
  blocked(x, z) { const i = this.idx(x, z); return i < 0 || this.block[i] === 1; }
  // line walk on the grid
  clear(ax, az, bx, bz) {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / (this.res * 0.5)));
    for (let k = 1; k <= n; k++) if (this.blocked(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n)) return false;
    return true;
  }
  find(ax, az, bx, bz, maxExp = 40000) {
    let s = this.idx(ax, az), t = this.idx(bx, bz);
    if (s < 0 || t < 0) return null;
    if (this.block[t]) t = this.nearestFree(t); if (t < 0) return null;
    if (this.block[s]) s = this.nearestFree(s); if (s < 0) return null;
    const gen = ++this.gen, W = this.w;
    const tx = t % W, tz = (t / W) | 0;
    const hfn = (i) => { const dx = Math.abs((i % W) - tx), dz = Math.abs(((i / W) | 0) - tz); return (dx + dz + (1.4142 - 2) * Math.min(dx, dz)); };
    let hn = 0; const heap = this.heap, f = this.f, g = this.g;
    const push = (i) => { let k = hn++; heap[k] = i; while (k > 0) { const p = (k - 1) >> 1; if (f[heap[p]] <= f[i]) break; heap[k] = heap[p]; k = p; } heap[k] = i; };
    const pop = () => { const top = heap[0], last = heap[--hn]; let k = 0; for (;;) { let c = 2 * k + 1; if (c >= hn) break; if (c + 1 < hn && f[heap[c + 1]] < f[heap[c]]) c++; if (f[heap[c]] >= f[last]) break; heap[k] = heap[c]; k = c; } heap[k] = last; return top; };
    g[s] = 0; f[s] = hfn(s); this.seen[s] = gen; this.from[s] = -1; push(s);
    let exp = 0, best = s, bestH = hfn(s);
    const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1], C = [1, 1, 1, 1, 1.4142, 1.4142, 1.4142, 1.4142];
    while (hn > 0 && exp < maxExp) {
      const c = pop();
      if (this.closed[c] === gen) continue;
      this.closed[c] = gen; exp++;
      if (c === t) { best = t; break; }
      const h = f[c] - g[c]; if (h < bestH) { bestH = h; best = c; }
      const cx = c % W, cz = (c / W) | 0;
      for (let k = 0; k < 8; k++) {
        const nx = cx + DX[k], nz = cz + DZ[k];
        if (nx < 0 || nz < 0 || nx >= W || nz >= this.h) continue;
        const n = nz * W + nx;
        if (this.block[n]) continue;
        if (k >= 4 && (this.block[cz * W + nx] || this.block[nz * W + cx])) continue;
        const ng = g[c] + C[k];
        if (this.seen[n] !== gen || ng < g[n]) { this.seen[n] = gen; g[n] = ng; f[n] = ng + hfn(n); this.from[n] = c; push(n); }
      }
    }
    // reconstruct towards best reached
    const path = [];
    for (let c = best; c >= 0; c = this.from[c]) { path.push([this.x0 + ((c % W) + 0.5) * this.res, this.z0 + (((c / W) | 0) + 0.5) * this.res]); if (c === s) break; }
    path.reverse();
    // string-pull
    const out = [path[0]];
    let a = 0;
    for (let i = 2; i < path.length; i++) {
      if (!this.clear(path[a][0], path[a][1], path[i][0], path[i][1])) { out.push(path[i - 1]); a = i - 1; }
    }
    if (path.length > 1) out.push(path[path.length - 1]);
    return out;
  }
  nearestFree(i) {
    const W = this.w;
    const cx = i % W, cz = (i / W) | 0;
    for (let r = 1; r < 8; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= W || z >= this.h) continue;
      const n = z * W + x; if (!this.block[n]) return n;
    }
    return -1;
  }
}
