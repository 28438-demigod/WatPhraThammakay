// อุโบสถ — the ordination hall (completed 1982, designed after Wat Benchamabophit; ASA
// honourable mention 1998). Built from photos and the OSM footprint: a cruciform white
// hall with a steep charcoal Thai roof, white sweeping bargeboards ending in two horns,
// fluted white pediments and lotus-capital columns, standing on a white stadium-shaped
// platform with a red-brown face and a white balustrade, eight sema stones around it.
import * as THREE from 'three';
import { walls, cap, merge, mesh, box, ccw } from './geom.js';
import { seatedFigure, semaStone } from './figures.js';
import { SOLID, OPAQUE } from '../collision.js';
import { pointInPoly, polyBounds, distToSeg } from '../util.js';
import { UBOSOT_DECK as D, stadiumDist, stadiumPoly } from './config.js';
import { offsetPoly, balustrade, lotusColumn, thaiRoof, fluted } from './arch.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

function pieceGeo(p, y0, y1, th = 0.4) {
  const [ax, az, bx, bz] = p;
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 0.05) return null;
  return box(len, y1 - y0, th, (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
}

export function buildUbosot(ctx, Mt, items, lights) {
  const { scene, col, data } = ctx;
  const P = ccw(data.landmarks.ubosot.o);
  const b = polyBounds(P);
  const DY = D.y, PY = DY + 0.75;
  const white = new THREE.MeshStandardMaterial({ color: 0xf2f1ec, roughness: 0.5 });
  const charcoal = new THREE.MeshStandardMaterial({ map: ctx.T.roof, color: 0x5d6266, roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
  const brick = new THREE.MeshStandardMaterial({ map: ctx.T.concrete, color: 0x8a4632, roughness: 0.8 });
  const pedi = new THREE.MeshStandardMaterial({ map: fluted(), color: 0xffffff, roughness: 0.45, side: THREE.DoubleSide });

  // ---------------- the stadium platform ----------------
  const deck = stadiumPoly(D, 32);
  // four stairs: west (to the golden island path), east (to the road), north and south
  const RUN = 4.2;
  const stairs = [
    { dir: 'w', e: D.cx - D.hl - D.r, a0: D.cz - 5, a1: D.cz + 5 },
    { dir: 'e', e: D.cx + D.hl + D.r, a0: D.cz - 5, a1: D.cz + 5 },
    { dir: 'n', e: D.cz - D.r, a0: D.cx - 7, a1: D.cx + 7 },
    { dir: 's', e: D.cz + D.r, a0: D.cx - 7, a1: D.cx + 7 },
  ];
  for (const s of stairs) { s.ew = s.dir === 'w' || s.dir === 'e'; s.sg = s.dir === 'w' || s.dir === 'n' ? -1 : 1; }
  // outward distance from the deck edge (t) if (x, z) is on a stair
  const stairT = (x, z, m = 0) => {
    for (const s of stairs) {
      const al = s.ew ? x : z, ac = s.ew ? z : x, t = (al - s.e) * s.sg;
      if (t > -1.5 - m && t < RUN + m && ac > s.a0 - m && ac < s.a1 + m) return t;
    }
    return null;
  };
  scene.add(mesh(merge([cap(deck, DY, { uvScale: 3 })]), Mt.marble, { cast: false }));
  scene.add(mesh(walls(deck, 0, DY - 0.28, { uvScale: 3 }), brick, { cast: false }));
  scene.add(mesh(walls(stadiumPoly(D, 32, 0.12), DY - 0.3, DY + 0.04, { uvScale: 3 }), white, { cast: false }));
  // balustrade with gaps at the four stairs
  const bal = balustrade(stadiumPoly(D, 32, -0.25), DY, { h: 0.95, step: 1.4, skip: (x, z) => stairT(x, z, 0.4) !== null });
  for (const s of bal.segs) col.addSeg(s[0], s[1], s[2], s[3], SOLID);
  const stairG = [], sideSegs = [];
  const sbox = (s, p0, p1, h, a0 = s.a0, a1 = s.a1) => (s.ew
    ? box(Math.abs(p1 - p0), h, a1 - a0, (p0 + p1) / 2, h / 2, (a0 + a1) / 2)
    : box(a1 - a0, h, Math.abs(p1 - p0), (a0 + a1) / 2, h / 2, (p0 + p1) / 2));
  for (const s of stairs) {
    const n = 9, inner = s.e - s.sg * 1.5;
    for (let k = 0; k < n; k++) stairG.push(sbox(s, s.e + s.sg * RUN * (1 - k / n), inner, (DY * (k + 1)) / n));
    // white cheek walls, sloping down with the stair
    for (const ac of [s.a0 - 0.3, s.a1 + 0.3]) {
      const sh = new THREE.Shape([[-1.5, 0], [RUN + 0.3, 0], [RUN + 0.3, 0.55], [0, DY + 0.95], [-1.5, DY + 0.95]].map(([x, y]) => new THREE.Vector2(x, y)));
      const cw = new THREE.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: false }); cw.translate(0, 0, -0.3);
      cw.rotateY(s.ew ? (s.sg > 0 ? 0 : Math.PI) : (s.sg > 0 ? -Math.PI / 2 : Math.PI / 2));
      if (s.ew) cw.translate(s.e, 0, ac); else cw.translate(ac, 0, s.e);
      stairG.push(cw);
      sideSegs.push(s.ew ? [s.e + s.sg * RUN, ac, s.e, ac] : [ac, s.e + s.sg * RUN, ac, s.e]);
    }
  }
  scene.add(mesh(merge(stairG), Mt.marble, { cast: false }));
  for (const s of sideSegs) col.addSeg(s[0], s[1], s[2], s[3], SOLID);
  scene.add(mesh(merge(bal.parts), white));

  // ---------------- the hall plinth (OSM footprint) with three steps all round ----------------
  const plinth = [];
  const STEP = (PY - DY) / 3;
  for (let k = 0; k < 3; k++) {
    const pk = offsetPoly(P, (3 - k) * 0.4);
    plinth.push(walls(pk, DY + k * STEP, DY + (k + 1) * STEP, { uvScale: 2 }), cap(pk, DY + (k + 1) * STEP, { uvScale: 3 }));
  }
  plinth.push(cap(P, PY, { uvScale: 3 }));
  scene.add(mesh(merge(plinth), Mt.marble, { cast: false }));

  // ---------------- hall walls (inset for a veranda), door in the west wall ----------------
  const H = { x0: 1360, x1: 1406.5, z0: 1238.2, z1: 1259 };
  const cz = (H.z0 + H.z1) / 2;
  const WY = PY + 8.2;
  const wp = [];
  const door = [1245.6, 1251.4];
  const segs = [[H.x0, H.z0, H.x1, H.z0], [H.x1, H.z0, H.x1, H.z1], [H.x1, H.z1, H.x0, H.z1], [H.x0, H.z1, H.x0, door[1]], [H.x0, door[0], H.x0, H.z0]];
  for (const s of segs) { wp.push(pieceGeo(s, PY, WY, 0.6)); col.addSeg(s[0], s[1], s[2], s[3], SOLID | OPAQUE); }
  wp.push(box(0.6, WY - PY - 5, door[1] - door[0], H.x0, PY + 5 + (WY - PY - 5) / 2, (door[0] + door[1]) / 2));
  // the cross wing's end walls (north and south gables)
  for (const z of [b.z0 + 2.2, b.z1 - 2.2]) wp.push(box(19, WY - PY, 0.5, 1380.5, PY + (WY - PY) / 2, z));
  col.addSeg(1371, b.z0 + 2.2, 1390, b.z0 + 2.2, SOLID | OPAQUE); col.addSeg(1371, b.z1 - 2.2, 1390, b.z1 - 2.2, SOLID | OPAQUE);
  for (const x of [1371, 1390]) for (const [za, zb] of [[b.z0 + 2.2, H.z0], [H.z1, b.z1 - 2.2]]) { wp.push(pieceGeo([x, za, x, zb], PY, WY, 0.5)); col.addSeg(x, za, x, zb, SOLID | OPAQUE); }
  scene.add(mesh(merge(wp.filter(Boolean)), white));
  // door leaves (dark, panelled) and the tall windows with white frames
  const win = [], frames = [];
  for (let x = H.x0 + 4; x < H.x1 - 2; x += 5) {
    if (x > 1369 && x < 1392) continue;
    for (const z of [H.z0 - 0.33, H.z1 + 0.33]) { win.push(box(1.6, 3.8, 0.1, x, PY + 3.4, z)); frames.push(box(2.1, 0.25, 0.16, x, PY + 5.4, z), box(2.1, 0.25, 0.16, x, PY + 1.4, z)); }
  }
  for (const z of [b.z0 + 1.95, b.z1 - 1.95]) for (const x of [1376, 1385]) { win.push(box(1.6, 3.8, 0.1, x, PY + 3.4, z)); frames.push(box(2.1, 0.25, 0.16, x, PY + 5.4, z)); }
  for (const z of [door[0] + 1.45, door[1] - 1.45]) win.push(box(0.12, 4.8, 2.8, H.x0 - 0.36, PY + 2.4, z));
  scene.add(mesh(merge(win), new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.55 }), { cast: false }));
  scene.add(mesh(merge(frames), Mt.goldDim, { cast: false }));

  // ---------------- lotus-capital columns on the verandas ----------------
  const cg = [];
  const addCol = (x, z, h = WY - PY + 0.6) => { for (const g of lotusColumn(h, 0.4)) { g.translate(x, PY, z); cg.push(g); } col.addCircle(x, z, 0.5, SOLID); };
  for (let i = 0; i <= 8; i++) {
    const x = H.x0 + ((H.x1 - H.x0) * i) / 8;
    if (x > 1369 && x < 1392) continue;
    addCol(x, H.z0 - 2.2); addCol(x, H.z1 + 2.1);
  }
  for (const z of [1241.0, 1246.0, 1251.2, 1256.2]) addCol(H.x1 + 2.2, z);
  for (const z of [1242.4, 1252.4]) addCol(1354.4, z);
  for (const x of [1372.5, 1388.5]) { addCol(x, b.z0 + 0.9); addCol(x, b.z1 - 0.9); }
  scene.add(mesh(merge(cg), white));
  // eave beams over the column rows
  const eb = [box(H.x1 - H.x0 + 1, 0.7, 0.7, (H.x0 + H.x1) / 2, WY + 0.25, H.z0 - 2.2), box(H.x1 - H.x0 + 1, 0.7, 0.7, (H.x0 + H.x1) / 2, WY + 0.25, H.z1 + 2.1)];
  scene.add(mesh(merge(eb), white));

  // ---------------- roofs: main gable, lower tiers at both ends, cross gable ----------------
  const roofParts = [], trimParts = [], gableParts = [];
  thaiRoof({ u0: H.x0 + 3, u1: H.x1 - 3, vc: cz, W: 27, yE: WY + 0.7, H: 12, axis: 'x', over: 1.8, roofParts, trimParts, gableParts });
  thaiRoof({ u0: H.x0 - 4.5, u1: H.x0 + 3, vc: cz, W: 22, yE: WY - 0.4, H: 9, axis: 'x', over: 1.4, roofParts, trimParts, gableParts, ends: [true, false] });
  thaiRoof({ u0: H.x1 - 3, u1: H.x1 + 3, vc: cz, W: 22, yE: WY - 0.4, H: 9, axis: 'x', over: 1.4, roofParts, trimParts, gableParts, ends: [false, true] });
  thaiRoof({ u0: b.z0 + 0.4, u1: b.z1 - 0.4, vc: 1380.5, W: 21, yE: WY + 0.3, H: 10.5, axis: 'z', over: 1.4, roofParts, trimParts, gableParts });
  scene.add(mesh(merge(roofParts), charcoal));
  scene.add(mesh(merge(trimParts), white));
  scene.add(mesh(merge(gableParts), pedi, { cast: false }));

  // ---------------- interior: principal Buddha image at the east end, facing the door ----------------
  const by = seatedFigure('buddha'); by.scale(3.0, 3.0, 3.0); by.rotateY(-Math.PI / 2); by.translate(H.x1 - 4.5, PY + 1.6, cz);
  scene.add(mesh(by, Mt.gold));
  scene.add(mesh(merge([box(5, 1.6, 6, H.x1 - 4.5, PY + 0.8, cz), box(2.2, 0.9, 1.0, H.x1 - 9.5, PY + 0.45, cz)]), Mt.red));
  col.addCircle(H.x1 - 4.5, cz, 3.2, SOLID); col.addCircle(H.x1 - 9.5, cz, 1.0, SOLID);
  scene.add(mesh(merge([cap([[H.x0, H.z0], [H.x1, H.z0], [H.x1, H.z1], [H.x0, H.z1]], WY, { up: false, uvScale: 4 })]), new THREE.MeshStandardMaterial({ color: 0x6b2a20, roughness: 0.8 }), { cast: false }));
  items.water = v3(H.x1 - 9.5, PY + 0.92, cz);
  lights.push({ x: H.x1 - 7, y: PY + 3, z: cz, color: 0xffa040, power: 1.4, range: 18, kind: 'inside' });
  ctx.ubosotCandles = [v3(H.x1 - 9.5, PY + 1.1, cz - 0.7), v3(H.x1 - 9.5, PY + 1.1, cz + 0.7)];

  // ---------------- floors ----------------
  const distP = (x, z) => { let d = 1e9; for (let i = 0; i < P.length; i++) { const a = P[i], c = P[(i + 1) % P.length]; d = Math.min(d, distToSeg(x, z, a[0], a[1], c[0], c[1])); } return d; };
  col.addFloor(D.cx - D.hl - D.r - 5, D.cz - D.r - 5, D.cx + D.hl + D.r + 5, D.cz + D.r + 5, (x, z) => {
    if (pointInPoly(x, z, P)) return PY;
    if (stadiumDist(D, x, z) < 0) {
      const d = distP(x, z);
      return d < 1.2 ? PY - (d / 1.2) * (PY - DY) : DY;
    }
    const t = stairT(x, z);
    return t === null ? null : DY * Math.min(1, Math.max(0, 1 - t / RUN));
  });

  // ---------------- eight sema stones on the deck around the hall ----------------
  const sg = [];
  const ex = 34, ez = 23, scx = 1381, scz = 1248;
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2, x = scx + Math.cos(a) * ex, z = scz + Math.sin(a) * ez;
    const s = semaStone(); s.rotateY(Math.atan2(Math.cos(a), Math.sin(a))); s.translate(x, DY, z); sg.push(s);
    col.addCircle(x, z, 0.5, SOLID);
  }
  scene.add(mesh(merge(sg), new THREE.MeshStandardMaterial({ color: 0xb8ad98, roughness: 0.8 })));
  ctx.ubosot = { x: (H.x0 + H.x1) / 2, z: cz, door: [H.x0, (door[0] + door[1]) / 2] };
}
