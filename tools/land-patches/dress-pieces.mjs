// The pieces the dressing sets: sprite numbers of assets/tiles/tileset.json; a pair is the piece and its mirrored copy.
export const PEBBLE = [81, 82, 83];
export const ROCK = [[44, 45], [46, 47]], ROCK_TURF = [[48, 49]];
export const DRY_TUFT = [[56, 59], [57, 60], [58, 61]], TUFT_WIND = [[64, 65]];
export const HEATHER = [[66, 67]], THORN = [[62, 63]], CLUMP_S = [[79, 80]];
export const BOULDER = [[10, 11], [12, 13], [14, 15]];                    // props of one blocked tile each
export const LEAF = [50, 51, 52, 53, 54, 55], STUMP = [9], SHRUB = [22, 23, 24, 25], TALL = [28, 29, 30, 31], BUSH_SMALL = [4, 5, 6, 176];
export const SHRUB_GROWN = [[156, 157], [162, 163], [168, 169], [174, 175]];   // the scatter's grown shrubs, the largest woodland pieces
export const REED_SHORE = [32, 33, 34, 35, 36, 37, 38, 39], REED_WATER = [40, 41, 42, 43];
export const TREE = [[2, 0], [3, 1]];                                     // a trunk prop and its crown

// a cluster's mix: [pieces, weight]
export const ROCK_ZONES = [
  [[PEBBLE, 45], [ROCK, 30], [DRY_TUFT, 10], [ROCK_TURF, 15]],
  [[DRY_TUFT, 40], [TUFT_WIND, 20], [HEATHER, 15], [THORN, 10], [PEBBLE, 15]],
  [[ROCK, 30], [ROCK_TURF, 25], [CLUMP_S, 15], [PEBBLE, 30]],
];
export const ROCK_BETWEEN = [[PEBBLE, 50], [DRY_TUFT, 25], [ROCK, 15], [TUFT_WIND, 10]];
export const FLOOR_ZONES = [
  [[SHRUB, 35], [BUSH_SMALL, 10], [SHRUB_GROWN, 20], [TALL, 20], [STUMP, 5], [DRY_TUFT, 10]],
  [[LEAF, 30], [STUMP, 12], [TALL, 20], [DRY_TUFT, 20], [SHRUB, 18]],
];
export const FLOOR_BETWEEN = [[LEAF, 30], [TALL, 25], [DRY_TUFT, 25], [SHRUB, 20]];

// the pieces of one mix, chosen by weight out of r in [0, 1)
export function pick(mix, chance) {
  let total = 0;
  for (const [, weight] of mix) total += weight;
  let left = chance * total;
  for (const [pieces, weight] of mix) { left -= weight; if (left < 0) return pieces; }
  return mix[0][0];
}

// a sprite number out of a list of pieces (a number, or a pair of a piece and its mirror)
export function kind_of(pieces, first, second) {
  const one = pieces[Math.floor(first * pieces.length)];
  return Array.isArray(one) ? one[second < 0.5 ? 0 : 1] : one;
}
