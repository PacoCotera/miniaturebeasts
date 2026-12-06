// The realm's ranges, hills and passes (reference gen7/features.mjs realmFeatures, the crest belts and the saddles between them).
// The record F is made by features.mjs; this module fills its range and pass arrays from J (E, e0 in thousandths,
// down, acc, coast, land) and F.level.
import { P, WATER, SIZE, NO_FLOW, FLOW_PATH_MAX, DIVIDE_STEPS } from './features-k.mjs';
import { gx, gy, in_grid, nb_at, cheb } from './features-grid.mjs';
import { num_sort } from './num.mjs';

// The height at (x, y), or a floor below any height off the realm's edge.
function height_at(F, J, x, y) {
  return in_grid(F.g, x, y) ? J.E[y * F.g.rw + x] : NO_FLOW;
}

function lift_of(J, c) {
  return J.E[c] - J.e0[c];
}

function mark_range_cells(F, J) {
  for (let c = 0; c < F.g.nr; c++) F.inr[c] = F.level[c] && J.land[c] !== WATER && lift_of(J, c) >= P.RANGE_LIFT ? 1 : 0;
}

// Breadth-first from s over range cells not yet visited; the cells go after the committed ones in rg_cells. Returns their count.
function grow_range(F, s) {
  const start = F.nrcells;
  let tail = start;
  F.rg_cells[tail++] = s;
  F.rid[s] = -2;
  for (let h = start; h < tail; h++) {
    for (let k = 0; k < 4; k++) {
      const n = nb_at(F.g, F.rg_cells[h], k);
      if (n < 0 || !F.inr[n] || F.rid[n] !== -1) continue;
      F.rid[n] = -2;
      F.rg_cells[tail++] = n;
    }
  }
  return tail - start;
}

function is_crest(F, J, c) {
  const x = gx(F.g, c);
  const y = gy(F.g, c);
  const e = J.E[c];
  const row = e >= height_at(F, J, x - 1, y) && e >= height_at(F, J, x + 1, y);
  return row || (e >= height_at(F, J, x, y - 1) && e >= height_at(F, J, x, y + 1));
}

// The crest cells of the range at start..start+n, in order, after those of the ranges before it.
function add_crest(F, J, id, start, n) {
  F.rg_crest_start[id] = F.ncrest;
  for (let i = 0; i < n; i++) {
    const c = F.rg_cells[start + i];
    if (is_crest(F, J, c) && F.ncrest < SIZE.CREST) F.rg_crest[F.ncrest++] = c;
  }
  F.rg_crest_count[id] = F.ncrest - F.rg_crest_start[id];
}

function add_box(F, id, start, n) {
  let x0 = F.g.rw;
  let x1 = 0;
  let y0 = F.g.rh;
  let y1 = 0;
  for (let i = 0; i < n; i++) {
    const c = F.rg_cells[start + i];
    x0 = Math.min(x0, gx(F.g, c));
    x1 = Math.max(x1, gx(F.g, c));
    y0 = Math.min(y0, gy(F.g, c));
    y1 = Math.max(y1, gy(F.g, c));
  }
  F.rg_box[id * 4] = x0;
  F.rg_box[id * 4 + 1] = y0;
  F.rg_box[id * 4 + 2] = x1;
  F.rg_box[id * 4 + 3] = y1;
  F.rg_span[id] = Math.max(x1 - x0, y1 - y0) + 1;
}

function commit_range(F, J, start, n) {
  const id = F.nranges;
  if (id >= SIZE.RANGES) {
    F.over++;
    return -3;
  }
  F.rg_start[id] = start;
  F.rg_count[id] = n;
  add_crest(F, J, id, start, n);
  add_box(F, id, start, n);
  F.nranges++;
  F.nrcells += n;
  return id;
}

// Ranges: raised dry components of RANGE_MIN cells or more of the cells lifted RANGE_LIFT over the raise line. rid
// is a cell's range, or negative.
function find_ranges(F, J) {
  F.rid.fill(-1);
  mark_range_cells(F, J);
  for (let s = 0; s < F.g.nr; s++) {
    if (!F.inr[s] || F.rid[s] >= 0) continue;
    const start = F.nrcells;
    const n = grow_range(F, s);
    const id = n >= P.RANGE_MIN ? commit_range(F, J, start, n) : -3;
    for (let i = 0; i < n; i++) F.rid[F.rg_cells[start + i]] = id;
  }
}

// ---- the passes ----

// Whether the height changes direction at least four times going round the eight neighbours of c.
function saddle_e(F, J, c) {
  const NB8 = F.nb8;
  const x = gx(F.g, c);
  const y = gy(F.g, c);
  let changes = 0;
  let prev = -1;
  let first = -1;
  for (let k = 0; k < 8; k++) {
    const nx = x + NB8[k * 2];
    const ny = y + NB8[k * 2 + 1];
    if (!in_grid(F.g, nx, ny)) return false;
    const s = J.E[ny * F.g.rw + nx] > J.E[c] ? 1 : 0;
    if (first < 0) first = s;
    else if (s !== prev) changes++;
    prev = s;
  }
  if (prev !== first) changes++;
  return changes >= 4;
}

// Range cells within two cells along (a, b) from c.
function range_toward(F, c, a, b) {
  const x = gx(F.g, c);
  const y = gy(F.g, c);
  for (let k = 1; k <= 2; k++) if (in_grid(F.g, a * k + x, b * k + y) && F.rid[(y + b * k) * F.g.rw + x + a * k] >= 0) return true;
  return false;
}

function lower_toward(F, J, c, a, b) {
  const x = gx(F.g, c);
  const y = gy(F.g, c);
  return in_grid(F.g, x + a, y + b) && J.E[(y + b) * F.g.rw + x + a] < J.E[c];
}

// A pass is a saddle: range cells (within 2) on both sides across it, and lower ground on the other two sides.
function across_range(F, J, c) {
  const along_x = range_toward(F, c, 1, 0) && range_toward(F, c, -1, 0) && lower_toward(F, J, c, 0, 1) && lower_toward(F, J, c, 0, -1);
  if (along_x) return true;
  return range_toward(F, c, 0, 1) && range_toward(F, c, 0, -1) && lower_toward(F, J, c, 1, 0) && lower_toward(F, J, c, -1, 0);
}

// The cells in range ids within 3 cells of c, each once, in the order met (rows from the north, columns from the west). Returns the count.
function near_ranges(F, c, out) {
  const x = gx(F.g, c);
  const y = gy(F.g, c);
  let n = 0;
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (!in_grid(F.g, x + dx, y + dy)) continue;
      const r = F.rid[(y + dy) * F.g.rw + x + dx];
      if (r < 0) continue;
      let seen = false;
      for (let i = 0; i < n; i++) if (out[i] === r) seen = true;
      if (!seen && n < out.length) out[n++] = r;
    }
  }
  return n;
}

// The cells followed down the flow from c (at most FLOW_PATH_MAX), into out; returns the count.
function flow_path(J, c0, out) {
  let n = 0;
  let c = c0;
  while (c >= 0 && n < FLOW_PATH_MAX) {
    out[n++] = c;
    c = J.down[c];
  }
  return n;
}

// Whether the flow from the two sides meets within DIVIDE_STEPS steps; 1 when it does not (a divide between them).
function drains_apart(F, J, ca, cb) {
  const na = flow_path(J, ca, F.fp_a);
  const nb = flow_path(J, cb, F.fp_b);
  for (let i = 0; i < na; i++) F.pos[F.fp_a[i]] = i;
  let divide = 1;
  for (let j = 0; j < nb; j++) {
    const at = F.pos[F.fp_b[j]];
    if (at < 0) continue;
    divide = j + at >= DIVIDE_STEPS ? 1 : 0;
    break;
  }
  for (let i = 0; i < na; i++) F.pos[F.fp_a[i]] = -1;
  return divide;
}

// Whether a channel cell (flow of a stream, off the coast ring) lies within PASS_VALLEY cells from c along (dx, dy).
function valley_head(F, J, c, dx, dy) {
  const x = gx(F.g, c);
  const y = gy(F.g, c);
  for (let k = 1; k <= P.PASS_VALLEY; k++) {
    if (!in_grid(F.g, x + dx * k, y + dy * k)) break;
    const u = (y + dy * k) * F.g.rw + x + dx * k;
    if (J.acc[u] >= P.STREAM_ACC && !J.coast[u]) return true;
  }
  return false;
}

// The two low sides of c (opposite 4-neighbours lower than it) as ax, ay, bx, by in F.sides; the last pair that fits wins. 0 when none.
function low_sides(F, J, c) {
  const x = gx(F.g, c);
  const y = gy(F.g, c);
  const S = F.sides;
  let found = 0;
  for (let p = 0; p < 2; p++) {
    const ax = p === 0 ? x : x - 1;
    const ay = p === 0 ? y - 1 : y;
    const bx = p === 0 ? x : x + 1;
    const by = p === 0 ? y + 1 : y;
    if (!in_grid(F.g, ax, ay) || !in_grid(F.g, bx, by)) continue;
    if (J.E[ay * F.g.rw + ax] >= J.E[c] || J.E[by * F.g.rw + bx] >= J.E[c]) continue;
    S[0] = ax;
    S[1] = ay;
    S[2] = bx;
    S[3] = by;
    found = 1;
  }
  return found;
}

// A pass candidate's kind: F.pk_divide (the flow of its two sides drains apart) and F.pk_valleys (sides with a valley head).
function pass_kind(F, J, c) {
  F.pk_divide = 0;
  F.pk_valleys = 0;
  if (!low_sides(F, J, c)) return;
  const S = F.sides;
  const x = gx(F.g, c);
  const y = gy(F.g, c);
  F.pk_divide = drains_apart(F, J, S[1] * F.g.rw + S[0], S[3] * F.g.rw + S[2]);
  if (valley_head(F, J, c, S[0] - x, S[1] - y)) F.pk_valleys++;
  if (valley_head(F, J, c, S[2] - x, S[3] - y)) F.pk_valleys++;
}

function pass_possible(F, J, c) {
  if (!F.level[c] || J.land[c] === WATER || J.coast[c] || lift_of(J, c) < P.PASS_LIFT) return false;
  return saddle_e(F, J, c);
}

function add_cand(F, J, c) {
  if (F.ncand >= SIZE.PASS_CANDS) {
    F.over++;
    return;
  }
  pass_kind(F, J, c);
  const i = F.ncand++;
  F.pc_c[i] = c;
  F.pc_e[i] = J.E[c];
  F.pc_divide[i] = F.pk_divide;
  F.pc_valleys[i] = F.pk_valleys;
}

// Ranked by divide first, then valley heads, then height (lowest first), then cell.
function cmp_cand(p, q, F) {
  return F.pc_divide[q] - F.pc_divide[p] || F.pc_valleys[q] - F.pc_valleys[p] || F.pc_e[p] - F.pc_e[q] || F.pc_c[p] - F.pc_c[q];
}

function far_from_passes(F, c) {
  for (let i = 0; i < F.npasses; i++) if (cheb(F.g, F.ps_c[i], c) < P.PASS_GAP) return false;
  return true;
}

function add_pass(F, c) {
  const id = F.npasses;
  const n = near_ranges(F, c, F.near);
  if (id >= SIZE.PASSES || F.npr + n > SIZE.PASS_RANGES) {
    F.over++;
    return;
  }
  F.ps_c[id] = c;
  F.ps_rstart[id] = F.npr;
  F.ps_rcount[id] = n;
  for (let i = 0; i < n; i++) F.ps_ranges[F.npr++] = F.near[i];
  F.npasses++;
}

function count_cands(F) {
  F.stats.passCands = F.ncand;
  F.stats.passCandsDivide = 0;
  F.stats.passCandsValley2 = 0;
  for (let i = 0; i < F.ncand; i++) {
    if (F.pc_divide[i]) F.stats.passCandsDivide++;
    if (F.pc_valleys[i] === 2) F.stats.passCandsValley2++;
  }
}

function find_passes(F, J) {
  for (let c = 0; c < F.g.nr; c++) {
    if (!pass_possible(F, J, c) || near_ranges(F, c, F.near) === 0 || !across_range(F, J, c)) continue;
    add_cand(F, J, c);
  }
  for (let i = 0; i < F.ncand; i++) F.pc_order[i] = i;
  num_sort(F.pc_order, F.ncand, cmp_cand, F, F.pc_tmp);
  count_cands(F);
  for (let i = 0; i < F.ncand; i++) {
    const c = F.pc_c[F.pc_order[i]];
    if (far_from_passes(F, c)) add_pass(F, c);
  }
}

// The passes each range holds, in the order the passes were made (a range's `links.passes`).
function link_range_passes(F) {
  let n = 0;
  for (let r = 0; r < F.nranges; r++) {
    F.rg_pass_start[r] = n;
    for (let p = 0; p < F.npasses; p++) {
      for (let i = 0; i < F.ps_rcount[p]; i++) if (F.ps_ranges[F.ps_rstart[p] + i] === r && n < SIZE.PASS_RANGES) F.rg_passes[n++] = p;
    }
    F.rg_pass_count[r] = n - F.rg_pass_start[r];
  }
}

export function land_ranges(F, J) {
  find_ranges(F, J);
  find_passes(F, J);
  link_range_passes(F);
}
