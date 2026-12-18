// หอฉันคุณยายอาจารย์ฯ — the dining hall of Khun Yay, on its OSM outline: a round hall 121 m across
// with a long hall on its west side and an entrance block on the east. Seen from the air (2010) the
// round roof is a low cone of terracotta tiles with radial ribs, then a band of gold, a dark band,
// and a white stepped dome of concentric rings with a small lantern on top. Inside it is an
// open-sided sala: low walls, a grid of columns, long tables, and the monks' raised dais.
import * as THREE from 'three';
import { walls, cap, merge, mesh, box, cyl, ringBand, ccw } from './geom.js';
import { SOLID } from '../collision.js';
import { pointInPoly, polyBounds, rng } from '../util.js';
import { canvas } from '../textures.js';
import { lampMaterial, instances, ceilingFan } from './interior.js';

// the round part of the outline (least-squares fit to its 21 points, all within 0.2 m)
export const DINING_ROUND = { x: 719.2, z: 1458.5, r: 60.4 };

function tileTexture() {
  const W = 256, H = 256, c = canvas(W, H), g = c.getContext('2d');
  // u runs around the ring, v down the slope: radial ribs are vertical lines, tile courses horizontal
  const r = rng(31);
  for (let row = 0; row < 8; row++) for (let k = 0; k < 8; k++) {
    const l = 0.86 + r() * 0.2;
    g.fillStyle = `rgb(${182 * l | 0},${84 * l | 0},${48 * l | 0})`;
    g.fillRect(k * 32, row * 32, 32, 32);
    const gr = g.createLinearGradient(0, row * 32, 0, row * 32 + 32);
    gr.addColorStop(0, 'rgba(255,190,140,0.16)'); gr.addColorStop(1, 'rgba(60,20,10,0.22)');
    g.fillStyle = gr; g.fillRect(k * 32, row * 32, 32, 32);
  }
  g.fillStyle = 'rgba(70,24,14,0.7)';
  for (let row = 0; row < 8; row++) g.fillRect(0, row * 32, W, 2);
  for (let k = 0; k < 8; k++) g.fillRect(k * 32, 0, 1, H);
  // the ribs: a raised capping strip every 128 px
  for (const x of [0, 128]) { g.fillStyle = 'rgba(120,40,24,0.95)'; g.fillRect(x, 0, 8, H); g.fillStyle = 'rgba(230,140,100,0.5)'; g.fillRect(x + 1, 0, 2, H); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

export function buildDining(ctx, Mt) {
  const { scene, col, T, data } = ctx;
  const L = data.landmarks;
  const P = ccw(L.dining.o);
  const b = polyBounds(P);
  const inside = (x, z) => pointInPoly(x, z, P);
  const FY = 0.35, RY = 8;
  scene.add(mesh(merge([cap(P, FY, { uvScale: 4 }), walls(P, 0, FY, { uvScale: 2 })]), Mt.floor, { cast: false }));
  scene.add(mesh(merge([cap(P, RY, { up: false, uvScale: 8 }), cap(P, RY + 0.8, { uvScale: 8 }), walls(P, RY, RY + 1.6, { uvScale: 6 })]), Mt.plaster));

  // half-height walls with wide openings (open-sided sala)
  {
    const pieces = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], c = P[(i + 1) % P.length];
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const dx = (c[0] - a[0]) / len, dz = (c[1] - a[1]) / len;
      if (len < 12) { pieces.push([a[0], a[1], c[0], c[1]]); continue; }
      const nd = Math.max(1, Math.floor(len / 16));
      let t = 0;
      for (let k = 0; k < nd; k++) {
        const m = ((k + 0.5) / nd) * len;
        if (m - 4.5 > t) pieces.push([a[0] + dx * t, a[1] + dz * t, a[0] + dx * (m - 4.5), a[1] + dz * (m - 4.5)]);
        t = m + 4.5;
      }
      if (t < len) pieces.push([a[0] + dx * t, a[1] + dz * t, c[0], c[1]]);
    }
    const wp = [];
    for (const [ax, az, bx, bz] of pieces) {
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.2) continue;
      wp.push(box(len, 1.3 - FY, 0.3, (ax + bx) / 2, FY + (1.3 - FY) / 2, (az + bz) / 2, -Math.atan2(bz - az, bx - ax)));
      col.addSeg(ax, az, bx, bz, SOLID);
    }
    scene.add(mesh(merge(wp), Mt.plaster));
  }

  // columns on a 10 m grid
  {
    const cp = [];
    for (let x = b.x0 + 5; x < b.x1; x += 10) for (let z = b.z0 + 5; z < b.z1; z += 10) if (inside(x, z) && inside(x + 2, z + 2) && inside(x - 2, z - 2)) cp.push([x, z]);
    const cg = merge([box(0.8, RY - FY, 0.8, 0, FY + (RY - FY) / 2, 0), box(1.2, 0.3, 1.2, 0, RY - 0.15, 0), box(1.1, 0.25, 1.1, 0, FY + 0.12, 0)]);
    const cols = new THREE.InstancedMesh(cg, Mt.concrete, cp.length); const m4 = new THREE.Matrix4();
    cp.forEach(([x, z], i) => { m4.makeTranslation(x, 0, z); cols.setMatrixAt(i, m4); col.addCircle(x, z, 0.5, SOLID); });
    cols.castShadow = true; cols.computeBoundingSphere(); scene.add(cols);
  }
  col.addFloor(b.x0, b.z0, b.x1, b.z1, (x, z) => (inside(x, z) ? FY : null));

  // ---------------- the round roof ----------------
  {
    const { x: cx, z: cz } = DINING_ROUND;
    const at = (g) => { g.translate(cx, 0, cz); return g; };
    const tiles = new THREE.MeshStandardMaterial({ map: tileTexture(), color: 0xf0b49a, roughness: 0.7 });
    const greyRiser = new THREE.MeshStandardMaterial({ color: 0x9a9fa3, roughness: 0.8 });
    const darkBand = new THREE.MeshStandardMaterial({ color: 0x6e7262, roughness: 0.55, metalness: 0.15 });
    const cove = new THREE.MeshStandardMaterial({ color: 0x3a2a18, emissive: 0xffd49a, emissiveIntensity: 0.9 });
    const R = 61.2;
    // fascia and soffit, with a strip of warm cove light under the eave
    scene.add(mesh(merge([
      at(ringBand(R, RY, R, RY + 2, 160, { uvScale: 6 })),
      at(ringBand(R + 0.25, RY + 1.85, R + 0.25, RY + 2.2, 160)),
      at(ringBand(60.2, RY - 0.02, R, RY - 0.02, 160)),
    ]), Mt.plaster));
    scene.add(mesh(at(ringBand(60.75, RY - 0.05, 61.0, RY - 0.05, 160)), cove, { cast: false }));
    // terracotta cone: 61.4 → 45.5 m, 10° pitch, ribs every ~6 m of circumference
    const y1 = RY + 2.0, y2 = y1 + 2.9;
    scene.add(mesh(at(ringBand(R + 0.3, y1, 45.5, y2, 192, { uvScale: 6.2 })), tiles));
    // gold band with little gold dormers around it
    const gb = [at(ringBand(45.5, y2, 42, y2 + 0.4, 160, { uvScale: 3 }))];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2, rr = 43.7;
      const g = box(3.2, 1.2, 2.0, 0, 0, 0); g.rotateY(-a); g.translate(cx + rr * Math.cos(a), y2 + 0.6, cz + rr * Math.sin(a)); gb.push(g);
    }
    scene.add(mesh(merge(gb), Mt.goldLit));
    const y3 = y2 + 0.4, y4 = y3 + 1.9;
    scene.add(mesh(at(ringBand(42, y3, 30, y4, 160)), darkBand));
    // the white stepped dome: nine rings, each a grey riser and a white tread
    const risers = [], treads = [];
    let r = 30, y = y4;
    for (let i = 0; i < 9; i++) {
      const rise = 0.75 - i * 0.02, rn = Math.max(r - 2.9, 4);
      risers.push(at(ringBand(r, y, r, y + rise, 128)));
      y += rise;
      treads.push(at(ringBand(r, y, rn, y + 0.12, 128)));
      r = rn; y += 0.12;
    }
    treads.push(at(ringBand(r, y, 0.01, y, 48)));
    scene.add(mesh(merge(treads), Mt.plaster));
    scene.add(mesh(merge(risers), greyRiser));
    // lantern: a glazed drum, a shallow cone and a gold finial
    scene.add(mesh(merge([cyl(3.3, 3.3, 0.3, 32, cx, y + 0.15, cz), cyl(2.6, 3.4, 1.0, 32, cx, y + 2.1, cz), cyl(0.0, 2.7, 1.2, 32, cx, y + 3.2, cz)]), Mt.plaster));
    scene.add(mesh(cyl(2.9, 2.9, 1.4, 32, cx, y + 0.95, cz, true), Mt.glass));
    scene.add(mesh(merge([new THREE.SphereGeometry(0.45, 16, 10).translate(cx, y + 3.9, cz), cyl(0.02, 0.18, 1.6, 8, cx, y + 4.9, cz)]), Mt.goldLit));
  }

  // ---------------- the west hall: a long low-pitched metal roof ----------------
  {
    const x0 = 618.0, x1 = 654.9, z0 = 1391.1, z1 = 1516.1, ey = RY + 1.6, ry = ey + 3.0, xm = (x0 + x1) / 2, o = 0.7;
    const pos = [], idx = [];
    const quad = (a, b2, c, d) => { const k = pos.length / 3; pos.push(...a, ...b2, ...c, ...d); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    quad([x0 - o, ey - 0.15, z1 + o], [xm, ry, z1 + o], [xm, ry, z0 - o], [x0 - o, ey - 0.15, z0 - o]);
    quad([x1 + o, ey - 0.15, z0 - o], [xm, ry, z0 - o], [xm, ry, z1 + o], [x1 + o, ey - 0.15, z1 + o]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i + 2] / 4, pos[i] / 4); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const steel = new THREE.MeshStandardMaterial({ map: T.steel, color: 0xc3c7c8, metalness: 0.6, roughness: 0.42, side: THREE.DoubleSide });
    scene.add(mesh(g, steel));
    // white gable ends and a ridge cap
    const gab = [];
    {
      const gp = [];
      for (const z of [z0 - 0.1, z1 + 0.1]) gp.push(x0, ey, z, x1, ey, z, xm, ry - 0.1, z);
      const gg = new THREE.BufferGeometry();
      gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3));
      gg.computeVertexNormals(); gab.push(gg);
    }
    gab.push(box(0.6, 0.3, z1 - z0 + 2 * o, xm, ry + 0.05, (z0 + z1) / 2));
    scene.add(mesh(merge(gab), new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.85, side: THREE.DoubleSide })));
  }

  // ---------------- the east entrance: a curved canopy on slim columns ----------------
  {
    const xe = 791.5, d = 7.5, za = 1443, zb = 1475, hy = 6.2;
    const shell = new THREE.CylinderGeometry(d, d, zb - za, 24, 1, true, 0, Math.PI / 2);
    // quarter-cylinder: axis along z, springing from the wall top, sweeping down to the posts
    shell.rotateX(Math.PI / 2); shell.rotateZ(Math.PI / 2);
    shell.scale(1, 0.32, 1);
    shell.translate(xe, hy, (za + zb) / 2);
    scene.add(mesh(shell, new THREE.MeshStandardMaterial({ color: 0xece8de, roughness: 0.7, side: THREE.DoubleSide })));
    const posts = [];
    for (let k = 0; k <= 4; k++) {
      const z = za + 1 + (k * (zb - za - 2)) / 4;
      posts.push(cyl(0.22, 0.22, hy + 0.6 - 0.2, 12, xe + d - 0.4, 0.2 + (hy + 0.6 - 0.2) / 2, z));
      col.addCircle(xe + d - 0.4, z, 0.35, SOLID);
    }
    posts.push(box(0.5, 0.4, zb - za, xe + d - 0.4, hy + 0.6, (za + zb) / 2));
    scene.add(mesh(merge(posts), Mt.goldDim));
    // a paved apron under it
    scene.add(mesh(box(d + 1, 0.2, zb - za + 2, xe + (d + 1) / 2, 0.1, (za + zb) / 2), Mt.floor, { cast: false }));
    col.addFloor(xe, za - 1, xe + d + 1, zb + 1, () => 0.2);
  }

  // monks' raised dais along the west wing + long tables in the round hall
  const dais = box(4, 0.55, 110, 626, FY + 0.27, 1453);
  scene.add(mesh(dais, Mt.wood)); col.addPoly([[624, 1398], [628, 1398], [628, 1508], [624, 1508]], SOLID);
  const tbl = [], tables = [];
  for (let z = 1415; z < 1505; z += 4.5) for (let x = 672; x < 765; x += 9) if (inside(x - 4, z) && inside(x + 4, z) && Math.hypot(x - 700, z - 1470) > 6) {
    tbl.push(box(7, 0.08, 1.1, x, FY + 0.75, z));
    for (const s of [-1, 1]) for (const dx of [-3, 3]) tbl.push(box(0.06, 0.75, 0.06, x + dx, FY + 0.37, z + s * 0.45));
    col.addPoly([[x - 3.6, z - 1.0], [x + 3.6, z - 1.0], [x + 3.6, z + 1.0], [x - 3.6, z + 1.0]], SOLID);
    tables.push([x, z]);
  }
  scene.add(mesh(merge(tbl), Mt.wood));
  diningDetail(ctx, Mt, { FY, RY, b, inside, tables });
  // where you fell asleep: a mat, your bag
  scene.add(mesh(merge([box(0.8, 0.04, 1.9, 700, FY + 0.02, 1471)]), Mt.cloth));
  scene.add(mesh(box(0.35, 0.25, 0.5, 701, FY + 0.13, 1472.6), Mt.red));
  ctx.dining = { x: 715, z: 1460 };
}

// Inside the dining hall: benches along the tables, the places laid with plates, bowls and
// a water jug, ceiling fans and pendant tube lights (only a few left on at night), water
// dispensers by the columns, and the monks' places on the dais: cushions, alms bowls, trays.
function diningDetail(ctx, Mt, { FY, RY, b, inside, tables }) {
  const { scene } = ctx;
  const bench = [], plate = [], bowl = [], jug = [];
  for (const [x, z] of tables) {
    for (const s of [-1, 1]) {
      bench.push([x, FY, z + s * 0.85, 0]);
      for (let k = 0; k < 3; k++) { const px = x - 2.3 + k * 2.3; plate.push([px, FY + 0.795, z + s * 0.3, 0]); bowl.push([px + 0.25, FY + 0.795, z + s * 0.18, 0]); }
    }
    jug.push([x + 0.1, FY + 0.79, z, 0]);
  }
  const benchG = merge([box(7, 0.06, 0.34, 0, 0.45, 0), box(0.06, 0.45, 0.3, -3.2, 0.22, 0), box(0.06, 0.45, 0.3, 3.2, 0.22, 0), box(0.06, 0.45, 0.3, 0, 0.22, 0)]);
  scene.add(instances(benchG, Mt.wood, bench));
  const china = new THREE.MeshStandardMaterial({ color: 0xf4f2ec, roughness: 0.3 });
  scene.add(instances(new THREE.CylinderGeometry(0.13, 0.1, 0.02, 8).translate(0, 0.01, 0), china, plate));
  scene.add(instances(new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.085, 0.07], [0.08, 0.07]].map(([a, c]) => new THREE.Vector2(a, c)), 8), china, bowl));
  scene.add(instances(new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.08, 0.12], [0.035, 0.26], [0, 0.28]].map(([a, c]) => new THREE.Vector2(a, c)), 8), new THREE.MeshStandardMaterial({ color: 0x9fc6d8, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.7 }), jug));
  // fans and pendant tube lights between the columns
  const fans = [], tubesOn = [], tubesOff = [];
  for (let x = b.x0 + 10; x < b.x1; x += 10) for (let z = b.z0 + 10; z < b.z1; z += 10) {
    if (!inside(x, z) || !inside(x + 3, z + 3) || !inside(x - 3, z - 3)) continue;
    fans.push([x, RY, z, (x + z) * 0.37]);
    const near = Math.hypot(x - 700, z - 1470) < 22 || (x * 13 + z * 7) % 5 < 0.6;
    (near ? tubesOn : tubesOff).push([x + 5, RY - 1.4, z, 0]);
  }
  scene.add(instances(ceilingFan(0.9, 0.85), new THREE.MeshStandardMaterial({ color: 0xe2e0da, roughness: 0.5 }), fans));
  const tubeG = merge([box(1.3, 0.07, 0.12, 0, 0, 0), new THREE.CylinderGeometry(0.008, 0.008, 1.4, 3).translate(-0.5, 0.7, 0), new THREE.CylinderGeometry(0.008, 0.008, 1.4, 3).translate(0.5, 0.7, 0)]);
  scene.add(instances(tubeG, lampMaterial(0xeef6ff, 1.5), tubesOn));
  scene.add(instances(tubeG, new THREE.MeshStandardMaterial({ color: 0xcfd2d6, roughness: 0.4 }), tubesOff));
  // water dispensers by some of the columns
  const disp = [];
  for (let x = b.x0 + 5; x < b.x1; x += 30) for (let z = b.z0 + 5; z < b.z1; z += 20) if (inside(x, z) && inside(x + 2, z + 2) && inside(x - 2, z - 2)) disp.push([x + 0.75, FY, z, 0]);
  scene.add(instances(merge([box(0.32, 1.0, 0.32, 0, 0.5, 0), box(0.06, 0.05, 0.04, 0, 0.75, 0.18)]), new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.4 }), disp));
  scene.add(instances(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 14).translate(0, 1.22, 0), new THREE.MeshStandardMaterial({ color: 0x5fa8d6, roughness: 0.1, transparent: true, opacity: 0.75 }), disp));
  // the monks' dais: cushions, alms bowls and trays in a long row
  const ms = [], ab = [];
  for (let z = 1401; z < 1506; z += 1.6) { ms.push([626.4, FY + 0.55, z, 0]); ab.push([625.2, FY + 0.55, z, 0]); }
  scene.add(instances(box(0.75, 0.09, 0.75, 0, 0.045, 0), new THREE.MeshStandardMaterial({ color: 0xc8701e, roughness: 0.9 }), ms));
  const abG = new THREE.SphereGeometry(0.15, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); abG.rotateX(Math.PI); abG.translate(0, 0.15, 0);
  scene.add(instances(merge([abG, new THREE.CylinderGeometry(0.16, 0.16, 0.02, 12).translate(0, 0.16, 0)]), new THREE.MeshStandardMaterial({ color: 0x2a2a2c, metalness: 0.6, roughness: 0.35 }), ab));
  (ctx.interiorZones ||= []).push({ name: 'dining', x: 700, z: 1458, r: 130, inside, y: FY, lights: [
    { x: 700, y: RY - 1.8, z: 1466, color: 0xe8f0ff, power: 0.32, range: 18 },
    { x: 738, y: RY - 1.8, z: 1452, color: 0xe8f0ff, power: 0.22, range: 18 },
  ] });
}
