// The temple's landmark halls, each placed on its real OpenStreetMap footprint:
//   สภาธรรมกายสากล (World Dhammakaya Centre / Great Sapha Dhammakaya Hall) – two-storey assembly hall
//   มหาวิหารพระมงคลเทพมุนี – saucer-domed memorial hall on a circular meditation platform,
//                               with the gold statue of Phramongkolthepmuni (Luang Pu Sodh)
//   มหาวิหารคุณยายอาจารย์ฯ – gold-tinted glass pyramid (29 m) on an island
//   อุโบสถ – the ordination hall, Thai roof, sema boundary stones
//   หอฉันคุณยายอาจารย์ฯ – dining hall,  อาคาร 100 ปีคุณยายอาจารย์ฯ – round centennial building
import * as THREE from 'three';
import { walls, cap, merge, mesh, box, cyl, ringBand, lathe, ccw } from './geom.js';
import { seatedFigure, incenseUrn, candleStick, semaStone } from './figures.js';
import { SOLID, OPAQUE } from '../collision.js';
import { pointInPoly, polyBounds, rng } from '../util.js';
import { makeSign, canvas } from '../textures.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function makeMaterials(T) {
  return {
    plaster: new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.85 }),
    plasterTex: new THREE.MeshStandardMaterial({ map: T.wall, color: 0xe6e0d4, roughness: 0.85 }),
    concrete: new THREE.MeshStandardMaterial({ map: T.concrete, color: 0xc4c0b6, roughness: 0.85 }),
    floor: new THREE.MeshStandardMaterial({ map: T.concrete, normalMap: T.concreteN, color: 0xb9b6ae, roughness: 0.45 }),
    marble: new THREE.MeshStandardMaterial({ map: T.marble, color: 0xf0ede6, roughness: 0.35 }),
    gold: new THREE.MeshStandardMaterial({ map: T.gold, color: 0xffd27a, metalness: 1, roughness: 0.28, envMapIntensity: 1.6 }),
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

// Thai gable roof with chofa finials and bai raka along the bargeboards.
// Built along local u (axis) / v (across) then mapped to world.
function thaiGable({ u0, u1, vc, W, yE, H, axis = 'x', over = 2, goldParts, roofParts }) {
  const map = (u, y, v) => (axis === 'x' ? [u, y, v] : [v, y, u]);
  const hw = W / 2 + over, ye = yE - over * (H / (W / 2));
  const ua = u0 - 1.2, ub = u1 + 1.2;
  const quad = (A, B, C, D) => {
    const g = new THREE.BufferGeometry();
    const P = [A, B, C, A, C, D].map((p) => map(...p)).flat();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    const len = Math.hypot(B[0] - A[0], B[2] - A[2]) || Math.hypot(B[0] - A[0], B[1] - A[1]);
    const sl = Math.hypot(D[1] - A[1], D[2] - A[2], D[0] - A[0]);
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, len / 3, 0, len / 3, sl / 3, 0, 0, len / 3, sl / 3, 0, sl / 3], 2));
    g.computeVertexNormals();
    return g;
  };
  roofParts.push(quad([ua, ye, vc - hw], [ub, ye, vc - hw], [ub, yE + H, vc], [ua, yE + H, vc]));
  roofParts.push(quad([ub, ye, vc + hw], [ua, ye, vc + hw], [ua, yE + H, vc], [ub, yE + H, vc]));
  // pediments (gold) at both ends, set back slightly
  for (const [ue, s] of [[u0 - 0.4, -1], [u1 + 0.4, 1]]) {
    const g = new THREE.BufferGeometry();
    const P = [[ue, yE, vc - W / 2], [ue, yE, vc + W / 2], [ue, yE + H - 0.3, vc]].map((p) => map(...p)).flat();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0.5, 1], 2));
    g.computeVertexNormals();
    goldParts.push(g);
    // bargeboards + bai raka teeth
    const uEdge = s < 0 ? ua : ub;
    for (const side of [-1, 1]) {
      const A = v3(...map(uEdge, ye, vc + side * hw)), B = v3(...map(uEdge, yE + H, vc));
      const len = A.distanceTo(B);
      const board = new THREE.BoxGeometry(0.35, 0.5, len);
      const mid = A.clone().add(B).multiplyScalar(0.5);
      const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), B.clone().sub(A).normalize());
      board.applyQuaternion(q); board.translate(mid.x, mid.y + 0.2, mid.z);
      goldParts.push(board);
      const n = Math.floor(len / 0.9);
      for (let k = 1; k < n; k++) {
        const p = A.clone().lerp(B, k / n);
        const t = new THREE.ConeGeometry(0.12, 0.7, 3);
        t.rotateZ(side * (axis === 'x' ? 0.5 : 0)); t.rotateX(axis === 'z' ? side * -0.5 : 0);
        t.translate(p.x, p.y + 0.65, p.z);
        goldParts.push(t);
      }
      // hang hong (curl) at the eave end
      const curl = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([v3(0, 0, 0), v3(0, 0.5, side * 0.3), v3(0, 0.9, side * 0.1), v3(0, 0.8, side * -0.15)].map((p) => v3(...map(p.x, p.y, p.z)).add(A))), 8, 0.09, 5, false);
      goldParts.push(curl);
    }
    // chofa at the ridge end: sweeping horn
    const R = v3(...map(uEdge, yE + H, vc));
    const pts = [v3(0, 0, 0), v3(s * 0.35, 0.9, 0), v3(s * 1.0, 1.9, 0), v3(s * 1.7, 2.3, 0), v3(s * 2.2, 2.0, 0)].map((p) => v3(...map(p.x, p.y, p.z)).add(R));
    goldParts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.16, 6, false));
  }
  // ridge cap
  const rc = new THREE.BoxGeometry(axis === 'x' ? ub - ua : 0.5, 0.4, axis === 'x' ? 0.5 : ub - ua);
  const [rx, ry, rz] = map((ua + ub) / 2, yE + H + 0.1, vc);
  rc.translate(rx, ry, rz); goldParts.push(rc);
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
    col.addPoly([[sx - 35, sz - 8], [sx + 35, sz - 8], [sx + 35, sz + 8], [sx - 4, sz + 8], [sx - 4, sz + 10.7], [sx + 4, sz + 10.7], [sx + 4, sz + 8]].reverse(), SOLID);
    col.addSeg(sx - 35, sz + 8, sx - 4, sz + 8, SOLID);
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
  }

  // ======================= Phramongkolthepmuni Memorial Hall =======================
  {
    const [cx, cz] = L.mongkol.c, R = L.mongkol.r;
    const g = new THREE.Group(); g.position.set(cx, 0, cz);
    const PY = 1.2;
    // circular meditation platform with steps
    const steps = [];
    for (let i = 0; i < 3; i++) {
      const r = R - i * 1.2, y = i * 0.4;
      steps.push(ringBand(r, y, r, y + 0.4, 160, { uvScale: 2 }), ringBand(r, y + 0.4, r - 1.2, y + 0.4, 160, { uvScale: 2 }));
    }
    steps.push(ringBand(R - 3.6, PY, 0.5, PY, 160, { uvScale: 4 }));
    g.add(mesh(merge(steps), Mt.floor, { cast: false }));
    // the hall drum: glass between gold mullions, 4 doors
    const DR = 20, DH = 7.5;
    const drum = [], mull = [];
    const nSeg = 32;
    for (let i = 0; i < nSeg; i++) {
      const a0 = (i / nSeg) * Math.PI * 2, a1 = ((i + 1) / nSeg) * Math.PI * 2, am = (a0 + a1) / 2;
      const isDoor = [0, 8, 16, 24].includes(i);
      mull.push(box(0.35, DH - PY, 0.35, DR * Math.cos(a0), PY + (DH - PY) / 2, DR * Math.sin(a0)));
      if (isDoor) continue;
      const pa = [DR * Math.cos(a0), DR * Math.sin(a0)], pb = [DR * Math.cos(a1), DR * Math.sin(a1)];
      drum.push(box(Math.hypot(pb[0] - pa[0], pb[1] - pa[1]), DH - PY, 0.12, DR * Math.cos(am), PY + (DH - PY) / 2, DR * Math.sin(am), -(am + Math.PI / 2)));
      col.addSeg(cx + pa[0], cz + pa[1], cx + pb[0], cz + pb[1], SOLID);
    }
    g.add(mesh(merge(drum), Mt.glass, { cast: false }));
    g.add(mesh(merge(mull), Mt.goldDim));
    // the flying-saucer roof
    const prof = [[20, DH], [27, DH + 0.3], [28.6, DH + 0.7], [28.4, DH + 1.2], [25, DH + 2.6], [20, DH + 4.4], [15, DH + 6.6], [10, DH + 8.8], [5, DH + 10.4], [0.01, DH + 11]];
    const roofG = lathe(prof, 96, { uvScale: 2 });
    g.add(mesh(roofG, Mt.gold));
    const under = ringBand(28.6, DH + 0.7, 0.01, DH + 0.05, 96, { flip: true });
    g.add(mesh(under, Mt.plaster, { cast: false }));
    // gold statue of Luang Pu Sodh, ~1.5x life size, on a pedestal
    const ped = merge([cyl(2.6, 2.9, 1.5, 32, 0, PY + 0.75, 0), cyl(2.2, 2.4, 0.3, 32, 0, PY + 1.65, 0)]);
    g.add(mesh(ped, Mt.marble));
    const st = seatedFigure('monk', { base: false }); st.scale(1.55, 1.55, 1.55); st.translate(0, PY + 1.8, 0);
    const stm = mesh(st, Mt.gold); // seated figures face +z: the statue looks out of the south door
    g.add(stm);
    col.addCircle(cx, cz, 2.9, SOLID);
    // offering table with incense urn and candles in front (south)
    const tbl = box(2.8, 0.8, 1.0, 0, PY + 0.4, 4.4);
    g.add(mesh(tbl, Mt.red));
    const urn = incenseUrn(); urn.translate(0, PY + 0.8, 4.4);
    g.add(mesh(urn, Mt.goldDim));
    const sticks = []; for (const s of [-1, 1]) { const c = candleStick(0.45); c.translate(s * 1.0, PY + 0.8, 4.4); sticks.push(c); }
    g.add(mesh(merge(sticks), Mt.goldDim));
    col.addCircle(cx, cz + 4.4, 1.2, SOLID);
    items.incense = v3(cx, PY + 1.0, cz + 4.4);
    ctx.mongkolCandles = [v3(cx - 1.0, PY + 1.3, cz + 4.4), v3(cx + 1.0, PY + 1.3, cz + 4.4)];
    // cushions in rings
    const cush = []; const cr = rng(3);
    for (let ring = 0; ring < 4; ring++) {
      const rr = 7 + ring * 2.6, n = Math.floor((Math.PI * 2 * rr) / 1.5);
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + ring * 0.2; if (Math.sin(a) > 0.97) continue; /* aisle to the south door */ cush.push([rr * Math.cos(a), rr * Math.sin(a), cr()]); }
    }
    const cg = new THREE.BoxGeometry(0.7, 0.1, 0.7); cg.translate(0, PY + 0.05, 0);
    const cm = new THREE.InstancedMesh(cg, Mt.cloth, cush.length); const m4 = new THREE.Matrix4();
    cush.forEach(([x, z, rr], i) => { m4.makeRotationY(rr); m4.setPosition(x + cx, 0, z + cz); cm.setMatrixAt(i, m4); });
    cm.computeBoundingSphere(); scene.add(cm);
    scene.add(g);
    col.addFloor(cx - R, cz - R, cx + R, cz + R, (x, z) => {
      const r = Math.hypot(x - cx, z - cz);
      if (r > R) return null;
      if (r > R - 3.6) return ((R - r) / 3.6) * PY;
      return PY;
    });
    ctx.mongkol = { x: cx, z: cz, R, PY };
  }

  // ======================= Khun Yay memorial hall (gold glass pyramid) =======================
  {
    const P = ccw(L.khunyay.o);
    const [cx, cz] = L.khunyay.c;
    const H = 29, PY = 0.6;
    // podium
    scene.add(mesh(merge([cap(P, PY, { uvScale: 4 }), walls(P, 0, PY, { uvScale: 2 })]), Mt.marble, { cast: false }));
    col.addPoly(P, SOLID | OPAQUE);
    // glass texture: gold mullion grid with tinted panes
    const gc = canvas(256, 256), gx = gc.getContext('2d');
    gx.fillStyle = 'rgba(214,160,60,0.55)'; gx.fillRect(0, 0, 256, 256);
    gx.strokeStyle = 'rgba(255,215,120,1)'; gx.lineWidth = 10; gx.strokeRect(0, 0, 256, 256);
    gx.lineWidth = 4; gx.beginPath(); gx.moveTo(128, 0); gx.lineTo(128, 256); gx.moveTo(0, 128); gx.lineTo(256, 128); gx.stroke();
    const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace; gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.anisotropy = 8;
    const glassMat = new THREE.MeshStandardMaterial({ map: gt, color: 0xffffff, metalness: 0.85, roughness: 0.12, transparent: true, opacity: 0.8, envMapIntensity: 2.2, side: THREE.DoubleSide, depthWrite: false, emissive: 0x3a2405, emissiveIntensity: 0.25 });
    const pos = [], uv = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b2 = P[(i + 1) % P.length];
      const len = Math.hypot(b2[0] - a[0], b2[1] - a[1]);
      pos.push(a[0], PY, a[1], b2[0], PY, b2[1], cx, H, cz);
      const sl = Math.hypot(H, Math.hypot((a[0] + b2[0]) / 2 - cx, (a[1] + b2[1]) / 2 - cz));
      uv.push(0, 0, len / 3, 0, len / 6, sl / 3);
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    pg.computeVertexNormals();
    const pyr = new THREE.Mesh(pg, glassMat); pyr.renderOrder = 2;
    scene.add(pyr);
    // edges of the pyramid in gold
    const edges = [];
    for (const p of P) {
      const A = v3(p[0], PY, p[1]), B = v3(cx, H, cz), len = A.distanceTo(B);
      const e = new THREE.BoxGeometry(0.35, 0.35, len);
      e.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), B.clone().sub(A).normalize()));
      const m = A.clone().add(B).multiplyScalar(0.5); e.translate(m.x, m.y, m.z); edges.push(e);
    }
    scene.add(mesh(merge(edges), Mt.gold));
    // inside: upper floor with the golden image of Khun Yay, softly lit
    const inner = P.map(([x, z]) => [cx + (x - cx) * 0.45, cz + (z - cz) * 0.45]);
    scene.add(mesh(merge([cap(inner, 9, { uvScale: 4 }), walls(inner, PY, 9, { uvScale: 4 })]), Mt.marble));
    const ky = seatedFigure('nun'); ky.scale(2.2, 2.2, 2.2); ky.translate(cx, 9, cz);
    scene.add(mesh(ky, Mt.gold));
    lights.push({ x: cx, y: 13, z: cz, color: 0xffb860, power: 2.2, range: 26, kind: 'inside' });
    // lotus offering on the island in front of the south door
    items.lotus = v3(cx + 6, PY + 0.95, cz + 30);
    const tbl = box(2.4, 0.9, 1.0, cx + 6, 0.45, cz + 30);
    scene.add(mesh(tbl, Mt.red));
    col.addCircle(cx + 6, cz + 30, 1.1, SOLID);
    ctx.khunyay = { x: cx, z: cz };
  }

  // ======================= Ubosot (ordination hall) =======================
  {
    const P = ccw(L.ubosot.o);
    const b = polyBounds(P);
    const PY = 1.4;
    // platform
    scene.add(mesh(merge([cap(P, PY, { uvScale: 3 }), walls(P, 0, PY, { uvScale: 2 })]), Mt.marble, { cast: false }));
    // porch stairs on the west side
    const porch = { x0: b.x0 - 4.5, x1: b.x0 + 0.5, z0: 1243.5, z1: 1251.5 };
    const st = [];
    for (let i = 0; i < 6; i++) st.push(box(0.75, PY * (i + 1) / 6, porch.z1 - porch.z0, porch.x0 + 0.375 + i * 0.75, PY * (i + 1) / 12, (porch.z0 + porch.z1) / 2));
    scene.add(mesh(merge(st), Mt.marble, { cast: false }));
    // platform edge is solid except the stair
    for (let i = 0; i < P.length; i++) {
      const a = P[i], c = P[(i + 1) % P.length];
      const westEdge = Math.abs(a[0] - b.x0) < 0.6 && Math.abs(c[0] - b.x0) < 0.6;
      if (westEdge) {
        const zs = [a[1], c[1]].sort((p, q) => p - q);
        if (zs[0] < porch.z0) col.addSeg(b.x0, zs[0], b.x0, porch.z0, SOLID);
        if (zs[1] > porch.z1) col.addSeg(b.x0, porch.z1, b.x0, zs[1], SOLID);
      } else col.addSeg(a[0], a[1], c[0], c[1], SOLID);
    }
    col.addSeg(porch.x0, porch.z0, b.x0, porch.z0, SOLID); col.addSeg(porch.x0, porch.z1, b.x0, porch.z1, SOLID);
    // walls of the hall (inset for a veranda), door in the west wall
    const H = { x0: 1360, x1: 1406.5, z0: 1238.2, z1: 1259 };
    const WY = PY + 8.2;
    const wp = [];
    const door = [1245.6, 1251.4];
    const segs = [[H.x0, H.z0, H.x1, H.z0], [H.x1, H.z0, H.x1, H.z1], [H.x1, H.z1, H.x0, H.z1], [H.x0, H.z1, H.x0, door[1]], [H.x0, door[0], H.x0, H.z0]];
    for (const s of segs) { wp.push(pieceGeo(s, PY, WY, 0.6)); col.addSeg(s[0], s[1], s[2], s[3], SOLID | OPAQUE); }
    wp.push(box(0.6, WY - PY - 5, door[1] - door[0], H.x0, PY + 5 + (WY - PY - 5) / 2, (door[0] + door[1]) / 2));
    scene.add(mesh(merge(wp.filter(Boolean)), Mt.plaster));
    // tall dark windows (shutters) on the long walls
    const win = [];
    for (let x = H.x0 + 4; x < H.x1 - 2; x += 5) for (const z of [H.z0 - 0.33, H.z1 + 0.33]) win.push(box(1.6, 3.6, 0.1, x, PY + 3.4, z));
    scene.add(mesh(merge(win), Mt.wood, { cast: false }));
    // veranda columns
    const colsG = [];
    const addCol = (x, z) => { colsG.push(box(0.8, WY - PY + 0.6, 0.8, x, PY + (WY - PY + 0.6) / 2, z)); colsG.push(box(1.1, 0.5, 1.1, x, WY + 0.3, z)); col.addCircle(x, z, 0.5, SOLID); };
    for (let x = H.x0; x <= H.x1 + 0.1; x += (H.x1 - H.x0) / 8) { addCol(x, b.z0 + 6.6); addCol(x, b.z1 - 6.3); }
    scene.add(mesh(merge(colsG.filter((g, i) => i % 2 === 0)), Mt.plaster));
    scene.add(mesh(merge(colsG.filter((g, i) => i % 2 === 1)), Mt.goldDim));
    // roofs: main gable along x, cross gable along z, lower tiers at the ends
    const goldParts = [], roofParts = [];
    thaiGable({ u0: H.x0 + 3, u1: H.x1 - 3, vc: (H.z0 + H.z1) / 2, W: 27, yE: WY + 0.6, H: 11, axis: 'x', over: 1.5, goldParts, roofParts });
    thaiGable({ u0: H.x0 - 4, u1: H.x0 + 3, vc: (H.z0 + H.z1) / 2, W: 22, yE: WY - 0.6, H: 8.5, axis: 'x', over: 1.2, goldParts, roofParts });
    thaiGable({ u0: H.x1 - 3, u1: H.x1 + 3, vc: (H.z0 + H.z1) / 2, W: 22, yE: WY - 0.6, H: 8.5, axis: 'x', over: 1.2, goldParts, roofParts });
    thaiGable({ u0: b.z0 + 0.5, u1: b.z1 - 0.5, vc: (1370 + 1391) / 2, W: 20, yE: WY + 0.2, H: 9.5, axis: 'z', over: 1.2, goldParts, roofParts });
    scene.add(mesh(merge(roofParts), Mt.roof));
    scene.add(mesh(merge(goldParts), Mt.gold));
    // interior: principal Buddha image at the east end, facing the door
    const by = seatedFigure('buddha'); by.scale(3.0, 3.0, 3.0); by.rotateY(-Math.PI / 2); by.translate(H.x1 - 4.5, PY + 1.6, (H.z0 + H.z1) / 2);
    scene.add(mesh(by, Mt.gold));
    scene.add(mesh(merge([box(5, 1.6, 6, H.x1 - 4.5, PY + 0.8, (H.z0 + H.z1) / 2), box(2.2, 0.9, 1.0, H.x1 - 9.5, PY + 0.45, (H.z0 + H.z1) / 2)]), Mt.red));
    col.addCircle(H.x1 - 4.5, (H.z0 + H.z1) / 2, 3.2, SOLID); col.addCircle(H.x1 - 9.5, (H.z0 + H.z1) / 2, 1.0, SOLID);
    items.water = v3(H.x1 - 9.5, PY + 0.92, (H.z0 + H.z1) / 2);
    lights.push({ x: H.x1 - 7, y: PY + 3, z: (H.z0 + H.z1) / 2, color: 0xffa040, power: 1.4, range: 18, kind: 'inside' });
    ctx.ubosotCandles = [v3(H.x1 - 9.5, PY + 1.1, (H.z0 + H.z1) / 2 - 0.7), v3(H.x1 - 9.5, PY + 1.1, (H.z0 + H.z1) / 2 + 0.7)];
    // floor
    col.addFloor(porch.x0, b.z0, b.x1, b.z1, (x, z) => {
      if (x >= porch.x0 && x < b.x0 + 0.2 && z > porch.z0 && z < porch.z1) return ((x - porch.x0) / (b.x0 + 0.2 - porch.x0)) * PY;
      return pointInPoly(x, z, P) ? PY : null;
    });
    // eight sema boundary stones
    const sg = [];
    const cxu = (b.x0 + b.x1) / 2, czu = (b.z0 + b.z1) / 2, ex = (b.x1 - b.x0) / 2 + 5, ez = (b.z1 - b.z0) / 2 + 5;
    for (const [dx, dz] of [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0.45]]) {
      const s = semaStone(); s.rotateY(Math.atan2(dx, dz)); s.translate(cxu + dx * ex, 0, czu + dz * ez); sg.push(s);
      col.addCircle(cxu + dx * ex, czu + dz * ez, 0.5, SOLID);
    }
    scene.add(mesh(merge(sg), new THREE.MeshStandardMaterial({ color: 0xa79a84, roughness: 0.8 })));
    ctx.ubosot = { x: (H.x0 + H.x1) / 2, z: (H.z0 + H.z1) / 2, door: [H.x0, (door[0] + door[1]) / 2] };
  }

  // ======================= Dining hall of Khun Yay =======================
  {
    const P = ccw(L.dining.o);
    const b = polyBounds(P);
    const inside = (x, z) => pointInPoly(x, z, P);
    const FY = 0.35, RY = 8;
    scene.add(mesh(merge([cap(P, FY, { uvScale: 4 }), walls(P, 0, FY, { uvScale: 2 })]), Mt.floor, { cast: false }));
    scene.add(mesh(merge([cap(P, RY, { up: false, uvScale: 8 }), cap(P, RY + 0.8, { uvScale: 8 }), walls(P, RY, RY + 1.6, { uvScale: 6 })]), Mt.plaster));
    // half-height walls with wide openings (open-sided sala)
    const { pieces, doors } = wallPieces(P, 16, 9, 12);
    const wp = [];
    for (const p of pieces) { const g = pieceGeo(p, FY, 1.3, 0.3); if (g) wp.push(g); col.addSeg(p[0], p[1], p[2], p[3], SOLID); }
    scene.add(mesh(merge(wp), Mt.plaster));
    const cp = [];
    for (let x = b.x0 + 5; x < b.x1; x += 10) for (let z = b.z0 + 5; z < b.z1; z += 10) if (inside(x, z) && inside(x + 2, z + 2) && inside(x - 2, z - 2)) cp.push([x, z]);
    const cg = box(0.8, RY - FY, 0.8, 0, FY + (RY - FY) / 2, 0);
    const cols = new THREE.InstancedMesh(cg, Mt.concrete, cp.length); const m4 = new THREE.Matrix4();
    cp.forEach(([x, z], i) => { m4.makeTranslation(x, 0, z); cols.setMatrixAt(i, m4); col.addCircle(x, z, 0.5, SOLID); });
    cols.castShadow = true; cols.computeBoundingSphere(); scene.add(cols);
    col.addFloor(b.x0, b.z0, b.x1, b.z1, (x, z) => (inside(x, z) ? FY : null));
    // monks' raised dais along the west wing + long tables in the round hall
    const dais = box(4, 0.55, 110, 626, FY + 0.27, 1453);
    scene.add(mesh(dais, Mt.wood)); col.addPoly([[624, 1398], [628, 1398], [628, 1508], [624, 1508]], SOLID);
    const tbl = []; const tr = rng(9);
    for (let z = 1415; z < 1505; z += 4.5) for (let x = 672; x < 765; x += 9) if (inside(x - 4, z) && inside(x + 4, z) && Math.hypot(x - 700, z - 1470) > 6) {
      tbl.push(box(7, 0.08, 1.1, x, FY + 0.75, z));
      for (const s of [-1, 1]) for (const dx of [-3, 3]) tbl.push(box(0.06, 0.75, 0.06, x + dx, FY + 0.37, z + s * 0.45));
      col.addPoly([[x - 3.6, z - 0.6], [x + 3.6, z - 0.6], [x + 3.6, z + 0.6], [x - 3.6, z + 0.6]], SOLID);
    }
    scene.add(mesh(merge(tbl), Mt.wood));
    // where you fell asleep: a mat, your bag
    scene.add(mesh(merge([box(0.8, 0.04, 1.9, 700, FY + 0.02, 1471)]), Mt.cloth));
    scene.add(mesh(box(0.35, 0.25, 0.5, 701, FY + 0.13, 1472.6), Mt.red));
    ctx.dining = { x: 715, z: 1460 };
  }

  // ======================= Centennial building & 60-year hall (exteriors) =======================
  {
    const [cx, cz] = L.centennial.c, r = L.centennial.r, H = 26;
    const g = merge([
      ringBand(r, 0, r, H, 72, { uvScale: 12 }),
      ringBand(r + 1.2, H, 0.1, H + 0.2, 72, { uvScale: 12 }),
    ]);
    scene.add(mesh(g, Mt.plasterTex));
    const bands = []; for (let f = 1; f < 6; f++) bands.push(ringBand(r + 0.9, f * 4.3, r + 0.9, f * 4.3 + 0.45, 72), ringBand(r + 0.9, f * 4.3 + 0.45, r, f * 4.3 + 0.45, 72));
    const bg = merge(bands); bg.translate(cx, 0, cz);
    scene.add(mesh(bg, Mt.plaster));
    g.translate(cx, 0, cz);
    const pts = []; for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; pts.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); }
    col.addPoly(pts, SOLID | OPAQUE);
    const P = ccw(L.sixty.o);
    scene.add(mesh(merge([walls(P, 0, 16, { uvScale: 12 }), cap(P, 16, { uvScale: 10 })]), Mt.plasterTex));
  }

  // ======================= signboards along the routes =======================
  const signs = [
    { x: 652, z: 1560, ry: 0, lines: ['หอฉันคุณยายอาจารย์ฯ'], sub: 'Dining Hall of Khun Yay', arrow: null },
    { x: 1325, z: 1290, ry: -Math.PI / 2, lines: ['อุโบสถ'], sub: 'Ordination Hall (Ubosot)', arrow: 'right' },
    { x: 1170, z: 1300, ry: 0, lines: ['มหาวิหารคุณยายอาจารย์ฯ'], sub: 'Memorial Hall of Khun Yay', arrow: 'up' },
    { x: 610, z: 1555, ry: Math.PI / 2, lines: ['มหาวิหารพระมงคลเทพมุนี', 'สภาธรรมกายสากล'], sub: 'Memorial Hall · World Dhammakaya Centre', arrow: 'left' },
    { x: 60, z: 1565, ry: 0, lines: ['มหาวิหารพระมงคลเทพมุนี'], sub: 'Phramongkolthepmuni Memorial Hall', arrow: 'up' },
    { x: 30, z: 1305, ry: 0, lines: ['สภาธรรมกายสากล'], sub: 'World Dhammakaya Centre', arrow: 'up' },
    { x: 30, z: 640, ry: 0, lines: ['มหาธรรมกายเจดีย์'], sub: 'Maha Dhammakaya Cetiya', arrow: 'up' },
    { x: -40, z: 500, ry: 0, lines: ['ลานธรรม', 'มหารัตนวิหารคด'], sub: 'Meditation Plaza · Grand Amphitheatre', arrow: null },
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

  ctx.items = items;
  ctx.hallLights = lights;
}
