// Road markings and kerbs on the temple's roads. The asphalt itself is painted into the ground
// shader; this adds what a photo of the road up to the office buildings shows (Wikimedia
// Commons, "A street running up to the office buildings at Wat Phra Dhammakaya"): a yellow
// centre line, white lane lines and edge lines on the wide roads, and a grey concrete kerb.
// The narrower lanes inside the grounds get a dashed white centre line; service lanes nothing.
// Markings stop where another road crosses, and nothing is drawn over water, plazas or halls.
import * as THREE from 'three';
import { M } from './mask.js';
import { PLAY } from './config.js';
import { polyBounds } from '../util.js';

// what each road class gets: centre (yellow solid / white dashed), lane lines, edge lines, kerb
const STYLE = {
  secondary: { centre: 'yellow', lanes: true, edges: true, kerb: true },
  tertiary: { centre: 'yellow', lanes: false, edges: true, kerb: true },
  unclassified: { centre: 'dash', lanes: false, edges: false, kerb: true },
  residential: { centre: 'dash', lanes: false, edges: false, kerb: false },
};

export function buildRoadMarks(ctx) {
  const { scene, data, mask, T } = ctx;
  const pb = polyBounds(PLAY), PAD = 120;
  const roads = data.roads.filter((r) => STYLE[r.c] && r.l.some(([x, z]) => x > pb.x0 - PAD && x < pb.x1 + PAD && z > pb.z0 - PAD && z < pb.z1 + PAD));
  // every road segment (all classes) on a grid, to find crossings
  const CELL = 24, grid = new Map(), segs = [];
  for (const r of data.roads) for (let i = 0; i < r.l.length - 1; i++) {
    const [ax, az] = r.l[i], [bx, bz] = r.l[i + 1];
    const s = { ax, az, bx, bz, hw: r.w / 2, r, dx: bx - ax, dz: bz - az };
    s.len = Math.hypot(s.dx, s.dz) || 1e-6; s.ux = s.dx / s.len; s.uz = s.dz / s.len;
    segs.push(s);
    const n = Math.ceil(s.len / (CELL / 2));
    const seen = new Set();
    for (let k = 0; k <= n; k++) {
      const key = Math.floor((ax + (s.dx * k) / n) / CELL) + ',' + Math.floor((az + (s.dz * k) / n) / CELL);
      if (seen.has(key)) continue; seen.add(key);
      (grid.get(key) || grid.set(key, []).get(key)).push(s);
    }
  }
  const nearSegs = (x, z) => {
    const out = [], ix = Math.floor(x / CELL), iz = Math.floor(z / CELL);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = grid.get(ix + a + ',' + (iz + b)); if (l) out.push(...l); }
    return out;
  };
  const dist = (s, x, z) => {
    const t = Math.max(0, Math.min(1, ((x - s.ax) * s.dx + (z - s.az) * s.dz) / (s.len * s.len)));
    return Math.hypot(x - (s.ax + s.dx * t), z - (s.az + s.dz * t));
  };
  // a crossing road covers this point (roads running on in the same direction do not count)
  const crossed = (r, ux, uz, x, z, margin) => {
    for (const s of nearSegs(x, z)) {
      if (s.r === r || Math.abs(s.ux * ux + s.uz * uz) > 0.9) continue;
      if (dist(s, x, z) < s.hw + margin) return true;
    }
    return false;
  };
  // ... or the point lies on another road's surface (for kerbs: a side road's mouth)
  const onOther = (r, x, z) => {
    for (const s of nearSegs(x, z)) if (s.r !== r && dist(s, x, z) < s.hw - 0.3) return true;
    return false;
  };
  const blocked = (x, z) => mask.has(x, z, M.WATER | M.STRUCT | M.PLAZA | M.BUILDING);

  // geometry goes into 400 m tiles so that each piece can be culled on its own
  const tiles = new Map();
  const tile = (x, z) => {
    const key = Math.floor(x / 400) + ',' + Math.floor(z / 400);
    let t = tiles.get(key);
    if (!t) tiles.set(key, (t = { white: { pos: [], idx: [] }, yellow: { pos: [], idx: [] }, kerb: { pos: [], idx: [] } }));
    return t;
  };
  const Y = 0.014;
  // a flat strip from a to b (plan), offset o to the side, width w
  const strip = (out, ax, az, bx, bz, nx, nz, o, w) => {
    const k = out.pos.length / 3, h = w / 2;
    out.pos.push(ax + nx * (o - h), Y, az + nz * (o - h), bx + nx * (o - h), Y, bz + nz * (o - h), bx + nx * (o + h), Y, bz + nz * (o + h), ax + nx * (o + h), Y, az + nz * (o + h));
    out.idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
  };
  // a kerb along a..b at offset o: inner face, top and outer face (the ends are too small to see)
  const kerb = (out, ax, az, bx, bz, nx, nz, o) => {
    const k = out.pos.length / 3, w = 0.22, h = 0.16, i0 = o - w / 2, i1 = o + w / 2;
    const P = (x, z, off, y) => [x + nx * off, y, z + nz * off];
    for (const p of [P(ax, az, i0, 0), P(bx, bz, i0, 0), P(bx, bz, i0, h), P(ax, az, i0, h), P(ax, az, i1, h), P(bx, bz, i1, h), P(bx, bz, i1, 0), P(ax, az, i1, 0)]) out.pos.push(...p);
    out.idx.push(k, k + 2, k + 1, k, k + 3, k + 2, k + 3, k + 5, k + 2, k + 3, k + 4, k + 5, k + 4, k + 6, k + 5, k + 4, k + 7, k + 6);
  };

  // Walk each road in 1.5 m steps and decide, step by step, which lines and kerbs are drawn
  // there; consecutive steps that are drawn become one long piece.
  const STEP = 1.5;
  for (const r of roads) {
    const st = STYLE[r.c], hw = r.w / 2;
    // channels: [kind, offset, width or side]
    const ch = [];
    if (st.centre === 'yellow') ch.push(['yellow', 0, 0.2, 'solid']); else ch.push(['white', 0, 0.15, 'dash']);
    if (st.lanes) ch.push(['white', -hw / 2, 0.15, 'dash'], ['white', hw / 2, 0.15, 'dash']);
    if (st.edges) ch.push(['white', -(hw - 0.45), 0.15, 'solid'], ['white', hw - 0.45, 0.15, 'solid']);
    if (st.kerb) ch.push(['kerb', hw + 0.11, -1, 'kerb'], ['kerb', hw + 0.11, 1, 'kerb']);
    let along = 0;
    for (let i = 0; i < r.l.length - 1; i++) {
      const [ax, az] = r.l[i], [bx, bz] = r.l[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.1) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len, nx = -uz, nz = ux;
      const n = Math.max(1, Math.round(len / STEP)), d = len / n;
      const run = ch.map(() => null);
      const flush = (c, j) => {
        const R = run[j]; if (!R) return; run[j] = null;
        const [x0, z0] = R.a, [x1, z1] = R.b, T = tile(x0, z0);
        if (c[0] === 'kerb') { if (c[2] > 0) kerb(T.kerb, x0, z0, x1, z1, nx, nz, c[1]); else kerb(T.kerb, x1, z1, x0, z0, -nx, -nz, c[1]); } // (the left one runs backwards so its faces turn the right way)
        else strip(T[c[0]], x0, z0, x1, z1, nx, nz, c[1], c[2]);
      };
      for (let k = 0; k < n; k++) {
        const x0 = ax + ux * d * k, z0 = az + uz * d * k, x1 = x0 + ux * d, z1 = z0 + uz * d;
        const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2, s = along + d * (k + 0.5);
        const open = !blocked(xm, zm), clear = open && !crossed(r, ux, uz, xm, zm, 1.2);
        ch.forEach((c, j) => {
          let on;
          if (c[3] === 'kerb') {
            const sg = c[2], ox = xm + nx * sg * c[1], oz = zm + nz * sg * c[1];
            on = open && !onOther(r, ox, oz) && !blocked(ox + nx * sg * 0.6, oz + nz * sg * 0.6);
          } else on = clear && (c[3] === 'solid' || s % 9 < 3);
          if (on) { if (run[j]) run[j].b = [x1, z1]; else run[j] = { a: [x0, z0], b: [x1, z1] }; } else flush(c, j);
        });
      }
      ch.forEach(flush);
      along += len;
    }
  }
  const build = (o) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setIndex(o.idx); g.computeVertexNormals(); return g; };
  const paint = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const M_ = { white: paint(0xd9d9d2), yellow: paint(0xd6a531), kerb: new THREE.MeshStandardMaterial({ map: T.concrete, color: 0xb3afa7, roughness: 0.85 }) };
  const count = { white: 0, yellow: 0, kerb: 0 };
  for (const t of tiles.values()) for (const kind of ['white', 'yellow', 'kerb']) {
    const o = t[kind]; if (!o.idx.length) continue;
    const g = build(o);
    // kerbs get planar uvs so the concrete texture runs along them
    if (kind === 'kerb') { const p = g.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push((p.getX(i) + p.getZ(i)) / 3, p.getY(i) * 2); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); }
    const me = new THREE.Mesh(g, M_[kind]); me.receiveShadow = true; me.name = kind === 'kerb' ? 'kerbs' : 'roadmarks';
    scene.add(me);
    count[kind] += o.idx.length / 3;
  }
  return count;
}
