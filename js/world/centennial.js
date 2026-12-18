// อาคาร 100 ปี คุณยายอาจารย์ฯ — the Master Nun Chand Khonnokyoong Centennial Building (2017):
// a sphere wrapped in a woven, takraw-ball-like white lattice over dark glass, set on a
// terraced podium of white floor bands and ribbon windows. Pali school, assembly hall and
// temple offices. The sphere is the OSM circle; its structure sits on a transfer floor
// 27.5 m above ground (structural paper, TCI Thai Journals).
import * as THREE from 'three';
import { walls, cap, merge, mesh } from './geom.js';
import { SOLID, OPAQUE } from '../collision.js';
import { canvas } from '../textures.js';
import { CENTENNIAL_PODIUM as PD } from './config.js';

function facadeTextures() {
  // 12 m x 5.5 m storey: white floor band and parapet, dark ribbon glazing with mullions
  const W = 512, H = 256, c = canvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#e9e7e1'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#18222b'; g.fillRect(0, H * 0.24, W, H * 0.66);
  g.fillStyle = 'rgba(120,150,170,0.18)'; g.fillRect(0, H * 0.24, W, H * 0.2);
  g.fillStyle = '#9aa0a4';
  for (let k = 0; k <= 8; k++) g.fillRect((k * W) / 8 - 3, H * 0.24, 6, H * 0.66);
  g.fillStyle = '#c9c6bf'; g.fillRect(0, H * 0.22, W, 5);
  // night: a scatter of lit panes over a 96 m stretch so the pattern does not repeat visibly
  const e = canvas(1024, 64), ge = e.getContext('2d');
  ge.fillStyle = '#000'; ge.fillRect(0, 0, 1024, 64);
  let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  for (let k = 0; k < 64; k++) if (rnd() < 0.16) { ge.fillStyle = rnd() < 0.6 ? '#ffcf8a' : '#c8d8ff'; ge.fillRect(k * 16 + 1, 64 * 0.27, 14, 64 * 0.6); }
  const t = new THREE.CanvasTexture(c), te = new THREE.CanvasTexture(e);
  for (const x of [t, te]) { x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 8; x.repeat.set(1 / 12, 1 / 5.5); }
  te.repeat.set(1 / 96, 1 / 5.5);
  t.colorSpace = te.colorSpace = THREE.SRGBColorSpace;
  return { t, te };
}

function medallion() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#f2f2ee'; g.beginPath(); g.arc(128, 128, 127, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1d5ea6'; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.fill();
  const gr = g.createRadialGradient(110, 104, 6, 128, 128, 62);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.6, '#cfe6ff'); gr.addColorStop(1, '#7fb0e0');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 62, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#f2f2ee'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 84, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Geodesic lattice: the icosahedron's 20 faces, each divided into a triangular grid of
// frequency F; a fragment finds its face, projects onto it and draws the grid lines.
function latticeMaterial(R, F = 9) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.5, roughness: 0.2, envMapIntensity: 1.3 });
  const phi = (1 + Math.sqrt(5)) / 2;
  const V = [];
  for (const a of [-1, 1]) for (const b of [-phi, phi]) V.push(new THREE.Vector3(0, a, b), new THREE.Vector3(a, b, 0), new THREE.Vector3(b, 0, a));
  const faces = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    if ([V[i].distanceTo(V[j]), V[j].distanceTo(V[k]), V[i].distanceTo(V[k])].every((d) => Math.abs(d - 2) < 1e-6)) faces.push([V[i], V[j], V[k]].map((v) => v.clone().normalize()));
  }
  const nrm = [], inv = [];
  for (const [A, B, C] of faces) {
    const n = A.clone().add(B).add(C).normalize();
    nrm.push(n);
    inv.push(new THREE.Matrix3().set(A.x, B.x, C.x, A.y, B.y, C.y, A.z, B.z, C.z).invert());
  }
  m.userData.uniforms = { latR: { value: R }, latF: { value: F }, latN: { value: nrm }, latInv: { value: inv }, latD: { value: faces[0][0].dot(nrm[0]) } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSph;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSph = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
uniform float latR, latF, latD; uniform vec3 latN[20]; uniform mat3 latInv[20]; varying vec3 vSph;
float hash13(vec3 p3) { p3 = fract(p3 * 0.1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }`)
      .replace('#include <map_fragment>', `
  vec3 sn = normalize(vSph);
  float best = -2.0; vec3 bc = vec3(0.0); float fid = 0.0;
  for (int i = 0; i < 20; i++) {
    float d = dot(sn, latN[i]);
    if (d > best) { best = d; bc = latInv[i] * (sn * (latD / d)); fid = float(i); }
  }
  vec3 g = bc * latF;
  vec3 dl = abs(fract(g + 0.5) - 0.5);
  vec3 w = fwidth(g) * 0.8;
  vec3 ln = 1.0 - smoothstep(vec3(0.07) - w, vec3(0.07) + w, dl);
  float lat = max(ln.x, max(ln.y, ln.z));
  float lit = step(0.955, hash13(vec3(floor(g.xy), fid))) * (1.0 - lat) * step(-0.25, sn.y);
  diffuseColor.rgb = mix(vec3(0.06, 0.085, 0.11), vec3(0.93, 0.93, 0.9), lat);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.14, 0.55, lat);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(0.6, 0.05, lat);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.8, 0.52) * lit * 0.35 + vec3(0.85, 0.9, 1.0) * lat * 0.06;');
  };
  m.customProgramCacheKey = () => 'lattice';
  return m;
}

export function buildCentennial(ctx) {
  const { scene, col, data } = ctx;
  const [cx, cz] = data.landmarks.centennial.c, R = data.landmarks.centennial.r;
  const TIER = 5.5, N = 4, INSET = 5;
  const { t, te } = facadeTextures();
  const facade = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: te, emissiveIntensity: 0.35, roughness: 0.5, metalness: 0.1 });
  const roofMat = new THREE.MeshStandardMaterial({ map: ctx.T.concrete, color: 0xb8b5ae, roughness: 0.85 });
  const fw = [], rf = [];
  for (let k = 0; k < N; k++) {
    const i = k * INSET;
    const r = [[PD.x0 + i, PD.z0 + i], [PD.x1 - i, PD.z0 + i], [PD.x1 - i, PD.z1 - i], [PD.x0 + i, PD.z1 - i]];
    fw.push(walls(r, k * TIER, (k + 1) * TIER, { uvScale: 1 }));
    rf.push(cap(r, (k + 1) * TIER, { uvScale: 4 }));
  }
  scene.add(mesh(merge(fw), facade));
  scene.add(mesh(merge(rf), roofMat, { cast: false }));
  col.addPoly([[PD.x0, PD.z0], [PD.x1, PD.z0], [PD.x1, PD.z1], [PD.x0, PD.z1]], SOLID | OPAQUE);

  // the sphere, rising from the podium's top terrace
  const top = N * TIER, cy = top + 0.4 * R;
  const th = Math.acos(Math.max(-1, (top - 0.5 - cy) / R));
  const sg = new THREE.SphereGeometry(R, 128, 72, 0, Math.PI * 2, 0, th);
  const sphere = mesh(sg, latticeMaterial(R), { cast: true });
  sphere.position.set(cx, cy, cz);
  sphere.material.fog = true;
  scene.add(sphere);
  // round emblem on the west face
  const el = 0.2, md = new THREE.Mesh(new THREE.CircleGeometry(6.5, 48), new THREE.MeshStandardMaterial({ map: medallion(), roughness: 0.5, emissive: 0xffffff, emissiveMap: null, emissiveIntensity: 0 }));
  md.position.set(cx - Math.cos(el) * (R + 0.6), cy + Math.sin(el) * (R + 0.6), cz);
  md.lookAt(cx - Math.cos(el) * (R + 10), cy + Math.sin(el) * (R + 10), cz);
  scene.add(md);
  ctx.centennial = { x: cx, z: cz, R, cy };
}
