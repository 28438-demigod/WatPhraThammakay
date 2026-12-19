// Every other building footprint in the area (temple offices, kuti, shops, houses),
// extruded from OpenStreetMap / Google / Microsoft footprints.
import * as THREE from 'three';
import { walls, cap, pyramidRoof, merge, mesh } from './geom.js';
import { SOLID, OPAQUE } from '../collision.js';
import { polyBounds, polyArea, pointInPoly } from '../util.js';
import { PLAY, CENTENNIAL_PODIUM as PD, UBOSOT_DECK, WDC_TOWERS, SHEDS, stadiumDist } from './config.js';

export function buildBuildings(ctx) {
  const { scene, col, T, data } = ctx;
  const TILE = 500;
  const tiles = new Map();
  const get = (x, z) => {
    const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE);
    if (!tiles.has(k)) tiles.set(k, { wall: [], flat: [], pitched: [], red: [] });
    return tiles.get(k);
  };
  const pb = polyBounds(PLAY);
  let n = 0;
  for (const b of data.buildings) {
    const bb = polyBounds(b.o);
    const cx = (bb.x0 + bb.x1) / 2, cz = (bb.z0 + bb.z1) / 2;
    // footprints that are part of a landmark modelled on its own
    if (bb.x1 > PD.x0 && bb.x0 < PD.x1 && bb.z1 > PD.z0 && bb.z0 < PD.z1) continue;
    if (stadiumDist(UBOSOT_DECK, cx, cz) < 5) continue;
    if (WDC_TOWERS.some((t) => bb.x1 > t.x0 && bb.x0 < t.x1 && bb.z1 > t.z0 && bb.z0 < t.z1)) continue;
    if (SHEDS.some((t) => cx > t.x0 && cx < t.x1 && cz > t.z0 && cz < t.z1)) continue; // sheds.js
    const dist = Math.max(pb.x0 - cx, cx - pb.x1, pb.z0 - cz, cz - pb.z1, 0);
    if (dist > 700) continue;
    const area = Math.abs(polyArea(b.o));
    const t = get(cx, cz);
    let h = b.ht;
    // temple buildings are taller, white; houses outside are low
    const inside = pointInPoly(cx, cz, PLAY);
    if (!inside && dist > 60) h = Math.min(h, 7);
    t.wall.push(walls(b.o, 0, h, { uvScale: 12 }));
    const pitched = area < 450 && b.o.length <= 8;
    if (pitched) {
      const roofH = Math.min(4, Math.sqrt(area) * 0.35);
      (inside && n % 3 === 0 ? t.red : t.pitched).push(pyramidRoof(b.o, h, roofH));
      const c = cap(b.o, h, { up: false }); if (c) t.flat.push(c);
    } else {
      const c = cap(b.o, h, { holes: b.h, uvScale: 6 }); if (c) t.flat.push(c);
      // parapet
      t.wall.push(walls(b.o, h, h + 0.8, { uvScale: 12 }));
    }
    if (inside || dist < 5) col.addPoly(b.o, SOLID | OPAQUE);
    n++;
  }
  const wallMat = new THREE.MeshStandardMaterial({ map: T.wall, roughness: 0.85, color: 0xd8d2c6 });
  const flatMat = new THREE.MeshStandardMaterial({ map: T.concrete, color: 0x77746e, roughness: 0.9 });
  const roofMat = new THREE.MeshStandardMaterial({ map: T.roof, color: 0x9aa49e, roughness: 0.6, metalness: 0.1 });
  const redMat = new THREE.MeshStandardMaterial({ map: T.roofRed, color: 0xc0a090, roughness: 0.6 });
  const group = new THREE.Group(); group.name = 'buildings';
  for (const t of tiles.values()) {
    if (t.wall.length) group.add(mesh(merge(t.wall), wallMat));
    if (t.flat.length) group.add(mesh(merge(t.flat), flatMat));
    if (t.pitched.length) group.add(mesh(merge(t.pitched), roofMat));
    if (t.red.length) group.add(mesh(merge(t.red), redMat));
  }
  scene.add(group);
  return group;
}
