// The realm's cuts (reference gen7/features.mjs planCuts): stream ravines and through-ravines, planned on the realm's levels.
// J holds: RW, RH, level, land, ford, wkind, acc, down, slot, coast, lift (arrays a cell) and seat, a byte a cell made by the caller:
// 1 where a stair could stand on the face under the cell (the reference's `seat(c)`).
import { P, WATER, SIZE, WALK_FAR, AXIS_X, AXIS_Y } from './features-k.mjs';
import { grid_make, gx, gy, in_grid, nb_at, cheb, nb_any } from './features-grid.mjs';
import { stable_sort } from './features-sort.mjs';
import { water_make, water_run } from './features-water.mjs';

const RAV_CUT_MAX = 8; // cells in one trial cut (RAV_MAX and PASS_MAX are both under it)

export function cuts_make(g) {
  const nr = g.nr;
  return {
    g, level: new Uint8Array(nr), over: 0,
    nrav: 0, nrcells: 0,
    rav_start: new Int32Array(SIZE.RAVINES), rav_count: new Int32Array(SIZE.RAVINES), rav_head: new Int32Array(SIZE.RAVINES),
    rav_mouth: new Int32Array(SIZE.RAVINES), rav_flow: new Int32Array(SIZE.RAVINES), rav_cells: new Int32Array(SIZE.RAVINE_CELLS),
    ngap: 0, ngcells: 0,
    gap_start: new Int32Array(SIZE.GAPS), gap_count: new Int32Array(SIZE.GAPS), gap_mid: new Int32Array(SIZE.GAPS),
    gap_axis: new Uint8Array(SIZE.GAPS), gap_cells: new Int32Array(SIZE.GAPS * P.PASS_MAX),
    stats: { ravinesRefused: 0, ravinesShortened: 0, gapsRefused: 0, strandRefused: 0 },
    w: water_make(g), seen: new Uint8Array(nr), q: new Int32Array(nr), dist: new Int32Array(nr).fill(-1),
    cut: new Int32Array(RAV_CUT_MAX), ncut: 0, qn: 0, saved: new Uint8Array(RAV_CUT_MAX),
    necks: 0, neck_c0: new Int32Array(SIZE.NECKS), neck_len: new Uint8Array(SIZE.NECKS), neck_axis: new Uint8Array(SIZE.NECKS),
    neck_a: new Int32Array(SIZE.NECKS), neck_b: new Int32Array(SIZE.NECKS), neck_e: new Int32Array(SIZE.NECKS),
    order: new Int32Array(SIZE.NECKS), tmp: new Int32Array(SIZE.NECKS), gap_slot: new Uint8Array(256),
  };
}

// ---- the tests a cut must pass ----

function pass_at(J, c) {
  return J.land[c] !== WATER || J.ford[c] === 1;
}

// A raised cell with low ground to its south, both passable, where a stair could stand.
function stair_ok(cw, J, lv, c) {
  const rw = cw.g.rw;
  return lv[c] === 1 && c + rw < cw.g.nr && lv[c + rw] === 0 && pass_at(J, c) && pass_at(J, c + rw) && J.seat[c] === 1;
}

// Walks the raised part from s: does any cell of it keep a stair? The cells are queued after those already seen.
function part_has_stair(cw, J, s) {
  const q = cw.q;
  const lv = cw.level;
  const start = cw.qn;
  q[cw.qn++] = s;
  cw.seen[s] = 1;
  for (let h = start; h < cw.qn; h++) {
    if (stair_ok(cw, J, lv, q[h])) return true;
    for (let k = 0; k < 4; k++) {
      const n = nb_at(cw.g, q[h], k);
      if (n < 0 || !lv[n] || cw.seen[n]) continue;
      cw.seen[n] = 1;
      q[cw.qn++] = n;
    }
  }
  return false;
}

function strands_from(cw, J, k) {
  for (let i = 0; i < 4; i++) {
    const s = nb_at(cw.g, k, i);
    if (s < 0 || !cw.level[s] || cw.seen[s]) continue;
    if (!part_has_stair(cw, J, s)) return true;
  }
  return false;
}

// A cut never strands raised land: every raised part beside it keeps a south face a stair can stand on. cw.level already has the cut made.
function strands(cw, J) {
  let bad = false;
  cw.qn = 0;
  for (let i = 0; i < cw.ncut && !bad; i++) bad = strands_from(cw, J, cw.cut[i]);
  for (let i = 0; i < cw.qn; i++) cw.seen[cw.q[i]] = 0;
  return bad;
}

function saddle_corner(cw, x, y) {
  const g = cw.g;
  if (!in_grid(g, x, y) || !in_grid(g, x + 1, y + 1)) return false;
  const lv = cw.level;
  const a = y * g.rw + x;
  const b = a + 1;
  const d = a + g.rw;
  const e = d + 1;
  return lv[a] === lv[e] && lv[b] === lv[d] && lv[a] !== lv[b];
}

function saddle_at(cw, c) {
  const x = gx(cw.g, c);
  const y = gy(cw.g, c);
  return saddle_corner(cw, x, y) || saddle_corner(cw, x - 1, y) || saddle_corner(cw, x, y - 1) || saddle_corner(cw, x - 1, y - 1);
}

function on_rim(g, c) {
  const x = gx(g, c);
  const y = gy(g, c);
  return x <= 1 || y <= 1 || x >= g.rw - 2 || y >= g.rh - 2;
}

function refused(cw, J) {
  for (let i = 0; i < cw.ncut; i++) {
    const c = cw.cut[i];
    if (saddle_at(cw, c) || nb_any(cw.g, c, J.coast) || on_rim(cw.g, c)) return true;
  }
  return false;
}

// Lowers the cell list in cw.cut in cw.level and judges it: 0 kept, 1 refused, 2 strands raised land (the cut is undone in both).
function try_cut(cw, J) {
  for (let i = 0; i < cw.ncut; i++) {
    cw.saved[i] = cw.level[cw.cut[i]];
    cw.level[cw.cut[i]] = 0;
  }
  let why = 0;
  if (refused(cw, J)) why = 1;
  else if (strands(cw, J)) why = 2;
  if (why === 0) return 0;
  for (let i = 0; i < cw.ncut; i++) cw.level[cw.cut[i]] = cw.saved[i];
  return why;
}

// ---- stream ravines ----

// How many cells up the stream (from the one before its first low cell) the water cuts: while the land is low for its flow.
function ravine_reach(cw, J, st, fl) {
  const cells = cw.w.st_cells;
  let n = 1;
  while (n < P.RAV_MAX && fl - n - 1 >= 0) {
    const c = cells[st + fl - n - 1];
    if (!cw.level[c]) break;
    const lf = J.lift[c] > 0 ? J.lift[c] : 0;
    if (lf * lf > P.RAV_K * P.RAV_K * J.acc[c]) break;
    n++;
  }
  return n;
}

function add_ravine(cw, J, n, mouth) {
  const id = cw.nrav;
  if (id >= SIZE.RAVINES || cw.nrcells + n > SIZE.RAVINE_CELLS) {
    cw.over++;
    return;
  }
  cw.rav_start[id] = cw.nrcells;
  cw.rav_count[id] = n;
  for (let i = 0; i < n; i++) cw.rav_cells[cw.nrcells++] = cw.cut[i];
  cw.rav_head[id] = cw.cut[0];
  cw.rav_mouth[id] = mouth;
  cw.rav_flow[id] = J.acc[cw.cut[n - 1]];
  cw.nrav++;
}

function load_run(cw, first, n) {
  cw.ncut = n;
  for (let i = 0; i < n; i++) cw.cut[i] = cw.w.st_cells[first + i];
}

// One place a stream comes out of raised land by a side wall or the back rim: the longest cut the tests allow, shortened a cell at a time.
function cut_ravine(cw, J, st, fl, mouth) {
  const stats = cw.stats;
  let done = false;
  let shrunk = false;
  let why = 0;
  for (let n = ravine_reach(cw, J, st, fl); n >= 1 && !done; n--) {
    load_run(cw, st + fl - n, n);
    why = try_cut(cw, J);
    if (why !== 0) {
      shrunk = true;
      continue;
    }
    add_ravine(cw, J, n, mouth);
    done = true;
    if (shrunk) stats.ravinesShortened++;
  }
  if (done) return;
  stats.ravinesRefused++;
  if (why === 2) stats.strandRefused++;
}

function ravines_of(cw, J, s) {
  const w = cw.w;
  const st = w.st_start[s];
  for (let fl = 1; fl < w.st_count[s]; fl++) {
    const a = w.st_cells[st + fl - 1];
    const b = w.st_cells[st + fl];
    if (!cw.level[a] || cw.level[b] || b === a + cw.g.rw) continue;
    cut_ravine(cw, J, st, fl, b);
  }
}

// ---- through-ravines ----

function low_walk(cw, J, c) {
  return !cw.level[c] && pass_at(J, c) && !J.coast[c];
}

function walk_expand(cw, J, u, k, tail) {
  let t = tail;
  for (let i = 0; i < 4; i++) {
    const n = nb_at(cw.g, u, i);
    if (n < 0 || cw.dist[n] >= 0 || !low_walk(cw, J, n)) continue;
    cw.dist[n] = k + 1;
    cw.q[t++] = n;
  }
  return t;
}

// The steps on foot from a to b over low ground, or WALK_FAR; a walk that has gone lim steps does not widen. The cells touched
// clear the distances.
function walk_dist(cw, J, a, b, lim) {
  let tail = 1;
  let res = WALK_FAR;
  cw.q[0] = a;
  cw.dist[a] = 0;
  for (let h = 0; h < tail; h++) {
    const u = cw.q[h];
    const k = cw.dist[u];
    if (u === b) {
      res = k;
      break;
    }
    if (k < lim) tail = walk_expand(cw, J, u, k, tail);
  }
  for (let i = 0; i < tail; i++) cw.dist[cw.q[i]] = -1;
  return res;
}

function neck_step(g, axis) {
  return axis === AXIS_X ? 1 : g.rw;
}

function wraps(g, axis, c) {
  return axis === AXIS_X && c % g.rw === 0;
}

function add_neck(cw, J, c, len, axis, a, b) {
  const id = cw.necks;
  if (id >= SIZE.NECKS) {
    cw.over++;
    return;
  }
  const d = neck_step(cw.g, axis);
  let e = 0;
  for (let i = 0; i < len; i++) e += J.lift[c + i * d];
  cw.neck_c0[id] = c;
  cw.neck_len[id] = len;
  cw.neck_axis[id] = axis;
  cw.neck_a[id] = a;
  cw.neck_b[id] = b;
  cw.neck_e[id] = e;
  cw.necks++;
}

// A run of raised cells from c along the axis (c is its first, with low walkable ground before it) that ends on low walkable ground.
function neck_from(cw, J, c, axis) {
  const g = cw.g;
  const d = neck_step(g, axis);
  const back = c - d;
  if (wraps(g, axis, c) || back < 0 || !low_walk(cw, J, back)) return;
  let len = 1;
  let k = c;
  while (len <= P.PASS_MAX) {
    const n = k + d;
    if (n >= g.nr || wraps(g, axis, n)) break;
    if (cw.level[n]) {
      len++;
      k = n;
      continue;
    }
    if (low_walk(cw, J, n)) add_neck(cw, J, c, len, axis, back, n);
    break;
  }
}

function cmp_neck(cw, p, q) {
  return cw.neck_len[p] - cw.neck_len[q] || cw.neck_e[p] - cw.neck_e[q] || cw.neck_c0[p] - cw.neck_c0[q];
}

function find_necks(cw, J) {
  cw.necks = 0;
  for (let c = 0; c < cw.g.nr; c++) {
    if (!cw.level[c]) continue;
    neck_from(cw, J, c, AXIS_X);
    neck_from(cw, J, c, AXIS_Y);
  }
  for (let i = 0; i < cw.necks; i++) cw.order[i] = i;
  stable_sort(cw.order, cw.necks, cw.tmp, cw, cmp_neck);
}

function gap_near(cw, m) {
  for (let i = 0; i < cw.ngap; i++) if (cheb(cw.g, cw.gap_mid[i], m) < P.PASS_GAP) return true;
  return false;
}

function load_neck(cw, i) {
  const d = neck_step(cw.g, cw.neck_axis[i]);
  cw.ncut = cw.neck_len[i];
  for (let j = 0; j < cw.ncut; j++) cw.cut[j] = cw.neck_c0[i] + j * d;
}

function add_gap(cw, i, m) {
  const id = cw.ngap;
  if (id >= SIZE.GAPS) {
    cw.over++;
    return;
  }
  cw.gap_start[id] = cw.ngcells;
  cw.gap_count[id] = cw.ncut;
  for (let j = 0; j < cw.ncut; j++) cw.gap_cells[cw.ngcells++] = cw.cut[j];
  cw.gap_mid[id] = m;
  cw.gap_axis[id] = cw.neck_axis[i];
  cw.ngap++;
}

// One neck, in order: a gap is cut where no gap stands in its slot or within PASS_GAP, the low land does not already join round
// it, and the tests pass.
function try_gap(cw, J, i) {
  const d = neck_step(cw.g, cw.neck_axis[i]);
  const m = cw.neck_c0[i] + (cw.neck_len[i] >> 1) * d;
  const slot = J.slot[m];
  if (cw.gap_slot[slot] || gap_near(cw, m)) return;
  if (walk_dist(cw, J, cw.neck_a[i], cw.neck_b[i], P.DETOUR_MIN) < P.DETOUR_MIN) return;
  load_neck(cw, i);
  const why = try_cut(cw, J);
  if (why !== 0) {
    cw.stats.gapsRefused++;
    if (why === 2) cw.stats.strandRefused++;
    return;
  }
  add_gap(cw, i, m);
  cw.gap_slot[slot] = 1;
}

function cuts_reset(cw, J) {
  cw.level.set(J.level);
  cw.over = 0;
  cw.nrav = 0;
  cw.nrcells = 0;
  cw.ngap = 0;
  cw.ngcells = 0;
  cw.gap_slot.fill(0);
  cw.stats.ravinesRefused = 0;
  cw.stats.ravinesShortened = 0;
  cw.stats.gapsRefused = 0;
  cw.stats.strandRefused = 0;
}

// The cuts of a realm: cw.level is the levels with the cuts made, then the ravines, the gaps and their counts.
export function cuts_run(cw, J) {
  cuts_reset(cw, J);
  water_run(cw.w, J, cw.level);
  for (let s = 0; s < cw.w.nstreams; s++) ravines_of(cw, J, s);
  find_necks(cw, J);
  for (let i = 0; i < cw.necks; i++) try_gap(cw, J, cw.order[i]);
  cw.over += cw.w.over;
  return cw;
}

// planCuts: the cuts of the realm J, in a record made for its size.
export function land_cuts(J) {
  const cw = cuts_make(grid_make(J.RW, J.RH));
  return cuts_run(cw, J);
}
