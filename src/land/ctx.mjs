// A seed's place context (reference gen7/place.mjs:71-106: ctxOf, contextOf): the realm of the seed, the cell values a place reads, the
// noise fields, the levels, the stairs, the trails, the streams.
// One record C made by land_ctx_new(rule, tone) and filled by land_ctx(seed, C) (C holds the answer of the last call; every table is a
// fixed array).
//   rule the land rule (baked/land-rules/land-rule.json), for the realm and the levels; tone the map rules' tone noise { scale, octaves }:
//   the ground-mix field's two numbers
// The record, key by key:
//   seed, W (land_realm7's record: W.realm is the realm, W.regions the 25 regions, W.R the trails, W.F the features, W.X the stairs), V
//   (the levels, levels-cell.mjs), T (the tile fields, levels-field-tile.mjs)
//   forestC, wetC, rockC (Float32Array a realm cell: the cell values the place reads), lvC (Int8Array: the region's level), landC, fordC
//   (Uint8Array), wideC (1: wide water, a water cell that is no ford),
//   nearC (1: the cell is within one cell of wide water), wetL (Float32Array: the wet field with a wide cell given the mean of its dry land
//   neighbours' value), any_near (1 when any cell is near wide water)
//   nF, nW, nR, nS, nP, nE, nD, nC, nM, nG: the noise fields (simplex.mjs records) t-forest, t-wet, t-rock, t-scrub, trail-wobble, t-floor,
//   t-dry, t-chan, t-chan-gap, ground-mix
//   the caches the later jobs fill: ck_* (the tile fields of a cell, ctx-fields.mjs), sec_tags (the sector's), cell_tags (the cells'):
//   slots by a cell's key, tag NaN where empty
//   sh_* the shore's tables (shore.mjs), st_* the stairs and ce_* the coast edges (ctx-ways.mjs), tr_* the trails and bridges
//   (ctx-trails.mjs), sp_*, fc_*, bl_* the streams (streams.mjs)
import { NR, RW, RH } from './realm-k.mjs';
import { land_realm7_new, land_realm7, WHOLE_OK } from './realm-whole.mjs';
import { land_lv_new, land_lv_set } from './levels-cell.mjs';
import { land_tile_new, land_tile_seed } from './levels-field-tile.mjs';
import { simplex_field } from './simplex.mjs';
import { L_MEADOW, L_POND, L_ROCK, L_WOOD, L_WATER } from './realm-level-k.mjs';
import { NC, region_wc } from './region-k.mjs';
import { land_shore_arrays, land_shore_seed } from './shore.mjs';
import { land_fields_arrays } from './ctx-fields.mjs';
import { land_ways_arrays, land_stairs_make } from './ctx-ways.mjs';
import { land_trails_arrays, land_trails_make } from './ctx-trails.mjs';
import { land_streams_arrays, land_streams_make } from './streams.mjs';
import { land_cell_arrays } from './cell.mjs';
import { land_plan_arrays } from './plan.mjs';
import { land_sector_arrays } from './sector.mjs';
import {
  CHUNK_SLOTS, SEC_SLOTS, CELL_SLOTS, NOISE_FOREST, NOISE_WET, NOISE_ROCK, NOISE_SCRUB, NOISE_TRAIL, NOISE_FLOOR, NOISE_DRY, NOISE_CHAN,
  NOISE_GAP, NOISE_MIX_TAG,
} from './ctx-k.mjs';

export function land_ctx_new(rule, tone) {
  const C = {
    seed: -1, rule, tone, W: land_realm7_new(rule), V: land_lv_new(rule, 0), T: land_tile_new(CHUNK_SLOTS),
    forestC: new Float32Array(NR), wetC: new Float32Array(NR), rockC: new Float32Array(NR), lvC: new Int8Array(NR),
    landC: new Uint8Array(NR), fordC: new Uint8Array(NR),
    wideC: new Uint8Array(NR), nearC: new Uint8Array(NR), wetL: new Float32Array(NR), any_near: 0, near_acc: new Float64Array(3),
    nF: null, nW: null, nR: null, nS: null, nP: null, nE: null, nD: null, nC: null, nM: null, nG: null,
    sec_tags: new Float64Array(SEC_SLOTS).fill(NaN), cell_tags: new Float64Array(CELL_SLOTS).fill(NaN),
  };
  land_shore_arrays(C);
  land_fields_arrays(C);
  land_ways_arrays(C);
  land_trails_arrays(C);
  land_streams_arrays(C);
  land_cell_arrays(C);
  land_plan_arrays(C);
  land_sector_arrays(C);
  return C;
}

// The cell values the place reads (the region's label keeps the picture and the map in step): the wood, the wet and the rock of a cell
// by its land kind and the realm's own fields F (wood), M (wet) and K (rock).
function forest_of(land, F) {
  if (land === L_WOOD) return Math.max(F, 0.86);
  if (land === L_MEADOW) return Math.min(F * 0.75, 0.46);
  return land === L_ROCK ? 0.32 : land === L_POND ? 0.42 : 0;
}

function wet_of(land, ford, M) {
  if (land === L_WATER) return ford ? 0.8 : 1.05;
  return land === L_POND ? 0.88 : 0.12 + 0.12 * M;
}

function rock_of(land, K) {
  return land === L_ROCK ? 1.05 : Math.min(K, 0.4) * 0.6;
}

function cell_values(C) {
  const re = C.W.realm;
  for (let s = 0; s < C.W.regions.length; s++) {
    const G = C.W.regions[s];
    for (let c = 0; c < NC; c++) {
      const w = region_wc(G.ax, G.ay, c);
      const land = G.land[c];
      C.landC[w] = land;
      C.lvC[w] = G.level[c];
      C.fordC[w] = G.ford[c] ? 1 : 0;
      C.forestC[w] = forest_of(land, re.F[w]);
      C.wetC[w] = wet_of(land, G.ford[c], re.M[w]);
      C.rockC[w] = rock_of(land, re.K[w]);
    }
  }
}

// One cell's pass over its eight neighbours: 1 when a wide cell is among them (or it is one); a wide cell takes the mean wet of the dry
// land beside it (a pond or a ford is no land to extend).
// The neighbour o of the cell i: into acc (Float64Array 3: the sum of the dry land's wet, its count, 1 when o is wide).
function near_read(C, i, o, acc) {
  if (C.wideC[o]) {
    acc[2] = 1;
    return;
  }
  if (C.wideC[i] && C.landC[o] !== L_WATER && C.landC[o] !== L_POND) {
    acc[0] += C.wetC[o];
    acc[1]++;
  }
}

function near_pass(C, cx, cy) {
  const i = cy * RW + cx;
  const acc = C.near_acc;
  acc[0] = 0;
  acc[1] = 0;
  acc[2] = C.wideC[i];
  for (let j = -1; j <= 1; j++) {
    for (let k = -1; k <= 1; k++) {
      if (cx + k >= 0 && cy + j >= 0 && cx + k < RW && cy + j < RH) near_read(C, i, (cy + j) * RW + cx + k, acc);
    }
  }
  if (acc[2]) {
    C.nearC[i] = 1;
    C.any_near = 1;
  }
  if (C.wideC[i] && acc[1]) C.wetL[i] = acc[0] / acc[1];
}

function wide_cells(C) {
  for (let i = 0; i < NR; i++) C.wideC[i] = C.landC[i] === L_WATER && !C.fordC[i] ? 1 : 0;
  C.wetL.set(C.wetC);
  C.nearC.fill(0);
  C.any_near = 0;
  for (let cy = 0; cy < RH; cy++) {
    for (let cx = 0; cx < RW; cx++) near_pass(C, cx, cy);
  }
}

function noise_fields(C, seed) {
  const f = (n) => simplex_field(seed, n.tag, n.freq, 0, n.octaves);
  C.nF = f(NOISE_FOREST);
  C.nW = f(NOISE_WET);
  C.nR = f(NOISE_ROCK);
  C.nS = f(NOISE_SCRUB);
  C.nP = f(NOISE_TRAIL);
  C.nE = f(NOISE_FLOOR);
  C.nD = f(NOISE_DRY);
  C.nC = f(NOISE_CHAN);
  C.nM = f(NOISE_GAP);
  C.nG = simplex_field(seed, NOISE_MIX_TAG, C.tone.scale, 0, C.tone.octaves);
}

export function land_ctx(seed, C) {
  land_realm7(seed, C.W);
  if (C.W.err !== WHOLE_OK) {
    C.seed = -1;
    return C;
  }
  C.seed = seed;
  cell_values(C);
  wide_cells(C);
  noise_fields(C, seed);
  land_shore_seed(C, seed);
  C.ce_have.fill(0);
  C.ck_tags.fill(NaN);
  C.sec_tags.fill(NaN);
  C.cell_tags.fill(NaN);
  land_lv_set(C.V, seed, C.W.realm, C.W.X.stairs, C.W.X.nstairs);
  land_tile_seed(C.T, seed);
  land_stairs_make(C);
  land_trails_make(C);
  land_streams_make(C);
  return C;
}

