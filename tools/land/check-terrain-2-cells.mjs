// The cells the terrain-2 checker builds (rewrite-land-terrain-2-3): found by the port's own context, proved equal by check-terrain-1,
// from the realm's land and trails.
// Ten classes: coast (the ring of cells beside the realm's border), sea edge (beside wide water, inland), river (a stream through it),
// pond, ford, stair (a south stair's
// upper cell), falls (a stream that comes out of a south face), bridge (the first cell of a span), trail fork (three or more trail arms),
// the home cell (the realm's middle).
import { RW, RH, NR } from '../../src/land/realm-k.mjs';
import { L_POND, L_WATER } from '../../src/land/realm-level-k.mjs';
import { DROP_FALLS } from '../../src/land/features-k.mjs';
import { STAIR_SOUTH } from '../../src/land/ctx-k.mjs';
import { sampler } from './check-terrain-1-util.mjs';

export const CLASSES = ['coast', 'sea edge', 'river', 'pond', 'ford', 'stair', 'falls', 'bridge', 'trail fork', 'home'];

function ring(c) {
  const cx = c % RW;
  const cy = (c / RW) | 0;
  return Math.min(cx, cy, RW - 1 - cx, RH - 1 - cy);
}

function land_cell(C, c) {
  return C.landC[c] !== L_WATER;
}

// The cells of each class, in the order of CLASSES.
function class_lists(C) {
  const lists = CLASSES.map(() => []);
  const home = (RH >> 1) * RW + (RW >> 1);
  for (let c = 0; c < NR; c++) {
    if (ring(c) === 1 && land_cell(C, c)) lists[0].push(c);
    if (C.nearC[c] && ring(c) >= 3 && land_cell(C, c)) lists[1].push(c);
    if (C.sp_by_start[c + 1] > C.sp_by_start[c] && land_cell(C, c)) lists[2].push(c);
    if (C.landC[c] === L_POND) lists[3].push(c);
    if (C.fordC[c]) lists[4].push(c);
    if (C.tr_by_start[c + 1] - C.tr_by_start[c] >= 3 && land_cell(C, c)) lists[8].push(c);
  }
  for (let i = 0; i < C.st_n; i++) if (C.st_kind[i] === STAIR_SOUTH) lists[5].push(C.st_ay[i] * RW + C.st_ax[i]);
  for (let p = 0; p < C.sp_n; p++) if (C.sp_drop[p] === DROP_FALLS && C.sp_from_raised[p]) lists[6].push(C.sp_c[p]);
  for (let b = 0; b < C.tr_nb; b++) lists[7].push(C.tr_br_cells[b * 2]);
  lists[9].push(land_cell(C, home) ? home : lists[2][0] || 0);
  return lists;
}

// `per` cells of each class, seeded; where a class has none, any land cell stands in. Answers [[X, Y], ...].
export function pick_cells(C, seed, per) {
  const pick = sampler(seed * 17 + 3);
  const cells = [];
  for (const list of class_lists(C)) {
    for (let i = 0; i < per; i++) {
      const c = list.length > 0 ? list[pick(list.length)] : pick(NR);
      cells.push([c % RW, (c / RW) | 0]);
    }
  }
  return cells;
}
