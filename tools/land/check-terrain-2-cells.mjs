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

function ring(cell) {
  const cx = cell % RW;
  const cy = (cell / RW) | 0;
  return Math.min(cx, cy, RW - 1 - cx, RH - 1 - cy);
}

function land_cell(ctx, cell) {
  return ctx.landC[cell] !== L_WATER;
}

// The cells of each class, in the order of CLASSES.
function class_lists(ctx) {
  const lists = CLASSES.map(() => []);
  const home = (RH >> 1) * RW + (RW >> 1);
  for (let cell = 0; cell < NR; cell++) {
    if (ring(cell) === 1 && land_cell(ctx, cell)) lists[0].push(cell);
    if (ctx.nearC[cell] && ring(cell) >= 3 && land_cell(ctx, cell)) lists[1].push(cell);
    if (ctx.sp_by_start[cell + 1] > ctx.sp_by_start[cell] && land_cell(ctx, cell)) lists[2].push(cell);
    if (ctx.landC[cell] === L_POND) lists[3].push(cell);
    if (ctx.fordC[cell]) lists[4].push(cell);
    if (ctx.tr_by_start[cell + 1] - ctx.tr_by_start[cell] >= 3 && land_cell(ctx, cell)) lists[8].push(cell);
  }
  for (let i = 0; i < ctx.st_n; i++) if (ctx.st_kind[i] === STAIR_SOUTH) lists[5].push(ctx.st_ay[i] * RW + ctx.st_ax[i]);
  for (let piece = 0; piece < ctx.sp_n; piece++) if (ctx.sp_drop[piece] === DROP_FALLS
    && ctx.sp_from_raised[piece]) lists[6].push(ctx.sp_c[piece]);
  for (let bridge = 0; bridge < ctx.tr_nb; bridge++) lists[7].push(ctx.tr_br_cells[bridge * 2]);
  lists[9].push(land_cell(ctx, home) ? home : lists[2][0] || 0);
  return lists;
}

// `per` cells of each class, seeded; where a class has none, any land cell stands in. Answers [[X, Y], ...].
export function pick_cells(ctx, seed, per) {
  const pick = sampler(seed * 17 + 3);
  const cells = [];
  for (const list of class_lists(ctx)) {
    for (let i = 0; i < per; i++) {
      const cell = list.length > 0 ? list[pick(list.length)] : pick(NR);
      cells.push([cell % RW, (cell / RW) | 0]);
    }
  }
  return cells;
}
