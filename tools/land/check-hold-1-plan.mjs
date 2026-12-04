// The plan part of the hold-1 checker (rewrite-land-hold-1-3): land_plan (src/land/plan.mjs) against the reference's planOf
// (gen7/places.mjs
// :53), every key of the plan, twice: with the reference's cell terrain laid into the port's cell cache (the port's plan then reads the
// reference's tiles through its own reader), then with the port's own terrain all the way. A cell of water, an island or off the map has
// no plan: both answer null.
import { land_plan } from '../../src/land/plan.mjs';
import { land_cell_slot } from '../../src/land/cell.mjs';
import { STK_WORDS, ROLE_WORDS, PN } from '../../src/land/plan-k.mjs';
import { SIDE_UP, SIDE_DOWN, SIDE_LEFT, SIDE_RIGHT } from '../../src/land/edge.mjs';
import { ROAD_DEST_WORDS, ROAD_HEART_WORDS } from '../../src/land/roads-k.mjs';
import { KEY_SPAN } from '../../src/land/levels-k.mjs';
import { diff_record } from './ref.mjs';
import { diff_typed, fail } from './check-terrain-1-util.mjs';

const SIDE_WORD = { [SIDE_UP]: 'N', [SIDE_DOWN]: 'S', [SIDE_LEFT]: 'W', [SIDE_RIGHT]: 'E' };
const LAND_WORDS = ['meadow', 'pond', 'rock', 'wood'];
const num = (x) => (Number.isFinite(x) ? x : String(x));

// ---- the plan as a plain record (the parts both sides write the same way) ----

function pairs(list) {
  return list.map(([x, y]) => [x, y]);
}

function spot_view(plan, env, i) {
  const ST = env.C.pl.ST;
  const at = i * 40;
  const spot = {
    id: ST.words[plan.id[i]], kind: STK_WORDS[plan.kind[i]], flip: plan.flip[i] === 1, x: plan.x[i], y: plan.y[i], w: plan.w[i], h
      : plan.h[i],
      anchor: [plan.ax[i], plan.ay[i]],
    cells: [], role: ROLE_WORDS[plan.role[i]], spineDist: num(plan.spine_dist[i]), entryDist: num(plan.entry_dist[i]), candidates
      : plan.cands[i],
  };
  for (let k = 0; k < plan.nc[i]; k++) spot.cells.push({ x: plan.c_x[at + k], y: plan.c_y[at + k], k: String.fromCharCode(plan.c_k[at
    + k]) });
  if (plan.tier[i] >= 0) spot.tier = plan.tier[i];
  if (plan.dest[i] >= 0) spot.dest = ROAD_DEST_WORDS[plan.dest[i]];
  if (plan.role[i] === 1 && plan.tier[i] > 0) spot.seenFrom = plan.seen_x[i] >= 0 ? [plan.seen_x[i], plan.seen_y[i]] : null;
  return spot;
}

function ref_spot(spot) {
  const copy = { ...spot, cells: spot.cells.map((cell) => ({ x: cell.x, y: cell.y, k: cell.k })), spineDist: num(spot.spineDist), entryDist
    : num(spot.entryDist) };
  if (copy.seenFrom) copy.seenFrom = [copy.seenFrom[0], copy.seenFrom[1]];
  return copy;
}

// The record of the port's plan P in the shape of the reference's (the typed arrays left out: they are compared by their bits).
export function port_view(env, plan) {
  const view = {
    seed: env.C.seed, X: plan.X, Y: plan.Y, x0: plan.x0, y0: plan.y0, w: 26, h: 30, land: LAND_WORDS[plan.land], zw: 34, entries: [],
      samples: [],
      sightLine: [],
    wayups: [], spots: [], dest: plan.dest_kind >= 0 ? { kind: ROAD_DEST_WORDS[plan.dest_kind], heart: ROAD_HEART_WORDS[plan.dest_heart] }
      : null,
  };
  for (let i = 0; i < plan.entries.n; i++) {
    const entries = plan.entries;
    view.entries.push({ side: SIDE_WORD[entries.side[i]], at: [entries.x[i], entries.y[i]], run: [entries.from[i], entries.to[i]] });
  }
  for (let i = 0; i < plan.samples.n; i++) view.samples.push([plan.samples.x[i], plan.samples.y[i]]);
  for (let i = 0; i < plan.line.n; i++) view.sightLine.push([plan.line.x[i], plan.line.y[i]]);
  for (let i = 0; i < plan.ways.n; i++) view.wayups.push({ x: plan.ways.x[i], y: plan.ways.y[i], w: plan.ways.w[i], h: plan.ways.h[i] });
  for (let i = 0; i < plan.ns; i++) view.spots.push(spot_view(plan, env, i));
  if (plan.cand >= 0) view.overhangCandidates = plan.cand;
  return view;
}

function ref_view(plan) {
  return {
    seed: plan.seed, X: plan.X, Y: plan.Y, x0: plan.x0, y0: plan.y0, w: plan.w, h: plan.h, land: plan.land, zw: plan.zw,
      entries: plan.entries.map((entry) => ({ side: entry.side, at: [...entry.at], run: [...entry.run] })),
    samples: pairs(plan.samples), sightLine: pairs(plan.sightLine), wayups: plan.wayups.map((wayup) => ({ x: wayup.x, y: wayup.y, w
      : wayup.w, h: wayup.h })),
      spots: plan.spots.map(ref_spot),
    dest: plan.dest, ...(plan.overhangCandidates === undefined ? {} : { overhangCandidates: plan.overhangCandidates }),
  };
}

// null, or the first difference of one plan: its keys, the plain record, the byte tables and the distances' bits.
export function plan_diff(env, want, plan, what) {
  if (want === null || plan === null) return want === plan ? null : fail(`plan of ${what}: reference ${want === null ? 'none' : 'one'},
    port ${plan === null ? 'none' : 'one'}`);
  const keys = Object.keys(want).sort().join(',');
  if (keys !== 'X,Y,cliff,dent,dest,dsp,entries,grass,h,land,samples,seed,sightLine,solid,spine,spots,topGrass,w,wayups,x0,y0,zone,zw' &&
      keys !== 'X,Y,cliff,dent,dest,dsp,entries,grass,h,land,overhangCandidates,samples,seed,sightLine,solid,spine,spots,topGrass,'
        + 'w,wayups,x0,y0,zone,zw') {
    return fail(`plan keys of ${what}: ${keys}`);
  }
  const difference = diff_record(ref_view(want), port_view(env, plan));
  if (difference) return fail(`plan of ${what}: ${difference.key}`, difference.index);
  const bytes = [['spine', plan.spine], ['grass', plan.grass], ['topGrass', plan.top_grass], ['cliff', plan.cliff], ['solid', plan.solid],
    ['zone',
    plan.zone],
    ['dent', plan.dent], ['dsp', plan.dsp]];
  for (const [k, mine] of bytes) {
    const typed_difference = diff_typed(want[k], mine, k);
    if (typed_difference) return fail(`plan of ${what}: ${k}`, typed_difference.index);
  }
  return plan.over === 0 ? null : fail(`plan of ${what}: a table was full`, plan.over);
}

// ---- the reference's cell laid into the port's cell cache ----

function copy_list(to, from, keys) {
  to.n = from.length;
  from.forEach((row, i) => keys.forEach((k) => { to[k][i] = row[k]; }));
}

// The slot of the cell (X, Y) takes the reference's terrain, tops, land and lists; the plan then reads them through land_cell.
export function lay_cell(env, ct, slot_x, slot_y) {
  const ctx = env.C;
  const slot = land_cell_slot(slot_x, slot_y, ctx.cell_tags.length);
  const cell = ctx.cells[slot];
  cell.x0 = ct.x0;
  cell.y0 = ct.y0;
  cell.terrain.set(ct.terrain);
  cell.top.set(ct.top);
  cell.land.raised.set(ct.land.raised);
  copy_list(cell.wayups, ct.wayups, ['x', 'y', 'w', 'h']);
  copy_list(cell.falls, ct.falls || [], ['x', 'y']);
  cell.banks.n = 0;
  ctx.cell_tags[slot] = slot_y * KEY_SPAN + slot_x;
}

function forget(env, slot_x, slot_y) {
  env.C.pl.tags.fill(NaN);
  env.C.cell_tags[land_cell_slot(slot_x, slot_y, env.C.cell_tags.length)] = NaN;
}

function plan_cell(env, ref, seed, slot_x, slot_y) {
  const want = ref.places.planOf(seed, slot_x, slot_y);
  if (want !== null) lay_cell(env, ref.place.cellTerrain(seed, slot_x, slot_y), slot_x, slot_y);
  env.C.pl.tags.fill(NaN);
  const difference = plan_diff(env, want, land_plan(env.C, slot_x, slot_y), `${slot_x},${slot_y} on the reference's terrain`);
  if (difference) return difference;
  forget(env, slot_x, slot_y);
  return plan_diff(env, want, land_plan(env.C, slot_x, slot_y), `${slot_x},${slot_y} on the port's terrain`);
}

export function check_plans(env, ref, seed, cells) {
  for (const [slot_x, slot_y] of cells) {
    const difference = plan_cell(env, ref, seed, slot_x, slot_y);
    if (difference) return difference;
  }
  env.notes.push(`plans: seed ${seed} ${cells.length} cells, ${env.C.pl.made} plans made, ${PN} tiles a plan`);
  return null;
}
