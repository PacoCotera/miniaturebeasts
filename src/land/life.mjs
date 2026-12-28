// The life of a region (reference logic/world.mjs genLife5, logic/regions.mjs regionKinds, gen7/hold.mjs lifeOf): which kinds a region
// spawns, the creatures of each kind by cell as far as the hold reads them (the kind and the cell of each creature that is not a cave's),
// and the count of each kind a cell. The tables the kinds are read from are life-k.mjs, copied from the reference.
//   land_life_kinds(biome, home, v, K)  the kinds a region spawns at the realm's kind version v into K: n, and sp (the kind's place in
//                                       the kind list), hab (the lands it lives on, a bit mask of land codes), nest (1: it holds the glow
//                                       cells), apart (1: it keeps off the start cells and the cells beside them)
//   land_kinds_new()                    the record land_life_kinds writes
//   land_life_new()                     the record of one region's creatures, made once: n creatures with sp, c (the cell) and cv (1:
//                                       in the cave under the cliff); count, the creatures of each kind a cell (cell *
//                                       LIFE_LIST_MAX + the kind's index in K), cave ones left out; over (creatures that found no
//                                       room)
//   land_life(G, base, K, L)            genLife5: the creatures of the region G, base being hash(seed, 'gen7', 'life', ax, ay), into L
//   land_lifes_new()                    the record of a realm's 25 regions, made once
//   land_lifes(W, seed, v, LF)          the kinds and counts of every region of the seed (W: land_realm7's record) at the kind version v,
//                                       kept for the next call with the same two
// LF: seed, v, kn (kinds a region), ksp, khab, knest (a region * LIFE_LIST_MAX + index), count (a region * NC *
// LIFE_LIST_MAX + cell * LIFE_LIST_MAX + index).
import { dice_start, dice_str, dice_int, dice_end, dice_stream_new, dice_stream_below } from '../rules/dice.mjs';
import { NC } from './region-k.mjs';
import { ATLAS } from './realm-k.mjs';
import { L_WATER, L_ROCK, L_MEADOW } from './realm-level-k.mjs';
import { passable_in, L_CLIFF } from './edge.mjs';
import { MW, MH } from './realm-k.mjs';
import {
  OPEN_KIND_BIOMES, OPEN_KINDS, OPEN_KIND_ARRIVE,
  HOME_KINDS, HOME_KIND_LANDS, HOME_KIND_APART, HOME_KIND_SHARE, HOME_KIND_SHARE_ROCK, HOME_KIND_HALF_OF, HOME_KIND_WHOLE, HOME_KINDS_MAX,
} from '../data/home-kinds.mjs';
import {
  LIFE_KIND_WORDS, LIFE_KINDS_PER_BIOME, LIFE_NONE, LIFE_HERD_SIZE, LIFE_HERD_FLOOR, LIFE_FAMILY_LANDS,
  LIFE_LOIKA_LANDS, LIFE_NEST, LIFE_V3, LIFE_BIOME_KINDS_OLD, LIFE_BIOME_KINDS_V3,
} from './life-k.mjs';

const KPB = LIFE_KINDS_PER_BIOME;
// The kinds a region's list may hold, and the stride of its tables: a biome's own list is KPB, the home list may hold more.
export const LIFE_LIST_MAX = Math.max(KPB, HOME_KINDS_MAX);
const LK = LIFE_LIST_MAX;
const REGIONS = ATLAS * ATLAS;
const HOME_AX = 2;   // the home region: the centre slot of the atlas
const HOME_AY = 2;
const LIFE_CAP = 8192;   // creatures of one region (about 1,500 are made): a kind has at most 10 a cell and four kinds 320 cells
const SPAWN_CHANCE = 70;
const POP_ABOUT = 15;
const POP_FEW = 35;
const NEST_LEAST = 3;
const GATE_EXTRA = 2;
const CAVE_CREATURES = 4;

// The home region's list: one place in it for each home kind (data/home-kinds.mjs).
function home_kinds_put(kinds) {
  for (let row = 0; row < HOME_KINDS.length; row++) {
    const at = kinds.n++;
    kinds.sp[at] = HOME_KINDS[row];
    kinds.hab[at] = HOME_KIND_LANDS[row];
    kinds.nest[at] = LIFE_NEST[HOME_KINDS[row]];
    kinds.apart[at] = HOME_KIND_APART[row];
    kinds.share[at] = HOME_KIND_SHARE[row];
    kinds.share_rock[at] = HOME_KIND_SHARE_ROCK[row];
    kinds.half_of[at] = HOME_KIND_HALF_OF[row];
    kinds.half_share[at] = HOME_KIND_HALF_OF[row] < 0 ? 0 : HOME_KIND_SHARE[HOME_KINDS.indexOf(HOME_KIND_HALF_OF[row])];
    kinds.whole[at] = HOME_KIND_WHOLE[row];
    kinds.arrive[at] = 0;
  }
}

// A biome's own list, from the version's table: every kind takes all of its places.
function biome_kinds_put(biome, version, kinds) {
  const open = version >= LIFE_V3 ? OPEN_KIND_BIOMES.indexOf(biome) : -1;   // the Hills and the Tallwood have rows of their own
  const rows = open >= 0 ? OPEN_KINDS : version >= LIFE_V3 ? LIFE_BIOME_KINDS_V3 : LIFE_BIOME_KINDS_OLD;
  const first = kinds.n;
  for (let row = 0; row < KPB; row++) {
    const sp = rows[(open >= 0 ? open : biome) * KPB + row];
    if (sp === LIFE_NONE) continue;
    const at = kinds.n++;
    kinds.sp[at] = sp;
    kinds.hab[at] = sp === 0 && version >= LIFE_V3 ? LIFE_LOIKA_LANDS : LIFE_FAMILY_LANDS[sp];
    kinds.nest[at] = LIFE_NEST[sp];
    kinds.apart[at] = 0;
    kinds.share[at] = 100;
    kinds.share_rock[at] = 100;
    kinds.half_of[at] = -1;
    kinds.half_share[at] = 0;
    kinds.whole[at] = 0;
    kinds.arrive[at] = 0;
  }
  if (open >= 0) kinds.arrive[first] = OPEN_KIND_ARRIVE;   // the land's own kind: the first of its row
}

export function land_life_kinds(biome, home, v, K) {
  K.n = 0;
  if (home) home_kinds_put(K);
  else biome_kinds_put(biome, v, K);
}

// The record land_life_kinds writes, made once.
export function land_kinds_new() {
  return {
    n: 0, sp: new Int8Array(LK), hab: new Uint8Array(LK), nest: new Uint8Array(LK), apart: new Uint8Array(LK),
    share: new Uint8Array(LK), share_rock: new Uint8Array(LK), half_of: new Int8Array(LK), half_share: new Uint8Array(LK),
    whole: new Uint8Array(LK), arrive: new Uint8Array(LK),
  };
}

export function land_life_new() {
  return {
    n: 0, sp: new Uint8Array(LIFE_CAP), c: new Int16Array(LIFE_CAP), cv: new Uint8Array(LIFE_CAP), over: 0,
    count: new Uint8Array(NC * LK),
    cells: new Uint8Array(NC), open: new Int32Array(NC), nopen: 0, rng: dice_stream_new(0), ring: new Uint8Array(NC),
  };
}

// hash(base, tag, id, c) % 100: a draw of a kind's id and a cell.
function pct(base, tag, id, c) {
  return dice_end(dice_int(dice_str(dice_str(dice_int(dice_start(), base), tag), id), c)) % 100;
}

// A start cell or a cell within `ring` of one (a ring of 1 is the eight around it).
function near_start(G, cell, ring) {
  const col = cell % MW;
  const row = (cell / MW) | 0;
  for (let at = 0; at < G.nsp; at++) {
    const start = G.spawns[at];
    if (Math.abs((start % MW) - col) <= ring && Math.abs(((start / MW) | 0) - row) <= ring) return true;
  }
  return false;
}

// Does the creature of a kind with the lands hab live on the cell c: walkable, not beside a start when the kind keeps apart from them,
// and (when the kind has ground at all) on its own lands.
function lives(G, hab, own, apart, cell) {
  if (!passable_in(G, cell, false) || G.land[cell] === L_WATER) return false;
  if (apart === 1 && near_start(G, cell, 1)) return false;
  return own === 0 || ((hab >> G.land[cell]) & 1) === 1;
}

// A kind whose lands have no walkable cell on the reachable part takes every walkable cell:
// it always has somewhere to live. Answers 1 when the kind keeps to its own lands, else 0.
function keeps_own(G, hab, apart) {
  for (let c = 0; c < NC; c++) {
    if (G.comp[c] === 1 && lives(G, hab, 1, apart, c)) return 1;
  }
  return 0;
}

// The cell of a region's edge that faces the way (dx, dy) at the `along`-th place along it.
function edge_cell(dx, dy, along) {
  if (dx > 0) return along * MW + MW - 1;
  if (dx < 0) return along * MW;
  return dy > 0 ? (MH - 1) * MW + along : along;
}

// Marks the cells within `reach` of a cell.
function ring_mark(ring, cell, reach) {
  const row = (cell / MW) | 0;
  const col = cell % MW;
  for (let down = Math.max(0, row - reach); down <= Math.min(MH - 1, row + reach); down++) {
    for (let across = Math.max(0, col - reach); across <= Math.min(MW - 1, col + reach); across++) ring[down * MW + across] = 1;
  }
}

// The places a walker comes down on from the home region into the land beside it: the far cell of each home cell on the facing edge
// that is no cliff, where the far cell is walkable. A home water place counts: a walker wades over its edge. (Over the 96 lands this takes
// all 1,563 places the game's own crossings reach and 29 more.) Then the cells within `reach` of one of them, into ring.
function arrival_ring(home, region, reach, ring) {
  ring.fill(0);
  const dx = region.ax - HOME_AX;
  const dy = region.ay - HOME_AY;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return;
  for (let along = 0; along < (dx !== 0 ? MH : MW); along++) {
    const far = edge_cell(-dx, -dy, along);
    if (home.land[edge_cell(dx, dy, along)] === L_CLIFF || !passable_in(region, far, false) || region.land[far] === L_WATER) continue;
    ring_mark(ring, far, reach);
  }
}

function is_spawn(G, c) {
  for (let i = 0; i < G.nsp; i++) {
    if (G.spawns[i] === c) return true;
  }
  return false;
}

// The part of the cells a kind lives on that it takes at this cell, in whole percent: all of them within its whole ring of a start, its
// own on rock ground, else its share of the land.
function share_at(region, kinds, at, cell) {
  if (kinds.whole[at] > 0 && near_start(region, cell, kinds.whole[at])) return 100;
  return region.land[cell] === L_ROCK ? kinds.share_rock[at] : kinds.share[at];
}

// Is the cell left out of the places a kind lives on? A kind that takes the other half of another's meadow (the Wickle, of the Peplos)
// lives there where that kind's draw says no.
function left_out(region, base, kinds, at, cell) {
  if (kinds.half_of[at] >= 0 && region.land[cell] === L_MEADOW) {
    return pct(base, 'share', LIFE_KIND_WORDS[kinds.half_of[at]], cell) < kinds.half_share[at];
  }
  const part = share_at(region, kinds, at, cell);
  return part < 100 && pct(base, 'share', LIFE_KIND_WORDS[kinds.sp[at]], cell) >= part;
}

// The first draw of the herds, cell by cell: a spawn cell holds four to six at 70 in
// 100; any other cell holds a herd of four to eight at 15 in 100, one or two more at 35.
function populate(G, base, K, i, L) {
  const id = LIFE_KIND_WORDS[K.sp[i]];
  const hab = K.hab[i];
  const apart = K.apart[i];
  const cells = L.cells;
  const own = keeps_own(G, hab, apart);
  for (let c = 0; c < NC; c++) {
    if (!lives(G, hab, own, apart, c)) continue;
    if (left_out(G, base, K, i, c)) continue;
    const ring = K.arrive[i] > 0 && L.ring[c] === 1;
    if (is_spawn(G, c)) {
      if (pct(base, 'spawn5', id, c) < SPAWN_CHANCE) cells[c] = 4 + (pct(base, 'pn5', id, c) % 3);
      continue;
    }
    const q = pct(base, 'pop5', id, c);
    if (q < POP_ABOUT) cells[c] = 4 + (pct(base, 'pn5', id, c) % 5);
    else if (q < POP_FEW || ring) cells[c] = 1 + (pct(base, 'pm5', id, c) % 2);
  }
  return own;
}

function nest_cells(G, n) {
  for (let i = 0; i < G.nglow; i++) {
    const c = G.glow[i];
    if (n[c] < NEST_LEAST) n[c] = NEST_LEAST;
  }
  if (G.gate >= 0) n[G.gate] += GATE_EXTRA;
}

// The herds of three or more on the reachable part (comp 1), and the cells a floor herd may start on: the walkable ones not yet a herd.
function herds_count(G, hab, own, apart, L) {
  const n = L.cells;
  let have = 0;
  L.nopen = 0;
  for (let c = 0; c < NC; c++) {
    if (G.comp[c] === 1 && n[c] >= LIFE_HERD_SIZE) have++;
    else if (lives(G, hab, own, apart, c) && G.comp[c] === 1) L.open[L.nopen++] = c;
  }
  return have;
}

// The floor: at least LIFE_HERD_FLOOR herds, each on a cell drawn from the open ones by the stream of hash(base, 'herd5', id, j).
function herds_floor(base, id, have, L) {
  const open = L.open;
  for (let j = 0; have < LIFE_HERD_FLOOR && L.nopen > 0; j++, have++) {
    L.rng[0] = dice_end(dice_int(dice_str(dice_str(dice_int(dice_start(), base), 'herd5'), id), j));
    const at = dice_stream_below(L.rng, L.nopen);
    const c = open[at];
    for (let i = at; i < L.nopen - 1; i++) open[i] = open[i + 1];
    L.nopen--;
    const size = LIFE_HERD_SIZE + dice_stream_below(L.rng, 3);
    if (L.cells[c] < size) L.cells[c] = size;
  }
}

function creature_add(L, sp, c, cv) {
  if (L.n >= LIFE_CAP) {
    L.over++;
    return;
  }
  L.sp[L.n] = sp;
  L.c[L.n] = c;
  L.cv[L.n] = cv;
  L.n++;
}

// The creatures of the kind i: its cells' counts in order, then the four of the nest under the cliff.
function creatures_of(G, K, i, L) {
  const sp = K.sp[i];
  for (let c = 0; c < NC; c++) {
    for (let j = 0; j < L.cells[c]; j++) creature_add(L, sp, c, 0);
    L.count[c * LK + i] = L.cells[c];
  }
  if (K.nest[i] === 1 && G.gate >= 0) {
    for (let j = 0; j < CAVE_CREATURES; j++) creature_add(L, sp, G.gate, 1);
  }
}

export function land_life(G, base, K, L, home) {
  L.n = 0;
  L.ring.fill(0);
  if (home !== undefined && K.arrive.subarray(0, K.n).some((reach) => reach > 0)) arrival_ring(home, G, OPEN_KIND_ARRIVE, L.ring);
  L.over = 0;
  L.count.fill(0);
  for (let i = 0; i < K.n; i++) {
    const id = LIFE_KIND_WORDS[K.sp[i]];
    L.cells.fill(0);
    const own = populate(G, base, K, i, L);
    if (K.nest[i] === 1) nest_cells(G, L.cells);
    herds_floor(base, id, herds_count(G, K.hab[i], own, K.apart[i], L), L);
    creatures_of(G, K, i, L);
  }
}

export function land_lifes_new() {
  return {
    seed: -1, v: -1, kn: new Uint8Array(REGIONS), ksp: new Int8Array(REGIONS * LK), khab: new Uint8Array(REGIONS * LK),
    knest: new Uint8Array(REGIONS * LK), count: new Uint8Array(REGIONS * NC * LK),
    K: land_kinds_new(), L: land_life_new(),
  };
}

// hash(seed, 'gen7', 'life', ax, ay): the seed of a region's life.
export function life_base(seed, ax, ay) {
  return dice_end(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'life'), ax), ay));
}

function region_life(world, seed, v, LF, r) {
  const region = world.regions[r];
  land_life_kinds(region.biome, region.ax === HOME_AX && region.ay === HOME_AY, v, LF.K);
  land_life(region, life_base(seed, region.ax, region.ay), LF.K, LF.L, world.regions[HOME_AY * ATLAS + HOME_AX]);
  LF.kn[r] = LF.K.n;
  for (let j = 0; j < LK; j++) {
    LF.ksp[r * LK + j] = LF.K.sp[j];
    LF.khab[r * LK + j] = LF.K.hab[j];
    LF.knest[r * LK + j] = LF.K.nest[j];
  }
  LF.count.set(LF.L.count, r * NC * LK);
}

export function land_lifes(W, seed, v, LF) {
  if (LF.seed === seed && LF.v === v) return;
  for (let r = 0; r < REGIONS; r++) region_life(W, seed, v, LF, r);
  LF.seed = seed;
  LF.v = v;
}
