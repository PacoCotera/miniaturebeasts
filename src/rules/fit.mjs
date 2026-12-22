// The place's layout fitted to the sides shut now (parity D2, docs/layout-fit.md). The reference fits a place's layout to the sides shut at
// play time (index.html `layout()`, `freshLayout` on entering a place); the baker made each fit, so here a set of shut sides is a four-bit
// number and the level's writer puts the fit that number picks in force (state/level.mjs level_fit_put). A fit changes only when he enters
// the place (rules/expedition.mjs), at load for every place the game holds (rules/resume.mjs) and when a place is added during an
// expedition (main-land.mjs); lines_apply is worked out after each.
import { FIT_N, FIT_S, FIT_W, FIT_E } from '../data/fit.mjs';
import { realm_neighbour, realm_cheb } from '../state/realm.mjs';
import { world_slot } from '../state/world.mjs';
import { level_fit_of, level_fit_put } from '../state/level.mjs';
import { dock_on_exp } from './dock.mjs';

const SIDE_BIT = [FIT_N, FIT_S, FIT_W, FIT_E];   // the manifest's side order N, S, W, E: the walk's directions up, down, left, right

// The set of shut sides of the cell `cell` as a four-bit number (N 1, S 2, W 4, E 8). A side is shut when the manifest's `sides` calls
// it anything but open, or when the cell across lies past the Probe's range of this expedition (the reference's crossReason with `base`
// and inRange, index.html:2618-2628, :1601). With no expedition nothing is shut (shutSig, :560). Read-only. A cell the game does not
// hold (no manifest row) has none.
export function fit_shut_sides(game, world, cell) {
  if (dock_on_exp(game) === 0 || world_slot(world, cell) < 0) return 0;
  const lv = world.lv[cell];
  return fit_sides_of(cell, lv.cw ? lv.cw.sides : null, game.start_cell, game.range, world.beside);
}

// The same from the manifest's kinds of the four sides (`kinds` null: all open) for a cell of an expedition that starts at `start` with
// `range`; the stones' warm choice asks it of places the game does not hold. `beside` (the world's, state/world.mjs): a side past the
// map's edge with the land beyond it in hand is shut by nothing: it opens as any side does.
export function fit_sides_of(cell, kinds, start, range, beside = null) {
  let sides = 0;
  for (let k = 0; k < 4; k++) {
    const across = realm_neighbour(cell, k);
    if (across < 0 && beside !== null && beside[k] !== null) continue;
    const kind = kinds ? kinds[k] : 0;
    if (kind !== 0 || across < 0 || realm_cheb(across, start) > range) sides |= SIDE_BIT[k];
  }
  return sides;
}

// The fit of the place of `cell` in force for the sides shut now. `from_save` is 1 at load (state/level.mjs). Returns the fit now in force.
function put(game, world, cell, from_save) {
  const lv = world.lv[cell];
  level_fit_put(lv, game.place[cell], level_fit_of(lv, fit_shut_sides(game, world, cell)), from_save);
  return lv.fit_now;
}

// He enters the place of `cell` (the reference's freshLayout).
export function fit_enter(game, world, cell) {
  if (world_slot(world, cell) < 0) return 0;
  return put(game, world, cell, 0);
}

// A place has been added to the world during an expedition: it takes the fit for the sides shut now. The cells are those just added.
export function fit_added(game, world, cells) {
  for (let i = 0; i < cells.length; i++) if (world_slot(world, cells[i]) >= 0) put(game, world, cells[i], 0);
}

// At load, every place the game holds takes its fit; the record's slabs were saved under the fit they were in.
export function fit_load(game, world) {
  for (let k = 0; k < world.count; k++) put(game, world, world.cell[k], 1);
}
