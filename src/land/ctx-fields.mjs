// The tile fields of a cell and the levels of a tile as a place reads them (reference gen7/place.mjs:113-152: chunk, tileField, levelAt,
// raisedAt), on the context record C (ctx.mjs).
//   land_chunk(C, X, Y) the base of the cell's 24 x 28 values in C.ck_forest, C.ck_rock, C.ck_wet, C.ck_scrub and C.ck_push (Float32Array,
//   as the reference stores them);
//                                                a cache of CHUNK_SLOTS slots by the cell's key, so a base is good until the next call that
//                                                makes another cell
//   land_tile_field(C, land, X, Y, tx, ty, wild, rockiness, out) the five fields of one tile into out (Float64Array 5: forest, rock, wet,
//   scrub, push), each already rounded to single
//                                                precision; the reference's module scratch TF is the argument out
//   land_level_at(C, gx, gy)                     a world tile's level (0 at the map's end)
//   land_raised_at(C, gx, gy)                    1 where the tile is raised
import { num_hypot } from './num.mjs';
import { simplex_at } from './simplex.mjs';
import { L_ROCK, L_WOOD, L_POND } from './realm-level-k.mjs';
import { CW, CH, CELL_TILES } from './levels-k.mjs';
import { land_inland } from './levels-coast.mjs';
import { land_tile_fields, cell_key, cache_slot } from './levels-field-tile.mjs';
import { land_tile_level, land_raised } from './levels-cell.mjs';
import { land_cell_idx } from './ctx-cells.mjs';
import { land_shore_value, SHORE_NONE } from './shore.mjs';
import { COAST_REACH, CHUNK_SLOTS } from './ctx-k.mjs';

export function land_fields_arrays(C) {
  const n = CHUNK_SLOTS * CELL_TILES;
  C.ck_tags = new Float64Array(CHUNK_SLOTS).fill(NaN);
  C.ck_forest = new Float32Array(n);
  C.ck_rock = new Float32Array(n);
  C.ck_wet = new Float32Array(n);
  C.ck_scrub = new Float32Array(n);
  C.ck_push = new Float32Array(n);
  C.tf = new Float64Array(5);
  C.tf_idx = new Int32Array(4);
  C.tf_shore = new Float64Array(1);
}

// The bilinear blend of a cell array at the four cells C.tf_idx (the reference's bil and bl).
function bil(A, ix, a, b) {
  return A[ix[0]] * (1 - a) * (1 - b) + A[ix[1]] * a * (1 - b) + A[ix[2]] * (1 - a) * b + A[ix[3]] * a * b;
}

// The pull of the bump the map's land kind makes at the cell's middle: it falls to nothing before the cell's edge, so no seam.
function bump_at(tx, ty) {
  return Math.max(0, 1 - num_hypot((tx - (CW - 1) / 2) / 9, (ty - (CH - 1) / 2) / 10));
}

// Beside wide water the shore is the wandering line of shore.mjs, never the bilinear blend of the cell labels along the seam; a pond cell's
// wet is the larger of its own pond's field
// and the wide water's field fading in from the seam.
function wet_by_shore(C, land, gx, gy, tx, ty, a, b) {
  const fr = Math.fround;
  const code = land_shore_value(C, gx, gy, C.tf_shore);
  const sv = C.tf_shore[0];
  let wet = fr((code !== SHORE_NONE && sv > 0 ? 1.05 : bil(C.wetL, C.tf_idx, a, b)) + 0.22 * simplex_at(C.nW, gx, gy));
  if (land === L_POND) wet = Math.max(wet, fr(bil(C.wetL, C.tf_idx, a, b) + 0.22 * simplex_at(C.nW, gx, gy) + 0.3 * bump_at(tx, ty)));
  return wet;
}

export function land_tile_field(C, land, X, Y, tx, ty, wild, rockiness, out) {
  const gx = X * CW + tx;
  const gy = Y * CH + ty;
  const u = (gx + 0.5) / CW - 0.5;
  const v = (gy + 0.5) / CH - 0.5;
  const X0 = Math.floor(u);
  const Y0 = Math.floor(v);
  const a = u - X0;
  const b = v - Y0;
  const ix = C.tf_idx;
  ix[0] = land_cell_idx(X0, Y0);
  ix[1] = land_cell_idx(X0 + 1, Y0);
  ix[2] = land_cell_idx(X0, Y0 + 1);
  ix[3] = land_cell_idx(X0 + 1, Y0 + 1);
  const fr = Math.fround;
  let forest = fr(0.55 * wild + 0.45 * bil(C.forestC, ix, a, b) + 0.12 * simplex_at(C.nF, gx, gy));
  let rock = fr(0.3 * rockiness + 0.7 * bil(C.rockC, ix, a, b) + 0.12 * simplex_at(C.nR, gx, gy));
  let wet = fr(bil(C.wetC, ix, a, b) + 0.22 * simplex_at(C.nW, gx, gy));
  let push = 0;
  const own = land_cell_idx(Math.floor(gx / CW), Math.floor(gy / CH));
  if (C.nearC[own] && !C.fordC[own]) wet = wet_by_shore(C, land, gx, gy, tx, ty, a, b);
  const scrub = fr(simplex_at(C.nS, gx, gy));
  if (land === L_ROCK) rock = fr(rock + 0.5 * bump_at(tx, ty));
  else if (land === L_WOOD) push = fr(0.5 * bump_at(tx, ty));
  if (land_inland(gx, gy) < COAST_REACH) {
    rock = 0;
    push = 0;
    forest = 0;
    wet = 0;
  }
  out[0] = forest;
  out[1] = rock;
  out[2] = wet;
  out[3] = scrub;
  out[4] = push;
}

export function land_chunk(C, X, Y) {
  const key = cell_key(X, Y);
  const slot = cache_slot(key, CHUNK_SLOTS);
  const base = slot * CELL_TILES;
  if (C.ck_tags[slot] === key) return base;
  const T = C.T;
  const f0 = land_tile_fields(T, X, Y);
  const land = C.landC[land_cell_idx(X, Y)];
  const out = C.tf;
  for (let ty = 0; ty < CH; ty++) {
    for (let tx = 0; tx < CW; tx++) {
      const k = ty * CW + tx;
      land_tile_field(C, land, X, Y, tx, ty, T.wild[f0 + k], T.rock[f0 + k], out);
      C.ck_forest[base + k] = out[0];
      C.ck_rock[base + k] = out[1];
      C.ck_wet[base + k] = out[2];
      C.ck_scrub[base + k] = out[3];
      C.ck_push[base + k] = out[4];
    }
  }
  C.ck_tags[slot] = key;
  return base;
}

export function land_level_at(C, gx, gy) {
  return land_tile_level(C.V, gx, gy);
}

export function land_raised_at(C, gx, gy) {
  return land_raised(C.V, gx, gy) ? 1 : 0;
}
