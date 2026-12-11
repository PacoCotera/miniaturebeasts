// The life of a region (reference logic/world.mjs genLife5, logic/regions.mjs regionKinds, gen7/hold.mjs lifeOf): which kinds a region
// spawns, the creatures of each kind by cell as far as the hold reads them (the kind and the cell of each creature that is not a cave's),
// and the count of each kind a cell. The tables the kinds are read from are life-k.mjs, copied from the reference.
//   land_life_kinds(biome, home, v, K)  the kinds a region spawns at the realm's kind version v into K: n, and sp (the kind's place in
//                                       the kind list), hab (the lands it lives on, a bit mask of land codes), nest (1: it holds the glow
//                                       cells), apart (1: it keeps off the start cells and the cells beside them)
//   land_kinds_new()                    the record land_life_kinds writes
//   land_life_new()                     the record of one region's creatures, made once: n creatures with sp, c (the cell) and cv (1:
//                                       in the cave under the cliff); count, the creatures of each kind a cell (cell *
//                                       LIFE_KINDS_PER_BIOME + the kind's index in K), cave ones left out; over (creatures that found no
//                                       room)
//   land_life(G, base, K, L)            genLife5: the creatures of the region G, base being hash(seed, 'gen7', 'life', ax, ay), into L
//   land_lifes_new()                    the record of a realm's 25 regions, made once
//   land_lifes(W, seed, v, LF)          the kinds and counts of every region of the seed (W: land_realm7's record) at the kind version v,
//                                       kept for the next call with the same two
// LF: seed, v, kn (kinds a region), ksp, khab, knest (a region * LIFE_KINDS_PER_BIOME + index), count (a region * NC *
// LIFE_KINDS_PER_BIOME + cell * LIFE_KINDS_PER_BIOME + index).
import { dice_start, dice_str, dice_int, dice_end, dice_stream_new, dice_stream_below } from '../rules/dice.mjs';
import { NC } from './region-k.mjs';
import { ATLAS } from './realm-k.mjs';
import { L_WATER } from './realm-level-k.mjs';
import { passable_in } from './edge.mjs';
import { MW } from './realm-k.mjs';
import { HOME_KINDS, HOME_KIND_LANDS, HOME_KIND_APART } from '../data/home-kinds.mjs';
import {
  LIFE_KIND_WORDS, LIFE_KINDS_PER_BIOME, LIFE_NONE, LIFE_HERD_SIZE, LIFE_HERD_FLOOR, LIFE_FAMILY_LANDS,
  LIFE_LOIKA_LANDS, LIFE_NEST, LIFE_V3, LIFE_BIOME_KINDS_OLD, LIFE_BIOME_KINDS_V3,
} from './life-k.mjs';

const KPB = LIFE_KINDS_PER_BIOME;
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
const LOIKA_KIND = 0;
const START_REACH = 2;   // cells round a start (Chebyshev) in which the option below guarantees its Loikas

// An option of the maker, off by default and reached by no player (a baking tool sets it): startLoikas = n makes the home region hold at
// least n Loikas within START_REACH cells of each of its starts, put there by the same rules as the other Loikas (their lands, not on a start,
// none beside another one put there). 0: the region is made as it always was.
export const LIFE_OPTIONS = { startLoikas: 0 };

export function land_life_kinds(biome, home, v, K) {
  const rows = v >= LIFE_V3 ? LIFE_BIOME_KINDS_V3 : LIFE_BIOME_KINDS_OLD;
  K.n = 0;
  K.home = home ? 1 : 0;
  for (let j = 0; j < KPB; j++) {
    const sp = home ? (j < HOME_KINDS.length ? HOME_KINDS[j] : LIFE_NONE) : rows[biome * KPB + j];
    if (sp === LIFE_NONE) continue;
    K.sp[K.n] = sp;
    K.apart[K.n] = home ? HOME_KIND_APART[j] : 0;
    if (home) K.hab[K.n] = HOME_KIND_LANDS[j];
    else K.hab[K.n] = sp === 0 && v >= LIFE_V3 ? LIFE_LOIKA_LANDS : LIFE_FAMILY_LANDS[sp];
    K.nest[K.n] = LIFE_NEST[sp];
    K.n++;
  }
}

// The record land_life_kinds writes, made once.
export function land_kinds_new() {
  return { n: 0, home: 0, sp: new Int8Array(KPB), hab: new Uint8Array(KPB), nest: new Uint8Array(KPB), apart: new Uint8Array(KPB) };
}

export function land_life_new() {
  return {
    n: 0, sp: new Uint8Array(LIFE_CAP), c: new Int16Array(LIFE_CAP), cv: new Uint8Array(LIFE_CAP), over: 0,
    count: new Uint8Array(NC * KPB),
    cells: new Uint8Array(NC), open: new Int32Array(NC), nopen: 0, rng: dice_stream_new(0),
  };
}

// hash(base, tag, id, c) % 100: a draw of a kind's id and a cell.
function pct(base, tag, id, c) {
  return dice_end(dice_int(dice_str(dice_str(dice_int(dice_start(), base), tag), id), c)) % 100;
}

// A start cell or one of the eight around it.
function near_start(G, cell) {
  const col = cell % MW;
  const row = (cell / MW) | 0;
  for (let at = 0; at < G.nsp; at++) {
    const start = G.spawns[at];
    if (Math.abs((start % MW) - col) <= 1 && Math.abs(((start / MW) | 0) - row) <= 1) return true;
  }
  return false;
}

// Does the creature of a kind with the lands hab live on the cell c: walkable, not beside a start when the kind keeps apart from them,
// and (when the kind has ground at all) on its own lands.
function lives(G, hab, own, apart, cell) {
  if (!passable_in(G, cell, false) || G.land[cell] === L_WATER) return false;
  if (apart === 1 && near_start(G, cell)) return false;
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

function is_spawn(G, c) {
  for (let i = 0; i < G.nsp; i++) {
    if (G.spawns[i] === c) return true;
  }
  return false;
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
    if (is_spawn(G, c)) {
      if (pct(base, 'spawn5', id, c) < SPAWN_CHANCE) cells[c] = 4 + (pct(base, 'pn5', id, c) % 3);
      continue;
    }
    const q = pct(base, 'pop5', id, c);
    if (q < POP_ABOUT) cells[c] = 4 + (pct(base, 'pn5', id, c) % 5);
    else if (q < POP_FEW) cells[c] = 1 + (pct(base, 'pm5', id, c) % 2);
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

// The option: a start with fewer than LIFE_OPTIONS.startLoikas Loikas within START_REACH cells gets one more on a cell that lives, is no start, is
// on the reachable part and is not beside another one put here (a draw of the stream of hash(base, 'near5', id, start, j)).
function start_loikas(G, base, id, hab, own, apart, L) {
  const want = LIFE_OPTIONS.startLoikas;
  const put = [];
  for (let at = 0; at < G.nsp; at++) {
    const start = G.spawns[at];
    const sc = start % MW, sr = (start / MW) | 0;
    const within = (c) => Math.abs((c % MW) - sc) <= START_REACH && Math.abs(((c / MW) | 0) - sr) <= START_REACH;
    let have = 0;
    for (let c = 0; c < NC; c++) if (within(c)) have += L.cells[c];
    for (let j = 0; have < want; j++) {
      L.nopen = 0;
      for (let c = 0; c < NC; c++) {
        if (!within(c) || is_spawn(G, c) || G.comp[c] !== 1 || !lives(G, hab, own, apart, c)) continue;
        let beside = false;
        for (const p of put) if (Math.abs((p % MW) - (c % MW)) <= 1 && Math.abs(((p / MW) | 0) - ((c / MW) | 0)) <= 1) beside = true;
        if (!beside) L.open[L.nopen++] = c;
      }
      if (L.nopen === 0) break;
      L.rng[0] = dice_end(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), base), 'near5'), id), at), j));
      const c = L.open[dice_stream_below(L.rng, L.nopen)];
      L.cells[c]++;
      put.push(c);
      have++;
    }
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
    L.count[c * KPB + i] = L.cells[c];
  }
  if (K.nest[i] === 1 && G.gate >= 0) {
    for (let j = 0; j < CAVE_CREATURES; j++) creature_add(L, sp, G.gate, 1);
  }
}

export function land_life(G, base, K, L) {
  L.n = 0;
  L.over = 0;
  L.count.fill(0);
  for (let i = 0; i < K.n; i++) {
    const id = LIFE_KIND_WORDS[K.sp[i]];
    L.cells.fill(0);
    const own = populate(G, base, K, i, L);
    if (K.nest[i] === 1) nest_cells(G, L.cells);
    herds_floor(base, id, herds_count(G, K.hab[i], own, K.apart[i], L), L);
    if (LIFE_OPTIONS.startLoikas > 0 && K.home === 1 && K.sp[i] === LOIKA_KIND) start_loikas(G, base, id, K.hab[i], own, K.apart[i], L);
    creatures_of(G, K, i, L);
  }
}

export function land_lifes_new() {
  return {
    seed: -1, v: -1, kn: new Uint8Array(REGIONS), ksp: new Int8Array(REGIONS * KPB), khab: new Uint8Array(REGIONS * KPB),
    knest: new Uint8Array(REGIONS * KPB), count: new Uint8Array(REGIONS * NC * KPB),
    K: land_kinds_new(), L: land_life_new(),
  };
}

// hash(seed, 'gen7', 'life', ax, ay): the seed of a region's life.
function life_base(seed, ax, ay) {
  return dice_end(dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'life'), ax), ay));
}

function region_life(G, seed, v, LF, r) {
  land_life_kinds(G.biome, G.ax === HOME_AX && G.ay === HOME_AY, v, LF.K);
  land_life(G, life_base(seed, G.ax, G.ay), LF.K, LF.L);
  LF.kn[r] = LF.K.n;
  for (let j = 0; j < KPB; j++) {
    LF.ksp[r * KPB + j] = LF.K.sp[j];
    LF.khab[r * KPB + j] = LF.K.hab[j];
    LF.knest[r * KPB + j] = LF.K.nest[j];
  }
  LF.count.set(LF.L.count, r * NC * KPB);
}

export function land_lifes(W, seed, v, LF) {
  if (LF.seed === seed && LF.v === v) return;
  for (let r = 0; r < REGIONS; r++) region_life(W.regions[r], seed, v, LF, r);
  LF.seed = seed;
  LF.v = v;
}
