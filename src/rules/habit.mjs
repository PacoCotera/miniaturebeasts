// A named Loika's habits that play: sleep, shake and calm (the reference's index.html habitDue :2112-2129 and habitTick :2130-2155,
// tellSeen :1461-1464, src/logic/habits.mjs tellOf and rainEndsIn). At dusk or night, standing at her bed (within 1 of the
// tile her routine has her at, and that part's haunt her bed), she curls up to sleep. Wet, in the last actions of the rain over her
// column or after it, she shakes dry wherever she stands. Standing at her spot with the wary creature drawn to her haunt come within four
// tiles (rules/calm.mjs), she calms it. After her tell she plays four beats, each said
// when she is in sight, and then the day's record of the habit says "played". Gone, or her
// ease at 2 or more, or (calm) the wary one startled or gone, while it plays: the record says "lost". Her tell, when she is named and
// within ten tiles, lifts the veil on the line from him to her.
// Writes only through state/ (game_cr_hab_*, game_cr_face, game_cr_wet, game_cr_visitor_clear, game_note_add, night_sleep_set,
// night_shake_set, night_calmed_set, her_bed_seen_put, game_count_page, game_seen_lift through rules/seen.mjs). Not here: her ease.
import {
  HAB_NONE, HAB_SLEEP, HAB_CALM, HAB_SHAKE, HAB_DEW, HAB_BOUNCE, DEW_BIT, BOUNCE_BIT, BEATS, SHAKE_TURN_BEAT, SLEEP_TURN_BEAT, TELL_BASE,
  TELL_WARY_PLUS, TELL_WARY_AT, TELL_DRIVE_PLUS, TELL_DRIVE_UNDER, TELL_RANGE, DAY_PLAYED, DAY_LOST, GOT_COAT, GOT_FACE, GOT_PLACE,
  WANT_COAT, WANT_FACE, WANT_PLACE, WANT_KNOWN, ROW_PLANT, HAB_LUMBER, TELL_FIRST_STOP, PRI_TOLD, PRI_TELL, PRI_LOST, PRI_BEAT,
  TELL_WHO_SHIFT, habit_row, habit_kind, GLOW_DAY_BIT, ROW_SUN,
  ROW_GAZE, ROW_SWAY, HAB_SUN, HAB_GAZE, GAZE_DAY_BIT, GAZE_BROKEN_BIT, GAZE_NEAR, DIG_DAY_BIT, HAB_DIG, GLOW_IDLE, GLOW_DUSK,
  GLOW_NAMED, GLOW_DONE, DIG_PART, DIG_DONE,
} from '../data/habit.mjs';
import {
  SLOT_BED, SLOT_WATER, SLOT_N, NO_SITE, TILE_KEY, ST_IDLE, ST_FLEE, ST_ALERT, ST_APPROACH, ST_WATCH, MOMENT_ACT_EAT, RT_MIDDAY, RT_DUSK,
} from '../data/creatures.mjs';
import { PART_MIDDAY, PART_AFTERNOON, PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { SP_PEPLOS, SP_TUIKIS } from '../data/species.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { RAIN_OFF } from '../data/weather.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { MSG_HAB_TELL, MSG_HAB_BEAT, MSG_HAB_LOST, EV_TELL } from '../data/codes.mjs';
import { game_here, game_note_add, game_count_page, game_emit } from '../state/game.mjs';
import { game_note_drop } from '../state/note-say.mjs';
import { her_bed_seen_put } from '../state/her.mjs';
import {
  night_sleep_set, night_sleep_of, night_shake_set, night_calmed_set, night_rec, day_part, night_has_page, night_is_named, night_fed_of,
  night_fed_add, dew_lies,
} from '../state/night.mjs';
import { moment_acts_of } from '../state/moment.mjs';
import { weather_off, weather_rain, weather_rain_ends_in, weather_in_bank } from '../state/weather.mjs';
import { SUN_DAY_BIT } from '../data/sun.mjs';
import { cheb } from './cheb.mjs';
import { moment_award } from './moment.mjs';
import { settle_stays } from './settle.mjs';
import { gaze_to_come } from './night.mjs';
import { ease_in_fog } from './ease.mjs';
import { stand_loika_out } from './stand.mjs';
import { sites_rupar_sun_own } from './sites-rupar.mjs';
import { bank_open } from './dig.mjs';
import { doings_new, haunts_slot } from './haunts.mjs';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { seen_tell_lift } from './seen.mjs';
import { game_cr_face, game_cr_wet } from '../state/creature-turn.mjs';
import { game_cr_hab_start, game_cr_hab_step, game_cr_hab_end, game_cr_visitor_clear, game_told_put } from '../state/creature-routine.mjs';
import { calm_due, calm_lost, calm_beat } from './calm.mjs';
import { flutter_off } from './flight.mjs';
import { round_azkon_stop } from './round.mjs';

const DOINGS = doings_new();

// Her ease: how well she has heard him (0 settled, 1 stirred, 2 or more heard), the record's own (rules/ease.mjs writes it).
export function habit_ease(game, i) {
  return game_here(game).cr_ease[i];
}

// Is she a sleeper at her bed (the reference's sleeperOf over isSleeper :1809 habits.mjs): at dusk or night, within 1 of the tile her
// routine has her at for `rt` and that part's haunt her bed, her sleep recorded today
// (played, lost or missed), no habit playing, not gone, her ease 1 at most. A sleeper's first heard step only stirs her.
export function habit_asleep(game, i, rt, turned) {
  const pl = game_here(game);
  if (sleep_part(game, turned) === 0 || pl.cr_hide[i] !== 0 || night_sleep_of(game.night, pl.cr_id[i]) === 0) return 0;
  if (pl.cr_hab[i] !== HAB_NONE || pl.cr_gone[i] !== 0 || pl.cr_ease[i] > 1) return 0;
  return habit_at_bed(game, i, rt);
}

// How many actions her tell lasts: 2, one more when she is wary (a half or more), one more when she is steady (drive under 1). In
// whole percent, as the doings are.
export function habit_tell(wary, drive) {
  return TELL_BASE + (wary >= TELL_WARY_AT ? TELL_WARY_PLUS : 0) + (drive < TELL_DRIVE_UNDER ? TELL_DRIVE_PLUS : 0);
}

// What her card of the habit `hab` still asks of her (WANT_*): her coat, then her face, then where she goes; WANT_KNOWN when she has given
// all three (the reference's wantOf over her record's `got`).
export function habit_want(game, id, hab) {
  const got = night_rec(game.night, id, hab);
  if ((got & GOT_COAT) === 0) return WANT_COAT;
  if ((got & GOT_FACE) === 0) return WANT_FACE;
  if ((got & GOT_PLACE) === 0) return WANT_PLACE;
  return WANT_KNOWN;
}

// The squares of her record of the habit `hab` not yet filled, as GOT_* bits (coat, face, where she goes); 0 when all three are.
export function habit_missing(game, id, hab) {
  return (GOT_COAT | GOT_FACE | GOT_PLACE) & ~night_rec(game.night, id, hab);
}

// In sight and on the screen, and not gone (the reference's hbVisible).
function visible(game, pl, i) {
  const in_view = sight_reaches(game, pl.cr_x[i], pl.cr_y[i]) === 1 && sight_on_screen(game, pl.cr_x[i], pl.cr_y[i]) === 1;
  return pl.cr_gone[i] === 0 && in_view ? 1 : 0;
}

// Is the clock's part dusk or night? A press that turned the day is in the night that ends.
function sleep_part(game, turned) {
  if (turned) return 1;
  const part = day_part(game.spent);
  return part === PART_DUSK || part === PART_NIGHT ? 1 : 0;
}

// The actions until the rain over her column ends, when that is within her tell (0 when it does not: no rain over
// the column, or it lasts longer).
function shake_rain_ends(game, i) {
  const pl = game_here(game);
  return weather_rain_ends_in(game.weather, game.cell % MAP_W, habit_tell(pl.cr_wary[i], pl.cr_drive[i]));
}

// The shake is due: she is wet, none is recorded today, and the rain over her column ends within her tell or its core has left the
// column (a lull is still the core). With no band the core has left.
function shake_due(game, i) {
  const pl = game_here(game);
  if (pl.cr_wet[i] === 0 || game.night.shake[pl.cr_id[i]] !== 0) return 0;
  return shake_rain_ends(game, i) > 0 || weather_off(game.weather, game.cell % MAP_W) >= RAIN_OFF ? 1 : 0;
}

// The count a shake starts at: her nose lifts as many actions before the rain stops as the rain has still to go; once it has stopped the
// beats begin at once (the tell is spent).
function shake_start_count(game, i) {
  const ends = shake_rain_ends(game, i);
  const pl = game_here(game);
  return ends > 0 ? habit_tell(pl.cr_wary[i], pl.cr_drive[i]) - ends : 0;
}

// A Tuikis's glow and her dig are each once a day: the bit of her day's record is set as it begins, whether it plays to the end or not.
function tuikis_day_mark(game, id, hab) {
  night_sleep_set(game.night, id, night_sleep_of(game.night, id) | (hab === HAB_DIG ? DIG_DAY_BIT : GLOW_DAY_BIT));
}

// The habit that is due for her now, or HAB_NONE (the reference's habitDue). rt is the routine part she is read at. Never in a cave.
// Shake: see shake_due.
// Sleep: not recorded today, the clock at dusk or night, she within 1 of the tile her routine has her at for this part,
// and that part's haunt her bed.
export function habit_due(game, lv, i, rt, turned) {
  if (lv.ground === GROUND_CAVE) return HAB_NONE;
  if (shake_due(game, i) === 1) return HAB_SHAKE;
  const id = game_here(game).cr_id[i];
  if (night_sleep_of(game.night, id) === 0 && sleep_part(game, turned) === 1 && habit_at_bed(game, i, rt) === 1) return HAB_SLEEP;
  // Calm: the wary one drawn to her haunt has come near her, and she stands at her spot.
  return calm_due(game, i) === 1 && habit_at_spot(game, i, rt) === 1 ? HAB_CALM : HAB_NONE;
}

// Is she within 1 of the tile her routine has her at for the part `rt` (the reference's `here` of habitDue)?
export function habit_at_spot(game, i, rt) {
  const pl = game_here(game);
  const spot = pl.cr_go_part[i] === rt ? pl.cr_go_tile[i] : -1;
  return spot >= 0 && cheb(pl.cr_x[i], pl.cr_y[i], spot % TILE_KEY, (spot / TILE_KEY) | 0) <= 1 ? 1 : 0;
}

// Is she at her bed: at her spot for the part `rt`, and that part's haunt her bed (the reference's atBedNow)?
function habit_at_bed(game, i, rt) {
  const pl = game_here(game);
  if (habit_at_spot(game, i, rt) === 0) return 0;
  DOINGS.wary = pl.cr_wary[i];
  DOINGS.drive = pl.cr_drive[i];
  DOINGS.late = pl.cr_late[i];
  DOINGS.fed = night_fed_of(game.night, pl.cr_id[i]);
  return pl.cr_hs[i * SLOT_N + SLOT_BED] !== NO_SITE && haunts_slot(DOINGS, rt) === SLOT_BED ? 1 : 0;
}

// His tell seen (the reference's tellSeen): in a place that is not a cave, she not hidden, named (a kind with a page), no more than ten
// tiles away by the larger of the two distances: the veil lifts on her tile and the tiles round it, and nowhere between.
function tell_seen(game, lv, i) {
  const pl = game_here(game);
  if (lv.ground === GROUND_CAVE || pl.cr_hide[i] !== 0 || night_has_page(game.night, pl.cr_id[i]) === 0) return 0;
  if (cheb(pl.cr_x[i], pl.cr_y[i], game.x, game.y) > TELL_RANGE) return 0;
  seen_tell_lift(game, lv, pl.cr_x[i], pl.cr_y[i]);
  return 1;
}

// The habit ends: the day's record of it says how; a shake leaves her dry, and a calm leaves her with no visitor, played or lost.
export function habit_end(game, i, state) {
  const pl = game_here(game);
  game_told_put(game, pl.cr_id[i], 0);
  if (habit_kind(pl.cr_sp[i]) === 1) {
    // her day's record (night.sleep) is the stops, glow, dew or slats she began: set by trundle, glow_day_mark, dew_start, sun_tick
  } else if (pl.cr_hab[i] === HAB_SHAKE) {
    night_shake_set(game.night, pl.cr_id[i], state);
    game_cr_wet(game, i, 0);
  } else if (pl.cr_hab[i] === HAB_CALM) {
    night_calmed_set(game.night, pl.cr_id[i], state);
    game_cr_visitor_clear(game, i);
  } else {
    night_sleep_set(game.night, pl.cr_id[i], state);
  }
  game_cr_hab_end(game, i);
}

// The shake's third beat turns her to the water she keeps (where she goes after the shake): no turn when she keeps none, or when she
// already stands in line with that water.
function shake_turn(game, lv, i) {
  const pl = game_here(game);
  const water = pl.cr_hs[i * SLOT_N + SLOT_WATER];
  const toward = water === NO_SITE || !lv.cw ? 0 : Math.sign(lv.cw.sites.x[water] - pl.cr_x[i]);
  if (toward !== 0) game_cr_face(game, i, toward);
}

// What a beat does besides its line: the sleep habit's small circle turns her round, the shake turns her to the water, the calm habit
// turns her to the wary one and brings it a step closer.
function habit_turn(game, lv, i, beat) {
  const pl = game_here(game);
  // the last beat of her dew: she is up and gone
  if (pl.cr_sp[i] === SP_PEPLOS && pl.cr_hab[i] === HAB_DEW && beat === BEATS - 1) flutter_off(game, lv, i);
  bank_open(game, lv, i, beat);   // her third dig opens the way (rules/dig.mjs)
  // an Untuva's beats move her (rules/creatures.mjs); a Tuikis and a Rupar stay, a Peplos's turn nothing else
  if (habit_kind(pl.cr_sp[i]) === 1) return;
  if (pl.cr_hab[i] === HAB_SLEEP && beat === SLEEP_TURN_BEAT) game_cr_face(game, i, -pl.cr_face[i]);
  if (pl.cr_hab[i] === HAB_SHAKE && beat === SHAKE_TURN_BEAT) shake_turn(game, lv, i);
  if (pl.cr_hab[i] === HAB_CALM) calm_beat(game, lv, i, beat);
}

// Clear air is weather only: no rain and no fog; a cave has neither.
export function habit_air_clear(game, lv) {
  if (lv.ground === GROUND_CAVE) return 1;
  return !weather_rain(game.weather, game.cell % MAP_W) && !weather_in_bank(game.weather, game.acts, game.cell) ? 1 : 0;
}

// A Peplos's habit is lost to the air: rain turns it; a fog bank arriving ends her bounce, and she settles instead.
function peplos_air_lost(game, pl, i) {
  return weather_rain(game.weather, game.cell % MAP_W) || (pl.cr_hab[i] === HAB_BOUNCE && ease_in_fog() === 1) ? 1 : 0;
}
const habit_air_lost = (game, lv, row) => (row === ROW_SWAY ? Number(weather_rain(game.weather, game.cell % MAP_W))
  : 1 - habit_air_clear(game, lv));
const habit_calm_lost = (game, pl, i) => (pl.cr_hab[i] === HAB_CALM && habit_kind(pl.cr_sp[i]) === 0 ? calm_lost(game, i) : 0);
// Is the habit that plays lost: she is gone, her ease is 2 or more, (calm: habit_calm_lost) the one she calms is startled or gone, or
// the air turns (a Peplos's dew, a Wickle's sway: rain; a Rupar's slats, a Wickle's gaze: rain or fog; a Tuliko's: air.mjs).
export function habit_is_lost(game, lv, i) {
  const pl = game_here(game);
  const row = habit_row(pl.cr_sp[i], pl.cr_hab[i]);
  if (pl.cr_gone[i] !== 0) return 1;
  if (row === ROW_PLANT) return 0;   // standing firm is lost to nothing he does or the weather does
  if (habit_ease(game, i) >= 2) return 1;
  if (pl.cr_sp[i] === SP_PEPLOS && peplos_air_lost(game, pl, i) === 1) return 1;
  if (row === ROW_SUN || row === ROW_GAZE || row === ROW_SWAY) return habit_air_lost(game, lv, row);
  return habit_calm_lost(game, pl, i);
}

// The habit is lost (her ease, the rain, or a step of his that reaches her): said in sight, and it ends.
export function habit_lose(game, i) {
  const pl = game_here(game);
  if (visible(game, pl, i)) game_note_add(game, { kind: MSG_HAB_LOST, first: 0, second: 0, pri: PRI_LOST, age: 0 });
  habit_end(game, i, DAY_LOST);
}

// She is playing: lost when habit_is_lost; else one more action, and after the tell the beats (one turns her,
// each is said in sight); after the fourth it has played.
// Returns 1 while the habit has her action.
export function habit_play(game, lv, i) {
  const pl = game_here(game);
  if (habit_is_lost(game, lv, i) === 1) {
    habit_lose(game, i);
    return 0;
  }
  game_cr_hab_step(game, i);
  const beats = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  if (beats >= BEATS) {
    habit_end(game, i, DAY_PLAYED);
    return 0;
  }
  if (beats < 0) return 1;
  const seen = visible(game, pl, i);   // before the beat: the last one moves her
  habit_turn(game, lv, i, beats);
  if (seen === 1) {
    const row = habit_row(pl.cr_sp[i], pl.cr_hab[i]);
    if (habit_kind(pl.cr_sp[i]) === 1) game.beats_made += 1;
    game_note_drop(game, MSG_HAB_BEAT);   // one press can play two beats: the newer line is the one the box shows
    const first = Math.min(BEATS - 1, beats) | ((pl.cr_id[i] + 1) << TELL_WHO_SHIFT);   // the beat and who it is about, as the tell's
    game_note_add(game, { kind: MSG_HAB_BEAT, first, second: row, pri: PRI_BEAT, age: 0 });
  }
  return 1;
}

// One scene at a time: a habit of the kinds with a habit row (habit_kind) starts only when no other creature of the place plays one,
// a Loika's included. The second waits: her day's bit is set only when she starts, so her day is not used up. A Loika's own habits start
// as they did and do not wait (habit_tick). Every start of those kinds asks this first (trundle, glow, dew, bounce, slats).
export function habit_free(game, i) {
  const pl = game_here(game);
  for (let j = 0; j < pl.cr_n; j++) if (j !== i && pl.cr_hab[j] !== HAB_NONE) return 0;
  return 1;
}

// Nothing starts while she is gone, her ease is 2 or more, or she is fleeing, alert, approaching or watching.
export function habit_may_start(game, i) {
  const st = game_here(game).cr_st[i];
  if (game_here(game).cr_gone[i] !== 0 || habit_ease(game, i) >= 2) return 0;
  return st === ST_FLEE || st === ST_ALERT || st === ST_APPROACH || st === ST_WATCH ? 0 : 1;
}


// The habit that is due starts: she holds still on the count 0 with her tell, which lifts the veil on the line between them when it is
// seen so (priority 4), else is said when she is in sight (priority 2).
// A shake starts at the count the rain's end gives it (shake_start_count), a sleep at 0.
export function habit_start(game, lv, i, hab) {
  const pl = game_here(game);
  game_told_put(game, pl.cr_id[i], 0);   // an old mark must not make the line hers when this habit has no tell line
  if (pl.cr_sp[i] === SP_TUIKIS) tuikis_day_mark(game, pl.cr_id[i], hab);
  game_cr_hab_start(game, i, hab, hab === HAB_SHAKE ? shake_start_count(game, i) : 0, habit_tell(pl.cr_wary[i], pl.cr_drive[i]));
  const told = tell_seen(game, lv, i);
  if (told === 0 && visible(game, pl, i) === 0) return;
  const first = habit_missing(game, pl.cr_id[i], hab) | ((pl.cr_id[i] + 1) << TELL_WHO_SHIFT);
  const row = habit_row(pl.cr_sp[i], hab) | (hab === HAB_LUMBER && round_azkon_stop(game, i) === 0 ? TELL_FIRST_STOP : 0);   // "a bush"
  game_note_add(game, { kind: MSG_HAB_TELL, first, second: row, pri: told === 1 ? PRI_TOLD : PRI_TELL, age: 0 });
  game_emit(game, EV_TELL, pl.cr_id[i], hab);
  game_told_put(game, pl.cr_id[i], 1);
}

// Her bed goes on her page from any sighting of her in it, at her bed from dusk on in sight on the screen (the reference's pageBed, which
// habitTick starts with). It is a page entry of the walk, which the end's tally counts.
function bed_seen(game, i, rt, turned) {
  const pl = game_here(game);
  const id = pl.cr_id[i];
  const skip = game.her.bed_seen[id] !== 0 || visible(game, pl, i) === 0 || sleep_part(game, turned) === 0;
  if (skip || habit_at_bed(game, i, rt) === 0) return;
  her_bed_seen_put(game.her, id);
  game_count_page(game);
}

// One action of her habit (the reference's habitTick, called after her ease): returns 1 when the habit has her action (she does
// not walk her routine), else 0.
export function habit_tick(game, lv, i, rt, turned) {
  bed_seen(game, i, rt, turned);
  if (game_here(game).cr_hab[i] !== HAB_NONE) return habit_play(game, lv, i);
  if (habit_may_start(game, i) === 0) return 0;
  const hab = habit_due(game, lv, i, rt, turned);
  if (hab === HAB_NONE) return 0;
  habit_start(game, lv, i, hab);
  return 1;
}

// A named Peplos's habit of finding dew (HAB_DEW), the Loika's habit shape. While the dew lies (dawn, morning and dusk), once a day, she
// flutters down and lands at her dew place (her cup, or her flowers where the place has no cup): her tell is the landing, her four beats
// the drink. It is her drink of the day (the moment a drink at a cup gives), had when the fourth beat has played; it is lost when his step
// reaches her (rules/creatures.mjs) or the air turns to rain (habit_is_lost), and it waits in fog, where she settles. One that is not
// named drinks as before (rules/seek.mjs). It pays no Data. Her day's record (night.sleep) holds DEW_BIT from when it begins.

// May the habit start for her now: named, none playing or begun today, no drink had, the dew lying by day, no rain or fog, not settled.
function dew_ready(game, i, world) {
  const place = game_here(game);
  const id = place.cr_id[i];
  if (place.cr_hab[i] !== HAB_NONE || night_has_page(game.night, id) === 0 || (night_sleep_of(game.night, id) & DEW_BIT) !== 0) return 0;
  return dew_air(game, i, world);
}

// Does the dew lie by day for her now: no rain, no fog, and she is not settled.
function dew_air(game, i, world) {
  const part = day_part(game.spent);
  if (dew_lies(part) === 0 || part === PART_NIGHT) return 0;
  return world.raining === 0 && world.fog === 0 && settle_stays(game, i) === 0 ? 1 : 0;
}

// Her tell begins (the day's bit is set whether it plays to the end or not). Returns 1 when it began, 0 when it may not.
export function dew_start(game, lv, i, world) {
  if (dew_ready(game, i, world) === 0 || habit_free(game, i) === 0) return 0;
  const id = game_here(game).cr_id[i];
  night_sleep_set(game.night, id, night_sleep_of(game.night, id) | DEW_BIT);
  habit_start(game, lv, i, HAB_DEW);
  return 1;
}

// Her habit of bouncing about (HAB_BOUNCE): by day at her flowers (midday and afternoon), once a day, in clear air (no rain, no fog, and
// she has not settled), the same shape: a tell (she lands, her plume tips), four beats, no Data. Her day's record holds BOUNCE_BIT from
// when it begins. It is lost to his step as her dew is, and to rain or a fog bank arriving (habit_is_lost); in fog she settles.
function bounce_ready(game, i, world) {
  const place = game_here(game);
  const id = place.cr_id[i];
  const part = day_part(game.spent);
  if (place.cr_hab[i] !== HAB_NONE || night_has_page(game.night, id) === 0 || (night_sleep_of(game.night, id) & BOUNCE_BIT) !== 0) return 0;
  if (part !== PART_MIDDAY && part !== PART_AFTERNOON) return 0;
  return world.raining === 0 && world.fog === 0 && settle_stays(game, i) === 0 ? 1 : 0;
}

// Her dew is ready but another creature plays a habit: she waits where she is (rules/seek.mjs), her drink not taken.
export function dew_waits(game, i, world) {
  return dew_ready(game, i, world) === 1 && habit_free(game, i) === 0 ? 1 : 0;
}

// Her bounce's tell begins (the day's bit is set whether it plays to the end or not). Returns 1 when it began, 0 when it may not.
export function bounce_start(game, lv, i, world) {
  if (bounce_ready(game, i, world) === 0 || habit_free(game, i) === 0) return 0;
  const id = game_here(game).cr_id[i];
  night_sleep_set(game.night, id, night_sleep_of(game.night, id) | BOUNCE_BIT);
  habit_start(game, lv, i, HAB_BOUNCE);
  return 1;
}

// Is she on the tile she is bound for in the part `rt` (her dew place in the morning)?
function dew_at_stand(game, i, rt) {
  const place = game_here(game);
  const stand = place.cr_go_tile[i];
  return place.cr_go_part[i] === rt && stand >= 0 && place.cr_y[i] * TILE_KEY + place.cr_x[i] === stand ? 1 : 0;
}

// One action of her habit: it plays, or it starts when she is idle at the stand of her place of this part. Returns 1 when the
// habit has her action, 0 when she goes about her own.
export function dew_act(game, lv, i, rt, world) {
  const place = game_here(game);
  if (place.cr_hab[i] === HAB_NONE) {
    if (place.cr_st[i] !== ST_IDLE || dew_at_stand(game, i, rt) === 0) return 0;
    return dew_start(game, lv, i, world) === 1 || bounce_start(game, lv, i, world) === 1 ? 1 : 0;
  }
  const last = place.cr_hab[i] === HAB_DEW && place.cr_hab_n[i] + 1 - place.cr_hab_tell[i] >= BEATS && habit_is_lost(game, lv, i) === 0;
  const has = habit_play(game, lv, i);
  if (last) moment_award(game, i, MOMENT_ACT_EAT);   // her drink of the day
  return has;
}

// A Rupar's slats to the sun (data/habit.mjs HAB_SUN): once a day at midday, lying at her sunning spot in clear air, she turns her side to
// the sun (the tell), tips her slats to the light, holds them there, hardly moves, and lets them settle. Its bit of her day's record
// (night.sleep) is set when it begins, whether it plays to the end or not: a fright or the air turning loses it for the day.
// The pictures are render/wild-motion.mjs's, drawn from her state.
export const SUN_NOT = -2;    // her habit has not this action

// One action of a Rupar's habit. `due` is 1 when it may start now (she is idle, lying at her sunning spot at midday in clear air). Returns
// SUN_NOT when she has no habit to play, else 1 while it starts, she tells or a beat plays.
export function sun_tick(game, level, i, due) {
  const place = game_here(game);
  if (place.cr_hab[i] === HAB_NONE) {
    const id = place.cr_id[i];
    const record = night_sleep_of(game.night, id);
    if (due === 0 || (record & SUN_DAY_BIT) !== 0) return SUN_NOT;
    night_sleep_set(game.night, id, record | SUN_DAY_BIT);
    habit_start(game, level, i, HAB_SUN);
    return 1;
  }
  return habit_play(game, level, i) === 0 ? SUN_NOT : 1;
}

// Does another stand on the tile a Rupar is bound for at midday, her sunning spot (two of a herd drew the same one): she draws again, and
// the tile beside it is hers by her id (rules/round.mjs).
export function sun_spot_taken(game, i) {
  const place = game_here(game);
  const target = place.cr_go_tile[i];
  if (habit_row(place.cr_sp[i], HAB_SUN) !== ROW_SUN || place.cr_go_part[i] !== RT_MIDDAY || target < 0) return 0;
  const x = target % TILE_KEY;
  const y = (target / TILE_KEY) | 0;
  return (x !== place.cr_x[i] || y !== place.cr_y[i]) && stand_loika_out(game, x, y) === 1 ? 1 : 0;
}

// Is she on the tile she is bound for (her sunning spot at midday)?
function sun_at(place, i) {
  const target = place.cr_go_tile[i];
  const there = target >= 0 && place.cr_go_part[i] === RT_MIDDAY && place.cr_x[i] === target % TILE_KEY;
  return there && place.cr_y[i] === ((target / TILE_KEY) | 0);
}

// Is a Rupar's slats to the sun due now (rt is the part of day): at her sunning spot, idle and not hiding, at midday, in clear air, and no
// other creature of the place plays a habit.
export function sun_due(game, level, i, rt, world) {
  const place = game_here(game);
  const idle = place.cr_st[i] === ST_IDLE && place.cr_hide[i] === 0;
  return rt === RT_MIDDAY && idle && sun_at(place, i) && world.raining === 0 && habit_air_clear(game, level) === 1
    && sites_rupar_sun_own(level) === 1 && night_is_named(game.night, place.cr_id[i]) === 1 && habit_free(game, i) === 1 ? 1 : 0;
}

// A Wickle's gaze (data/habit.mjs HAB_GAZE): a tell, then four beats, once a day at dusk at the edge of her grass, in clear air. Its
// bit of her day's record (night.sleep) is set when it begins. THE BOND (hers alone): from her first beat to her last he stays within
// GAZE_NEAR tiles in clear sight, steps not after the press of her first beat (his steps before are free: the tell says "walk nearer"),
// and she is not stirred; then she closes into her pod that night (rules/night.mjs). Else GAZE_BROKEN_BIT: no bond, the gaze plays on.

// Is her gaze due: her gaze is still to come (night.mjs gaze_to_come), she is idle and at her edge, and no other scene of the place plays.
function gaze_due(game, i, rt) {
  const place = game_here(game);
  if (rt !== RT_DUSK || place.cr_st[i] !== ST_IDLE) return 0;
  return gaze_to_come(game, i) === 1 && habit_at_spot(game, i, rt) === 1 && habit_free(game, i) === 1 ? 1 : 0;
}

export const bond_steady = (near, beat, moved) => beat < 0 || (near && (beat === 0 || moved === 0));   // the tell is free; beat 0: a step too
// The watch of this action (`beat` is the one it plays, below 0: her tell): marks her record as THE BOND above says.
function gaze_watch(game, i, world, beat) {
  const place = game_here(game);
  const near = cheb(place.cr_x[i], place.cr_y[i], game.x, game.y) <= GAZE_NEAR && sight_reaches(game, place.cr_x[i], place.cr_y[i]) === 1;
  if (bond_steady(near, beat, world.moved) && habit_ease(game, i) === 0) return;
  night_sleep_set(game.night, place.cr_id[i], night_sleep_of(game.night, place.cr_id[i]) | GAZE_BROKEN_BIT);
}

// One action of a Wickle's gaze: it starts when it is due (her tell), plays once started, and a whole watch bonds her. Returns 1 when her
// habit has the action, 0 when she has none to play (or it has just ended).
export function gaze_tick(game, level, i, rt, world) {
  const place = game_here(game);
  const id = place.cr_id[i];
  if (place.cr_hab[i] === HAB_NONE) {
    if (gaze_due(game, i, rt) === 0) return 0;
    night_sleep_set(game.night, id, night_sleep_of(game.night, id) | GAZE_DAY_BIT);
    habit_start(game, level, i, HAB_GAZE);
    gaze_watch(game, i, world, -1);
    return 1;
  }
  const next_beat = () => place.cr_hab_n[i] + 1 - place.cr_hab_tell[i];   // the beat this action would play, from 0 (below 0: the tell)
  const seen = () => next_beat() >= BEATS;   // her fourth beat is played: her last line is shown
  if (seen() === false) gaze_watch(game, i, world, next_beat());   // once he has seen it all, a press may be anything
  const has = habit_play(game, level, i);
  const shown = has === 1 && seen();   // her pod is his on the press that shows her last line
  if (shown && (night_sleep_of(game.night, id) & GAZE_BROKEN_BIT) === 0) night_fed_add(game.night, id);
  return has;
}
