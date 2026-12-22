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
  HAB_NONE, HAB_SLEEP, HAB_CALM, HAB_SHAKE, BEATS, SHAKE_TURN_BEAT, SLEEP_TURN_BEAT, TELL_BASE, TELL_WARY_PLUS, TELL_WARY_AT,
  TELL_DRIVE_PLUS, TELL_DRIVE_UNDER, TELL_RANGE, DAY_PLAYED, DAY_LOST, GOT_COAT, GOT_FACE, GOT_PLACE, WANT_COAT, WANT_FACE, WANT_PLACE,
  WANT_KNOWN, PRI_TOLD, PRI_TELL, PRI_LOST, PRI_BEAT, habit_row, habit_own, ROW_SUN, HAB_SUN,
} from '../data/habit.mjs';
import { SLOT_BED, SLOT_WATER, SLOT_N, NO_SITE, TILE_KEY, ST_FLEE, ST_ALERT, ST_APPROACH, ST_WATCH,
  ST_HAB, ST_IDLE, RT_MIDDAY } from '../data/creatures.mjs';
import { PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { RAIN_OFF } from '../data/weather.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { MSG_HAB_TELL, MSG_HAB_BEAT, MSG_HAB_LOST, EV_TELL } from '../data/codes.mjs';
import { game_here, game_note_add, game_count_page, game_emit } from '../state/game.mjs';
import { her_bed_seen_put } from '../state/her.mjs';
import {
  night_sleep_set, night_sleep_of, night_shake_set, night_calmed_set, night_rec, day_part, night_has_page, night_fed_of,
} from '../state/night.mjs';
import { weather_off, weather_rain_ends_in, weather_rain, weather_in_bank } from '../state/weather.mjs';
import { SUN_DAY_BIT } from '../data/sun.mjs';
import { cheb } from './cheb.mjs';
import { notice_tick } from './notice.mjs';
import { stand_loika_out } from './stand.mjs';
import { sites_rupar_sun_own } from './sites-rupar.mjs';
import { doings_new, haunts_slot } from './haunts.mjs';
import { sight_reaches, sight_on_screen } from './sight.mjs';
import { seen_line_lift } from './seen.mjs';
import { game_cr_face, game_cr_wet } from '../state/creature-turn.mjs';
import { game_cr_hab_start, game_cr_hab_step, game_cr_hab_end, game_cr_visitor_clear, game_told_put } from '../state/creature-routine.mjs';
import { calm_due, calm_lost, calm_beat } from './calm.mjs';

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
function habit_at_spot(game, i, rt) {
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
// tiles away by the larger of the two distances: the tiles on the line from him to her are lifted.
function tell_seen(game, lv, i) {
  const pl = game_here(game);
  if (lv.ground === GROUND_CAVE || pl.cr_hide[i] !== 0 || night_has_page(game.night, pl.cr_id[i]) === 0) return 0;
  if (cheb(pl.cr_x[i], pl.cr_y[i], game.x, game.y) > TELL_RANGE) return 0;
  seen_line_lift(game, game.x, game.y, pl.cr_x[i], pl.cr_y[i]);
  return 1;
}

// The habit ends: the day's record of it says how; a shake leaves her dry, and a calm leaves her with no visitor, played or lost.
function habit_end(game, i, state) {
  const pl = game_here(game);
  game_told_put(game, pl.cr_id[i], 0);
  if (habit_own(pl.cr_sp[i]) === 1) {
    // a kind of its own habits keeps its day's record (night.sleep) itself, set when each began (rules/trundle.mjs, rules/sun.mjs)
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

// The sign of a number: -1, 0 or 1.
function sign_of(value) {
  return value > 0 ? 1 : value < 0 ? -1 : 0;
}

// The shake's third beat turns her to the water she keeps (where she goes after the shake): no turn when she keeps none, or when she
// already stands in line with that water.
function shake_turn(game, lv, i) {
  const pl = game_here(game);
  const water = pl.cr_hs[i * SLOT_N + SLOT_WATER];
  const toward = water === NO_SITE || !lv.cw ? 0 : sign_of(lv.cw.sites.x[water] - pl.cr_x[i]);
  if (toward !== 0) game_cr_face(game, i, toward);
}

// What a beat does besides its line: the sleep habit's small circle turns her round, the shake turns her to the water, the calm habit
// turns her to the wary one and brings it a step closer.
function habit_turn(game, lv, i, beat) {
  const pl = game_here(game);
  if (habit_own(pl.cr_sp[i]) === 1) return;   // her beats turn and step her in rules/creatures.mjs
  if (pl.cr_hab[i] === HAB_SLEEP && beat === SLEEP_TURN_BEAT) game_cr_face(game, i, -pl.cr_face[i]);
  if (pl.cr_hab[i] === HAB_SHAKE && beat === SHAKE_TURN_BEAT) shake_turn(game, lv, i);
  if (pl.cr_hab[i] === HAB_CALM) calm_beat(game, lv, i, beat);
}

// Clear air is weather only: no rain and no fog; a cave has neither.
export function habit_air_clear(game, lv) {
  if (lv.ground === GROUND_CAVE) return 1;
  return !weather_rain(game.weather, game.cell % MAP_W) && !weather_in_bank(game.weather, game.acts, game.cell) ? 1 : 0;
}

// Is the habit that plays lost: she is gone, her ease is 2 or more, (the calm habit) the one she is calming is startled or gone, or (the
// slats to the sun) the air is no longer clear.
function habit_is_lost(game, lv, i) {
  const pl = game_here(game);
  if (pl.cr_gone[i] !== 0 || habit_ease(game, i) >= 2) return 1;
  if (habit_row(pl.cr_sp[i], pl.cr_hab[i]) === ROW_SUN) return habit_air_clear(game, lv) === 1 ? 0 : 1;
  return pl.cr_hab[i] === HAB_CALM && habit_own(pl.cr_sp[i]) === 0 ? calm_lost(game, i) : 0;
}

// The habit that plays is lost: said when she is in sight, and over. Returns 0 (the habit has no action).
export function habit_cut(game, i) {
  const pl = game_here(game);
  if (visible(game, pl, i)) game_note_add(game, { kind: MSG_HAB_LOST, first: 0, second: 0, pri: PRI_LOST, age: 0 });
  habit_end(game, i, DAY_LOST);
  return 0;
}

// She is playing: lost when habit_is_lost; else one more action, and after the tell the beats (one turns her,
// each is said in sight); after the fourth it has played.
// Returns 1 while the habit has her action.
export function habit_play(game, lv, i) {
  const pl = game_here(game);
  if (habit_is_lost(game, lv, i) === 1) return habit_cut(game, i);
  game_cr_hab_step(game, i);
  const beats = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  if (beats >= BEATS) {
    habit_end(game, i, DAY_PLAYED);
    return 0;
  }
  if (beats < 0) return 1;
  habit_turn(game, lv, i, beats);
  if (visible(game, pl, i) === 1) {
    const row = habit_row(pl.cr_sp[i], pl.cr_hab[i]);
    game_note_add(game, { kind: MSG_HAB_BEAT, first: Math.min(BEATS - 1, beats), second: row, pri: PRI_BEAT, age: 0 });
  }
  return 1;
}

// Nothing starts while she is gone, her ease is 2 or more, or she is fleeing, alert, approaching or watching.
function habit_may_start(game, i) {
  const st = game_here(game).cr_st[i];
  if (game_here(game).cr_gone[i] !== 0 || habit_ease(game, i) >= 2) return 0;
  return st === ST_FLEE || st === ST_ALERT || st === ST_APPROACH || st === ST_WATCH ? 0 : 1;
}

// The tell's note says what is still to learn in its first three bits and who told above them (her id + 1), for the words' first name.
const TELL_WHO_SHIFT = 3;

// The habit that is due starts: she holds still on the count 0 with her tell, which lifts the veil on the line between them when it is
// seen so (priority 4), else is said when she is in sight (priority 2).
// A shake starts at the count the rain's end gives it (shake_start_count), a sleep at 0.
export function habit_start(game, lv, i, hab) {
  const pl = game_here(game);
  game_told_put(game, pl.cr_id[i], 0);   // an old mark must not make the line hers when this habit has no tell line
  game_cr_hab_start(game, i, hab, hab === HAB_SHAKE ? shake_start_count(game, i) : 0, habit_tell(pl.cr_wary[i], pl.cr_drive[i]));
  const told = tell_seen(game, lv, i);
  if (told === 0 && visible(game, pl, i) === 0) return;
  const first = habit_missing(game, pl.cr_id[i], hab) | ((pl.cr_id[i] + 1) << TELL_WHO_SHIFT);
  game_note_add(game, { kind: MSG_HAB_TELL, first, second: habit_row(pl.cr_sp[i], hab), pri: told === 1 ? PRI_TOLD : PRI_TELL, age: 0 });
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

// Is a Rupar's slats to the sun due now (rt is the part of day): at her sunning spot, idle and not hiding, at midday, in clear air.
function sun_due(game, level, i, rt, world) {
  const place = game_here(game);
  const idle = place.cr_st[i] === ST_IDLE && place.cr_hide[i] === 0;
  return rt === RT_MIDDAY && idle && sun_at(place, i) && world.raining === 0 && habit_air_clear(game, level) === 1
    && sites_rupar_sun_own(level) === 1 ? 1 : 0;
}

// The action of a Rupar's slats to the sun (sun_tick): at midday, lying at her sunning spot in clear air, idle, once a day. While it
// plays his step, his Call and a strike still reach her: a fright, or rain or fog coming, takes her out of it and it is lost.
// Returns 1 when her action is taken. `world` is the creatures' view of the action (rules/notice.mjs).
export function creature_sun(game, level, i, rt, world) {
  const place = game_here(game);
  const playing = place.cr_hab[i] !== HAB_NONE ? 1 : 0;
  if (playing === 1 && (notice_tick(game, level, i, world, rt) === 1 || place.cr_st[i] !== ST_HAB)) {
    habit_cut(game, i);
    return 1;
  }
  return sun_tick(game, level, i, sun_due(game, level, i, rt, world)) !== SUN_NOT || playing === 1 ? 1 : 0;
}
