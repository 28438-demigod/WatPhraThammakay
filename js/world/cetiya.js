// Maha Dhammakaya Cetiya (มหาธรรมกายเจดีย์), real footprint 246 m across (OSM).
// Three zones, from published descriptions of the monument:
//   Sangha-ratanam  – 22 descending ring steps of granite      (r 123 → 96 m)
//   Dhamma-ratanam  – white sloping ring                        (r 96 → 80 m)
//   Buddha-ratanam  – golden sloping terrace + dome, 108 m wide and 32.4 m high,
//                     clad with ~300,000 small Dhammakaya Buddha images.
import * as THREE from 'three';
import { ringBand, lathe, merge, mesh, box, cyl } from './geom.js';
import { SOLID, OPAQUE } from '../collision.js';
import { canvas, FONT_TH } from '../textures.js';

export const CETIYA = {
  rOuter: 123, rSangha: 96, rDhamma: 80, rDome: 54,
  ySangha: 5.5, yDhamma: 7.5, yGold: 13, yTop: 32.4, steps: 22,
};

// floor height on the cetiya (smooth ramp over the steps so walking feels natural)
export function cetiyaFloor(x, z) {
  const C = CETIYA, r = Math.hypot(x, z);
  if (r > C.rOuter) return null;
  if (r >= C.rSangha) return ((C.rOuter - r) / (C.rOuter - C.rSangha)) * C.ySangha;
  if (r >= C.rDhamma) return C.ySangha + ((C.rSangha - r) / (C.rSangha - C.rDhamma)) * (C.yDhamma - C.ySangha);
  return C.yDhamma;
}

function buddhaMaterial(T, mode, params) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.35, envMapIntensity: 1.4 });
  m.userData.uniforms = {
    budTex: { value: T.buddha }, budMode: { value: mode }, budGlow: { value: 0 },
    budR: { value: params.R || 1 }, budPhi0: { value: params.phi0 || 0 }, budR0: { value: params.r0 || 0 }, budR1: { value: params.r1 || 0 }, budLen: { value: params.len || 1 },
    rowH: { value: 0.3 }, imgW: { value: 0.22 },
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float arc;\nvarying float vArc;\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvArc = arc; vLocal = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D budTex; uniform float budMode, budR, budPhi0, budR0, budR1, budLen, rowH, imgW, budGlow;
varying float vArc; varying vec3 vLocal;
vec3 bumpN( vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDirection ) {
  vec3 vSigmaX = dFdx( surf_pos.xyz ); vec3 vSigmaY = dFdy( surf_pos.xyz ); vec3 vN = surf_norm;
  vec3 R1 = cross( vSigmaY, vN ); vec3 R2 = cross( vN, vSigmaX );
  float fDet = dot( vSigmaX, R1 ) * faceDirection;
  vec3 vGrad = sign( fDet ) * ( dHdxy.x * R1 + dHdxy.y * R2 );
  return normalize( abs( fDet ) * surf_norm - vGrad );
}`)
      .replace('#include <map_fragment>', `
  float row = floor(vArc / rowH);
  float sc = (row + 0.5) * rowH;
  float rr = budMode < 0.5 ? budR * sin(budPhi0 - sc / budR) : mix(budR0, budR1, clamp(sc / budLen, 0.0, 1.0));
  float nImg = max(1.0, floor(6.2831853 * rr / imgW));
  float th = atan(vLocal.z, vLocal.x) / 6.2831853;
  float u1 = (th + 0.5) * nImg, u2 = fract(th + 1.0) * nImg;
  vec2 g1 = vec2(dFdx(u1), dFdy(u1)), g2 = vec2(dFdx(u2), dFdy(u2));
  vec2 gu = dot(g1, g1) < dot(g2, g2) ? g1 : g2;
  float vv = vArc / rowH;
  vec2 gv = vec2(dFdx(vv), dFdy(vv));
  vec2 cuv = vec2(fract(u1 + mod(row, 2.0) * 0.5), fract(vv));
  vec4 bud = textureGrad(budTex, cuv, vec2(gu.x, gv.x), vec2(gu.y, gv.y));
  float isGold = smoothstep(0.15, 0.55, bud.a);
  diffuseColor.rgb *= mix(bud.rgb * 0.6, bud.rgb, isGold);
`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.8, 0.3, isGold);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.35, 1.0, isGold);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  float bfade = 1.0 - smoothstep(12.0, 55.0, length(vViewPosition));
  normal = bumpN(-vViewPosition, normal, vec2(dFdx(bud.a), dFdy(bud.a)) * 2.5 * bfade, faceDirection);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += bud.rgb * isGold * budGlow;');
  };
  m.customProgramCacheKey = () => 'buddha' + mode;
  return m;
}

export function buildCetiya(ctx) {
  const { scene, col, T } = ctx;
  const C = CETIYA;
  const group = new THREE.Group();
  group.name = 'cetiya';

  // --- Sangha-ratanam: 22 granite steps ---
  const stepGeos = [];
  const tread = (C.rOuter - C.rSangha) / C.steps, rise = C.ySangha / C.steps;
  for (let i = 0; i < C.steps; i++) {
    const r = C.rOuter - i * tread, y = i * rise;
    stepGeos.push(ringBand(r, y, r, y + rise, 160, { uvScale: 1.5 }));           // riser
    stepGeos.push(ringBand(r, y + rise, r - tread, y + rise, 160, { uvScale: 1.5 })); // tread
  }
  const granite = new THREE.MeshStandardMaterial({ map: T.granite, color: 0x9a9a98, roughness: 0.7, metalness: 0 });
  group.add(mesh(merge(stepGeos), granite, { cast: false }));

  // --- Dhamma-ratanam: white sloping ring + parapet ---
  const marble = new THREE.MeshStandardMaterial({ map: T.marble, color: 0xe8e6e0, roughness: 0.45 });
  const dham = [
    ringBand(C.rSangha, C.ySangha, C.rDhamma + 0.6, C.yDhamma, 160, { uvScale: 3 }),
    ringBand(C.rDhamma + 0.6, C.yDhamma, C.rDhamma + 0.6, C.yDhamma + 0.75, 160, { uvScale: 1 }),
    ringBand(C.rDhamma + 0.6, C.yDhamma + 0.75, C.rDhamma, C.yDhamma + 0.75, 160, { uvScale: 1 }),
  ];
  group.add(mesh(merge(dham), marble, { cast: false }));

  // --- Buddha-ratanam: golden terrace with rows of images ---
  const slopeLen = Math.hypot(C.rDhamma - C.rDome, C.yGold - C.yDhamma);
  const slopeGeo = ringBand(C.rDhamma, C.yDhamma + 0.75, C.rDome, C.yGold, 360, { uvScale: 2 });
  const slopeMat = buddhaMaterial(T, 1, { r0: C.rDhamma, r1: C.rDome, len: slopeLen });
  const slope = mesh(slopeGeo, slopeMat, { cast: false });
  group.add(slope);

  // --- the dome: spherical cap 108 m wide rising to 32.4 m ---
  const h = C.yTop - C.yGold, R = (C.rDome * C.rDome + h * h) / (2 * h), yc = C.yTop - R;
  const phi0 = Math.asin(C.rDome / R);
  const prof = [];
  const N = 90;
  for (let i = 0; i <= N; i++) { const phi = phi0 * (1 - i / N); prof.push([R * Math.sin(phi), yc + R * Math.cos(phi)]); }
  const domeGeo = lathe(prof, 256, { uvScale: 2 });
  const domeMat = buddhaMaterial(T, 0, { R, phi0 });
  const dome = mesh(domeGeo, domeMat, { cast: false });
  group.add(dome);

  buildDetails(ctx, group);
  scene.add(group);
  ctx.cetiyaMats = [slopeMat, domeMat];
  domeMat.fog = false; // the glowing dome stays visible across the grounds as a landmark

  // --- collision & floors ---
  col.addFloor(-C.rOuter, -C.rOuter, C.rOuter, C.rOuter, cetiyaFloor);
  const ring = (r, n, flags) => { const pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([r * Math.cos(a), r * Math.sin(a)]); } col.addPoly(pts, flags); };
  ring(C.rDhamma + 0.45, 128, SOLID);           // parapet: you cannot climb onto the golden terrace
  ring(C.rDome * 0.98, 64, OPAQUE);               // the dome blocks line of sight
  return group;
}

// Details from photos of the monument (Wikimedia Commons, 2006-2010):
// lamp posts with golden ball heads along the edge of the golden terrace, entrance stairs cut
// into the granite steps between white cheek walls, a white portal with a red panel and gold
// emblem, two tall white pylons with floodlights, Buddhist and Thai flags, the green banner,
// and masts with loudspeakers and floodlights on the plaza.
function flagTexture(kind) {
  const c = canvas(192, 128), g = c.getContext('2d');
  if (kind === 'thai') {
    const st = ['#a51931', '#f4f5f8', '#2d2a4a', '#2d2a4a', '#f4f5f8', '#a51931'];
    st.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, (i * 128) / 6, 192, 128 / 6 + 1); });
  } else {
    g.fillStyle = '#f2c230'; g.fillRect(0, 0, 192, 128);
    g.strokeStyle = '#b3261e'; g.fillStyle = '#b3261e'; g.lineWidth = 5;
    g.beginPath(); g.arc(96, 64, 34, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(96, 64, 8, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(96 + 8 * Math.cos(a), 64 + 8 * Math.sin(a)); g.lineTo(96 + 34 * Math.cos(a), 64 + 34 * Math.sin(a)); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function bannerTexture(text, size) {
  const c = canvas(2048, 160), g = c.getContext('2d');
  g.fillStyle = '#b5c934'; g.fillRect(0, 0, 2048, 160);
  g.fillStyle = '#2a2f6e'; g.textAlign = 'center'; g.textBaseline = 'middle';
  do { g.font = `700 ${size}px ${FONT_TH}`; size -= 4; } while (g.measureText(text).width > 1900 && size > 20);
  g.fillText(text, 1024, 84);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function buildDetails(ctx, group) {
  const { col } = ctx;
  const C = CETIYA;
  const white = new THREE.MeshStandardMaterial({ color: 0xf1f0ec, roughness: 0.5 });
  const goldBall = new THREE.MeshStandardMaterial({ color: 0xffd27a, metalness: 0.9, roughness: 0.25, emissive: 0xffb050, emissiveIntensity: 0.35 });
  const ENTR = [Math.PI / 2, -Math.PI / 2]; // south and north stairs
  const nearEntr = (a, w) => ENTR.some((e) => Math.abs(Math.atan2(Math.sin(a - e), Math.cos(a - e))) < w);

  // lamp posts on the golden terrace edge
  const posts = [], balls = [];
  const slopeY = (r) => C.yDhamma + 0.75 + ((C.rDhamma - r) / (C.rDhamma - C.rDome)) * (C.yGold - C.yDhamma - 0.75);
  for (let k = 0; k < 84; k++) {
    const a = (k / 84) * Math.PI * 2, r = C.rDhamma - 1.2, x = r * Math.cos(a), z = r * Math.sin(a), y = slopeY(r);
    posts.push(cyl(0.06, 0.09, 2.4, 6, x, y + 1.2, z));
    balls.push(new THREE.SphereGeometry(0.3, 12, 8).translate(x, y + 2.6, z));
  }
  group.add(mesh(merge(posts), white, { cast: false }));
  group.add(mesh(merge(balls), goldBall, { cast: false }));

  // entrance stairs, portal, pylons
  const st = [], red = [], em = [], dark = [];
  for (const a of ENTR) {
    const c = Math.cos(a), s = Math.sin(a), px = -s, pz = c;
    const at = (r, side, y, w, h, d) => box(d, h, w, r * c + px * side, y, r * s + pz * side, -a);
    // cheek walls following the granite steps (r 124 -> 96)
    for (const side of [-4.4, 4.4]) {
      for (let i = 0; i < C.steps; i++) {
        const r = C.rOuter - (i + 0.5) * ((C.rOuter - C.rSangha) / C.steps), y = ((i + 1) * C.ySangha) / C.steps;
        st.push(at(r, side, y / 2 + 0.45, 0.6, y + 0.9, (C.rOuter - C.rSangha) / C.steps + 0.02));
      }
      const x0 = C.rOuter * c + px * side, z0 = C.rOuter * s + pz * side, x1 = (C.rSangha + 0.5) * c + px * side, z1 = (C.rSangha + 0.5) * s + pz * side;
      col.addSeg(x0, z0, x1, z1, SOLID);
    }
    // white portal at the top of the white ring with a red panel and a gold wheel
    const rp = C.rDhamma + 1.2, yb = C.yDhamma - 0.15;
    for (const side of [-3.6, 3.6]) { st.push(at(rp, side, yb + 2.6, 1.2, 5.2, 1.4)); col.addCircle(rp * c + px * side, rp * s + pz * side, 0.8, SOLID); }
    st.push(at(rp, 0, yb + 5.2, 8.4, 0.9, 1.6));
    dark.push(at(rp - 0.3, 0, yb + 2.4, 6.0, 4.8, 0.2));
    red.push(at(rp + 0.45, 0, yb + 6.6, 5.2, 2.0, 0.2));
    const wheel = new THREE.TorusGeometry(0.62, 0.08, 6, 24); wheel.rotateY(-a + Math.PI / 2);
    wheel.translate((rp + 0.58) * c, yb + 6.6, (rp + 0.58) * s); em.push(wheel);
    for (let k = 0; k < 8; k++) { const sp = new THREE.BoxGeometry(0.06, 1.2, 0.06); sp.rotateX((k / 8) * Math.PI); sp.rotateY(-a + Math.PI / 2); sp.translate((rp + 0.58) * c, yb + 6.6, (rp + 0.58) * s); em.push(sp); }
    // the two tall white pylons with floodlights at the foot of the stairs
    for (const side of [-7.5, 7.5]) {
      st.push(at(C.rOuter + 3.5, side, 7, 2.2, 14, 2.2));
      dark.push(at(C.rOuter + 4.2, side, 14.3, 0.9, 0.6, 0.6));
      col.addCircle((C.rOuter + 3.5) * c + px * side, (C.rOuter + 3.5) * s + pz * side, 1.5, SOLID);
    }
  }
  group.add(mesh(merge(st), white));
  group.add(mesh(merge(red), new THREE.MeshStandardMaterial({ color: 0x9e1b1b, roughness: 0.6 }), { cast: false }));
  group.add(mesh(merge(em), goldBall, { cast: false }));
  group.add(mesh(merge(dark), new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.4 }), { cast: false }));

  // flag poles round the foot of the monument
  const poles = [], flagsY = [], flagsT = [];
  const cloth = () => {
    const g = new THREE.PlaneGeometry(1.8, 1.2, 8, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + 0.9; p.setX(i, x); p.setZ(i, Math.sin(x * 2.6) * 0.12 * x); }
    g.computeVertexNormals();
    return g;
  };
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2 + Math.PI / 28;
    if (nearEntr(a, 0.12)) continue;
    const r = C.rOuter + 2.2, x = r * Math.cos(a), z = r * Math.sin(a);
    poles.push(cyl(0.05, 0.07, 7, 6, x, 3.5, z));
    const f = cloth(); f.rotateY(-a + Math.PI / 2 + 0.6); f.translate(x, 6.3, z);
    (k % 2 ? flagsT : flagsY).push(f);
    col.addCircle(x, z, 0.15, SOLID);
  }
  group.add(mesh(merge(poles), new THREE.MeshStandardMaterial({ color: 0xd8d8d4, metalness: 0.6, roughness: 0.4 }), { cast: false }));
  group.add(mesh(merge(flagsY), new THREE.MeshStandardMaterial({ map: flagTexture('buddhist'), side: THREE.DoubleSide, roughness: 0.9 }), { cast: false }));
  group.add(mesh(merge(flagsT), new THREE.MeshStandardMaterial({ map: flagTexture('thai'), side: THREE.DoubleSide, roughness: 0.9 }), { cast: false }));

  // banners at the foot of the south stair
  const bn = [
    { tex: bannerTexture('Dhammakaya Cetiya : The Cetiya of One Million Lord Buddhas', 96), off: 19, w: 20 },
    { tex: bannerTexture('มหาธรรมกายเจดีย์', 104), off: -19, w: 20 },
  ];
  for (const b of bn) {
    const a = Math.PI / 2, r = C.rOuter + 1.0;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.w * (160 / 2048)), new THREE.MeshStandardMaterial({ map: b.tex, roughness: 0.8, emissive: 0xffffff, emissiveMap: b.tex, emissiveIntensity: 0.04 }));
    const x = r * Math.cos(a) - Math.sin(a) * b.off, z = r * Math.sin(a) + Math.cos(a) * b.off;
    m.position.set(x, 1.6, z); m.lookAt(x * 2, 1.6, z * 2);
    group.add(m);
    group.add(mesh(merge([box(0.12, 2.6, 0.12, x - b.w / 2, 1.3, z), box(0.12, 2.6, 0.12, x + b.w / 2, 1.3, z)]), white, { cast: false }));
    col.addSeg(x - b.w / 2, z - 0.1, x + b.w / 2, z - 0.1, SOLID);
  }

  // loudspeaker and floodlight masts on the plaza
  const mast = [], spk = [];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2 + Math.PI / 12, r = 186, x = r * Math.cos(a), z = r * Math.sin(a);
    mast.push(box(0.35, 13, 0.35, x, 6.5, z), box(2.6, 0.12, 0.12, x, 12.2, z, -a + Math.PI / 2), box(0.12, 0.12, 0.9, x, 13.1, z));
    for (const sd of [-1, 1]) spk.push(box(0.7, 0.9, 0.6, x - Math.sin(a) * sd * 1.0, 11.6, z + Math.cos(a) * sd * 1.0, -a));
    spk.push(box(0.6, 0.45, 0.45, x, 13.6, z, -a));
    col.addCircle(x, z, 0.3, SOLID);
  }
  group.add(mesh(merge(mast), new THREE.MeshStandardMaterial({ color: 0x8a8d90, metalness: 0.7, roughness: 0.45 })));
  group.add(mesh(merge(spk), new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.6 }), { cast: false }));
}
