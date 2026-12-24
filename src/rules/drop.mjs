// A Tuliko's drop: the one movement that takes a creature from high ground to low (data/creature-tuliko.mjs). A drop is a lip tile of
// raised ground over FACE_ROWS rows of whole rock and, in the same column under them, a foot tile she can stand on (sites-rupar.mjs
// sites_tuliko_drop; a way a Rupar dug through the rock is no drop). She is on the lip or on the foot, never between: the move is one
// step of her tile, the game draws her down the face (render/foot-walk.mjs), and the save and every rule see only the two tiles.
// Her hop (rules/hop.mjs: her habit) takes it at its second beat; a fright within HOP_FRIGHT_NEAR tiles of a lip takes it too
// (rules/flight.mjs flight_start). The foot must be free at the moment of the move: nobody on it (him, his partner, a creature, a bush,
// a stone, a pod, a slab, a find).
// Writes only through state/ (game_cr_move).
import { FACE_ROWS } from '../data/round.mjs';
import { HOP_FRIGHT_NEAR } from '../data/creature-tuliko.mjs';
import { game_here } from '../state/game.mjs';
import { game_cr_move } from '../state/creature-turn.mjs';
import { sites_tuliko_drop } from './sites-rupar.mjs';
import { stand_on } from './stand.mjs';
import { partner_on } from './partner.mjs';
import { cheb } from './cheb.mjs';

// The rows from a lip to its foot.
export const DROP_ROWS = FACE_ROWS + 1;

// Does creature i stand on the lip of a whole drop.
export function drop_here(game, level, i) {
  const place = game_here(game);
  return sites_tuliko_drop(level, place.cr_x[i], place.cr_y[i]);
}

// Is the foot of the drop whose lip is (x, y) free for creature i: nobody and nothing on it.
export function drop_foot_free(game, level, i, x, y) {
  return partner_on(game, x, y + DROP_ROWS) === 0 && stand_on(game, level, x, y + DROP_ROWS, i) === 0 ? 1 : 0;
}

// She goes down the drop whose lip is (x, y): her tile is its foot.
export function drop_go(game, i, x, y, face) {
  game_cr_move(game, i, x, y + DROP_ROWS, face);
}

// How far the lip (x, y) is from creature i, by the larger of the two distances and then the sum; -1 when it is no way down: not a whole
// drop, or its foot is taken.
function lip_key(game, level, i, x, y) {
  const place = game_here(game);
  if (x < 0 || x >= level.grid.width || sites_tuliko_drop(level, x, y) === 0 || drop_foot_free(game, level, i, x, y) === 0) return -1;
  return cheb(place.cr_x[i], place.cr_y[i], x, y) * 10 + Math.abs(place.cr_x[i] - x) + Math.abs(place.cr_y[i] - y);
}

// A fright: she stands on raised ground and a lip with a free foot lies within HOP_FRIGHT_NEAR tiles (the nearest by lip_key, then the
// first by row): she goes down it. Returns 1 when she went.
export function drop_fright(game, level, i) {
  const place = game_here(game), { width, raised } = level.grid;
  if (raised[place.cr_y[i] * width + place.cr_x[i]] !== 1) return 0;
  let best = -1, best_x = 0, best_y = 0;
  for (let y = place.cr_y[i] - HOP_FRIGHT_NEAR; y <= place.cr_y[i] + HOP_FRIGHT_NEAR; y++) {
    for (let x = place.cr_x[i] - HOP_FRIGHT_NEAR; x <= place.cr_x[i] + HOP_FRIGHT_NEAR; x++) {
      const key = lip_key(game, level, i, x, y);
      if (key < 0 || (best >= 0 && key >= best)) continue;
      best = key;
      best_x = x;
      best_y = y;
    }
  }
  if (best < 0) return 0;
  drop_go(game, i, best_x, best_y, Math.sign(best_x - place.cr_x[i]));
  return 1;
}
