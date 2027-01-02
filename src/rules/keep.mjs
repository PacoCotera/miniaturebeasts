// Keeping still on a creature is one act (the reference's keepStill, holdStill and holdRun, index.html f901589 :2052-2067 and
// src/logic/ease.mjs): the note (one light), then the hold, then the note's line put on the box last so it stands over the hold's.
// The hold is one beat while the habit of the one he is on plays; else waits until a stop, KEEP_MAX at most, the stops tested after each
// wait in this order: her ease is not what it was when the hold began, a tell started or ended in his sight, the rain over the place
// started or stopped, the part of day changed. The plain hold is a loop inside one press: nothing of it is kept in the game.
// At camp (keep_rest_left) the hold is a rest to the next part's first light, run in slices of KEEP_MAX: the first in the press, the
// others one a frame (keep_rest_next, while game.rest.on), the keys waiting; a strike waiting to land and a lost plate end it too.
// The offer's hold (keep_offer) and the menu's Wait row (keep_menu_wait) are the hold's other two callers. The reference's "the day ends"
// stop is not made: no wait can end the walk.
import {
  MSG_KEPT, MSG_HAB_NOTE, MSG_HAB_TELL, MSG_HAB_BEAT, MSG_ROUND_BURIED, MSG_SETTLED,
} from '../data/codes.mjs';
import { NOTE_PRI_PLAIN, NOTE_PRI_DAY, PART_DUSK, PART_NIGHT, PART_FROM, DAY_PART_N, DAY_LIGHT, COST_TAKE } from '../data/day.mjs';
import { MAP_W, PHASE_PLACE } from '../data/expedition.mjs';
import { MENU_WAIT_NONE } from '../data/end.mjs';
import { CR_MAX, ST_TELLS, ST_FULL, ST_CURL, ST_GLOW } from '../data/creatures.mjs';
import {
  KEEP_MAX, KEEP_TEN, KEEP_EASE, KEEP_TELL, KEEP_WEATHER, KEEP_PART, KEEP_WARN, KEEP_PLATE, KEEP_BEAT, KEEP_RESTING, KEEP_SHOWN, OFFER_NONE,
  KEEP_TELL_KIND_SHIFT, KEEP_TELL_WHO_SHIFT, KEEP_SAY_ASLEEP, KEEP_SAY_CURL, KEEP_SAY_GLOW, KEEP_SAY_ENDED,
} from '../data/ease.mjs';
import { HAB_NONE, HAB_SLEEP, HAB_DEW, BEATS, habit_kind, habit_row } from '../data/habit.mjs';
import { SP_FLAGS, SPF_ROUTINE, SP_PEPLOS } from '../data/species.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { game_here, game_note_add, game_press_start } from '../state/game.mjs';
import { game_note_top } from '../state/note-say.mjs';
import { strike_is_waiting } from '../state/strike.mjs';
import { strike_stray_waits_on_him } from './strike.mjs';
import { rest_begin, rest_end, rest_menu_set } from '../state/rest.mjs';
import { landmark_camp } from './signs-marks.mjs';
import { day_part, at_night, at_dawn } from '../state/night.mjs';
import { end_can_send } from '../state/hold.mjs';
import { night_close_fed_now } from './night.mjs';
import { weather_rain } from '../state/weather.mjs';
import { seen_is_seen } from './seen.mjs';
import { sight_reaches } from './sight.mjs';
import { note_take, note_pending } from './note.mjs';
import { wait_light } from './wait.mjs';
import { feed_takes, feed_give } from './feed.mjs';
import { follow_take, follow_bed_near } from './follow.mjs';
import { day_spend } from './day.mjs';
import { hold_pod_room } from './hold.mjs';
import { NO_LOIKA } from '../data/night.mjs';

// The ids of the creatures in a tell or a habit before a wait, in the place's order (the reference joins them into a text and compares).
const tell_ids = new Int16Array(CR_MAX);
let tell_count = 0;

// What was true before the wait: her ease when the hold began, the rain over the place, the part of day, the plates held, and whether the
// hold is the beat of a habit to watch. `bed` is the Loika at whose bed he stands when the hold began (-1: none; her tell playing keeps
// it): then her events end the hold, not another creature's tell or the rain; `bed_ease` is her ease, `bed_told` 1 while her tell plays;
// `own` has a bit for each k of the tell list, set where that creature was in a habit of a kind's own (habit_kind): no new tell at its end.
const before = { ease: 0, rain: 0, part: 0, plates: 0, watching: 0, tells: 0, own: 0, beats: 0, stops: 0, bed: -1, bed_ease: 0, bed_told: 0,
  bed_hab: HAB_NONE, naps: 0, told: 0, settles: 0 };

// Does the tell of creature `i` count for the hold: any in sight, or only the one whose bed line shows.
function tell_counts(game, place, i) {
  if (ST_TELLS[place.cr_st[i]] === 0 || sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 0) return false;
  return before.bed < 0 || place.cr_id[i] === before.bed;
}

// The place's slot of the Loika `id`, or -1.
function slot_of(place, id) {
  for (let i = 0; i < place.cr_n; i++) if (place.cr_id[i] === id) return i;
  return -1;
}

function tells_take(game) {
  const place = game_here(game);
  tell_count = 0;
  before.own = 0;
  for (let i = 0; i < place.cr_n; i++) {
    if (!tell_counts(game, place, i)) continue;
    tell_ids[tell_count] = place.cr_id[i];
    if (habit_kind(place.cr_sp[i]) === 1 && place.cr_hab[i] !== HAB_NONE) before.own |= 1 << tell_count;
    tell_count += 1;
  }
}

// Is the creature `id` among those in a tell before the wait (-1 when not), by its place in that list.
function tell_before_at(id) {
  for (let k = 0; k < tell_count; k++) if (tell_ids[k] === id) return k;
  return -1;
}

// Does the creature `id` count for the hold now.
function tell_now(game, place, id) {
  for (let i = 0; i < place.cr_n; i++) if (place.cr_id[i] === id && tell_counts(game, place, i)) return 1;
  return 0;
}

// A tell is new: a creature is in one that was not before, or one that was is gone (a Loika's). A kind's own habit that has only ended
// is not a new tell (nothing is starting): it never stops a hold nor gives its line.
function tells_changed(game) {
  const place = game_here(game);
  for (let i = 0; i < place.cr_n; i++) {
    if (tell_counts(game, place, i) && tell_before_at(place.cr_id[i]) < 0) return 1;
  }
  for (let k = 0; k < tell_count; k++) {
    if (((before.own >> k) & 1) === 0 && tell_now(game, place, tell_ids[k]) === 0) return 1;
  }
  return 0;
}

// Does it rain over the place's column (never in a cave).
function rain_now(game, lv) {
  return lv.ground !== GROUND_CAVE && weather_rain(game.weather, game.cell % MAP_W) ? 1 : 0;
}

// Is a habit playing by the creature `i` he keeps still on (-1: none), and she not hiding: then keeping still is one beat of it, a moment
// to watch her. A habit of another creature, or none held, is not watched: it does not make the hold a beat.
function habit_playing(game, i) {
  const place = game_here(game);
  return i >= 0 && place.cr_hab[i] !== HAB_NONE && place.cr_hide[i] === 0 ? 1 : 0;
}

// Is a habit to watch now: it plays by the creature `i`, and a note of it at her range is still to be made. Once it is noted, nothing
// is left to learn by watching: the green key does not open the watch view (rules/watch.mjs) and the hold runs on as for any other.
export function habit_to_watch(game, i) {
  return habit_playing(game, i) === 1 && note_pending(game, i) === 1 ? 1 : 0;
}

// Is this a rest on nobody (the menu's Wait, or the foot's Keep still with none to hold on)? It goes on through rain starting or stopping
// and through strikes that cannot land on him.
function waiting_on_nobody(game) {
  return game.rest.on === 1 && game.rest.slot < 0;
}

// Is this the menu's Wait? It runs to the part it names: only the foot's Keep still watches the tells, beats and naps of the place.
function menu_wait_on(game) {
  return game.rest.on === 1 && game.rest.menu === 1;
}

// The stops of a hold at camp only, after the part's: a strike waits to land (the place's, the map's or a stray), a plate was lost.
function camp_stop(game, lv) {
  // at her bed line, and in a wait on nobody, only a strike that lands on him stops it (a place's warned one only charges a stone)
  const on_him = before.bed >= 0 || waiting_on_nobody(game);
  const warned = on_him ? strike_stray_waits_on_him(game, lv) === 1 : strike_is_waiting(game.strike, game.cell, 1) === 1;
  if (warned) return KEEP_WARN;
  return game.dock.exp_shield < before.plates ? KEEP_PLATE : -1;
}

// The ease of the creature the hold is on (`i`, -1 for none) or of the Loika whose bed line shows is not what it was when the hold began.
function ease_changed(game, i) {
  const place = game_here(game);
  if (i >= 0 && place.cr_ease[i] !== before.ease) return true;
  const her = before.bed >= 0 ? slot_of(place, before.bed) : -1;
  return her >= 0 && place.cr_ease[her] !== before.bed_ease;
}

// A tell line was shown in the wait: anyone's, or at her bed line only hers (her tell began or ended: game.told holds her).
function tell_line_shown(game) {
  if (before.bed < 0) return game.tells_made !== before.tells;
  return game.told.has(before.bed) !== (before.bed_told === 1);
}

// What creature `i` is doing in a tell state, as the note's row: her habit's, or what the state shows when no habit plays (0: none).
function tell_row(place, i) {
  if (place.cr_hab[i] !== HAB_NONE) return habit_row(place.cr_sp[i], place.cr_hab[i]);
  const st = place.cr_st[i];
  if (st === ST_FULL) return KEEP_SAY_ASLEEP;   // only a napper is ever full (rules/seek.mjs seek_eat_act)
  if (st === ST_CURL) return KEEP_SAY_CURL;
  return st === ST_GLOW ? KEEP_SAY_GLOW : 0;
}

function tell_pack(place, at, row) {
  return row | (place.cr_sp[at] << KEEP_TELL_KIND_SHIFT) | ((place.cr_id[at] + 1) << KEEP_TELL_WHO_SHIFT);
}

// The slot of the creature whose tell line was shown in this wait (the MSG_HAB_TELL note's id, first >> 3 less one) while she has a row
// to say, else -1: with two in a tell, the line he reads names her, not the first found.
function tell_noted(game, place) {
  if (tell_line_shown(game) === false) return -1;
  for (let k = game.note_n - 1; k >= 0; k--) {
    if (game.note_kind[k] !== MSG_HAB_TELL) continue;
    const at = slot_of(place, (game.note_a[k] >> 3) - 1);
    return at >= 0 && tell_row(place, at) !== 0 ? at : -1;
  }
  return -1;
}

// Whose tell a hold that ended on one was, as the note's msg_b (data/ease.mjs KEEP_TELL_*): the creature in sight that began one in the
// wait (her habit's row, or what she did), else one whose habit plays (in sight, or out of it with her tell line shown to him: the veil
// lifts within ten tiles, at night and in a bank his sight is shorter), else one that was in a tell and is not now (it ended); 0 when none.
function tell_who(game) {
  const place = game_here(game);
  const told = tell_noted(game, place);
  if (told >= 0) return tell_pack(place, told, tell_row(place, told));
  for (let i = 0; i < place.cr_n; i++) {
    const row = tell_counts(game, place, i) ? tell_row(place, i) : 0;
    if (row !== 0 && tell_before_at(place.cr_id[i]) < 0) return tell_pack(place, i, row);
  }
  const at = tell_habit_at(game, place);
  if (at >= 0) return tell_pack(place, at, tell_row(place, at));
  const ended = tell_ended(game, place);
  return ended >= 0 ? tell_pack(place, ended, KEEP_SAY_ENDED) : 0;
}

// The first creature whose habit plays and counts for the hold, or whose tell line he was shown out of sight (not at a bed line); -1: none.
function tell_habit_at(game, place) {
  for (let i = 0; i < place.cr_n; i++) {
    if (place.cr_hab[i] === HAB_NONE) continue;
    if (tell_counts(game, place, i) || (before.bed < 0 && game.told.has(place.cr_id[i]))) return i;
  }
  return -1;
}

// The slot of a creature that was in a tell before the wait (not a kind's own habit) and is in none now, or -1.
function tell_ended(game, place) {
  for (let k = 0; k < tell_count; k++) {
    const at = slot_of(place, tell_ids[k]);
    if (((before.own >> k) & 1) === 0 && at >= 0 && tell_now(game, place, tell_ids[k]) === 0) return at;
  }
  return -1;
}

// A line of its own stands in the wait: an Untuva began her stop at a buried pod in his sight (the buried line), or a kind's own habit
// played a beat there (habit_kind; not at a bed line).
function line_shown(game) {
  return game.stops_made !== before.stops || (before.bed < 0 && game.beats_made !== before.beats);
}

// A creature's tell began or ended, or a habit's tell line was shown (at a bed line only hers).
function tell_stop(game) {
  if (tells_changed(game) === 0 && !tell_line_shown(game)) return -1;
  before.told = tell_who(game);
  return KEEP_TELL;
}

// Did the bed line's Loika begin her sleep habit ("curling up to sleep") in the wait: the one tell the menu's Wait beside her bed
// waits for. Her other habits (calming a wary one, shaking dry) and the end of any are her day, not her going to bed.
function bed_sleep_began(game) {
  const her = before.bed >= 0 ? slot_of(game_here(game), before.bed) : -1;
  return her >= 0 && before.bed_hab !== HAB_SLEEP && game_here(game).cr_hab[her] === HAB_SLEEP;
}

// The stops of a hold that watches: a tell, else a line of its own standing. The menu's Wait runs to the part it names, so it has none
// (the foot's Keep still watches); beside a bed line it waits for her going to bed, and stops for her curling up to sleep only (her ease
// is the stop before this one); and it stops at the light a NAMED creature settles for him, her line standing in the box: KEEP_SHOWN
// says nothing over it (an unnamed one does not stop the wait).
function watch_stop(game) {
  if (menu_wait_on(game)) {
    if (bed_sleep_began(game)) return tell_stop(game);
    return game.named_settles !== before.settles ? KEEP_SHOWN : -1;
  }
  const told = tell_stop(game);
  if (told >= 0) return told;
  return line_shown(game) ? KEEP_SHOWN : -1;
}

// The stop after a wait, in the reference's order, or -1 to go on. Her ease is looked at only when the hold is on one.
function keep_stop(game, lv, i) {
  if (ease_changed(game, i)) return KEEP_EASE;
  const seen = watch_stop(game);
  if (seen >= 0) return seen;
  if (before.bed < 0 && !waiting_on_nobody(game) && rain_now(game, lv) !== before.rain) return KEEP_WEATHER;
  if (day_part(game.spent) !== before.part) return KEEP_PART;
  return game.rest.on === 1 ? camp_stop(game, lv) : -1;
}

// The light a rest at camp still has to run.
function rest_left(game) {
  return game.rest.left - (game.spent - game.rest.from);
}

// The line the box shows after a wait: the settle line the menu's Wait stopped at, else a tell line shown in it, else the beat's that
// stopped the hold (only the settle line, for the menu's Wait: see watch_stop).
function wait_line_top(game, why) {
  if (menu_wait_on(game) && game.named_settles !== before.settles) game_note_top(game, MSG_SETTLED);
  else if (game.stops_made !== before.stops) game_note_top(game, MSG_ROUND_BURIED);
  else if (game.tells_made !== before.tells) game_note_top(game, MSG_HAB_TELL);
  else if (game.beats_made !== before.beats) game_note_top(game, MSG_HAB_BEAT);
}

// What is read before a hold's first wait: the ease of the creature the hold is on (`i`, -1 for none), and the bed line he stands at.
function keep_begin(game, lv, i) {
  before.ease = i >= 0 ? game_here(game).cr_ease[i] : 0;
  before.bed = follow_bed_near(game, lv);   // her own tell playing does not lift the filter
  const her = before.bed >= 0 ? slot_of(game_here(game), before.bed) : -1;
  before.bed_ease = her >= 0 ? game_here(game).cr_ease[her] : 0;
}

// One wait, read before and after: why the hold stops after it (KEEP_*), or -1 to go on.
function keep_wait_once(game, lv, places, i, offered) {
  before.rain = rain_now(game, lv);
  before.part = day_part(game.spent);
  before.plates = game.dock.exp_shield;
  before.tells = game.tells_made;
  before.beats = game.beats_made;
  before.stops = game.stops_made;
  before.naps = game.naps_made;
  before.settles = game.named_settles;
  before.bed_told = before.bed >= 0 && game.told.has(before.bed) ? 1 : 0;
  const her = before.bed >= 0 ? slot_of(game_here(game), before.bed) : -1;
  before.bed_hab = her >= 0 ? game_here(game).cr_hab[her] : HAB_NONE;
  tells_take(game);
  wait_light(game, lv, places, offered);
  const why = keep_stop(game, lv, i);
  wait_line_top(game, why);
  return why;
}

// Up to KEEP_MAX waits (fewer when a rest at camp has less light left), each read before and after, until one of the stops: why it ended
// (KEEP_TEN at the count). `i` is the creature the hold is on, or -1 for none; `offered` the id of the one being offered fruit, or -1.
function keep_waits(game, lv, places, i, offered) {
  const max = game.rest.on === 1 ? Math.min(KEEP_MAX, rest_left(game)) : KEEP_MAX;
  keep_begin(game, lv, i);
  for (let count = 0; count < max; count++) {
    const why = keep_wait_once(game, lv, places, i, offered);
    if (why >= 0) return why;
    // Keep still and the camp's rest end on a nap pod formed in his sight (not the menu's Wait); an offer and a partner's help go on
    if (offered === OFFER_NONE && !menu_wait_on(game) && game.naps_made !== before.naps) return KEEP_SHOWN;
  }
  return KEEP_TEN;
}

// The waits of a help of his partner's, each one of her actions, with the stops of a hold: how many were made before a stop, `count` when
// none came before the last (a stop after the last wait comes too late to matter).
export function keep_help(game, lv, places, count) {
  keep_begin(game, lv, -1);
  for (let made = 1; made <= count; made++) {
    if (keep_wait_once(game, lv, places, -1, OFFER_NONE) >= 0 && made < count) return made;
  }
  return count;
}

// Does the night's rest run to dawn here: at the camp (where the expedition was set out from), or at night by a found landmark (within two
// tiles of it). By day a landmark changes nothing.
export const landmark_rest = (game) => (day_part(game.spent) === PART_NIGHT && landmark_camp(game) === 1 ? 1 : 0);

// Is it the dark of the day, night or dawn before morning? (A night's pods lie only then, rules/night.mjs.)
export function night_or_dawn(game) {
  return at_night(game) || at_dawn(game);
}

export function camp_can_rest(game) {
  return end_can_send(game) === 1 || landmark_rest(game) === 1 ? 1 : 0;
}

// The light a hold at camp runs for: to the next part of day's first light (at night, the new day's dawn); 0 anywhere else, where a
// hold is KEEP_MAX at most. (The reference stopped the rest at dusk; a dusk of 50 light was 50 presses of one light.)
export function keep_rest_left(game) {
  return camp_can_rest(game) === 1 ? keep_part_left(game) : 0;
}

// Does a Loika's pod lie on the ground of his place, at night or dawn, that he could take up (a cradle free, not hidden)? Then the foot's
// check button never skips the night: he is to go to her (the top line says "Take her up"); only the menu's Wait row passes it.
export function pod_lies_here(game) {
  if (!night_or_dawn(game) || hold_pod_room(game) === 0) return 0;
  const pods = game_here(game).pod;
  for (let i = 0; i < pods.count; i++) if (pods.loika[i] !== NO_LOIKA && pods.hid[i] === 0) return 1;
  return 0;
}

// Whether a Keep still press on creature `i` (-1: on none) runs to the next part of day (the bar says "until <part>"): at camp, day or
// night, and her habit is not playing (it makes the press one beat, and the bar keeps its plain words then), and no pod of hers lies here
// to be taken (pod_lies_here: the press is plain "Keep still", one wait).
export function keep_runs_to_part(game, i) {
  return keep_rest_left(game) > 0 && habit_to_watch(game, i) === 0 && pod_lies_here(game) === 0 ? 1 : 0;
}

// The light to the next part's first light, from dawn through dusk; at night, anywhere, to the new day's first light (dawn).
function keep_part_left(game) {
  const part = day_part(game.spent);
  return part <= PART_DUSK ? PART_FROM[part + 1] - game.spent : DAY_LIGHT - game.spent;
}

// What the menu's Wait row is (MENU_WAIT_*): in a place only; the part of day the wait runs to, anywhere in the place (at night, dawn).
export function keep_wait_row(game) {
  return game.phase !== PHASE_PLACE ? MENU_WAIT_NONE : (day_part(game.spent) + 1) % DAY_PART_N;
}

// One slice of the rest at camp: up to KEEP_MAX waits of what is left. KEEP_RESTING while light is left and no stop came, else why the
// rest ended (and it is over).
function keep_rest_slice(game, lv, places, offered) {
  const why = keep_waits(game, lv, places, game.rest.slot, offered);
  if (why === KEEP_TEN && rest_left(game) > 0) return KEEP_RESTING;
  rest_end(game.rest);
  return why;
}

// The hold: why it ended (KEEP_*); KEEP_BEAT for one beat while a habit plays or while her pod lies here to be taken (one wait, whoever
// is in view); KEEP_RESTING when it is a rest at camp with slices to run.
function keep_run(game, lv, places, i, offered) {
  if (before.watching === 1 || (offered === OFFER_NONE && pod_lies_here(game) === 1)) {
    wait_light(game, lv, places, offered);
    return KEEP_BEAT;
  }
  const left = keep_rest_left(game);
  if (left === 0) return keep_waits(game, lv, places, i, offered);
  rest_begin(game.rest, game.spent, i, left, 1);   // only a camp's hold runs to a part's light here (keep_rest_left)
  return keep_rest_slice(game, lv, places, offered);
}

// The hold's line, once it has ended: a beat says nothing, nor does a hold a beat's line ended;
// a rest with slices to run says it at its end.
function keep_say(game, why) {
  if (why === KEEP_BEAT || why === KEEP_RESTING || why === KEEP_SHOWN) return;
  game_note_add(game, { kind: MSG_KEPT, first: why, second: why === KEEP_TELL ? before.told : 0, pri: NOTE_PRI_PLAIN, age: 0 });
}

// The rest at camp goes on by one slice (the frame asks for it while game.rest.on): the hold's line when it ends.
export function keep_rest_next(game, lv, places) {
  keep_say(game, keep_rest_slice(game, lv, places, OFFER_NONE));
}

// The menu's Wait row (the reference's menuWait :2074, away from camp the rewrite's own): by day, anywhere in a place, it is a rest to the
// next part's first light with no creature to hold on and no habit's beat (the slices go on as keep_rest_next), stopped at the first of the
// hold's stops. At night it runs to dawn anywhere with the same stops; only at camp (camp_can_rest) does it give the rest's dawn card.
export function keep_menu_wait(game, lv, places) {
  keep_nobody_run(game, lv, places, 1);
}

// The foot's Keep still with nobody to hold on: the same rest to the next part, but it watches: every stop of a hold holds it.
export function keep_still_nobody(game, lv, places) {
  keep_nobody_run(game, lv, places, 0);
}

// The rest to the next part's first light on nobody; `menu` 1 for the menu's Wait, which does not stop for the tells, beats and naps of
// creatures in sight (rules/keep.mjs menu_wait_on), 0 for the foot's Keep still.
function keep_nobody_run(game, lv, places, menu) {
  game_press_start(game);
  rest_begin(game.rest, game.spent, -1, keep_part_left(game), camp_can_rest(game));
  if (menu === 1) rest_menu_set(game.rest);
  keep_say(game, keep_rest_slice(game, lv, places, OFFER_NONE));
}

// One beat of her habit, and nothing else: the watch view's Note key when its range is already noted (rules/watch.mjs reading.noted).
// One plain wait, so her play goes on and he can step to another range.
export function keep_beat(game, lv, places) {
  game_press_start(game);
  wait_light(game, lv, places);
}

// The offer's hold (the reference's offerHold): fruit in the hand, facing a creature who is not at ease. He keeps still, writing no
// note, while each hold ends "ease" and she is not at ease, KEEP_MAX light in all; her stay does not count and she does not walk while
// it runs (the record of the press's `offered`). Then, with the fruit still in his hand and her at ease, she takes it.
export function keep_offer(game, lv, places, i) {
  const place = game_here(game);
  game_press_start(game);
  follow_take(game, place.cr_id[i]);   // the offer is hers: the line is hers from this press
  for (let used = 0; used < KEEP_MAX;) {
    const from = game.spent;
    before.watching = habit_to_watch(game, i);
    const why = keep_run(game, lv, places, i, place.cr_id[i]);
    keep_say(game, why);
    used += Math.max(1, game.spent - from);
    if (why !== KEEP_EASE || place.cr_ease[i] === 0) break;
  }
  if (game.carry === 0 || feed_takes(game, i) === 0) return;
  feed_give(game, lv, i);
  night_close_fed_now(game, lv, i);
  day_spend(game, lv, COST_TAKE);
}

// Has the Peplos flown on the last beat of her dew: her habit ends one action later, but it is no longer one she plays.
function peplos_flown(place, i) {
  return place.cr_sp[i] === SP_PEPLOS && place.cr_hab[i] === HAB_DEW && place.cr_hab_n[i] - place.cr_hab_tell[i] >= BEATS - 1 ? 1 : 0;
}

// A note is written first when she keeps a routine (an Untuva, a Tuikis or a Peplos: only while her habit plays), is not hiding, the
// place is no cave, and her tile is seen and in sight (whatever his hand holds: the fruit stays in it).
function note_allowed(game, lv, i) {
  const place = game_here(game);
  const notes = (SP_FLAGS[place.cr_sp[i]] & SPF_ROUTINE) !== 0 || (habit_kind(place.cr_sp[i]) === 1 && place.cr_hab[i] !== HAB_NONE);
  if (!notes || place.cr_hide[i] !== 0 || lv.ground === GROUND_CAVE) return 0;
  if (peplos_flown(place, i) === 1) return 0;
  return seen_is_seen(game, lv, place.cr_x[i], place.cr_y[i]) === 1 && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1 ? 1 : 0;
}

// Keep still facing creature `i` (the one in front, or the one the check button is about): the note, the hold, then the lines: the hold's
// at the Call's priority, the note's over it. The press is counted once, before the note: a repeat that writes no note is still a press.
export function keep_still(game, lv, places, i) {
  const id = game_here(game).cr_id[i];
  game_press_start(game);
  before.watching = habit_to_watch(game, i);   // read before the note: a note made now is still the beat of this play
  const beats = game.beats_made;
  const noted = note_allowed(game, lv, i) === 1 ? note_take(game, lv, places, i) : 0;
  // the note's own light showed a beat: that is this press's beat, the hold does not run another
  if (game.beats_made === beats) keep_say(game, keep_run(game, lv, places, i, OFFER_NONE));
  if (noted !== 0) game_note_add(game, { kind: MSG_HAB_NOTE, first: id, second: noted, pri: NOTE_PRI_DAY, age: 0 });
  if (noted !== 0) game_note_top(game, MSG_HAB_NOTE);   // the note's line comes first: a wait line or a tell made in the hold gives way
}
