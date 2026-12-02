// The terrain values of the land maker and the tables the passes read (reference gen7/place.mjs lines 28-66; docs/land-maker-port.md,
// job 5).
// A window of terrain is bytes; a value is one of the TV_ codes below, always under 32, so every table here is 32 bytes (the pair table
// 32 x 32).
// The pair table and the cliff's lower grounds are made once by land_pairs_build from the set's `groundPairs` and the terrains' values:
// the baker and the checkers hand in the two records
// (baked/land-rules/set.json and terrain.json); no land module reads a file. The other tables are constants.
export const TV_DEEP = 1;
export const TV_WATER = 2;
export const TV_SAND = 3;
export const TV_MUD = 4;
export const TV_PATH = 5;
export const TV_GRASS = 6;
export const TV_EARTH = 7;
export const TV_CLIFF = 8;
export const TV_THICKET = 9;
export const TV_SCRUB = 10;
export const TV_LITTER = 11;
export const TV_DRY = 12;
export const TV_TURF = 13;
export const TV_SCREE = 14;
export const TV_PATHTOP = 19;   // the path on a raised top: a value of `top`, never of the terrain
export const TV_FORD = 20;      // walkable ground over a stream
export const TV_BRIDGE = 21;    // walkable ground over a river
export const TV_COUNT = 32;

export const LAND_PAIR = new Uint8Array(TV_COUNT * TV_COUNT);   // 1 where two terrains may meet (symmetric)
export const LAND_CLIFF_LOWER = new Uint8Array(TV_COUNT); // 1 for the low grounds the cliff meets with no grass between
export const LAND_GRASS_FAMILY = new Uint8Array(TV_COUNT);      // 1 for grass, litter, dry grass, turf
export const LAND_KEEP = new Uint8Array(TV_COUNT); // who gives way to grass when a 2 x 2 block breaks the table: the lesser first
export const LAND_VALUES_NONE = new Uint8Array(TV_COUNT);       // a value table that holds nothing (the reference's default `() => false`)
export const LAND_VALUES_CLIFF = new Uint8Array(TV_COUNT);      // the cliff alone (the reference's isCliff)

// Sets table[v] = 1 for every value in the list.
function table_set(table, values) {
  for (let i = 0; i < values.length; i++) table[values[i]] = 1;
}
table_set(LAND_GRASS_FAMILY, [TV_GRASS, TV_LITTER, TV_DRY, TV_TURF]);
table_set(LAND_VALUES_CLIFF, [TV_CLIFF]);

// KEEP as value, rank pairs of the reference's table: { 8: 10, 2: 9, 9: 7, 5: 6, 15: 6, 11: 5, 3: 4, 14: 4, 10: 3, 12: 2, 13: 2, 6: 0,
// 20: 8, 21: 11 }.
const KEEP_PAIRS = [8, 10, 2, 9, 9, 7, 5, 6, 15, 6, 11, 5, 3, 4, 14, 4, 10, 3, 12, 2, 13, 2, 6, 0, 20, 8, 21, 11];
for (let i = 0; i < KEEP_PAIRS.length; i += 2) LAND_KEEP[KEEP_PAIRS[i]] = KEEP_PAIRS[i + 1];

// The value of a terrain id in the terrain record ({ terrains: [{ id, value }] }); an id it does not list is a fault of the records.
function terrain_value(terrains, id) {
  for (let i = 0; i < terrains.length; i++) if (terrains[i].id === id) return terrains[i].value;
  throw new Error('land: terrain id not in terrain.json: ' + id);
}

// The cliff's lower grounds: the other end of every pair that holds the cliff, grass left out.
function cliff_lower_set(pair, a, b) {
  if (pair[0] !== 'cliff' && pair[1] !== 'cliff') return;
  const low = pair[0] === 'cliff' ? b : a;
  if (low !== TV_GRASS) LAND_CLIFF_LOWER[low] = 1;
}

// Makes the pair table and the cliff's lower grounds from the set record ({ groundPairs: [[id, id]] }) and the terrain record ({
// terrains: [{ id, value }] }); run once before any pass.
export function land_pairs_build(set, terrain) {
  LAND_PAIR.fill(0);
  LAND_CLIFF_LOWER.fill(0);
  const pairs = set.groundPairs;
  const terrains = terrain.terrains;
  for (let i = 0; i < pairs.length; i++) {
    const a = terrain_value(terrains, pairs[i][0]);
    const b = terrain_value(terrains, pairs[i][1]);
    LAND_PAIR[a * TV_COUNT + b] = 1;
    LAND_PAIR[b * TV_COUNT + a] = 1;
    cliff_lower_set(pairs[i], a, b);
  }
}

// May the terrains a and b meet? (the reference's pairOk; a value of 32 or more is no pair)
export function land_pair_ok(a, b) {
  return a < TV_COUNT && b < TV_COUNT && LAND_PAIR[a * TV_COUNT + b] === 1;
}

// Is every two of the values in the set (bit v of mask) a legal pair?
function mask_pairs_ok(mask) {
  for (let a = 0; a < TV_COUNT; a++) {
    if (((mask >>> a) & 1) === 0) continue;
    for (let b = a + 1; b < TV_COUNT; b++) if (((mask >>> b) & 1) === 1 && !land_pair_ok(a, b)) return false;
  }
  return true;
}

function mask_count(mask) {
  let n = 0;
  for (let a = 0; a < TV_COUNT; a++) n += (mask >>> a) & 1;
  return n;
}

// The land rule's two shapes of a tile in no 2 x 2 block of its own, in a grid t of row length W (k has its four neighbours): a
// diagonal step, and the one-tile grass buffer
// (grass joined to grass on a side, with two terrains among its eight neighbours that are no pair of each other). The reference's
// lonePlainAt.
export function land_lone_plain(t, W, k) {
  const v = t[k];
  const l = t[k - 1] === v;
  const r = t[k + 1] === v;
  const u = t[k - W] === v;
  const d = t[k + W] === v;
  if ((l || r) && (u || d)) return true;
  if (v !== TV_GRASS || !(l || r || u || d)) return false;
  let around = 0;
  around |= 1 << t[k - W - 1];
  around |= 1 << t[k - W];
  around |= 1 << t[k - W + 1];
  around |= 1 << t[k - 1];
  around |= 1 << t[k + 1];
  around |= 1 << t[k + W - 1];
  around |= 1 << t[k + W];
  around |= 1 << t[k + W + 1];
  return !mask_pairs_ok(around & ~(1 << v));
}

// The terrains of one 2 x 2 block (the first n bytes of values, repeats allowed): at most three distinct, every two a legal pair. The
// reference's blockOk.
export function land_block_ok(values, n) {
  let mask = 0;
  for (let i = 0; i < n; i++) mask |= 1 << values[i];
  return mask_count(mask) <= 3 && mask_pairs_ok(mask);
}

// The wander of a litter or scrub patch's rim, -2..2 tiles, one value per row (axis 1) or column (axis 2) of the world: a function of
// the world tile alone (the reference's wanderOf).
export function land_wander(seed, axis, n) {
  let h = Math.imul(n | 0, 0x9E3779B1) ^ Math.imul((seed | 0) + axis, 0x85EBCA6B);
  h = Math.imul(h ^ (h >>> 15), 0x2C1B3C6D);
  h ^= h >>> 13;
  return ((h >>> 0) % 5) - 2;
}
