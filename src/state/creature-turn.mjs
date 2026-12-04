// The writers of a wild creature's turn: where it stands, which way it faces, what it is doing and how many actions that lasts, and its
// flight. The rules that take a creature's step (creatures, cr-step, flight, notice, stir, wait) import them from here; the record and
// its adders are state/creature.mjs, the habit, ease and bolt writers of a creature with a routine state/creature-routine.mjs.
import { game_here } from './game.mjs';

// She takes a step: the tile she leaves is kept, and her waiting count starts again.
export function game_cr_move(game, i, x, y, face) {
  const place = game_here(game);
  place.cr_px[i] = place.cr_x[i];
  place.cr_py[i] = place.cr_y[i];
  place.cr_x[i] = x;
  place.cr_y[i] = y;
  place.cr_held[i] = 0;
  if (face !== 0) place.cr_face[i] = face;
}

// It is put on the next tile with no track kept (a step away from him and a small stir step, which the reference makes without takeStep):
// the tile it left last and its waiting count stay as they were.
export function game_cr_slide(game, i, x, y, face) {
  const place = game_here(game);
  place.cr_x[i] = x;
  place.cr_y[i] = y;
  if (face !== 0) place.cr_face[i] = face;
}

// The tile its small idle steps keep within one tile of.
export function game_cr_stir(game, i, tile) {
  game_here(game).cr_stir[i] = tile;
}

export function game_cr_face(game, i, face) {
  game_here(game).cr_face[i] = face;
}

export function game_cr_held(game, i, held) {
  game_here(game).cr_held[i] = held;
}

export function game_cr_go(game, i, part, tile) {
  const place = game_here(game);
  place.cr_go_part[i] = part;
  place.cr_go_tile[i] = tile;
}

// What it is doing (ST_*) and how many actions that lasts.
export function game_cr_state(game, i, st, left) {
  const place = game_here(game);
  place.cr_st[i] = st;
  place.cr_t[i] = left;
}

// 1 when its alert ends in hiding or flight (the reference's `go`).
export function game_cr_goes(game, i, go) {
  game_here(game).cr_go[i] = go;
}

// The id of the fruit it goes for.
export function game_cr_fid(game, i, fid) {
  game_here(game).cr_fid[i] = fid;
}

// The tiles of flight it has left, NO_FLIGHT when it is not fleeing.
export function game_cr_flight(game, i, fl) {
  game_here(game).cr_fl[i] = fl;
}
