// The realm (gen7/world.mjs:286-352, buildRealm(seed, tries)): water, land and levels closed over the whole realm, the cuts made, the
// raise line and
// the raising height of every cell (e0) edited to agree with the levels.
// The record the caller holds, made by land_realm_new and filled by land_realm(seed, tries, out) (tries: bytes a slot, or null for
// none):
//   seed, tries (Uint8Array 25), slot_biome (Int8Array 25, codes of biome.mjs: the reference's `slotBiome` words are
// BIOME_WORDS[code]),
//   land (bytes: the codes L_* of realm-level-k.mjs), wkind (1 river, 2 lake or pool), ford, level (0 or 1, the cuts made), coast (1
// on the realm's
//   rim, the cells the coast will take), slot (the slot of a cell), all bytes a cell;
//   E (the noise height), worn (the height as water wore it), line (the raise line in the worn height's scale), M, T, F, K, acc, e0
// (the height at
//   which a cell is raised), all doubles a cell; cuts (the record land_cuts makes: level, ravines, gaps, stats);
//   n_stairs, n_features, n_dests, n_trails: 0, the lists the region job adds later (its stairs, features, destinations and trails).
// Scratch of the record: raw (land_raw's record), wt (water), lw (levels), cin (the cuts' input).

import { NR, RW, RH, MH, SLOT_COUNT } from './realm-k.mjs';
import { land_raw_new, land_raw } from './realm-raw.mjs';
import { land_slot_biomes } from './biome.mjs';
import { blend_apply } from './realm-fields-spine.mjs';
import { num_round } from './num.mjs';
import { cuts_make, cuts_run } from './features-cuts.mjs';
import { grid_make } from './features-grid.mjs';
import { water_new, water_pulls, water_scores, water_thresholds, water_mark } from './realm-water.mjs';
import { water_calibrate, water_ground, water_ponds, water_fords } from './realm-water.mjs';
import { level_work_new, level_close, level_fix_saddles, level_merge_small, level_join_south } from './realm-level.mjs';
import { level_slot_lines, level_cells } from './realm-level.mjs';
import { slot_of } from './realm-level-slot.mjs';
import { L_WATER, ZONE_MIN, EDIT, EDIT_CUT } from './realm-level-k.mjs';

export function land_realm_new() {
  const cin = { RW, RH, level: null, land: null, ford: null, wkind: null, acc: new Int32Array(NR), down: null, coast: new Uint8Array(NR),
    slot: new Uint8Array(NR), lift: new Int32Array(NR), seat: new Uint8Array(NR) };
  const out = {
    seed: 0, tries: new Uint8Array(SLOT_COUNT), slot_biome: new Int8Array(SLOT_COUNT),
    land: new Uint8Array(NR), wkind: new Uint8Array(NR), ford: new Uint8Array(NR), level: new Uint8Array(NR),
    coast: cin.coast, slot: cin.slot,
    E: new Float64Array(NR), worn: new Float64Array(NR), line: new Float64Array(NR), M: new Float64Array(NR), T: new Float64Array(NR),
    F: new Float64Array(NR), K: new Float64Array(NR), acc: new Float64Array(NR), e0: new Float64Array(NR),
    cuts: cuts_make(grid_make(RW, RH)), n_stairs: 0, n_features: 0, n_dests: 0, n_trails: 0,
    raw: land_raw_new(), wt: water_new(), lw: level_work_new(), cin,
  };
  cin.level = out.level;
  cin.land = out.land;
  cin.ford = out.ford;
  cin.wkind = out.wkind;
  for (let c = 0; c < NR; c++) {
    const x = c % RW;
    const y = (c / RW) | 0;
    cin.coast[c] = x === 0 || y === 0 || x === RW - 1 || y === RH - 1 ? 1 : 0;
    cin.slot[c] = slot_of(x, y);
  }
  return out;
}

// Water: the slot's pulls, the scores, the thresholds, the cells over them.
function realm_water(out, raw) {
  const w = out.wt;
  water_pulls(w, out.seed, out.tries, out.slot_biome);
  water_scores(w, raw);
  water_thresholds(w, out.seed, out.tries, out.slot_biome);
  out.land.fill(0);
  out.wkind.fill(0);
  water_mark(w, out.land, out.wkind);
}

// The land: the per slot calibrations (wood and rock, and the raising height, which is read while only water is set), then the ground,
// ponds and fords.
function realm_ground(out, raw) {
  const w = out.wt;
  water_calibrate(w, raw.F, raw.K, out.land, out.slot_biome);
  level_slot_lines(out.lw, out.seed, out.tries, raw.Ee, out.land, w.e0_s);
  blend_apply(w.bl, w.e0_s, w.e0c);
  water_ground(w, raw.F, raw.K, out.land);
  water_ponds(w, raw.M, out.land);
  out.ford.fill(0);
  water_fords(out.seed, out.land, out.ford);
}

// The levels: fixed thresholds on the worn height, water and its eight neighbours low, then the closure, the saddles, the small zones
// and the join.
function realm_levels(out, raw) {
  const lv = out.level;
  level_cells(out.land, raw.Ee, out.wt.e0c, lv);
  level_close(lv, RW, RH);
  level_fix_saddles(lv, RW, RH);
  level_merge_small(out.lw, out.land, out.ford, lv, RW, RH, ZONE_MIN);
  level_join_south(out.lw, out.land, out.ford, lv);
}

// The cuts' input, made as the reference's cutIn: the rounded flow, the coast ring and the slot of a cell, the lift (worn height over
// the raise line) in
// thousandths, and seat: 1 where a stair could stand on the face under the cell (not on the last row of a slot, not into water unless
// a ford).
function realm_cut_input(out, raw) {
  const cin = out.cin;
  const land = out.land;
  for (let c = 0; c < NR; c++) {
    cin.acc[c] = num_round(raw.acc[c]);
    cin.lift[c] = num_round(1000 * (raw.Ee[c] - out.wt.e0c[c]));
    const w = c + 2 * RW;
    const ok = ((c / RW) | 0) % MH !== MH - 1 && (w >= NR || land[w] !== L_WATER || out.ford[w] === 1);
    cin.seat[c] = ok ? 1 : 0;
  }
  cin.down = raw.down;
}

// The e0 pass: a cell whose level is not the sign of the height at its centre gets e0 one EDIT past the height, so the tile land rule
// agrees with the
// realm; a cell the cuts hold low is held harder (the land is read at a position moved by the warp).
export function land_edit_e0(out) {
  const { land, level, E, e0, cuts } = out;
  for (let c = 0; c < NR; c++) {
    const want = land[c] === L_WATER ? 0 : level[c];
    const have = E[c] >= e0[c] ? 1 : 0;
    if (have !== want) e0[c] = want ? E[c] - EDIT : E[c] + EDIT;
  }
  for (let r = 0; r < cuts.nrav; r++) edit_cut(out, cuts.rav_cells, cuts.rav_start[r], cuts.rav_count[r]);
  for (let g = 0; g < cuts.ngap; g++) edit_cut(out, cuts.gap_cells, cuts.gap_start[g], cuts.gap_count[g]);
}

function edit_cut(out, cells, start, count) {
  for (let i = 0; i < count; i++) {
    const c = cells[start + i];
    if (out.e0[c] < out.E[c] + EDIT_CUT) out.e0[c] = out.E[c] + EDIT_CUT;
  }
}

// The record's per-cell copies of the raw realm's fields.
function realm_copy(out, raw) {
  out.E.set(raw.E);
  out.worn.set(raw.Ee);
  out.M.set(raw.M);
  out.T.set(raw.T);
  out.F.set(raw.F);
  out.K.set(raw.K);
  out.acc.set(raw.acc);
}

// buildRealm on a raw realm already made (out.raw): the record of land_realm.
export function land_realm_from(out, seed, tries) {
  const raw = out.raw;
  out.seed = seed;
  for (let s = 0; s < SLOT_COUNT; s++) out.tries[s] = tries ? tries[s] : 0;
  land_slot_biomes(seed, out.slot_biome);
  realm_water(out, raw);
  realm_ground(out, raw);
  realm_levels(out, raw);
  realm_cut_input(out, raw);
  cuts_run(out.cuts, out.cin);
  out.level.set(out.cuts.level);
  out.line.set(out.wt.e0c);
  for (let c = 0; c < NR; c++) out.wt.e0c[c] += raw.E[c] - raw.Ee[c];
  out.e0.set(out.wt.e0c);
  realm_copy(out, raw);
  land_edit_e0(out);
  out.n_stairs = 0;
  out.n_features = 0;
  out.n_dests = 0;
  out.n_trails = 0;
}

// buildRealm(seed, tries) = the raw realm (land_raw), then the water, land, levels and cuts.
export function land_realm(seed, tries, out) {
  land_raw(out.raw, seed);
  land_realm_from(out, seed, tries);
}
