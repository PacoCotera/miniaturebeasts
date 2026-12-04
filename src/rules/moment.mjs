// A creature's moment: what it has done this expedition and the pod it may drop for it (the reference's awardMoment, shedReady, shedAllowed
// and shedPod, index.html f901589 :3113-3131 and :3610-3637). A creature that has eaten or settled may drop a pod, once an expedition
// and no more than SHED_MAX in all; the pod is a tuft on a free tile beside it. Which act of a kind is its moment is data/species.mjs
// SP_MOMENT. Writes only through state/ (moment_mark, game_count_moment, moment_count_shed, roster_shed, piece_tuft_add).
// A shake or a curl in the rain is also a moment, once a kind a place an expedition. Not here, later: the words and the Log's line of a
// moment, the glint of the shed, and the glow and the other kinds' moments.
import {
  ST_IDLE, ST_FULL, ST_SHAKE, ST_CURL, MOMENT_ACT_EAT, MOMENT_ACT_SETTLE, SHED_MAX, SHED_BOND_BELOW, TILE_KEY,
} from '../data/creatures.mjs';
import { game_here, game_count_moment } from '../state/game.mjs';
import { moment_mark, moment_count_shed } from '../state/moment.mjs';
import { game_cr_state, game_cr_wet, game_cr_storm_shed } from '../state/creature-turn.mjs';
import { roster_index, roster_shed } from '../state/roster.mjs';
import { piece_tuft_add, tuft_at } from '../state/pieces.mjs';
import { dice_draw_isii } from './dice.mjs';
import { free_around } from './night.mjs';

// The creature has eaten or settled this expedition.
function bonded(game, id) {
  return (game.moment.acts[id] & (MOMENT_ACT_EAT | MOMENT_ACT_SETTLE)) !== 0;
}

// It is ready to shed: made ready, or it has eaten or settled and its own seeded roll for the expedition says so.
function shed_ready(game, level, i) {
  const place = game_here(game);
  if (place.cr_ready[i] !== 0) return 1;
  if (!bonded(game, place.cr_id[i])) return 0;
  return dice_draw_isii(level.cw.seed, 'bond', place.cr_id[i], game.exp_n) < SHED_BOND_BELOW ? 1 : 0;
}

// A creature that did an act (MOMENT_ACT_EAT or MOMENT_ACT_SETTLE): it counts as a moment of the walk, once an expedition for each act.
export function moment_award(game, i, act) {
  const id = game_here(game).cr_id[i];
  if ((game.moment.acts[id] & act) !== 0) return;
  moment_mark(game.moment, id, act);
  game_count_moment(game);
}

// A shake or a curl in the rain is a moment each kind has once a place an expedition.
function in_rain_moment(place, i) {
  return place.cr_st[i] === ST_SHAKE || place.cr_st[i] === ST_CURL;
}

// May creature i shed a pod now: it is in the realm's list and has not shed this expedition, the expedition has pods left, a shake or a
// curl is its kind's first in this place, and it is ready.
export function moment_shed_allowed(game, level, i) {
  const place = game_here(game);
  const at = roster_index(game.roster, place.cr_id[i]);
  if (at < 0 || game.roster.s[at] === game.exp_n || game.moment.sheds >= SHED_MAX) return 0;
  if (in_rain_moment(place, i) && (place.cr_storm & (1 << place.cr_sp[i])) !== 0) return 0;
  return shed_ready(game, level, i);
}

// The creature sheds: a tuft lies on a free tile beside it (its own when none is free), one a tile at most, and the expedition has it
// noted.
export function moment_shed(game, level, i) {
  const place = game_here(game);
  if (in_rain_moment(place, i)) game_cr_storm_shed(game, place.cr_sp[i]);
  const free = free_around(game, level, place.cr_x[i], place.cr_y[i]);
  const tile = free < 0 ? place.cr_y[i] * TILE_KEY + place.cr_x[i] : free;
  const x = tile % TILE_KEY;
  const y = (tile / TILE_KEY) | 0;
  if (tuft_at(place.piece, x, y) < 0) piece_tuft_add(place.piece, place.fruit, x, y);
  roster_shed(game.roster, roster_index(game.roster, place.cr_id[i]), game.exp_n);
  moment_count_shed(game.moment);
}

// A full or shaken creature has its moment: it sheds if it may, and is idle and dry again. Returns 1 when the state took the action.
export function moment_finish(game, level, i) {
  const place = game_here(game);
  if (place.cr_st[i] !== ST_FULL && place.cr_st[i] !== ST_SHAKE) return 0;
  if (moment_shed_allowed(game, level, i) === 1) moment_shed(game, level, i);
  game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
  game_cr_wet(game, i, 0);
  return 1;
}
