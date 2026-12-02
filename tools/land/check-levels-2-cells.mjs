// The levels-2 checker's cells: levelCell for the cells asked (bytes), the pocket and bank ways up of each cell, tileLevel, loweredAt and
// raised on seeded tiles of the cells (50,000 a seed in all), the window's sites (windowInfo) of every 25th cell, findWayup for every
// stair.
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
  for (let c = 0; c < RW * RH; c++) if (c % step === 0) out.push([c % RW, (c / RW) | 0]);
  return out;
}

function bytes_diff(want, V, base) {
  for (let i = 0; i < CELL_TILES; i++) if (want[i] !== V.cell_r[base + i]) return i;
  return -1;
}

function ways_diff(want, got) {
  if (want.length !== got.n) return 'count ' + want.length + ' ' + got.n;
  for (let k = 0; k < want.length; k++) {
    if (want[k].x !== got.x[k] || want[k].y !== got.y[k] || want[k].w !== 2 || want[k].h !== 1) return 'way ' + k;
  }
  return null;
}

function info_diff(want, I) {
  if (want.sites.length !== I.n[0]) return 'sites count ' + want.sites.length + ' ' + I.n[0];
  for (let k = 0; k < I.n[0]; k++) {
    const s = want.sites[k];
    if (s.x !== I.x[k] || s.y !== I.y[k] || !!s.real !== !!I.real[k] || !!s.bank !== !!I.bank[k]) return 'site ' + k;
  }
  return null;
}

// Seeded tiles of the cell: the three tile functions.
function tiles_diff(o, R, X, Y, per, st) {
  for (let k = 0; k < per; k++) {
    const gx = X * CW + dice_stream_below(st, CW);
    const gy = Y * CH + dice_stream_below(st, CH);
    if (R.tileLevel(o.want, gx, gy) !== land_tile_level(o.V, gx, gy)) return 'tileLevel (' + gx + ',' + gy + ')';
    if (R.loweredAt(o.want, gx, gy) !== land_lowered_at(o.V, gx, gy)) return 'loweredAt (' + gx + ',' + gy + ')';
    if (R.raised(o.want, gx, gy) !== land_raised(o.V, gx, gy)) return 'raised (' + gx + ',' + gy + ')';
  }
  return null;
}

// The tiles beyond the realm and along its rim: level 0 outside, the rim read as the reference reads it.
function rim_diff(o, R, st) {
  for (let k = 0; k < 400; k++) {
    const gx = dice_stream_below(st, RW * CW + 80) - 40;
    const gy = dice_stream_below(st, 60) - 30 + (k & 1 ? RH * CH - 30 : 0);
    if (R.tileLevel(o.want, gx, gy) !== land_tile_level(o.V, gx, gy)) return 'rim tileLevel (' + gx + ',' + gy + ')';
    if (R.loweredAt(o.want, gx, gy) !== land_lowered_at(o.V, gx, gy)) return 'rim loweredAt (' + gx + ',' + gy + ')';
  }
  return null;
}

// One cell: its bytes, ways up, tiles and (every INFO_EVERY) window sites.
function cell_diff(o, R, X, Y, n, per, st, out) {
  const want = R.levelCell(o.want, X, Y);
  const at = bytes_diff(want, o.V, land_level_cell(o.V, X, Y));
  const where = '(' + X + ',' + Y + ')';
  if (at >= 0) return 'levelCell ' + where + ' tile ' + at;
  land_pocket_wayups(o.V, X, Y, out);
  const p = ways_diff(R.pocketWayups(o.want, X, Y), out);
  if (p) return 'pocketWayups ' + where + ' ' + p;
  land_bank_wayups(o.V, X, Y, out);
  const b = ways_diff(R.bankWayups(o.want, X, Y), out);
  if (b) return 'bankWayups ' + where + ' ' + b;
  const t = tiles_diff(o, R, X, Y, per, st);
  if (t) return t + ' in ' + where;
  if (n % INFO_EVERY !== 0) return null;
  const i = info_diff(R.windowInfo(o.want, X, Y), land_window_info(o.V, X, Y));
  return i ? 'windowInfo ' + where + ' ' + i : null;
}

// The cells in order; null, or the first difference as { key, index }.
export function cells_check(ref, o, cells, stats) {
  const R = ref.levels;
  const st = dice_stream_new(o.seed * 17 + 3);
  const per = Math.max(1, Math.ceil(TILES_A_SEED / cells.length));
  const out = land_wayups_new();
  for (let n = 0; n < cells.length; n++) {
    const bad = cell_diff(o, R, cells[n][0], cells[n][1], n, per, st, out);
    if (bad) return { key: bad, index: n };
    stats.cells++;
    stats.tiles += per;
  }
  const rim = rim_diff(o, R, st);
  return rim ? { key: rim, index: -1 } : null;
}

// findWayup for every stair of the realm, at level 0 and level 1.
export function wayups_check(ref, o, stats) {
  const R = ref.levels;
  const out = new Int32Array(2);
  for (const s of o.realm.stairs || []) {
    for (let k = 0; k < 2; k++) {
      const want = R.findWayup(o.want, s.X, s.Y, s.port, k);
      const got = land_find_wayup(o.V, s.X, s.Y, s.port, k, out);
      const same = want === null ? got === 0 : got === 1 && want.x === out[0] && want.y === out[1] && want.w === 2 && want.h === 1;
      if (!same) return { key: 'findWayup (' + s.X + ',' + s.Y + ') k ' + k, index: -1 };
      stats.wayups++;
      if (want) stats.standing++;
    }
  }
  return null;
}
