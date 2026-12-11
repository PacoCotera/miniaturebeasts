// economy-flows-1: one expedition on the real rules, played by a bot. The bot only presses what a player presses (arrows, Call,
// the check button); the rules answer. Nothing here copies a rule. The one liberty: it turns in place (game_set_facing) to face a
// stone, cup or mark beside it, where the player's arrow would step onto a cup or mark.
import { expedition_press } from '../../../src/rules/expedition.mjs';
import { end_run } from '../../../src/rules/end.mjs';
import { finds_action } from '../../../src/rules/finds.mjs';
import { stones_left } from '../../../src/rules/stones.mjs';
import { marks_check_a } from '../../../src/rules/marks.mjs';
import { seen_is_seen } from '../../../src/rules/seen.mjs';
import { game_here, game_set_facing } from '../../../src/state/game.mjs';
import { cup_full } from '../../../src/state/pieces.mjs';
import { walk_check } from '../../../src/state/edge.mjs';
import { world_slot } from '../../../src/state/world.mjs';
import { realm_neighbour } from '../../../src/state/realm.mjs';
import { level_walks } from '../../../src/state/level.mjs';
import { weather_covers, weather_peak, weather_rain } from '../../../src/state/weather.mjs';
import { land_need, land_missing } from '../../../src/store/land.mjs';
import { fit_added } from '../../../src/rules/fit.mjs';
import { far_hold_cells } from '../../../src/rules/far-hold.mjs';
import { place_ensure } from './world.mjs';
import { game_here as here_of } from '../../../src/state/game.mjs';
import { feed_sees } from '../../../src/rules/feed.mjs';
import { night_fed_of, night_is_named, day_part } from '../../../src/state/night.mjs';
import { hold_pod_room } from '../../../src/rules/hold.mjs';
import { SP_FLAGS, SPF_ROUTINE, SPF_EATS } from '../../../src/data/species.mjs';
import { FEAT_BUSH } from '../../../src/data/walk.mjs';
import { CHECK_OFFER, CHECK_OFFER_HOLD, CHECK_TAKE_HER, ACT_WAIT } from '../../../src/data/codes.mjs';
import { PART_NIGHT } from '../../../src/data/day.mjs';
import {
  ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM, CHECK_PICK, CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_TAKE_CHARGE,
  CHECK_TAKE_DEW, CHECK_READ_MARK, CHECK_TAKE_TUFT, CHECK_PRESS_STONE, CHECK_PRESS_TREE, CHECK_FACE_STONE, CHECK_FACE_MARK, CHECK_PUSH, CHECK_POD, CHECK_DIG_POD,
} from '../../../src/data/codes.mjs';
import { DIR_DX, DIR_DY, WHY_OPEN, WHY_EDGE } from '../../../src/data/walk.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../../../src/data/pieces.mjs';
import { FEAT_SLAB, CAP, MAT_E, MAT_D, MAT_S, LEFT_CHARGE } from '../../../src/data/hold.mjs';
import { MAP_W, PHASE_PLACE, PHASE_MAP } from '../../../src/data/expedition.mjs';
import { PHASE_SEALED } from '../../../src/data/end.mjs';
import { DAY_LIGHT } from '../../../src/data/day.mjs';

const ACT_OF = [ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT];
const TAKES = new Set([CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_TAKE_CHARGE, CHECK_TAKE_DEW, CHECK_READ_MARK, CHECK_TAKE_TUFT, CHECK_PRESS_STONE, CHECK_PRESS_TREE, CHECK_PUSH, CHECK_POD, CHECK_DIG_POD]);
const key = (cell, x, y, d) => cell * 100000 + x * 1000 + y * 10 + d;

// Press and count what the hold gained or lost (by the act the bot meant), into ctx.log.
export function press(ctx, action, tag) {
  const g = ctx.g;
  const before = [g.hold.mat[0], g.hold.mat[1], g.hold.mat[2]], spent = g.spent, days = g.days;
  expedition_press(g, ctx.set.world, action);
  ctx.presses++;
  for (let k = 0; k < 3; k++) {
    const d = g.hold.mat[k] - before[k];
    if (d > 0 && ctx.lever && ((ctx.lever.cup2 && tag === 'dew') || (ctx.lever.tuft2 && tag === 'tuft')) && k === MAT_S && g.hold.mat[k] < CAP) { g.hold.mat[k] += 1; ctx.log.gain[k][tag + '-lever'] = (ctx.log.gain[k][tag + '-lever'] || 0) + 1; }
    if (d > 0) ctx.log.gain[k][tag] = (ctx.log.gain[k][tag] || 0) + d;
    else if (d < 0 && g.phase !== PHASE_SEALED) ctx.log.lost[k] += -d;
  }
  if (action === ACT_CALL && g.phase === PHASE_PLACE) {
    // economy-verify-1: a day the bot met a named wild one (a creature in sight the night has a name for) is a day it has notes to sharpen (SINK_SHARPEN)
    const pl = here_of(g);
    for (let i = 0; i < pl.cr_n; i++) if (pl.cr_hide[i] === 0 && night_is_named(g.night, pl.cr_id[i]) && feed_sees(g, pl.cr_id[i])) { (ctx.namedDays ??= new Set()).add(ctx.day); break; }
  }
  if (action === ACT_CALL && ctx.lever && ctx.lever.newkindD && g.phase === PHASE_PLACE) {
    // lever: a first sighting of a kind in a new place gives 1 Data (the kind is seen in this place for the first time in this game)
    const pl = here_of(g); ctx.kindSeen ??= new Set();
    for (let i = 0; i < pl.cr_n; i++) {
      const kk = pl.cr_sp[i] + ':' + g.cell;
      if (pl.cr_hide[i] === 0 && !ctx.kindSeen.has(kk) && feed_sees(g, pl.cr_id[i])) { ctx.kindSeen.add(kk); if (g.hold.mat[MAT_D] < CAP) { g.hold.mat[MAT_D] += 1; ctx.log.gain[MAT_D]['kind-lever'] = (ctx.log.gain[MAT_D]['kind-lever'] || 0) + 1; } }
    }
  }
  return g.spent !== spent || g.days !== days;
}

function load_around(ctx) {
  const { g, set } = ctx;
  const cells = land_missing(set.world, land_need(g, set.world.realm, set.has));
  for (const c of cells) place_ensure(set, c);
  if (cells.length && g.phase !== 0) { fit_added(g, set.world, cells); far_hold_cells(g, set.world, cells); }
}

// What is worth taking in this place right now, as stand-by features: [{x, y, kind, slot}] of what the place has to give.
function wanted(ctx, lv) {
  const { g } = ctx, piece = game_here(g).piece, out = [];
  for (let s = 0; s < lv.feat_n; s++) {
    const k = lv.feat_kind[s], x = lv.feat_x[s], y = lv.feat_y[s];
    if (k === FEAT_STONE) {
      if (g.hold.mat[MAT_E] >= CAP || !seen_is_seen(g, lv, x, y)) continue;
      const left = stones_left(g, lv, s);
      if (left !== 0) {
        if (left !== LEFT_CHARGE && !ctx.pol.warm_ok) continue;   // the storm-chaser goes only for a storm's charge
        out.push({ x, y, s, kind: k });
      }
    } else if (k === FEAT_MARK) {
      if (seen_is_seen(g, lv, x, y) && marks_check_a(g, lv, s) > 0) out.push({ x, y, s, kind: k });
    } else if (k === FEAT_CUP) {
      if (g.hold.mat[MAT_S] < CAP && seen_is_seen(g, lv, x, y) && cup_full(lv, piece, s)) out.push({ x, y, s, kind: k });
    } else if (k === FEAT_SLAB) {
      if (seen_is_seen(g, lv, x, y) && !ctx.tried.has(g.cell * 10000 + y * 100 + x)) out.push({ x, y, s, kind: k, once: 1 });
    }
  }
  const pods = game_here(g).pod;
  for (let i = 0; i < pods.count; i++) {
    const x = pods.x[i], y = pods.y[i];
    if (pods.hid[i] === 0 && pods.loika[i] === -1 && g.hold.pod_n < ctx.pods_max && !ctx.tried.has(g.cell * 10000 + y * 100 + x)) out.push({ x, y, s: i, kind: 99, once: 1 });
  }
  return out;
}

// the shortest path of steps (directions) from (sx, sy) to any tile of `goals` (a Set of y * 64 + x), over what walk_check opens.
function bfs(ctx, lv, sx, sy, goals, edge_dir = -1) {
  const w = lv.grid.width, h = lv.grid.height, bad = ctx.bad;
  const prev = new Map([[sy * 64 + sx, -1]]);
  const q = [[sx, sy]];
  for (let qi = 0; qi < q.length; qi++) {
    const [x, y] = q[qi];
    const here = y * 64 + x;
    if (goals.has(here) && qi > 0 || (goals.has(here) && edge_dir < 0)) return rebuild(prev, here, w);
    for (let d = 0; d < 4; d++) {
      const nx = x + DIR_DX[d], ny = y + DIR_DY[d];
      if (edge_dir >= 0 && goals.has(here) && d === edge_dir) return rebuild(prev, here, w).concat([d]);
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const to = ny * 64 + nx;
      if (prev.has(to) || bad.has(key(ctx.g.cell, nx, ny, 9))) continue;
      if (walk_check(lv, x, y, d) !== WHY_OPEN) continue;
      prev.set(to, d);
      q.push([nx, ny]);
    }
  }
  return null;
}
function rebuild(prev, at, w) {
  const path = [];
  for (let d = prev.get(at); d !== -1; d = prev.get(at)) { path.push(d); at -= DIR_DX[d] + DIR_DY[d] * 64; }
  return path.reverse();
}

// A try at what is in front: the check button's own label says what it would do.
function act_here(ctx, lv) {
  const { g, set } = ctx;
  const code = finds_action(g, lv, set.world);
  if (code === CHECK_PICK && ctx.pol.fruit && g.hold.mat[MAT_S] < CAP - 1) { press(ctx, ACT_CONFIRM, 'fruit-pick'); return true; }
  if (ctx.hunting && (code === CHECK_PRESS_STONE || code === CHECK_PRESS_TREE)) return false;   // the fruit in the hand is for her
  if (TAKES.has(code)) {
    const k = key(g.cell, g.x, g.y, g.facing) + g.trip.turn * 1e9;
    if (ctx.bad.has(k)) return false;
    const tag = code === CHECK_TAKE_CHARGE ? 'stone' : code === CHECK_READ_MARK ? 'mark' : code === CHECK_TAKE_DEW ? 'dew' : code === CHECK_TAKE_TUFT ? 'tuft'
      : code === CHECK_PRESS_STONE || code === CHECK_PRESS_TREE ? 'press' : code === CHECK_PUSH ? 'slab' : 'other';
    const moved = press(ctx, ACT_CONFIRM, tag);
    if (!moved) ctx.bad.add(k);
    return true;
  }
  return false;
}

function face_and_act(ctx, lv, f) {
  const { g } = ctx;
  for (let d = 0; d < 4; d++) {
    if (g.x + DIR_DX[d] !== f.x || g.y + DIR_DY[d] !== f.y) continue;
    game_set_facing(g, d);
    return act_here(ctx, lv);
  }
  return false;
}

function stands_of(lv, ctx, list) {
  const goals = new Map();
  for (const f of list) for (let d = 0; d < 4; d++) {
    const x = f.x - DIR_DX[d], y = f.y - DIR_DY[d];
    if (x < 0 || y < 0 || x >= lv.grid.width || y >= lv.grid.height) continue;
    if (!level_walks(lv, y * lv.grid.width + x) || lv.grid.reach[y * lv.grid.width + x] === 0) continue;
    goals.set(y * 64 + x, f);
  }
  return goals;
}

// Look around: walk to the next of a coarse grid of lookout tiles and Call there (the veil lifts round him). Returns 1 when a step was made.
function sweep_step(ctx, lv) {
  const { g } = ctx, w = lv.grid.width, h = lv.grid.height;
  const mine = (ctx.swept[g.cell] ??= { spots: null });
  if (!mine.spots) {
    mine.spots = new Set();
    for (let y = 4; y < h; y += 8) for (let x = 4; x < w; x += 8) {
      let best = -1, bd = 99;
      for (let yy = Math.max(0, y - 3); yy < Math.min(h, y + 4); yy++) for (let xx = Math.max(0, x - 3); xx < Math.min(w, x + 4); xx++) {
        const i = yy * w + xx;
        if (level_walks(lv, i) && lv.grid.reach[i] && Math.abs(xx - x) + Math.abs(yy - y) < bd) { bd = Math.abs(xx - x) + Math.abs(yy - y); best = yy * 64 + xx; }
      }
      if (best >= 0) mine.spots.add(best);
    }
  }
  if (!mine.spots.size) return 0;
  const here = g.y * 64 + g.x;
  if (mine.spots.has(here)) { mine.spots.delete(here); press(ctx, ACT_CALL, 'call'); return 1; }
  const path = bfs(ctx, lv, g.x, g.y, mine.spots);
  if (!path || !path.length) { mine.spots.clear(); return 0; }
  const px = g.x, py = g.y;
  press(ctx, ACT_OF[path[0]], 'walk');
  if (g.x === px && g.y === py) ctx.bad.add(key(g.cell, px + DIR_DX[path[0]], py + DIR_DY[path[0]], 9));
  return 1;
}

// ---- the fed-Loika route, played with the real presses: a wild named Loika in sight, fruit from a bush, offer it, stay the night, take her pod up.
const abs_light = (g) => g.days * DAY_LIGHT + g.spent;
function loika_target(ctx) {
  const { g } = ctx, pl = here_of(g);
  let best = -1, bd = 1e9;
  for (let i = 0; i < pl.cr_n; i++) {
    const id = pl.cr_id[i], sp = pl.cr_sp[i];
    if ((SP_FLAGS[sp] & SPF_ROUTINE) === 0 || (SP_FLAGS[sp] & SPF_EATS) === 0 || pl.cr_hide[i] !== 0) continue;
    if (night_fed_of(g.night, id) || !night_is_named(g.night, id) || !feed_sees(g, id)) continue;
    const d = Math.abs(pl.cr_x[i] - g.x) + Math.abs(pl.cr_y[i] - g.y);
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
// One step of the hunt: fruit from the nearest bush, then to her side and offer. Returns 1 when it pressed or walked, 0 when there is nothing to hunt.
function hunt_step(ctx, lv) {
  const { g, set } = ctx;
  if (!hold_pod_room(g)) return 0;
  const cell = g.cell;
  ctx.hunt_n ??= {};
  if ((ctx.hunt_n[cell] || 0) > 120) return 0;
  const i = loika_target(ctx);
  if (i < 0) return 0;
  const pl = here_of(g), id = pl.cr_id[i], here = g.y * 64 + g.x;
  let goals, target;
  if (!g.carry) {
    const bushes = [];
    for (let s = 0; s < lv.feat_n; s++) if (lv.feat_kind[s] === FEAT_BUSH && !pl.bare[s] && seen_is_seen(g, lv, lv.feat_x[s], lv.feat_y[s])) bushes.push({ x: lv.feat_x[s], y: lv.feat_y[s] });
    if (!bushes.length) return 0;
    goals = stands_of(lv, ctx, bushes);
    target = 'bush';
  } else { goals = stands_of(lv, ctx, [{ x: pl.cr_x[i], y: pl.cr_y[i] }]); target = 'her'; }
  ctx.hunt_n[cell] = (ctx.hunt_n[cell] || 0) + 1;
  ctx.hunting = true;
  if (!ctx.hunt0) ctx.hunt0 = { light: abs_light(g), fruit: 0, presses: ctx.presses };
  if (goals.has(here)) {
    const f = goals.get(here);
    for (let d = 0; d < 4; d++) if (g.x + DIR_DX[d] === f.x && g.y + DIR_DY[d] === f.y) game_set_facing(g, d);
    const code = finds_action(g, lv, set.world);
    if (target === 'bush') {
      if (code !== CHECK_PICK) { ctx.hunt_n[cell] += 20; return 0; }
      press(ctx, ACT_CONFIRM, 'fruit-hunt'); ctx.hunt0.fruit++;
      return 1;
    }
    if (code !== CHECK_OFFER && code !== CHECK_OFFER_HOLD) { ctx.hunt_n[cell] += 10; press(ctx, ACT_WAIT, 'wait'); return 1; }
    press(ctx, ACT_CONFIRM, 'offer');
    if (night_fed_of(g.night, id)) {
      ctx.pending = { id, cell, hunt: ctx.hunt0, offer_light: abs_light(g), offer_presses: ctx.presses };
      ctx.hunt0 = null; ctx.hunting = false;
    }
    return 1;
  }
  const path = bfs(ctx, lv, g.x, g.y, new Set([...goals.keys()].filter((k) => k !== here)));
  if (!path || !path.length) { ctx.hunt_n[cell] += 30; return 0; }
  const px = g.x, py = g.y;
  press(ctx, ACT_OF[path[0]], 'walk');
  if (g.x === px && g.y === py) ctx.bad.add(key(g.cell, px + DIR_DX[path[0]], py + DIR_DY[path[0]], 9));
  return 1;
}

// The night with a fed Loika: work the place till dusk, camp (Wait) into the night, take her pod up, camp on to the next day.
// Writes the pod's row into ctx.podlog. Returns when the day has turned (or the walk broke).
export function overnight(ctx, day0) {
  const { g, set } = ctx, p = ctx.pending, lv = () => set.world.lv[g.slot];
  const alive = () => g.phase === PHASE_PLACE && g.days === day0 && g.strike.dark === 0 && g.dock.exp_shield > 0;
  work_place(ctx, 520);
  for (let w = 0; w < 700 && alive() && day_part(g.spent) < PART_NIGHT; w++) press(ctx, ACT_WAIT, 'wait');
  const row = { seed: ctx.seed, fed_day: day0, hunt_light: p.offer_light - p.hunt.light, fruit: p.hunt.fruit, taken: 0 };
  row.why = alive() ? '' : (g.days !== day0 ? 'day-turned' : g.strike.dark !== 0 ? 'strike' : 'shield');
  if (alive()) {
    const pods = here_of(g).pod;
    let at = -1;
    for (let i = 0; i < pods.count; i++) if (pods.loika[i] === p.id) at = i;
    if (at < 0) row.why = 'no-pod-here';
    if (at >= 0) {
      const goals = stands_of(lv(), ctx, [{ x: pods.x[at], y: pods.y[at] }]);
      for (let n = 0; n < 120 && alive(); n++) {
        const here = g.y * 64 + g.x;
        if (goals.has(here)) {
          const f = goals.get(here);
          for (let d = 0; d < 4; d++) if (g.x + DIR_DX[d] === f.x && g.y + DIR_DY[d] === f.y) game_set_facing(g, d);
          if (finds_action(g, lv(), set.world) !== CHECK_TAKE_HER) { press(ctx, ACT_WAIT, 'wait'); continue; }   // another creature on her bed: wait for it to go
          press(ctx, ACT_CONFIRM, 'take-her'); press(ctx, ACT_CONFIRM, 'take-her');
          break;
        }
        const path = bfs(ctx, lv(), g.x, g.y, new Set([...goals.keys()].filter((k) => k !== here)));
        if (!path || !path.length) { row.why = 'no-way'; break; }
        const px = g.x, py = g.y;
        press(ctx, ACT_OF[path[0]], 'walk');
        if (g.x === px && g.y === py) ctx.bad.add(key(g.cell, px + DIR_DX[path[0]], py + DIR_DY[path[0]], 9));   // a creature stands in the way
      }
      if (!hold_pod_room(g)) row.why = 'case-full';
      for (let i = 0; i < g.hold.pod_n; i++) if (g.hold.pod_loika[i] === p.id) { row.taken = 1; row.take_light = abs_light(g) - p.hunt.light; }
    }
  }
  for (let w = 0; w < 400 && alive(); w++) press(ctx, ACT_WAIT, 'wait');
  row.days_out = g.days - day0;
  (ctx.podlog ??= []).push(row);
  ctx.pending = null;
}

// Work the place he stands in until the light mark `until`, or nothing here is worth the walk. Returns 'done' or 'light'.
export function work_place(ctx, until) {
  const { g, set } = ctx;
  const lv = set.world.lv[g.slot];
  const called = ctx.called;
  let guard = 0;
  if (!called.has(g.cell)) { called.add(g.cell); press(ctx, ACT_CALL, 'call'); }
  while (g.phase === PHASE_PLACE && g.spent < until && guard++ < 400 && g.dock.exp_shield > 0 && g.strike.dark === 0) {
    if (ctx.route && !ctx.pending && hunt_step(ctx, lv)) continue;
    ctx.hunting = false;
    if (act_here(ctx, lv)) continue;
    const list = wanted(ctx, lv);
    if (!list.length) {
      if (ctx.pol.sweep && sweep_step(ctx, lv)) continue;
      return 'done';
    }
    const goals = stands_of(lv, ctx, list);
    const here = g.y * 64 + g.x;
    if (goals.has(here)) {
      const f = goals.get(here);
      if (f.once) ctx.tried.add(g.cell * 10000 + f.y * 100 + f.x);
      if (face_and_act(ctx, lv, f)) continue;
      if (!f.once) ctx.bad.add(key(g.cell, g.x, g.y, 9));
      continue;
    }
    const path = bfs(ctx, lv, g.x, g.y, new Set([...goals.keys()].filter((k) => k !== here)));
    if (!path || !path.length) return 'done';
    const px = g.x, py = g.y;
    press(ctx, ACT_OF[path[0]], 'walk');
    if (g.x === px && g.y === py && g.phase === PHASE_PLACE) { const nx = px + DIR_DX[path[0]], ny = py + DIR_DY[path[0]]; ctx.bad.add(key(g.cell, nx, ny, 9)); }
    if (guard % 12 === 0) press(ctx, ACT_CALL, 'call');
  }
  return g.spent >= until ? 'light' : 'done';
}

// Cross out of the place toward a neighbouring cell: walk to an edge tile and press on.
export function leave_toward(ctx, dir) {
  const { g, set } = ctx;
  const lv = set.world.lv[g.slot];
  const cell = g.cell;
  load_around(ctx);
  const goals = new Set();
  for (let y = 0; y < lv.grid.height; y++) for (let x = 0; x < lv.grid.width; x++) {
    if (level_walks(lv, y * lv.grid.width + x) && walk_check(lv, x, y, dir) === WHY_EDGE && !ctx.bad.has(key(cell, x, y, 8 + dir * 0))) goals.add(y * 64 + x);
  }
  let guard = 0;
  while (g.phase === PHASE_PLACE && g.cell === cell && guard++ < 200) {
    const here = g.y * 64 + g.x;
    if (goals.has(here)) {
      press(ctx, ACT_OF[dir], 'cross');
      if (g.cell !== cell) return true;
      goals.delete(here);
      continue;
    }
    const path = bfs(ctx, lv, g.x, g.y, goals, -1);
    if (!path || !path.length) return false;
    const px = g.x, py = g.y;
    press(ctx, ACT_OF[path[0]], 'walk');
    if (g.x === px && g.y === py) ctx.bad.add(key(cell, px + DIR_DX[path[0]], py + DIR_DY[path[0]], 9));
  }
  return g.cell !== cell;
}

// The map's distance (cells) of two cells.
export const cdist = (a, b) => Math.abs((a % MAP_W) - (b % MAP_W)) + Math.abs(((a / MAP_W) | 0) - ((b / MAP_W) | 0));

// Is a storm over this cell's column now?
export function storm_over(g, cell) { return !!weather_covers(g.weather, cell % MAP_W); }
export function peak_over(g, cell) { return !!weather_peak(g.weather, cell % MAP_W); }
export function rain_over(g, cell) { return !!weather_rain(g.weather, cell % MAP_W); }
export { end_run, DAY_LIGHT, PHASE_PLACE, PHASE_MAP, PHASE_SEALED, world_slot, realm_neighbour };
