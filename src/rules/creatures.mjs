// The wild creatures of the place act after every action that spends light. One that keeps a routine (data/species.mjs SPF_ROUTINE: the
// Loika) keeps its haunts and moves by the part of day (the reference's index.html individualOf, hauntStep, pathStepToward, stepToward and
// creatureTick's routine branch): it walks its kind's SP_PACE tiles toward the haunt of the part of day it is now. Any other kind, and a
// routine kind with no haunt to go to, takes the idle step of creatureTick's last branch: a random step by its row's SP_WANDER_BELOW.
// Writes only through state/ (game_cr_*); the places they may stand are the level's (blocking table, set pieces) and the pawn's tile. Her
// sleep habit is rules/habit.mjs, called once a Loika from creatures_tick. Her ease and hearing is rules/ease.mjs, called for each Loika
// before her habit. Who stands where when a place is made is rules/spawn.mjs. Not here, later steps': the notice, flight, seek, shelter,
// settle and moment rules of the other kinds, her calm and shake habits, her bolt's walk, and the night's turn (her bed, the pod).
import {
  SLOT_N, TILE_KEY, FIELD_CACHE_MAX, HELD_GREEDY, BED_LIGHT, ST_IDLE,
  RT_DAWN, RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_DUSK, RT_DUSK2, RT_NIGHT,
} from '../data/creatures.mjs';
import { DAY_LIGHT, PART_LEN, PART_DAWN, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_DUSK, DAY_PART_N } from '../data/day.mjs';
import { SP_FLAGS, SPF_ROUTINE, SP_PACE, SP_WANDER_BELOW } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { dice_draw_isii, dice_draw_isiii, dice_draw_iiis } from './dice.mjs';
import { doings_new, haunts_slot, haunts_stand } from './haunts.mjs';
import { sites_field, sites_rim_refuses } from './sites.mjs';
import { stand_on, stand_ground, stand_haunt_free, STAND_PIECE, STAND_LOIKA, STAND_PAWN, STAND_FRUIT } from './stand.mjs';
import { habit_tick, habit_asleep } from './habit.mjs';
import { ease_env_fill, ease_step, ease_gone_step, ease_part } from './ease.mjs';
import { night_woke_take, night_eat_tick } from '../state/night.mjs';
import { game_cr_move, game_cr_face, game_cr_held, game_cr_go } from '../state/creature.mjs';
import { day_part } from '../state/night.mjs';

const DETOUR_MAX = 4;         // a way round the others is taken when it is at most this much longer
const DX = [0, 0, -1, 1];     // up, down, left, right
const DY = [-1, 1, 0, 0];

// Scratch, fixed as C statics would be: her doings while she is sent, and the record haunts_stand hands to stand_haunt_free.
const DOINGS = doings_new();
const FREE_CTX = { g: null, lv: null, self: -1 };
const NO_STEP = { moved: 0, gait: 0, px: 0, py: 0, turned: 0 };   // an action that was no step of his: a Call, a take, a wait

// The routine part of day for the clock's part: the dusk's last BED_LIGHT light is a part of its own when `late_dusk` is asked for (the
// reference's routinePart; its placement at arrival reads the clock's part).
export function creatures_rt_part(spent, late_dusk) {
  const part = day_part(spent);
  if (part === PART_DAWN) return RT_DAWN;
  if (part === PART_MORNING) return RT_MORNING;
  if (part === PART_MIDDAY) return RT_MIDDAY;
  if (part === PART_AFTERNOON) return RT_AFTERNOON;
  if (part === PART_DUSK) return late_dusk && spent >= DAY_LIGHT - PART_LEN[DAY_PART_N - 1] - BED_LIGHT ? RT_DUSK2 : RT_DUSK;
  return RT_NIGHT;
}

// ---------- who stands where ----------
// The reference's canStand for a Loika at place `self` (-1 for none yet): the tile is in the place, not blocked, no set piece, no creature, not the pawn's tile, not a tile only the partner stands on, and no rim line is crossed from where she is.
function can_stand(g, lv, self, x, y) {
  const pl = game_here(g);
  if (!stand_ground(lv, x, y)) return 0;
  if (self >= 0 && sites_rim_refuses(lv, pl.cr_x[self], pl.cr_y[self], x, y)) return 0;
  return stand_on(g, lv, x, y, self) & (STAND_PIECE | STAND_LOIKA | STAND_PAWN | STAND_FRUIT) ? 0 : 1;
}

function doings_of(g, i, d) {
  const pl = game_here(g);
  d.wary = pl.cr_wary[i];
  d.drive = pl.cr_drive[i];
  d.late = pl.cr_late[i];
}

// The tile her routine has her at in the routine part rt: the stand tile of the haunt she keeps then, or -1.
function routine_spot(g, lv, cw, i, rt) {
  doings_of(g, i, DOINGS);
  const slot = haunts_slot(DOINGS, rt);
  const site = game_here(g).cr_hs[i * SLOT_N + slot];
  FREE_CTX.g = g;
  FREE_CTX.lv = lv;
  FREE_CTX.self = i;
  return haunts_stand(cw.sites, site, stand_haunt_free, FREE_CTX);
}

// ---------- the walk ----------
// The walking distance to a target tile, kept for the next time (open ground only); the way round the others is made for the one step.
// The cache is FIELD_CACHE_MAX fields, each made the first time its place is used and written over after that; when it is full it is dropped whole (field_n back to 0).
function field_for(cw, lv, tx, ty) {
  const key = ty * TILE_KEY + tx;
  for (let k = 0; k < cw.field_n; k++) if (cw.field_key[k] === key) return cw.field[k];
  if (cw.field_n >= FIELD_CACHE_MAX) cw.field_n = 0;
  const k = cw.field_n;
  if (cw.field[k] === undefined) cw.field[k] = new Int16Array(lv.grid.w * lv.grid.h);
  sites_field(lv, tx, ty, null, cw.field[k]);
  cw.field_key[k] = key;
  cw.field_n += 1;
  return cw.field[k];
}

function manhattan(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

function take_step(g, i, x, y, dx) {
  game_cr_move(g, i, x, y, dx);
}

// A greedy step toward the target (the reference's stepToward, one step): the nearer neighbour, else a sidestep round what is in the way,
// never onto the tile just left until three waits have passed.
function step_toward(g, lv, i, tx, ty) {
  const pl = game_here(g);
  const here = manhattan(pl.cr_x[i], pl.cr_y[i], tx, ty);
  const r = dice_draw_isiii(lv.cw.seed, 'st', pl.cr_id[i], g.acts, 0) % 4;
  let bx = -1;
  let by = -1;
  let bdx = 0;
  let bd = here;
  for (let k = 0; k < 4; k++) {
    const d = (k + r) % 4;
    const x = pl.cr_x[i] + DX[d];
    const y = pl.cr_y[i] + DY[d];
    const dist = manhattan(x, y, tx, ty);
    if (dist < bd && can_stand(g, lv, i, x, y)) { bd = dist; bx = x; by = y; bdx = DX[d]; }
  }
  for (let k = 0; k < 4 && bx < 0; k++) {
    const d = (k + r) % 4;
    const x = pl.cr_x[i] + DX[d];
    const y = pl.cr_y[i] + DY[d];
    const back = pl.cr_px[i] === x && pl.cr_py[i] === y;   // the tile she left last
    if (manhattan(x, y, tx, ty) <= here + 1 && can_stand(g, lv, i, x, y) && (!back || pl.cr_held[i] >= HELD_GREEDY)) {
      bx = x; by = y; bdx = DX[d];
    }
  }
  if (bx < 0) { game_cr_held(g, i, pl.cr_held[i] + 1); return; }
  take_step(g, i, bx, by, bdx);
}

// The neighbour nearer the target by the field f that she can stand on, or -1 (as the tile y * TILE_KEY + x).
function path_next(g, lv, i, f) {
  const pl = game_here(g);
  const w = lv.grid.w;
  const here = f[pl.cr_y[i] * w + pl.cr_x[i]];
  let best = -1;
  let bd = here;
  if (here > 0) {
    for (let k = 0; k < 4; k++) {
      const x = pl.cr_x[i] + DX[k];
      const y = pl.cr_y[i] + DY[k];
      if (x < 0 || y < 0 || x >= w || y >= lv.grid.h) continue;
      const v = f[y * w + x];
      if (v >= 0 && v < bd && can_stand(g, lv, i, x, y)) { bd = v; best = y * TILE_KEY + x; }
    }
  }
  return best;
}

// Walks `n` tiles toward the target by the walking distance: the creature-shut field when its way round is short, else the open one, and
// she waits for what stands in the only way.
function path_step_toward(g, lv, i, tx, ty, n) {
  const pl = game_here(g);
  const w = lv.grid.w;
  const cw = lv.cw;
  for (let k = 0; k < n; k++) {
    if (pl.cr_x[i] === tx && pl.cr_y[i] === ty) return;
    const d = field_for(cw, lv, tx, ty);
    const here = d[pl.cr_y[i] * w + pl.cr_x[i]];
    if (here < 0) { step_toward(g, lv, i, tx, ty); continue; }
    cw.shut.fill(0);
    for (let j = 0; j < pl.cr_n; j++) cw.shut[pl.cr_y[j] * w + pl.cr_x[j]] = 1;
    cw.shut[g.y * w + g.x] = 1;
    cw.shut[pl.cr_y[i] * w + pl.cr_x[i]] = 0;
    cw.shut[ty * w + tx] = 0;
    let shut_n = 0;
    for (let j = 0; j < w * lv.grid.h; j++) shut_n += cw.shut[j];
    let f = d;
    if (shut_n > 0) {
      sites_field(lv, tx, ty, cw.shut, cw.scratch);
      const there = cw.scratch[pl.cr_y[i] * w + pl.cr_x[i]];
      if (there >= 0 && there <= here + DETOUR_MAX) f = cw.scratch;
    }
    const best = path_next(g, lv, i, f);
    if (best < 0) {
      game_cr_held(g, i, pl.cr_held[i] + 1);
      if (pl.cr_held[i] >= HELD_GREEDY) step_toward(g, lv, i, tx, ty);
      return;
    }
    take_step(g, i, best % TILE_KEY, (best / TILE_KEY) | 0, Math.sign((best % TILE_KEY) - pl.cr_x[i]));
  }
}

// ---------- one action ----------
// Does something other than her routine have her action? Her pod opened in this press (her routine starts with the next action), she stands
// eating, or her sleep habit plays (the tell, then four beats: she holds
// still, rules/habit.mjs).
function creature_action_taken(g, lv, i, rt, turned) {
  const id = game_here(g).cr_id[i];
  if (night_woke_take(g.night, id)) return 1;
  if (g.night.eat[id] > 0) {
    night_eat_tick(g.night, id);
    return 1;
  }
  return habit_tick(g, lv, i, rt, turned);
}

// She hears his action first (the reference's easeLoika, before her habit); a hiding one hears nothing.
function creature_hears(g, i, rt, turned, step) {
  const pl = game_here(g);
  if (pl.cr_hide[i] !== 0) return;
  ease_step(g, i, step, habit_asleep(g, i, rt, turned), g.night.fed[pl.cr_id[i]]);
}

// The idle step (the reference's stepRandom behind creatureTick's `rnd(seed, id, actions, 'w') < sp.wander`): a creature that is idle and
// not hiding takes a step by its kind's chance, to the first of its four neighbours, from the one a draw picks, that it can stand on and
// that is inside the place's ring.
function creature_wander(game, level, i) {
  const place = game_here(game);
  if (place.cr_st[i] !== ST_IDLE || place.cr_hide[i] !== 0) return;
  if (dice_draw_iiis(level.cw.seed, place.cr_id[i], game.acts, 'w') >= SP_WANDER_BELOW[place.cr_sp[i]]) return;
  const first = dice_draw_isii(level.cw.seed, 'wr', place.cr_id[i], game.acts) % 4;
  for (let k = 0; k < 4; k++) {
    const dir = (first + k) % 4;
    const x = place.cr_x[i] + DX[dir];
    const y = place.cr_y[i] + DY[dir];
    if (x >= 1 && y >= 1 && x < level.grid.w - 1 && y < level.grid.h - 1 && can_stand(game, level, i, x, y)) {
      take_step(game, i, x, y, DX[dir]);
      return;
    }
  }
}

// One action of a creature that keeps a routine: she hears his action, her habit may take hers, else she goes toward the haunt of the part
// of day it now is.
function creature_routine(game, level, i, rt, step) {
  const place = game_here(game);
  creature_hears(game, i, rt, step.turned, step);
  if (creature_action_taken(game, level, i, rt, step.turned)) return;
  ease_gone_step(game, i, ease_part(game, step.turned));
  if (place.cr_go_part[i] !== rt) game_cr_go(game, i, rt, routine_spot(game, level, level.cw, i, rt));
  const target = place.cr_go_tile[i];
  if (target < 0) return;
  const tx = target % TILE_KEY;
  const ty = (target / TILE_KEY) | 0;
  if (place.cr_x[i] !== tx || place.cr_y[i] !== ty) {
    path_step_toward(game, level, i, tx, ty, SP_PACE[place.cr_sp[i]]);
    if (tx !== place.cr_x[i]) game_cr_face(game, i, Math.sign(tx - place.cr_x[i]));
  }
}

// Every action that spends light moves the world a turn: each creature takes its step, a routine kind by its routine, any other by the idle
// step. Called after the clock has moved. `turned` is 1 when this action's light ended the day: the creatures take their turn in the night
// that ends, and keep the dawn for the next action (the reference runs the night's passing after the creatures' turn).
export function creatures_tick(g, lv, turned, step = NO_STEP) {
  const pl = game_here(g);
  const rt = turned ? RT_NIGHT : creatures_rt_part(g.spent, 1);
  step.turned = turned;
  ease_env_fill(g, lv, ease_part(g, turned));
  for (let i = 0; i < pl.cr_n; i++) {
    if ((SP_FLAGS[pl.cr_sp[i]] & SPF_ROUTINE) !== 0) creature_routine(g, lv, i, rt, step);
    else creature_wander(g, lv, i);
  }
}
