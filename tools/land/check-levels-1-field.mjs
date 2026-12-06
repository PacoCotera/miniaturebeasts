// The field part of the levels checker: tileFields, levelsOf (the raise line), qCell, wetCell, and where the private copy exports them
// qTile, qAtLeast, wetTile, coastQ16 and rimWobbleQ8; 60 cells a seed (the border
// ring, the coast and inland), Float32 arrays by bits, whole arrays whole. The first seed also reads 2,000 cells in a seeded order
// through a cache of 16 slots and one of 4,000.
import { readFileSync } from 'node:fs';
import { diff_doubles, diff_ints } from './ref.mjs';
import { dice_stream_new, dice_stream_below } from '../../src/rules/dice.mjs';
import { RW, RH } from '../../src/land/realm-k.mjs';
import { CW, CH, CELL_TILES } from '../../src/land/levels-k.mjs';
import { land_levels_new, land_levels_set, land_levels_wet, land_q_cell, land_wet_cell, land_q_tile, land_q_at_least,
  land_wet_tile } from '../../src/land/levels-field.mjs';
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
    const step = 1 + dice_stream_below(st, 3);
    const side = dice_stream_below(st, 4);
    const along = side < 2 ? dice_stream_below(st, RH) : dice_stream_below(st, RW);
    out.push(side === 0 ? [step, along] : side === 1 ? [RW - 1 - step, along] : side === 2 ? [along, step] : [along, RH - 1 - step]);
  }
  for (let k = 0; k < GROUPS; k++) out.push([4 + dice_stream_below(st, RW - 8), 4 + dice_stream_below(st, RH - 8)]);
  return out;
}

export function levels_open(ref, seed, slots) {
  const realm = ref.region.realm7(seed).realm;
  const levels = land_levels_new(slots);
  land_levels_set(levels, seed, realm.e0, realm.stairs || [], (realm.stairs || []).length, RULE);
  land_levels_wet(levels, realm.land, realm.ford, realm.M);
  const want = ref.levels.levelsOf(realm);
  return { realm, L: levels, want };
}

function view(array, base) {
  return array.subarray(base, base + CELL_TILES);
}

function cell_diff(ref, seed, opened, tiles, slot_x, slot_y) {
  const tw = ref.levels.tileFields(seed, slot_x, slot_y);
  const tb = land_tile_fields(tiles, slot_x, slot_y);
  const where = '(' + slot_x + ',' + slot_y + ')';
  let difference = diff_doubles(tw.height, view(tiles.height, tb)) && 'tile height ' + where;
  difference = difference || (diff_doubles(tw.wild, view(tiles.wild, tb)) && 'tile wild ' + where);
  difference = difference || (diff_doubles(tw.rock, view(tiles.rock, tb)) && 'tile rock ' + where);
  difference = difference || (diff_ints(ref.levels.qCell(opened.want, slot_x, slot_y), view(opened.L.q, land_q_cell(opened.L, slot_x,
    slot_y))) && 'qCell ' + where);
  difference = difference || (diff_ints(ref.levels.wetCell(opened.want, slot_x, slot_y), view(opened.L.wet, land_wet_cell(opened.L, slot_x,
    slot_y))) && 'wetCell ' + where);
  return difference || null;
}

// The tile functions the private copy exports: a tile's q, qAtLeast at thresholds round it, the wet flag, the coast's ramp and its wobble.
function tile_diff(ref, seed, opened, slot_x, slot_y, st) {
  const reference = ref.levels;
  if (!reference.qAtLeast) return 'no qAtLeast export in the reference copy';
  for (let k = 0; k < SAMPLES; k++) {
    const gx = slot_x * CW + dice_stream_below(st, CW);
    const gy = slot_y * CH + dice_stream_below(st, CH);
    const want_tile = reference.qTile(opened.want, gx, gy);
    if (want_tile !== land_q_tile(opened.L, gx, gy)) return 'qTile (' + gx + ',' + gy + ')';
    const th = want_tile - 6000 + dice_stream_below(st, 12001);
    if (reference.qAtLeast(opened.want, gx, gy, th) !== land_q_at_least(opened.L, gx, gy, th)) return 'qAtLeast (' + gx + ',' + gy
      + ') th ' + th;
    if (reference.wetTile(opened.want, gx, gy) !== land_wet_tile(opened.L, gx, gy)) return 'wetTile (' + gx + ',' + gy + ')';
    const sd = noise_sub_seed(seed, 'rim-wobble', 0);
    if (reference.coastQ16(seed, gx, gy) !== land_coast_q16(sd, gx, gy)) return 'coastQ16 (' + gx + ',' + gy + ')';
    if (reference.rimWobbleQ8(sd, k & 3, gx) !== land_rim_wobble_q8(sd, k & 3, gx)) return 'rimWobbleQ8 ' + gx;
  }
  return null;
}

// 2,000 cells in a seeded order through a small cache and a large one: the same numbers as the reference's.
function cache_diff(ref, seed, opened) {
  const small = land_levels_new(SMALL);
  const big = opened.L;
  land_levels_set(small, seed, opened.realm.e0, opened.realm.stairs || [], (opened.realm.stairs || []).length, RULE);
  land_levels_wet(small, opened.realm.land, opened.realm.ford, opened.realm.M);
  const tiles = land_tile_new(SMALL);
  land_tile_seed(tiles, seed);
  const st = dice_stream_new(seed + 99);
  for (let k = 0; k < CACHE_READS; k++) {
    const slot_x = dice_stream_below(st, RW);
    const slot_y = dice_stream_below(st, RH);
    const want = ref.levels.qCell(opened.want, slot_x, slot_y);
    if (diff_ints(want, view(small.q, land_q_cell(small, slot_x, slot_y)))) return 'cache of ' + SMALL + ' q (' + slot_x + ',' + slot_y
      + ') read ' + k;
    if (diff_ints(want, view(big.q, land_q_cell(big, slot_x, slot_y)))) return 'cache of ' + BIG + ' q (' + slot_x + ',' + slot_y
      + ') read ' + k;
    const ww = ref.levels.wetCell(opened.want, slot_x, slot_y);
    if (diff_ints(ww, view(small.wet, land_wet_cell(small, slot_x, slot_y)))) return 'cache of ' + SMALL + ' wet (' + slot_x + ',' + slot_y
      + ') read ' + k;
    if (k % 8 === 0 && diff_doubles(ref.levels.tileFields(seed, slot_x, slot_y).height,
      view(tiles.height, land_tile_fields(tiles, slot_x, slot_y)))) return 'cache of ' + SMALL + ' tile (' + slot_x + ',' + slot_y + ')';
  }
  return null;
}

export async function field_part(ref) {
  let first = true;
  return (seed) => {
    const opened = levels_open(ref, seed, BIG);
    if (diff_ints(opened.want.e0q, opened.L.e0q)) return { key: 'levelsOf e0q', index: 0 };
    const tiles = land_tile_new(BIG);
    land_tile_seed(tiles, seed);
    const st = dice_stream_new(seed * 13 + 5);
    for (const [slot_x, slot_y] of cells_of(seed)) {
      const bad = cell_diff(ref, seed, opened, tiles, slot_x, slot_y) || tile_diff(ref, seed, opened, slot_x, slot_y, st);
      if (bad) return { key: bad, index: -1 };
    }
    if (first) {
      first = false;
      const bad = cache_diff(ref, seed, opened);
      if (bad) return { key: bad, index: -1 };
    }
    return null;
  };
}
