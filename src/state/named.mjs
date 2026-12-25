// The cells the expedition's reach names: its land, and the water beside it that is no island and lies inside the range square (the
// reference's ex.reach with reachWaterIn). A Call's wave lifts the veil of the places next door only in these (or in any neighbour he
// stands at the edge of). Writes only through the game's own setters (game_named_*). The reference cuts the water by a cliff on the side
// between; the rewrite has no edge kinds in its realm, and on every start the realm bakes the cut never changed the list.
import { DIR_COUNT } from '../data/walk.mjs';
import { game_named_clear, game_named_add } from './game.mjs';
import { realm_cheb, realm_neighbour } from './realm.mjs';
import { reach_of, REACH_CELLS } from './reach.mjs';

// reach: the cells the expedition reaches, `count` of them (a record's list, or the realm's for a first start).
export function named_fill(game, realm, reach, count) {
  game_named_clear(game);
  for (let k = 0; k < count; k++) game_named_add(game, reach[k]);
  const range = game.range > 0 ? game.range : realm.range;   // the expedition's own range once the game holds one, else the realm's
  for (let k = 0; k < count; k++) named_add_water(game, realm, reach[k], range);
}

// The sea and lakes (water that is no island) beside a reached cell, within the range of the start.
function named_add_water(game, realm, reached, range) {
  for (let direction = 0; direction < DIR_COUNT; direction++) {
    const cell = realm_neighbour(reached, direction);
    if (cell < 0) continue;
    if (realm.water[cell] && !realm.island[cell] && realm_cheb(cell, game.start_cell) <= range) game_named_add(game, cell);
  }
}

// An expedition with no list of its own (a new game; a record that has none): the reach of its start (state/reach.mjs: a first
// start's baked list, any other start's spread inside the range it set out with).
export function named_fill_start(game, realm) {
  if (game.start_cell < 0) return;
  const count = reach_of(realm, game.start_cell, game.range > 0 ? game.range : realm.range);
  named_fill(game, realm, REACH_CELLS, count);
}
