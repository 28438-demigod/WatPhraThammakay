// The four great steel halls west of the World Dhammakaya Centre: four footprints of about
// 128 × 65 m in the map data, with nothing else known about them. They are built here after
// a photo a player took inside a steel hall at the temple during an overnight stay (December
// 2026): open sides and a polished concrete floor, long rows of round white steel columns,
// lattice trusses under a dark metal deck with a raised middle bay, fans on long rods,
// speakers and zone labels on the columns, pleated blue-and-yellow bunting along the
// girders, high-bay lamps, and the camp itself: mosquito nets, mats, plastic chairs and bags.
// Tonight the camp is empty.
import * as THREE from 'three';
import { merge, mesh, box, cyl } from './geom.js';
import { SOLID } from '../collision.js';
import { rng } from '../util.js';
import { canvas } from '../textures.js';
import { lampMaterial, instances } from './interior.js';
import { SHEDS } from './config.js';

const FY = 0.3;          // top of the floor slab
const HL = 7.6;          // underside of the trusses over the side bays
const HH = 10.9;         // ... and over the raised middle bay
const TD = 1.6;          // truss depth
const DL = HL + TD, DH = HH + TD; // the metal deck, low and high
const OV = 1.4;          // roof overhang past the outer columns

function tex(c, { repeat = true, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

// one 3.2 m panel of a lattice girder (chords, posts, diagonals), transparent between the bars
function trussTexture() {
  const W = 512, H = 256, c = canvas(W, H), g = c.getContext('2d');
  g.lineCap = 'square';
  const bar = (x0, y0, x1, y1, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const light = '#dfe1e2', shade = '#a7abae';
  for (const [x0, y0, x1, y1, w] of [[0, 246, 256, 14, 13], [256, 14, 512, 246, 13]]) { bar(x0, y0, x1, y1, w, shade); bar(x0, y0 - 2, x1, y1 - 2, w - 5, light); }
  bar(256, 14, 256, 246, 9, shade); bar(254, 14, 254, 246, 5, light);
  bar(0, 0, 0, 256, 16, shade); bar(512, 0, 512, 256, 16, shade);
  bar(0, 12, 512, 12, 22, shade); bar(0, 9, 512, 9, 12, light);
  bar(0, 246, 512, 246, 20, shade); bar(0, 243, 512, 243, 10, light);
  // gusset plates where the bars meet
  g.fillStyle = shade; for (const [x, y] of [[0, 14], [256, 14], [512, 14], [0, 244], [256, 244], [512, 244]]) g.fillRect(x - 14, y - 12, 28, 24);
  const t = tex(c); t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// the underside of the roof: dark ribbed metal sheet, light purlins across it every 1.33 m
function deckTexture() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#55585b'; g.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 16) { g.fillStyle = '#676a6e'; g.fillRect(x, 0, 5, S); g.fillStyle = '#3e4144'; g.fillRect(x + 5, 0, 2, S); }
  for (let y = 0; y < S; y += 85.33) { g.fillStyle = '#c4c7c9'; g.fillRect(0, y, S, 5); g.fillStyle = '#76797c'; g.fillRect(0, y + 5, S, 2); }
  return tex(c);
}

// pleated bunting: blue and yellow stripes, each pleat darker at its folds
function buntingTexture() {
  const W = 128, H = 128, c = canvas(W, H), g = c.getContext('2d');
  for (let k = 0; k < 2; k++) {
    g.fillStyle = k ? '#f0be1e' : '#1c3f9e'; g.fillRect(k * 64, 0, 64, H);
    const gr = g.createLinearGradient(k * 64, 0, k * 64 + 64, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.35)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.4)');
    g.fillStyle = gr; g.fillRect(k * 64, 0, 64, H);
  }
  const v = g.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(0,0,0,0.45)'); v.addColorStop(0.12, 'rgba(0,0,0,0)'); v.addColorStop(0.85, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = v; g.fillRect(0, 0, W, H);
  return tex(c);
}

// mosquito netting: a faint white mesh with a blue binding round each panel
function netTexture() {
  const S = 128, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = 'rgba(236,240,246,0.1)'; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(255,255,255,0.16)'; g.lineWidth = 1;
  for (let k = 0; k <= S; k += 4) { g.beginPath(); g.moveTo(k + 0.5, 0); g.lineTo(k + 0.5, S); g.stroke(); g.beginPath(); g.moveTo(0, k + 0.5); g.lineTo(S, k + 0.5); g.stroke(); }
  // white seams at the edges, a blue skirt along the bottom of each side
  g.strokeStyle = 'rgba(245,247,250,0.7)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, S - 3, S - 3);
  g.fillStyle = 'rgba(46,84,168,0.9)'; g.fillRect(0, S - 12, S, 12);
  const t = tex(c, { repeat: false });
  return t;
}

// zone labels painted on the columns: row letter over the column number
function labelAtlas() {
  const CW = 64, CH = 128, c = canvas(CW * 16, CH * 5), g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let r = 0; r < 5; r++) for (let k = 0; k < 16; k++) {
    const x = k * CW, y = r * CH;
    g.fillStyle = '#f4f4f0'; g.fillRect(x + 4, y + 4, CW - 8, CH - 8);
    g.strokeStyle = '#1f4aa8'; g.lineWidth = 4; g.strokeRect(x + 7, y + 7, CW - 14, CH - 14);
    g.fillStyle = '#1f4aa8'; g.font = '700 40px sans-serif'; g.fillText('ABCDE'[r], x + CW / 2, y + 40);
    g.font = '700 30px sans-serif'; g.fillText(String(k + 1), x + CW / 2, y + 88);
  }
  return tex(c, { repeat: false });
}

// a vertical quad from a to b (plan), y0..y1, u repeating every `uLen` metres, v 0..vRep
function vQuad(ax, az, bx, bz, y0, y1, uLen, vRep = 1, out) {
  const len = Math.hypot(bx - ax, bz - az), u = len / uLen;
  const k = out.pos.length / 3;
  out.pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y1, az);
  out.uv.push(0, 0, u, 0, u, vRep, 0, vRep);
  out.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
// a horizontal quad over x0..x1, z0..z1 at y, facing up or down, u along x every `uLen` metres
function hQuad(x0, x1, z0, z1, y, up, uLen, out) {
  const k = out.pos.length / 3;
  out.pos.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1);
  out.uv.push(x0 / uLen, z0 / uLen, x1 / uLen, z0 / uLen, x1 / uLen, z1 / uLen, x0 / uLen, z1 / uLen);
  if (up) out.idx.push(k, k + 2, k + 1, k, k + 3, k + 2); else out.idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
}
const buf = () => ({ pos: [], uv: [], idx: [] });
function build(out) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2));
  g.setIndex(out.idx);
  g.computeVertexNormals();
  return g;
}

// bunting hung from a girder along x at height yt: pleats every 0.3 m, swagging between columns
function bunting(xa, xb, z, yt, period, side, out) {
  const n = Math.round((xb - xa) / 0.3), k0 = out.pos.length / 3;
  for (let i = 0; i <= n; i++) {
    const x = xa + ((xb - xa) * i) / n, f = (((x - xa) % period) + period) % period / period;
    const dz = (i % 2 ? 0.08 : -0.06) + side * 0.1, drop = 0.75 + 0.55 * Math.sin(Math.PI * f);
    out.pos.push(x, yt, z + dz, x, yt - drop, z + dz * 1.4);
    out.uv.push((x - xa) / 1.2, 1, (x - xa) / 1.2, 0);
    if (i < n) { const a = k0 + i * 2; out.idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  }
}

export function buildSheds(ctx, Mt) {
  const { scene, col, T } = ctx;
  const trussMat = new THREE.MeshStandardMaterial({ map: trussTexture(), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.35 });
  const deckT = deckTexture();
  // (a faint glow of its own so the deck never reads as open sky behind the trusses)
  const deckMat = new THREE.MeshStandardMaterial({ map: deckT, roughness: 0.7, metalness: 0.15, emissive: 0xffffff, emissiveMap: deckT, emissiveIntensity: 0.05 });
  const roofMat = new THREE.MeshStandardMaterial({ map: T.steel, color: 0xb9bdbf, metalness: 0.6, roughness: 0.45 });
  const fasciaMat = new THREE.MeshStandardMaterial({ color: 0xc9ccce, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide });
  const floorMat = new THREE.MeshStandardMaterial({ map: T.concrete, normalMap: T.concreteN, normalScale: new THREE.Vector2(0.25, 0.25), color: 0x9c9e9d, roughness: 0.16, metalness: 0.05 });
  const whitePaint = new THREE.MeshStandardMaterial({ color: 0xf1f1ec, roughness: 0.42, metalness: 0.1 });
  const flagMat = new THREE.MeshStandardMaterial({ map: buntingTexture(), side: THREE.DoubleSide, roughness: 0.9 });
  const netMat = new THREE.MeshStandardMaterial({ map: netTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9 });
  const labelMat = new THREE.MeshStandardMaterial({ map: labelAtlas(), roughness: 0.6 });
  const black = new THREE.MeshStandardMaterial({ color: 0x18191c, roughness: 0.55 });
  const plasticW = new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.35 });
  const plasticK = new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.4 });
  const matBlue = new THREE.MeshStandardMaterial({ color: 0x2c5ca8, roughness: 0.7 });
  const lampOff = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.35, metalness: 0.5 });
  const lampOn = lampMaterial(0xe4ecff, 2.6);

  // shared geometries
  const bladeG = merge([0, 1, 2].map((k) => { const g = box(1.15, 0.014, 0.17, 0.72, 0, 0); g.rotateX(0.12); g.rotateY((k / 3) * Math.PI * 2); return g; }));
  const reflG = merge([cyl(0.01, 0.01, 0.9, 3, 0, -0.45, 0), new THREE.CylinderGeometry(0.1, 0.42, 0.42, 12, 1, true).translate(0, -1.1, 0)]);
  const bulbG = new THREE.CircleGeometry(0.36, 12).rotateX(Math.PI / 2).translate(0, -1.29, 0);
  const spkG = merge([box(0.36, 0.56, 0.3, 0, 0, 0.15), box(0.28, 0.3, 0.02, 0, 0.08, 0.31)]);
  const netG = new THREE.BoxGeometry(1.45, 1.15, 2.05).translate(0, 0.575, 0);
  const matG = box(0.95, 0.06, 1.95, 0, 0.03, 0);
  const sheetG = merge([box(0.9, 0.025, 1.3, 0, 0.07, 0.25), box(0.5, 0.12, 0.32, 0, 0.12, -0.72)]);
  const chairG = merge([
    box(0.46, 0.04, 0.44, 0, 0.44, 0), box(0.44, 0.42, 0.04, 0, 0.68, -0.22),
    ...[[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.19], [0.2, 0.19]].map(([x, z]) => box(0.05, 0.44, 0.05, x, 0.22, z)),
  ]);
  const bagG = merge([box(0.32, 0.42, 0.2, 0, 0.21, 0), box(0.26, 0.18, 0.08, 0, 0.16, 0.13)]);
  const slipG = merge([box(0.1, 0.02, 0.26, -0.07, 0.01, 0), box(0.1, 0.02, 0.26, 0.07, 0.01, 0.02)]);
  const stripG = box(0.32, 0.05, 0.07, 0, 0.025, 0);

  const zones = ctx.interiorZones ||= [];
  const spin = [];
  ctx.sheds = [];
  SHEDS.forEach((S, si) => {
    const r = rng(101 + si * 17);
    const { x0, x1, z0, z1 } = S;
    const cx0 = x0 + OV, cx1 = x1 - OV, cz0 = z0 + OV, cz1 = z1 - OV;
    const nx = Math.round((cx1 - cx0) / 8.5), sp = (cx1 - cx0) / nx;
    const XS = Array.from({ length: nx + 1 }, (_, i) => cx0 + i * sp);
    const ZS = Array.from({ length: 5 }, (_, j) => cz0 + ((cz1 - cz0) * j) / 4);
    const inside = (x, z) => x > x0 && x < x1 && z > z0 && z < z1;
    ctx.sheds.push({ ...S, XS, ZS });

    // ---- slab: polished floor, a low kerb all round ----
    const fl = buf(); hQuad(x0, x1, z0, z1, FY, true, 4, fl);
    scene.add(mesh(build(fl), floorMat, { cast: false }));
    const edge = buf();
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) vQuad(ax, az, bx, bz, 0, FY, 4, 0.1, edge);
    scene.add(mesh(build(edge), Mt.concrete, { cast: false }));
    col.addFloor(x0, z0, x1, z1, (x, z) => (inside(x, z) ? FY : null));

    // ---- columns: the outer rows reach the low trusses, the inner three the raised bay ----
    const lo = [], hi = [], plates = [], labels = [];
    const U = 1 / 16, V = 1 / 5;
    XS.forEach((x, i) => ZS.forEach((z, j) => {
      (j === 0 || j === 4 ? lo : hi).push([x, 0, z, 0]);
      plates.push([x, FY, z, 0]);
      col.addCircle(x, z, 0.45, SOLID);
      // labels on the two faces seen from the aisles (the atlas has 16 columns of numbers)
      const n = i % 16;
      for (const s of [-1, 1]) {
        const g = new THREE.PlaneGeometry(0.28, 0.56); g.rotateY(s * Math.PI / 2); g.translate(x + s * 0.3, 2.4, z);
        const uv = g.attributes.uv;
        for (let q = 0; q < uv.count; q++) uv.setXY(q, (n + uv.getX(q)) * U, 1 - (j + 1 - uv.getY(q)) * V);
        labels.push(g);
      }
    }));
    const colG = (h) => merge([cyl(0.28, 0.28, h - FY, 14, 0, FY + (h - FY) / 2, 0), box(0.62, 0.3, 0.62, 0, h - 0.15, 0)]);
    scene.add(instances(colG(HL), whitePaint, lo, { cast: true }));
    scene.add(instances(colG(HH), whitePaint, hi, { cast: true }));
    scene.add(instances(merge([box(0.8, 0.05, 0.8, 0, 0.025, 0), cyl(0.36, 0.36, 0.12, 14, 0, 0.06, 0)]), Mt.concrete, plates));
    scene.add(mesh(merge(labels), labelMat, { cast: false }));

    // ---- trusses: across at every column line and mid-bay, along every row ----
    const tr = buf();
    const across = (x) => {
      vQuad(x, ZS[0], x, ZS[1], HL, DL, 3.2, 1, tr); vQuad(x, ZS[3], x, ZS[4], HL, DL, 3.2, 1, tr);
      vQuad(x, ZS[1], x, ZS[3], HH, DH, 3.2, 1, tr);
    };
    XS.forEach((x, i) => { across(x); if (i < nx) across(x + sp / 2); });
    for (const j of [0, 1, 3, 4]) vQuad(cx0, ZS[j], cx1, ZS[j], HL, DL, 3.2, 1, tr);
    for (const j of [1, 2, 3]) vQuad(cx0, ZS[j], cx1, ZS[j], HH, DH, 3.2, 1, tr);
    // the raised bay's open sides and ends (clerestory): lattice from the low deck up to its roof
    for (const j of [1, 3]) vQuad(cx0, ZS[j], cx1, ZS[j], DL, DH, 3.2, (DH - DL) / TD, tr);
    for (const x of [cx0, cx1]) vQuad(x, ZS[1], x, ZS[3], DL, DH, 3.2, (DH - DL) / TD, tr);
    scene.add(mesh(build(tr), trussMat, { cast: false }));

    // ---- roof: dark deck underneath, steel on top, a fascia round the eaves ----
    const dk = buf(), rf = buf(), fa = buf();
    hQuad(x0, x1, z0, ZS[1], DL, false, 4, dk); hQuad(x0, x1, ZS[3], z1, DL, false, 4, dk); hQuad(cx0, cx1, ZS[1], ZS[3], DH, false, 4, dk);
    hQuad(x0, x1, z0, ZS[1], DL + 0.12, true, 6, rf); hQuad(x0, x1, ZS[3], z1, DL + 0.12, true, 6, rf); hQuad(cx0 - 0.4, cx1 + 0.4, ZS[1] - 0.4, ZS[3] + 0.4, DH + 0.12, true, 6, rf);
    // the low roof also runs under the clerestory ends, beyond the raised bay
    hQuad(x0, cx0, ZS[1], ZS[3], DL, false, 4, dk); hQuad(cx1, x1, ZS[1], ZS[3], DL, false, 4, dk);
    hQuad(x0, cx0, ZS[1], ZS[3], DL + 0.12, true, 6, rf); hQuad(cx1, x1, ZS[1], ZS[3], DL + 0.12, true, 6, rf);
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) vQuad(ax, az, bx, bz, DL - 0.7, DL + 0.45, 4, 1, fa);
    const rx0 = cx0 - 0.4, rx1 = cx1 + 0.4, rz0 = ZS[1] - 0.4, rz1 = ZS[3] + 0.4;
    for (const [ax, az, bx, bz] of [[rx0, rz0, rx1, rz0], [rx1, rz0, rx1, rz1], [rx1, rz1, rx0, rz1], [rx0, rz1, rx0, rz0]]) vQuad(ax, az, bx, bz, DH - 0.25, DH + 0.4, 4, 1, fa);
    scene.add(mesh(build(dk), deckMat, { cast: false }));
    scene.add(mesh(build(rf), roofMat, { cast: true }));
    scene.add(mesh(build(fa), fasciaMat, { cast: false }));

    // ---- bunting along the girders at the edges of the raised bay ----
    const bn = buf();
    bunting(cx0, cx1, ZS[1] - 0.15, HL - 0.05, sp, -1, bn);
    bunting(cx0, cx1, ZS[3] + 0.15, HL - 0.05, sp, 1, bn);
    scene.add(mesh(build(bn), flagMat, { cast: false }));

    // ---- fans on long rods in every bay, high-bay lamps, speakers on the columns ----
    const fansLo = [], fansHi = [], blades = [], refl = [], bulbsOn = [], bulbsOff = [], spk = [];
    const FAN_Y = 4.9;
    for (let i = 0; i < nx; i++) for (let j = 0; j < 4; j++) {
      const x = XS[i] + sp / 2, z = (ZS[j] + ZS[j + 1]) / 2, high = j === 1 || j === 2;
      const top = high ? HH : HL;
      (high ? fansHi : fansLo).push([x, top, z, 0]);
      blades.push([x, FAN_Y - 0.04, z, r() * 6.28]);
      // lamps hang at the column lines, between the fans; the ones at the ends are left on
      refl.push([XS[i], top, z, 0]);
      const on = i === 0 || i === nx - 1 ? j % 2 === 0 : r() < 0.06;
      (on ? bulbsOn : bulbsOff).push([XS[i], top, z, 0]);
    }
    // a rod from the truss down to the motor at FAN_Y
    const rodFan = (top) => merge([cyl(0.025, 0.025, top - FAN_Y, 5, 0, -(top - FAN_Y) / 2, 0), cyl(0.2, 0.16, 0.22, 10, 0, -(top - FAN_Y), 0)]);
    scene.add(instances(rodFan(HL), plasticW, fansLo));
    scene.add(instances(rodFan(HH), plasticW, fansHi));
    const bladeMesh = instances(bladeG, plasticW, blades);
    scene.add(bladeMesh);
    spin.push({ mesh: bladeMesh, list: blades, S });
    scene.add(instances(reflG, lampOff, refl));
    if (bulbsOn.length) scene.add(instances(bulbG, lampOn, bulbsOn));
    if (bulbsOff.length) scene.add(instances(bulbG, lampOff, bulbsOff));
    XS.forEach((x, i) => { if (i % 2 === 0) for (const j of [0, 4]) spk.push([x, 4.7, ZS[j] + (j === 0 ? 0.3 : -0.3), j === 0 ? 0 : Math.PI]); });
    for (const j of [1, 3]) XS.forEach((x, i) => { if (i % 3 === 1) spk.push([x, 4.7, ZS[j] + (j === 1 ? -0.3 : 0.3), j === 1 ? Math.PI : 0]); });
    scene.add(instances(spkG, black, spk));

    // ---- the camp: nets, mats, chairs and bags in the bays, aisles left along the rows ----
    const nets = [], mats = [], sheets = [], chW = [], chK = [], bags = [], slips = [], strips = [];
    const cords = buf();
    const busy = 0.55 - si * 0.08;
    for (let i = 0; i < nx; i++) for (let j = 0; j < 4; j++) {
      if (r() > busy) continue;
      const bx0 = XS[i] + 0.9, bx1 = XS[i + 1] - 0.9, bz0 = ZS[j] + 1.6, bz1 = ZS[j + 1] - 1.6;
      const ncols = Math.max(1, Math.floor((bx1 - bx0) / 1.9)), nrows = Math.max(1, Math.floor((bz1 - bz0) / 2.7));
      for (let a = 0; a < ncols; a++) for (let b = 0; b < nrows; b++) {
        if (r() < 0.3) continue;
        const x = bx0 + ((a + 0.5) * (bx1 - bx0)) / ncols + (r() - 0.5) * 0.3, z = bz0 + ((b + 0.5) * (bz1 - bz0)) / nrows + (r() - 0.5) * 0.3;
        const ry = (r() - 0.5) * 0.12 + (r() < 0.15 ? Math.PI / 2 : 0);
        mats.push([x, FY, z, ry]);
        if (r() < 0.55) { nets.push([x, FY, z, ry]); col.addCircle(x, z - 0.5, 0.62, SOLID); col.addCircle(x, z + 0.5, 0.62, SOLID); }
        if (r() < 0.7) sheets.push([x, FY, z, ry]);
        const side = r() < 0.5 ? -1 : 1;
        if (r() < 0.45) (r() < 0.6 ? chW : chK).push([x + side * 0.95, FY, z - 0.5 + r(), side * Math.PI / 2 + (r() - 0.5) * 0.6]);
        if (r() < 0.6) bags.push([x - side * 0.85, FY, z + (r() - 0.5) * 1.4, r() * 6.28]);
        if (r() < 0.45) slips.push([x + (r() - 0.5) * 0.6, FY, z + (r() < 0.5 ? -1.25 : 1.25), (r() - 0.5) * 0.8]);
        // a power strip by some of the places, its cord wandering off to the nearest column
        if (r() < 0.18) {
          const px = x + side * 0.7, pz = z + 0.9;
          strips.push([px, FY, pz, r()]);
          const tx = XS[Math.round((px - cx0) / sp)], tz = ZS[Math.round((pz - cz0) / ((cz1 - cz0) / 4))];
          let ax = px, az = pz;
          const steps = 6;
          for (let s = 1; s <= steps; s++) {
            const f = s / steps, bx = px + (tx - px) * f + (s < steps ? (r() - 0.5) * 0.9 : 0), bz = pz + (tz - pz) * f + (s < steps ? (r() - 0.5) * 0.9 : 0);
            const l = Math.hypot(bx - ax, bz - az) || 1, ox = (-(bz - az) / l) * 0.012, oz = ((bx - ax) / l) * 0.012, y = FY + 0.007;
            const k = cords.pos.length / 3;
            cords.pos.push(ax - ox, y, az - oz, bx - ox, y, bz - oz, bx + ox, y, bz + oz, ax + ox, y, az + oz);
            cords.uv.push(0, 0, 1, 0, 1, 1, 0, 1); cords.idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
            ax = bx; az = bz;
          }
        }
      }
    }
    const add = (g, m, l, o) => { if (l.length) scene.add(instances(g, m, l, o)); };
    add(matG, matBlue, mats); add(sheetG, Mt.cloth, sheets); add(netG, netMat, nets);
    add(chairG, plasticW, chW, { cast: true }); add(chairG, plasticK, chK, { cast: true });
    add(bagG, black, bags); add(slipG, plasticK, slips); add(stripG, plasticW, strips);
    if (cords.pos.length) scene.add(mesh(build(cords), black, { cast: false }));

    // ---- light: the interior rig takes the two lamps nearest the middle of the lit end ----
    const lit = bulbsOn.slice().sort((p, q) => Math.abs(p[2] - (z0 + z1) / 2) - Math.abs(q[2] - (z0 + z1) / 2));
    const L = (p) => ({ x: p[0], y: p[1] - 1.6, z: p[2], color: 0xdfe8ff, power: 0.75, range: 34 });
    zones.push({ name: 'shed' + (si + 1), x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: 80, inside, y: FY, lights: lit.slice(0, 2).map(L) });
  });

  // the fans turn in the hall you are near (the others are too far away to see moving)
  let a = 0;
  const m4 = new THREE.Matrix4();
  (ctx.spinners ||= []).push((dt, px, pz) => {
    a += dt * 3.2;
    for (const s of spin) {
      const S = s.S;
      if (px < S.x0 - 60 || px > S.x1 + 60 || pz < S.z0 - 60 || pz > S.z1 + 60) continue;
      s.list.forEach((e, i) => { m4.makeRotationY(a + e[3]); m4.setPosition(e[0], e[1], e[2]); s.mesh.setMatrixAt(i, m4); });
      s.mesh.instanceMatrix.needsUpdate = true;
    }
  });
}
