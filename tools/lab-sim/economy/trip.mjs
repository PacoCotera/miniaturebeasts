// economy-flows-1: one expedition of a player (set out, walk the realm by the player's rule, come home, End), on the real rules.
import {
  press, work_place, overnight, leave_toward, cdist, storm_over, peak_over, end_run, PHASE_PLACE, PHASE_MAP, PHASE_SEALED, DAY_LIGHT,
} from './field.mjs';
import { ACT_CONFIRM, ACT_WAIT } from '../../../src/data/codes.mjs';
import { DIR_DX, DIR_DY } from '../../../src/data/walk.mjs';
import { expedition_next } from '../../../src/rules/expedition.mjs';
import { map_in_range } from '../../../src/rules/map.mjs';
import { realm_neighbour } from '../../../src/state/realm.mjs';
import { land_need, land_missing } from '../../../src/store/land.mjs';
import { place_ensure } from './world.mjs';
import { MAP_W } from '../../../src/data/expedition.mjs';

const DIRS = [0, 1, 2, 3];

function open_cell(ctx, to) {
  const { set, g } = ctx, realm = set.world.realm;
  if (to < 0 || !realm.pass[to] || realm.island[to] || realm.water[to] || set.has[to] !== 1) return false;
  place_ensure(set, to);
  return map_in_range(g, to) === 1 || map_in_range(g, to) === true;
}

// The shortest way home over cells the player may cross (a list of directions), or null.
function way_home(ctx, from, to) {
  if (from === to) return [];
  const prev = new Map([[from, -1]]), q = [from];
  for (let i = 0; i < q.length; i++) {
    const c = q[i];
    for (const d of DIRS) {
      const n = realm_neighbour(c, d);
      if (prev.has(n) || !open_cell(ctx, n)) continue;
      prev.set(n, c * 4 + d);
      if (n === to) { const out = []; for (let at = n; prev.get(at) !== -1; at = (prev.get(at) / 4) | 0) out.push(prev.get(at) % 4); return out.reverse(); }
      q.push(n);
    }
  }
  return null;
}

// What the player's rule makes of the next cell: higher is better, null is never.
function score(ctx, cell, to) {
  const { g, pol } = ctx;
  if (to === g.start_cell && ctx.visited.size > 1) return -5;
  const far = cdist(to, g.start_cell);
  if (far > ctx.reach) return null;
  if (pol.avoid_storm && storm_over(g, to)) return null;
  let s = ctx.visited.has(to) ? -3 : 3;
  if (ctx.prev && ctx.prev.has(to)) s -= 1.5;   // a player varies the way: the places of the last expedition are no candidates for what the sun warmed
  if (pol.chase) { if (storm_over(g, to)) s += 6; if (peak_over(g, to)) s += 2; s += far * 0.5; }
  return s - far * (pol.chase ? 0 : 0.7);
}

// One expedition. `until`: the light mark (of the day's 600) to be back at the start by. Returns the log of it.
export function expedition(ctx, until) {
  const { g, set } = ctx;
  ctx.log = { storm: 0, gain: [{}, {}, {}], lost: [0, 0, 0], places: 0, crossings: 0, hits: 0, broke: 0, ended: 0, pods: g.hold.pod_n };
  ctx.visited = new Set(); ctx.called = new Set(); ctx.bad = new Set(); ctx.tried = new Set(); ctx.swept = {}; ctx.presses = 0; ctx.pods_max ??= 2; ctx.pending = null; ctx.hunt0 = null; ctx.hunt_n = {}; ctx.hunting = false;
  const day0 = g.days, shield0 = g.dock.exp_shield;
  // the sealed screen's "Next expedition", then the start map: set out from the cell the cursor is on
  if (g.phase === PHASE_SEALED) expedition_next(g, set.world);
  for (const c of land_missing(set.world, land_need(g, set.world.realm, set.has))) place_ensure(set, c);
  press(ctx, ACT_CONFIRM, 'setout');
  if (g.phase !== PHASE_MAP) return ctx.log;
  press(ctx, ACT_CONFIRM, 'enter');
  ctx.visited.add(g.cell);
  const start = g.start_cell;
  // late in the day: camp at the start place until the night has passed (the Wait row, one light each)
  if (until - g.spent < 120 && g.spent >= 440) {
    for (let w = 0; w < 400 && g.days === day0 && g.phase === PHASE_PLACE && g.strike.dark === 0; w++) press(ctx, ACT_WAIT, 'wait');
    ctx.log.camp = 1;
  }
  let guard = 0;
  while (g.phase === PHASE_PLACE && guard++ < 60) {
    if (storm_over(g, g.cell)) ctx.log.storm = 1;
    work_place(ctx, until);
    if (ctx.pending && g.cell === ctx.pending.cell) overnight(ctx, day0);
    const broke = g.strike.dark !== 0 || g.dock.exp_shield <= 0;
    if (broke) { ctx.log.broke = 1; break; }
    if (g.days !== day0) break;
    // is it time to turn home? the way back costs about 35 light a place
    const home = way_home(ctx, g.cell, start);
    const back = home ? home.length * 35 : 0;
    const left = until - g.spent;
    let next = null;
    if (left > back + 60) {
      let best = null;
      for (const d of DIRS) {
        const to = realm_neighbour(g.cell, d);
        if (!open_cell(ctx, to)) continue;
        const s = score(ctx, g.cell, to);
        if (s === null) continue;
        if (best === null || s > best.s) best = { s, d, to };
      }
      if (best && best.s > -4) next = best;
    }
    const dir = next ? next.d : (home && home.length ? home[0] : -1);
    if (dir < 0) break;
    if (!leave_toward(ctx, dir)) { ctx.bad.add('x' + g.cell + dir); if (!next) break; continue; }
    ctx.log.crossings++;
    ctx.visited.add(g.cell);
    ctx.called.delete(g.cell);
  }
  ctx.log.places = ctx.visited.size;
  ctx.prev = new Set(ctx.visited);
  ctx.log.hits = g.strike.hits;
  if (g.phase === PHASE_PLACE || g.phase === PHASE_MAP) {
    // home: walk the cells back if the guard let go early
    let g2 = 0;
    while (g.cell !== start && g.phase === PHASE_PLACE && g2++ < 30) {
      const home = way_home(ctx, g.cell, start);
      if (!home || !home.length || !leave_toward(ctx, home[0])) break;
    }
    ctx.log.held = [g.hold.mat[0], g.hold.mat[1], g.hold.mat[2]];
    end_run(g, set.world);
    ctx.log.ended = 1;
  }
  ctx.log.light = g.spent;
  ctx.log.days = g.days - day0;
  ctx.log.shield = [shield0, g.dock.exp_shield];
  return ctx.log;
}
export { DAY_LIGHT, PHASE_SEALED };
