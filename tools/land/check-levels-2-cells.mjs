// The levels-2 checker's cells: levelCell for the cells asked (bytes), the pocket and bank ways up of each cell,
// tileLevel, loweredAt and raised on seeded tiles of the cells (50,000 a seed in all), the window's sites (windowInfo) of
// every 25th cell, findWayup for every stair.
import { dice_stream_new, dice_stream_below } from '../../src/rules/dice.mjs';
import { RW, RH } from '../../src/land/realm-k.mjs';
import { CW, CH, CELL_TILES } from '../../src/land/levels-k.mjs';
import { land_level_cell, land_tile_level, land_lowered_at, land_raised, land_pocket_wayups, land_bank_wayups,
    land_wayups_new } from '../../src/land/levels-cell.mjs';
import { land_window_info, land_find_wayup } from '../../src/land/levels-cell.mjs';

const TILES_A_SEED = 50000;
const INFO_EVERY = 25;

// The cells a seed is checked on, row by row: every cell, or every third, or every nth.
export function cells_of(step) {
  const out = [];
  for (let cell = 0; cell < RW * RH; cell++) if (cell % step === 0) out.push([cell % RW, (cell / RW) | 0]);
  return out;
}

function bytes_diff(want, view, base) {
  for (let i = 0; i < CELL_TILES; i++) if (want[i] !== view.cell_r[base + i]) return i;
  return -1;
}

function ways_diff(want, got) {
  if (want.length !== got.n) return 'count ' + want.length + ' ' + got.n;
  for (let k = 0; k < want.length; k++) {
    if (want[k].x !== got.x[k] || want[k].y !== got.y[k] || want[k].w !== 2 || want[k].h !== 1) return 'way ' + k;
  }
  return null;
}

function info_diff(want, info) {
  if (want.sites.length !== info.n[0]) return 'sites count ' + want.sites.length + ' ' + info.n[0];
  for (let k = 0; k < info.n[0]; k++) {
    const site = want.sites[k];
    if (site.x !== info.x[k] || site.y !== info.y[k] || !!site.real !== !!info.real[k] || !!site.bank !== !!info.bank[k]) return 'site '
      + k;
  }
  return null;
}

// Seeded tiles of the cell: the three tile functions.
function tiles_diff(opened, reference, slot_x, slot_y, per, st) {
  for (let k = 0; k < per; k++) {
    const gx = slot_x * CW + dice_stream_below(st, CW);
    const gy = slot_y * CH + dice_stream_below(st, CH);
    if (reference.tileLevel(opened.want, gx, gy) !== land_tile_level(opened.V, gx, gy)) return 'tileLevel (' + gx + ',' + gy + ')';
    if (reference.loweredAt(opened.want, gx, gy) !== land_lowered_at(opened.V, gx, gy)) return 'loweredAt (' + gx + ',' + gy + ')';
    if (reference.raised(opened.want, gx, gy) !== land_raised(opened.V, gx, gy)) return 'raised (' + gx + ',' + gy + ')';
  }
  return null;
}

// The tiles beyond the realm and along its rim: level 0 outside, the rim read as the reference reads it.
function rim_diff(opened, reference, st) {
  for (let k = 0; k < 400; k++) {
    const gx = dice_stream_below(st, RW * CW + 80) - 40;
    const gy = dice_stream_below(st, 60) - 30 + (k & 1 ? RH * CH - 30 : 0);
    if (reference.tileLevel(opened.want, gx, gy) !== land_tile_level(opened.V, gx, gy)) return 'rim tileLevel (' + gx + ',' + gy + ')';
    if (reference.loweredAt(opened.want, gx, gy) !== land_lowered_at(opened.V, gx, gy)) return 'rim loweredAt (' + gx + ',' + gy + ')';
  }
  return null;
}

// One cell: its bytes, ways up, tiles and (every INFO_EVERY) window sites.
function cell_diff(opened, reference, slot_x, slot_y, index, per, st, out) {
  const want = reference.levelCell(opened.want, slot_x, slot_y);
  const at = bytes_diff(want, opened.V, land_level_cell(opened.V, slot_x, slot_y));
  const where = '(' + slot_x + ',' + slot_y + ')';
  if (at >= 0) return 'levelCell ' + where + ' tile ' + at;
  land_pocket_wayups(opened.V, slot_x, slot_y, out);
  const pocket_diff = ways_diff(reference.pocketWayups(opened.want, slot_x, slot_y), out);
  if (pocket_diff) return 'pocketWayups ' + where + ' ' + pocket_diff;
  land_bank_wayups(opened.V, slot_x, slot_y, out);
  const bank_diff = ways_diff(reference.bankWayups(opened.want, slot_x, slot_y), out);
  if (bank_diff) return 'bankWayups ' + where + ' ' + bank_diff;
  const tiles = tiles_diff(opened, reference, slot_x, slot_y, per, st);
  if (tiles) return tiles + ' in ' + where;
  if (index % INFO_EVERY !== 0) return null;
  const i = info_diff(reference.windowInfo(opened.want, slot_x, slot_y), land_window_info(opened.V, slot_x, slot_y));
  return i ? 'windowInfo ' + where + ' ' + i : null;
}

// The cells in order; null, or the first difference as { key, index }.
export function cells_check(ref, opened, cells, stats) {
  const reference = ref.levels;
  const st = dice_stream_new(opened.seed * 17 + 3);
  const per = Math.max(1, Math.ceil(TILES_A_SEED / cells.length));
  const out = land_wayups_new();
  for (let index = 0; index < cells.length; index++) {
    const bad = cell_diff(opened, reference, cells[index][0], cells[index][1], index, per, st, out);
    if (bad) return { key: bad, index: index };
    stats.cells++;
    stats.tiles += per;
  }
  const rim = rim_diff(opened, reference, st);
  return rim ? { key: rim, index: -1 } : null;
}

// findWayup for every stair of the realm, at level 0 and level 1.
export function wayups_check(ref, opened, stats) {
  const reference = ref.levels;
  const out = new Int32Array(2);
  for (const stair of opened.realm.stairs || []) {
    for (let k = 0; k < 2; k++) {
      const want = reference.findWayup(opened.want, stair.X, stair.Y, stair.port, k);
      const got = land_find_wayup(opened.V, stair.X, stair.Y, stair.port, k, out);
      const same = want === null ? got === 0 : got === 1 && want.x === out[0] && want.y === out[1] && want.w === 2 && want.h === 1;
      if (!same) return { key: 'findWayup (' + stair.X + ',' + stair.Y + ') k ' + k, index: -1 };
      stats.wayups++;
      if (want) stats.standing++;
    }
  }
  return null;
}
