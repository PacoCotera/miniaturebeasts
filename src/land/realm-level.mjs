// The realm's levels (gen7/world.mjs:176-276, 322-341): the raising height of a slot, the level of a cell, water's eight neighbours
// held low, closeLevels,
// fixSaddles, levelZones, mergeSmallZones and joinSouth. Levels are whole numbers on a byte a cell (0 or 1).
// A zone's cells are a run in one array: zones.cells holds every zone's cells one after the other (the flood's queue is the list),
// zones.start[z]
// and zones.count[z] bound zone z. The reference's `pass` function is a byte a cell here (1 where a cell can be walked: dry, or a
// ford).
// The reference's Maps are arrays by zone number: the size of a group, the border count of a zone. The order a Map gives (first
// insertion) is kept where it
// can change a result; the two sorts of the join (groups by size, zones by border) are total orders, so no tie is left to the sort.

import { num_sort } from './num.mjs';
import { MW, MH, NR, RW, RH, SLOT_COUNT, RAISE_LINE, QUANTILE_MIN, QUANTILE_MAX, clamp } from './realm-k.mjs';
import { slot_cells, realm_jit, run_sort, run_quantile } from './realm-level-slot.mjs';
import { L_WATER, SADDLE_SCANS, MERGE_ROUNDS, JOIN_ROUNDS, NB8_DX, NB8_DY, SIDE_DX, SIDE_DY } from './realm-level-k.mjs';

const SLOT_N = MW * MH;

// ---- the closure ----

function lower(lv, c, n) {
  if (lv[n] + 1 < lv[c]) lv[c] = lv[n] + 1;
}

function close_down(lv, c, x, y, W) {
  if (x > 0) lower(lv, c, c - 1);
  if (x > 0 && y > 0) lower(lv, c, c - W - 1);
  if (y > 0) lower(lv, c, c - W);
  if (x < W - 1 && y > 0) lower(lv, c, c - W + 1);
}

function close_up(lv, c, x, y, W, H) {
  if (x < W - 1) lower(lv, c, c + 1);
  if (x < W - 1 && y < H - 1) lower(lv, c, c + W + 1);
  if (y < H - 1) lower(lv, c, c + W);
  if (x > 0 && y < H - 1) lower(lv, c, c + W - 1);
}

// closeLevels: two raster passes, so that every pair of 8-neighbours differs by at most 1; it only lowers cells.
export function level_close(lv, W, H) {
  for (let c = 0; c < W * H; c++) close_down(lv, c, c % W, (c / W) | 0, W);
  for (let c = W * H - 1; c >= 0; c--) close_up(lv, c, c % W, (c / W) | 0, W, H);
}

// isSaddle(lv, a, W): the 2 x 2 block at a has equal diagonals and different sides.
export function level_saddle(lv, a, W) {
  const b = a + 1;
  const c = a + W;
  const d = a + W + 1;
  return lv[a] === lv[d] && lv[b] === lv[c] && lv[a] !== lv[b];
}

function saddle_scan(lv, W, H) {
  let fixed = 0;
  for (let y = 0; y < H - 1; y++) {
    for (let x = 0; x < W - 1; x++) {
      const a = y * W + x;
      if (!level_saddle(lv, a, W)) continue;
      if (lv[a] > lv[a + 1]) lv[a + W + 1]--;
      else lv[a + W]--;
      fixed++;
    }
  }
  return fixed;
}

// fixSaddles: lowers the higher pair's larger-index cell of each saddle and closes again, up to 64 scans.
export function level_fix_saddles(lv, W, H) {
  for (let k = 0; k < SADDLE_SCANS; k++) {
    if (!saddle_scan(lv, W, H)) return;
    level_close(lv, W, H);
  }
}

// ---- zones ----

// A record for zones over at most cap cells: id (a cell's zone, -1 for none), cells (every zone's cells, run after run), start, count,
// lv (a zone's level), n.
export function zones_new(cap) {
  return {
    n: 0, id: new Int32Array(cap), cells: new Int32Array(cap),
    start: new Int32Array(cap), count: new Int32Array(cap), lv: new Uint8Array(cap),
  };
}

// Floods the zone of s from cell s over the cells that ok lets through and that hold s's level; t is where its run starts in Z.cells.
// Returns where it ends.
function zone_fill(Z, ok, lv, W, H, s, t0) {
  const z = Z.n;
  let t = t0;
  Z.cells[t++] = s;
  Z.id[s] = z;
  for (let h = t0; h < t; h++) {
    const c = Z.cells[h];
    for (let k = 0; k < 4; k++) {
      const X = (c % W) + SIDE_DX[k];
      const Y = ((c / W) | 0) + SIDE_DY[k];
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const d = Y * W + X;
      if (Z.id[d] < 0 && ok[d] && lv[d] === lv[s]) {
        Z.id[d] = z;
        Z.cells[t++] = d;
      }
    }
  }
  Z.start[z] = t0;
  Z.count[z] = t - t0;
  Z.lv[z] = lv[s];
  Z.n++;
  return t;
}

// levelZones: 4-connected groups of walkable cells of one level, found in cell order.
export function level_zones(Z, ok, lv, W, H) {
  const N = W * H;
  Z.id.fill(-1, 0, N);
  Z.n = 0;
  let t = 0;
  for (let s = 0; s < N; s++) {
    if (Z.id[s] >= 0 || !ok[s]) continue;
    t = zone_fill(Z, ok, lv, W, H, s, t);
  }
}

// The walkable bytes of the realm: not water, or a ford.
function fill_ok(ok, land, ford, n) {
  for (let c = 0; c < n; c++) ok[c] = land[c] !== L_WATER || ford[c] === 1 ? 1 : 0;
}

// ---- the work record of the zones' passes ----

export function level_work_new() {
  return {
    z: zones_new(NR), ok: new Uint8Array(NR), loc: new Uint8Array(SLOT_N), cells: new Int32Array(SLOT_N),
    uS: new Int32Array(SLOT_N), uA: new Int32Array(SLOT_N), ne: 0,
    ea: new Int32Array(2 * SLOT_N), eb: new Int32Array(2 * SLOT_N), esf: new Uint8Array(2 * SLOT_N),
    size: new Int32Array(SLOT_N), glist: new Int32Array(SLOT_N), ng: 0, cdone: new Uint8Array(SLOT_N), gs: new Int32Array(SLOT_N),
    tz: new Int32Array(SLOT_N), ord: new Int32Array(SLOT_N), tmp: new Int32Array(SLOT_N),
    to: 0, mixed: false, wet: false, dry: new Int32Array(SLOT_N), run: new Int32Array(SLOT_N), e0_s: new Float64Array(SLOT_COUNT),
  };
}

// ---- small zones ----

function near_water(land, W, H, c) {
  const x = c % W;
  const y = (c / W) | 0;
  for (let k = 0; k < 8; k++) {
    const X = x + NB8_DX[k];
    const Y = y + NB8_DY[k];
    if (X >= 0 && Y >= 0 && X < W && Y < H && land[Y * W + X] === L_WATER) return true;
  }
  return false;
}

// What the zones beside cell c are: the level of the first (wk.to), whether the others differ (wk.mixed); wk.wet if c is beside water.
function cell_look(wk, land, W, H, z, c) {
  const Z = wk.z;
  if (near_water(land, W, H, c)) wk.wet = true;
  for (let k = 0; k < 4; k++) {
    const X = (c % W) + SIDE_DX[k];
    const Y = ((c / W) | 0) + SIDE_DY[k];
    if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
    const o = Z.id[Y * W + X];
    if (o >= 0 && o !== z) side_look(wk, Z.lv[o]);
  }
}

function side_look(wk, lv) {
  if (wk.to < 0) wk.to = lv;
  else if (wk.to !== lv) wk.mixed = true;
}

function merge_round(wk, land, lv, W, H, zone_min) {
  const Z = wk.z;
  let changed = false;
  for (let z = 0; z < Z.n; z++) {
    if (Z.count[z] < zone_min) {
      wk.to = -1;
      wk.mixed = false;
      wk.wet = false;
      for (let i = 0; i < Z.count[z]; i++) cell_look(wk, land, W, H, z, Z.cells[Z.start[z] + i]);
      if (wk.to < 0 || wk.mixed || (wk.to !== 0 && wk.wet)) continue;
      for (let i = 0; i < Z.count[z]; i++) lv[Z.cells[Z.start[z] + i]] = wk.to;
      changed = true;
    }
  }
  return changed;
}

// mergeSmallZones: a small zone whose bordering zones all have one level takes it (not upward beside water); up to 4 rounds, then the
// saddles.
export function level_merge_small(wk, land, ford, lv, W, H, zone_min) {
  fill_ok(wk.ok, land, ford, W * H);
  for (let round = 0; round < MERGE_ROUNDS; round++) {
    level_zones(wk.z, wk.ok, lv, W, H);
    if (!merge_round(wk, land, lv, W, H, zone_min)) break;
    level_close(lv, W, H);
  }
  level_fix_saddles(lv, W, H);
}

// ---- joinSouth ----

// The root of z in a forest u where the smaller number is the root; uni joins two.
function fnd(u, z) {
  while (u[z] !== z) z = u[z];
  return z;
}

function uni(u, a, b) {
  const ra = fnd(u, a);
  const rb = fnd(u, b);
  if (ra !== rb) u[ra < rb ? rb : ra] = ra < rb ? ra : rb;
}

// The edge from cell c to n (a neighbour east or south), if n is walkable and of another level: zones joined in uA, and in uS where
// the edge faces south.
function edge_to(wk, c, n, south) {
  const loc = wk.loc;
  if (n < 0 || n >= SLOT_N || !wk.ok[n] || loc[c] === loc[n]) return;
  const a = wk.z.id[c];
  const b = wk.z.id[n];
  uni(wk.uA, a, b);
  const sf = south && loc[c] > loc[n];
  if (sf) uni(wk.uS, a, b);
  wk.ea[wk.ne] = a;
  wk.eb[wk.ne] = b;
  wk.esf[wk.ne++] = sf ? 1 : 0;
}

// Every cliff edge between two zones, the east and south edge of each cell in that order.
function join_edges(wk) {
  wk.ne = 0;
  for (let c = 0; c < SLOT_N; c++) {
    if (!wk.ok[c]) continue;
    edge_to(wk, c, c % MW === MW - 1 ? -1 : c + 1, false);
    edge_to(wk, c, c + MW, true);
  }
}

// The groups the south-facing edges make, in the order the reference's Map of sizes first sees them; size[g] is the cells of a group.
function join_groups(wk) {
  const Z = wk.z;
  wk.size.fill(0, 0, Z.n);
  wk.ng = 0;
  for (let z = 0; z < Z.n; z++) {
    const g = fnd(wk.uS, z);
    if (wk.size[g] === 0) wk.glist[wk.ng++] = g;
    wk.size[g] += Z.count[z];
  }
}

// How many edges of a zone border another group, over the edges that do not face south.
function join_touch(wk) {
  wk.tz.fill(0, 0, wk.z.n);
  for (let e = 0; e < wk.ne; e++) {
    if (wk.esf[e] || fnd(wk.uS, wk.ea[e]) === fnd(wk.uS, wk.eb[e])) continue;
    wk.tz[wk.ea[e]]++;
    wk.tz[wk.eb[e]]++;
  }
}

// Groups largest first, the lower number first on a tie (a total order, as the reference's compare).
function by_size(a, b, wk) {
  return wk.size[b] - wk.size[a] || a - b;
}

// Zones that border most first, the lower number first on a tie (a total order).
function by_touch(a, b, wk) {
  return wk.tz[b] - wk.tz[a] || a - b;
}

// Whether any cell of zone z of the slot is water or beside water in the realm.
function zone_wet(wk, land, z) {
  const Z = wk.z;
  for (let i = 0; i < Z.count[z]; i++) {
    const w = wk.cells[Z.cells[Z.start[z] + i]];
    if (land[w] === L_WATER || near_water(land, RW, RH, w)) return true;
  }
  return false;
}

// Sets the zone's cells (in the realm's levels) to `to`.
function zone_set(wk, lv, z, to) {
  const Z = wk.z;
  for (let i = 0; i < Z.count[z]; i++) lv[wk.cells[Z.cells[Z.start[z] + i]]] = to;
}

// A group no south-facing edge joins to the largest: flip the zone of it that borders the rest the longest (not up beside water).
// Returns 1 if one flipped.
function flip_group(wk, land, lv, g) {
  let n = 0;
  for (let z = 0; z < wk.z.n; z++) if (wk.tz[z] > 0 && fnd(wk.uS, z) === g) wk.ord[n++] = z;
  num_sort(wk.ord, n, by_touch, wk, wk.tmp);
  for (let i = 0; i < n; i++) {
    const to = 1 - wk.z.lv[wk.ord[i]];
    if (to === 1 && zone_wet(wk, land, wk.ord[i])) continue;
    zone_set(wk, lv, wk.ord[i], to);
    return 1;
  }
  return 0;
}

// The groups of the class that glist[i] is in (joined by any edge), largest first into wk.gs; the count.
function class_groups(wk, i) {
  const k = fnd(wk.uA, wk.glist[i]);
  let m = 0;
  for (let j = i; j < wk.ng; j++) if (fnd(wk.uA, wk.glist[j]) === k) wk.gs[m++] = wk.glist[j];
  num_sort(wk.gs, m, by_size, wk, wk.tmp);
  return m;
}

function join_classes(wk, land, lv) {
  let flips = 0;
  wk.cdone.fill(0);
  for (let i = 0; i < wk.ng; i++) {
    const k = fnd(wk.uA, wk.glist[i]);
    if (wk.cdone[k]) continue;
    wk.cdone[k] = 1;
    const m = class_groups(wk, i);
    for (let j = 1; j < m; j++) flips += flip_group(wk, land, lv, wk.gs[j]);
  }
  return flips;
}

// One slot's window of the realm: its zones, the edges between them and the flips; the number of zones flipped.
function join_slot(wk, land, ford, lv, s) {
  slot_cells(s, wk.cells);
  for (let i = 0; i < SLOT_N; i++) {
    wk.loc[i] = lv[wk.cells[i]];
    wk.ok[i] = land[wk.cells[i]] !== L_WATER || ford[wk.cells[i]] === 1 ? 1 : 0;
  }
  level_zones(wk.z, wk.ok, wk.loc, MW, MH);
  for (let z = 0; z < wk.z.n; z++) {
    wk.uS[z] = z;
    wk.uA[z] = z;
  }
  join_edges(wk);
  join_groups(wk);
  join_touch(wk);
  return join_classes(wk, land, lv);
}

// joinSouth: a way up exists only in a south-facing face, so a level zone of a slot whose only cliff edges to the rest face north,
// east or west takes the
// level of what rings it; raised level never goes next to water. Per slot window, repeated over the realm until nothing moves (8
// rounds).
export function level_join_south(wk, land, ford, lv) {
  for (let round = 0; round < JOIN_ROUNDS; round++) {
    let flips = 0;
    for (let s = 0; s < SLOT_COUNT; s++) flips += join_slot(wk, land, ford, lv, s);
    if (!flips) break;
    level_close(lv, RW, RH);
    level_fix_saddles(lv, RW, RH);
  }
}

// ---- the raising height and the level of a cell ----

// The raising height of each slot (e0_s[s]): the height's quantile over the slot's dry cells at the raise line, moved by the attempt's
// jitter.
export function level_slot_lines(wk, seed, tries, Eh, land, out) {
  for (let s = 0; s < SLOT_COUNT; s++) {
    const n = slot_cells(s, wk.cells);
    let nd = 0;
    for (let i = 0; i < n; i++) if (land[wk.cells[i]] !== L_WATER) wk.dry[nd++] = wk.cells[i];
    run_sort(wk.dry, nd, Eh, false, wk.tmp);
    const a = clamp(RAISE_LINE / 100 + 0.06 * realm_jit(seed, s, tries[s], 'e0'), QUANTILE_MIN, QUANTILE_MAX);
    out[s] = run_quantile(Eh, wk.dry, nd, a);
  }
}

// The level of every cell: 1 where the worn height reaches the raising height and the cell is not water; then water's eight neighbours
// are held low.
export function level_cells(land, Eh, e0c, level) {
  for (let c = 0; c < NR; c++) level[c] = land[c] !== L_WATER && Eh[c] >= e0c[c] ? 1 : 0;
  for (let c = 0; c < NR; c++) if (land[c] === L_WATER) hold_low(level, c);
}

// The eight neighbours of cell c that lie on the realm are level 0.
function hold_low(level, c) {
  for (let k = 0; k < 8; k++) {
    const X = (c % RW) + NB8_DX[k];
    const Y = ((c / RW) | 0) + NB8_DY[k];
    if (X >= 0 && Y >= 0 && X < RW && Y < RH) level[Y * RW + X] = 0;
  }
}
