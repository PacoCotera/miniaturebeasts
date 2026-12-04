// The decor part of the hold-1 checker (rewrite-land-hold-1-3): the port's decor made on the port's own land record (whose mask reader is
// now the port's plan), against the reference's decorOf(seed): the four lists of a cell (props, decals, reed banks, reed clumps) on the
// rectangles check-decor.mjs's cell_diff uses, 40 cells a seed, every list whole and in order.
import { cell_diff, cells_of, work_lists } from './check-decor.mjs';
import { fail } from './check-terrain-1-util.mjs';

const CELLS = 40;

export function check_decor(env, ref, seed) {
  const Dr = ref.place.decorOf(seed);
  const work = env.work || (env.work = work_lists());
  for (const cell of cells_of(ref.place, seed, CELLS)) {
    const difference = cell_diff(Dr, env.D, env.R, cell, work);
    if (difference) return fail(`decor of cell ${cell.X},${cell.Y}: ${difference.key}`, difference.index);
  }
  env.notes.push(`decor: seed ${seed} ${CELLS} cells`);
  return null;
}
