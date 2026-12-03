// The realm's water and ground (gen7/world.mjs:98-119, 296-334, buildRealm's first half): the water score of a cell and its kind, the
// threshold of
// a slot from its sorted scores and its cap, the blend over the borders, wood, rock and meadow by the slot's quantiles, the ponds and
// the fords.
// biomeTargets of the reference is a record a slot; here it is nine small tables by biome code (the order of BIOME_WORDS in
// biome.mjs). Every biome's
// raising share lv[0] is RAISE_LINE (realm-k.mjs), so no table holds it. The reference's `tries[s]` is an array of bytes a slot, 0
// where none.
// The sorts are of cells by a double (realm-level-slot.mjs): the reference sorts the doubles themselves, in the order of the cells,
// and so does this.
// A tie is read only as a value (sc[k - 1], sc[k], the cut), and num_sort is stable, so equal values keep the reference's order as
// well.

import { MW, MH, NR, RW, RH, SLOT_COUNT } from './realm-k.mjs';
import { blend_new, blend_fill, blend_apply } from './realm-fields-spine.mjs';
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { slot_cells, realm_jit, run_sort, run_cut_top } from './realm-level-slot.mjs';
import { L_MEADOW, L_POND, L_ROCK, L_WOOD, L_WATER, SIDE_DX, SIDE_DY } from './realm-level-k.mjs';

// WATER and BIOME_GROUND (wood, rock; mixed has none and takes G2.WOOD_N = 80, G2.ROCK_N = 48) of the reference, by biome code:
// mixed, woods, fells, marsh, downs, thickets, tallwood, tarns, meres
const CAP = Float64Array.of(0.08, 0.08, 0.08, 0.13, 0.08, 0.08, 0.08, 0.1, 0.15);
const RIV = Float64Array.of(100, 100, 100, 90, 100, 100, 100, 110, 110);
const LAKE = Float64Array.of(0.24, 0.24, 0.24, 0.2, 0.24, 0.24, 0.24, 0.16, 0.17);
const POOL = Float64Array.of(9, 9, 9, 0.87, 9, 9, 9, 9, 0.85);
const POND = Float64Array.of(0.38, 0.34, 0.5, 0.3, 0.45, 0.4, 0.36, 0.4, 0.25);
const WOOD = Float64Array.of(80, 200, 66, 78, 36, 137, 180, 30, 50);
const ROCK = Float64Array.of(48, 36, 128, 44, 20, 24, 30, 170, 16);

const SLOT_N = MW * MH;
const FORD_PCT = 28;
const KIND_RIVER = 1;
const KIND_LAKE = 2;
const THRESHOLD_NAN = NaN;

// The work record of the water: per slot values, the blends of them (a double a cell), the score and kind of every cell, and scratch
// runs of a slot.
export function water_new() {
  const w = {
    riv_s: new Float64Array(SLOT_COUNT), lake_s: new Float64Array(SLOT_COUNT),
    pool_s: new Float64Array(SLOT_COUNT), pond_s: new Float64Array(SLOT_COUNT),
    th_s: new Float64Array(SLOT_COUNT), wt_s: new Float64Array(SLOT_COUNT),
    rt_s: new Float64Array(SLOT_COUNT), e0_s: new Float64Array(SLOT_COUNT),
    rivc: new Float64Array(NR), lakec: new Float64Array(NR), poolc: new Float64Array(NR), pondc: new Float64Array(NR),
    thc: new Float64Array(NR), wtc: new Float64Array(NR), rtc: new Float64Array(NR), e0c: new Float64Array(NR),
    score: new Float64Array(NR), kind: new Uint8Array(NR),
    cells: new Int32Array(SLOT_N), dry: new Int32Array(SLOT_N), run: new Int32Array(SLOT_N), tmp: new Int32Array(SLOT_N),
    bl: blend_new(),
  };
  blend_fill(w.bl);
  return w;
}

// The slot's rules, pulled by the attempt: river and lake are jittered by their tags, pool and pond are the biome's; each blended over
// the borders.
export function water_pulls(w, seed, tries, sb) {
  for (let s = 0; s < SLOT_COUNT; s++) {
    const b = sb[s];
    w.riv_s[s] = RIV[b] * (1 + 0.25 * realm_jit(seed, s, tries[s], 'riv'));
    w.lake_s[s] = LAKE[b] * (1 + 0.25 * realm_jit(seed, s, tries[s], 'lake'));
    w.pool_s[s] = POOL[b];
    w.pond_s[s] = POND[b];
  }
  blend_apply(w.bl, w.riv_s, w.rivc);
  blend_apply(w.bl, w.lake_s, w.lakec);
  blend_apply(w.bl, w.pool_s, w.poolc);
  blend_apply(w.bl, w.pond_s, w.pondc);
}

// A cell's water score is the largest of its ratios to the rules (the river's flow, the depth of the lake, the pool's moisture); its
// kind is 1 where
// the river's ratio leads, else 2. raw holds acc, Z, E, M.
export function water_scores(w, raw) {
  for (let c = 0; c < NR; c++) {
    const a = raw.acc[c] / w.rivc[c];
    const b = Math.max((raw.Z[c] - raw.E[c]) / w.lakec[c], raw.M[c] / w.poolc[c]);
    w.score[c] = Math.max(a, b);
    w.kind[c] = a >= b ? KIND_RIVER : KIND_LAKE;
  }
}

// The threshold of each slot: the midpoint of the k-th and the (k+1)-th largest scores, where k is the slot's cap (a count of cells,
// widened by the
// attempt), and never below 1; a slot with fewer cells than k takes 1. From attempt 17 the jitter can take the factor to 0 or below,
// so k is 0 or less. The
// reference then reads sc[k - 1] off the front of its array (undefined) and its threshold is NaN: no cell reaches it, and the NaN
// spreads over the blend.
// THRESHOLD_NAN is that result written out, so that no index below 0 is read.
export function water_thresholds(w, seed, tries, sb) {
  for (let s = 0; s < SLOT_COUNT; s++) {
    const n = slot_cells(s, w.cells);
    run_sort(w.cells, n, w.score, true, w.tmp);
    const k = Math.floor(CAP[sb[s]] * MW * MH * (1 + 0.2 * realm_jit(seed, s, tries[s], 'cap')));
    if (k >= n) w.th_s[s] = 1;
    else if (k < 1) w.th_s[s] = THRESHOLD_NAN;
    else w.th_s[s] = Math.max(1, (w.score[w.cells[k - 1]] + w.score[w.cells[k]]) / 2);
  }
  blend_apply(w.bl, w.th_s, w.thc);
}

// A cell is water at a score of the blended threshold or more; a NaN threshold (see water_thresholds) is reached by no score, as in the
// reference's `score >= thc`.
export function water_mark(w, land, wkind) {
  for (let c = 0; c < NR; c++) {
    if (!(w.score[c] >= w.thc[c])) continue;
    wkind[c] = w.kind[c];
    land[c] = L_WATER;
  }
}

// The slot's dry cells in cell order into w.dry; the count.
function slot_dry(w, s, land) {
  const n = slot_cells(s, w.cells);
  let nd = 0;
  for (let i = 0; i < n; i++) if (land[w.cells[i]] !== L_WATER) w.dry[nd++] = w.cells[i];
  return nd;
}

// The wood threshold of a slot (the wildness that leaves its wood count above it among the dry cells) and the rock threshold (the
// rockiness that
// leaves its rock count above it among the dry cells below the wood threshold).
function slot_ground(w, s, F, K, b, nd) {
  for (let i = 0; i < nd; i++) w.run[i] = w.dry[i];
  run_sort(w.run, nd, F, true, w.tmp);
  w.wt_s[s] = run_cut_top(F, w.run, nd, Math.min(WOOD[b], Math.max(0, nd - 1)));
  let ns = 0;
  for (let i = 0; i < nd; i++) if (F[w.dry[i]] < w.wt_s[s]) w.run[ns++] = w.dry[i];
  run_sort(w.run, ns, K, true, w.tmp);
  w.rt_s[s] = run_cut_top(K, w.run, ns, Math.min(ROCK[b], ns));
}

// The per slot calibration of wood and rock over the slot's own dry cells.
export function water_calibrate(w, F, K, land, sb) {
  for (let s = 0; s < SLOT_COUNT; s++) slot_ground(w, s, F, K, sb[s], slot_dry(w, s, land));
}

// Wood where the wildness reaches the blended wood threshold, else rock where the rockiness reaches the rock one, else meadow: every
// dry cell.
export function water_ground(w, F, K, land) {
  blend_apply(w.bl, w.wt_s, w.wtc);
  blend_apply(w.bl, w.rt_s, w.rtc);
  for (let c = 0; c < NR; c++) {
    if (land[c] === L_WATER) continue;
    if (F[c] >= w.wtc[c]) land[c] = L_WOOD;
    else land[c] = K[c] >= w.rtc[c] ? L_ROCK : L_MEADOW;
  }
}

function water_beside(land, x, y) {
  for (let k = 0; k < 4; k++) {
    const X = x + SIDE_DX[k];
    const Y = y + SIDE_DY[k];
    if (X >= 0 && Y >= 0 && X < RW && Y < RH && land[Y * RW + X] === L_WATER) return true;
  }
  return false;
}

// Pond edge: meadow that touches water (a side) where the moisture reaches the blended pond rule. The reference collects these and
// then sets them;
// a pond is read by no other cell's test (a test reads its own meadow and the water beside it), so setting in one pass gives the same
// cells.
export function water_ponds(w, M, land) {
  for (let c = 0; c < NR; c++) {
    if (land[c] !== L_MEADOW || M[c] < w.pondc[c]) continue;
    if (water_beside(land, c % RW, (c / RW) | 0)) land[c] = L_POND;
  }
}

function dry_at(land, x, y) {
  return x >= 0 && y >= 0 && x < RW && y < RH && land[y * RW + x] !== L_WATER;
}

// Water one cell wide between two banks, along either axis.
function between_banks(land, x, y) {
  if (dry_at(land, x - 1, y) && dry_at(land, x + 1, y)) return true;
  return dry_at(land, x, y - 1) && dry_at(land, x, y + 1);
}

// hash(seed, 'gen7', 'ford', x, y) % 100 < 28
function ford_draw(seed, x, y) {
  const h = dice_int(dice_int(dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), 'ford'), x), y);
  return dice_end(h) % 100 < FORD_PCT;
}

// Fords: where water runs one cell wide between two banks, about one in four (a stable hash of the world edge).
export function water_fords(seed, land, ford) {
  for (let c = 0; c < NR; c++) {
    if (land[c] !== L_WATER) continue;
    const x = c % RW;
    const y = (c / RW) | 0;
    if (between_banks(land, x, y) && ford_draw(seed, x, y)) ford[c] = 1;
  }
}
