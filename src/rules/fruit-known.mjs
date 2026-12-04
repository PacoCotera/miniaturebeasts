// The fruit he has seen in the place he stands in and not taken, for the map's fruit mark (state/map-known.mjs known_fruit): the bushes that
// still bear on a tile he has lifted the veil from, and the fruit lying on a lifted tile. A count, not a tile: the map has no tile for a
// place's bushes (docs/map.md 'The save'). Written once after each press that ends in a place (rules/expedition.mjs expedition_press); a
// place he is not in keeps the count he left it with. Writes only through state/ (game_fruit_known_put).
import { FEAT_BUSH } from '../data/walk.mjs';
import { game_here, game_fruit_known_put } from '../state/game.mjs';
import { seen_is_seen } from './seen.mjs';

// How many bushes of the place, bearing, stand on a tile he has seen.
function bushes_seen(game, lv) {
  const place = game_here(game);
  let count = 0;
  for (let feature = 0; feature < lv.feat_n; feature++) {
    if (lv.feat_kind[feature] !== FEAT_BUSH || place.bare[feature] !== 0) continue;
    count += seen_is_seen(game, lv, lv.feat_x[feature], lv.feat_y[feature]);
  }
  return count;
}

// How many fruit lie on a tile he has seen.
function lying_seen(game, lv) {
  const fruit = game_here(game).fruit;
  let count = 0;
  for (let i = 0; i < fruit.n; i++) count += seen_is_seen(game, lv, fruit.x[i], fruit.y[i]);
  return count;
}

// The count of the place he stands in, `lv` its level, is made again from what lies there now.
export function fruit_known_update(game, lv) {
  game_fruit_known_put(game, game.slot, bushes_seen(game, lv) + lying_seen(game, lv));
}
