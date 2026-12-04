// The writers of a creature that keeps a routine (data/species.mjs SPF_ROUTINE): the habit it plays, its ease and hearing, and its bolt.
// The rules habit, note and ease import them from here; the record and its adders are state/creature.mjs, the writers of a turn
// state/creature-turn.mjs.
import { ST_HAB, ST_IDLE, GO_BOLT } from '../data/creatures.mjs';
import { game_here } from './game.mjs';

// A habit starts for her: its code, the count it starts at and how many actions her tell lasts. She holds still while it plays (the
// reference's c.st = 'hab').
export function game_cr_hab_start(game, i, hab, beats, tell) {
  const place = game_here(game);
  place.cr_st[i] = ST_HAB;
  place.cr_hab[i] = hab;
  place.cr_hab_n[i] = beats;
  place.cr_hab_tell[i] = tell;
  place.cr_hab_notes[i] = 0;
}

// A range was noted of the play in progress (the reference's c.hb.notes[range]).
export function game_cr_hab_note(game, i, range) {
  game_here(game).cr_hab_notes[i] |= 1 << range;
}

// One more action of the habit has gone by.
export function game_cr_hab_step(game, i) {
  game_here(game).cr_hab_n[i] += 1;
}

// The habit is over (played or lost): she plays none, is idle again with no timer (the reference's end()).
export function game_cr_hab_end(game, i) {
  const place = game_here(game);
  place.cr_st[i] = ST_IDLE;
  place.cr_t[i] = 0;
  place.cr_hab[i] = 0;
  place.cr_hab_n[i] = 0;
  place.cr_hab_tell[i] = 0;
  place.cr_hab_notes[i] = 0;
}

// Her ease and the count of quiet actions at it.
export function game_cr_ease_set(game, i, ease, quiet) {
  const place = game_here(game);
  place.cr_ease[i] = ease;
  place.cr_quiet[i] = quiet;
}

// The stay's count: light he has stayed within 2 tiles of her.
export function game_cr_crowd_set(game, i, crowd) {
  game_here(game).cr_crowd[i] = crowd;
}

// She bolts: gone, the key says when it ends, no far action counted yet. Her walk to her next haunt is her target tile (game_cr_go).
export function game_cr_bolt(game, i, key) {
  const place = game_here(game);
  place.cr_gone[i] = 1;
  place.cr_gone_key[i] = key;
  place.cr_gone_rest[i] = 0;
}

export function game_cr_bolt_rest(game, i, rest) {
  game_here(game).cr_gone_rest[i] = rest;
}
// At ease again at her routine, wherever the part of day has her (the reference's backToRoutine): not gone, ease 0, idle, and the target
// her bolt made is gone (her routine makes its own).
export function game_cr_back(game, i) {
  const place = game_here(game);
  place.cr_gone[i] = 0;
  place.cr_gone_key[i] = -1;
  place.cr_gone_rest[i] = 0;
  place.cr_ease[i] = 0;
  place.cr_quiet[i] = 0;
  place.cr_crowd[i] = 0;
  place.cr_st[i] = ST_IDLE;
  place.cr_t[i] = 0;
  place.cr_go[i] = 0;
  if (place.cr_go_part[i] === GO_BOLT) {
    place.cr_go_part[i] = -1;
    place.cr_go_tile[i] = -1;
  }
}
