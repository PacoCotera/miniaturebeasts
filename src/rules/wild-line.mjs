// What the bottom line says under the named Loika in sight, as plain numbers (the reference's wildCtx, hearLineOf and, for the one he
// faces, nameKind's diet and hint words, index.html f901589). Gathered into the status record's fields: her stage word, whether the step
// in front would be heard creeping and walking, how long she lets him stay, and, when she stands in front of him, the codes of the diet
// and haunt words. ui/lines-wild.mjs makes the words from them. Reads the game and the place; writes only the record it is handed.
import { EASE_UP, EASE_GONE, EASE_WORD_ASLEEP, EASE_WORD_FED, GAIT_CREEP, GAIT_WALK } from '../data/ease.mjs';
import { HAB_SLEEP, WANT_KNOWN } from '../data/habit.mjs';
import { DIET_UNKNOWN, HINT_NONE, TAG_NONE, TAG_DATA, TAG_FULL } from '../data/diet.mjs';
import { ST_HIDDEN, MOMENT_ACT_SETTLE } from '../data/creatures.mjs';
import { SP_FLAGS, SP_SETTLE, SPF_EATS, SETTLE_NONE } from '../data/species.mjs';
import { CAP, MAT_D } from '../data/hold.mjs';
import { moment_acts_of } from '../state/moment.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { dock_known_has } from '../state/dock.mjs';
import { night_fed_of } from '../state/night.mjs';
import { grid_holds } from '../state/grid.mjs';
import { level_walks } from '../state/level.mjs';
import { ease_env_fill, ease_heard, ease_carry, ease_hidden, ease_part, ease_stay_left, ease_ear_new, ease_ear_of } from './ease.mjs';
import { habit_asleep, habit_want } from './habit.mjs';
import { creatures_rt_part } from './night.mjs';
import { creature_of } from './night.mjs';
import { front_new, front_at, FRONT_NONE } from './front.mjs';
import { diet_code } from './diet.mjs';
import { hint_code } from './hint.mjs';

const front = front_new();
const tile = { x: 0, y: 0 };
const EAR = ease_ear_new();   // the one who hears: hear_fill

// The fields this rule fills in the status record. The record keeps them between presses; wild_line_new makes them once.
// `hud` is not filled here: 1 while the top bar's art is drawn (the reference's HUD.ok; the game as played), 0 for the parity check, whose
// reference was recorded without the art. It only chooses which of the reference's two lists the ui makes (ui/lines-wild.mjs).
export function wild_line_new() {
  return {
    hud: 1, faced: 0, kind: 0, ear: 0, hear: 0, hear_c: 0, hear_w: 0, stay: -1,
    ring: 0,   // how far a step of his gait carries to her where he stands, in tiles: the carry ring's radius, 0 when no ring is drawn
    card: -1, curled: 0,   // card: what a sleeper's card still asks (a data/habit.mjs WANT_ code), -1 when she is not one or knows all
    cf: 0, cf_tag: TAG_NONE, cf_id: -1,   // cf: 1 while a creature that is not the named one stands in front (diet_* are its kind's
    // words); cf_id: her id
    diet_short: DIET_UNKNOWN, diet_long: DIET_UNKNOWN, hint: HINT_NONE,
  };
}

// Her stage word (a data/ease.mjs EASE_WORD_ code): a curled or settling sleeper is "asleep", one he has fed today "fed", while she is
// grazing; else her ease. A bolted one reads "ears up": the bar never says "gone" of one he can see.
function ear_word(game, pl, i) {
  const ease = pl.cr_ease[i];
  if (ease >= EASE_GONE) return EASE_UP;
  if (ease > 0) return ease;
  if (habit_asleep(game, i, creatures_rt_part(game.spent, 1), 0) === 1 || pl.cr_hab[i] === HAB_SLEEP) return EASE_WORD_ASLEEP;
  return night_fed_of(game.night, pl.cr_id[i]) === 1 ? EASE_WORD_FED : ease;
}

// A sleeper at her bed adds her sleep card's line to the forms (the reference's habCardNext for a sleeper, :2111: only the sleep
// card, and only while something is still to learn). `curled` is the reference's curledNow: she lies curled with her ease 0,
// so the forms leave her stage word out and the card line says she sleeps. A Loika who is not a sleeper adds none: the shake
// and calm cards are not built here.
function card_fill(out, game, pl, i) {
  out.card = -1;
  out.curled = 0;
  if (habit_asleep(game, i, creatures_rt_part(game.spent, 1), 0) === 0) return;
  const want = habit_want(game, pl.cr_id[i], HAB_SLEEP);
  out.card = want < WANT_KNOWN ? want : -1;
  out.curled = pl.cr_ease[i] < 1 ? 1 : 0;
}

// The tile whose step the hearing words speak of: the tile in front when he could step onto it (in the place, walkable, nothing on
// it), else the one he stands on.
function step_tile(game, lv, out) {
  const x = game.x + DIR_DX[game.facing];
  const y = game.y + DIR_DY[game.facing];
  out.x = game.x;
  out.y = game.y;
  if (!grid_holds(lv.grid, x, y) || level_walks(lv, y * lv.grid.width + x) === 0) return;
  front_at(game, lv, x, y, front);
  if (front.kind === FRONT_NONE) { out.x = x; out.y = y; }
}

// Would the step in front be heard creeping and walking, and the stay (a fed Loika runs none: the reference's fedToday). A
// bolted one has no hearing words.
function hear_fill(out, game, lv, i) {
  const pl = game_here(game);
  out.hear = pl.cr_ease[i] < EASE_GONE ? 1 : 0;
  out.stay = -1;
  out.ring = 0;
  if (out.hear === 0) return;
  step_tile(game, lv, tile);
  ease_env_fill(game, lv, ease_part(game, 0));
  ease_ear_of(EAR, pl, i);
  out.ring = ease_carry(EAR, game.x, game.y, game.gait);
  out.hear_c = ease_heard(EAR, tile.x, tile.y, GAIT_CREEP);
  out.hear_w = ease_heard(EAR, tile.x, tile.y, GAIT_WALK);
  if (night_fed_of(game.night, pl.cr_id[i]) === 0 && ease_hidden(game.x, game.y) === 0) out.stay = ease_stay_left(game, i, game.x, game.y);
}

// She stands on the tile he faces: her kind, its diet words (when the Station has identified it) and the haunt hint she gives at this
// part of day. The act tag is not made: a Loika eats, and an eating kind pays no Data (the reference's actTag is empty for her).
function faced_fill(out, game, lv, i) {
  const sp = game_here(game).cr_sp[i];
  const known = dock_known_has(game.dock, sp);
  out.kind = sp;
  out.hint = hint_code(game, lv, i);
  out.diet_short = diet_code(known, sp, 0);
  out.diet_long = diet_code(known, sp, 1);
}

// The creature on the tile he faces that is not the named Loika the line already speaks of, as the reference's `dietLine` and `actTag`
// ctx for any creature in front: its kind's diet words, and the Data its settle would pay (only a known kind that settles and has not
// yet: a kind that eats pays none, walkthrough p-2a). Fills `cf` (1 when there is one), the diet codes and the tag.
function creature_front_fill(out, game) {
  const pl = game_here(game);
  const x = game.x + DIR_DX[game.facing];
  const y = game.y + DIR_DY[game.facing];
  out.cf = 0;
  for (let i = 0; i < pl.cr_n; i++) {
    if (pl.cr_x[i] !== x || pl.cr_y[i] !== y || pl.cr_st[i] === ST_HIDDEN) continue;
    const sp = pl.cr_sp[i];
    const known = dock_known_has(game.dock, sp);
    out.cf = 1;
    out.cf_id = pl.cr_id[i];
    out.kind = sp;
    out.diet_short = diet_code(known, sp, 0);
    out.diet_long = diet_code(known, sp, 1);
    const settled = (moment_acts_of(game.moment, pl.cr_id[i]) & MOMENT_ACT_SETTLE) !== 0;
    const pays = known && (SP_FLAGS[sp] & SPF_EATS) === 0 && SP_SETTLE[sp] !== SETTLE_NONE && !settled;
    out.cf_tag = !pays ? TAG_NONE : game.hold.mat[MAT_D] < CAP ? TAG_DATA : TAG_FULL;
    return;
  }
}

// Fills the record for the named Loika `id` the screen names (rules/her-screen.mjs), or clears it for -1.
export function wild_line_fill(out, game, lv, id) {
  const i = id >= 0 ? creature_of(game, id) : -1;
  out.faced = 0;
  out.hear = 0;
  out.stay = -1;
  out.ring = 0;
  out.hint = HINT_NONE;
  out.card = -1;
  out.curled = 0;
  out.cf = 0;
  if (i >= 0) {
    const pl = game_here(game);
    out.ear = ear_word(game, pl, i);
    out.faced = pl.cr_x[i] === game.x + DIR_DX[game.facing] && pl.cr_y[i] === game.y + DIR_DY[game.facing] ? 1 : 0;
    hear_fill(out, game, lv, i);
    card_fill(out, game, pl, i);
    if (out.faced === 1) faced_fill(out, game, lv, i);
  }
  if (out.faced === 0) creature_front_fill(out, game);
}
