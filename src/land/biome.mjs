// A slot's biome as a code (the reference's logic/regions.mjs:82-128: BIOME_WEIGHT, BIOME_GROUP, GROUP_TOUCH, pickWeighted, realmSlots,
// ring1, slotBiome).
// The biomes are codes in the order of the reference's BIOMES; BIOME_WORDS is the one table of their words, written only by the baker.
// The hash is the realm's one hash (rules/dice.mjs).
// The reference keeps the 25 slots of a seed in a Map; here a call fills a fixed array of 25 codes, and a caller that wants a cache keeps
// the array.

import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';

export const BIOME_MIXED = 0;
export const BIOME_WOODS = 1;
export const BIOME_FELLS = 2;
export const BIOME_MARSH = 3;
export const BIOME_DOWNS = 4;
export const BIOME_THICKETS = 5;
export const BIOME_TALLWOOD = 6;
export const BIOME_TARNS = 7;
export const BIOME_MERES = 8;
export const BIOME_COUNT = 9;
export const BIOME_V1_COUNT = 4;   // BIOMES_V1 is the first four codes

export const BIOME_WORDS = ['mixed', 'woods', 'fells', 'marsh', 'downs', 'thickets', 'tallwood', 'tarns', 'meres'];

export const ATLAS = 5;
export const SLOT_COUNT = 25;
const CENTER_X = 2;
const CENTER_Y = 2;

const GROUP_GREEN = 0;
const GROUP_HIGHLANDS = 1;
const GROUP_WATERS = 2;

const BIOME_WEIGHT = [6, 6, 6, 6, 6, 3, 3, 3, 3];
const BIOME_GROUP = [
  GROUP_GREEN, GROUP_GREEN, GROUP_HIGHLANDS, GROUP_WATERS, GROUP_GREEN, GROUP_GREEN, GROUP_GREEN, GROUP_HIGHLANDS, GROUP_WATERS,
];
// GROUP_TOUCH: the groups a group allows, in the reference's order, three entries a group (-1 for none)
const TOUCH = [GROUP_GREEN, GROUP_HIGHLANDS, GROUP_WATERS, GROUP_HIGHLANDS, GROUP_GREEN, -1, GROUP_WATERS, GROUP_GREEN, -1];
const NEIGHBOUR_X = [2, 3, 2, 1];   // north, east, south, west of the centre
const NEIGHBOUR_Y = [1, 2, 3, 2];
const INNER_DX = [0, 1, 0, -1];     // the inner neighbours' order: up, right, down, left
const INNER_DY = [-1, 0, 1, 0];

const THREE = [BIOME_WOODS, BIOME_FELLS, BIOME_MARSH];
const SLOTS = new Int8Array(SLOT_COUNT);   // scratch of land_slot_biome
// The scratch of one slot's draw: the groups the inner neighbours allow, and the ring-one order and its hash keys.
const WORK = { allowed: new Int32Array(3), order: new Int32Array(4), key: new Float64Array(4) };

function ring_of(ax, ay) {
  return Math.abs(ax - CENTER_X) + Math.abs(ay - CENTER_Y);
}

// hash(seed, 'slot', ...): a string part or a whole-number part each, as the reference's hash makes them
function hash_slot(seed) {
  return dice_str(dice_int(dice_start(), seed), 'slot');
}

function hash_slot_xy(seed, ax, ay) {
  return dice_end(dice_int(dice_int(hash_slot(seed), ax), ay));
}

function hash_slot_kind(seed, ax, ay) {
  return dice_end(dice_int(dice_int(dice_str(hash_slot(seed), 'kind'), ax), ay));
}

function hash_slot_order(seed, a) {
  return dice_end(dice_int(dice_str(hash_slot(seed), 'order'), a));
}

// the kind drawn by rarity among the biomes of a group, in the order of the codes
function pick_weighted(group, h) {
  let total = 0;
  for (let b = 0; b < BIOME_COUNT; b++) if (BIOME_GROUP[b] === group) total += BIOME_WEIGHT[b];
  let r = h % total;
  for (let b = 0; b < BIOME_COUNT; b++) {
    if (BIOME_GROUP[b] !== group) continue;
    if (r < BIOME_WEIGHT[b]) return b;
    r -= BIOME_WEIGHT[b];
  }
  return -1;
}

// the four slots around the centre hold woods, fells and marsh and one repeat of the three; order is the stable sort of
// 0..3 by hash then by index
function ring1(seed, ax, ay, W) {
  let i = 0;
  while (i < 4 && !(NEIGHBOUR_X[i] === ax && NEIGHBOUR_Y[i] === ay)) i++;
  const repeat = dice_end(dice_str(hash_slot(seed), 'repeat')) % 3;
  const order = W.order, key = W.key;
  for (let a = 0; a < 4; a++) {
    order[a] = a;
    key[a] = hash_slot_order(seed, a);
  }
  for (let a = 1; a < 4; a++) {
    const v = order[a];
    let p = a - 1;
    while (p >= 0 && key[order[p]] - key[v] > 0) {
      order[p + 1] = order[p];
      p--;
    }
    order[p + 1] = v;
  }
  const pick = order[i];
  return pick < 3 ? THREE[pick] : THREE[repeat];
}

// the groups every inner neighbour of the slot allows, in the first one's order, into allowed[0..]; answers the count (the reference:
// none allowed means green)
function allowed_groups(grid, ax, ay, allowed) {
  const d = ring_of(ax, ay);
  let n = 0;
  let first = 1;
  for (let k = 0; k < 4; k++) {
    const x = ax + INNER_DX[k];
    const y = ay + INNER_DY[k];
    if (x < 0 || y < 0 || x >= ATLAS || y >= ATLAS || ring_of(x, y) !== d - 1) continue;
    const g = BIOME_GROUP[grid[y * ATLAS + x]];
    n = first ? touch_copy(g, allowed) : touch_keep(g, allowed, n);
    first = 0;
  }
  return n;
}

function touch_copy(g, allowed) {
  let n = 0;
  for (let t = 0; t < 3; t++) if (TOUCH[g * 3 + t] >= 0) allowed[n++] = TOUCH[g * 3 + t];
  return n;
}

// allowed[0..n-1] filtered to the groups group g allows, in place and in order
function touch_keep(g, allowed, n) {
  let m = 0;
  for (let a = 0; a < n; a++) {
    let keep = 0;
    for (let t = 0; t < 3; t++) if (TOUCH[g * 3 + t] === allowed[a]) keep = 1;
    if (keep) allowed[m++] = allowed[a];
  }
  return m;
}

function slot_outer(seed, grid, ax, ay, allowed) {
  const n = allowed_groups(grid, ax, ay, allowed);
  const group = n > 0 ? allowed[hash_slot_xy(seed, ax, ay) % n] : GROUP_GREEN;
  return pick_weighted(group, hash_slot_kind(seed, ax, ay));
}

// The port's own rule on top of the reference's draw: of the four lands beside the Meadows (north, east, south, west) the first Marsh
// is the Hills (the downs, the Untuva's home in the book's lands table) and the first Woods is the Tallwood. It runs after all 25
// slots are drawn, so the outer lands stay as drawn. Every realm has both (the four draw all three kinds).
function open_two(out) {
  let marsh = true;
  let woods = true;
  for (let side = 0; side < 4; side++) {
    const slot = NEIGHBOUR_Y[side] * ATLAS + NEIGHBOUR_X[side];
    if (marsh && out[slot] === BIOME_MARSH) {
      out[slot] = BIOME_DOWNS;
      marsh = false;
    } else if (woods && out[slot] === BIOME_WOODS) {
      out[slot] = BIOME_TALLWOOD;
      woods = false;
    }
  }
}

// The 25 slots of a realm of kind version 2 or later, row by row (the reference's slotBiomes), into out[0..24]; slots are made ring by
// ring from the centre, row by row inside a ring, then the Hills and the Tallwood are set beside the Meadows.
export function land_slot_biomes(seed, out) {
  for (let d = 0; d <= 4; d++) {
    for (let ay = 0; ay < ATLAS; ay++) {
      for (let ax = 0; ax < ATLAS; ax++) {
        if (ring_of(ax, ay) !== d) continue;
        const s = ay * ATLAS + ax;
        if (d === 0) out[s] = BIOME_MIXED;
        else if (d === 1) out[s] = ring1(seed, ax, ay, WORK);
        else out[s] = slot_outer(seed, out, ax, ay, WORK.allowed);
      }
    }
  }
  open_two(out);
}

// One slot's biome (the reference's slotBiome); version below 2 draws from the four older kinds.
export function land_slot_biome(seed, ax, ay, version) {
  if (ax === CENTER_X && ay === CENTER_Y) return BIOME_MIXED;
  if (version < 2 && ring_of(ax, ay) === 1) return ring1(seed, ax, ay, WORK);
  if (version < 2) return hash_slot_xy(seed, ax, ay) % BIOME_V1_COUNT;
  land_slot_biomes(seed, SLOTS);
  return SLOTS[ay * ATLAS + ax];
}
