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
  const pos = [], uv = [];
  const slant = Math.hypot(HT - TY, R * Math.cos(Math.PI / 6));
  for (let k = 0; k < 6; k++) {
    const A = hex[k], B = hex[(k + 1) % 6], len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    pos.push(A[0], TY, A[1], cx, HT, cz, B[0], TY, B[1]);
    uv.push(0, 0, len / 2 / 2.4, slant / 2.4, len / 2.4, 0);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  pg.computeVertexNormals();
  scene.add(mesh(pg, glassMat));
  // fine metal hips and a low plinth
  const hips = hex.map(([x, z]) => beam(v3(x, TY, z), v3(cx, HT, cz), 0.22, 0.22));
  scene.add(mesh(merge(hips), Mt.goldDim));
  scene.add(mesh(merge([walls(hex.map(([x, z]) => [cx + (x - cx) * 1.03, cz + (z - cz) * 1.03]), TY, TY + 0.45, { uvScale: 2 })]), white, { cast: false }));
  col.addPoly(hex, SOLID | OPAQUE);
  // entrances on the north and south faces
  const door = [];
  for (const s of [-1, 1]) {
    const zf = cz + s * R * Math.cos(Math.PI / 6);
    door.push(box(7, 0.6, 3.4, cx, TY + 4.3, zf + s * 1.0), box(0.6, 4.0, 3.4, cx - 3.2, TY + 2.0, zf + s * 1.0), box(0.6, 4.0, 3.4, cx + 3.2, TY + 2.0, zf + s * 1.0));
    col.addCircle(cx - 3.2, zf + s * 1.7, 0.5, SOLID); col.addCircle(cx + 3.2, zf + s * 1.7, 0.5, SOLID);
  }
  scene.add(mesh(merge(door), white));
  const dl = []; for (const s of [-1, 1]) dl.push(box(5.8, 3.9, 0.12, cx, TY + 1.95, cz + s * (R * Math.cos(Math.PI / 6) + 0.4)));
  scene.add(mesh(merge(dl), new THREE.MeshStandardMaterial({ color: 0x3a2a12, metalness: 0.6, roughness: 0.25, emissive: 0xffa040, emissiveIntensity: 0.12 })));
  lights.push({ x: cx, y: TY + 3.2, z: cz + R + 3, color: 0xffb060, power: 1.6, range: 22, kind: 'inside' });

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
