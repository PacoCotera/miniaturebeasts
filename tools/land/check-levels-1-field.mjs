// The field part of the levels checker: tileFields, levelsOf (the raise line), qCell, wetCell, and where the private copy exports them
// qTile, qAtLeast, wetTile, coastQ16 and rimWobbleQ8; 60 cells a seed (the border
// ring, the coast and inland), Float32 arrays by bits, whole arrays whole. The first seed also reads 2,000 cells in a seeded order
// through a cache of 16 slots and one of 4,000.
import { readFileSync } from 'node:fs';
import { diff_doubles, diff_ints } from './ref.mjs';
import { dice_stream_new, dice_stream_below } from '../../src/rules/dice.mjs';
import { RW, RH } from '../../src/land/realm-k.mjs';
import { CW, CH, CELL_TILES } from '../../src/land/levels-k.mjs';
import { land_levels_new, land_levels_set, land_levels_wet, land_q_cell, land_wet_cell, land_q_tile, land_q_at_least, land_wet_tile } from '../../src/land/levels-field.mjs';
import { land_coast_q16, land_rim_wobble_q8 } from '../../src/land/levels-field-rim.mjs';
import { land_tile_new, land_tile_seed, land_tile_fields } from '../../src/land/levels-field-tile.mjs';
import { noise_sub_seed } from '../../src/land/noise-q.mjs';

const RULE = JSON.parse(readFileSync(new URL('../../baked/land-rules/land-rule.json', import.meta.url), 'utf8'));
const GROUPS = 20;
const SAMPLES = 40;
const CACHE_READS = 2000;
const SMALL = 16;
const BIG = 4000;

// 20 cells on the border ring, 20 within three cells of it (the coast), 20 inland.
function cells_of(seed) {
  const st = dice_stream_new(seed * 7 + 1);
  const out = [];
  for (let k = 0; k < GROUPS; k++) {
    const side = dice_stream_below(st, 4);
    const along = side < 2 ? dice_stream_below(st, RH) : dice_stream_below(st, RW);
    out.push(side === 0 ? [0, along] : side === 1 ? [RW - 1, along] : side === 2 ? [along, 0] : [along, RH - 1]);
  }
  for (let k = 0; k < GROUPS; k++) {
    const d = 1 + dice_stream_below(st, 3);
    const side = dice_stream_below(st, 4);
    const along = side < 2 ? dice_stream_below(st, RH) : dice_stream_below(st, RW);
    out.push(side === 0 ? [d, along] : side === 1 ? [RW - 1 - d, along] : side === 2 ? [along, d] : [along, RH - 1 - d]);
  }
  for (let k = 0; k < GROUPS; k++) out.push([4 + dice_stream_below(st, RW - 8), 4 + dice_stream_below(st, RH - 8)]);
  return out;
}

export function levels_open(ref, seed, slots) {
  const realm = ref.region.realm7(seed).realm;
  const L = land_levels_new(slots);
  land_levels_set(L, seed, realm.e0, realm.stairs || [], (realm.stairs || []).length, RULE);
  land_levels_wet(L, realm.land, realm.ford, realm.M);
  const want = ref.levels.levelsOf(realm);
  return { realm, L, want };
}

function view(a, base) {
  return a.subarray(base, base + CELL_TILES);
}

function cell_diff(ref, seed, o, T, X, Y) {
  const tw = ref.levels.tileFields(seed, X, Y);
  const tb = land_tile_fields(T, X, Y);
  const where = '(' + X + ',' + Y + ')';
  let d = diff_doubles(tw.height, view(T.height, tb)) && 'tile height ' + where;
  d = d || (diff_doubles(tw.wild, view(T.wild, tb)) && 'tile wild ' + where);
  d = d || (diff_doubles(tw.rock, view(T.rock, tb)) && 'tile rock ' + where);
  d = d || (diff_ints(ref.levels.qCell(o.want, X, Y), view(o.L.q, land_q_cell(o.L, X, Y))) && 'qCell ' + where);
  d = d || (diff_ints(ref.levels.wetCell(o.want, X, Y), view(o.L.wet, land_wet_cell(o.L, X, Y))) && 'wetCell ' + where);
  return d || null;
}

// The tile functions the private copy exports: a tile's q, qAtLeast at thresholds round it, the wet flag, the coast's ramp and its wobble.
function tile_diff(ref, seed, o, X, Y, st) {
  const R = ref.levels;
  if (!R.qAtLeast) return 'no qAtLeast export in the reference copy';
  for (let k = 0; k < SAMPLES; k++) {
    const gx = X * CW + dice_stream_below(st, CW);
    const gy = Y * CH + dice_stream_below(st, CH);
    const q = R.qTile(o.want, gx, gy);
    if (q !== land_q_tile(o.L, gx, gy)) return 'qTile (' + gx + ',' + gy + ')';
    const th = q - 6000 + dice_stream_below(st, 12001);
    if (R.qAtLeast(o.want, gx, gy, th) !== land_q_at_least(o.L, gx, gy, th)) return 'qAtLeast (' + gx + ',' + gy + ') th ' + th;
    if (R.wetTile(o.want, gx, gy) !== land_wet_tile(o.L, gx, gy)) return 'wetTile (' + gx + ',' + gy + ')';
    const sd = noise_sub_seed(seed, 'rim-wobble', 0);
    if (R.coastQ16(seed, gx, gy) !== land_coast_q16(sd, gx, gy)) return 'coastQ16 (' + gx + ',' + gy + ')';
    if (R.rimWobbleQ8(sd, k & 3, gx) !== land_rim_wobble_q8(sd, k & 3, gx)) return 'rimWobbleQ8 ' + gx;
  }
  return null;
}

// 2,000 cells in a seeded order through a small cache and a large one: the same numbers as the reference's.
function cache_diff(ref, seed, o) {
  const small = land_levels_new(SMALL);
  const big = o.L;
  land_levels_set(small, seed, o.realm.e0, o.realm.stairs || [], (o.realm.stairs || []).length, RULE);
  land_levels_wet(small, o.realm.land, o.realm.ford, o.realm.M);
  const T = land_tile_new(SMALL);
  land_tile_seed(T, seed);
  const st = dice_stream_new(seed + 99);
  for (let k = 0; k < CACHE_READS; k++) {
    const X = dice_stream_below(st, RW);
    const Y = dice_stream_below(st, RH);
    const want = ref.levels.qCell(o.want, X, Y);
    if (diff_ints(want, view(small.q, land_q_cell(small, X, Y)))) return 'cache of ' + SMALL + ' q (' + X + ',' + Y + ') read ' + k;
    if (diff_ints(want, view(big.q, land_q_cell(big, X, Y)))) return 'cache of ' + BIG + ' q (' + X + ',' + Y + ') read ' + k;
    const ww = ref.levels.wetCell(o.want, X, Y);
    if (diff_ints(ww, view(small.wet, land_wet_cell(small, X, Y)))) return 'cache of ' + SMALL + ' wet (' + X + ',' + Y + ') read ' + k;
    if (k % 8 === 0 && diff_doubles(ref.levels.tileFields(seed, X, Y).height, view(T.height, land_tile_fields(T, X, Y)))) return 'cache of ' + SMALL + ' tile (' + X + ',' + Y + ')';
  }
  return null;
}

export async function field_part(ref) {
  let first = true;
  return (seed) => {
    const o = levels_open(ref, seed, BIG);
    if (diff_ints(o.want.e0q, o.L.e0q)) return { key: 'levelsOf e0q', index: 0 };
    const T = land_tile_new(BIG);
    land_tile_seed(T, seed);
    const st = dice_stream_new(seed * 13 + 5);
    for (const [X, Y] of cells_of(seed)) {
      const bad = cell_diff(ref, seed, o, T, X, Y) || tile_diff(ref, seed, o, X, Y, st);
      if (bad) return { key: bad, index: -1 };
    }
    if (first) {
      first = false;
      const bad = cache_diff(ref, seed, o);
      if (bad) return { key: bad, index: -1 };
    }
    return null;
  };
}
