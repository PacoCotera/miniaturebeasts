// The cells the expedition's reach names: its land, and the water beside it that is no island and lies inside the range square (the
// reference's ex.reach with reachWaterIn). A Call's wave lifts the veil of the places next door only in these (or in any neighbour he
// stands at the edge of). Writes only through the game's own setters (game_named_*). The reference cuts the water by a cliff on the side
// between; the rewrite has no edge kinds in its realm, and on every start the realm bakes the cut never changed the list.
import { MAP_W, MAP_H, REACH_MAX } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY, DIR_COUNT } from '../data/walk.mjs';
import { game_named_clear, game_named_add } from './game.mjs';
import { realm_cheb, realm_start_index } from './realm.mjs';

// reach: the cells the expedition reaches, `count` of them (a record's list, or the realm's for a first start).
export function named_fill(game, realm, reach, count) {
  game_named_clear(game);
  for (let k = 0; k < count; k++) game_named_add(game, reach[k]);
  const range = game.range > 0 ? game.range : realm.range;   // the expedition's own range once the game holds one, else the realm's
  for (let k = 0; k < count; k++) named_add_water(game, realm, reach[k], range);
}

// The sea and lakes (water that is no island) beside a reached cell, within the range of the start.
function named_add_water(game, realm, reached, range) {
  const x = reached % MAP_W;
  const y = (reached / MAP_W) | 0;
  for (let direction = 0; direction < DIR_COUNT; direction++) {
    const nx = x + DIR_DX[direction];
    const ny = y + DIR_DY[direction];
    if (nx < 0 || ny < 0 || nx >= MAP_W || ny >= MAP_H) continue;
    const cell = ny * MAP_W + nx;
    if (realm.water[cell] && !realm.island[cell] && realm_cheb(cell, game.start_cell) <= range) game_named_add(game, cell);
  }
}

// An expedition with no list of its own (a new game; a record that has none): a first start's reach from the realm.
export function named_fill_start(game, realm) {
  const at = realm_start_index(realm, game.start_cell);
  if (at < 0) return;
  named_fill(game, realm, realm.reach.subarray(at * REACH_MAX, at * REACH_MAX + realm.reach_n[at]), realm.reach_n[at]);
}
