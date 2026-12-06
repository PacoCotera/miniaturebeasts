// A place comes into the world during an expedition (main-land.mjs): what the storm did to its stones and cups while it was not held, kept
// in the far-place record (state/far.mjs), is put into it. Called after the place took its fit, so the stones are in the list in force.
// A place held at load takes the record in the save's load (state/restore-pieces.mjs), not here.
import { game_place } from '../state/game.mjs';
import { far_hold } from '../state/far.mjs';
import { world_slot } from '../state/world.mjs';

export function far_hold_cells(game, world, cells) {
  for (let i = 0; i < cells.length; i++) {
    if (world_slot(world, cells[i]) >= 0) far_hold(game.far, cells[i], world.lv[cells[i]], game_place(game, cells[i]).piece);
  }
}
