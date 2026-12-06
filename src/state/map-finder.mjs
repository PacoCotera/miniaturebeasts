// The Mibis layer's finder (docs/map.md): the named Loikas he can look for, in the order the pad steps through them. A Loika is listed when
// the game keeps a sighting of her; one never seen is not. Those of today come first, with the one he is in the place of, then the rest,
// each group nearest first (places across or down, the larger of the two), a tie to the lower id. A read-only query like map-known.mjs.
import { ID_MAX } from '../data/night.mjs';
import { known_sighting_today } from './map-known.mjs';
import { realm_cheb } from './realm.mjs';

// The places between his place and the one she was last seen in.
export function finder_distance(game, id) {
  return realm_cheb(game.her.seen_cell[id], game.cell);
}

// 0 for a sighting of today or in his own place, 1 for an earlier one.
function group_of(game, id) {
  return known_sighting_today(game, id) === 1 || game.her.seen_cell[id] === game.cell ? 0 : 1;
}

// Does Loika `id` come before Loika `prior` in the list?
function before(game, prior, id) {
  const by_group = group_of(game, id) - group_of(game, prior);
  if (by_group !== 0) return by_group < 0;
  return finder_distance(game, id) < finder_distance(game, prior);
}

// Fills `list` (an Int16Array of ID_MAX) with the ids in that order and returns how many (insertion: a game meets few Loikas).
export function finder_list(game, list) {
  let listed = 0;
  for (let id = 0; id < ID_MAX; id++) {
    if (game.her.seen_cell[id] < 0) continue;
    let at = listed;
    while (at > 0 && before(game, list[at - 1], id)) { list[at] = list[at - 1]; at--; }
    list[at] = id;
    listed++;
  }
  return listed;
}
