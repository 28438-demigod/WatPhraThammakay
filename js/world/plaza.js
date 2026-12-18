// On the meditation plaza south of the cetiya:
//  - a polished stainless-steel sculpture, a mirror ball held up on a flared stem, on a dark drum
//    and a square marble plinth (photographed at dusk with the lit cetiya behind it);
//  - rows of กลด, the white umbrella-tents with mosquito nets that monks and lay people sleep
//    under during retreats on the plaza. These were left standing after the last one.
import * as THREE from 'three';
import { merge, mesh, box, cyl, lathe } from './geom.js';
import { SOLID } from '../collision.js';
import { rng } from '../util.js';
import { canvas } from '../textures.js';

export const SCULPTURE = { x: 26, z: 318 };

function netTexture() {
  const S = 128, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#ffffff';
  for (let i = 0; i < S; i += 8) { g.fillRect(i, 0, 1, S); g.fillRect(0, i, S, 1); }
  // a hem at the bottom of the net
  g.fillRect(0, S - 10, S, 10);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

export function buildPlaza(ctx, Mt) {
  const { scene, col } = ctx;

  // ---------------- the mirror-ball sculpture ----------------
  {
    const { x, z } = SCULPTURE;
    const steel = new THREE.MeshStandardMaterial({ color: 0xe6e9ec, metalness: 1, roughness: 0.1, envMapIntensity: 2.2, emissive: 0x1a1d22 });
    const drum = new THREE.MeshStandardMaterial({ color: 0x3a3230, roughness: 0.5, metalness: 0.1 });
    scene.add(mesh(merge([box(3.9, 0.22, 3.9, x, 0.11, z), box(3.7, 0.04, 3.7, x, 0.24, z)]), Mt.marble));
    scene.add(mesh(cyl(1.55, 1.6, 0.42, 40, x, 0.43, z), drum));
    // stem: wide foot, waisted, opening into a cup that holds the ball
    const stem = lathe([[0.62, 0.64], [0.6, 0.72], [0.34, 1.05], [0.22, 1.6], [0.2, 1.95], [0.26, 2.15], [0.42, 2.3]], 40);
    stem.translate(x, 0, z);
    // the ball, flattened a touch and with a flat facet on top like a cut crystal
    const ball = new THREE.SphereGeometry(1.12, 48, 32, 0, Math.PI * 2, 0.32, Math.PI - 0.32);
    ball.scale(1, 0.9, 1); ball.translate(x, 3.12, z);
    const top = cyl(0.354, 0.354, 0.01, 40, x, 3.12 + 1.12 * 0.9 * Math.cos(0.32), z);
    scene.add(mesh(merge([stem, ball, top]), steel));
    col.addCircle(x, z, 2.0, SOLID);
  }

  // ---------------- the field of glot tents ----------------
  {
    const r = rng(77);
    const spots = [];
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 10; j++) {
      if (r() < 0.08) continue;
      spots.push({ x: side * (18 + i * 5.6) + (r() - 0.5) * 0.8, z: 202 + j * 5.6 + (r() - 0.5) * 0.8, tilt: r() < 0.06 ? 0.25 + r() * 0.4 : (r() - 0.5) * 0.05, ry: r() * Math.PI * 2 });
    }
    // umbrella: a cloth cone with ribs showing, a short top spike and a long hooked handle inside
    const umb = merge([
      lathe([[1.14, 2.02], [0.8, 2.24], [0.38, 2.4], [0.02, 2.48]], 16),
      cyl(0.012, 0.03, 0.35, 6, 0, 2.64, 0),
      cyl(0.015, 0.015, 1.2, 6, 0, 1.82, 0),
    ]);
    const net = cyl(1.0, 1.12, 2.02, 18, 0, 1.02, 0, true);
    const cloth = new THREE.MeshStandardMaterial({ color: 0xf1ede2, roughness: 0.95, side: THREE.DoubleSide });
    const netMat = new THREE.MeshStandardMaterial({ color: 0xdedbd2, roughness: 1, side: THREE.DoubleSide, transparent: true, alphaMap: netTexture(), opacity: 0.42, depthWrite: false });
    netMat.alphaMap.repeat.set(10, 3);
    const U = new THREE.InstancedMesh(umb, cloth, spots.length), N = new THREE.InstancedMesh(net, netMat, spots.length);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s1 = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    spots.forEach((s, k) => {
      e.set(s.tilt, s.ry, 0, 'YXZ'); q.setFromEuler(e); p.set(s.x, 0, s.z);
      m4.compose(p, q, s1); U.setMatrixAt(k, m4); N.setMatrixAt(k, m4);
      col.addCircle(s.x, s.z, 1.05, SOLID);
    });
    U.castShadow = true; U.computeBoundingSphere(); N.computeBoundingSphere();
    scene.add(U, N);
    ctx.glots = spots;
  }
}
