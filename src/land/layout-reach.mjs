// The layout's reach (reference: gen7/adapt7.mjs, from the ways in to the ring): the ways in, the spawn point, the one flood on foot, the
// components (compId, mainComp, compOfSide),
// the ring along the shut sides and the ground still walked from the open ways in. The context `c` is made by layout.mjs lay_ctx.
import { LAND_W, LAND_H, LAND_NP, T_BLOCK, SIDE_N, SIDE_S, SIDE_W, SIDE_WORDS, STEP_DX, STEP_DY, STEP_RIM, RING_DEPTH } from './layout-k.mjs';

// a list of points with a count: x and y are fixed arrays of the capacity n
export function pts_new(cap) {
  return { n: 0, x: new Int16Array(cap), y: new Int16Array(cap) };
}

export function pts_add(p, x, y) {
  p.x[p.n] = x;
  p.y[p.n] = y;
  p.n += 1;
}

export function reach_walks(c, x, y) {
  return x >= 0 && y >= 0 && x < LAND_W && y < LAND_H && !T_BLOCK[c.tiles[y * LAND_W + x]];
}

// the ways in as the IR holds them, with the side's code
export function reach_openings(c) {
  const list = c.ir.openings;
  for (let k = 0; k < list.length; k++) c.ops.push({ side: list[k].side, code: SIDE_WORDS.indexOf(list[k].side), from: list[k].from, to: list[k].to });
  let cap = 8;
  for (let k = 0; k < c.ops.length; k++) cap += c.ops[k].to - c.ops[k].from + 1;
  c.runCap = cap;
}

// the tile a way in arrives on: the middle of its run, on the side's first line
export function reach_arrive(op) {
  const mid = ((op.from + op.to) >> 1) - 1;
  if (op.code === SIDE_N) return { x: mid, y: 0 };
  if (op.code === SIDE_S) return { x: mid, y: LAND_H - 1 };
  if (op.code === SIDE_W) return { x: 0, y: mid };
  return { x: LAND_W - 1, y: mid };
}

// every tile along a way in, into p
export function reach_run(op, p) {
  for (let k = op.from - 1; k <= op.to - 1; k++) {
    if (op.code === SIDE_N) pts_add(p, k, 0);
    else if (op.code === SIDE_S) pts_add(p, k, LAND_H - 1);
    else if (op.code === SIDE_W) pts_add(p, 0, k);
    else pts_add(p, LAND_W - 1, k);
  }
}

// the runs of every way in (those whose side is not in the set `skip`, four bits), in the IR's order
export function reach_runs(c, skip) {
  const p = pts_new(c.runCap);
  for (let k = 0; k < c.ops.length; k++) if (!((skip >> c.ops[k].code) & 1)) reach_run(c.ops[k], p);
  return p;
}

function flood_step(c, mark, v, i, shut, shutIdx, rim) {
  const x = i % LAND_W, y = (i / LAND_W) | 0;
  for (let s = 0; s < 4; s++) {
    const X = x + STEP_DX[s], Y = y + STEP_DY[s], j = Y * LAND_W + X;
    if (!reach_walks(c, X, Y) || mark[j]) continue;
    if ((shut && shut[j]) || j === shutIdx || (rim && (c.rimBits[i] & STEP_RIM[s]))) continue;
    mark[j] = v;
    c.stack[c.sp++] = j;
  }
}

// The one walk on foot: every walkable tile reached from the points takes `v` in `mark` (a tile already marked is left). `shut` is a byte a
// tile (or null) and `shutIdx` one tile (or -1) the walk never steps
// into (a point on one still starts); `rim`: the step across a drawn rim line is not taken. Returns the number of points that started.
export function reach_flood(c, mark, v, pts, shut, shutIdx, rim) {
  c.sp = 0;
  for (let k = 0; k < pts.n; k++) {
    const i = pts.y[k] * LAND_W + pts.x[k];
    if (reach_walks(c, pts.x[k], pts.y[k]) && !mark[i]) { mark[i] = v; c.stack[c.sp++] = i; }
  }
  const started = c.sp;
  while (c.sp) flood_step(c, mark, v, c.stack[--c.sp], shut, shutIdx, rim);
  return started;
}

function nearest_walk(c, x0, y0) {
  let best = -1, bd = 1e9;
  for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) {
    if (!reach_walks(c, x, y)) continue;
    const d = (x - x0) * (x - x0) + (y - y0) * (y - y0);
    if (d < bd) { bd = d; best = y * LAND_W + x; }
  }
  return best;
}

// the spawn point: the first way in's arrival, else the middle of the cell; a point that does not walk moves to the nearest tile that does
export function reach_spawn(c) {
  if (c.ops.length) { const a = reach_arrive(c.ops[0]); c.spawnX = a.x; c.spawnY = a.y; } else { c.spawnX = LAND_W >> 1; c.spawnY = LAND_H >> 1; }
  if (reach_walks(c, c.spawnX, c.spawnY)) return;
  const best = nearest_walk(c, c.spawnX, c.spawnY);
  if (best >= 0) { c.spawnX = best % LAND_W; c.spawnY = (best / LAND_W) | 0; }
}

// A cell is walked from every way in, so the walkable ground is the union of what each opening reaches. Each reached tile carries the
// number of the first flood that reached it (compId, 0 unreached);
// the floods start from the spawn point, each way in's arrival, then each run's tiles; the rim lines hold.
export function reach_comps(c) {
  const starts = pts_new(c.runCap + c.ops.length + 2);
  pts_add(starts, c.spawnX, c.spawnY);
  for (let k = 0; k < c.ops.length; k++) { const a = reach_arrive(c.ops[k]); pts_add(starts, a.x, a.y); }
  const runs = reach_runs(c, 0);
  for (let k = 0; k < runs.n; k++) pts_add(starts, runs.x[k], runs.y[k]);
  const one = pts_new(1);
  for (let k = 0; k < starts.n; k++) {
    const x = starts.x[k], y = starts.y[k];
    if (!reach_walks(c, x, y) || c.compId[y * LAND_W + x]) continue;
    one.n = 0;
    pts_add(one, x, y);
    c.nc += 1;
    reach_flood(c, c.compId, c.nc, one, null, -1, true);
  }
  const size = new Int32Array(257);
  for (let i = 0; i < LAND_NP; i++) { c.reach[i] = c.compId[i] ? 1 : 0; size[c.compId[i]] += 1; }
  c.mainComp = 1;
  for (let k = 1; k <= c.nc; k++) if (size[k] > size[c.mainComp]) c.mainComp = k;
}

// the opening's run tiles from its middle outwards (a stable order by distance to the middle), so a wall in the middle never puts the start
// in a corner of the run
function near_mid(op) {
  const m = reach_arrive(op), p = pts_new(op.to - op.from + 2);
  reach_run(op, p);
  for (let a = 1; a < p.n; a++) {
    const x = p.x[a], y = p.y[a], d = Math.abs(x - m.x) + Math.abs(y - m.y);
    let b = a - 1;
    while (b >= 0 && Math.abs(p.x[b] - m.x) + Math.abs(p.y[b] - m.y) > d) { p.x[b + 1] = p.x[b]; p.y[b + 1] = p.y[b]; b--; }
    p.x[b + 1] = x;
    p.y[b + 1] = y;
  }
  return p;
}

function on_main(c, x, y) {
  return reach_walks(c, x, y) && c.compId[y * LAND_W + x] === c.mainComp;
}

// the first tile where a walk that comes from no side may start: an arrival, else the run tiles nearest an arrival's middle, that lies on
// the main ground
function main_entry(c) {
  for (let k = 0; k < c.ops.length; k++) { const a = reach_arrive(c.ops[k]); if (on_main(c, a.x, a.y)) return a; }
  for (let k = 0; k < c.ops.length; k++) {
    const p = near_mid(c.ops[k]);
    for (let q = 0; q < p.n; q++) if (on_main(c, p.x[q], p.y[q])) return { x: p.x[q], y: p.y[q] };
  }
  return null;
}

// the IR names the ground the cell's finds lie on: a walk that comes from no side starts there, on a way in that leads to it
export function reach_ground(c) {
  const g = c.ir.ground;
  if (!g || !reach_walks(c, g.x - 1, g.y - 1) || !c.compId[(g.y - 1) * LAND_W + g.x - 1]) return;
  c.mainComp = c.compId[(g.y - 1) * LAND_W + g.x - 1];
  const into = main_entry(c);
  if (into) { c.spawnX = into.x; c.spawnY = into.y; }
}

function touches_main(c, op) {
  const p = pts_new(op.to - op.from + 2);
  reach_run(op, p);
  for (let q = 0; q < p.n; q++) if (on_main(c, p.x[q], p.y[q])) return true;
  return false;
}

// a side leads to the main ground when any tile of its ways in touches it; else to the ground its first way in's middle leads to
export function reach_sides(c) {
  const touch = [0, 0, 0, 0];
  for (let k = 0; k < c.ops.length; k++) if (touches_main(c, c.ops[k])) touch[c.ops[k].code] = 1;
  for (let k = 0; k < c.ops.length; k++) {
    const code = c.ops[k].code, a = reach_arrive(c.ops[k]);
    if (c.compOfSide[code] !== -1) continue;
    if (touch[code]) c.compOfSide[code] = c.mainComp;
    else if (reach_walks(c, a.x, a.y)) c.compOfSide[code] = c.compId[a.y * LAND_W + a.x];
  }
}

export function reach_next_to(c, x, y) {
  for (let s = 0; s < 4; s++) {
    const X = x + STEP_DX[s], Y = y + STEP_DY[s];
    if (X >= 0 && Y >= 0 && X < LAND_W && Y < LAND_H && c.reach[Y * LAND_W + X]) return true;
  }
  return false;
}

function in_ring(code, x, y) {
  if (code === SIDE_N) return y < RING_DEPTH;
  if (code === SIDE_S) return y >= LAND_H - RING_DEPTH;
  if (code === SIDE_W) return x < RING_DEPTH;
  return x >= LAND_W - RING_DEPTH;
}

function side_has_way(c, code) {
  for (let k = 0; k < c.ops.length; k++) if (c.ops[k].code === code) return true;
  return false;
}

// the band the range haze or a closed side's thicket takes: RING_DEPTH tiles in from every shut side that has a way in
export function reach_ring(c) {
  for (let code = 0; code < 4; code++) {
    if (!side_has_way(c, code) || !((c.shut >> code) & 1)) continue;
    for (let y = 0; y < LAND_H; y++) for (let x = 0; x < LAND_W; x++) if (in_ring(code, x, y)) c.ring[y * LAND_W + x] = 1;
  }
}

// the ground walked on from the ways in that are open (a shut side's ways in lead nowhere now); a cell with no way in open now keeps the
// ground its ways in lead to
export function reach_live(c) {
  const runs = reach_runs(c, c.shut);
  c.ground = reach_flood(c, c.live, 1, runs, c.ring, -1, false) ? c.live : c.reach;
}
