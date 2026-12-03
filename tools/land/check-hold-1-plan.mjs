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

function spot_view(P, E, i) {
  const ST = E.C.pl.ST;
  const at = i * 40;
  const s = {
    id: ST.words[P.id[i]], kind: STK_WORDS[P.kind[i]], flip: P.flip[i] === 1, x: P.x[i], y: P.y[i], w: P.w[i], h: P.h[i],
      anchor: [P.ax[i], P.ay[i]],
    cells: [], role: ROLE_WORDS[P.role[i]], spineDist: num(P.spine_dist[i]), entryDist: num(P.entry_dist[i]), candidates: P.cands[i],
  };
  for (let k = 0; k < P.nc[i]; k++) s.cells.push({ x: P.c_x[at + k], y: P.c_y[at + k], k: String.fromCharCode(P.c_k[at + k]) });
  if (P.tier[i] >= 0) s.tier = P.tier[i];
  if (P.dest[i] >= 0) s.dest = ROAD_DEST_WORDS[P.dest[i]];
  if (P.role[i] === 1 && P.tier[i] > 0) s.seenFrom = P.seen_x[i] >= 0 ? [P.seen_x[i], P.seen_y[i]] : null;
  return s;
}

function ref_spot(s) {
  const r = { ...s, cells: s.cells.map((c) => ({ x: c.x, y: c.y, k: c.k })), spineDist: num(s.spineDist), entryDist: num(s.entryDist) };
  if (r.seenFrom) r.seenFrom = [r.seenFrom[0], r.seenFrom[1]];
  return r;
}

// The record of the port's plan P in the shape of the reference's (the typed arrays left out: they are compared by their bits).
export function port_view(E, P) {
  const view = {
    seed: E.C.seed, X: P.X, Y: P.Y, x0: P.x0, y0: P.y0, w: 26, h: 30, land: LAND_WORDS[P.land], zw: 34, entries: [], samples: [],
      sightLine: [],
    wayups: [], spots: [], dest: P.dest_kind >= 0 ? { kind: ROAD_DEST_WORDS[P.dest_kind], heart: ROAD_HEART_WORDS[P.dest_heart] } : null,
  };
  for (let i = 0; i < P.entries.n; i++) {
    const L = P.entries;
    view.entries.push({ side: SIDE_WORD[L.side[i]], at: [L.x[i], L.y[i]], run: [L.from[i], L.to[i]] });
  }
  for (let i = 0; i < P.samples.n; i++) view.samples.push([P.samples.x[i], P.samples.y[i]]);
  for (let i = 0; i < P.line.n; i++) view.sightLine.push([P.line.x[i], P.line.y[i]]);
  for (let i = 0; i < P.ways.n; i++) view.wayups.push({ x: P.ways.x[i], y: P.ways.y[i], w: P.ways.w[i], h: P.ways.h[i] });
  for (let i = 0; i < P.ns; i++) view.spots.push(spot_view(P, E, i));
  if (P.cand >= 0) view.overhangCandidates = P.cand;
  return view;
}

function ref_view(p) {
  return {
    seed: p.seed, X: p.X, Y: p.Y, x0: p.x0, y0: p.y0, w: p.w, h: p.h, land: p.land, zw: p.zw,
      entries: p.entries.map((e) => ({ side: e.side, at: [...e.at], run: [...e.run] })),
    samples: pairs(p.samples), sightLine: pairs(p.sightLine), wayups: p.wayups.map((a) => ({ x: a.x, y: a.y, w: a.w, h: a.h })),
      spots: p.spots.map(ref_spot),
    dest: p.dest, ...(p.overhangCandidates === undefined ? {} : { overhangCandidates: p.overhangCandidates }),
  };
}

// null, or the first difference of one plan: its keys, the plain record, the byte tables and the distances' bits.
export function plan_diff(E, want, P, what) {
  if (want === null || P === null) return want === P ? null : fail(`plan of ${what}: reference ${want === null ? 'none' : 'one'},
    port ${P === null ? 'none' : 'one'}`);
  const keys = Object.keys(want).sort().join(',');
  if (keys !== 'X,Y,cliff,dent,dest,dsp,entries,grass,h,land,samples,seed,sightLine,solid,spine,spots,topGrass,w,wayups,x0,y0,zone,zw' &&
      keys !== 'X,Y,cliff,dent,dest,dsp,entries,grass,h,land,overhangCandidates,samples,seed,sightLine,solid,spine,spots,topGrass,'
        + 'w,wayups,x0,y0,zone,zw') {
    return fail(`plan keys of ${what}: ${keys}`);
  }
  const d = diff_record(ref_view(want), port_view(E, P));
  if (d) return fail(`plan of ${what}: ${d.key}`, d.index);
  const bytes = [['spine', P.spine], ['grass', P.grass], ['topGrass', P.top_grass], ['cliff', P.cliff], ['solid', P.solid], ['zone',
    P.zone],
    ['dent', P.dent], ['dsp', P.dsp]];
  for (const [k, mine] of bytes) {
    const t = diff_typed(want[k], mine, k);
    if (t) return fail(`plan of ${what}: ${k}`, t.index);
  }
  return P.over === 0 ? null : fail(`plan of ${what}: a table was full`, P.over);
}

// ---- the reference's cell laid into the port's cell cache ----

function copy_list(to, from, keys) {
  to.n = from.length;
  from.forEach((a, i) => keys.forEach((k) => { to[k][i] = a[k]; }));
}

// The slot of the cell (X, Y) takes the reference's terrain, tops, land and lists; the plan then reads them through land_cell.
export function lay_cell(E, ct, X, Y) {
  const C = E.C;
  const s = land_cell_slot(X, Y, C.cell_tags.length);
  const c = C.cells[s];
  c.x0 = ct.x0;
  c.y0 = ct.y0;
  c.terrain.set(ct.terrain);
  c.top.set(ct.top);
  c.land.raised.set(ct.land.raised);
  copy_list(c.wayups, ct.wayups, ['x', 'y', 'w', 'h']);
  copy_list(c.falls, ct.falls || [], ['x', 'y']);
  c.banks.n = 0;
  C.cell_tags[s] = Y * KEY_SPAN + X;
}

function forget(E, X, Y) {
  E.C.pl.tags.fill(NaN);
  E.C.cell_tags[land_cell_slot(X, Y, E.C.cell_tags.length)] = NaN;
}

function plan_cell(E, ref, seed, X, Y) {
  const want = ref.places.planOf(seed, X, Y);
  if (want !== null) lay_cell(E, ref.place.cellTerrain(seed, X, Y), X, Y);
  E.C.pl.tags.fill(NaN);
  const a = plan_diff(E, want, land_plan(E.C, X, Y), `${X},${Y} on the reference's terrain`);
  if (a) return a;
  forget(E, X, Y);
  return plan_diff(E, want, land_plan(E.C, X, Y), `${X},${Y} on the port's terrain`);
}

export function check_plans(E, ref, seed, cells) {
  for (const [X, Y] of cells) {
    const d = plan_cell(E, ref, seed, X, Y);
    if (d) return d;
  }
  E.notes.push(`plans: seed ${seed} ${cells.length} cells, ${E.C.pl.made} plans made, ${PN} tiles a plan`);
  return null;
}
