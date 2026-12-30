// The writers of a creature that keeps a routine (data/species.mjs SPF_ROUTINE): the habit it plays, its ease and hearing, and its bolt.
// The rules habit, note and ease import them from here; the record and its adders are state/creature.mjs,
// the writers of a turn state/creature-turn.mjs.
import { ST_HAB, ST_IDLE, GO_BOLT, NO_VISITOR } from '../data/creatures.mjs';
import { MSG_HAB_TELL } from '../data/codes.mjs';
import { TELL_WHO_SHIFT } from '../data/habit.mjs';
import { game_here, game_msg_clear } from './game.mjs';
import { game_note_drop } from './note-say.mjs';

// A habit starts for her: its code, the count it starts at and how many actions her tell lasts. She holds still while it
// plays (the reference's c.st = 'hab').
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

// The habit waits one action: its tell is one longer (the count of its beats goes back by one).
export function game_cr_hab_hold(game, i) {
  game_here(game).cr_hab_tell[i] += 1;
}

// The habit is over (played or lost): she plays none, is idle again with no timer (the reference's end()), and her tell is no longer
// said: not among the press's notes, nor as the line the box shows (a hold's slices would put that line back as the press's own).
export function game_cr_hab_end(game, i) {
  const place = game_here(game);
  game_note_drop(game, MSG_HAB_TELL, place.cr_id[i], TELL_WHO_SHIFT);
  if (game.msg_kind === MSG_HAB_TELL && (game.msg_a >> TELL_WHO_SHIFT) === place.cr_id[i] + 1) game_msg_clear(game);
  place.cr_st[i] = ST_IDLE;
  place.cr_t[i] = 0;
  place.cr_hab[i] = 0;
  place.cr_hab_n[i] = 0;
  place.cr_hab_tell[i] = 0;
  place.cr_hab_notes[i] = 0;
}

// A creature is drawn to the haunt of the Loika at place `her` for the calm window, and has until `until` of the day's light to come (the
// reference's c.visit): it walks to her, and she takes it as her visitor.
export function game_cr_visit(game, i, her, until) {
  const place = game_here(game);
  place.cr_visit_id[i] = place.cr_id[her];
  place.cr_visit_until[i] = until;
  place.cr_visitor[her] = place.cr_id[i];
}

// The walk of the creature drawn to a haunt is over (it came and the window ended, or she bolted): it is drawn to no one. Her side keeps
// who she drew until her window is over.
export function game_cr_visit_end(game, i) {
  const place = game_here(game);
  place.cr_visit_id[i] = NO_VISITOR;
  place.cr_visit_until[i] = 0;
}

// Her window is over: she has drawn no one (the reference's c.visitor = 0).
export function game_cr_visitor_clear(game, i) {
  game_here(game).cr_visitor[i] = NO_VISITOR;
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

// A tell line was shown for Loika `id` (1) or her habit ended (0): the line is hers while her habit plays (rules/follow.mjs). Not saved.
export function game_told_put(game, id, shown) {
  if (shown === 1) {
    game.told.add(id);
    game.tells_made += 1;
  }
  else game.told.delete(id);
}
