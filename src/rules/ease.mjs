// A wild Loika's ease and hearing (the reference's logic/ease.mjs and index.html easeLoika :2003-2026, easeEnvOf :1996-2002; the bolt's end
// is hauntStep's :2320-2326 and backToRoutine :2319).
// Her ease is 0 grazing, 1 ears up, 2 watching, 3 bolted. Each action that spends light she hears his step by the carry table (how far a
// step carries, in tiles: the gait, the ground it lands on, the wind,
// rain, fog and her wariness) when the step is in her ring with sight unblocked; keeping within 2 tiles runs her stay down; a first heard
// step is watching, a second is a bolt; quiet actions lower her
// ease again. Writes only through state/ (game_cr_ease_*, game_cr_bolt*, game_cr_back).
// Not here, later steps': her alert, watching and fleeing states and the bolt's walk to her next haunt (the ways), and the words (ui/).
import {
  CARRY_GAIT, CARRY_GROUND, CARRY_WIND, CARRY_RAIN, CARRY_FOG, CARRY_MIN, CARRY_HEEL,
  GROUND_PLAIN, GROUND_COVER, GROUND_OPEN, WROW_DOWN, WROW_ACROSS, WROW_UP,
  WARY_HIGH, WARY_LOW, STAY, STAY_NEAR, QUIET_UP, QUIET_WATCH, GAIT_CREEP, GAIT_WALK, HEARD, HEARD_NOT, HEARD_NO_STAY,
  EASE_GRAZE, EASE_UP, EASE_WATCH, EASE_GONE, EASE_EV_NONE, EASE_EV_HEARD, EASE_EV_GONE, EASE_EV_SETTLED, EASE_EV_STIRRED, EASE_EV_CALMED,
  EASE_SAY_HEARD, EASE_SAY_STAYED, EASE_SAY_GONE, EASE_SAY_STIRRED, EASE_SAY_SETTLED, EASE_SAY_CALMED, EASE_SAY_CALMED_FIRST,
  GONE_SAFE, GONE_REST, GONE_NONE, GONE_NIGHT_AT, GONE_NIGHT_MAX,
} from '../data/ease.mjs';
import { FAM_TREES, FAM_ROCKS, ST_EAT } from '../data/creatures.mjs';
import { PART_NIGHT } from '../data/day.mjs';
import { EV_HEARD } from '../data/codes.mjs';
import {
  PLACE_MAX_W, PLACE_MAX_H, T_SAND, T_ROCK, T_TRUNK, T_CLIFF, T_CWALL, T_FACE, T_LIP, T_WADE, T_SCREE,
} from '../data/walk.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { weather_rain, weather_in_bank } from '../state/weather.mjs';
import { game_here, game_emit } from '../state/game.mjs';
import { gone_key, day_part, night_is_routine, night_fed_of } from '../state/night.mjs';
import { wind_at } from './wind.mjs';
import { partner_heel, partner_calms, partner_in_reeds } from '../state/partner-lights.mjs';
import { cheb } from './cheb.mjs';
import { cover_at, hiding_at } from '../state/sites.mjs';
import { once_spend, once_has } from '../state/once.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_PARTNER } from '../data/probe-tiles.mjs';
import { ONCE_CALM } from '../data/partner.mjs';
import { game_cr_ease_set, game_cr_crowd_set, game_cr_bolt, game_cr_bolt_rest, game_cr_back } from '../state/creature-routine.mjs';

// The place as the carry reads it, made once an action: the tiles, what a prop makes of each (MARK_COVER, MARK_BLOCK), the wind, the rain,
// the fog, whether her partner walks at his heel and whether she hides him. A view over the place, never part of it.
const MARK_BLOCK = 2;
const ENV = {
  lv: null, width: 0, height: 0, tiles: null, mark: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H), wind: -1, rain: 0, fog: 0, heel: 0, hides: 0,
};

// The props of the place, marked on the cleared marks: a tree and a boulder block sight.
function env_marks(cw) {
  for (let prop = 0; prop < cw.prop_n; prop++) {
    const at = cw.prop_y[prop] * ENV.width + cw.prop_x[prop];
    const fam = cw.prop_fam[prop];
    if (fam === FAM_TREES || fam === FAM_ROCKS) ENV.mark[at] |= MARK_BLOCK;
  }
}

// `rt_part`: the part of day the clock is in (the wind is steady through a part). A cave has no props, wind, rain or fog.
export function ease_env_fill(game, lv, rt_part) {
  ENV.heel = partner_heel(game);
  ENV.hides = partner_in_reeds(game, lv);
  if (game_here(game).cr_n === 0) {   // nobody to hear: and no tile of the view to read
    ENV.lv = null;
    ENV.width = 0;
    ENV.height = 0;
    return;
  }
  const out = lv.ground === GROUND_CAVE ? 0 : 1;
  ENV.lv = lv;
  ENV.width = lv.grid.width;
  ENV.height = lv.grid.height;
  ENV.tiles = lv.grid.tiles;
  ENV.mark.fill(0);
  ENV.wind = -1;
  if (lv.cw && out === 1) {
    env_marks(lv.cw);
    ENV.wind = wind_at(lv.cw.seed, game.cell, rt_part);
  }
  ENV.rain = out === 1 && weather_rain(game.weather, game.cell % MAP_W) ? 1 : 0;
  ENV.fog = out === 1 && weather_in_bank(game.weather, game.acts, game.cell) !== 0 ? 1 : 0;
}

// 1 when the place is under a fog bank, as ease_env_fill left it this action (the creatures that notice by their kind's range read it too).
export function ease_in_fog() {
  return ENV.fog;
}

function tile_at(x, y) {
  return x < 0 || y < 0 || x >= ENV.width || y >= ENV.height ? -1 : ENV.tiles[y * ENV.width + x];
}

// Does a prop or a raised edge stop sight on tile (x, y)? A rock, trunk, cliff, cave wall, cliff face and lip do; so does off the place.
function blocks(x, y) {
  const tile = tile_at(x, y);
  if (tile < 0) return 1;
  if (tile === T_ROCK || tile === T_TRUNK || tile === T_CLIFF || tile === T_CWALL || tile === T_FACE || tile === T_LIP) return 1;
  return (ENV.mark[y * ENV.width + x] & MARK_BLOCK) !== 0 ? 1 : 0;
}

// The ground under a step: tall grass, reeds and a prop of grass or reeds are cover; sand, scree and a wade are open.
function ground_at(x, y) {
  const tile = tile_at(x, y);
  if (tile >= 0 && cover_at(ENV.lv, x, y) === 1) return GROUND_COVER;
  return tile === T_SAND || tile === T_SCREE || tile === T_WADE ? GROUND_OPEN : GROUND_PLAIN;
}

// 1 when the tile (x, y) is cover (tall grass, reeds, a prop of either), as ease_env_fill left the place this action.
export function ease_cover_at(x, y) {
  return ground_at(x, y) === GROUND_COVER ? 1 : 0;
}

// Is he hidden on tile (x, y): a grown Wickle walks at his heel, and he and she stand in reeds (hiding_at, not the carry's cover). The one
// question every reading of what would be
// heard asks (the carry, the hearing, the notice range, the stay), as ease_env_fill left the place this action.
export function ease_hidden(x, y) {
  return ENV.hides === 1 && tile_at(x, y) >= 0 && hiding_at(ENV.lv, x, y) === 1 ? 1 : 0;   // partner_hidden, on the place the carry reads
}

// Her wariness (whole percent) as its row of the carry table: -1 calm, 0 steady, 1 wary (the reference's wariness1).
export function ease_wary_row(wary) {
  return wary >= WARY_HIGH ? 1 : wary < WARY_LOW ? -1 : 0;
}

// The wind's row for a step at (x, y) heard by the ear: down, across or up (the reference's windRow; the wind blows toward north 0,
// east 1, south 2, west 3, and the compare is made on whole numbers: cos > 1/2).
function wind_row(ear, x, y) {
  const vx = x - ear.x;
  const vy = y - ear.y;
  const m2 = vx * vx + vy * vy;
  if (ENV.wind < 0 || m2 === 0) return WROW_ACROSS;
  const dot = ENV.wind === 0 ? -vy : ENV.wind === 1 ? vx : ENV.wind === 2 ? vy : -vx;
  if (4 * dot * dot <= m2) return WROW_ACROSS;
  return dot > 0 ? WROW_DOWN : WROW_UP;
}

// The one who hears: her tile and her wary row (ease_wary_row), the record the carry and the hearing are asked of.
export function ease_ear_new() {
  return { x: 0, y: 0, wary: 0 };
}

// The ear of creature `i` of the place.
export function ease_ear_of(ear, place, i) {
  ear.x = place.cr_x[i];
  ear.y = place.cr_y[i];
  ear.wary = ease_wary_row(place.cr_wary[i]);
}

const EAR = ease_ear_new();

// What a step at (x, y) carries to the ear, in tiles (never under CARRY_MIN; none while he is hidden there).
export function ease_carry(ear, x, y, gait) {
  if (ease_hidden(x, y) === 1) return 0;
  const steps = CARRY_GAIT[gait] + CARRY_GROUND[ground_at(x, y)] + CARRY_WIND[wind_row(ear, x, y)];
  const weather = (ENV.rain === 1 ? CARRY_RAIN : 0) + (ENV.fog === 1 ? CARRY_FOG : 0);
  return Math.max(CARRY_MIN, steps + weather + ear.wary + ENV.heel * CARRY_HEEL);
}

// A straight line between two tiles' centres is blocked by a prop or a raised edge on a tile between them (never the two ends). The tile on
// the line is the nearest whole one (halves up).
export function ease_los(ax, ay, bx, by) {
  const span = cheb(ax, ay, bx, by);
  for (let i = 1; i < span; i++) {
    const x = Math.floor((2 * (ax * (span - i) + bx * i) + span) / (2 * span));
    const y = Math.floor((2 * (ay * (span - i) + by * i) + span) / (2 * span));
    if (blocks(x, y) === 1) return 0;
  }
  return 1;
}

// Does the ear hear a step at (x, y)? Round, like the drawn carry ring: within the carry's radius from the tile's centre, and in sight.
export function ease_heard(ear, x, y, gait) {
  if (ease_hidden(x, y) === 1) return 0;
  const carry = ease_carry(ear, x, y, gait);
  const dx = x - ear.x;
  const dy = y - ear.y;
  return dx * dx + dy * dy <= carry * carry && ease_los(x, y, ear.x, ear.y) === 1 ? 1 : 0;
}

// How long she lets him stay within 2 tiles at (x, y): STAY less twice the creeping carry there.
export function ease_stay_at(ear, x, y) {
  return Math.max(0, STAY - 2 * ease_carry(ear, x, y, GAIT_CREEP));
}

// The light she still lets him stay (within 2 tiles only), or -1 when the count does not run (she is gone, or he is further off).
export function ease_stay_left(game, i, px, py) {
  const pl = game_here(game);
  if (pl.cr_ease[i] >= EASE_GONE || cheb(px, py, pl.cr_x[i], pl.cr_y[i]) > STAY_NEAR) return -1;
  ease_ear_of(EAR, pl, i);
  return Math.max(0, ease_stay_at(EAR, px, py) - pl.cr_crowd[i]);
}

// The stay the screens say, or -1 when none is to be said: the one test the field's line and the Watching screen both read. The count
// runs only where ease_step runs it: a kind that keeps a routine hears him (creatures.mjs), a fed Loika runs none (hears), and while he
// is hidden neither step nor stay is counted; ease_stay_left is -1 for her gone or him beyond 2 tiles.
export function ease_stay_runs(game, i) {
  const id = game_here(game).cr_id[i];
  if (night_is_routine(game.night, id) === 0 || night_fed_of(game.night, id) !== 0 || ease_hidden(game.x, game.y) === 1) return -1;
  return ease_stay_left(game, i, game.x, game.y);
}

// Her ease, quiet count and what happened, while one light is worked out.
const NEXT = { ease: 0, quiet: 0, ev: 0 };

// One light goes by for her: `heard` is a heard step (or the stay running out). Two quiet actions in a row lower ears up to grazing, three
// lower watching to ears up; a first heard step is watching, a second is a bolt. `asleep` (curled at her bed, grazing): the first heard
// step only stirs her (ears up); after that she is heard as awake. Returns what happened (EV_*).
export function ease_tick(game, i, heard, asleep, calmed) {
  const pl = game_here(game);
  NEXT.ease = pl.cr_ease[i];
  NEXT.quiet = pl.cr_quiet[i];
  NEXT.ev = EASE_EV_NONE;
  if (NEXT.ease >= EASE_GONE) return EASE_EV_NONE;
  if (heard === 1) next_heard(asleep, calmed === 1);
  else next_quiet();
  game_cr_ease_set(game, i, NEXT.ease, NEXT.quiet);
  return NEXT.ev;
}

// What a heard step is below ears up when it only lifts them: a sleeper stirs; under the partner's calm it is one more heard step,
// grazing to ears up before watching. Else none.
const soft_event = (asleep, calmed) => (asleep === 1 ? EASE_EV_STIRRED : calmed ? EASE_EV_CALMED : EASE_EV_NONE);

function next_heard(asleep, calmed) {
  const soft = soft_event(asleep, calmed);
  NEXT.quiet = 0;
  if (soft !== EASE_EV_NONE && NEXT.ease < EASE_UP) {
    NEXT.ease = EASE_UP;
    NEXT.ev = soft;
  } else if (NEXT.ease >= EASE_WATCH) {
    NEXT.ease = EASE_GONE;
    NEXT.ev = EASE_EV_GONE;
  } else {
    NEXT.ease = EASE_WATCH;
    NEXT.ev = EASE_EV_HEARD;
  }
}

function next_quiet() {
  NEXT.quiet = Math.min(255, NEXT.quiet + 1);
  const up = NEXT.ease === EASE_UP && NEXT.quiet >= QUIET_UP;
  const to = up ? EASE_GRAZE : NEXT.ease === EASE_WATCH && NEXT.quiet >= QUIET_WATCH ? EASE_UP : -1;
  if (to < 0) return;
  NEXT.ease = to;
  NEXT.quiet = 0;
  NEXT.ev = EASE_EV_SETTLED;
}

// The stay: each light he ends within 2 tiles adds one; beyond 2 tiles it is reset; past the stay it is a heard step. Returns
// 1 when the stay runs out.
function stay_tick(game, i, px, py) {
  const pl = game_here(game);
  if (pl.cr_ease[i] >= EASE_GONE) return 0;
  if (cheb(px, py, pl.cr_x[i], pl.cr_y[i]) > STAY_NEAR) {
    game_cr_crowd_set(game, i, 0);
    return 0;
  }
  const stay = Math.min(255, pl.cr_crowd[i] + 1);
  ease_ear_of(EAR, pl, i);
  if (stay > ease_stay_at(EAR, px, py)) {
    game_cr_crowd_set(game, i, 0);
    return 1;
  }
  game_cr_crowd_set(game, i, stay);
  return 0;
}

// The part of day her ease is read at: the clock's, or the night that ends when the action's light ended the day.
export function ease_part(game, turned) {
  return turned === 1 ? PART_NIGHT : day_part(game.spent);
}

// The night her bolt is kept to: the day's own, or the one that ends when the action's light ended the day (the clock has turned it
// already, the reference's S.turn turns after the creatures do).
function ease_night(game, turned) {
  return game.days - turned;
}

// The step she hears or not, by the gait it was made at: HEARD, HEARD_NOT, or HEARD_NO_STAY (not heard, and no stay counted either). `x` is
// what his action was (moved, gait, the tile he stepped from).
// The reference's exceptions: holding fruit, his creeping steps toward her are not heard; a fed Loika is not woken by his creeping steps,
// near or far; she eating hears no step; while he offers her fruit (x.offered) his keeping still counts no stay: it never crowds her.
function step_heard(game, pl, i, x, fed) {
  return ease_hidden(game.x, game.y) === 1 ? HEARD_NO_STAY : step_heard_open(game, pl, i, x, fed);   // hidden: neither step nor staying
}

function step_heard_open(game, pl, i, x, fed) {
  if (x.moved === 0) return x.offered === pl.cr_id[i] ? HEARD_NO_STAY : HEARD_NOT;
  const creep = x.gait === GAIT_CREEP;
  const near = cheb(game.x, game.y, pl.cr_x[i], pl.cr_y[i]) <= cheb(x.px, x.py, pl.cr_x[i], pl.cr_y[i]);
  if (creep && game.carry === 1 && near) return HEARD_NO_STAY;
  if (pl.cr_st[i] === ST_EAT || (creep && fed === 1)) return HEARD_NOT;
  ease_ear_of(EAR, pl, i);
  return ease_heard(EAR, game.x, game.y, creep ? GAIT_CREEP : GAIT_WALK);
}

// Is this light heard: his step, else the stay running out (a fed Loika, and holding fruit toward her, run no stay). A heard step from
// beyond 2 tiles ends her stay count.
function hears(game, pl, i, habit, fed) {
  if (habit === HEARD) {
    if (cheb(game.x, game.y, pl.cr_x[i], pl.cr_y[i]) > STAY_NEAR) game_cr_crowd_set(game, i, 0);
    return 1;
  }
  return habit === HEARD_NOT && fed === 0 ? stay_tick(game, i, game.x, game.y) : 0;
}

// What is said of each event, by EASE_EV_*; a heard step may instead be the stay's. The first time she only lifts her ears under the
// partner's calm the partner's own words follow, and the Probe's tile "Partner · calms them" is met.
const SAY_OF_EVENT = [0, EASE_SAY_HEARD, EASE_SAY_GONE, EASE_SAY_SETTLED, EASE_SAY_STIRRED, EASE_SAY_CALMED];
export function ease_say_code(game, event, moved) {
  if (event === EASE_EV_HEARD) return moved === 0 ? EASE_SAY_STAYED : EASE_SAY_HEARD;
  if (event === EASE_EV_CALMED && once_spend(game.once, ONCE_CALM) === 1) {
    once_spend(game.once, once_met(TILE_PARTNER));
    return EASE_SAY_CALMED_FIRST;
  }
  return SAY_OF_EVENT[event];
}

// Has the partner's calm been told once (the first-time line above)? A held walk stops on it (main.mjs arrow_step).
export const calm_told = (game) => once_has(game.once, ONCE_CALM);

// A bolt made now ends with the night (dusk and night) or with the part of day.
function bolt_key(game, turned) {
  return gone_key(ease_part(game, turned), ease_night(game, turned));
}

// One action for a named Loika (the reference's easeLoika): her ease from his step and his stay. `asleep` is 1 for a sleeper at her bed
// (rules/habit.mjs habit_asleep). Returns the event (EASE_EV_*).
export function ease_step(game, i, x, asleep, fed) {
  const pl = game_here(game);
  if (pl.cr_ease[i] >= EASE_GONE) return EASE_EV_NONE;
  const habit = step_heard(game, pl, i, x, fed);
  const heard = hears(game, pl, i, habit, fed);
  const calmed = habit === HEARD ? partner_calms(game, i) : 0;   // only a heard step is softened; her stay running out is not
  const ev = ease_tick(game, i, heard, asleep, calmed);
  if (ev === EASE_EV_GONE) game_cr_bolt(game, i, bolt_key(game, x.turned));
  if (heard === 1) game_emit(game, EV_HEARD, pl.cr_id[i], 0);
  return ev;
}

// A bolt keeps to the next part of day (a day's) or the next night (a night's), or until he has stayed more than GONE_SAFE tiles off for
// GONE_REST actions (a day's; while he offers her fruit, `offering` 1, every action counts whatever the distance): then she is at ease
// again at her routine
// (the reference's hauntStep :2320-2326, backToRoutine). Called once an action for each Loika after her ease and habit. Returns 1 when
// the count of far actions has ended her bolt: she keeps her tile in this action (a bolt that ended with its part of day or night goes on
// to her routine in the same action).
export function ease_gone_step(game, i, turned, offering) {
  const part = ease_part(game, turned);
  const pl = game_here(game);
  if (pl.cr_gone[i] === 0) return 0;
  const key = pl.cr_gone_key[i];
  if (key === GONE_NONE) {   // a bolt with no part of day ends at once (the reference's hauntStep, index.html:2323 `c.gone.part == null`)
    game_cr_back(game, i);
    return 0;
  }
  if (key >= GONE_NIGHT_AT) {
    if (key - GONE_NIGHT_AT !== Math.min(ease_night(game, turned), GONE_NIGHT_MAX)) game_cr_back(game, i);
    return 0;
  }
  if (key !== part) {
    game_cr_back(game, i);
    return 0;
  }
  const rest = offering === 1 || cheb(game.x, game.y, pl.cr_x[i], pl.cr_y[i]) > GONE_SAFE ? pl.cr_gone_rest[i] + 1 : 0;
  if (rest < GONE_REST) {
    game_cr_bolt_rest(game, i, rest);
    return 0;
  }
  game_cr_back(game, i);
  return 1;
}
