// อุโบสถ — the ordination hall (completed 1982, designed after Wat Benchamabophit; ASA
// honourable mention 1998). Built from photos and the OSM footprint: a cruciform white
// hall with a steep charcoal Thai roof, white sweeping bargeboards ending in two horns,
// fluted white pediments and lotus-capital columns, standing on a white stadium-shaped
// platform with a red-brown face and a white balustrade, eight sema stones around it.
import * as THREE from 'three';
import { walls, cap, merge, mesh, box, cyl, ccw } from './geom.js';
import { seatedFigure, semaStone } from './figures.js';
import { SOLID, OPAQUE } from '../collision.js';
import { pointInPoly, polyBounds, distToSeg } from '../util.js';
import { UBOSOT_DECK as D, stadiumDist, stadiumPoly } from './config.js';
import { offsetPoly, balustrade, lotusColumn, thaiRoof, fluted } from './arch.js';
import { lampMaterial, instances, chandelier, flowerVase, candelabrum, starCeiling, panelWall, wallPlane, haloBackdrop } from './interior.js';
import { incenseUrn, candleStick } from './figures.js';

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
  // the two door leaves stand open, swung out against the porch
  for (const z of [door[0] + 0.08, door[1] - 0.08]) { win.push(box(2.8, 4.8, 0.12, H.x0 - 0.3 - 1.4, PY + 2.4, z)); col.addSeg(H.x0 - 0.3, z, H.x0 - 3.1, z, SOLID); }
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

  // ---------------- interior ----------------
  ubosotInterior(ctx, Mt, items, lights, { H, cz, PY, WY, door });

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

// Inside the ordination hall. The temple's Buddha images are modern rather than classic Thai and
// its buildings are sparing with ornament, so: a cream panelled hall with a red dado, red window
// shutters, a coffered red ceiling with gold stars, two rows of white lotus columns, chandeliers,
// a red carpet up the nave to a tiered altar (โต๊ะหมู่บูชา) before the gold image on a stepped base
// with a radiant backdrop, the monks' dais (อาสน์สงฆ์) along the north wall, cushions for the laity.
function ubosotInterior(ctx, Mt, items, lights, { H, cz, PY, WY, door }) {
  const { scene, col } = ctx;
  const ceil = new THREE.MeshStandardMaterial({ map: starCeiling(), roughness: 0.75 });
  const wallMat = new THREE.MeshStandardMaterial({ map: panelWall(), roughness: 0.7 });
  const lacquer = new THREE.MeshStandardMaterial({ color: 0x5e1a12, roughness: 0.45, metalness: 0.1 });
  const carpet = new THREE.MeshStandardMaterial({ color: 0x7c1a16, roughness: 0.95 });
  const saffron = new THREE.MeshStandardMaterial({ color: 0xc8701e, roughness: 0.9 });
  const lamp = lampMaterial(0xffd9a0, 1.8);
  const flame = lampMaterial(0xffa040, 3);
  const flowers = new THREE.MeshStandardMaterial({ color: 0xf2e7c8, roughness: 0.8, emissive: 0x332200, emissiveIntensity: 0.2 });
  const yellowFl = new THREE.MeshStandardMaterial({ color: 0xf0b21e, roughness: 0.8 });
  const xE = H.x1, xW = H.x0, zN = H.z0, zS = H.z1;

  // coffered star ceiling, one coffer per 2.6 m, and a gold cornice
  scene.add(mesh(cap([[xW, zN], [xE, zN], [xE, zS], [xW, zS]], WY - 0.01, { up: false, uvScale: 2.6 }), ceil, { cast: false }));
  const gold = [];
  for (const [ax, az, bx, bz] of [[xW, zN + 0.36, xE, zN + 0.36], [xW, zS - 0.36, xE, zS - 0.36]]) gold.push(box(bx - ax, 0.35, 0.12, (ax + bx) / 2, WY - 0.35, az));
  for (const x of [xW + 0.36, xE - 0.36]) gold.push(box(0.12, 0.35, zS - zN, x, WY - 0.35, cz));
  // beams across the ceiling between the column pairs
  for (const x of [1363, 1369, 1375, 1381, 1387, 1393, 1399]) gold.push(box(0.35, 0.3, zS - zN - 0.6, x, WY - 0.16, cz));

  // panelled walls (inner faces), with the door opening left clear
  const wp = [], tw = [cz, (xW + xE) / 2];
  wp.push(wallPlane(xW, zN + 0.31, xE, zN + 0.31, PY, WY, [tw[1], cz]), wallPlane(xW, zS - 0.31, xE, zS - 0.31, PY, WY, [tw[1], cz]));
  wp.push(wallPlane(xE - 0.31, zN, xE - 0.31, zS, PY, WY, [tw[1], cz]));
  wp.push(wallPlane(xW + 0.31, zN, xW + 0.31, door[0], PY, WY, [tw[1], cz]), wallPlane(xW + 0.31, door[1], xW + 0.31, zS, PY, WY, [tw[1], cz]));
  { const g = wallPlane(xW + 0.31, door[0], xW + 0.31, door[1], PY + 5, WY, [tw[1], cz]); wp.push(g); }
  scene.add(mesh(merge(wp), wallMat, { cast: false }));
  // red lacquered window shutters with gold frames, in line with the windows outside
  const sh = [], frames = [];
  for (let x = xW + 4; x < xE - 2; x += 5) {
    if (x > 1369 && x < 1392) continue;
    for (const [z, s] of [[zN + 0.34, 1], [zS - 0.34, -1]]) {
      sh.push(box(1.7, 3.9, 0.06, x, PY + 3.4, z));
      frames.push(box(2.0, 0.14, 0.1, x, PY + 5.42, z + s * 0.02), box(2.0, 0.14, 0.1, x, PY + 1.38, z + s * 0.02), box(0.1, 4.0, 0.1, x - 0.95, PY + 3.4, z + s * 0.02), box(0.1, 4.0, 0.1, x + 0.95, PY + 3.4, z + s * 0.02), box(0.05, 3.8, 0.08, x, PY + 3.4, z + s * 0.03));
    }
  }
  // gold frame round the door, inside
  frames.push(box(0.16, 0.3, door[1] - door[0] + 0.6, xW + 0.4, PY + 5.1, (door[0] + door[1]) / 2));
  for (const z of [door[0] - 0.15, door[1] + 0.15]) frames.push(box(0.16, 5.1, 0.3, xW + 0.4, PY + 2.55, z));
  scene.add(mesh(merge(sh), lacquer, { cast: false }));

  // two rows of lotus columns along the nave
  const cg = [];
  for (const x of [1366, 1372, 1378, 1384, 1390]) for (const z of [cz - 6.2, cz + 6.2]) {
    for (const g of lotusColumn(WY - PY, 0.34)) { g.translate(x, PY, z); cg.push(g); }
    gold.push(cyl(0.4, 0.4, 0.16, 16, x, PY + 2.2, z), cyl(0.39, 0.39, 0.1, 16, x, WY - 1.95, z));
    col.addCircle(x, z, 0.45, SOLID);
  }
  scene.add(mesh(merge(cg), new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.5 })));

  // red carpet up the nave, gold-edged, and a wide carpet before the altar
  const cp = [box(xE - 11.5 - (xW + 0.6), 0.02, 2.4, (xW + 0.6 + xE - 11.5) / 2, PY + 0.01, cz), box(9, 0.02, 13, xE - 15.5, PY + 0.012, cz)];
  scene.add(mesh(merge(cp), carpet, { cast: false }));
  for (const s of [-1, 1]) gold.push(box(xE - 11.5 - (xW + 0.6), 0.025, 0.1, (xW + 0.6 + xE - 11.5) / 2, PY + 0.014, cz + s * 1.15), box(9, 0.025, 0.1, xE - 15.5, PY + 0.016, cz + s * 6.45));

  // the principal image on a stepped base (ฐานชุกชี) before a radiant backdrop
  const bx = xE - 4.5;
  const base = [box(5.6, 0.5, 7.6, bx, PY + 0.25, cz), box(5.0, 0.6, 6.8, bx, PY + 0.8, cz), box(4.4, 0.5, 6.0, bx, PY + 1.35, cz)];
  scene.add(mesh(merge(base), Mt.marble));
  scene.add(mesh(box(5.06, 0.46, 6.86, bx, PY + 0.8, cz), lacquer));
  gold.push(box(5.7, 0.08, 7.7, bx, PY + 0.52, cz), box(5.1, 0.08, 6.9, bx, PY + 1.12, cz), box(4.5, 0.08, 6.1, bx, PY + 1.62, cz));
  const by = seatedFigure('buddha'); by.scale(3.0, 3.0, 3.0); by.rotateY(-Math.PI / 2); by.translate(bx, PY + 1.6, cz);
  scene.add(mesh(by, Mt.gold));
  col.addCircle(bx, cz, 3.2, SOLID);
  const halo = new THREE.MeshStandardMaterial({ map: haloBackdrop(), roughness: 0.6, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 });
  const hb = new THREE.PlaneGeometry(9, 7.6); hb.rotateY(-Math.PI / 2); hb.translate(xE - 0.4, PY + 4.0, cz);
  scene.add(mesh(hb, halo, { cast: false }));
  gold.push(box(0.14, 0.3, 9.4, xE - 0.38, PY + 7.95, cz), box(0.14, 0.3, 9.4, xE - 0.38, PY + 0.2, cz), box(0.14, 7.9, 0.3, xE - 0.38, PY + 4.0, cz - 4.65), box(0.14, 7.9, 0.3, xE - 0.38, PY + 4.0, cz + 4.65));

  // tiered altar set (โต๊ะหมู่บูชา) and, in front, the small table where the water vessel waits
  const ax0 = xE - 8.6;
  const altar = [box(0.55, 0.8, 4.0, ax0, PY + 0.4, cz), box(0.55, 1.15, 3.0, ax0 + 0.5, PY + 0.575, cz), box(0.55, 1.5, 1.8, ax0 + 1.0, PY + 0.75, cz)];
  altar.push(box(1.0, 0.86, 2.2, xE - 9.5, PY + 0.43, cz));
  scene.add(mesh(merge(altar), lacquer));
  for (const [x, y, w] of [[ax0, PY + 0.8, 4.0], [ax0 + 0.5, PY + 1.15, 3.0], [ax0 + 1.0, PY + 1.5, 1.8], [xE - 9.5, PY + 0.86, 2.2]]) gold.push(box(0.6, 0.05, w + 0.05, x, y, cz));
  col.addPoly([[ax0 - 0.3, cz - 2.05], [ax0 + 1.3, cz - 2.05], [ax0 + 1.3, cz + 2.05], [ax0 - 0.3, cz + 2.05]], SOLID);
  col.addCircle(xE - 9.5, cz, 1.0, SOLID);
  const vases = [], fl = [], fy = [], sticks = [];
  const V = flowerVase(0.42);
  for (const [x, y, z] of [[ax0, PY + 0.8, cz - 1.6], [ax0, PY + 0.8, cz + 1.6], [ax0 + 0.5, PY + 1.15, cz - 1.1], [ax0 + 0.5, PY + 1.15, cz + 1.1], [ax0 + 1.0, PY + 1.5, cz - 0.6], [ax0 + 1.0, PY + 1.5, cz + 0.6]]) {
    vases.push(V.vase.clone().translate(x, y, z)); (z < cz ? fl : fy).push(V.flowers.clone().translate(x, y, z));
  }
  for (const z of [cz - 0.8, cz + 0.8]) { const c = candleStick(0.4); c.translate(ax0, PY + 0.8, z); sticks.push(c); }
  { const u = incenseUrn(); u.scale(0.8, 0.8, 0.8); u.translate(ax0, PY + 0.8, cz); vases.push(u); }
  // the water table keeps its two candles at ±0.7 m
  for (const z of [cz - 0.7, cz + 0.7]) { const c = candleStick(0.25); c.translate(xE - 9.5, PY + 0.86, z); sticks.push(c); }
  scene.add(mesh(merge([...vases, ...sticks]), Mt.goldDim));
  scene.add(mesh(merge(fl), flowers)); scene.add(mesh(merge(fy), yellowFl));
  items.water = v3(xE - 9.5, PY + 0.92, cz);
  ctx.ubosotCandles = [v3(xE - 9.5, PY + 1.1, cz - 0.7), v3(xE - 9.5, PY + 1.1, cz + 0.7)];

  // tall candelabra either side of the altar
  const C = candelabrum(1.7), cfr = [], cca = [], cfl = [];
  for (const z of [cz - 4.2, cz + 4.2]) { cfr.push(C.frame.clone().translate(ax0 - 0.2, PY, z)); cca.push(C.candle.clone().translate(ax0 - 0.2, PY, z)); cfl.push(C.flame.clone().translate(ax0 - 0.2, PY, z)); col.addCircle(ax0 - 0.2, z, 0.3, SOLID); }
  scene.add(mesh(merge(cfr), Mt.goldDim)); scene.add(mesh(merge(cca), Mt.cloth)); scene.add(mesh(merge(cfl), flame, { cast: false }));

  // the monks' dais along the north wall: white-clothed, saffron cushions, a fan stand at each seat
  const dx0 = 1376, dx1 = 1398, dz0 = zN + 0.4, dz1 = zN + 2.6;
  scene.add(mesh(merge([box(dx1 - dx0, 0.5, dz1 - dz0, (dx0 + dx1) / 2, PY + 0.25, (dz0 + dz1) / 2)]), Mt.cloth));
  gold.push(box(dx1 - dx0 + 0.04, 0.08, 0.06, (dx0 + dx1) / 2, PY + 0.46, dz1));
  col.addPoly([[dx0, dz0], [dx1, dz0], [dx1, dz1], [dx0, dz1]], SOLID);
  const seats = [];
  for (let x = dx0 + 1.2; x < dx1 - 0.6; x += 2.1) seats.push([x, PY + 0.5, (dz0 + dz1) / 2 + 0.2, 0]);
  scene.add(instances(box(0.8, 0.1, 0.8, 0, 0.05, 0), saffron, seats));
  scene.add(instances(box(0.7, 0.55, 0.12, 0, 0.32, -0.55), saffron, seats));

  // cushions for the laity in rows either side of the carpet, facing the image
  const cush = [];
  for (let x = 1364; x <= 1394; x += 1.7) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const z = cz + s * (1.9 + k * 1.3);
    if (Math.abs(z - (cz - 6.2)) < 0.7 || Math.abs(z - (cz + 6.2)) < 0.7) continue;
    if ([1366, 1372, 1378, 1384, 1390].some((c) => Math.abs(c - x) < 0.6) && Math.abs(Math.abs(z - cz) - 6.2) < 0.9) continue;
    cush.push([x, PY, z, Math.PI / 2]);
  }
  scene.add(instances(box(0.55, 0.09, 0.55, 0, 0.045, 0), new THREE.MeshStandardMaterial({ color: 0x8a2a20, roughness: 0.9 }), cush));

  // chandeliers down the nave
  const ch = chandelier(1.25, 2.6, 3), cf = [], cgl = [];
  for (const x of [1367, 1379, 1391]) { cf.push(ch.frame.clone().translate(x, WY, cz)); cgl.push(ch.glow.clone().translate(x, WY, cz)); }
  scene.add(mesh(merge(cf), Mt.goldDim, { cast: false })); scene.add(mesh(merge(cgl), lamp, { cast: false }));
  scene.add(mesh(merge(gold), Mt.goldDim, { cast: false }));
  scene.add(mesh(merge(frames), Mt.goldDim, { cast: false }));

  lights.push({ x: xE - 9, y: PY + 2.6, z: cz, color: 0xffa040, power: 0.75, range: 16, kind: 'inside' });
  (ctx.interiorZones ||= []).push({ name: 'ubosot', x: (xW + xE) / 2, z: cz, r: 26, y: PY, lights: [
    { x: 1373, y: WY - 3.2, z: cz, color: 0xffd7a0, power: 1.1, range: 30 },
    { x: 1391, y: WY - 3.2, z: cz, color: 0xffd7a0, power: 1.1, range: 30 },
  ] });
}
