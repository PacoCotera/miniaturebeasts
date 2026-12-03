// The writers of a creature that keeps a routine (data/species.mjs SPF_ROUTINE): the habit it plays, its ease and hearing, and its bolt.
// The rules habit, note and ease import them from here; the record and its adders are state/creature.mjs, the writers of a turn
// state/creature-turn.mjs.
import { ST_HAB, ST_IDLE } from '../data/creatures.mjs';
import { game_here } from './game.mjs';

// A habit starts for her: its code, the count it starts at and how many actions her tell lasts. She holds still while it plays (the
// reference's c.st = 'hab').
export function game_cr_hab_start(g, i, hab, n, tell) {
  const p = game_here(g);
  p.cr_st[i] = ST_HAB;
  p.cr_hab[i] = hab;
  p.cr_hab_n[i] = n;
  p.cr_hab_tell[i] = tell;
  p.cr_hab_notes[i] = 0;
}

// A range was noted of the play in progress (the reference's c.hb.notes[range]).
export function game_cr_hab_note(g, i, range) {
  game_here(g).cr_hab_notes[i] |= 1 << range;
}

// One more action of the habit has gone by.
export function game_cr_hab_step(g, i) {
  game_here(g).cr_hab_n[i] += 1;
}

// The habit is over (played or lost): she plays none, is idle again with no timer (the reference's end()).
export function game_cr_hab_end(g, i) {
  const p = game_here(g);
  p.cr_st[i] = ST_IDLE;
  p.cr_t[i] = 0;
  p.cr_hab[i] = 0;
  p.cr_hab_n[i] = 0;
  p.cr_hab_tell[i] = 0;
  p.cr_hab_notes[i] = 0;
}

// Her ease and the count of quiet actions at it.
export function game_cr_ease_set(g, i, ease, quiet) {
  const p = game_here(g);
  p.cr_ease[i] = ease;
  p.cr_quiet[i] = quiet;
}

// The stay's count: light he has stayed within 2 tiles of her.
export function game_cr_crowd_set(g, i, crowd) {
  game_here(g).cr_crowd[i] = crowd;
}

// She bolts: gone, the key says when it ends, no far action counted yet. (Her state and her walk to her next haunt are the ways', later.)
export function game_cr_bolt(g, i, key) {
  const p = game_here(g);
  p.cr_gone[i] = 1;
  p.cr_gone_key[i] = key;
  p.cr_gone_rest[i] = 0;
}

export function game_cr_bolt_rest(g, i, rest) {
  game_here(g).cr_gone_rest[i] = rest;
}

// At ease again at her routine, wherever the part of day has her (the reference's backToRoutine): not gone, ease 0, idle.
export function game_cr_back(g, i) {
  const p = game_here(g);
  p.cr_gone[i] = 0;
  p.cr_gone_key[i] = -1;
  p.cr_gone_rest[i] = 0;
  p.cr_ease[i] = 0;
  p.cr_quiet[i] = 0;
  p.cr_crowd[i] = 0;
  p.cr_st[i] = ST_IDLE;
  p.cr_t[i] = 0;
}
