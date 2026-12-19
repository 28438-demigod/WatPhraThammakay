// Explore mode, unlocked by a secret code: warp to any landmark or any point on the map,
// walk faster, and optionally switch off the ghosts and switch on daylight to look at the temple.
import { M } from './world/mask.js';
import { PLAY } from './world/config.js';
import { pointInPoly } from './util.js';

const CODE = 'tatakantapong';
export const checkCode = (s) => String(s || '').toLowerCase().replace(/\s+/g, '') === CODE;
export const SPEEDS = [1, 3, 6, 12];

export function exploreUnlocked() { try { return localStorage.getItem('preta.explore') === '1'; } catch (e) { return false; } }
export function rememberUnlock() { try { localStorage.setItem('preta.explore', '1'); } catch (e) {} }

// places to warp to: where to stand and what to look at
export const WARPS = [
  { th: 'หอฉันคุณยายฯ (จุดเริ่ม)', en: 'Dining hall (start)', at: [700, 1471], look: [760, 1458] },
  { th: 'หน้ามหาธรรมกายเจดีย์', en: 'Cetiya, south stairs', at: [0, 165], look: [0, 0] },
  { th: 'ลานบนองค์เจดีย์', en: 'Cetiya terrace (altar)', at: [0, 92], look: [0, 0] },
  { th: 'ลานธรรม · ประติมากรรม', en: 'Plaza sculpture', at: [36, 336], look: [0, 0] },
  { th: 'มหารัตนวิหารคด', en: 'Grand amphitheatre', at: [0, 392], look: [0, 0] },
  { th: 'สภาธรรมกายสากล (ภายใน)', en: 'World Dhammakaya Centre (inside)', at: [0, 770], look: [0, 700] },
  { th: 'สภาธรรมกายสากล (ด้านนอก)', en: 'World Dhammakaya Centre (outside)', at: [150, 1330], look: [0, 1100] },
  { th: 'มหาวิหารพระมงคลเทพมุนี (ภายใน)', en: 'Phramongkolthepmuni Hall (inside)', at: [6, 1502], look: [6, 1481] },
  { th: 'มหาวิหารพระมงคลเทพมุนี (ด้านนอก)', en: 'Phramongkolthepmuni Hall (outside)', at: [100, 1400], look: [6, 1481] },
  { th: 'มหาวิหารคุณยายฯ (พิพิธภัณฑ์)', en: 'Khun Yay Memorial Hall (museum)', at: [1206.6, 1247.9], look: [1206.6, 1237.4] },
  { th: 'รูปหล่อทองคำคุณยาย (ชั้นบน)', en: 'Golden image of Khun Yay (upper floor)', at: [1206.6, 1241.8], look: [1206.6, 1237.4] },
  { th: 'มหาวิหารคุณยายฯ (ด้านนอก)', en: 'Khun Yay Memorial Hall (outside)', at: [1243, 1299], look: [1206, 1237] },
  { th: 'เกาะอนุสรณ์ทอง', en: 'Golden monument island', at: [1290, 1252], look: [1290, 1230] },
  { th: 'อุโบสถ (ภายใน)', en: 'Ubosot (inside)', at: [1370, 1248.5], look: [1400, 1248.5] },
  { th: 'หน้าอุโบสถ', en: 'Ubosot, west front', at: [1322, 1248.5], look: [1393, 1248.5] },
  { th: 'อาคาร 100 ปีฯ', en: 'Centennial Building', at: [941, 1578], look: [941, 1466] },
  { th: 'ประตู 5', en: 'Gate 5', at: [606, 1595], look: [606, 1500] },
  { th: 'ประตู 7', en: 'Gate 7', at: [8, 1795], look: [8, 1600] },
  { th: 'โถงโครงเหล็กข้างสภาฯ', en: 'Steel halls west of the WDC', at: [-375, 1160.8], look: [-490, 1160.8] },
];

// the nearest spot to (x, z) where a person can stand: inside the play area, not in a pond,
// not inside an ordinary building's walls, and clear of every collision shape
export function findSpot(ctx, x, z, r = 0.38) {
  const ok = (px, pz) => {
    if (!pointInPoly(px, pz, PLAY)) return false;
    const m = ctx.mask.get(px, pz);
    if ((m & M.WATER) && !(m & M.STRUCT)) return false;
    if ((m & M.BUILDING) && !(m & M.STRUCT)) return false;
    const v = { x: px, y: 0, z: pz };
    ctx.col.resolve(v, r);
    return Math.hypot(v.x - px, v.z - pz) < 0.02;
  };
  if (ok(x, z)) return { x, z };
  for (let rr = 1; rr <= 60; rr += 1) {
    const n = Math.max(8, Math.round(rr * 2.5));
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
      if (ok(px, pz)) return { x: px, z: pz };
    }
  }
  return null;
}
