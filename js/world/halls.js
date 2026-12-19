// The temple's landmark halls, each placed on its real OpenStreetMap footprint:
//   สภาธรรมกายสากล (World Dhammakaya Centre / Great Sapha Dhammakaya Hall) – two-storey assembly hall
//   มหาวิหารพระมงคลเทพมุนี – 108 m saucer-domed memorial hall on a circular meditation platform,
//                               with the gold statue of Phramongkolthepmuni (Luang Pu Sodh)
//   and, in their own modules: มหาวิหารคุณยายอาจารย์ฯ (khunyay.js), อุโบสถ (ubosot.js),
//   อาคาร 100 ปีคุณยายอาจารย์ฯ (centennial.js), หอฉันคุณยายอาจารย์ฯ – dining hall (dining.js)
import * as THREE from 'three';
import { walls, cap, merge, mesh, box, cyl, ringBand, lathe, ccw, pyramidRoof } from './geom.js';
import { beam } from './arch.js';
import { lampMaterial, instances, chandelier, ceilingFan, flowerVase, candelabrum } from './interior.js';
import { WDC_VAULT, WDC_TOWERS } from './config.js';
import { seatedFigure, incenseUrn, candleStick } from './figures.js';
import { SOLID, OPAQUE } from '../collision.js';
import { pointInPoly, polyBounds, rng } from '../util.js';
import { makeSign, canvas, FONT_TH } from '../textures.js';
import { buildUbosot } from './ubosot.js';
import { buildKhunYay } from './khunyay.js';
import { buildCentennial } from './centennial.js';
import { buildDining } from './dining.js';
import { buildSheds } from './sheds.js';
import { buildPlaza } from './plaza.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function makeMaterials(T) {
  return {
    plaster: new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.85 }),
    plasterTex: new THREE.MeshStandardMaterial({ map: T.wall, color: 0xe6e0d4, roughness: 0.85 }),
    concrete: new THREE.MeshStandardMaterial({ map: T.concrete, color: 0xc4c0b6, roughness: 0.85 }),
    floor: new THREE.MeshStandardMaterial({ map: T.concrete, normalMap: T.concreteN, color: 0xb9b6ae, roughness: 0.45 }),
    marble: new THREE.MeshStandardMaterial({ map: T.marble, color: 0xf0ede6, roughness: 0.35 }),
    gold: new THREE.MeshStandardMaterial({ map: T.gold, color: 0xffd27a, metalness: 1, roughness: 0.28, envMapIntensity: 1.6 }),
    // gold that is floodlit at night (domes and monuments the temple lights up)
    goldLit: new THREE.MeshStandardMaterial({ map: T.gold, color: 0xffd890, metalness: 0.7, roughness: 0.34, envMapIntensity: 1.6, emissive: 0xffc070, emissiveMap: T.gold, emissiveIntensity: 0.17 }),
    goldDim: new THREE.MeshStandardMaterial({ color: 0xc8963c, metalness: 0.9, roughness: 0.4 }),
    roof: new THREE.MeshStandardMaterial({ map: T.roof, color: 0x8f9a94, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }),
    dark: new THREE.MeshStandardMaterial({ color: 0x0b0d10, roughness: 0.3, metalness: 0.2 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x1a2630, roughness: 0.08, metalness: 0.6, transparent: true, opacity: 0.55, envMapIntensity: 1.5 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.7 }),
    cloth: new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 1 }),
    red: new THREE.MeshStandardMaterial({ color: 0x7a1f18, roughness: 0.8 }),
    exit: new THREE.MeshStandardMaterial({ color: 0x0a3a14, emissive: 0x22ff66, emissiveIntensity: 1.6 }),
  };
}

// split a closed polygon's edges into wall pieces leaving door gaps every `spacing` metres
function wallPieces(pts, spacing, doorW, minEdge = 14) {
  const pieces = [], doors = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dx = (b[0] - a[0]) / len, dz = (b[1] - a[1]) / len;
    if (len < minEdge) { pieces.push([a[0], a[1], b[0], b[1]]); continue; }
    const nd = Math.max(1, Math.floor(len / spacing));
    let t = 0;
    for (let k = 0; k < nd; k++) {
      const c = ((k + 0.5) / nd) * len;
      const d0 = c - doorW / 2, d1 = c + doorW / 2;
      if (d0 > t) pieces.push([a[0] + dx * t, a[1] + dz * t, a[0] + dx * d0, a[1] + dz * d0]);
      doors.push([a[0] + dx * c, a[1] + dz * c, Math.atan2(dz, dx)]);
      t = d1;
    }
    if (t < len) pieces.push([a[0] + dx * t, a[1] + dz * t, b[0], b[1]]);
  }
  return { pieces, doors };
}

function pieceGeo(p, y0, y1, th = 0.4) {
  const [ax, az, bx, bz] = p;
  const len = Math.hypot(bx - ax, bz - az);
  if (len < 0.05) return null;
  return box(len, y1 - y0, th, (ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2, -Math.atan2(bz - az, bx - ax));
}

export function buildHalls(ctx) {
  const { scene, col, T, data } = ctx;
  const L = data.landmarks;
  const Mt = makeMaterials(T);
  ctx.mats = Mt;
  const items = {};
  const lights = [];

  // ======================= World Dhammakaya Centre =======================
  {
    const P = ccw(L.wdc.o);
    const b = polyBounds(P);
    const inside = (x, z) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && pointInPoly(x, z, P);
    const FY = 0.25, S1 = 8.5, S2 = 17.5;
    const parts = [], floorG = [], dark = [];
    floorG.push(cap(P, FY, { uvScale: 4 }));
    floorG.push(walls(P, 0, FY, { uvScale: 4 }));
    parts.push(cap(P, S1, { up: false, uvScale: 10 }), cap(P, S1 + 0.9, { uvScale: 10 }));
    parts.push(cap(P, S2, { up: false, uvScale: 10 }), cap(P, S2 + 1.2, { uvScale: 10 }));
    parts.push(walls(P, S1, S1 + 0.9, { uvScale: 6 }), walls(P, S2, S2 + 1.6, { uvScale: 6 }));
    // upper storey: louvred band
    dark.push(walls(P, S1 + 0.9, S2, { uvScale: 4 }));
    // ground floor walls with many doorways
    const { pieces, doors } = wallPieces(P, 34, 9);
    for (const p of pieces) { const g = pieceGeo(p, FY, S1, 0.5); if (g) parts.push(g); col.addSeg(p[0], p[1], p[2], p[3], SOLID | OPAQUE); }
    // exit signs over doors
    const exitG = [];
    for (const [x, z, a] of doors) exitG.push(box(1.4, 0.45, 0.12, x, 4.3, z, -a));
    scene.add(mesh(merge(exitG), Mt.exit, { cast: false, receive: false }));
    ctx.wdcDoors = doors;
    scene.add(mesh(merge(floorG), Mt.floor, { cast: false }));
    scene.add(mesh(merge(parts), Mt.plaster));
    const louvre = new THREE.MeshStandardMaterial({ color: 0x3b3f44, roughness: 0.6, metalness: 0.4 });
    scene.add(mesh(merge(dark), louvre));
    // ---- roofscape (2017 aerial photo): central barrel vault, ribbed side wings,
    //      vaulted annexes, teal-roofed stair towers ----
    {
      const RY = S2 + 1.2, V = WDC_VAULT;
      const steelRoof = new THREE.MeshStandardMaterial({ map: T.steel, color: 0xc9ccce, metalness: 0.75, roughness: 0.38, envMapIntensity: 1.2, side: THREE.DoubleSide });
      // a barrel vault over x0..x1 (axis 'z') or z0..z1 (axis 'x'), springing at RY
      const vault = (r, rise, axis, out, ends) => {
        const N = 28, pos = [], uv = [];
        const a0 = axis === 'z' ? r.x0 : r.z0, a1 = axis === 'z' ? r.x1 : r.z1, l0 = axis === 'z' ? r.z0 : r.x0, l1 = axis === 'z' ? r.z1 : r.x1;
        const hw = (a1 - a0) / 2, ac = (a0 + a1) / 2;
        const prof = (k) => { const a = a0 + ((a1 - a0) * k) / N, t = (a - ac) / hw; return [a, RY + rise * (1 - t * t)]; };
        const P3 = (a, y, l) => (axis === 'z' ? [a, y, l] : [l, y, a]);
        let arc = 0;
        for (let k = 0; k < N; k++) {
          const [p0, y0] = prof(k), [p1, y1] = prof(k + 1), d = Math.hypot(p1 - p0, y1 - y0);
          const A = P3(p0, y0, l0), B = P3(p1, y1, l0), C = P3(p1, y1, l1), D = P3(p0, y0, l1);
          const tri = axis === 'z' ? [A, C, B, A, D, C] : [A, B, C, A, C, D];
          const tu = axis === 'z' ? [[0, arc], [l1 - l0, arc + d], [0, arc + d], [0, arc], [l1 - l0, arc], [l1 - l0, arc + d]] : [[0, arc], [0, arc + d], [l1 - l0, arc + d], [0, arc], [l1 - l0, arc + d], [l1 - l0, arc]];
          tri.forEach((p, i) => { pos.push(...p); uv.push(tu[i][1] / 8, tu[i][0] / 40); });
          arc += d;
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
        g.computeVertexNormals();
        out.roof.push(g);
        // transverse ribs every ~24 m and the end lunettes
        const nr = Math.max(2, Math.round((l1 - l0) / 24));
        for (let j = 0; j <= nr; j++) {
          const l = l0 + ((l1 - l0) * j) / nr;
          for (let k = 0; k < N; k += 2) { const [p0, y0] = prof(k), [p1, y1] = prof(k + 2); out.rib.push(beam(v3(...P3(p0, y0 + 0.2, l)), v3(...P3(p1, y1 + 0.2, l)), 0.6, 0.5)); }
        }
        if (ends) for (const l of [l0, l1]) {
          const sh = new THREE.Shape(); sh.moveTo(a0, RY);
          for (let k = 0; k <= N; k++) { const [p, y] = prof(k); sh.lineTo(p, y); }
          const lg = new THREE.ShapeGeometry(sh, 1), lp = lg.attributes.position;
          for (let i = 0; i < lp.count; i++) { const w = P3(lp.getX(i), lp.getY(i), l); lp.setXYZ(i, w[0], w[1], w[2]); }
          lg.computeVertexNormals(); out.end.push(lg);
        }
      };
      const out = { roof: [], rib: [], end: [] };
      vault({ x0: V.x0, x1: V.x1, z0: V.z0, z1: V.z1 }, V.rise, 'z', out, true);
      // the annexes on both sides: smaller vaults running north-south
      const ann = [[-279.6, -210.9, 733.8, 814.4], [-307.8, -209.5, 879.3, 1023.5], [-278.4, -208.4, 1086.4, 1167.8], [209.4, 281.5, 732.4, 812.3], [210.8, 310.7, 875.8, 1019.2], [211.9, 282.6, 1084.1, 1164.0]];
      for (const [x0, x1, z0, z1] of ann) vault({ x0: x0 + 1.5, x1: x1 - 1.5, z0: z0 + 1.5, z1: z1 - 1.5 }, (x1 - x0) * 0.11, 'z', out, true);
      // side wings: a run of east-west ridges, as the aerial photo shows
      const wings = [[-211, -98, 668.5, 1215.8], [102, 212.6, 669.2, 1212.9]];
      const ridges = [], gables = [];
      for (const [x0, x1, z0, z1] of wings) {
        const n = Math.round((z1 - z0) / 22.8), p = (z1 - z0) / n, h = 2.6;
        for (let k = 0; k < n; k++) {
          const za = z0 + k * p, zm = za + p / 2, zb = za + p;
          const q = (A, B, C, D) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...C, ...A, ...C, ...D], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, (x1 - x0) / 8, 0, (x1 - x0) / 8, 1.5, 0, 0, (x1 - x0) / 8, 1.5, 0, 1.5], 2)); g.computeVertexNormals(); return g; };
          ridges.push(q([x0, RY, za], [x0, RY + h, zm], [x1, RY + h, zm], [x1, RY, za]), q([x1, RY, zb], [x1, RY + h, zm], [x0, RY + h, zm], [x0, RY, zb]));
          for (const x of [x0, x1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([x, RY, za, x, RY + h, zm, x, RY, zb], 3)); g.computeVertexNormals(); gables.push(g); }
        }
      }
      scene.add(mesh(merge([...out.roof, ...ridges]), steelRoof));
      scene.add(mesh(merge(out.rib), Mt.concrete, { cast: false }));
      scene.add(mesh(merge([...out.end, ...gables]), new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.35, metalness: 0.5, side: THREE.DoubleSide }), { cast: false }));
      // stair towers with teal roofs at the corners of the vault
      const tw = [], tr = [];
      for (const t of WDC_TOWERS) {
        const r = [[t.x0, t.z0], [t.x1, t.z0], [t.x1, t.z1], [t.x0, t.z1]];
        tw.push(walls(r, 0, 22, { uvScale: 12 }), cap(r, 22, { uvScale: 6 }));
        tr.push(pyramidRoof(r, 22, 3.2));
        col.addPoly(r, SOLID | OPAQUE);
      }
      scene.add(mesh(merge(tw), Mt.plasterTex));
      scene.add(mesh(merge(tr), new THREE.MeshStandardMaterial({ map: T.roof, color: 0x4fb3a4, roughness: 0.5, metalness: 0.2 })));
    }

    // column grid
    const cp = [];
    for (let x = b.x0 + 12; x < b.x1; x += 22) for (let z = b.z0 + 12; z < b.z1; z += 22) if (inside(x, z) && inside(x + 4, z) && inside(x - 4, z) && inside(x, z + 4) && inside(x, z - 4)) cp.push([x, z]);
    const cg = merge([box(1.4, S1 - FY, 1.4, 0, (S1 + FY) / 2, 0), box(1.1, S2 - S1 - 0.9, 1.1, 0, S1 + 0.9 + (S2 - S1 - 0.9) / 2, 0)]);
    const cols = new THREE.InstancedMesh(cg, Mt.concrete, cp.length);
    const m4 = new THREE.Matrix4();
    cp.forEach(([x, z], i) => { m4.makeTranslation(x, 0, z); cols.setMatrixAt(i, m4); col.addCircle(x, z, 0.8, SOLID); });
    cols.castShadow = cols.receiveShadow = true; cols.computeBoundingSphere();
    scene.add(cols);
    col.addFloor(b.x0, b.z0, b.x1, b.z1, (x, z) => (inside(x, z) ? FY : null));

    // stage at the north side with a large golden Buddha image and dark LED screens
    const sx = 0, sz = b.z0 + 32;
    const stage = [box(70, 1.4, 16, sx, FY + 0.7, sz), box(8, 0.7, 3, sx, FY + 0.35, sz + 9.2)];
    scene.add(mesh(merge(stage), Mt.wood));
    // the stage can be climbed by the step in the middle of its front
    for (const [ax, az, bx, bz] of [[sx - 35, sz + 8, sx - 4, sz + 8], [sx + 4, sz + 8, sx + 35, sz + 8], [sx - 4, sz + 8, sx - 4, sz + 10.7], [sx + 4, sz + 8, sx + 4, sz + 10.7],
      [sx - 35, sz + 8, sx - 35, sz - 8], [sx - 35, sz - 8, sx + 35, sz - 8], [sx + 35, sz - 8, sx + 35, sz + 8],
      [sx - 33, sz - 6.5, sx - 17, sz - 6.5], [sx + 17, sz - 6.5, sx + 33, sz - 6.5], [sx - 11, sz - 7.5, sx + 11, sz - 7.5]]) col.addSeg(ax, az, bx, bz, SOLID);
    col.addFloor(sx - 35, sz - 8, sx + 35, sz + 10.7, (x, z) => (Math.abs(x - sx) <= 35 && z <= sz + 8 ? FY + 1.4 : Math.abs(x - sx) <= 4 && z <= sz + 10.7 ? FY + 0.7 : null));
    col.addCircle(sx, sz - 3, 3.2, SOLID);
    col.addPoly([[sx - 1.5, sz + 4.9], [sx + 1.5, sz + 4.9], [sx + 1.5, sz + 6.1], [sx - 1.5, sz + 6.1]], SOLID);
    const bud = seatedFigure('buddha'); bud.scale(5.2, 5.2, 5.2); bud.translate(sx, FY + 1.4, sz - 3);
    scene.add(mesh(bud, Mt.gold));
    const back = [box(22, 12, 0.6, sx, FY + 7.4, sz - 7.5)];
    scene.add(mesh(merge(back), Mt.red));
    for (const s of [-1, 1]) scene.add(mesh(box(16, 9, 0.4, sx + s * 25, FY + 6.4, sz - 6.5), Mt.dark));
    // altar table where the candle waits
    const altar = merge([box(3, 0.9, 1.2, sx, FY + 1.4 + 0.45, sz + 5.5), box(1.2, 0.5, 0.8, sx, FY + 1.4 + 1.15, sz + 5.4)]);
    scene.add(mesh(altar, Mt.wood));
    items.candle = v3(sx, FY + 1.4 + 1.42, sz + 5.4);
    // rows of white meditation mats facing the stage
    const mats = [];
    for (let i = -24; i <= 24; i++) for (let j = 0; j < 30; j++) {
      const x = sx + i * 1.6, z = sz + 18 + j * 2.4;
      if (!inside(x, z)) continue;
      mats.push([x, z]);
    }
    const matG = new THREE.BoxGeometry(0.75, 0.04, 1.6); matG.translate(0, FY + 0.02, 0);
    const mm = new THREE.InstancedMesh(matG, Mt.cloth, mats.length);
    const r = rng(5);
    mats.forEach(([x, z], i) => { m4.makeRotationY((r() - 0.5) * 0.06); m4.setPosition(x + (r() - 0.5) * 0.1, 0, z); mm.setMatrixAt(i, m4); });
    mm.receiveShadow = true; mm.computeBoundingSphere();
    scene.add(mm);
    ctx.wdcStage = { x: sx, z: sz };
    ctx.wdcMats = mats;

    // ---- interior detail: ceiling light panels (lit only near the stage tonight), fans between
    //      the columns, speakers on every column, hanging relay screens, stage trim and flowers,
    //      the monks' seats on the stage ----
    {
      const lit = [], off = [], fans = [];
      for (let x = b.x0 + 6.5; x < b.x1; x += 11) for (let z = b.z0 + 6.5; z < b.z1; z += 11) {
        if (!inside(x, z) || !inside(x + 3, z + 3) || !inside(x - 3, z - 3)) continue;
        (Math.abs(x - sx) < 40 && z < sz + 40 ? lit : off).push([x, S1 - 0.05, z, 0]);
        if (Math.round((x - b.x0 - 6.5) / 11) % 2 === 0 && Math.round((z - b.z0 - 6.5) / 11) % 2 === 0 && z > sz + 14) fans.push([x + 5.5, S1, z + 5.5, (x * 7.1 + z) % 6.28]);
      }
      const panel = new THREE.BoxGeometry(2.4, 0.06, 0.6);
      scene.add(instances(panel, lampMaterial(0xf4f8ff, 1.3), lit));
      scene.add(instances(panel, new THREE.MeshStandardMaterial({ color: 0xd8dade, roughness: 0.4, emissive: 0x223040, emissiveIntensity: 0.25 }), off));
      scene.add(instances(ceilingFan(0.9, 0.8), new THREE.MeshStandardMaterial({ color: 0xe8e8e4, roughness: 0.5 }), fans.filter(([x, , z]) => inside(x, z))));
      const spk = [];
      for (const [x, z] of cp) for (const s of [-1, 1]) spk.push([x, 5.2, z + s * 0.78, s > 0 ? 0 : Math.PI]);
      scene.add(instances(merge([box(0.45, 0.7, 0.32, 0, 0, 0.16), box(0.3, 0.3, 0.02, 0, 0.12, 0.33)]), new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.6 }), spk));
      // relay screens hung over the hall, facing the seats
      const sc = canvas(512, 288), g2 = sc.getContext('2d');
      const bg = g2.createRadialGradient(256, 130, 10, 256, 130, 300); bg.addColorStop(0, '#2a3f66'); bg.addColorStop(1, '#05070d');
      g2.fillStyle = bg; g2.fillRect(0, 0, 512, 288);
      const sph = g2.createRadialGradient(240, 110, 4, 256, 128, 52); sph.addColorStop(0, '#ffffff'); sph.addColorStop(0.5, '#cfe6ff'); sph.addColorStop(1, 'rgba(120,170,255,0)');
      g2.fillStyle = sph; g2.beginPath(); g2.arc(256, 128, 52, 0, Math.PI * 2); g2.fill();
      g2.fillStyle = '#e8eefc'; g2.font = `700 30px ${FONT_TH}`; g2.textAlign = 'center'; g2.fillText('สภาธรรมกายสากล', 256, 228);
      g2.font = `500 16px ${FONT_TH}`; g2.fillStyle = '#a9b8d8'; g2.fillText('World Dhammakaya Centre', 256, 254);
      const stex = new THREE.CanvasTexture(sc); stex.colorSpace = THREE.SRGBColorSpace;
      const smat = new THREE.MeshStandardMaterial({ map: stex, emissive: 0xffffff, emissiveMap: stex, emissiveIntensity: 0.55, roughness: 0.3 });
      const scr = [], sfr = [];
      for (const dz of [60, 125, 190]) for (const dx of [-38, 38]) {
        const x = sx + dx, z = sz + dz;
        if (!inside(x, z)) continue;
        const pg = new THREE.PlaneGeometry(9, 5.06); pg.translate(x, 5.0, z + 0.08); scr.push(pg);
        sfr.push(box(9.4, 5.4, 0.14, x, 5.0, z), cyl(0.03, 0.03, S1 - 7.7, 4, x - 4, (S1 + 7.7) / 2, z), cyl(0.03, 0.03, S1 - 7.7, 4, x + 4, (S1 + 7.7) / 2, z));
      }
      scene.add(mesh(merge(scr), smat, { cast: false }));
      scene.add(mesh(merge(sfr), Mt.dark, { cast: false }));
      // stage: gold edge, flowers along the front, the monks' seats either side of the image
      const st = [box(70.2, 0.12, 0.12, sx, FY + 1.42, sz + 8.02), box(70.2, 0.08, 0.1, sx, FY + 0.2, sz + 8.04)];
      const V = flowerVase(0.55), vs = [], fw = [], fy = [];
      for (let x = sx - 33; x <= sx + 33; x += 2.2) { if (Math.abs(x - sx) < 5) continue; vs.push(V.vase.clone().translate(x, FY + 1.4, sz + 7.4)); (Math.round(x / 2.2) % 2 ? fw : fy).push(V.flowers.clone().translate(x, FY + 1.4, sz + 7.4)); }
      scene.add(mesh(merge([...st, ...vs]), Mt.goldDim, { cast: false }));
      scene.add(mesh(merge(fw), new THREE.MeshStandardMaterial({ color: 0xf6f0de, roughness: 0.8 }))); scene.add(mesh(merge(fy), new THREE.MeshStandardMaterial({ color: 0xf0b21e, roughness: 0.8 })));
      const seats = [];
      for (const side of [-1, 1]) for (let k = 0; k < 10; k++) for (let row = 0; row < 2; row++) seats.push([sx + side * (10 + k * 2.1), FY + 1.4, sz - 1 + row * 2.4, 0]);
      scene.add(instances(box(0.85, 0.1, 0.85, 0, 0.05, 0), new THREE.MeshStandardMaterial({ color: 0xc8701e, roughness: 0.9 }), seats));
      scene.add(instances(box(0.8, 0.02, 0.8, 0, 0.11, 0), Mt.cloth, seats));
      (ctx.interiorZones ||= []).push({ name: 'wdc', x: sx, z: sz + 60, r: 400, inside, y: FY, lights: [
        { x: sx, y: FY + 7.5, z: sz + 2, color: 0xffd7a0, power: 1.6, range: 34 },
        { x: sx, y: FY + 7.5, z: sz + 30, color: 0xe8f0ff, power: 1.1, range: 40 },
      ] });
    }
  }

  // ======================= Phramongkolthepmuni Memorial Hall =======================
  // From photos: a 108 m round hall. Grey granite base wall with small lamps, a band of
  // dark grey steps, a white tiled roof ring pierced by oval skylights, then the gold
  // "saucer" with a ring of ball lamps at its eave and a gold dome on top (2003).
  {
    const [cx, cz] = L.mongkol.c, R = L.mongkol.r;
    const g = new THREE.Group(); g.position.set(cx, 0, cz);
    const PY = 1.2, HR = 54, IR = 44, BW = PY + 3.4, DW = 3, DH = 2.8;
    const doorA = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
    const gapA = (r) => Math.asin(DW / r);
    // circular meditation platform with steps
    const steps = [];
    for (let i = 0; i < 3; i++) {
      const r = R - i * 1.2, y = i * 0.4;
      steps.push(ringBand(r, y, r, y + 0.4, 160, { uvScale: 2 }), ringBand(r, y + 0.4, r - 1.2, y + 0.4, 160, { uvScale: 2 }));
    }
    steps.push(ringBand(R - 3.6, PY, 0.5, PY, 160, { uvScale: 4 }));
    g.add(mesh(merge(steps), Mt.floor, { cast: false }));
    const granite = new THREE.MeshStandardMaterial({ map: T.granite, color: 0xb4b4b0, roughness: 0.6 });
    const darkStep = new THREE.MeshStandardMaterial({ map: T.granite, color: 0x6a6c6e, roughness: 0.65 });
    const tiles = new THREE.MeshStandardMaterial({ map: T.plaza, color: 0xf4f4f0, roughness: 0.4 });
    // base wall, broken by the four entrances
    const base = [], arcs = [];
    for (let k = 0; k < 4; k++) {
      const a0 = doorA[k] + gapA(HR), a1 = doorA[(k + 1) % 4] + (k === 3 ? Math.PI * 2 : 0) - gapA(HR);
      arcs.push([a0, a1]);
      base.push(ringBand(HR, PY, HR, BW, 40, { a0, a1, uvScale: 2 }));
    }
    for (const a of doorA) {
      const ga = gapA(HR);
      base.push(ringBand(HR, PY + DH, HR, BW, 4, { a0: a - ga, a1: a + ga, uvScale: 2 }));
    }
    base.push(ringBand(HR, BW, HR - 1.2, BW, 160, { uvScale: 2 }));
    g.add(mesh(merge(base), granite));
    // 14 dark grey steps up to the white roof
    const ds = [];
    for (let i = 0; i < 14; i++) {
      const r = HR - 1.2 - i * 0.5, y = BW + i * 0.32;
      ds.push(ringBand(r, y, r, y + 0.32, 160, { uvScale: 1.5 }), ringBand(r, y + 0.32, r - 0.5, y + 0.32, 160, { uvScale: 1.5 }));
    }
    g.add(mesh(merge(ds), darkStep, { cast: false }));
    const yW0 = BW + 14 * 0.32, rW0 = HR - 1.2 - 14 * 0.5, rG = 27, yG = yW0 + 4.0;
    g.add(mesh(ringBand(rW0, yW0, rG, yG, 160, { uvScale: 1.2 }), tiles));
    // oval skylights on the white roof
    const sk = [];
    const slope = Math.atan2(yG - yW0, rW0 - rG), rm = (rW0 + rG) / 2 + 2, ym = yW0 + ((rW0 - rm) / (rW0 - rG)) * (yG - yW0);
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2 + Math.PI / 24;
      const e = new THREE.CircleGeometry(1, 24); e.rotateX(-Math.PI / 2); e.scale(1.7, 1, 3.2);
      e.rotateZ(-slope); e.rotateY(-a); e.translate(rm * Math.cos(a), ym + 0.06, rm * Math.sin(a));
      sk.push(e);
    }
    g.add(mesh(merge(sk), new THREE.MeshStandardMaterial({ color: 0x0c0f12, roughness: 0.15, metalness: 0.5 }), { cast: false }));
    // gold saucer: eave lip, cone, dome
    const sauc = [ringBand(rG, yG, rG + 0.2, yG + 0.4, 160), ringBand(rG + 0.2, yG + 0.4, 10.5, yG + 4.0, 160, { uvScale: 2 })];
    g.add(mesh(merge(sauc), Mt.goldLit));
    const dome = []; for (let i = 0; i <= 24; i++) { const p = (i / 24) * (Math.PI / 2); dome.push([10.5 * Math.cos(p) + 0.01, yG + 3.6 + 10.5 * Math.sin(p) * 1.02]); }
    g.add(mesh(lathe(dome, 96, { uvScale: 1.5 }), Mt.goldLit));
    // ball lamps at the saucer's eave, small lamps on the base wall
    const lp = [], lb = [];
    for (let k = 0; k < 32; k++) {
      const a = (k / 32) * Math.PI * 2, x = (rG + 0.5) * Math.cos(a), z = (rG + 0.5) * Math.sin(a);
      lp.push(cyl(0.06, 0.08, 1.4, 6, x, yG + 0.7, z)); lb.push(new THREE.SphereGeometry(0.32, 12, 8).translate(x, yG + 1.55, z));
    }
    for (let k = 0; k < 72; k++) { const a = (k / 72) * Math.PI * 2; if (doorA.some((d) => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))) < 0.08)) continue; lp.push(cyl(0.12, 0.14, 0.45, 8, (HR - 0.5) * Math.cos(a), BW + 0.22, (HR - 0.5) * Math.sin(a))); }
    g.add(mesh(merge(lp), Mt.plaster));
    g.add(mesh(merge(lb), new THREE.MeshStandardMaterial({ color: 0xdfe3e6, metalness: 0.9, roughness: 0.2, emissive: 0xfff0d0, emissiveIntensity: 0.15 })));

    // entrances: tunnels through the base, the hall inside
    const tun = [], frame = [];
    for (const a of doorA) {
      const c = Math.cos(a), s = Math.sin(a), px = -s, pz = c;
      const mid = (IR + HR) / 2, len = HR - IR;
      for (const side of [-1, 1]) {
        tun.push(box(len, DH, 0.4, mid * c + px * side * DW, PY + DH / 2, mid * s + pz * side * DW, -a));
        const x0 = cx + IR * c + px * side * DW, z0 = cz + IR * s + pz * side * DW, x1 = cx + HR * c + px * side * DW, z1 = cz + HR * s + pz * side * DW;
        col.addSeg(x0, z0, x1, z1, SOLID | OPAQUE);
      }
      tun.push(box(len, 0.3, DW * 2 + 0.4, mid * c, PY + DH + 0.15, mid * s, -a));
      frame.push(box(0.5, 0.5, DW * 2 + 1.4, (HR + 0.1) * c, PY + DH + 0.25, (HR + 0.1) * s, -a));
      for (const side of [-1, 1]) frame.push(box(0.5, DH, 0.5, (HR + 0.1) * c + px * side * (DW + 0.45), PY + DH / 2, (HR + 0.1) * s + pz * side * (DW + 0.45), -a));
    }
    g.add(mesh(merge(tun), Mt.plaster));
    g.add(mesh(merge(frame), Mt.goldDim));
    // inner wall and ceiling rising to the dome
    const inw = [];
    for (const [a0, a1] of arcs) inw.push(ringBand(IR, PY, IR, PY + 6, 40, { a0: a0 - gapA(HR) + gapA(IR), a1: a1 + gapA(HR) - gapA(IR), flip: true, uvScale: 3 }));
    for (const a of doorA) inw.push(ringBand(IR, PY + DH, IR, PY + 6, 4, { a0: a - gapA(IR), a1: a + gapA(IR), flip: true }));
    g.add(mesh(merge(inw), Mt.plaster));
    const ceil = [ringBand(IR, PY + 6, rG, PY + 10.6, 128, { flip: true, uvScale: 4 }), ringBand(rG, PY + 10.6, 10.6, PY + 14.2, 96, { flip: true })];
    g.add(mesh(merge(ceil), Mt.plaster, { cast: false }));
    const idome = []; for (let i = 0; i <= 16; i++) { const p = (i / 16) * (Math.PI / 2); idome.push([10.6 * Math.cos(p) + 0.01, PY + 14.2 + 9.4 * Math.sin(p)]); }
    const idg = lathe(idome.reverse(), 64); g.add(mesh(idg, new THREE.MeshStandardMaterial({ color: 0xc8963c, metalness: 0.8, roughness: 0.45, side: THREE.DoubleSide }), { cast: false }));
    const segAt = (r, a0, a1, n) => { for (let k = 0; k < n; k++) { const t0 = a0 + ((a1 - a0) * k) / n, t1 = a0 + ((a1 - a0) * (k + 1)) / n; col.addSeg(cx + r * Math.cos(t0), cz + r * Math.sin(t0), cx + r * Math.cos(t1), cz + r * Math.sin(t1), SOLID | OPAQUE); } };
    for (const [a0, a1] of arcs) { segAt(HR, a0, a1, 24); segAt(IR, a0 - gapA(HR) + gapA(IR), a1 + gapA(HR) - gapA(IR), 20); }
    // a ring of columns carrying the saucer
    const cg = [];
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2 + Math.PI / 16; const x = rG * Math.cos(a), z = rG * Math.sin(a); cg.push(cyl(0.6, 0.6, 9.4, 16, x, PY + 4.7, z)); col.addCircle(cx + x, cz + z, 0.7, SOLID); }
    g.add(mesh(merge(cg), Mt.marble));

    // gold statue of Luang Pu Sodh, ~1.5x life size, on a pedestal
    const ped = merge([cyl(2.6, 2.9, 1.5, 32, 0, PY + 0.75, 0), cyl(2.2, 2.4, 0.3, 32, 0, PY + 1.65, 0)]);
    g.add(mesh(ped, Mt.marble));
    const st = seatedFigure('monk', { base: false }); st.scale(1.55, 1.55, 1.55); st.translate(0, PY + 1.8, 0);
    g.add(mesh(st, Mt.gold)); // seated figures face +z: the statue looks out of the south door
    col.addCircle(cx, cz, 2.9, SOLID);
    // offering table with incense urn and candles in front (south)
    g.add(mesh(box(2.8, 0.8, 1.0, 0, PY + 0.4, 4.4), Mt.red));
    const urn = incenseUrn(); urn.translate(0, PY + 0.8, 4.4);
    g.add(mesh(urn, Mt.goldDim));
    const sticks = []; for (const s of [-1, 1]) { const c = candleStick(0.45); c.translate(s * 1.0, PY + 0.8, 4.4); sticks.push(c); }
    g.add(mesh(merge(sticks), Mt.goldDim));
    col.addCircle(cx, cz + 4.4, 1.2, SOLID);
    items.incense = v3(cx, PY + 1.0, cz + 4.4);
    ctx.mongkolCandles = [v3(cx - 1.0, PY + 1.3, cz + 4.4), v3(cx + 1.0, PY + 1.3, cz + 4.4)];
    // cushions in rings, with aisles to the four doors
    const cush = []; const cr = rng(3);
    for (let ring = 0; ring < 7; ring++) {
      const rr = 7 + ring * 2.6, n = Math.floor((Math.PI * 2 * rr) / 1.5);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + ring * 0.2;
        if (doorA.some((d) => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))) * rr < 2.2)) continue;
        cush.push([rr * Math.cos(a), rr * Math.sin(a), cr()]);
      }
    }
    const cgm = new THREE.BoxGeometry(0.7, 0.1, 0.7); cgm.translate(0, PY + 0.05, 0);
    const cm = new THREE.InstancedMesh(cgm, Mt.cloth, cush.length); const m4 = new THREE.Matrix4();
    cush.forEach(([x, z, rr], i) => { m4.makeRotationY(rr); m4.setPosition(x + cx, 0, z + cz); cm.setMatrixAt(i, m4); });
    cm.computeBoundingSphere(); scene.add(cm);

    // ---- interior detail: floor inlays and carpet aisles, lit wall panels, downlights on the
    //      sloping ceiling, a cove of light round the inner dome, chandeliers, flowers, candelabra ----
    {
      const goldIn = [];
      for (const r of [5.6, 24.6, 42.6]) goldIn.push(ringBand(r + 0.09, PY + 0.012, r - 0.09, PY + 0.012, 160));
      const aisles = [];
      for (const a of doorA) { const c = Math.cos(a), s = Math.sin(a), mid = (IR + 6) / 2; aisles.push(box(IR - 6, 0.02, 2.6, mid * c, PY + 0.01, mid * s, -a)); for (const sd of [-1, 1]) goldIn.push(box(IR - 6, 0.025, 0.08, mid * c - s * sd * 1.3, PY + 0.013, mid * s + c * sd * 1.3, -a)); }
      g.add(mesh(merge(aisles), new THREE.MeshStandardMaterial({ color: 0x7c1d18, roughness: 0.95 }), { cast: false }));
      // frosted light panels round the inner wall, between the doors
      const pan = [], pfr = [];
      for (let k = 0; k < 40; k++) {
        const a = (k / 40) * Math.PI * 2 + Math.PI / 40;
        if (doorA.some((d) => Math.abs(Math.atan2(Math.sin(a - d), Math.cos(a - d))) < 0.12)) continue;
        const r = IR - 0.12, x = r * Math.cos(a), z = r * Math.sin(a), ry = -a + Math.PI / 2;
        pan.push(box(2.2, 3.4, 0.05, x, PY + 3.0, z, ry));
        pfr.push(box(2.44, 0.1, 0.1, x, PY + 4.75, z, ry), box(2.44, 0.1, 0.1, x, PY + 1.25, z, ry));
      }
      g.add(mesh(merge(pan), lampMaterial(0xfff0d8, 0.55), { cast: false }));
      goldIn.push(...pfr);
      // downlights on the two slopes of the ceiling
      const dl = [];
      const yAt = (r) => (r > rG ? PY + 6 + ((IR - r) / (IR - rG)) * 4.6 : PY + 10.6 + ((rG - r) / (rG - 10.6)) * 3.6);
      for (const r of [40, 35, 31, 23, 17, 13]) { const n = Math.round((Math.PI * 2 * r) / 3.6); for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2; dl.push([r * Math.cos(a), yAt(r) - 0.06, r * Math.sin(a), 0]); } }
      const dlm = instances(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10), lampMaterial(0xfff2d8, 1.4), dl); g.add(dlm);
      // a cove of light round the foot of the inner dome
      const cove = new THREE.TorusGeometry(10.3, 0.12, 6, 96); cove.rotateX(Math.PI / 2); cove.translate(0, PY + 14.05, 0);
      g.add(mesh(cove, lampMaterial(0xffe2b0, 1.8), { cast: false }));
      // chandeliers: a ring of eight between the column ring and the dome, a great one over the statue
      const chA = chandelier(1.3, 2.6, 3), cf = [], cgl = [];
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2 + Math.PI / 8, r = 19; cf.push(chA.frame.clone().translate(r * Math.cos(a), yAt(r), r * Math.sin(a))); cgl.push(chA.glow.clone().translate(r * Math.cos(a), yAt(r), r * Math.sin(a))); }
      const chB = chandelier(2.8, 5.0, 3); cf.push(chB.frame.clone().translate(0, PY + 22.5, 0)); cgl.push(chB.glow.clone().translate(0, PY + 22.5, 0));
      goldIn.push(cyl(0.03, 0.03, 1.2, 4, 0, PY + 23.1, 0));
      g.add(mesh(merge(cf), Mt.goldDim, { cast: false })); g.add(mesh(merge(cgl), lampMaterial(0xffd9a0, 1.8), { cast: false }));
      // flowers round the pedestal and four tall candelabra
      const V = flowerVase(0.5), vs = [], fw = [], fy = [];
      for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2 + 0.08; if (Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.3) continue; const x = 3.15 * Math.cos(a), z = 3.15 * Math.sin(a); vs.push(V.vase.clone().translate(x, PY, z)); (k % 2 ? fw : fy).push(V.flowers.clone().translate(x, PY, z)); }
      const C = candelabrum(1.9), cfr = [], cca = [], cfl = [];
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2 + Math.PI / 4, x = 4.2 * Math.cos(a), z = 4.2 * Math.sin(a); cfr.push(C.frame.clone().translate(x, PY, z)); cca.push(C.candle.clone().translate(x, PY, z)); cfl.push(C.flame.clone().translate(x, PY, z)); col.addCircle(cx + x, cz + z, 0.3, SOLID); }
      g.add(mesh(merge([...vs, ...cfr]), Mt.goldDim));
      g.add(mesh(merge(fw), new THREE.MeshStandardMaterial({ color: 0xf6f0de, roughness: 0.8 }))); g.add(mesh(merge(fy), new THREE.MeshStandardMaterial({ color: 0xf0b21e, roughness: 0.8 })));
      g.add(mesh(merge(cca), Mt.cloth)); g.add(mesh(merge(cfl), lampMaterial(0xffa040, 3), { cast: false }));
      g.add(mesh(merge(goldIn), Mt.goldDim, { cast: false }));
      (ctx.interiorZones ||= []).push({ name: 'mongkol', x: cx, z: cz, r: IR, y: PY, lights: [
        { x: cx, y: PY + 13, z: cz, color: 0xffd7a0, power: 1.5, range: 46 },
        { x: cx, y: PY + 7, z: cz + 22, color: 0xffd0a0, power: 0.9, range: 30 },
      ] });
    }
    scene.add(g);
    col.addFloor(cx - R, cz - R, cx + R, cz + R, (x, z) => {
      const r = Math.hypot(x - cx, z - cz);
      if (r > R) return null;
      if (r > R - 3.6) return ((R - r) / 3.6) * PY;
      return PY;
    });
    ctx.mongkol = { x: cx, z: cz, R, PY, HR };
  }

  buildKhunYay(ctx, Mt, items, lights);
  buildUbosot(ctx, Mt, items, lights);

  // ======================= Dining hall of Khun Yay (dining.js) =======================
  buildDining(ctx, Mt);

  // ======================= the steel halls west of the WDC (sheds.js) =======================
  buildSheds(ctx, Mt);

  // ======================= Centennial building & 60-year hall (exteriors) =======================
  buildCentennial(ctx);
  {
    const P = ccw(L.sixty.o);
    scene.add(mesh(merge([walls(P, 0, 16, { uvScale: 12 }), cap(P, 16, { uvScale: 10 })]), Mt.plasterTex));
  }

  // ======================= signboards along the routes =======================
  const signs = [
    { x: 652, z: 1560, ry: 0, lines: ['หอฉันคุณยายอาจารย์ฯ'], sub: 'Dining Hall of Khun Yay', arrow: null, plaque: 'temple' },
    { x: 1325, z: 1290, ry: -Math.PI / 2, lines: ['อุโบสถ'], sub: 'Ordination Hall (Ubosot)', arrow: 'right', plaque: 'ubosot' },
    { x: 1170, z: 1300, ry: 0, lines: ['มหาวิหารคุณยายอาจารย์ฯ'], sub: 'Memorial Hall of Khun Yay', arrow: 'up', plaque: 'khunyay' },
    { x: 610, z: 1555, ry: Math.PI / 2, lines: ['มหาวิหารพระมงคลเทพมุนี', 'สภาธรรมกายสากล'], sub: 'Memorial Hall · World Dhammakaya Centre', arrow: 'left' },
    { x: 60, z: 1565, ry: 0, lines: ['มหาวิหารพระมงคลเทพมุนี'], sub: 'Phramongkolthepmuni Memorial Hall', arrow: 'up', plaque: 'mongkol' },
    { x: 30, z: 1305, ry: 0, lines: ['สภาธรรมกายสากล'], sub: 'World Dhammakaya Centre', arrow: 'up', plaque: 'wdc' },
    { x: 30, z: 640, ry: 0, lines: ['มหาธรรมกายเจดีย์'], sub: 'Maha Dhammakaya Cetiya', arrow: 'up', plaque: 'cetiya' },
    { x: -40, z: 500, ry: 0, lines: ['ลานธรรม', 'มหารัตนวิหารคด'], sub: 'Meditation Plaza · Grand Amphitheatre', arrow: null, plaque: 'ring' },
    { x: 727, z: 1523.5, ry: 0, lines: ['หอฉันคุณยายอาจารย์ฯ'], sub: 'Dining Hall of Khun Yay', arrow: null, plaque: 'dining' },
    { x: 900, z: 1538, ry: 0, lines: ['อาคาร ๑๐๐ ปี คุณยายอาจารย์ฯ'], sub: 'Master Nun Chandra Centennial Building', arrow: 'up', plaque: 'centennial' },
  ];
  ctx.signs = signs;
  for (const s of signs) {
    const { tex, aspect } = makeSign(s.lines, { arrow: s.arrow, sub: s.sub });
    const w = 3.4, h = w / aspect;
    const sm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.02 });
    const grp = new THREE.Group();
    const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sm); face.position.set(0, 2.3, 0.06);
    const back = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.1), Mt.goldDim); back.position.set(0, 2.3, 0);
    const posts = new THREE.Mesh(merge([box(0.12, 2.3, 0.12, -w / 2 + 0.2, 1.15, 0), box(0.12, 2.3, 0.12, w / 2 - 0.2, 1.15, 0)]), Mt.dark);
    grp.add(face, back, posts); face.castShadow = back.castShadow = true;
    grp.position.set(s.x, 0, s.z); grp.rotation.y = s.ry;
    scene.add(grp);
    col.addSeg(s.x - Math.cos(s.ry) * w / 2, s.z + Math.sin(s.ry) * w / 2, s.x + Math.cos(s.ry) * w / 2, s.z - Math.sin(s.ry) * w / 2, SOLID);
  }

  buildPlaza(ctx, Mt);
  ctx.items = items;
  ctx.hallLights = lights;
}
