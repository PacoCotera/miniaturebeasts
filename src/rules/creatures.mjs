// The wild creatures of the place that keep a routine (the Loika: data/species.mjs SPF_ROUTINE) keep their haunts and move by the part of
// day (the reference's index.html individualOf, hauntStep, pathStepToward, stepToward and creatureTick's routine branch). On arrival each
// stands at the haunt her routine keeps at this part of day; after every action that spends light each walks its kind's SP_PACE tiles
// toward the haunt of the part of day it is now. Writes only through state/ (game_cr_*); the places they may stand are the level's
// (blocking table, set pieces) and the pawn's tile. Her sleep habit is rules/habit.mjs, called once a Loika from creatures_tick. Her ease
// and hearing is rules/ease.mjs, called for each Loika before her habit. Not here, later steps': her alert, watching and fleeing states,
// her calm and shake habits, her bolt's walk, the night's turn (her bed, the pod), and a Loika no haunt can hold (the reference stands her
// by the place's spawn areas).
import {
  CR_MAX, SLOT_N, NO_SITE, TILE_KEY, FIELD_CACHE_MAX, HELD_GREEDY, BED_LIGHT,
  RT_DAWN, RT_MORNING, RT_MIDDAY, RT_AFTERNOON, RT_DUSK, RT_DUSK2, RT_NIGHT,
} from '../data/creatures.mjs';
import { DAY_LIGHT, PART_LEN, PART_DAWN, PART_MORNING, PART_MIDDAY, PART_AFTERNOON, PART_DUSK, DAY_PART_N } from '../data/day.mjs';
import { SP_FLAGS, SPF_ROUTINE, SP_PACE } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { dice_draw_isiii } from './dice.mjs';
import { doings_new, haunts_doings, haunts_on, haunts_slot, haunts_stand } from './haunts.mjs';
import { sites_walkable, sites_field, sites_rim_refuses } from './sites.mjs';
import { stand_on, stand_ground, STAND_PIECE, STAND_LOIKA, STAND_PAWN, STAND_FRUIT } from './stand.mjs';
import { night_asleep } from './night.mjs';
import { habit_tick, habit_asleep } from './habit.mjs';
import { ease_env_fill, ease_step, ease_gone_step, ease_part } from './ease.mjs';
import { night_woke_take, night_eat_tick } from '../state/night.mjs';
import {
  game_cr_clear, game_cr_add, game_cr_haunts, game_cr_move, game_cr_face, game_cr_held, game_cr_go, game_cr_made, game_cr_doings,
  creature_spec_new,
} from '../state/creature.mjs';
import { day_part } from '../state/night.mjs';

const DETOUR_MAX = 4;         // a way round the others is taken when it is at most this much longer
const DX = [0, 0, -1, 1];     // up, down, left, right
const DY = [-1, 1, 0, 0];

// Scratch, fixed as C statics would be: her doings and haunts while she is made or sent, and the record haunts_stand hands to haunt_free.
const DOINGS = doings_new();
const MADE = creature_spec_new();   // the creature being made: its kind, tile and doings, handed to game_cr_add
const HAUNTS = new Int16Array(SLOT_N);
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

// A haunt's stand tile: ground she is let on (the place's reach, the inside of its ring) and nobody on it.
function haunt_free(ctx, x, y) {
  const grid = ctx.lv.grid;
  if (x < 1 || y < 1 || x >= grid.w - 1 || y >= grid.h - 1) return 0;
  if (!grid.reach[y * grid.w + x] || !stand_ground(ctx.lv, x, y)) return 0;
  return stand_on(ctx.g, ctx.lv, x, y, ctx.self) & (STAND_PIECE | STAND_LOIKA | STAND_PAWN | STAND_FRUIT) ? 0 : 1;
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
  return haunts_stand(cw.sites, site, haunt_free, FREE_CTX);
}

// ---------- arrival ----------
const WILD_ID = new Int16Array(CR_MAX);   // the ids of the creatures the place is made with, and each one's kind
const WILD_SP = new Uint8Array(CR_MAX);

// The creatures the cell holds now that keep a routine (the reference's `S.cr.filter(w => w.c === lay.cell && !w.cv)` when a place is
// first made, those with a routine: the others are not made here yet): those of the realm's list that are in this cell and not in its
// cave, in the list's order, as many as a place keeps; they have roamed in and out in the world turns (rules/roam.mjs). A game whose seed
// has no roam file has no list: the place's baked Loikas, as the cell was made. Their ids go to WILD_ID and their kinds to WILD_SP.
// Returns how many.
function creatures_wild(r, cw) {
  let n = 0;
  if (r.n === 0) {
    for (; n < cw.loika_n; n++) {
      WILD_ID[n] = cw.loika_id[n];
      WILD_SP[n] = 0;   // the baked place's list is its Loikas (store/creatures.mjs loika_id), the first kind of the table
    }
    return n;
  }
  for (let i = 0; i < r.n && n < CR_MAX; i++) {
    if ((SP_FLAGS[r.sp[i]] & SPF_ROUTINE) === 0 || r.cell[i] !== cw.cell || r.cv[i] !== 0) continue;
    WILD_SP[n] = r.sp[i];
    WILD_ID[n++] = r.id[i];
  }
  return n;
}
// The explorer arrives in the place: its wild Loikas are made and stand where their routine has them at this part of day. A Loika no haunt
// can hold is not placed here.
export function creatures_enter(g, lv) {
  const cw = lv.cw;
  sites_walkable(cw, lv);
  game_cr_clear(g);
  const rt = creatures_rt_part(g.spent, 0);
  const wild_n = creatures_wild(g.roster, cw);
  for (let n = 0; n < wild_n; n++) {
    const id = WILD_ID[n];
    if (night_asleep(g, id)) continue;   // she is a pod, on the ground or in the case
    const d = DOINGS;
    haunts_doings(cw.seed, id, d);
    const hs = HAUNTS.fill(NO_SITE);
    if (!haunts_on(cw.seed, id, cw.sites, d, g.days, hs)) continue;
    const slot = haunts_slot(d, rt);
    FREE_CTX.g = g;
    FREE_CTX.lv = lv;
    FREE_CTX.self = -1;
    const at = haunts_stand(cw.sites, hs[slot], haunt_free, FREE_CTX);
    if (at < 0) continue;
    MADE.id = id;
    MADE.sp = WILD_SP[n];
    MADE.x = at % TILE_KEY;
    MADE.y = (at / TILE_KEY) | 0;
    MADE.wary = d.wary;
    MADE.drive = d.drive;
    MADE.late = d.late;
    const i = game_cr_add(g, MADE);
    if (i < 0) continue;
    for (let s = 0; s < SLOT_N; s++) game_cr_haunts(g, i, s, hs[s]);
  }
}

// A place an old save lists the creatures of: they stand as the save has them (the reference keeps a place's creatures for the whole
// expedition, and a place with none has none), so none is made and none is left out. What a save does not hold is their doings and haunts:
// they are drawn here, for each of them as for a Loika made now (a Loika no haunt can hold keeps her tile and no haunt).
function creatures_take_list(g, lv) {
  const cw = lv.cw;
  sites_walkable(cw, lv);
  const pl = game_here(g);
  for (let i = 0; i < pl.cr_n; i++) {
    const d = DOINGS;
    haunts_doings(cw.seed, pl.cr_id[i], d);
    game_cr_doings(g, i, d.wary, d.drive, d.late);
    const hs = HAUNTS.fill(NO_SITE);
    if (!haunts_on(cw.seed, pl.cr_id[i], cw.sites, d, g.days, hs)) hs.fill(NO_SITE);
    haunts_saved(pl, cw.sites, i, hs);
    for (let s = 0; s < SLOT_N; s++) game_cr_haunts(g, i, s, hs[s]);
  }
}

// The haunts an old save gave her in place of the drawn ones: the tiles of the save's `ind.hs`, which the place holds in her haunts as -2 -
// tile (game_cr_token_hs). The reference keeps them as drawn the night she
// was made, while the draw above is for the night the save is at. Each tile is the place's site at that tile (the first in the list); a
// haunt the save has none for is none. She has the drawn haunts when the save gave none.
function haunts_saved(pl, sites, i, hs) {
  let any = 0;
  for (let s = 0; s < SLOT_N; s++) if (pl.cr_hs[i * SLOT_N + s] < NO_SITE) any = 1;
  if (!any) return;
  for (let s = 0; s < SLOT_N; s++) {
    const saved = pl.cr_hs[i * SLOT_N + s];
    hs[s] = NO_SITE;
    for (let k = 0; k < sites.n && saved < NO_SITE; k++) {
      if (sites.y[k] * TILE_KEY + sites.x[k] === -2 - saved) { hs[s] = k; break; }
    }
  }
}

// The explorer comes into a place: the first time, its wild Loikas are made and placed, or taken up from the save's list; after that they
// are where he left them (the reference keeps a place's creatures for the whole expedition).
export function creatures_arrive(g, lv) {
  if (!lv.cw || game_here(g).cr_made) return;
  if (game_here(g).cr_live) creatures_take_list(g, lv);
  else creatures_enter(g, lv);
  game_cr_made(g, g.slot);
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

// Every action that spends light moves the world a turn: each Loika keeps her routine, going to the haunt of the part of day it now is.
// Called after the clock has moved. `turned` is 1 when this action's light ended the day: the creatures take their turn in the night that
// ends, and keep the dawn for the next action (the reference runs the night's passing after the creatures' turn).
export function creatures_tick(g, lv, turned, step = NO_STEP) {
  const pl = game_here(g);
  const cw = lv.cw;
  const rt = turned ? RT_NIGHT : creatures_rt_part(g.spent, 1);
  step.turned = turned;
  ease_env_fill(g, lv, ease_part(g, turned));
  for (let i = 0; i < pl.cr_n; i++) {
    creature_hears(g, i, rt, turned, step);
    if (creature_action_taken(g, lv, i, rt, turned)) continue;
    ease_gone_step(g, i, ease_part(g, turned));
    if (pl.cr_go_part[i] !== rt) game_cr_go(g, i, rt, routine_spot(g, lv, cw, i, rt));
    const t = pl.cr_go_tile[i];
    if (t < 0) continue;
    const tx = t % TILE_KEY;
    const ty = (t / TILE_KEY) | 0;
    if (pl.cr_x[i] !== tx || pl.cr_y[i] !== ty) {
      path_step_toward(g, lv, i, tx, ty, SP_PACE[pl.cr_sp[i]]);
      if (tx !== pl.cr_x[i]) game_cr_face(g, i, Math.sign(tx - pl.cr_x[i]));
    }
  }
}
