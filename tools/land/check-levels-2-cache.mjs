// The levels-2 checker's cache proof (docs/land-maker-port.md rule 4, as the first levels checker does): the caches of the port are fixed
// slots that
// never change an answer. The first seed is read through the reference's sizes and through the small sizes (LIM_SMALL: 3 cells a cache of
// cells, 40 of the field, the no-bank windows 2 of 13, and the q and wet cache of 64) with a seeded order of cells; both are compared with
// the reference, which has its own caches at their own sizes.
import { dice_stream_new, dice_stream_below } from '../../src/rules/dice.mjs';
import { RW, RH } from '../../src/land/realm-k.mjs';
import { open_seed } from './check-levels-2-open.mjs';
import { cells_check, wayups_check } from './check-levels-2-cells.mjs';
import { banks_check } from './check-levels-2-banks.mjs';

const CELLS = 40;

function random_cells(seed) {
  const st = dice_stream_new(seed + 77);
  const out = [];
  for (let k = 0; k < CELLS; k++) out.push([1 + dice_stream_below(st, RW - 2), 1 + dice_stream_below(st, RH - 2)]);
  return out;
}

export async function cache_check(ref, seed) {
  const cells = random_cells(seed);
  let code = 0;
  for (const small of [0, 1]) {
    const opened = open_seed(ref, seed, small);
    const stats = { cells: 0, tiles: 0, wayups: 0, standing: 0, regions: 0, banks: 0, edges: 0 };
    const bad = banks_check(ref, opened, stats) || cells_check(ref, opened, cells, stats) || wayups_check(ref, opened, stats);
    const lim = small ? 'small caches' : 'full caches';
    if (bad) {
      console.log(`levels-2 cache (${lim}): DIFFERENT seed ${seed}, ${bad.key}`);
      code = 1;
    } else {
      console.log(`levels-2 cache (${lim}): equal on ${stats.regions} regions, ${stats.cells} cells in a seeded order, `
        + `${stats.wayups} wayups`);
    }
  }
  return code;
}
