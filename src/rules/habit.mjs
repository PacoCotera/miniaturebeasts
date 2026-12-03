// A named Loika's sleep habit (the reference's index.html habitDue :2112-2124 and habitTick :2130-2155, tellSeen :1461-1464,
// src/logic/habits.mjs tellOf). At dusk or night, standing at her bed (within 1 of the
// tile her routine has her at, and that part's haunt her bed), she curls up to sleep: after her tell she plays four beats, each said
// when she is in sight, and then the day's record says "played". Gone, or her
// ease at 2 or more, while it plays: the record says "lost". Her tell, when she is named and within ten tiles, lifts the veil on the
// line from him to her.
// Writes only through state/ (game_cr_hab_*, game_cr_face, game_note_add, night_sleep_set, game_seen_lift through rules/seen.mjs). Not
// here: the calm habit and the shake habit (HAB_BUILT in data/habit.mjs), her ease.
import {
  HAB_NONE, HAB_SLEEP, BEATS, TELL_BASE, TELL_WARY_PLUS, TELL_WARY_AT, TELL_DRIVE_PLUS, TELL_DRIVE_UNDER, TELL_RANGE,
  DAY_PLAYED, DAY_LOST, GOT_COAT, GOT_FACE, GOT_PLACE, WANT_COAT, WANT_FACE, WANT_PLACE, WANT_KNOWN, PRI_TOLD, PRI_TELL, PRI_LOST, PRI_BEAT,
} from '../data/habit.mjs';
import { SLOT_BED, SLOT_N, NO_SITE, TILE_KEY, ST_FLEE, ST_ALERT, ST_APPROACH, ST_WATCH } from '../data/creatures.mjs';
import { PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { MSG_HAB_TELL, MSG_HAB_BEAT, MSG_HAB_LOST } from '../data/codes.mjs';
import { game_here, game_note_add } from '../state/game.mjs';
import { night_sleep_set, night_rec, day_part, night_is_named } from '../state/night.mjs';
import { cheb } from './cheb.mjs';
import { doings_new, haunts_slot } from './haunts.mjs';
import { sight_has } from './sight.mjs';
import { seen_line_lift } from './seen.mjs';
import { game_cr_face } from '../state/creature-turn.mjs';
import { game_cr_hab_start, game_cr_hab_step, game_cr_hab_end } from '../state/creature-routine.mjs';

const DOINGS = doings_new();

// Her ease: how well she has heard him (0 settled, 1 stirred, 2 or more heard), the record's own (rules/ease.mjs writes it).
export function habit_ease(g, i) {
  return game_here(g).cr_ease[i];
}

// Is she a sleeper at her bed (the reference's sleeperOf over isSleeper :1809 habits.mjs): at dusk or night, within 1 of the tile her
// routine has her at for `rt` and that part's haunt her bed, her sleep recorded today
// (played, lost or missed), no habit playing, not gone, her ease 1 at most. A sleeper's first heard step only stirs her.
export function habit_asleep(g, i, rt, turned) {
  const pl = game_here(g);
  if (sleep_part(g, turned) === 0 || pl.cr_hide[i] !== 0 || g.night.sleep[pl.cr_id[i]] === 0) return 0;
  if (pl.cr_hab[i] !== HAB_NONE || pl.cr_gone[i] !== 0 || pl.cr_ease[i] > 1) return 0;
  return habit_at_bed(g, i, rt);
}

// How many actions her tell lasts: 2, one more when she is wary (a half or more), one more when she is steady (drive under 1). In whole
// percent, as the doings are.
export function habit_tell(wary, drive) {
  return TELL_BASE + (wary >= TELL_WARY_AT ? TELL_WARY_PLUS : 0) + (drive < TELL_DRIVE_UNDER ? TELL_DRIVE_PLUS : 0);
}

// What her sleep card still asks of her (WANT_*): her coat, then her face, then where she goes; WANT_KNOWN when she has given all three
// (the reference's wantOf over her sleep record's `got`).
export function habit_want(g, id) {
  const got = night_rec(g.night, id, HAB_SLEEP);
  if ((got & GOT_COAT) === 0) return WANT_COAT;
  if ((got & GOT_FACE) === 0) return WANT_FACE;
  if ((got & GOT_PLACE) === 0) return WANT_PLACE;
  return WANT_KNOWN;
}

// In sight and on the screen, and not gone (the reference's hbVisible).
function visible(g, pl, i) {
  return pl.cr_gone[i] === 0 && sight_has(g, pl.cr_x[i], pl.cr_y[i]) === 1 ? 1 : 0;
}

// Is the clock's part dusk or night? A press that turned the day is in the night that ends.
function sleep_part(g, turned) {
  if (turned) return 1;
  const part = day_part(g.spent);
  return part === PART_DUSK || part === PART_NIGHT ? 1 : 0;
}

// The habit that is due for her now, or HAB_NONE (the reference's habitDue). rt is the routine part she is read at.
// Sleep: not in a cave, not recorded today, the clock at dusk or night, she within 1 of the tile her routine has her at for this part,
// and that part's haunt her bed.
export function habit_due(g, lv, i, rt, turned) {
  if (lv.ground === GROUND_CAVE) return HAB_NONE;
  // Shake (after rain, her nose lifts before the rain stops) is not built: it needs the rain's end read for a Loika (rainEndsIn) and
  // her wetness, which the rewrite does not keep; its row of HAB_BUILT is 0.
  // Calm (a wary one has come near her) is not built: it needs the other creatures' visitors and their states (c.visitor), which the
  // rewrite does not keep; its row of HAB_BUILT is 0.
  const id = game_here(g).cr_id[i];
  if (g.night.sleep[id] !== 0 || !sleep_part(g, turned)) return HAB_NONE;
  return habit_at_bed(g, i, rt) === 1 ? HAB_SLEEP : HAB_NONE;
}

// Is she at her bed: within 1 of the tile her routine has her at for the part `rt`, and that part's haunt her bed
// (the reference's atBedNow)?
function habit_at_bed(g, i, rt) {
  const pl = game_here(g);
  const t = pl.cr_go_part[i] === rt ? pl.cr_go_tile[i] : -1;
  if (t < 0 || cheb(pl.cr_x[i], pl.cr_y[i], t % TILE_KEY, (t / TILE_KEY) | 0) > 1) return 0;
  DOINGS.wary = pl.cr_wary[i];
  DOINGS.drive = pl.cr_drive[i];
  DOINGS.late = pl.cr_late[i];
  return pl.cr_hs[i * SLOT_N + SLOT_BED] !== NO_SITE && haunts_slot(DOINGS, rt) === SLOT_BED ? 1 : 0;
}

// His tell seen (the reference's tellSeen): in a place that is not a cave, she not hidden, named, no more than ten tiles away by the
// larger of the two distances: the tiles on the line from him to her are lifted.
function tell_seen(g, lv, i) {
  const pl = game_here(g);
  if (lv.ground === GROUND_CAVE || pl.cr_hide[i] !== 0 || night_is_named(g.night, pl.cr_id[i]) === 0) return 0;
  if (cheb(pl.cr_x[i], pl.cr_y[i], g.x, g.y) > TELL_RANGE) return 0;
  seen_line_lift(g, g.x, g.y, pl.cr_x[i], pl.cr_y[i]);
  return 1;
}

function habit_end(g, i, state) {
  const pl = game_here(g);
  night_sleep_set(g.night, pl.cr_id[i], state);
  game_cr_hab_end(g, i);
}

// She is playing: lost when she is gone or her ease is 2 or more; else one more action, and after the tell the beats (the first turns
// her round, each is said in sight); after the fourth it has played.
// Returns 1 while the habit has her action.
function habit_play(g, i) {
  const pl = game_here(g);
  if (pl.cr_gone[i] !== 0 || habit_ease(g, i) >= 2) {
    habit_end(g, i, DAY_LOST);
    if (visible(g, pl, i)) game_note_add(g, MSG_HAB_LOST, 0, 0, PRI_LOST, 0);
    return 0;
  }
  game_cr_hab_step(g, i);
  const b = pl.cr_hab_n[i] - pl.cr_hab_tell[i];
  if (b >= BEATS) {
    habit_end(g, i, DAY_PLAYED);
    return 0;
  }
  if (b < 0) return 1;
  if (b === 0) game_cr_face(g, i, -pl.cr_face[i]);   // the small circle
  if (visible(g, pl, i)) game_note_add(g, MSG_HAB_BEAT, Math.min(BEATS - 1, b), 0, PRI_BEAT, 0);
  return 1;
}

// Nothing starts while she is gone, her ease is 2 or more, or she is fleeing, alert, approaching or watching.
function habit_may_start(g, i) {
  const st = game_here(g).cr_st[i];
  if (game_here(g).cr_gone[i] !== 0 || habit_ease(g, i) >= 2) return 0;
  return st === ST_FLEE || st === ST_ALERT || st === ST_APPROACH || st === ST_WATCH ? 0 : 1;
}

// The habit that is due starts: she holds still on the count 0 with her tell, which lifts the veil on the line between them when it is
// seen so (priority 4), else is said when she is in sight (priority 2).
function habit_start(g, lv, i) {
  const pl = game_here(g);
  game_cr_hab_start(g, i, HAB_SLEEP, 0, habit_tell(pl.cr_wary[i], pl.cr_drive[i]));
  const told = tell_seen(g, lv, i);
  if (told === 1 || visible(g, pl, i) === 1)
    game_note_add(g, MSG_HAB_TELL, habit_want(g, pl.cr_id[i]), 0, told === 1 ? PRI_TOLD : PRI_TELL, 0);
}

// One action of her habit (the reference's habitTick, called after her ease): returns 1 when the habit has her action (she does not
// walk her routine), else 0.
export function habit_tick(g, lv, i, rt, turned) {
  if (game_here(g).cr_hab[i] !== HAB_NONE) return habit_play(g, i);
  if (habit_may_start(g, i) === 0 || habit_due(g, lv, i, rt, turned) === HAB_NONE) return 0;
  habit_start(g, lv, i);
  return 1;
}
