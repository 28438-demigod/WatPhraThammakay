// Maha Ratana Wihan Khot (มหารัตนวิหารคด) — the two-storey "Grand Meditation Amphitheatre"
// that frames the meditation plaza: a ~110 m wide square ring whose stainless-steel roof is
// made of pyramid modules with 18 x 18 m bases. Zones along it are numbered "คอร์" (core).
import * as THREE from 'three';
import { merge, mesh, box } from './geom.js';
import { RING } from './config.js';
import { SOLID } from '../collision.js';
import { makeLabel } from '../textures.js';

const MOD = 18;
const Y1 = 7, SLAB = 0.8, Y2 = 13.2, PYR = 5.2;

export function buildRing(ctx) {
  const { scene, col, T } = ctx;
  const O = RING.out, I = RING.inn;
  // four bands (N and S span the full width, W and E sit between them)
  const bands = [
    { x0: O.x0, x1: O.x1, z0: O.z0, z1: I.z0, side: 'N' },
    { x0: O.x0, x1: O.x1, z0: I.z1, z1: O.z1, side: 'S' },
    { x0: O.x0, x1: I.x0, z0: I.z0, z1: I.z1, side: 'W' },
    { x0: I.x1, x1: O.x1, z0: I.z0, z1: I.z1, side: 'E' },
  ];
  const colPts = new Map();
  const pyr = [];
  const slabs = [], ceil = [], rails = [];
  for (const b of bands) {
    const nx = Math.max(1, Math.round((b.x1 - b.x0) / MOD)), nz = Math.max(1, Math.round((b.z1 - b.z0) / MOD));
    const mx = (b.x1 - b.x0) / nx, mz = (b.z1 - b.z0) / nz;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
      const x = b.x0 + i * mx, z = b.z0 + j * mz;
      colPts.set(Math.round(x) + ',' + Math.round(z), [x, z]);
      if (i < nx && j < nz) pyr.push([x + mx / 2, z + mz / 2, mx, mz]);
    }
    const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    slabs.push(box(w, SLAB, d, cx, Y1 + SLAB / 2, cz));
    ceil.push(box(w, 0.5, d, cx, Y2 + 0.25, cz));
  }
  // upper floor railings facing the plaza and outside
  const railH = 1.1;
  for (const [x0, z0, x1, z1] of [[I.x0, I.z0, I.x1, I.z0], [I.x0, I.z1, I.x1, I.z1], [I.x0, I.z0, I.x0, I.z1], [I.x1, I.z0, I.x1, I.z1], [O.x0, O.z0, O.x1, O.z0], [O.x0, O.z1, O.x1, O.z1], [O.x0, O.z0, O.x0, O.z1], [O.x1, O.z0, O.x1, O.z1]]) {
    const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
    rails.push(box(len, railH, 0.25, (x0 + x1) / 2, Y1 + SLAB + railH / 2, (z0 + z1) / 2, -ang));
    rails.push(box(len, 1.6, 0.4, (x0 + x1) / 2, Y2 + 0.8, (z0 + z1) / 2, -ang)); // roof fascia
  }
  const concrete = new THREE.MeshStandardMaterial({ map: T.concrete, color: 0xc9c5bc, roughness: 0.85 });
  scene.add(mesh(merge([...slabs, ...ceil, ...rails]), concrete));

  // columns: lower (to slab) and upper storey, instanced
  const cg = merge([box(1.3, Y1, 1.3, 0, Y1 / 2, 0), box(1.0, Y2 - Y1 - SLAB, 1.0, 0, Y1 + SLAB + (Y2 - Y1 - SLAB) / 2, 0)]);
  const pts = [...colPts.values()];
  const colMat = new THREE.MeshStandardMaterial({ map: T.concrete, color: 0xe2ded6, roughness: 0.8 });
  const cols = new THREE.InstancedMesh(cg, colMat, pts.length);
  const m4 = new THREE.Matrix4();
  pts.forEach(([x, z], i) => { m4.makeTranslation(x, 0, z); cols.setMatrixAt(i, m4); col.addCircle(x, z, 0.75, SOLID); });
  cols.castShadow = true; cols.receiveShadow = true;
  cols.computeBoundingSphere();
  scene.add(cols);

  // stainless steel pyramid roof modules
  const pg = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); pg.rotateY(Math.PI / 4); pg.translate(0, 0.5, 0);
  const steel = new THREE.MeshStandardMaterial({ map: T.steel, color: 0xb8bcc2, metalness: 0.85, roughness: 0.32, envMapIntensity: 1.5 });
  const pyrs = new THREE.InstancedMesh(pg, steel, pyr.length);
  const q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  pyr.forEach(([x, z, mx, mz], i) => { p.set(x, Y2 + 0.5, z); s.set(mx * 0.98, PYR, mz * 0.98); m4.compose(p, q, s); pyrs.setMatrixAt(i, m4); });
  pyrs.computeBoundingSphere();
  scene.add(pyrs);

  // "คอร์ N" zone numbers painted on the inner colonnade (32 zones, clockwise; OSM tags
  // core 11 on the west side and core 26 on the east side, which this layout matches)
  const midHalf = 412, per = 8 * midHalf, start = 3099, step = per / 32;
  const atlasN = 32, cols8 = 8, rowsN = 4, cw = 256, ch = 128;
  const atlas = document.createElement('canvas'); atlas.width = cw * cols8; atlas.height = ch * rowsN;
  const ac = atlas.getContext('2d');
  for (let k = 1; k <= atlasN; k++) {
    const lab = makeLabel('คอร์ ' + k, { w: cw, h: ch, color: '#2b3a55' });
    const i = (k - 1) % cols8, j = Math.floor((k - 1) / cols8);
    ac.fillStyle = '#e9e4d6'; ac.fillRect(i * cw + 4, j * ch + 4, cw - 8, ch - 8);
    ac.drawImage(lab, i * cw, j * ch);
  }
  const at = new THREE.CanvasTexture(atlas); at.colorSpace = THREE.SRGBColorSpace; at.anisotropy = 8;
  const signGeos = [];
  const paramToXZ = (d) => {
    d = ((d % per) + per) % per;
    const H = midHalf;
    if (d < 2 * H) return [-H + d, -H, 0];            // north side, walking east
    d -= 2 * H; if (d < 2 * H) return [H, -H + d, 1]; // east side, walking south
    d -= 2 * H; if (d < 2 * H) return [H - d, H, 2];  // south side, walking west
    d -= 2 * H; return [-H, H - d, 3];                 // west side, walking north
  };
  ctx.coreSigns = [];
  for (let k = 1; k <= atlasN; k++) {
    const [mx, mz, side] = paramToXZ(start + (k - 11) * step);
    // hang the sign under the upper-floor slab at the inner edge, facing the plaza
    let x = mx, z = mz;
    if (side === 0) z = I.z0 + 0.9;
    if (side === 1) x = I.x1 - 0.9;
    if (side === 2) z = I.z1 - 0.9;
    if (side === 3) x = I.x0 + 0.9;
    const g = new THREE.PlaneGeometry(2.6, 1.3);
    const i = (k - 1) % cols8, j = Math.floor((k - 1) / cols8);
    const uv = g.attributes.uv;
    for (let v = 0; v < uv.count; v++) uv.setXY(v, (i + uv.getX(v)) / cols8, 1 - (j + 1 - uv.getY(v)) / rowsN);
    g.rotateY({ 0: 0, 1: -Math.PI / 2, 2: Math.PI, 3: Math.PI / 2 }[side]);
    g.translate(x, 6.2, z);
    signGeos.push(g);
    ctx.coreSigns.push({ k, x, z });
  }
  const signMat = new THREE.MeshStandardMaterial({ map: at, roughness: 0.7, side: THREE.DoubleSide });
  scene.add(mesh(merge(signGeos), signMat, { cast: false }));

  // floor: everything here is at ground level (open colonnade)
  return { cols, pyrs };
}
