// มหาวิหารคุณยายอาจารย์ฯ — the memorial hall of Khun Yay (completed 2003): a 29 m pyramid of
// gold-tinted plate glass in fine horizontal courses, on a white balustraded terrace (the OSM
// outline) ringed by lawn and pond. Museum below, meditation room and a life-size golden image
// above. A golden lotus sculpture stands beside it for ceremonies (photo, 2021).
// Also the golden tiered monument on the hexagonal island between the hall and the ubosot,
// reached by footbridges, on a round platform with a turquoise rim and a ring of blue lights.
import * as THREE from 'three';
import { walls, cap, merge, mesh, box, cyl, ccw } from './geom.js';
import { SOLID, OPAQUE } from '../collision.js';
import { pointInPoly, polyBounds } from '../util.js';
import { canvas } from '../textures.js';
import { ISLAND } from './config.js';
import { balustrade, beam } from './arch.js';
import { seatedFigure } from './figures.js';
import { lampMaterial, instances, chandelier, flowerVase, museumBoard } from './interior.js';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

function glassTexture() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d');
  // 2.4 m square: four courses of 0.6 m, panes 1.2 m wide, staggered
  for (let row = 0; row < 4; row++) for (let k = -1; k < 3; k++) {
    const x = k * 128 + (row % 2) * 64, y = row * 64;
    const l = 0.9 + Math.random() * 0.14;
    const gr = g.createLinearGradient(0, y, 0, y + 64);
    gr.addColorStop(0, `rgb(${250 * l | 0},${214 * l | 0},${162 * l | 0})`);
    gr.addColorStop(1, `rgb(${236 * l | 0},${192 * l | 0},${134 * l | 0})`);
    g.fillStyle = gr; g.fillRect(x, y, 128, 64);
  }
  g.fillStyle = 'rgba(120,80,30,0.75)';
  for (let row = 0; row < 4; row++) { g.fillRect(0, row * 64, S, 3); for (let k = 0; k < 3; k++) g.fillRect(k * 128 + (row % 2) * 64 - 1, row * 64, 2, 64); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// one petal of a large lotus sculpture: cupped, pointed, tip curling in
function petal(H, W, R0, ang) {
  const nu = 6, nt = 10, pos = [], idx = [];
  for (let j = 0; j <= nt; j++) {
    const t = j / nt, w = W * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)), 0.7) * (1 - 0.35 * t);
    for (let i = 0; i <= nu; i++) {
      const u = (i / nu) * 2 - 1;
      const x = u * w, y = H * t, z = R0 + 1.5 * W * Math.sin(Math.PI * t * 0.8) - 0.9 * W * t * t * t - 0.3 * u * u * w;
      pos.push(x * Math.cos(ang) + z * Math.sin(ang), y, -x * Math.sin(ang) + z * Math.cos(ang));
    }
  }
  for (let j = 0; j < nt; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function buildKhunYay(ctx, Mt, items, lights) {
  const { scene, col, data } = ctx;
  const P = ccw(data.landmarks.khunyay.o);
  const b = polyBounds(P);
  const [cx, cz] = data.landmarks.khunyay.c;
  const TY = 0.6, R = 17, HT = 29;
  const white = new THREE.MeshStandardMaterial({ color: 0xf0efea, roughness: 0.55 });

  // ---------------- white terrace with balustrade and four short stairs ----------------
  scene.add(mesh(merge([cap(P, TY, { uvScale: 3 }), walls(P, 0, TY, { uvScale: 2 })]), Mt.marble, { cast: false }));
  const ops = [
    { x0: cx - 3, x1: cx + 3, z0: b.z0 - 1.3, z1: b.z0 + 0.8 }, { x0: cx - 3, x1: cx + 3, z0: b.z1 - 0.8, z1: b.z1 + 1.3 },
    { x0: b.x0 - 1.3, x1: b.x0 + 0.8, z0: cz - 3, z1: cz + 3 }, { x0: b.x1 - 0.8, x1: b.x1 + 1.3, z0: cz - 3, z1: cz + 3 },
  ];
  const inOp = (x, z, m = 0) => ops.find((o) => x > o.x0 - m && x < o.x1 + m && z > o.z0 - m && z < o.z1 + m);
  const inner = P.map(([x, z]) => [x + Math.sign(cx - x) * 0.3, z + Math.sign(cz - z) * 0.3]);
  const bal = balustrade(inner, TY, { h: 0.9, step: 1.5, skip: (x, z) => !!inOp(x, z, 0.3) });
  scene.add(mesh(merge(bal.parts), white));
  for (const s of bal.segs) col.addSeg(s[0], s[1], s[2], s[3], SOLID);
  const st = [];
  ops.forEach((o, i) => {
    for (let k = 0; k < 3; k++) {
      const h = (TY * (k + 1)) / 4, f = k * 0.4;
      if (i === 0) st.push(box(6, h, 1.3 - f, cx, h / 2, o.z0 + f + (1.3 - f) / 2));
      if (i === 1) st.push(box(6, h, 1.3 - f, cx, h / 2, o.z1 - f - (1.3 - f) / 2));
      if (i === 2) st.push(box(1.3 - f, h, 6, o.x0 + f + (1.3 - f) / 2, h / 2, cz));
      if (i === 3) st.push(box(1.3 - f, h, 6, o.x1 - f - (1.3 - f) / 2, h / 2, cz));
    }
  });
  scene.add(mesh(merge(st), Mt.marble, { cast: false }));
  col.addFloor(b.x0 - 2, b.z0 - 2, b.x1 + 2, b.z1 + 2, (x, z) => {
    if (pointInPoly(x, z, P)) return TY;
    const o = inOp(x, z);
    if (!o) return null;
    const i = ops.indexOf(o), d = [b.z0 - z, z - b.z1, b.x0 - x, x - b.x1][i];
    return Math.max(0, Math.min(TY, TY * (1 - d / 1.3)));
  });

  // ---------------- the hexagonal glass pyramid ----------------
  const hex = []; for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; hex.push([cx + R * Math.cos(a), cz + R * Math.sin(a)]); }
  const gt = glassTexture();
  const glassMat = new THREE.MeshStandardMaterial({ map: gt, color: 0xffffff, metalness: 0.55, roughness: 0.18, envMapIntensity: 1.8, emissive: 0xffc070, emissiveMap: gt, emissiveIntensity: 0.16 });
  // faces of the pyramid; the north and south faces have a doorway cut out at the foot
  const AP = R * Math.cos(Math.PI / 6), tanF = (HT - TY) / AP, sinF = Math.sin(Math.atan(tanF));
  const DH = 4.3, DW = 2.6;
  const pos = [], uv = [];
  for (let k = 0; k < 6; k++) {
    const A = hex[k], B = hex[(k + 1) % 6], len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    const ex = (B[0] - A[0]) / len, ez = (B[1] - A[1]) / len, mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    const nx = (cx - mx) / AP, nz = (cz - mz) / AP;
    const door = Math.abs(nx) < 0.01; // the faces whose normal runs north–south
    const shp = door
      ? [[-len / 2, TY], [-DW, TY], [-DW, TY + DH], [DW, TY + DH], [DW, TY], [len / 2, TY], [0, HT]]
      : [[-len / 2, TY], [len / 2, TY], [0, HT]];
    const tris = THREE.ShapeUtils.triangulateShape(shp.map(([u, y]) => new THREE.Vector2(u, y)), []);
    const P3 = ([u, y]) => { const d = (y - TY) / tanF; return [mx + ex * u + nx * d, y, mz + ez * u + nz * d]; };
    for (const t of tris) {
      let [i0, i1, i2] = t;
      const p0 = P3(shp[i0]), p1 = P3(shp[i1]), p2 = P3(shp[i2]);
      // outward normal: (p1-p0) x (p2-p0) must point away from the centre
      const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2];
      const cxn = uy * vz - uz * vy, czn = ux * vy - uy * vx;
      if (cxn * -nx + czn * -nz < 0) [i1, i2] = [i2, i1];
      for (const i of [i0, i1, i2]) { const q = P3(shp[i]); pos.push(q[0], q[1], q[2]); uv.push((shp[i][0] + len / 2) / 2.4, (shp[i][1] - TY) / sinF / 2.4); }
    }
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  pg.computeVertexNormals();
  scene.add(mesh(pg, glassMat));
  // seen from inside, the same glass glows warm with the lamps
  const innerGlass = new THREE.MeshStandardMaterial({ map: gt, color: 0x6e5636, metalness: 0.65, roughness: 0.12, envMapIntensity: 1.0, emissive: 0x6a3c10, emissiveMap: gt, emissiveIntensity: 0.12, side: THREE.BackSide });
  scene.add(mesh(pg, innerGlass, { cast: false }));
  // fine metal hips and a low plinth, open at the doors
  const hips = hex.map(([x, z]) => beam(v3(x, TY, z), v3(cx, HT, cz), 0.22, 0.22));
  scene.add(mesh(merge(hips), Mt.goldDim));
  const plinth = [];
  for (let k = 0; k < 6; k++) {
    const A = hex[k], B = hex[(k + 1) % 6], s = 1.03;
    const ax = cx + (A[0] - cx) * s, az = cz + (A[1] - cz) * s, bx2 = cx + (B[0] - cx) * s, bz2 = cz + (B[1] - cz) * s;
    const lo = Math.min(ax, bx2), hi = Math.max(ax, bx2);
    const pieces = Math.abs(az - bz2) < 0.01 ? [[lo, az, cx - DW, az], [cx + DW, az, hi, az]] : [[ax, az, bx2, bz2]];
    for (const [px, pz, qx, qz] of pieces) { const L = Math.hypot(qx - px, qz - pz); if (L > 0.05) plinth.push(box(L, 0.45, 0.3, (px + qx) / 2, TY + 0.225, (pz + qz) / 2, -Math.atan2(qz - pz, qx - px))); }
  }
  scene.add(mesh(merge(plinth), white, { cast: false }));

  // walls for collision: the glass (outer hexagon) and the inner line of the museum, both open
  // at the two doorways, joined by the sides of the entrance passages
  const AI = 12.5, RI = AI / Math.cos(Math.PI / 6), apTop = AP - DH / tanF;
  for (const rad of [R, RI]) {
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2, a1 = ((k + 1) / 6) * Math.PI * 2;
      const A = [cx + rad * Math.cos(a0), cz + rad * Math.sin(a0)], B = [cx + rad * Math.cos(a1), cz + rad * Math.sin(a1)];
      if (Math.abs(A[1] - B[1]) < 0.01) {
        const lo = Math.min(A[0], B[0]), hi = Math.max(A[0], B[0]);
        col.addSeg(lo, A[1], cx - DW, A[1], SOLID | OPAQUE); col.addSeg(cx + DW, A[1], hi, A[1], SOLID | OPAQUE);
      } else col.addSeg(A[0], A[1], B[0], B[1], SOLID | OPAQUE);
    }
  }
  // entrance passages on the north and south faces: white walls, a slab roof, glass doors folded back
  const door = [], leaves = [];
  for (const s of [-1, 1]) {
    const z0 = cz + s * apTop, z1 = cz + s * (AP + 2.7), zm = (z0 + z1) / 2, d = Math.abs(z1 - z0);
    for (const sx of [-1, 1]) {
      door.push(box(0.5, DH, d, cx + sx * (DW + 0.25), TY + DH / 2, zm));
      col.addSeg(cx + sx * DW, z0, cx + sx * DW, z1, SOLID | OPAQUE);
      leaves.push(box(0.06, 3.9, 2.4, cx + sx * (DW - 0.12), TY + 1.95, cz + s * (AP + 1.4)));
    }
    door.push(box(2 * DW + 1.0, 0.55, d, cx, TY + DH + 0.27, zm));
  }
  scene.add(mesh(merge(door), white));
  scene.add(mesh(merge(leaves), new THREE.MeshStandardMaterial({ color: 0x5a3a12, metalness: 0.7, roughness: 0.2, transparent: true, opacity: 0.6, emissive: 0xffa040, emissiveIntensity: 0.1 }), { cast: false }));
  const trim = [];
  for (const s of [-1, 1]) trim.push(box(2 * DW + 1.1, 0.12, 0.12, cx, TY + DH + 0.6, cz + s * (AP + 2.72)), box(2 * DW + 1.1, 0.08, 0.1, cx, TY + DH - 0.02, cz + s * (AP + 2.72)));
  scene.add(mesh(merge(trim), Mt.goldDim, { cast: false }));
  lights.push({ x: cx, y: TY + 3.2, z: cz + R + 3, color: 0xffb060, power: 1.6, range: 22, kind: 'inside' });

  khunYayInterior(ctx, Mt, { cx, cz, TY, HT, R, AP, AI, DW });

  // ---------------- golden lotus sculpture on the terrace ----------------
  {
    const lx = cx + 15.5, lz = cz + 12.5, parts = [];
    for (let k = 0; k < 8; k++) parts.push(petal(4.2, 1.1, 0.9, (k / 8) * Math.PI * 2));
    for (let k = 0; k < 6; k++) parts.push(petal(5.4, 0.9, 0.25, (k / 6) * Math.PI * 2 + 0.3));
    parts.push(cyl(1.6, 1.9, 0.6, 24, 0, 0.3, 0));
    const g = merge(parts); g.translate(lx, TY, lz);
    const lm = new THREE.MeshStandardMaterial({ color: 0xffd48a, metalness: 1, roughness: 0.25, envMapIntensity: 1.6, side: THREE.DoubleSide });
    scene.add(mesh(g, lm));
    col.addCircle(lx, lz, 2.4, SOLID);
  }

  // lotus offering on the lawn in front of the south stair
  items.lotus = v3(cx + 6, 0.95, cz + 30);
  scene.add(mesh(box(2.4, 0.9, 1.0, cx + 6, 0.45, cz + 30), Mt.red));
  col.addCircle(cx + 6, cz + 30, 1.1, SOLID);
  ctx.khunyay = { x: cx, z: cz };

  // ======================= the golden tiered monument on the island =======================
  {
    const { x: ix, z: iz, r: IR } = ISLAND;
    const PY = 0.35;
    const rim = new THREE.MeshStandardMaterial({ color: 0x2b9fd0, roughness: 0.4, metalness: 0.1 });
    scene.add(mesh(cyl(IR + 0.2, IR + 0.4, PY + 0.25, 64, ix, (PY - 0.25) / 2 + 0.0, iz, true), rim, { cast: false }));
    scene.add(mesh(new THREE.CircleGeometry(IR + 0.2, 64).rotateX(-Math.PI / 2).translate(ix, PY, iz), Mt.marble, { cast: false }));
    col.addFloor(ix - IR, iz - IR, ix + IR, iz + IR, (x, z) => (Math.hypot(x - ix, z - iz) < IR ? PY : null));
    // ring of blue lights
    const bl = [];
    for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; bl.push(new THREE.SphereGeometry(0.16, 8, 6).translate(ix + 11.5 * Math.cos(a), PY + 0.16, iz + 11.5 * Math.sin(a))); }
    scene.add(mesh(merge(bl), new THREE.MeshStandardMaterial({ color: 0x113355, emissive: 0x2a7bff, emissiveIntensity: 2.2 }), { cast: false }));
    // the monument: tiers of lotus petals rising to a bud and spire
    const prof = [[8.2, 0], [8.2, 0.7], [7.6, 0.8],
      [7.3, 0.9], [7.9, 1.9], [7.2, 2.7], [6.0, 2.9],
      [6.1, 3.0], [6.5, 3.8], [5.8, 4.5], [4.8, 4.7],
      [4.9, 4.8], [5.2, 5.5], [4.5, 6.1], [3.6, 6.3],
      [3.6, 6.4], [3.8, 7.0], [3.2, 7.5], [2.3, 7.7],
      [2.5, 8.0], [2.7, 8.8], [2.2, 9.7], [1.2, 10.4], [0.5, 10.8],
      [0.35, 11.2], [0.22, 12.6], [0.06, 13.6], [0.0, 13.8]];
    const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 96);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x);
      const tier = y > 0.85 && y < 7.75;
      const k = 1 + (tier ? 0.05 * Math.pow(Math.abs(Math.cos(a * 12 + Math.floor(y / 1.9) * 0.5)), 0.5) : 0);
      p.setX(i, x * k); p.setZ(i, z * k);
    }
    g.computeVertexNormals(); g.translate(ix, PY, iz);
    // a paler, brighter gold than the halls': it is floodlit white from the ring of lamps
    const mg = Mt.goldLit.clone(); mg.map = mg.emissiveMap = null; mg.color.set(0xf4d58e); mg.emissive.set(0xffe08a); mg.emissiveIntensity = 0.14; mg.metalness = 0.72; mg.roughness = 0.3;
    scene.add(mesh(g, mg));
    col.addCircle(ix, iz, 8.4, SOLID | OPAQUE);
  }
}

// The biography on the museum boards (Wikipedia, "Chandra Khonnokyoong" and "Wat Phra Dhammakaya").
export const KHUNYAY_TIMELINE = [
  { year: '๒๔๕๒–๒๕๔๓ · 1909–2000', th: 'คุณยายอาจารย์ฯ จันทร์ ขนนกยูง', en: 'Khun Yay Achan Chandra Khonnokyoong', body: 'แม่ชีผู้ก่อตั้งวัดพระธรรมกาย แม้ไม่รู้หนังสือ แต่เป็นที่เคารพนับถือในความเชี่ยวชาญด้านสมาธิ', bodyEn: 'The maechi who founded Wat Phra Dhammakaya. She never learned to read, yet was revered for her mastery of meditation.' },
  { year: '๒๔๕๒ · 1909', th: 'กำเนิด', en: 'Birth', body: 'เกิดวันที่ 20 มกราคม ในครอบครัวชาวนา จังหวัดนครปฐม', bodyEn: 'Born on 20 January into a farming family in Nakhon Pathom province.' },
  { year: '๒๔๖๔ · 1921', th: 'การจากไปของพ่อ', en: 'Her father dies', body: 'พ่อเสียชีวิตกะทันหัน ท่านตั้งใจหาทางคืนดีกับพ่อให้ได้ แม้พ่อจะจากไปแล้ว', bodyEn: 'Her father died suddenly, and she resolved to find a way to make peace with him.' },
  { year: '๒๔๘๑ · 1938', th: 'พบหลวงปู่วัดปากน้ำ', en: 'Meeting Luang Pu Sodh', body: 'ได้พบหลวงปู่สด จนฺทสโร ที่วัดปากน้ำภาษีเจริญ และบวชเป็นแม่ชีที่นั่น', bodyEn: 'She met Luang Pu Sodh Candasaro at Wat Paknam Bhasicharoen and ordained there as a maechi.' },
  { year: '๒๕๐๒ · 1959', th: 'สืบทอดวิชชาธรรมกาย', en: 'Handing on the teaching', body: 'หลังหลวงปู่มรณภาพ ท่านสอนสมาธิให้คนรุ่นใหม่ที่บ้านธรรมประสิทธิ์', bodyEn: 'After Luang Pu Sodh died she taught a new generation at the Dhammaprasit House.' },
  { year: '๒๕๑๓ · 1970', th: 'ศูนย์พุทธจักรปฏิบัติธรรม', en: 'A new meditation centre', body: 'ตั้งขึ้นในวันมาฆบูชา 20 กุมภาพันธ์ บนที่นาที่มีผู้ถวาย เริ่มต้นด้วยเงินเพียง 3,200 บาท', bodyEn: 'Founded on Magha Puja day, 20 February, on donated paddy land, with only 3,200 baht to begin.' },
  { year: 'ยุคบุกเบิก · The early years', th: 'ขุดคลอง ปลูกต้นไม้', en: 'Canals and trees', body: 'อาสาสมัครช่วยกันขุดคลองทุกสาย และปลูกต้นไม้ด้วยมือ บนดินที่เปรี้ยวจัด', bodyEn: 'Volunteers dug every canal and planted every tree by hand, in very acidic soil.' },
  { year: '๒๕๒๑ · 1978', th: 'เป็นวัดพระธรรมกาย', en: 'Wat Phra Dhammakaya', body: 'ศูนย์ปฏิบัติธรรมได้เป็นวัดอย่างเป็นทางการ และต่อมาได้ชื่อว่า วัดพระธรรมกาย', bodyEn: 'The centre became an official temple, later named Wat Phra Dhammakaya.' },
  { year: '๒๕๔๑ · 1998', th: 'รูปหล่อทองคำ', en: 'The golden image', body: 'หล่อรูปเหมือนทองคำขนาดเท่าองค์จริง ซึ่งประดิษฐานอยู่ชั้นบนของมหาวิหารนี้', bodyEn: 'Her life-size golden image was cast; it sits on the upper floor of this hall.' },
  { year: '๒๕๔๓ · 2000', th: 'ถึงแก่กรรม', en: 'Her passing', body: 'วันที่ 10 กันยายน อายุ 91 ปี', bodyEn: 'She died peacefully on 10 September, aged ninety-one.' },
  { year: '๒๕๔๕ · 2002', th: 'พิธีประชุมเพลิง', en: 'The cremation', body: 'วันที่ 3 กุมภาพันธ์ จุดไฟด้วยแสงอาทิตย์ผ่านแก้ว', bodyEn: 'On 3 February she was cremated, the fire lit with sunlight through glass.' },
  { year: '๒๕๔๖ · 2003', th: 'มหาวิหารคุณยายอาจารย์ฯ', en: 'This memorial hall', body: 'พีระมิดหกเหลี่ยมกระจกสีทอง สูง 29 เมตร ชั้นล่างเป็นพิพิธภัณฑ์ ชั้นบนประดิษฐานรูปหล่อทองคำ', bodyEn: 'A 29 m hexagonal pyramid of gold-tinted glass: a museum below, the golden image above.' },
];

// Inside the memorial hall. The lower floor is a museum of Khun Yay's life, the upper floor holds
// her life-size golden image. Here the museum runs round a central drum; a ramp climbs round the
// drum to its top, which is the upper floor, open to the glass pyramid above.
function khunYayInterior(ctx, Mt, { cx, cz, TY, HT, R, AP, AI, DW }) {
  const { scene, col } = ctx;
  const DR = 5.2, RR = 7.4, UPH = 5.0, UPY = TY + UPH;
  const D2R = Math.PI / 180, aTop = 90 * D2R, aLand = 115 * D2R, aBot = 290 * D2R;
  const hR = (a) => (a <= aLand ? UPH : (UPH * (aBot - a)) / (aBot - aLand));
  const angOf = (x, z) => { let a = Math.atan2(z - cz, x - cx); if (a < 0) a += Math.PI * 2; return a; };
  const stone = new THREE.MeshStandardMaterial({ color: 0x2e2822, roughness: 0.22, metalness: 0.15, envMapIntensity: 0.8 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.45, side: THREE.DoubleSide });
  const carpet = new THREE.MeshStandardMaterial({ color: 0x7e1c18, roughness: 0.95 });
  const glassRail = new THREE.MeshStandardMaterial({ color: 0xbfd6d8, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.28, side: THREE.DoubleSide });
  const lamp = lampMaterial(0xffd9a0, 1.8);
  const gold = [];

  // polished floor with gold rings
  const hexIn = []; for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; hexIn.push([cx + R * 0.97 * Math.cos(a), cz + R * 0.97 * Math.sin(a)]); }
  scene.add(mesh(cap(hexIn, TY + 0.012, { uvScale: 4 }), stone, { cast: false }));
  for (const r of [RR + 1.3, AI - 0.6]) { const g = new THREE.RingGeometry(r - 0.06, r + 0.06, 96); g.rotateX(-Math.PI / 2); g.translate(cx, TY + 0.02, cz); gold.push(g); }

  // ---- the drum (upper floor), its wall, and the ramp round it ----
  const drum = [cyl(DR, DR, UPH, 64, cx, TY + UPH / 2, cz, true)];
  scene.add(mesh(merge(drum), new THREE.MeshStandardMaterial({ color: 0xf3f0e8, roughness: 0.45, emissive: 0x3a2610, emissiveIntensity: 0.35 })));
  gold.push(cyl(DR + 0.05, DR + 0.05, 0.18, 64, cx, UPY - 0.12, cz, true), cyl(DR + 0.04, DR + 0.04, 0.1, 64, cx, TY + 0.6, cz, true));
  const top = new THREE.CircleGeometry(DR, 64); top.rotateX(-Math.PI / 2); top.translate(cx, UPY, cz);
  scene.add(mesh(top, stone, { cast: false }));
  for (const r of [2.3, 4.6]) { const g = new THREE.RingGeometry(r - 0.05, r + 0.05, 64); g.rotateX(-Math.PI / 2); g.translate(cx, UPY + 0.01, cz); gold.push(g); }
  // ramp: a floating slab (stone top, carpet, white fascia and soffit) with a glass balustrade and
  // gold handrail, carried on slim columns over a low white curb
  const N = 70, rs = [], rc = [], fa = [], so = [], gl = [], curb = [], rail = [], TH = 0.35;
  const pushQuad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  const P = (r, a, y) => [cx + r * Math.cos(a), y, cz + r * Math.sin(a)];
  for (let i = 0; i < N; i++) {
    const a0 = aTop + ((aBot - aTop) * i) / N, a1 = aTop + ((aBot - aTop) * (i + 1)) / N;
    const h0 = TY + hR(a0), h1 = TY + hR(a1), l0 = Math.max(TY, h0 - TH), l1 = Math.max(TY, h1 - TH);
    pushQuad(rs, P(DR, a0, h0), P(DR, a1, h1), P(RR, a1, h1), P(RR, a0, h0));
    pushQuad(rc, P(DR + 0.7, a0, h0 + 0.015), P(DR + 0.7, a1, h1 + 0.015), P(RR - 0.7, a1, h1 + 0.015), P(RR - 0.7, a0, h0 + 0.015));
    pushQuad(fa, P(RR, a0, l0), P(RR, a1, l1), P(RR, a1, h1), P(RR, a0, h0));
    pushQuad(so, P(DR, a0, l0), P(DR, a1, l1), P(RR, a1, l1), P(RR, a0, l0));
    pushQuad(gl, P(RR - 0.06, a0, h0), P(RR - 0.06, a1, h1), P(RR - 0.06, a1, h1 + 1.0), P(RR - 0.06, a0, h0 + 1.0));
    pushQuad(curb, P(RR + 0.1, a0, TY), P(RR + 0.1, a1, TY), P(RR + 0.1, a1, TY + 0.5), P(RR + 0.1, a0, TY + 0.5));
    pushQuad(curb, P(RR - 0.1, a0, TY + 0.5), P(RR - 0.1, a1, TY + 0.5), P(RR + 0.1, a1, TY + 0.5), P(RR + 0.1, a0, TY + 0.5));
    rail.push(new THREE.Vector3(...P(RR - 0.06, a0, h0 + 1.05)));
  }
  rail.push(new THREE.Vector3(...P(RR - 0.06, aBot, TY + 1.05)));
  const tri = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); g.computeVertexNormals(); return g; };
  // make the ramp surface face up
  const flip = (arr) => { for (let i = 0; i < arr.length; i += 9) for (let k = 0; k < 3; k++) { const t = arr[i + 3 + k]; arr[i + 3 + k] = arr[i + 6 + k]; arr[i + 6 + k] = t; } return arr; };
  if (tri(rs).attributes.normal.getY(0) < 0) { flip(rs); flip(rc); }
  scene.add(mesh(tri(rs), stone, { cast: false }));
  scene.add(mesh(tri(rc), carpet, { cast: false }));
  scene.add(mesh(merge([tri(fa), tri(so), tri(curb)]), white));
  scene.add(mesh(tri(gl), glassRail, { cast: false }));
  gold.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail), 140, 0.045, 6, false));
  { const edge = []; for (let i = 0; i <= N; i++) { const a = aTop + ((aBot - aTop) * i) / N; edge.push(new THREE.Vector3(...P(RR + 0.01, a, TY + hR(a) - 0.04))); } gold.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 140, 0.03, 4, false)); }
  const cols = [];
  for (let a = aTop + 0.15; a < aBot; a += 0.42) { const h = hR(a); if (h < 1.2) continue; const [x, , z] = P(RR - 0.35, a, 0); cols.push(cyl(0.11, 0.11, h - TH, 10, x, TY + (h - TH) / 2, z)); }
  scene.add(mesh(merge(cols), Mt.marble));
  // the ramp's end at the top: slab edge and a glass panel
  scene.add(mesh(box(0.2, TH, RR - DR, cx + 0.1, UPY - TH / 2, cz + (DR + RR) / 2), white));
  scene.add(mesh(box(0.04, 1.0, RR - DR, cx + 0.06, UPY + 0.5, cz + (DR + RR) / 2), glassRail, { cast: false }));
  gold.push(box(0.08, 0.08, RR - DR, cx + 0.06, UPY + 1.05, cz + (DR + RR) / 2));
  // gold fins round the drum
  for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2; gold.push(box(0.1, UPH - 1.2, 0.06, cx + (DR + 0.03) * Math.cos(a), TY + 0.7 + (UPH - 1.2) / 2, cz + (DR + 0.03) * Math.sin(a), -a + Math.PI / 2)); }
  // glass parapet round the upper floor, open at the landing
  const gap0 = 92 * D2R, gap1 = 113 * D2R, par = [];
  for (let i = 0; i < 64; i++) {
    const a0 = gap1 + ((Math.PI * 2 - (gap1 - gap0)) * i) / 64, a1 = gap1 + ((Math.PI * 2 - (gap1 - gap0)) * (i + 1)) / 64;
    const Q = (a, y) => [cx + DR * Math.cos(a), y, cz + DR * Math.sin(a)];
    pushQuad(par, Q(a0, UPY), Q(a1, UPY), Q(a1, UPY + 1.05), Q(a0, UPY + 1.05));
  }
  scene.add(mesh(tri(par), glassRail, { cast: false }));
  { const g = new THREE.TorusGeometry(DR, 0.04, 6, 64, Math.PI * 2 - (gap1 - gap0)); g.rotateX(Math.PI / 2); g.rotateY(-gap1); g.translate(cx, UPY + 1.07, cz); gold.push(g); }

  // collision: ramp outer wall, its top end, the drum (open only at the landing)
  const arc = (r, a0, a1, n) => { for (let k = 0; k < n; k++) { const t0 = a0 + ((a1 - a0) * k) / n, t1 = a0 + ((a1 - a0) * (k + 1)) / n; col.addSeg(cx + r * Math.cos(t0), cz + r * Math.sin(t0), cx + r * Math.cos(t1), cz + r * Math.sin(t1), SOLID); } };
  arc(RR + 0.1, aTop, aBot, 40);
  col.addSeg(cx + DR * Math.cos(aTop), cz + DR * Math.sin(aTop), cx + RR * Math.cos(aTop), cz + RR * Math.sin(aTop), SOLID);
  arc(DR, gap1, gap0 + Math.PI * 2, 48);
  col.addFloor(cx - RR - 0.5, cz - RR - 0.5, cx + RR + 0.5, cz + RR + 0.5, (x, z) => {
    const r = Math.hypot(x - cx, z - cz);
    if (r < DR) return UPY;
    if (r > RR + 0.1) return null;
    const a = angOf(x, z);
    return a >= aTop && a <= aBot ? TY + hR(a) : null;
  });

  // ---- upper floor: the golden image of Khun Yay, facing the south door ----
  const ped = [cyl(1.55, 1.65, 0.5, 40, cx, UPY + 0.25, cz), cyl(1.3, 1.4, 0.5, 40, cx, UPY + 0.75, cz)];
  scene.add(mesh(merge(ped), Mt.marble));
  gold.push(cyl(1.67, 1.67, 0.06, 40, cx, UPY + 0.5, cz), cyl(1.42, 1.42, 0.06, 40, cx, UPY + 1.0, cz));
  const fig = seatedFigure('nun'); fig.scale(1.05, 1.05, 1.05); fig.translate(cx, UPY + 1.0, cz);
  scene.add(mesh(fig, Mt.gold));
  col.addCircle(cx, cz, 1.75, SOLID);
  // offering table, flowers, cushions in a ring
  scene.add(mesh(box(1.6, 0.7, 0.6, cx, UPY + 0.35, cz + 2.4), new THREE.MeshStandardMaterial({ color: 0x5e1a12, roughness: 0.45 })));
  col.addCircle(cx, cz + 2.4, 0.85, SOLID);
  const V = flowerVase(0.38), vs = [], fs = [];
  for (const dx of [-0.55, 0.55]) { vs.push(V.vase.clone().translate(cx + dx, UPY + 0.7, cz + 2.4)); fs.push(V.flowers.clone().translate(cx + dx, UPY + 0.7, cz + 2.4)); }
  scene.add(mesh(merge(vs), Mt.goldDim)); scene.add(mesh(merge(fs), new THREE.MeshStandardMaterial({ color: 0xf6f0de, roughness: 0.8 })));
  const cush = [];
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + Math.PI / 12; if (Math.abs(Math.atan2(Math.sin(a - aTop), Math.cos(a - aTop))) < 0.5) continue; cush.push([cx + 3.6 * Math.cos(a), UPY, cz + 3.6 * Math.sin(a), -a - Math.PI / 2]); }
  scene.add(instances(box(0.6, 0.1, 0.6, 0, 0.05, 0), new THREE.MeshStandardMaterial({ color: 0xe6dcc4, roughness: 0.95 }), cush));
  // a lotus lamp hung from the apex over the image
  const ch = chandelier(1.6, 3.2, 3);
  scene.add(mesh(ch.frame.clone().translate(cx, UPY + 10.5, cz), Mt.goldDim, { cast: false }));
  scene.add(mesh(ch.glow.clone().translate(cx, UPY + 10.5, cz), lamp, { cast: false }));
  gold.push(cyl(0.02, 0.02, HT - UPY - 10.5, 4, cx, (HT + UPY + 10.5) / 2, cz));

  // ---- the museum: twelve lit boards on the four slanting faces, display cases before them ----
  const faces = [150, 210, 330, 30];
  let n = 0;
  const frames = [], stands = [];
  for (const fa of faces) {
    const a = fa * D2R, nx = Math.cos(a), nz = Math.sin(a), tx = -nz, tz = nx; // tangent runs with increasing angle
    for (let j = -1; j <= 1; j++) {
      const e = KHUNYAY_TIMELINE[n++];
      const bx = cx + nx * (AI + 0.35) + tx * j * 3.6, bz = cz + nz * (AI + 0.35) + tz * j * 3.6;
      const tex = museumBoard(e, { cw: 768, ch: 576 });
      const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.32 });
      const g = new THREE.PlaneGeometry(3.0, 2.25); g.rotateY(Math.atan2(-nx, -nz)); g.translate(bx - nx * 0.04, TY + 1.95, bz - nz * 0.04);
      scene.add(mesh(g, m, { cast: false }));
      const ry = -Math.atan2(tz, tx);
      frames.push(box(3.2, 0.1, 0.1, bx, TY + 3.12, bz, ry), box(3.2, 0.1, 0.1, bx, TY + 0.78, bz, ry), box(0.1, 2.44, 0.1, bx - tx * 1.55, TY + 1.95, bz - tz * 1.55, ry), box(0.1, 2.44, 0.1, bx + tx * 1.55, TY + 1.95, bz + tz * 1.55, ry));
      stands.push(box(3.1, 2.4, 0.08, bx + nx * 0.05, TY + 1.95, bz + nz * 0.05, ry), box(0.12, 0.8, 0.5, bx - tx * 1.2, TY + 0.4, bz - tz * 1.2, ry), box(0.12, 0.8, 0.5, bx + tx * 1.2, TY + 0.4, bz + tz * 1.2, ry));
    }
    // a display case in front of each face's middle board
    const vx = cx + nx * (AI - 2.6), vz = cz + nz * (AI - 2.6), ry = -Math.atan2(tz, tx);
    stands.push(box(1.8, 0.9, 0.9, vx, TY + 0.45, vz, ry));
    frames.push(box(1.84, 0.05, 0.94, vx, TY + 0.92, vz, ry));
    scene.add(mesh(box(1.76, 0.7, 0.86, vx, TY + 1.3, vz, ry), glassRail, { cast: false }));
    col.addCircle(vx, vz, 1.0, SOLID);
    (fa === 150 || fa === 330 ? exhibitsCloth : exhibitsBowl).push([vx, TY + 0.95, vz, ry]);
  }
  scene.add(mesh(merge(stands), new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 0.6 })));
  scene.add(instances(merge([box(0.5, 0.06, 0.35, -0.3, 0.03, 0), box(0.48, 0.06, 0.33, -0.3, 0.09, 0), box(0.46, 0.06, 0.31, -0.3, 0.15, 0)]), Mt.cloth, exhibitsCloth.splice(0)));
  { const bowl = new THREE.SphereGeometry(0.2, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); bowl.rotateX(Math.PI); bowl.translate(0.3, 0.2, 0); scene.add(instances(merge([bowl, cyl(0.12, 0.14, 0.04, 16, 0.3, 0.02, 0)]), Mt.goldDim, exhibitsBowl.splice(0))); }
  // a sign at the foot of the ramp
  {
    const a = aBot - 4 * D2R, x = cx + (RR + 0.25) * Math.cos(a), z = cz + (RR + 0.25) * Math.sin(a);
    const tex = museumBoard({ year: '', th: 'ชั้นบน · รูปหล่อทองคำ', en: 'Upper floor · the golden image', body: 'ทางขึ้นทางลาด เดินวนรอบโถงกลาง', bodyEn: 'Up the ramp, round the central drum' }, { cw: 512, ch: 384 });
    const g = new THREE.PlaneGeometry(1.6, 1.2); g.rotateY(Math.atan2(Math.cos(a), Math.sin(a)) + Math.PI / 2 * 0); g.translate(x, TY + 1.6, z);
    const sgn = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.3, side: THREE.DoubleSide }));
    scene.add(sgn);
  }
  scene.add(mesh(merge(frames), Mt.goldDim, { cast: false }));
  scene.add(mesh(merge(gold), Mt.goldDim, { cast: false }));

  (ctx.interiorZones ||= []).push({ name: 'khunyay', x: cx, z: cz, r: R, y: TY, lights: [
    { x: cx, y: UPY + 6.5, z: cz + 2.5, color: 0xffd8a8, power: 0.8, range: 18 },
    { x: cx, y: TY + 8.5, z: cz + 8.0, color: 0xffe0b8, power: 1.1, range: 26 },
  ] });
  ctx.khunyayIn = { x: cx, z: cz, upY: UPY };
}
const exhibitsCloth = [], exhibitsBowl = [];
