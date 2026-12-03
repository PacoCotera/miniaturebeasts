// What the bottom line says under the named Loika in sight, as plain numbers (the reference's wildCtx, hearLineOf and, for the one he
// faces, nameKind's diet and hint words, index.html f901589). Gathered into the status record's fields: her stage word, whether the step
// in front would be heard creeping and walking, how long she lets him stay, and, when she stands in front of him, the codes of the diet
// and haunt words. ui/lines-wild.mjs makes the words from them. Reads the game and the place; writes only the record it is handed.
import { EASE_UP, EASE_GONE, EASE_WORD_ASLEEP, EASE_WORD_FED, GAIT_CREEP, GAIT_WALK } from '../data/ease.mjs';
import { HAB_SLEEP } from '../data/habit.mjs';
import { SP_LOIKA } from '../data/hold.mjs';
import { DIET_UNKNOWN, HINT_NONE } from '../data/diet.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { game_here } from '../state/game.mjs';
import { dock_known_has } from '../state/dock.mjs';
import { level_walks } from '../state/level.mjs';
import { ease_env_fill, ease_heard, ease_part, ease_stay_left, ease_wary_row } from './ease.mjs';
import { habit_asleep } from './habit.mjs';
import { creatures_rt_part } from './creatures.mjs';
import { creature_of } from './night.mjs';
import { front_new, front_at, FRONT_NONE } from './front.mjs';
import { diet_code } from './diet.mjs';
import { hint_code } from './hint.mjs';

const front = front_new();
const tile = { x: 0, y: 0 };

// The fields this rule fills in the status record. The record keeps them between presses; wild_line_new makes them once.
// `hud` is not filled here: 1 while the top bar's art is drawn (the reference's HUD.ok; the game as played), 0 for the parity check, whose
// reference was recorded without the art. It only chooses which of the reference's two lists the ui makes (ui/lines-wild.mjs).
export function wild_line_new() {
  return {
    hud: 1, faced: 0, ear: 0, hear: 0, hear_c: 0, hear_w: 0, stay: -1,
    diet_short: DIET_UNKNOWN, diet_long: DIET_UNKNOWN, hint: HINT_NONE,
  };
}

// Her stage word (a data/ease.mjs EASE_WORD_ code): a curled or settling sleeper is "asleep", one he has fed today "fed", while she is
// grazing; else her ease. A bolted one reads "ears up": the bar never says "gone" of one he can see.
function ear_word(g, pl, i) {
  const ease = pl.cr_ease[i];
  if (ease >= EASE_GONE) return EASE_UP;
  if (ease > 0) return ease;
  if (habit_asleep(g, i, creatures_rt_part(g.spent, 1), 0) === 1 || pl.cr_hab[i] === HAB_SLEEP) return EASE_WORD_ASLEEP;
  return g.night.fed[pl.cr_id[i]] === 1 ? EASE_WORD_FED : ease;
}

// The tile whose step the hearing words speak of: the tile in front when he could step onto it (in the place, walkable, nothing on
// it), else the one he stands on.
function step_tile(g, lv, out) {
  const x = g.x + DIR_DX[g.facing];
  const y = g.y + DIR_DY[g.facing];
  out.x = g.x;
  out.y = g.y;
  if (x < 0 || y < 0 || x >= lv.grid.w || y >= lv.grid.h || level_walks(lv, y * lv.grid.w + x) === 0) return;
  front_at(g, lv, x, y, front);
  if (front.kind === FRONT_NONE) { out.x = x; out.y = y; }
}

// Would the step in front be heard creeping and walking, and the stay (a fed Loika runs none: the reference's fedToday). A bolted one
// has no hearing words.
function hear_fill(out, g, lv, i) {
  const pl = game_here(g);
  out.hear = pl.cr_ease[i] < EASE_GONE ? 1 : 0;
  out.stay = -1;
  if (out.hear === 0) return;
  step_tile(g, lv, tile);
  ease_env_fill(g, lv, ease_part(g, 0));
  const wary = ease_wary_row(pl.cr_wary[i]);
  out.hear_c = ease_heard(pl.cr_x[i], pl.cr_y[i], tile.x, tile.y, GAIT_CREEP, wary);
  out.hear_w = ease_heard(pl.cr_x[i], pl.cr_y[i], tile.x, tile.y, GAIT_WALK, wary);
  if (g.night.fed[pl.cr_id[i]] === 0) out.stay = ease_stay_left(g, i, g.x, g.y);
}

// She stands on the tile he faces: the diet words of her kind (when the Station has identified it) and the haunt hint she gives at this
// part of day. The act tag is not made: a Loika eats, and an eating kind pays no Data (the reference's actTag is empty for her).
function faced_fill(out, g, lv, i) {
  out.hint = hint_code(g, lv, i);
  const known = dock_known_has(g.dock, SP_LOIKA);
  out.diet_short = diet_code(known, SP_LOIKA, 0);
  out.diet_long = diet_code(known, SP_LOIKA, 1);
}

// Fills the record for the named Loika `id` the screen names (rules/her-screen.mjs), or clears it for -1.
export function wild_line_fill(out, g, lv, id) {
  const i = id >= 0 ? creature_of(g, id) : -1;
  out.faced = 0;
  out.hear = 0;
  out.stay = -1;
  out.hint = HINT_NONE;
  if (i < 0) return;
  const pl = game_here(g);
  out.ear = ear_word(g, pl, i);
  out.faced = pl.cr_x[i] === g.x + DIR_DX[g.facing] && pl.cr_y[i] === g.y + DIR_DY[g.facing] ? 1 : 0;
  hear_fill(out, g, lv, i);
  if (out.faced === 1) faced_fill(out, g, lv, i);
}
