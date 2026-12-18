// Trees, street lamps (most dark tonight), lotus pads and the Magha-Puja style candle field.
import * as THREE from 'three';
import { merge, mesh } from './geom.js';
import { M } from './mask.js';
import { PLAY } from './config.js';
import { SOLID } from '../collision.js';
import { rng, samplePolyline, pointInPoly, polyBounds } from '../util.js';

function treeGeos(seed) {
  const r = rng(seed);
  // broad rain tree / tamarind
  const trunkA = new THREE.CylinderGeometry(0.22, 0.38, 5.2, 7); trunkA.translate(0, 2.6, 0);
  const canA = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const a = r() * Math.PI * 2, d = 1.2 + r() * 2.4;
    g.scale(2.2 + r() * 1.6, 1.3 + r() * 0.8, 2.2 + r() * 1.6);
    g.translate(Math.cos(a) * d, 5.6 + r() * 1.6, Math.sin(a) * d);
    canA.push(g);
  }
  // tall narrow tree
  const trunkB = new THREE.CylinderGeometry(0.15, 0.28, 7, 6); trunkB.translate(0, 3.5, 0);
  const canB = [];
  for (let i = 0; i < 5; i++) { const g = new THREE.IcosahedronGeometry(1, 1); g.scale(1.6, 2.2, 1.6); g.translate((r() - 0.5) * 1.4, 6 + i * 1.1, (r() - 0.5) * 1.4); canB.push(g); }
  // sugar palm (ต้นตาล)
  const trunkC = new THREE.CylinderGeometry(0.2, 0.3, 13, 6); trunkC.translate(0, 6.5, 0);
  const canC = [];
  for (let i = 0; i < 14; i++) {
    const f = new THREE.ConeGeometry(0.9, 3.4, 4, 1, true); f.scale(1, 1, 0.15);
    f.rotateZ(-Math.PI / 2 + 0.35 + (r() - 0.5) * 0.5); f.translate(1.6, 13, 0); f.rotateY((i / 14) * Math.PI * 2);
    canC.push(f);
  }
  const jitter = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + (r() - 0.5) * 0.4, p.getY(i) + (r() - 0.5) * 0.3, p.getZ(i) + (r() - 0.5) * 0.4); g.computeVertexNormals(); return g; };
  return [
    { trunk: trunkA, canopy: jitter(merge(canA)) },
    { trunk: trunkB, canopy: jitter(merge(canB)) },
    { trunk: trunkC, canopy: merge(canC) },
  ];
}

export function buildTrees(ctx, density = 1) {
  const { scene, col, mask, data } = ctx;
  const r = rng(42);
  const pts = [];
  const bad = M.BUILDING | M.WATER | M.STRUCT | M.PLAZA | M.ROAD | M.OUT;
  const ok = (x, z, clear = 3) => !mask.has(x, z, bad) && !mask.near(x, z, clear, M.BUILDING | M.STRUCT | M.ROAD) && pointInPoly(x, z, PLAY);
  // roadside rows
  for (const rd of data.roads) {
    if (rd.c === 'footway') continue;
    for (const side of [-1, 1]) {
      for (const [x, z, a] of samplePolyline(rd.l, 11 + r() * 3, r() * 8)) {
        const off = rd.w / 2 + 2.6;
        const tx = x - Math.sin(a) * off * side, tz = z + Math.cos(a) * off * side;
        if (ok(tx, tz, 1.5) && r() < 0.85 * density) pts.push([tx, tz, r() < 0.12 ? 2 : r() < 0.3 ? 1 : 0]);
      }
    }
  }
  // pond banks
  for (const w of data.water) for (const ring of [w.o, ...w.h]) {
    for (const [x, z, a] of samplePolyline([...ring, ring[0]], 10 + r() * 4, r() * 6)) {
      for (const side of [-1, 1]) {
        const tx = x - Math.sin(a) * 4 * side, tz = z + Math.cos(a) * 4 * side;
        if (ok(tx, tz, 2) && r() < 0.7 * density) { pts.push([tx, tz, r() < 0.25 ? 2 : 0]); break; }
      }
    }
  }
  // scattered on lawns
  const b = polyBounds(PLAY);
  for (let i = 0; i < 9000 * density; i++) {
    const x = b.x0 + r() * (b.x1 - b.x0), z = b.z0 + r() * (b.z1 - b.z0);
    if (mask.has(x, z, M.PAVED)) continue;
    if (ok(x, z, 4) && r() < 0.35) pts.push([x, z, r() < 0.15 ? 2 : r() < 0.4 ? 1 : 0]);
  }
  // thin out points that are too close
  const grid = new Map(), kept = [];
  for (const p of pts) {
    const k = Math.floor(p[0] / 5) + ',' + Math.floor(p[1] / 5);
    if (grid.has(k)) continue; grid.set(k, 1); kept.push(p);
  }
  const variants = treeGeos(7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x2e241c, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x1c2a18, roughness: 0.9, flatShading: true });
  const palmMat = new THREE.MeshStandardMaterial({ color: 0x24301c, roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
  // chunk instanced meshes into tiles for frustum culling
  const TILE = 250;
  const tiles = new Map();
  for (const p of kept) {
    const k = Math.floor(p[0] / TILE) + ',' + Math.floor(p[1] / TILE) + ',' + p[2];
    if (!tiles.has(k)) tiles.set(k, []);
    tiles.get(k).push(p);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const group = new THREE.Group(); group.name = 'trees';
  for (const [k, list] of tiles) {
    const vi = +k.split(',')[2];
    const V = variants[vi];
    const tm = new THREE.InstancedMesh(V.trunk, trunkMat, list.length);
    const cm = new THREE.InstancedMesh(V.canopy, vi === 2 ? palmMat : leafMat, list.length);
    list.forEach(([x, z], i) => {
      const sc = 0.75 + r() * 0.6;
      q.setFromAxisAngle(up, r() * Math.PI * 2); s.set(sc, sc * (0.85 + r() * 0.3), sc); v.set(x, 0, z);
      m4.compose(v, q, s); tm.setMatrixAt(i, m4); cm.setMatrixAt(i, m4);
      col.addCircle(x, z, 0.35 * sc, SOLID);
    });
    tm.castShadow = cm.castShadow = true; tm.receiveShadow = true;
    tm.computeBoundingSphere(); cm.computeBoundingSphere();
    group.add(tm, cm);
  }
  scene.add(group);
  ctx.treePts = kept;
  return group;
}

// ---------------- street lamps ----------------
export class Lamps {
  constructor(ctx, T) {
    const { scene, col, mask, data } = ctx;
    const r = rng(77);
    const list = [];
    for (const rd of data.roads) {
      if (!['tertiary', 'secondary', 'residential', 'unclassified', 'service'].includes(rd.c)) continue;
      let side = 1;
      for (const [x, z, a] of samplePolyline(rd.l, 30, 12)) {
        const off = rd.w / 2 + 1.0;
        const lx = x - Math.sin(a) * off * side, lz = z + Math.cos(a) * off * side;
        side = -side;
        if (!pointInPoly(lx, lz, PLAY) || mask.has(lx, lz, M.BUILDING | M.WATER | M.STRUCT)) continue;
        if (list.some((l) => Math.abs(l.x - lx) < 12 && Math.abs(l.z - lz) < 12)) continue;
        list.push({ x: lx, z: lz, a: a + (side > 0 ? Math.PI / 2 : -Math.PI / 2), on: r() < 0.32, flick: r() < 0.25, phase: r() * 100, kill: false });
      }
    }
    // a lamp outside the dining hall that will burst on cue
    list.push({ x: 700, z: 1532, a: 0, on: true, flick: false, phase: 0, scripted: 'burst' });
    this.list = list;
    const H = 6.5;
    const poleG = merge([new THREE.CylinderGeometry(0.07, 0.11, H, 6).translate(0, H / 2, 0), new THREE.BoxGeometry(0.9, 0.08, 0.08).translate(0.42, H - 0.2, 0)]);
    const headG = new THREE.CylinderGeometry(0.22, 0.12, 0.35, 8).translate(0.85, H - 0.35, 0);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3c40, roughness: 0.6, metalness: 0.5 });
    this.headMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.poles = new THREE.InstancedMesh(poleG, poleMat, list.length);
    this.heads = new THREE.InstancedMesh(headG, this.headMat, list.length);
    // ground light pools (additive decals)
    const poolG = new THREE.PlaneGeometry(1, 1); poolG.rotateX(-Math.PI / 2);
    this.poolMat = new THREE.MeshBasicMaterial({ map: T.glow, color: 0xffb060, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: true });
    this.pools = new THREE.InstancedMesh(poolG, this.poolMat, list.length);
    this.pools.renderOrder = 1;
    const m4 = new THREE.Matrix4();
    list.forEach((l, i) => {
      m4.makeRotationY(-l.a); m4.setPosition(l.x, 0, l.z);
      this.poles.setMatrixAt(i, m4); this.heads.setMatrixAt(i, m4);
      col.addCircle(l.x, l.z, 0.15, SOLID);
      l.hx = l.x + Math.cos(l.a) * 0.85; l.hz = l.z + Math.sin(l.a) * 0.85;
    });
    this.poles.castShadow = true;
    for (const im of [this.poles, this.heads, this.pools]) { im.computeBoundingSphere(); scene.add(im); }
    this.lights = [];
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffaa55, 0, 38, 1.6);
      scene.add(pl); this.lights.push(pl);
    }
    this.level = new Float32Array(list.length);
    this.t = 0;
    this.refresh(0);
  }
  refresh(t) {
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    this.list.forEach((l, i) => {
      let lv = l.on ? 1 : 0;
      if (l.on && l.flick) { const f = Math.sin(t * 13 + l.phase) * Math.sin(t * 7.3 + l.phase * 2); lv = f > 0.55 ? 0.15 : f < -0.8 ? 0.4 : 1; }
      if (l.surge) lv *= l.surge;
      this.level[i] = lv;
      c.setRGB(0.12 + 1.6 * lv, 0.1 + 1.05 * lv, 0.08 + 0.45 * lv);
      this.heads.setColorAt(i, c);
      const s = lv > 0.01 ? 16 * (0.7 + 0.3 * lv) : 0.0001;
      m4.makeScale(s, 1, s); m4.setPosition(l.hx, 0.04, l.hz);
      this.pools.setMatrixAt(i, m4);
    });
    this.heads.instanceColor.needsUpdate = true;
    this.pools.instanceMatrix.needsUpdate = true;
  }
  update(dt, t, px, pz) {
    this.t += dt;
    if (this.t > 0.05) { this.t = 0; this.refresh(t); }
    // assign the real point lights to the nearest lit lamps
    const cand = [];
    this.list.forEach((l, i) => { if (this.level[i] > 0.05) { const d = (l.hx - px) ** 2 + (l.hz - pz) ** 2; if (d < 120 * 120) cand.push([d, i]); } });
    cand.sort((a, b) => a[0] - b[0]);
    this.lights.forEach((pl, k) => {
      const c = cand[k];
      if (!c) { pl.intensity = 0; return; }
      const l = this.list[c[1]];
      pl.position.set(l.hx, 6.0, l.hz);
      pl.intensity = 260 * this.level[c[1]];
    });
  }
  // lamps near a point flicker out (ghost presence)
  killNear(x, z, r) {
    for (const l of this.list) if (l.on && (l.x - x) ** 2 + (l.z - z) ** 2 < r * r) { l.flick = true; l.dying = (l.dying || 0) + 1; if (l.dying > 40) l.on = false; }
  }
  burst(name) {
    for (const l of this.list) if (l.scripted === name) { l.on = false; return l; }
    return null;
  }
}

// ---------------- candle field around the cetiya (lit during the ritual) ----------------
export class CandleField {
  constructor(ctx, T) {
    const { scene } = ctx;
    const pos = [], ang = [], ph = [];
    for (let ring = 0; ring < 18; ring++) {
      const R = 128 + ring * 2.6;
      const n = Math.floor((Math.PI * 2 * R) / 1.9);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + ring * 0.11;
        pos.push(R * Math.cos(a), 0.32, R * Math.sin(a));
        ang.push(((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2));
        ph.push(Math.random() * 100);
      }
    }
    // candle bodies on the steps' base and the plaza
    const n = pos.length / 3;
    const body = new THREE.CylinderGeometry(0.03, 0.03, 0.26, 6).translate(0, 0.13, 0);
    const bm = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ color: 0xf2e9d0, roughness: 0.6 }), n);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { m4.makeTranslation(pos[i * 3], 0.03, pos[i * 3 + 2]); bm.setMatrixAt(i, m4); }
    bm.computeBoundingSphere();
    bm.visible = false;
    scene.add(bm);
    this.bodies = bm;
    // flames as point sprites
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aAng', new THREE.Float32BufferAttribute(ang, 1));
    g.setAttribute('aPh', new THREE.Float32BufferAttribute(ph, 1));
    this.uniforms = { uTime: { value: 0 }, uLit: { value: 0 }, uStart: { value: 0 }, uAll: { value: 0 }, uTex: { value: T.flame }, uScale: { value: 300 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aAng; attribute float aPh; uniform float uTime, uLit, uStart, uAll, uScale; varying float vA;
        void main(){ float rel = mod(aAng - uStart + 12.566371, 6.2831853); float lit = max(step(rel, uLit), uAll); vA = lit * (0.75 + 0.25 * sin(uTime * 9.0 + aPh));
          vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
          gl_PointSize = lit * uScale * 0.11 / -mv.z; }`,
      fragmentShader: `uniform sampler2D uTex; varying float vA; void main(){ vec4 t = texture2D(uTex, vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y)); if (vA < 0.01) discard; gl_FragColor = vec4(t.rgb * vA * 1.6, t.a * vA); }`,
    });
    this.points = new THREE.Points(g, mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    scene.add(this.points);
  }
  show(v) { this.points.visible = v; this.bodies.visible = v; }
  update(t, start, litAngle, all, viewH) { this.uniforms.uTime.value = t; this.uniforms.uStart.value = start; this.uniforms.uLit.value = litAngle; this.uniforms.uAll.value = all; this.uniforms.uScale.value = viewH; }
}

// lotus pads in the ponds of the Khun Yay island and the Mongkol hall
export function buildLotus(ctx) {
  const { scene, mask, data } = ctx;
  const r = rng(13);
  const pads = [];
  const zones = [[1206, 1237, 140], [6, 1600, 110]];
  for (const [cx, cz, R] of zones) for (let i = 0; i < 900; i++) {
    const x = cx + (r() - 0.5) * R * 2, z = cz + (r() - 0.5) * R * 2;
    if (mask.has(x, z, M.WATER) && !mask.near(x, z, 2, M.ROAD) && mask.has(x + 2, z, M.WATER) && mask.has(x - 2, z, M.WATER)) pads.push([x, z, 0.35 + r() * 0.5, r() * 6.28]);
  }
  const g = new THREE.CircleGeometry(1, 12, 0.3, Math.PI * 2 - 0.3); g.rotateX(-Math.PI / 2); g.translate(0, 0.09, 0);
  const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x1f3a1c, roughness: 0.6, side: THREE.DoubleSide }), pads.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
  pads.forEach(([x, z, sc, a], i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a); s.set(sc, 1, sc); v.set(x, 0, z); m4.compose(v, q, s); im.setMatrixAt(i, m4); });
  im.computeBoundingSphere(); im.receiveShadow = true;
  scene.add(im);
}
