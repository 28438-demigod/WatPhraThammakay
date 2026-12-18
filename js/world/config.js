// World constants (metres, x = east, z = south, origin = centre of the Maha Dhammakaya Cetiya).

// Walkable temple grounds, bounded by the west moat, the irrigation canal east of the
// cetiya, Khlong Sam on the far east and the main road to the south (gate 7).
export const PLAY = [
  [-556, -600], [592, -600], [592, 990], [1690, 990], [1690, 1832], [592, 1832], [592, 1800], [-556, 1800],
];
export const MASK_BOUNDS = { x0: -720, z0: -740, x1: 1820, z1: 1940 };
export const SPLAT_BOUNDS = { x0: -720, z0: -740, x1: 1820, z1: 1940 };

// The amphitheatre ring (Maha Ratana Wihan Khot) inner/outer edges from OSM.
export const RING = {
  out: { x0: -468, x1: 469, z0: -465, z1: 471 },
  inn: { x0: -362, x1: 351, z0: -349, z1: 363 },
};

export const SPAWN = { x: 700, z: 1470, yaw: Math.PI }; // on your sleeping mat, facing the south doors

// Ordination hall (อุโบสถ): its white, stadium-shaped platform, traced by the footpath that
// rings it in OSM and checked against aerial photos (Wikimedia Commons, 2021).
// Straight part from cx-hl to cx+hl, round ends of radius r, deck height y.
export const UBOSOT_DECK = { cx: 1393, cz: 1248, hl: 23, r: 29, y: 1.6 };

// Centennial building (อาคาร 100 ปี คุณยายอาจารย์ฯ): OSM maps only the sphere; photos show it
// seated on a terraced office podium. Extent kept clear of the surrounding service roads.
export const CENTENNIAL_PODIUM = { x0: 886, x1: 997, z0: 1392, z1: 1528 };

// The golden tiered monument on the hexagonal island between Khun Yay's hall and the ubosot.
export const ISLAND = { x: 1290.3, z: 1230.6, r: 15 };

// signed distance to a stadium (negative inside)
export function stadiumDist(S, x, z, grow = 0) {
  const dx = Math.max(Math.abs(x - S.cx) - S.hl, 0);
  return Math.hypot(dx, z - S.cz) - (S.r + grow);
}
export function stadiumPoly(S, n = 32, grow = 0) {
  const pts = [], r = S.r + grow;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI; pts.push([S.cx + S.hl + r * Math.cos(a), S.cz + r * Math.sin(a)]); }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + (i / n) * Math.PI; pts.push([S.cx - S.hl + r * Math.cos(a), S.cz + r * Math.sin(a)]); }
  return pts;
}

// World Dhammakaya Centre: the long central barrel vault (2017 aerial photo) spans the
// recesses in the north facade; teal-roofed stair towers stand at its four corners.
export const WDC_VAULT = { x0: -75.6, x1: 75.2, z0: 680, z1: 1264, rise: 16 };
export const WDC_TOWERS = [
  { x0: -97, x1: -76.5, z0: 668, z1: 686.5 }, { x0: 75.6, x1: 101.5, z0: 669.5, z1: 685.8 },
  { x0: -119, x1: -98.5, z0: 1216.5, z1: 1236 }, { x0: 102, x1: 122, z0: 1214, z1: 1234 },
];
