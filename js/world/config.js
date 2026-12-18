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
