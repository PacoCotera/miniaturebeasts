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

// The rows from a lip to its foot.
export const DROP_ROWS = FACE_ROWS + 1;

// The lip row of the drop creature i hops down: her own tile when it is a lip, else the tile south of her when that is a lip nobody stands
// on, his partner neither (she stands a tile short of her edge when the lip is taken); -1 when she has none.
export function drop_lip(game, level, i) {
  const place = game_here(game), x = place.cr_x[i], y = place.cr_y[i];
  const south = sites_tuliko_drop(level, x, y + 1) * Number(stand_on(game, level, x, y + 1, i) + partner_on(game, x, y + 1) === 0);
  return sites_tuliko_drop(level, x, y) === 1 ? y : south === 1 ? y + 1 : -1;
}

// Is the foot of the drop whose lip is (x, y) free for creature i: nobody and nothing on it.
export function drop_foot_free(game, level, i, x, y) {
  return partner_on(game, x, y + DROP_ROWS) === 0 && stand_on(game, level, x, y + DROP_ROWS, i) === 0 ? 1 : 0;
}

// She steps onto the lip when she stands a tile short of it: the last tile before the drop, where she leans out (nothing bars the lip: it
// is a tile she stands on, sites-rupar.mjs lip_of_drop; her round only brings her within one tile of her edge). `on` 0 does nothing.
export function drop_step(game, level, i, on) {
  const place = game_here(game), lip = drop_lip(game, level, i);
  if (on === 1 && lip > place.cr_y[i]) game_cr_move(game, i, place.cr_x[i], lip, 0);
}

// She goes down the drop whose lip is (x, y): her tile is its foot.
export function drop_go(game, i, x, y, face) {
  game_cr_move(game, i, x, y + DROP_ROWS, face);
}

// The tiles within HOP_FRIGHT_NEAR of her, nearest first: by the larger of the two distances, then by the sum, then by row.
const NEAR = [];
for (let dy = -HOP_FRIGHT_NEAR; dy <= HOP_FRIGHT_NEAR; dy++) {
  for (let dx = -HOP_FRIGHT_NEAR; dx <= HOP_FRIGHT_NEAR; dx++) NEAR.push([dx, dy]);
}
const near_key = ([dx, dy]) => Math.max(Math.abs(dx), Math.abs(dy)) * 10 + Math.abs(dx) + Math.abs(dy);
NEAR.sort((left, right) => near_key(left) - near_key(right));

// A fright: she stands on raised ground and a lip with a free foot lies within HOP_FRIGHT_NEAR tiles (the nearest of them): she goes down
// it. Returns 1 when she went.
export function drop_fright(game, level, i) {
  const place = game_here(game), { width, raised } = level.grid;
  if (raised[place.cr_y[i] * width + place.cr_x[i]] !== 1) return 0;
  for (const [dx, dy] of NEAR) {
    const x = place.cr_x[i] + dx, y = place.cr_y[i] + dy;
    if (sites_tuliko_drop(level, x, y) === 0 || drop_foot_free(game, level, i, x, y) === 0) continue;
    drop_go(game, i, x, y, Math.sign(dx));
    return 1;
  }
  return 0;
}
