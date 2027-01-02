// A creature's moment: what it has done this expedition and the pod it may drop for it (the reference's awardMoment, shedReady, shedAllowed
// and shedPod, index.html f901589 :3113-3131 and :3610-3637). A creature that has eaten or settled may drop a tuft, once an expedition
// and no more than SHED_MAX in all; the pod is a tuft on a free tile beside it. A kind whose moment is a meal (the Untuva) sheds nothing:
// after its meal it naps where it stopped (NAP_T actions); his step within its notice wakes it and
// it leaves nothing; a named one is her pod while she naps, as the Loika's at night (rules/night.mjs), and wakes herself on her tile.
// SP_MOMENT. Writes only through state/ (moment_mark, game_count_moment, moment_count_shed, roster_shed, piece_tuft_add, night_fed_add,
// once_spend, game_note_add and bed_told's her_keep_put).
// A curl in the rain is also a moment, once a kind a place an expedition, and so is a settle (the Tuikis by its burrow, the
// Tepor by a warm stone) once a kind a place an expedition. Not here, later: the words and the Log's line of a moment, the glint of the
// shed, and the other kinds' moments (the grab, the dig, the air).
import {
  ST_IDLE, ST_ALERT, ST_EAT, RT_MORNING, ALERT_T, ST_FULL, ST_CURL, ST_GLOW,
  MOMENT_ACT_EAT, MOMENT_ACT_SETTLE, MOMENT_DATA, SHED_MAX, SHED_BOND_BELOW, NAP_T, TILE_KEY,
} from '../data/creatures.mjs';
import { MAT_D, CAP } from '../data/hold.mjs';
import {
  SP_MOMENT, SP_SETTLE, SP_FLAGS, SPF_ROUTINE, SPF_EATS, SP_UNTUVA, SP_AZKON, MOMENT_CALM, MOMENT_WARM, sp_naps, sp_settle_bonds,
} from '../data/species.mjs';
import {
  MSG_MEAL_ATE, MSG_SETTLED, SETTLED_FULL, SETTLED_NAME, MSG_FED, MSG_NAP, NAP_POD, MSG_NAP_POD, MSG_NAP_WOKEN, MSG_NAP_STRUCK,
} from '../data/codes.mjs';
import { HAB_NAP } from '../data/habit.mjs';
import { NAP_CURL_BEAT } from '../data/nap.mjs';
import { ONCE_TEACH_EATS } from '../data/once.mjs';
import { NOTE_PRI_PLAIN, NOTE_PRI_DAY } from '../data/day.mjs';
import { ROUND_NAPPING, ROUND_EAT_T } from '../data/round.mjs';
import { kind_told } from './told.mjs';
import { game_here, game_count_moment, game_note_add } from '../state/game.mjs';
import { EARNED_SETTLED } from '../data/night.mjs';
import { night_fed_add, night_earned_add, night_is_named, night_round_of, night_round_set } from '../state/night.mjs';
import { once_spend } from '../state/once.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { moment_mark, moment_acts_of, moment_count_shed } from '../state/moment.mjs';
import { game_cr_state, game_cr_wet, game_cr_storm_shed, game_cr_taken, game_cr_calm, game_cr_warm } from '../state/creature-turn.mjs';
import { roster_index, roster_shed } from '../state/roster.mjs';
import { piece_tuft_add, tuft_at } from '../state/pieces.mjs';
import { dice_draw_isii } from './dice.mjs';
import { free_around } from './stand.mjs';
import { sight_on_screen, sight_reaches } from './sight.mjs';
import { hold_mat_add } from './hold.mjs';
import { nap_down, nap_has_place, nap_tick } from './nap.mjs';
import { bed_told } from './bed.mjs';
import { round_mark, round_places_eats } from './round.mjs';

// The creature has eaten or settled this expedition.
function bonded(game, id) {
  return (moment_acts_of(game.moment, id) & (MOMENT_ACT_EAT | MOMENT_ACT_SETTLE)) !== 0;
}

// It is ready to shed: made ready, or it has eaten or settled and its own seeded roll for the expedition says so.
function shed_ready(game, level, i) {
  const place = game_here(game);
  if (place.cr_ready[i] !== 0) return 1;
  if (!bonded(game, place.cr_id[i])) return 0;
  if (sp_naps(place.cr_sp[i]) === 1) return 1;
  return dice_draw_isii(level.cw.seed, 'bond', place.cr_id[i], game.exp_n) < SHED_BOND_BELOW ? 1 : 0;
}

// Has he met creature i: she is named (rules/feed.mjs names her at first sight).
export function moment_met(game, i) {
  return night_is_named(game.night, game_here(game).cr_id[i]);
}

// The settle of creature i is paid and said. The Data is the place's first settle of the kind, once a place an expedition; a herd's second
// settles with no Data (the line says so). A settler of a kind that bonds is named (rules/settle.mjs settle_count) and is one of the day's
// bonded: at nightfall she is her pod (rules/night.mjs), and her line says so, with her name's number as the nap lines have it; not a
// Wickle's: her pod comes of her dusk gaze. One with her ease up is not closed into her pod (night_fall): she is bonded as before, but
// her line is the kind's, for it would not be true.
function settle_paid(game, i, known) {
  const place = game_here(game);
  const id = place.cr_id[i];
  const paid = moment_taken(place, i) === 0 && hold_mat_add(game, MAT_D, MOMENT_DATA) > 0 ? 1 : 0;
  const full = paid === 0 && game.hold.mat[MAT_D] >= CAP ? SETTLED_FULL : 0;
  const bonds = sp_settle_bonds(place.cr_sp[i]) === 1 && moment_met(game, i) === 1;
  const name = bonds && place.cr_ease[i] === 0 ? game.night.name_no[id] << SETTLED_NAME : 0;
  game_note_say(game, MSG_SETTLED, place.cr_sp[i], paid | (known << 1) | full | name, NOTE_PRI_PLAIN);
  if (name !== 0) game.named_settles += 1;
  if (!bonds) return;
  night_fed_add(game.night, id);
  night_earned_add(game.night, id, EARNED_SETTLED);
}

// A creature that did an act (MOMENT_ACT_EAT or MOMENT_ACT_SETTLE): it counts as a moment of the walk, once an expedition for each act. A
// settle pays MOMENT_DATA of Data while the hold has room; an eaten fruit pays none. Returns 1 when it was the creature's first of the act.
export function moment_award(game, i, act) {
  const place = game_here(game);
  const id = place.cr_id[i];
  if ((moment_acts_of(game.moment, id) & act) !== 0) return 0;
  moment_mark(game.moment, id, act);
  game_count_moment(game);
  const known = kind_told(game, place.cr_sp[i]);
  if (act === MOMENT_ACT_SETTLE) {
    settle_paid(game, i, known);
  } else if ((SP_FLAGS[place.cr_sp[i]] & (SPF_ROUTINE | SPF_EATS)) === SPF_EATS && sp_naps(place.cr_sp[i]) === 0) {
    // a Loika that eats is fed instead (her own line, rules/feed.mjs); a kind that naps after her meal says so in her nap line; any
    // other kind that eats ate your fruit (a drinker says its own)
    game_note_say(game, MSG_MEAL_ATE, place.cr_sp[i], known, NOTE_PRI_PLAIN);
  }
  return 1;
}

// The creature has eaten the fruit lying on the ground (the reference's awardMoment for 'eat', :3114-3121): its moment, once an expedition.
// A Loika is fed for the day as if from his hand, and gives no Data: the fed flag, the fruit teaching line spent, her line (which tells
// where she sleeps, as the hand's does), and her bed on her page for tonight's pod. `level`: the level of the place.
export function moment_ate(game, level, i) {
  const first = moment_award(game, i, MOMENT_ACT_EAT);
  const place = game_here(game);
  const id = place.cr_id[i];
  // a named Azkon that ate his fruit is one of the day's bonded: at nightfall she is her pod at her spot (the Tuikis's settle earns it so)
  if (place.cr_sp[i] === SP_AZKON && night_is_named(game.night, id) === 1) night_fed_add(game.night, id);
  if (first === 0 || (SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) === 0) return;
  const bed = bed_told(game, level, place, i);
  night_fed_add(game.night, id);
  once_spend(game.once, ONCE_TEACH_EATS);
  game_note_add(game, { kind: MSG_FED, first: id, second: bed, pri: NOTE_PRI_DAY, age: 0 });
}

// A kind's calm and warm moments are had once a place an expedition (the Peplos' settle has no such limit).
function limited_by_place(sp) {
  return SP_MOMENT[sp] === MOMENT_CALM || SP_MOMENT[sp] === MOMENT_WARM;
}

// Is creature i's settle moment spent in this place this expedition: one of its kind has had it.
export function moment_taken(place, i) {
  return limited_by_place(place.cr_sp[i]) && (place.cr_taken & (1 << place.cr_sp[i])) !== 0 ? 1 : 0;
}

// A curl in the rain is a moment each kind has once a place an expedition.
function in_rain_moment(place, i) {
  return place.cr_st[i] === ST_CURL;
}

// May creature i shed a pod now: it is in the realm's list and has not shed this expedition, the expedition has pods left, a
// curl is its kind's first in this place, a glow is its kind's first settle in this place, and it is ready.
export function moment_shed_allowed(game, level, i) {
  const place = game_here(game);
  const at = roster_index(game.roster, place.cr_id[i]);
  if (at < 0 || game.roster.shed_exp[at] === game.exp_n || game.moment.sheds >= SHED_MAX) return 0;
  if (in_rain_moment(place, i) && (place.cr_storm & (1 << place.cr_sp[i])) !== 0) return 0;
  if (place.cr_st[i] === ST_GLOW && moment_taken(place, i) === 1) return 0;
  return shed_ready(game, level, i);
}

// The creature sheds: a tuft lies on a free tile beside it (its own when none is free), one a tile at most,
// and the expedition has it noted.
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

// A glowing settler has settled: its moment is counted. Returns 1 when it is the first of a calm or warm kind in this place (a herd glows
// on one action): that one paid the Data and takes the place, whether it sheds or not; the rest settle for none.
function moment_settled(game, i) {
  const place = game_here(game);
  const first = limited_by_place(place.cr_sp[i]) && moment_taken(place, i) === 0 ? 1 : 0;
  if (SP_SETTLE[place.cr_sp[i]] !== 0) moment_award(game, i, MOMENT_ACT_SETTLE);
  return first;
}

// A full or glowing creature has its moment: a settler that glows has settled, it sheds if it may, and it is idle, dry and no
// longer settling again. Returns 1 when the state took the action.
export function moment_finish(game, level, i) {
  const place = game_here(game);
  const state = place.cr_st[i];
  if (state !== ST_FULL && state !== ST_GLOW) return 0;
  if (state === ST_FULL && sp_naps(place.cr_sp[i]) === 1) return 0;   // she naps (moment_nap_act), woken or not by notice.mjs
  const first = state === ST_GLOW && moment_settled(game, i) === 1;
  if (moment_shed_allowed(game, level, i) === 1) moment_shed(game, level, i);
  if (first) game_cr_taken(game, place.cr_sp[i]);
  game_cr_state(game, i, ST_IDLE, place.cr_t[i]);
  game_cr_wet(game, i, 0);
  game_cr_calm(game, i, 0);
  game_cr_warm(game, i, 0);
  return 1;
}

// One of the nap lines. a = the kind, b = 1 when the Station knows it, and her name's number above that bit once she is named: the lines
// say her name then (ui/moment-lines.mjs). The meal line adds NAP_POD when she becomes her pod (said before nap_pod lays her down;
// nap_has_place is nap_down's own test, and only the meal line asks it).
function nap_say(game, kind, i) {
  const place = game_here(game);
  const named = night_is_named(game.night, place.cr_id[i]) === 1 ? game.night.name_no[place.cr_id[i]] : 0;
  const pod = kind === MSG_NAP && nap_has_place(game, i) ? NAP_POD : 0;
  game_note_say(game, kind, place.cr_sp[i], kind_told(game, place.cr_sp[i]) | (named << 1) | pod, NOTE_PRI_PLAIN);
}

// Is creature i of a meal kind asleep after its meal (drawn curled).
export function moment_napping(game, i) {
  const place = game_here(game);
  return place.cr_st[i] === ST_FULL && sp_naps(place.cr_sp[i]) === 1 ? 1 : 0;
}

// Is creature i an Untuva lying down in the beats of her nap (data/habit.mjs HAB_NAP): from its second beat she is drawn curled.
export function moment_nap_curled(game, i) {
  const place = game_here(game);
  const curled = place.cr_sp[i] === SP_UNTUVA && place.cr_hab[i] === HAB_NAP && place.cr_hab_n[i] - place.cr_hab_tell[i] >= NAP_CURL_BEAT;
  return curled ? 1 : 0;
}

// A creature that has eaten its meal lies down where it stopped: full for NAP_T actions (drawn curled: wild_curled), and a line
// says so; a named one then is her pod where she lies (rules/nap.mjs nap_down). Called as its meal ends (rules/seek.mjs).
// `round` is 1 for the nap that ends an Untuva's round (rules/round.mjs): its line is said only in his sight.
export function moment_nap_start(game, level, i, round) {
  nap_full(game, i, round);
  if (round !== 1 || in_sight_on_screen(game, i) === 1) nap_say(game, MSG_NAP, i);
  nap_pod(game, level, i);
}

// The same for a nap whose four beats (data/habit.mjs HAB_NAP) have said it: no line of its own.
export function moment_nap_slept(game, level, i, round) {
  nap_full(game, i, round);
  nap_pod(game, level, i);
}

// Her nap is recorded as her round's (`round` 1: ROUND_NAPPING) or not.
export function moment_nap_round_put(game, i, round) {
  const id = game_here(game).cr_id[i];
  const record = night_round_of(game.night, id) & ~ROUND_NAPPING;
  night_round_set(game.night, id, round === 1 ? record | ROUND_NAPPING : record);
}

// Is the nap of creature `id` her round's (ROUND_NAPPING).
export function moment_nap_round(game, id) {
  return (night_round_of(game.night, id) & ROUND_NAPPING) !== 0 ? 1 : 0;
}

// She lies down: full for NAP_T actions, her round's nap recorded as `round` says.
function nap_full(game, i, round) {
  moment_nap_round_put(game, i, round);
  game_cr_state(game, i, ST_FULL, NAP_T);
}

// A pod that forms in his sight is counted: a hold of his (rules/keep.mjs) ends on it, so the press is his again with her pod lying there.
function nap_pod(game, level, i) {
  const place = game_here(game);
  const seen = in_sight_on_screen(game, i);   // before: her pod replaces her in the place's creatures
  if (nap_down(game, level, i, place.cr_y[i] * TILE_KEY + place.cr_x[i], NAP_T + 1) === 1 && seen === 1) game.naps_made += 1;
}

// Is the creature on the walk view's screen and in his sight.
function in_sight_on_screen(game, i) {
  const place = game_here(game);
  return sight_on_screen(game, place.cr_x[i], place.cr_y[i]) === 1 && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1 ? 1 : 0;
}

// The nap she wakes from was her round's (ROUND_NAPPING): that is cleared, and 1 is returned.
function round_nap_end(game, i) {
  const id = game_here(game).cr_id[i];
  const record = night_round_of(game.night, id);
  night_round_set(game.night, id, record & ~ROUND_NAPPING);
  return (record & ROUND_NAPPING) !== 0 ? 1 : 0;
}

// The nap ends: she wakes and is idle again, on the tile she lay on. A round nap (ROUND_NAPPING) is her meal for the walk's moments when
// he sees her wake (once an expedition, as a fruit's meal is), and says her wake line then; one he does not see says nothing.
function nap_wakes(game, i) {
  const round = round_nap_end(game, i);
  const seen = round === 0 || in_sight_on_screen(game, i) === 1 ? 1 : 0;
  if (round === 1 && seen === 1) moment_award(game, i, MOMENT_ACT_EAT);
  if (seen === 1) nap_say(game, MSG_NAP_POD, i);
  game_cr_state(game, i, ST_IDLE, 0);
  game_cr_wet(game, i, 0);
}

// The naps of this place go on one action: a pod whose sleeper's time is up opens and she wakes (nap_wakes). After the creatures' turn.
export function moment_naps_tick(game, level) {
  const i = nap_tick(game, level);
  if (i >= 0) nap_wakes(game, i);
}

// A nap goes on one action; when its time is up the creature wakes (nap_wakes). Returns 1 when the state took the action,
// and 0 for a creature that is not napping at all.
export function moment_nap_act(game, level, i) {
  const place = game_here(game);
  if (place.cr_st[i] !== ST_FULL || sp_naps(place.cr_sp[i]) === 0) return 0;
  const left = place.cr_t[i] - 1;
  if (left > 0) game_cr_state(game, i, ST_FULL, left);
  else nap_wakes(game, i);
  return 1;
}

// His step, or his press into her tile, woke the napping creature: it is alert as for any threat ("!") and leaves no pod; a line says so.
export function moment_nap_woken(game, i) {
  round_nap_end(game, i);
  nap_say(game, MSG_NAP_WOKEN, i);
  game_cr_state(game, i, ST_ALERT, ALERT_T);
}

// A strike near the napping creature woke her: the same wake, and her line says the strike did it and that she stays.
export function moment_nap_struck(game, i) {
  round_nap_end(game, i);
  nap_say(game, MSG_NAP_STRUCK, i);
  game_cr_state(game, i, ST_ALERT, ALERT_T);
}

// His press into tile (x, y) wakes the creature napping there: 1 when one did (the press then says her wake line, not the block's).
export function moment_nap_wake_at(game, x, y) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) {
    if (place.cr_hide[i] === 0 && place.cr_x[i] === x && place.cr_y[i] === y && moment_napping(game, i) === 1) {
      moment_nap_woken(game, i);
      return 1;
    }
  }
  return 0;
}

// A Rupar beside her morning bush with her meal still to make eats once: her stop is made, as the Untuva's is.
export function moment_places_eat(game, level, i, rt) {
  if (rt !== RT_MORNING || round_places_eats(game, level, i) === 0) return;
  round_mark(game, i, 0);
  game_cr_state(game, i, ST_EAT, ROUND_EAT_T);
}
