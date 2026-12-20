// The Untuva's round (data/round.mjs): in a place with fruit bushes she keeps up to three of them, drawn from the realm's seed, her id and
// the place's bushes, and stops at one in the morning, at midday and in the afternoon: she sets out a little into the part, walks one tile
// every second action, stands beside the bush and eats for ROUND_EAT_T actions (the fruit stays on it), and after her afternoon stop she
// naps (rules/moment.mjs). With two bushes her stops are A, B, A; with one, A three times; none: no round, she wanders as she did. Her
// stops are not saved: they follow from the level, so an old save's Untuva keeps hers. Reads the level and the creature world; writes
// through state/ (game_cr_state, game_cr_face, night_round_set).
import { ST_EAT, TILE_KEY, RT_MORNING, RT_AFTERNOON } from '../data/creatures.mjs';
import { PART_FROM, NOTE_PRI_PLAIN } from '../data/day.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { SP_FLAGS, SPF_ROUND } from '../data/species.mjs';
import {
  RD_EATING, RD_OVER, ROUND_EAT_T, ROUND_SET_MIN, ROUND_SET_SPAN,
} from '../data/round.mjs';
import { MSG_ROUND_EAT } from '../data/codes.mjs';
import { game_here } from '../state/game.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { night_round_of, night_round_set, night_is_named } from '../state/night.mjs';
import { game_cr_state, game_cr_face } from '../state/creature-turn.mjs';
import { dice_draw_isii, dice_pick_index } from './dice.mjs';
import { cheb } from './cheb.mjs';
import { sight_on_screen, sight_reaches } from './sight.mjs';
import { cr_can_stand, cr_manhattan } from './cr-step.mjs';

const NEIGHBOURS = 8;
const NEAR_DX = [0, 1, 1, 1, 0, -1, -1, -1];
const NEAR_DY = [-1, -1, 0, 1, 1, 1, 0, -1];
const FIRST_KEY = 7;   // the draw of her first bush; the draws of her set-out moments are 8 * the night + the part

// The stop of the round a routine part is: 0 morning, 1 midday, 2 afternoon, -1 for any other part.
export function round_part(rt) {
  return rt >= RT_MORNING && rt <= RT_AFTERNOON ? rt - RT_MORNING : -1;
}

// The level's slot of its k-th fruit bush, or -1 when it has fewer.
function bush_slot(level, k) {
  let seen = 0;
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_BUSH) continue;
    if (seen === k) return slot;
    seen++;
  }
  return -1;
}

function bush_count(level) {
  let count = 0;
  for (let slot = 0; slot < level.feat_n; slot++) if (level.feat_kind[slot] === FEAT_BUSH) count++;
  return count;
}

// The bush nearest bush `from` that is neither `skip_a` nor `skip_b` (-1 for none excluded); the first of a tie; `from` when no other is left.
function bush_nearest(level, from, skip_a, skip_b) {
  let best = from;
  let best_dist = Infinity;
  for (let slot = 0; slot < level.feat_n; slot++) {
    if (level.feat_kind[slot] !== FEAT_BUSH || slot === skip_a || slot === skip_b) continue;
    const dist = cr_manhattan(level.feat_x[from], level.feat_y[from], level.feat_x[slot], level.feat_y[slot]);
    if (dist < best_dist) { best_dist = dist; best = slot; }
  }
  return best;
}

// The level's slot of the bush of her stop `part` (0 to 2), or -1 when the place has none: her first by her own draw, her second the bush
// nearest the first, her third the nearest to the second that she has not stopped at; with fewer than three the stops go round.
function stop_bush(game, level, id, part) {
  const count = bush_count(level);
  if (count === 0) return -1;
  const first = bush_slot(level, dice_pick_index(dice_draw_isii(level.cw.seed, 'round', id, FIRST_KEY), count));
  if (part === 0) return first;
  if (count < 3) return part === 1 && count === 2 ? bush_nearest(level, first, first, -1) : first;
  const second = bush_nearest(level, first, first, -1);
  return part === 1 ? second : bush_nearest(level, second, first, second);
}

// Has the light come at which she sets out for her stop of this part: ROUND_SET_MIN to ROUND_SET_MIN + ROUND_SET_SPAN - 1 light into the
// part, her own moment by the seed, her id and the night.
function set_out(game, level, id, part) {
  const draw = dice_draw_isii(level.cw.seed, 'round', id, game.trip.turn * 8 + part);
  return game.spent >= PART_FROM[RT_MORNING + part] + ROUND_SET_MIN + (draw % ROUND_SET_SPAN) ? 1 : 0;
}

// The level's slot of the bush creature i is bound for now, or -1 when she keeps no round at present: she keeps one, it is a part of her
// round, the stop is not made yet and her round is not over, the light has come and it is not raining.
export function round_due(game, level, i, rt, raining) {
  const place = game_here(game);
  const part = round_part(rt);
  if ((SP_FLAGS[place.cr_sp[i]] & SPF_ROUND) === 0 || part < 0 || raining === 1) return -1;
  const record = night_round_of(game.night, place.cr_id[i]);
  if ((record & (RD_OVER | RD_EATING | (1 << part))) !== 0 || set_out(game, level, place.cr_id[i], part) === 0) return -1;
  return stop_bush(game, level, place.cr_id[i], part);
}

// Is she beside bush `slot` (a tile away at most, a diagonal too).
export function round_beside(game, level, i, slot) {
  const place = game_here(game);
  return cheb(place.cr_x[i], place.cr_y[i], level.feat_x[slot], level.feat_y[slot]) <= 1 ? 1 : 0;
}

// The tile beside bush `slot` that she can stand on and is nearest her, as y * TILE_KEY + x, or -1 when none is free (she waits).
export function round_stand(game, level, i, slot) {
  const place = game_here(game);
  let best = -1;
  let best_dist = Infinity;
  for (let k = 0; k < NEIGHBOURS; k++) {
    const x = level.feat_x[slot] + NEAR_DX[k];
    const y = level.feat_y[slot] + NEAR_DY[k];
    if (cr_can_stand(game, level, i, x, y) === 0) continue;
    const dist = cr_manhattan(place.cr_x[i], place.cr_y[i], x, y);
    if (dist < best_dist) { best_dist = dist; best = y * TILE_KEY + x; }
  }
  return best;
}

// She stands beside bush `slot` and eats: her stop of this part is made.
export function round_eat(game, level, i, rt, slot) {
  const place = game_here(game);
  const id = place.cr_id[i];
  night_round_set(game.night, id, night_round_of(game.night, id) | (1 << round_part(rt)) | RD_EATING);
  game_cr_state(game, i, ST_EAT, ROUND_EAT_T);
  if (level.feat_x[slot] !== place.cr_x[i]) game_cr_face(game, i, Math.sign(level.feat_x[slot] - place.cr_x[i]));
  if (sight_on_screen(game, place.cr_x[i], place.cr_y[i]) === 1 && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1) {
    const named = night_is_named(game.night, id) === 1 ? game.night.name_no[id] : 0;
    game_note_say(game, MSG_ROUND_EAT, place.cr_sp[i], named << 1, NOTE_PRI_PLAIN);
  }
}

// Her meal at a bush is over (she was eating it: RD_EATING): 1 when she naps now, after her afternoon stop; 0 for her other stops, when she
// is idle again. Returns -1 when the meal was not a stop of her round.
export function round_meal_end(game, i) {
  const place = game_here(game);
  const id = place.cr_id[i];
  const record = night_round_of(game.night, id);
  if ((record & RD_EATING) === 0) return -1;
  const afternoon = (record & (1 << (RT_AFTERNOON - RT_MORNING))) !== 0 ? 1 : 0;
  night_round_set(game.night, id, (record & ~RD_EATING) | (afternoon ? RD_OVER : 0));
  return afternoon;
}
