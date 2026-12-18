// Maha Dhammakaya Cetiya (มหาธรรมกายเจดีย์), real footprint 246 m across (OSM).
// Three zones, from published descriptions of the monument:
//   Sangha-ratanam  – 22 descending ring steps of granite      (r 123 → 96 m)
//   Dhamma-ratanam  – white sloping ring                        (r 96 → 80 m)
//   Buddha-ratanam  – golden sloping terrace + dome, 108 m wide and 32.4 m high,
//                     clad with ~300,000 small Dhammakaya Buddha images.
import * as THREE from 'three';
import { ringBand, lathe, merge, mesh } from './geom.js';
import { SOLID, OPAQUE } from '../collision.js';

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
