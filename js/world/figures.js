// Simple, respectful seated figures (Buddha images, the gold statues of the temple's
// revered teachers) and small ritual objects, built from primitives.
import * as THREE from 'three';
import { merge } from './geom.js';

function ellipsoid(rx, ry, rz, x, y, z, seg = 20) {
  const g = new THREE.SphereGeometry(1, seg, Math.max(8, seg / 2));
  g.scale(rx, ry, rz); g.translate(x, y, z);
  return g;
}
function latheY(pts, seg = 32, sz = 1) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  if (sz !== 1) g.scale(1, 1, sz);
  return g;
}
function limb(ax, ay, az, bx, by, bz, r) {
  const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
  const len = a.distanceTo(b);
  const g = new THREE.CapsuleGeometry(r, len, 4, 10);
  const dir = new THREE.Vector3().subVectors(b, a).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
  g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  return g;
}

// kind: 'buddha' | 'monk' | 'nun'. Facing +z. Unit: seated height ~1.25.
export function seatedFigure(kind = 'buddha', { base = true } = {}) {
  const parts = [];
  let y0 = 0;
  if (base) {
    // tiered lotus pedestal
    const p = latheY([[0, 0], [0.78, 0], [0.78, 0.1], [0.66, 0.14], [0.7, 0.2], [0.56, 0.28], [0.64, 0.36], [0, 0.36]], 40);
    const pos = p.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      if (y > 0.19) { const a = Math.atan2(z, x), k = 1 + 0.07 * Math.max(0, Math.cos(a * 14)); pos.setX(i, x * k); pos.setZ(i, z * k); }
    }
    p.computeVertexNormals();
    parts.push(p);
    y0 = 0.36;
  }
  // crossed legs
  parts.push(ellipsoid(0.56, 0.15, 0.34, 0, y0 + 0.13, 0.02));
  // torso + robe
  parts.push(latheY([[0, 0], [0.32, 0.02], [0.33, 0.18], [0.29, 0.38], [0.3, 0.52], [0.27, 0.6], [0.12, 0.66], [0.07, 0.7], [0, 0.71]], 28, 0.72).translate(0, y0 + 0.16, -0.03));
  // arms down to the lap, hands in meditation
  for (const s of [-1, 1]) {
    parts.push(limb(0.27 * s, y0 + 0.72, -0.02, 0.33 * s, y0 + 0.42, 0.05, 0.075));
    parts.push(limb(0.33 * s, y0 + 0.42, 0.05, 0.12 * s, y0 + 0.3, 0.2, 0.065));
  }
  parts.push(ellipsoid(0.16, 0.05, 0.1, 0, y0 + 0.3, 0.22));
  // head
  const hy = y0 + 0.97;
  parts.push(ellipsoid(0.125, 0.15, 0.13, 0, hy, 0.0));
  parts.push(limb(0, y0 + 0.82, -0.01, 0, y0 + 0.88, 0.0, 0.06)); // neck
  if (kind === 'buddha') {
    parts.push(ellipsoid(0.07, 0.07, 0.07, 0, hy + 0.15, -0.01));
    parts.push(ellipsoid(0.03, 0.045, 0.03, 0, hy + 0.23, -0.01));
    for (const s of [-1, 1]) parts.push(ellipsoid(0.025, 0.09, 0.03, 0.125 * s, hy - 0.04, 0.0));
  } else {
    for (const s of [-1, 1]) parts.push(ellipsoid(0.02, 0.04, 0.025, 0.125 * s, hy - 0.01, 0.0));
  }
  if (kind !== 'buddha') {
    // robe sash over the left shoulder
    parts.push(limb(0.22, y0 + 0.7, 0.06, -0.18, y0 + 0.28, 0.2, 0.05));
  }
  return merge(parts);
}

// Standing Dhammakaya-style Buddha is not used; we keep seated ones only.

// Brass incense urn with sand and sticks.
export function incenseUrn() {
  return merge([
    latheY([[0, 0], [0.16, 0], [0.18, 0.05], [0.26, 0.14], [0.27, 0.24], [0.24, 0.3], [0.22, 0.3], [0, 0.3]], 24),
  ]);
}

export function candleStick(h = 0.35) {
  return merge([latheY([[0, 0], [0.08, 0], [0.08, 0.02], [0.02, 0.05], [0.02, h - 0.05], [0.05, h - 0.03], [0.05, h], [0, h]], 12)]);
}

// Water vessel for kruat nam (กรวดน้ำ) – small spouted jug.
export function waterVessel() {
  const body = latheY([[0, 0], [0.05, 0], [0.07, 0.02], [0.08, 0.07], [0.06, 0.12], [0.025, 0.15], [0.025, 0.19], [0.035, 0.2], [0, 0.2]], 20);
  const spout = limb(0.06, 0.08, 0, 0.13, 0.15, 0, 0.012);
  return merge([body, spout]);
}

export function lotusFlower() {
  const parts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const p = new THREE.SphereGeometry(1, 10, 8); p.scale(0.025, 0.07, 0.012);
    p.rotateX(-0.35); p.translate(0, 0.07, 0.022); p.rotateY(a);
    parts.push(p);
  }
  parts.push(new THREE.CylinderGeometry(0.006, 0.006, 0.5, 5).translate(0, -0.22, 0));
  return merge(parts);
}

// closed lotus bud (ดอกบัวตูม), the usual flower offering: five-ridged, pointed, on a long stem
export function lotusBud() {
  const prof = [[0.0, 0], [0.012, 0.004], [0.026, 0.022], [0.031, 0.048], [0.027, 0.075], [0.017, 0.098], [0.006, 0.115], [0.0, 0.122]];
  const g = latheY(prof, 20);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.09 * Math.abs(Math.cos(a * 2.5)); p.setX(i, x * k); p.setZ(i, z * k); }
  g.computeVertexNormals();
  return merge([g, new THREE.CylinderGeometry(0.0045, 0.0055, 0.42, 6).translate(0, -0.21, 0), new THREE.SphereGeometry(0.011, 8, 6).translate(0, 0.002, 0)]);
}

export function incenseBundle() {
  const parts = [];
  for (let i = 0; i < 3; i++) parts.push(new THREE.CylinderGeometry(0.0035, 0.0035, 0.32, 4).translate((i - 1) * 0.012, 0.16, 0));
  return merge(parts);
}

export function candle() {
  return new THREE.CylinderGeometry(0.018, 0.018, 0.2, 10).translate(0, 0.1, 0);
}

// Leaf-shaped boundary stone (ใบเสมา) around an ordination hall.
export function semaStone() {
  const s = new THREE.Shape();
  s.moveTo(-0.32, 0); s.lineTo(0.32, 0); s.bezierCurveTo(0.42, 0.5, 0.3, 0.9, 0, 1.25); s.bezierCurveTo(-0.3, 0.9, -0.42, 0.5, -0.32, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 1 });
  g.translate(0, 0.45, -0.06);
  const ped = new THREE.CylinderGeometry(0.42, 0.5, 0.45, 8).translate(0, 0.225, 0);
  return merge([g, ped]);
}
