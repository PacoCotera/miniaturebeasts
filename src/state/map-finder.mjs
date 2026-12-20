// The Mibis layer's finder (docs/map.md): the named Loikas he can look for, in the order the pad steps through them. A Loika is listed when
// the game keeps a sighting of her; one never seen is not. Those of today come first, with the one he is in the place of, then the rest,
// each group nearest first (places across or down, the larger of the two), a tie to the lower id. A read-only query like map-known.mjs:
// it keeps no list, the next Loika is found by asking each one's place in the order.
import { ID_MAX } from '../data/night.mjs';
import { known_sighting_today } from './map-known.mjs';
import { realm_cheb } from './realm.mjs';

const GROUP_STEP = 1000000;   // a Loika's place in the order is group, then distance, then id, as one number: the distance is under 20
const DISTANCE_STEP = 2048;   // and the id is under ID_MAX (1,025; the distance is under 20)

const ORDER_SPAN = 4 * GROUP_STEP;   // more than the numbers of the order range over

// The places between his place and the one she was last seen in.
export function finder_distance(game, id) {
  return realm_cheb(game.her.seen_cell[id], game.cell);
}

// Loika `id`'s place in the order: sightings of today or in his own place first, then the rest, each nearest first, the lower id first.
function order_of(game, id) {
  const first = known_sighting_today(game, id) === 1 || game.her.seen_cell[id] === game.cell;
  return (first ? 0 : GROUP_STEP) + finder_distance(game, id) * DISTANCE_STEP + id;
}

// The Loika after (dir 1) or before (dir -1) Loika `from` in the order, round, among those whose place `shown` says yes to; the first
// of them when `from` is -1 (none yet). -1 when there is none.
export function finder_next(game, from, dir, shown) {
  const way = dir > 0 || from < 0 ? 1 : -1;      // the order's number turned so that the way asked is upward
  const here = from < 0 ? -ORDER_SPAN : way * order_of(game, from);
  let next = -1;
  let next_at = 0;
  for (let id = 0; id < ID_MAX; id++) {
    if (game.her.seen_cell[id] < 0 || shown(game.her.seen_cell[id]) === 0) continue;
    const order = way * order_of(game, id);
    const at = order > here ? order : order + ORDER_SPAN;     // those not past `from` come after all that are: the way goes round
    if (next < 0 || at < next_at) { next = id; next_at = at; }
  }
  return next;
}
