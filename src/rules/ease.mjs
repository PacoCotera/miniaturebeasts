// A wild Loika's ease and hearing (the reference's logic/ease.mjs and index.html easeLoika :2003-2026, easeEnvOf :1996-2002; the bolt's end is hauntStep's :2320-2326 and backToRoutine :2319).
// Her ease is 0 grazing, 1 ears up, 2 watching, 3 bolted. Each action that spends light she hears his step by the carry table (how far a step carries, in tiles: the gait, the ground it lands on, the wind,
// rain, fog and her wariness) when the step is in her ring with sight unblocked; keeping within 2 tiles runs her stay down; a first heard step is watching, a second is a bolt; quiet actions lower her
// ease again. Writes only through state/ (game_cr_ease_*, game_cr_bolt*, game_cr_back).
// Not here, later steps': her alert, watching and fleeing states and the bolt's walk to her next haunt (the ways), and the words (ui/).
import {
  CARRY_GAIT, CARRY_GROUND, CARRY_WIND, CARRY_RAIN, CARRY_FOG, CARRY_MIN, GROUND_PLAIN, GROUND_COVER, GROUND_OPEN, WROW_DOWN, WROW_ACROSS, WROW_UP,
  WARY_HIGH, WARY_LOW, STAY, STAY_NEAR, QUIET_UP, QUIET_WATCH, GAIT_CREEP, GAIT_WALK,
  EASE_GRAZE, EASE_UP, EASE_WATCH, EASE_GONE, EASE_EV_NONE, EASE_EV_HEARD, EASE_EV_GONE, EASE_EV_SETTLED, EASE_EV_STIRRED, GONE_SAFE, GONE_REST, GONE_NONE, GONE_NIGHT_AT,
} from '../data/ease.mjs';
import { FAM_SWEEPS, FAM_TREES, FAM_ROCKS, FAM_REEDS, ST_EAT } from '../data/creatures.mjs';
import { PART_DUSK, PART_NIGHT } from '../data/day.mjs';
import { PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { weather_rain, weather_in_bank } from '../state/read-weather.mjs';
import { game_here, game_cr_ease_set, game_cr_crowd_set, game_cr_bolt, game_cr_bolt_rest, game_cr_back } from '../state/game.mjs';
import { day_part } from './day.mjs';
import { wind_at } from './wind.mjs';

// The tile kinds the carry reads (the reference's T): tall grass and reeds are cover; sand, scree and a wade are open; a rock, a trunk, a cliff, a cave wall, a cliff face and a lip block sight.
const T_TALL = 1;
const T_SAND = 4;
const T_REEDS = 6;
const T_ROCK = 7;
const T_TRUNK = 8;
const T_CLIFF = 9;
const T_CWALL = 11;
const T_WADE = 19;
const T_SCREE = 20;
const T_FACE = 15;
const T_LIP = 16;

// The place as the carry reads it, made once an action: the tiles, which are covered by a prop and which a prop blocks, the wind, the rain and the fog. A view over the place, never part of it.
const ENV = { w: 0, h: 0, tiles: null, cov: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H), blk: new Uint8Array(PLACE_MAX_W * PLACE_MAX_H), wind: -1, rain: 0, fog: 0 };

export function ease_env_fill(g, lv, rt_part) {
  const grid = lv.grid;
  const cave = lv.ground === GROUND_CAVE ? 1 : 0;
  ENV.w = grid.w;
  ENV.h = grid.h;
  ENV.tiles = grid.tiles;
  ENV.cov.fill(0);
  ENV.blk.fill(0);
  const cw = lv.cw;
  if (cw && cave === 0) {
    for (let p = 0; p < cw.prop_n; p++) {
      const at = cw.prop_y[p] * grid.w + cw.prop_x[p];
      const fam = cw.prop_fam[p];
      if (fam === FAM_SWEEPS || fam === FAM_REEDS) ENV.cov[at] = 1;
      else if (fam === FAM_TREES || fam === FAM_ROCKS) ENV.blk[at] = 1;
    }
  }
  ENV.wind = cave === 1 || !cw ? -1 : wind_at(cw.seed, g.cell, rt_part);
  ENV.rain = cave === 0 && weather_rain(g.weather, g.cell % MAP_W) ? 1 : 0;
  ENV.fog = cave === 0 && weather_in_bank(g.weather, g.acts, g.cell) !== 0 ? 1 : 0;
}

function tile_at(x, y) {
  return x < 0 || y < 0 || x >= ENV.w || y >= ENV.h ? -1 : ENV.tiles[y * ENV.w + x];
}

// Does a prop or a raised edge stop sight on tile (x, y)? Off the place it does.
function blocks(x, y) {
  const t = tile_at(x, y);
  if (t < 0) return 1;
  if (t === T_ROCK || t === T_TRUNK || t === T_CLIFF || t === T_CWALL || t === T_FACE || t === T_LIP) return 1;
  return ENV.blk[y * ENV.w + x];
}

function ground_at(x, y) {
  const t = tile_at(x, y);
  if (t === T_TALL || t === T_REEDS || (t >= 0 && ENV.cov[y * ENV.w + x] === 1)) return GROUND_COVER;
  return t === T_SAND || t === T_SCREE || t === T_WADE ? GROUND_OPEN : GROUND_PLAIN;
}

function cheb(ax, ay, bx, by) {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

// Her wariness (whole percent) as its row of the carry table: -1 calm, 0 steady, 1 wary (the reference's wariness1).
export function ease_wary_row(wary) {
  return wary >= WARY_HIGH ? 1 : wary < WARY_LOW ? -1 : 0;
}

// The wind's row for a step at (x, y) heard by one at (cx, cy): down, across or up (the reference's windRow; the wind blows toward north 0, east 1, south 2, west 3, and the compare is made on whole numbers: cos > 1/2).
function wind_row(cx, cy, x, y) {
  const vx = x - cx;
  const vy = y - cy;
  const m2 = vx * vx + vy * vy;
  if (ENV.wind < 0 || m2 === 0) return WROW_ACROSS;
  const dot = ENV.wind === 0 ? -vy : ENV.wind === 1 ? vx : ENV.wind === 2 ? vy : -vx;
  if (4 * dot * dot <= m2) return WROW_ACROSS;
  return dot > 0 ? WROW_DOWN : WROW_UP;
}

// What a step at (x, y) carries to one at (cx, cy), in tiles (never under CARRY_MIN).
export function ease_carry(cx, cy, x, y, gait, wary) {
  const v = CARRY_GAIT[gait] + CARRY_GROUND[ground_at(x, y)] + CARRY_WIND[wind_row(cx, cy, x, y)] + (ENV.rain === 1 ? CARRY_RAIN : 0) + (ENV.fog === 1 ? CARRY_FOG : 0) + wary;
  return Math.max(CARRY_MIN, v);
}

// A straight line between two tiles' centres is blocked by a prop or a raised edge on a tile between them (never the two ends). The tile on the line is the nearest whole one (halves up).
export function ease_los(ax, ay, bx, by) {
  const n = cheb(ax, ay, bx, by);
  for (let i = 1; i < n; i++) {
    const x = Math.floor((2 * (ax * (n - i) + bx * i) + n) / (2 * n));
    const y = Math.floor((2 * (ay * (n - i) + by * i) + n) / (2 * n));
    if (blocks(x, y) === 1) return 0;
  }
  return 1;
}

// Does one at (cx, cy) hear a step at (x, y)? Round, like the drawn carry ring: within the carry's radius from the tile's centre, and in sight.
export function ease_heard(cx, cy, x, y, gait, wary) {
  const v = ease_carry(cx, cy, x, y, gait, wary);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= v * v && ease_los(x, y, cx, cy) === 1 ? 1 : 0;
}

// How long she lets him stay within 2 tiles at (x, y): STAY less twice the creeping carry there.
export function ease_stay_at(cx, cy, x, y, wary) {
  return Math.max(0, STAY - 2 * ease_carry(cx, cy, x, y, GAIT_CREEP, wary));
}

// The light she still lets him stay (within 2 tiles only), or -1 when the count does not run (she is gone, or he is further off).
export function ease_stay_left(g, i, px, py) {
  const pl = game_here(g);
  if (pl.cr_ease[i] >= EASE_GONE || cheb(px, py, pl.cr_x[i], pl.cr_y[i]) > STAY_NEAR) return -1;
  return Math.max(0, ease_stay_at(pl.cr_x[i], pl.cr_y[i], px, py, ease_wary_row(pl.cr_wary[i])) - pl.cr_crowd[i]);
}

// One light goes by for her: `heard` is a heard step (or the stay running out). Two quiet actions in a row lower ears up to grazing, three lower watching to ears up; a first heard step is watching, a second is a
// bolt. `asleep` (curled at her bed, grazing): the first heard step only stirs her (ears up); after that she is heard as awake. Returns what happened (EV_*).
export function ease_tick(g, i, heard, asleep) {
  const pl = game_here(g);
  let e = pl.cr_ease[i];
  let q = pl.cr_quiet[i];
  let ev = EASE_EV_NONE;
  if (e >= EASE_GONE) return ev;
  if (heard === 1 && asleep === 1 && e < EASE_UP) {
    e = EASE_UP;
    q = 0;
    ev = EASE_EV_STIRRED;
  } else if (heard === 1) {
    e = e >= EASE_WATCH ? EASE_GONE : EASE_WATCH;
    q = 0;
    ev = e >= EASE_GONE ? EASE_EV_GONE : EASE_EV_HEARD;
  } else {
    q = Math.min(255, q + 1);
    if (e === EASE_UP && q >= QUIET_UP) { e = EASE_GRAZE; q = 0; ev = EASE_EV_SETTLED; }
    else if (e === EASE_WATCH && q >= QUIET_WATCH) { e = EASE_UP; q = 0; ev = EASE_EV_SETTLED; }
  }
  game_cr_ease_set(g, i, e, q);
  return ev;
}

// The stay: each light he ends within 2 tiles adds one; beyond 2 tiles it is reset; past the stay it is a heard step. Returns 1 when the stay runs out.
function stay_tick(g, i, px, py) {
  const pl = game_here(g);
  if (pl.cr_ease[i] >= EASE_GONE) return 0;
  if (cheb(px, py, pl.cr_x[i], pl.cr_y[i]) > STAY_NEAR) {
    game_cr_crowd_set(g, i, 0);
    return 0;
  }
  const n = Math.min(255, pl.cr_crowd[i] + 1);
  if (n > ease_stay_at(pl.cr_x[i], pl.cr_y[i], px, py, ease_wary_row(pl.cr_wary[i]))) {
    game_cr_crowd_set(g, i, 0);
    return 1;
  }
  game_cr_crowd_set(g, i, n);
  return 0;
}

// The step she hears or not, by the gait it was made at. `x` carries what the action was: moved (1 when he stepped), gait, the tile he stepped from, and whether he is fed's-or-fruit-carrying.
// The reference's three exceptions: holding fruit, his creeping steps toward her are not heard; a fed Loika is not woken by his creeping steps, near or far; she eating hears no step.
function step_heard(g, pl, i, x, fed) {
  const fruit_steps = g.carry === 1 && x.moved === 1 && x.gait === GAIT_CREEP && cheb(g.x, g.y, pl.cr_x[i], pl.cr_y[i]) <= cheb(x.px, x.py, pl.cr_x[i], pl.cr_y[i]) ? 1 : 0;
  const fed_creep = fed === 1 && x.moved === 1 && x.gait === GAIT_CREEP ? 1 : 0;
  if (x.moved === 0 || pl.cr_st[i] === ST_EAT || fruit_steps === 1 || fed_creep === 1) return fruit_steps === 1 ? -1 : 0;
  return ease_heard(pl.cr_x[i], pl.cr_y[i], g.x, g.y, x.gait === GAIT_WALK ? GAIT_WALK : GAIT_CREEP, ease_wary_row(pl.cr_wary[i]));
}

// One action for a named Loika (the reference's easeLoika): her ease from his step and his stay. `asleep` is 1 for a sleeper at her bed (rules/habit.mjs habit_asleep). Returns the event (EV_*).
export function ease_step(g, i, x, asleep, fed) {
  const pl = game_here(g);
  if (pl.cr_ease[i] >= EASE_GONE) return EASE_EV_NONE;
  const h = step_heard(g, pl, i, x, fed);   // -1: holding fruit, his steps toward her do not run the stay either
  let heard = h === 1 ? 1 : 0;
  if (h === 0 && fed === 0 && stay_tick(g, i, g.x, g.y) === 1) heard = 1;
  else if (heard === 1 && cheb(g.x, g.y, pl.cr_x[i], pl.cr_y[i]) > STAY_NEAR) game_cr_crowd_set(g, i, 0);
  const ev = ease_tick(g, i, heard, asleep);
  if (ev === EASE_EV_GONE) {
    const part = x.turned === 1 ? PART_NIGHT : day_part(g.spent);
    game_cr_bolt(g, i, part === PART_DUSK || part === PART_NIGHT ? GONE_NIGHT_AT + g.days : part);
  }
  return ev;
}

// A bolt keeps to the next part of day (a day's) or the next night (a night's), or until he has stayed more than GONE_SAFE tiles off for GONE_REST actions (a day's): then she is at ease again at her routine
// (the reference's hauntStep :2320-2326, backToRoutine). Called once an action for each Loika after her ease and habit.
export function ease_gone_step(g, i, part) {
  const pl = game_here(g);
  if (pl.cr_gone[i] === 0) return;
  const key = pl.cr_gone_key[i];
  if (key === GONE_NONE) return;
  if (key >= GONE_NIGHT_AT) {
    if (key - GONE_NIGHT_AT !== g.days) game_cr_back(g, i);
    return;
  }
  if (key !== part) {
    game_cr_back(g, i);
    return;
  }
  const rest = cheb(g.x, g.y, pl.cr_x[i], pl.cr_y[i]) > GONE_SAFE ? pl.cr_gone_rest[i] + 1 : 0;
  if (rest >= GONE_REST) game_cr_back(g, i);
  else game_cr_bolt_rest(g, i, rest);
}
