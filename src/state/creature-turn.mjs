// The writers of a wild creature's turn: where it stands, which way it faces, what it is doing and how many actions that lasts, and its
// flight. The rules that take a creature's step (creatures, cr-step, flight, notice, stir, wait) import them from here; the record and
// its adders are state/creature.mjs, the habit, ease and bolt writers of a creature with a routine state/creature-routine.mjs.
import { game_here } from './game.mjs';
import { CALM_MAX } from '../data/creatures.mjs';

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

// The actions it has left to hide in a hole, 0 when it does not.
export function game_cr_hide(game, i, hide) {
  game_here(game).cr_hide[i] = hide;
}

// What it goes for: the id of a fruit (a seek), the tile of a hole (a dive, rules/dive.mjs).
export function game_cr_fid(game, i, fid) {
  game_here(game).cr_fid[i] = fid;
}

// The tiles of flight it has left, NO_FLIGHT when it is not fleeing.
export function game_cr_flight(game, i, fl) {
  game_here(game).cr_fl[i] = fl;
}

// 1 while it is wet from the rain, 0 when it is dry.
export function game_cr_wet(game, i, wet) {
  game_here(game).cr_wet[i] = wet;
}

// The actions it has curled up in the rain (the reference's `curl`), CURL_DONE once it has shed for it.
export function game_cr_curl(game, i, curl) {
  game_here(game).cr_curl[i] = curl;
}

// A creature of kind `sp` shed in the rain here: no other of its kind does until the next set-out.
export function game_cr_storm_shed(game, sp) {
  game_here(game).cr_storm |= 1 << sp;
}

// The quiet actions it has settled for (the reference's `calm`), up to CALM_MAX.
export function game_cr_calm(game, i, calm) {
  game_here(game).cr_calm[i] = Math.min(calm, CALM_MAX);
}

// The quiet actions it has stood by a warm stone (the reference's `warm`).
export function game_cr_warm(game, i, warm) {
  game_here(game).cr_warm[i] = warm;
}

// The action count her next idle beat is tried at (the reference's `live.bt[id]`); saved with the place.
export function game_cr_bt(game, i, act) {
  game_here(game).cr_bt[i] = act;
}

// A creature of kind `sp` has had its settle moment (calm or warm) here: no other of its kind has until the next set-out.
export function game_cr_taken(game, sp) {
  game_here(game).cr_taken |= 1 << sp;
}

// A set-out starts the places' rain sheds and settle moments over.
export function game_cr_storms_clear(game) {
  for (let cell = 0; cell < game.place.length; cell++) {
    game.place[cell].cr_storm = 0;
    game.place[cell].cr_taken = 0;
  }
}
