// Ground, meditation plaza, ponds, canals, bridges and the temple boundary wall,
// all generated from the OpenStreetMap-derived map data.
import * as THREE from 'three';
import { walls, cap, merge, mesh, box } from './geom.js';
import { LandMask, M } from './mask.js';
import { PLAY, MASK_BOUNDS, SPLAT_BOUNDS, RING, UBOSOT_DECK, CENTENNIAL_PODIUM as PD, ISLAND, WDC_TOWERS, SHEDS, stadiumPoly } from './config.js';
import { SOLID, WATER as CWATER, GHOST } from '../collision.js';
import { buildRoadMarks } from './roads.js';
import { pointInPoly, distToSeg, polyBounds } from '../util.js';

export function inPlay(x, z) { return pointInPoly(x, z, PLAY); }

export function buildMask(data) {
  const B = MASK_BOUNDS;
  const mask = new LandMask(B.x0, B.z0, B.x1, B.z1, 2);
  const L = data.landmarks;
  for (const b of data.buildings) mask.fillPoly([b.o, ...b.h], M.BUILDING);
  for (const k of ['wdc', 'dining', 'khunyay', 'ubosot', 'sixty']) if (L[k]) mask.fillPoly([L[k].o], M.STRUCT);
  mask.fillPoly([[[PD.x0, PD.z0], [PD.x1, PD.z0], [PD.x1, PD.z1], [PD.x0, PD.z1]]], M.STRUCT);
  mask.fillPoly([stadiumPoly(UBOSOT_DECK, 24, 5)], M.STRUCT);
  mask.fillCircle(ISLAND.x, ISLAND.z, ISLAND.r + 1.5, M.STRUCT);
  for (const t of WDC_TOWERS) mask.fillPoly([[[t.x0, t.z0], [t.x1, t.z0], [t.x1, t.z1], [t.x0, t.z1]]], M.STRUCT);
  for (const t of SHEDS) mask.fillPoly([[[t.x0, t.z0], [t.x1, t.z0], [t.x1, t.z1], [t.x0, t.z1]]], M.STRUCT | M.PAVED);
  if (L.mongkol) mask.fillCircle(L.mongkol.c[0], L.mongkol.c[1], L.mongkol.r, M.STRUCT | M.PAVED);
  mask.fillCircle(0, 0, 124, M.STRUCT);
  mask.fillPoly([L.plaza.o], M.PLAZA | M.PAVED);
  mask.fillPoly([L.ring.o, ...L.ring.h], M.PAVED | M.STRUCT);
  for (const w of data.water) mask.fillPoly([w.o, ...w.h], M.WATER);
  for (const c of data.canals) mask.strokeLine(c.l, c.w, M.WATER);
  for (const r of data.roads) mask.strokeLine(r.l, r.w, M.ROAD);
  for (const p of data.parking) mask.fillPoly([p.o], M.PAVED);
  // outside the walkable grounds
  const tmp = new LandMask(B.x0, B.z0, B.x1, B.z1, 2);
  tmp.fillPoly([PLAY], 1);
  for (let i = 0; i < mask.d.length; i++) if (!tmp.d[i]) mask.d[i] |= M.OUT;
  return mask;
}

// Bridge corridors: explicit OSM bridges + every road that crosses water.
function bridgeCorridors(data, mask) {
  const out = [];
  for (const b of data.bridges) {
    const [a, c] = [b[0], b[b.length - 1]];
    const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
    out.push({ a: [a[0] - (dx / l) * 2, a[1] - (dz / l) * 2], b: [c[0] + (dx / l) * 2, c[1] + (dz / l) * 2], hw: 2.4 });
  }
  for (const r of data.roads) {
    if (r.c === 'footway' && r.w < 3) continue;
    for (let i = 0; i < r.l.length - 1; i++) {
      const [ax, az] = r.l[i], [bx, bz] = r.l[i + 1];
      const len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 1.5);
      let inW = false, s0 = 0;
      for (let k = 0; k <= n; k++) {
        const t = k / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
        const w = mask.has(x, z, M.WATER);
        if (w && !inW) { inW = true; s0 = Math.max(0, t - 3 / len); }
        if ((!w || k === n) && inW) {
          inW = false;
          const s1 = Math.min(1, t + 3 / len);
          out.push({ a: [ax + (bx - ax) * s0, az + (bz - az) * s0], b: [ax + (bx - ax) * s1, az + (bz - az) * s1], hw: Math.max(2.4, r.w / 2 + 0.6), road: true });
        }
      }
    }
  }
  return out;
}

function inCorridor(x, z, cors) {
  for (const c of cors) if (distToSeg(x, z, c.a[0], c.a[1], c.b[0], c.b[1]) < c.hw) return c;
  return null;
}

export function buildGround(ctx) {
  const { scene, col, T, data, mask } = ctx;
  const L = data.landmarks;

  // ---------- splat map painted on a canvas: R = asphalt, G = concrete paving ----------
  const S = SPLAT_BOUNDS;
  const W = 2048, H = Math.round((2048 * (S.z1 - S.z0)) / (S.x1 - S.x0));
  const sc = W / (S.x1 - S.x0);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const P = (x, z) => [(x - S.x0) * sc, (z - S.z0) * sc];
  const path = (pts, close) => { g.beginPath(); pts.forEach((p, i) => { const [x, y] = P(p[0], p[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); if (close) g.closePath(); };
  g.globalCompositeOperation = 'lighter';
  // paving: ring floor, plaza margins, parking, aprons around temple buildings
  g.fillStyle = 'rgb(0,255,0)';
  path(L.ring.o, true); g.fill();
  for (const p of data.parking) { path(p.o, true); g.fill(); }
  g.lineJoin = 'round';
  g.strokeStyle = 'rgb(0,200,0)';
  for (const b of data.buildings) {
    const bb = polyBounds(b.o);
    if (!pointInPoly((bb.x0 + bb.x1) / 2, (bb.z0 + bb.z1) / 2, PLAY)) continue;
    g.lineWidth = 5 * sc; path(b.o, true); g.stroke(); g.fill();
  }
  for (const k of ['wdc', 'dining']) { g.lineWidth = 14 * sc; path(L[k].o, true); g.stroke(); g.fill(); }
  g.lineWidth = 16 * sc; path([[PD.x0, PD.z0], [PD.x1, PD.z0], [PD.x1, PD.z1], [PD.x0, PD.z1]], true); g.stroke(); g.fill();
  g.lineWidth = 7 * sc; path(stadiumPoly(UBOSOT_DECK, 24), true); g.stroke(); g.fill();
  g.beginPath(); { const [x, y] = P(0, 0); g.arc(x, y, 135 * sc, 0, Math.PI * 2); } g.fill();
  g.beginPath(); { const [x, y] = P(L.mongkol.c[0], L.mongkol.c[1]); g.arc(x, y, (L.mongkol.r + 6) * sc, 0, Math.PI * 2); } g.fill();
  // roads
  g.globalCompositeOperation = 'source-over';
  g.lineCap = 'round';
  for (const r of data.roads) {
    g.strokeStyle = r.c === 'footway' ? 'rgb(40,230,0)' : 'rgb(255,0,0)';
    g.lineWidth = r.w * sc; path(r.l, false); g.stroke();
  }
  // soften slightly
  const cv2 = document.createElement('canvas'); cv2.width = W; cv2.height = H;
  const g2 = cv2.getContext('2d'); g2.filter = 'blur(1px)'; g2.drawImage(cv, 0, 0);
  const splat = new THREE.CanvasTexture(cv2);
  splat.colorSpace = THREE.NoColorSpace; splat.flipY = false;
  splat.minFilter = THREE.LinearMipmapLinearFilter; splat.anisotropy = 4;
  ctx.splatCanvas = cv;

  const groundMat = new THREE.MeshStandardMaterial({ map: T.grass, roughness: 0.95, metalness: 0 });
  groundMat.userData.uniforms = { splat: { value: splat }, asphaltMap: { value: T.asphalt }, concMap: { value: T.concrete }, splatO: { value: new THREE.Vector2(S.x0, S.z0) }, splatS: { value: new THREE.Vector2(S.x1 - S.x0, S.z1 - S.z0) }, wet: { value: 0.35 } };
  groundMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, groundMat.userData.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vXZ;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vXZ; uniform sampler2D splat, asphaltMap, concMap; uniform vec2 splatO, splatS; uniform float wet;')
      .replace('#include <map_fragment>', `
  vec2 suv = (vXZ - splatO) / splatS;
  vec4 sp = (suv.x > 0.0 && suv.y > 0.0 && suv.x < 1.0 && suv.y < 1.0) ? texture2D(splat, suv) : vec4(0.0);
  vec3 cg = texture2D(map, vXZ / 7.0).rgb * mix(0.75, 1.15, texture2D(map, vXZ / 97.0).g * 2.0);
  vec3 ca = texture2D(asphaltMap, vXZ / 6.0).rgb;
  vec3 cc = texture2D(concMap, vXZ / 4.0).rgb * 0.9;
  vec3 gcol = mix(cg, cc, sp.g);
  gcol = mix(gcol, ca, sp.r);
  diffuseColor.rgb *= gcol;
  float hard = max(sp.r, sp.g);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.95, mix(0.8, 0.35, wet * (0.5 + 0.5 * texture2D(asphaltMap, vXZ / 23.0).r)), hard);');
  };
  const groundGeo = new THREE.PlaneGeometry(4200, 4400, 1, 1);
  groundGeo.rotateX(-Math.PI / 2);
  groundGeo.translate(500, 0, 600);
  const ground = mesh(groundGeo, groundMat, { cast: false });
  ground.name = 'ground';
  scene.add(ground);

  // ---------- Lan Dhamma: the 700 m meditation plaza ----------
  const plazaMat = new THREE.MeshStandardMaterial({ map: T.plaza, normalMap: T.plazaN, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.55, color: 0xd8d6d0 });
  plazaMat.map.repeat.set(1, 1);
  const pg = cap(L.plaza.o, 0.03, { uvScale: 8 });
  scene.add(mesh(pg, plazaMat, { cast: false }));

  // ---------- water ----------
  const cors = bridgeCorridors(data, mask);
  ctx.bridges = cors;
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x0a1418, roughness: 0.06, metalness: 0.0, normalMap: T.waterN, normalScale: new THREE.Vector2(0.25, 0.25), envMapIntensity: 1.2 });
  T.waterN.repeat.set(1 / 12, 1 / 12);
  ctx.waterMat = waterMat;
  const wg = [], curbs = [];
  const near = (pts) => { const b = polyBounds(pts); return b.x1 > -1200 && b.x0 < 2200 && b.z1 > -1300 && b.z0 < 2300; };
  for (const w of data.water) {
    if (!near(w.o)) continue;
    const c = cap(w.o, 0.06, { holes: w.h, uvScale: 1 });
    if (c) wg.push(c);
    for (const ring of [w.o, ...w.h]) curbs.push(walls(ring, -0.1, 0.32, { uvScale: 4 }));
  }
  // canals as strips
  for (const c of data.canals) {
    for (let i = 0; i < c.l.length - 1; i++) {
      const [ax, az] = c.l[i], [bx, bz] = c.l[i + 1];
      const len = Math.hypot(bx - ax, bz - az); if (len < 0.1) continue;
      const nx = -(bz - az) / len * c.w / 2, nz = (bx - ax) / len * c.w / 2;
      const quad = [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
      const q = cap(quad, 0.05, { uvScale: 1 }); if (q) wg.push(q);
    }
  }
  const water = mesh(merge(wg), waterMat, { cast: false });
  water.name = 'water';
  scene.add(water);
  const curbMat = new THREE.MeshStandardMaterial({ map: T.concrete, color: 0xa8a49a, roughness: 0.8, side: THREE.DoubleSide });
  scene.add(mesh(merge(curbs), curbMat, { cast: false }));

  // water edges block the player except across bridges
  const addEdge = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(len / 1.0));
    let run = null;
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n;
      const blocked = !inCorridor(x, z, cors);
      if (blocked && !run) run = [x, z];
      if ((!blocked || k === n) && run) {
        const ex = blocked ? x : ax + ((bx - ax) * (k - 1)) / n, ez = blocked ? z : az + ((bz - az) * (k - 1)) / n;
        if (Math.hypot(ex - run[0], ez - run[1]) > 0.05) col.addSeg(run[0], run[1], ex, ez, SOLID | CWATER);
        run = null;
      }
    }
  };
  const playB = polyBounds(PLAY);
  const relevant = (x, z) => x > playB.x0 - 30 && x < playB.x1 + 30 && z > playB.z0 - 30 && z < playB.z1 + 30;
  for (const w of data.water) for (const ring of [w.o, ...w.h]) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if (relevant(a[0], a[1]) || relevant(b[0], b[1])) addEdge(a[0], a[1], b[0], b[1]);
    }
  }
  for (const c of data.canals) for (let i = 0; i < c.l.length - 1; i++) {
    const [ax, az] = c.l[i], [bx, bz] = c.l[i + 1];
    if (!relevant(ax, az) && !relevant(bx, bz)) continue;
    const len = Math.hypot(bx - ax, bz - az); if (len < 0.1) continue;
    const nx = -(bz - az) / len * c.w / 2, nz = (bx - ax) / len * c.w / 2;
    addEdge(ax + nx, az + nz, bx + nx, bz + nz);
    addEdge(ax - nx, az - nz, bx - nx, bz - nz);
  }

  // bridge decks + railings
  const deck = [], rails = [];
  for (const c of cors) {
    const [ax, az] = c.a, [bx, bz] = c.b;
    const len = Math.hypot(bx - ax, bz - az); if (len < 1) continue;
    // only over water
    let wet = false; for (let t = 0; t <= 1; t += 0.1) if (mask.has(ax + (bx - ax) * t, az + (bz - az) * t, M.WATER)) wet = true;
    if (!wet) continue;
    const ang = Math.atan2(bz - az, bx - ax), cx = (ax + bx) / 2, cz = (az + bz) / 2;
    const dg = new THREE.BoxGeometry(len, 0.3, c.hw * 2); dg.rotateY(-ang); dg.translate(cx, 0.08, cz); deck.push(dg);
    for (const s of [-1, 1]) {
      const ox = -Math.sin(ang) * c.hw * s, oz = Math.cos(ang) * c.hw * s;
      const rg = new THREE.BoxGeometry(len * 0.8, 0.9, 0.25); rg.rotateY(-ang); rg.translate(cx + ox, 0.55, cz + oz); rails.push(rg);
      col.addSeg(cx + ox - Math.cos(ang) * len * 0.4, cz + oz - Math.sin(ang) * len * 0.4, cx + ox + Math.cos(ang) * len * 0.4, cz + oz + Math.sin(ang) * len * 0.4, SOLID);
    }
  }
  const bridgeMat = new THREE.MeshStandardMaterial({ map: T.concrete, color: 0x8a8680, roughness: 0.85 });
  if (deck.length) scene.add(mesh(merge([...deck, ...rails]), bridgeMat, { cast: false }));

  // ---------- temple boundary wall ----------
  const wallG = [];
  for (let i = 0; i < PLAY.length; i++) {
    const a = PLAY[i], b = PLAY[(i + 1) % PLAY.length];
    col.addSeg(a[0], a[1], b[0], b[1], SOLID | GHOST);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(len / 4);
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const x0 = a[0] + (b[0] - a[0]) * t0, z0 = a[1] + (b[1] - a[1]) * t0, x1 = a[0] + (b[0] - a[0]) * t1, z1 = a[1] + (b[1] - a[1]) * t1;
      if (mask.has((x0 + x1) / 2, (z0 + z1) / 2, M.WATER)) continue;
      const ang = Math.atan2(z1 - z0, x1 - x0);
      wallG.push(box(Math.hypot(x1 - x0, z1 - z0) + 0.02, 2.4, 0.35, (x0 + x1) / 2, 1.2, (z0 + z1) / 2, -ang));
      wallG.push(box(Math.hypot(x1 - x0, z1 - z0) + 0.02, 0.15, 0.5, (x0 + x1) / 2, 2.45, (z0 + z1) / 2, -ang));
    }
  }
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.9 });
  scene.add(mesh(merge(wallG), wallMat, { cast: false }));

  // lines on the roads, kerbs along the bigger ones
  ctx.roadMarks = buildRoadMarks(ctx);

  return { ground, water, waterMat, groundMat };
}
