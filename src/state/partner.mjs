// Where her partner stands in a place and whether she stays there: the writers of pt_x, pt_y and pt_stay of state/place.mjs. A partner has
// a tile only after she has walked at his heel; -1 is no tile.
import { game_here } from './game.mjs';

// The place in the dock's mibi list of the mibi that walks with him, -1 for none.
export function game_set_partner(game, at) {
  game.partner = at;
}

// She stands on tile (x, y) of the place he is in, at his heel (she does not stay).
export function game_partner_put(game, x, y) {
  const place = game_here(game);
  place.pt_x = x;
  place.pt_y = y;
  place.pt_stay = 0;
}

// She waits where she is (1), or comes back to his heel (0).
export function game_partner_stay(game, stay) {
  game_here(game).pt_stay = stay;
}
