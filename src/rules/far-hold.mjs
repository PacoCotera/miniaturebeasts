// A place comes into the world during an expedition (main-land.mjs): what the storm did to its stones and cups while it was not held, kept
// in the far-place record (state/far.mjs), is put into it, and the strike marks drawn for it land on the tiles their draws pick (the
// reference's freshStrike, rules/strike.mjs), oldest first. Called after the place took its fit, so the stones are in the list in force.
// A place held at load takes the stones and cups from the record in the save's load (state/restore-pieces.mjs); a strike mark drawn for a
// place not held waits in the record until the place is held here, so a save holds none for a place it holds.
import { game_place } from '../state/game.mjs';
import { far_hold } from '../state/far.mjs';
import { far_strike_take } from '../state/far-strike.mjs';
import { world_slot } from '../state/world.mjs';
import { strike_mark_land } from './strike.mjs';

const TAKEN = { born: 0, draw: 0 };

export function far_hold_cells(game, world, cells) {
  for (let i = 0; i < cells.length; i++) {
    if (world_slot(world, cells[i]) < 0) continue;
    const piece = game_place(game, cells[i]).piece;
    far_hold(game.far, cells[i], world.lv[cells[i]], piece);
    while (far_strike_take(game.far, cells[i], TAKEN) === 1) strike_mark_land(world.lv[cells[i]], piece, TAKEN.born, TAKEN.draw);
  }
}
