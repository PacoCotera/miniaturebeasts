// What the realm's water and levels share about a slot (gen7/world.mjs:141-142, 278-282): the cells of a slot, the slot of a cell, the
// quantile
// and the top-k cut of a sorted run, and the jitter of a slot's attempt.
// The reference sorts arrays of values (`.sort((a, b) => b - a)`); here a run is cells sorted by the value they hold, with num_sort,
// which is stable
// like the reference's sort and is given the cells in the reference's order: the same order of equal values, and the runs are only
// read as values.

import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { num_sort } from './num.mjs';
import { MW, MH, ATLAS, RW, clamp } from './realm-k.mjs';

// slotCells(s): the 320 cells of slot s, row by row, into cells[0..319].
export function slot_cells(s, cells) {
  const ax = s % ATLAS;
  const ay = (s / ATLAS) | 0;
  let n = 0;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) cells[n++] = (ay * MH + y) * RW + ax * MW + x;
  return n;
}

// slotOfCell(x, y)
export function slot_of(x, y) {
  return ((y / MH) | 0) * ATLAS + ((x / MW) | 0);
}

// The reference's compare `(x, y) => y - x` and `(a, b) => a - b` on the value v[cell].
function by_desc(a, b, v) {
  return v[b] - v[a];
}

function by_asc(a, b, v) {
  return v[a] - v[b];
}

// Sorts cells[0..n) by v[cell], largest first (desc) or smallest first; tmp is scratch of n.
export function run_sort(cells, n, v, desc, tmp) {
  num_sort(cells, n, desc ? by_desc : by_asc, v, tmp);
}

// quantile(sorted, p) over a run sorted smallest first: the one at floor(p * (n - 1)) clamped, or 0 for an empty run.
export function run_quantile(v, cells, n, p) {
  if (n === 0) return 0;
  return v[cells[clamp(Math.floor(p * (n - 1)), 0, n - 1)]];
}

// cutTop(desc, k): the threshold that leaves the top k of a run sorted largest first above it.
export function run_cut_top(v, cells, n, k) {
  if (k <= 0) return Infinity;
  if (k >= n) return -Infinity;
  return (v[cells[k - 1]] + v[cells[k]]) / 2;
}

// jit(seed, s, t, tag): 0 on attempt 0, otherwise a stable hash of the slot and the attempt, -1..1, the swing widening with each
// attempt.
export function realm_jit(seed, s, t, tag) {
  if (!t) return 0;
  let h = dice_str(dice_int(dice_start(), seed), 'gen7');
  h = dice_int(dice_int(dice_str(dice_str(h, 'try'), tag), s), t);
  return (dice_end(h) / 2147483648 - 1) * (1 + t / 4);
}
