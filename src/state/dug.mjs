// What a Rupar has left on this expedition (data/dug.mjs): g.dug, one list for the whole expedition, each entry a kind, the place's
// realm cell and the tile. The save's record holds it (dg_*, state/restore-dug.mjs). A note names the setter rules call; the file's
// own clear writer and the save's load assign too. Nothing outside state/ assigns to them.
import { DUG_HOLE, DUG_WAY, DUG_DONE, DUG_MAX, DUG_HOLES_MAX } from '../data/dug.mjs';
import { BANK_SITES_MAX } from '../data/round.mjs';

export function dug_new() {
  return {
    count: 0,
    cell: new Int16Array(DUG_MAX),   // writer: dug_add. The place's realm cell.
    kind: new Uint8Array(DUG_MAX),   // writer: dug_add. DUG_HOLE or DUG_WAY.
    x: new Uint8Array(DUG_MAX),      // writer: dug_add. The tile in the place.
    y: new Uint8Array(DUG_MAX),
  };
}

// A new expedition: nothing is left.
export function dug_clear(dug) {
  dug.count = 0;
  dug.cell.fill(0);
  dug.kind.fill(0);
  dug.x.fill(0);
  dug.y.fill(0);
}

// A new expedition: the holes are gone and each way is shut (the wall is whole), but the list remembers it was dug today (DUG_DONE), so
// a Rupar does not dig it again until the night passes.
export function dug_set_out(dug) {
  let kept = 0;
  for (let i = 0; i < dug.count; i++) {
    if (dug.kind[i] === DUG_HOLE) continue;
    dug.cell[kept] = dug.cell[i];
    dug.kind[kept] = DUG_DONE;
    dug.x[kept] = dug.x[i];
    dug.y[kept] = dug.y[i];
    kept += 1;
  }
  for (let i = kept; i < dug.count; i++) { dug.cell[i] = 0; dug.kind[i] = 0; dug.x[i] = 0; dug.y[i] = 0; }
  dug.count = kept;
}

// The night passes: what was dug today may be dug again.
export function dug_day_turn(dug) {
  let kept = 0;
  for (let i = 0; i < dug.count; i++) {
    if (dug.kind[i] === DUG_DONE) continue;
    dug.cell[kept] = dug.cell[i];
    dug.kind[kept] = dug.kind[i];
    dug.x[kept] = dug.x[i];
    dug.y[kept] = dug.y[i];
    kept += 1;
  }
  for (let i = kept; i < dug.count; i++) { dug.cell[i] = 0; dug.kind[i] = 0; dug.x[i] = 0; dug.y[i] = 0; }
  dug.count = kept;
}

// How many of `kind` the list holds in realm cell `cell` (-1: in all places).
export function dug_count(dug, kind, cell) {
  let count = 0;
  for (let i = 0; i < dug.count; i++) if (dug.kind[i] === kind && (cell < 0 || dug.cell[i] === cell)) count += 1;
  return count;
}

// The entry of `kind` on tile (x, y) of the cell, or -1.
export function dug_at(dug, kind, cell, x, y) {
  for (let i = 0; i < dug.count; i++) {
    if (dug.kind[i] === kind && dug.cell[i] === cell && dug.x[i] === x && dug.y[i] === y) return i;
  }
  return -1;
}

// An entry joins the list. Returns 1, or 0 when the list is full (holes have room for DUG_HOLES_MAX of the DUG_MAX: the ways always do).
export function dug_add(dug, kind, cell, x, y) {
  if (dug.count >= DUG_MAX || (kind === DUG_HOLE && dug_count(dug, DUG_HOLE, -1) >= DUG_HOLES_MAX)) return 0;
  dug.cell[dug.count] = cell;
  dug.kind[dug.count] = kind;
  dug.x[dug.count] = x;
  dug.y[dug.count] = y;
  dug.count += 1;
  return 1;
}

// The ways of the list that lie in realm cell `cell` into level `lv` (the only writer of its way_*): the level is told again whenever
// the place in play changes, a way opens, the list is loaded or an expedition ends.
export function dug_ways_put(dug, cell, lv) {
  lv.way_n = 0;
  for (let i = 0; i < dug.count && lv.way_n < BANK_SITES_MAX; i++) {
    if (dug.kind[i] !== DUG_WAY || dug.cell[i] !== cell) continue;
    lv.way_x[lv.way_n] = dug.x[i];
    lv.way_y[lv.way_n] = dug.y[i];
    lv.way_n += 1;
  }
}

// The place in play takes its ways from the list (a game that holds no world, or no place yet, has nothing to tell).
export function dug_sync(game) {
  const lv = game.world !== null && game.slot >= 0 ? game.world.lv[game.slot] : null;
  if (lv !== null && lv !== undefined) dug_ways_put(game.dug, game.cell, lv);
}
