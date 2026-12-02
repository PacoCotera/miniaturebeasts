// The realm's cliff lines (reference gen7/features.mjs realmFeatures): the contour between the levels traced as loops on the cell corners,
// the escarpments (the stretches of a loop with no back rim and ESC_MIN or more south faces) with their stairs and falls.
// An edge is a kind (EDGE_*), two corners (index y * (rw + 1) + x) and the raised cell it belongs to.
import { P, SIZE, EDGE_E, EDGE_W, EDGE_S, EDGE_N } from './features-k.mjs';

function push_edge(F, kind, a, b, cell) {
  const i = F.nedges;
  if (i >= SIZE.EDGES) {
    F.over++;
    return;
  }
  F.e_kind[i] = kind;
  F.e_a[i] = a;
  F.e_b[i] = b;
  F.e_cell[i] = cell;
  F.at_e[a * 4 + F.at_n[a]++] = i;
  F.at_e[b * 4 + F.at_n[b]++] = i;
  F.nedges++;
}

function east_edge(F, x, y) {
  const g = F.g;
  const c = y * g.rw + x;
  const cw = g.rw + 1;
  if (x >= g.rw - 1 || F.level[c] === F.level[c + 1]) return;
  if (F.level[c]) push_edge(F, EDGE_E, y * cw + x + 1, (y + 1) * cw + x + 1, c);
  else push_edge(F, EDGE_W, y * cw + x + 1, (y + 1) * cw + x + 1, c + 1);
}

function south_edge(F, x, y) {
  const g = F.g;
  const c = y * g.rw + x;
  const cw = g.rw + 1;
  if (y >= g.rh - 1 || F.level[c] === F.level[c + g.rw]) return;
  if (F.level[c]) push_edge(F, EDGE_S, (y + 1) * cw + x, (y + 1) * cw + x + 1, c);
  else push_edge(F, EDGE_N, (y + 1) * cw + x, (y + 1) * cw + x + 1, c + g.rw);
}

function build_edges(F) {
  F.nedges = 0;
  F.at_n.fill(0);
  for (let y = 0; y < F.g.rh; y++) {
    for (let x = 0; x < F.g.rw; x++) {
      east_edge(F, x, y);
      south_edge(F, x, y);
    }
  }
}

// The first edge at corner p not yet used, or -1.
function free_edge_at(F, p) {
  for (let j = 0; j < F.at_n[p]; j++) if (!F.used[F.at_e[p * 4 + j]]) return F.at_e[p * 4 + j];
  return -1;
}

function other_corner(F, e, p) {
  return F.e_a[e] === p ? F.e_b[e] : F.e_a[e];
}

// A loop from edge i, followed from its second corner while an unused edge meets the corner. The loops' edges are in lseq, a
// loop's run by start and count.
function trace_from(F, i) {
  const start = F.nlseq;
  F.lseq[F.nlseq++] = i;
  F.used[i] = 1;
  let p = F.e_b[i];
  for (;;) {
    const nx = free_edge_at(F, p);
    if (nx < 0) break;
    F.used[nx] = 1;
    F.lseq[F.nlseq++] = nx;
    p = other_corner(F, nx, p);
  }
  if (F.nloops < SIZE.LOOPS) {
    F.lp_start[F.nloops] = start;
    F.lp_count[F.nloops] = F.nlseq - start;
  } else F.over++;
  F.nloops++;
}

function trace_loops(F) {
  F.nlseq = 0;
  F.nloops = 0;
  F.used.fill(0, 0, F.nedges);
  for (let i = 0; i < F.nedges; i++) if (!F.used[i]) trace_from(F, i);
}

// Keeps the stretch of edges at es_edges[start..start+n) as an escarpment when it has ESC_MIN south faces.
function flush_stretch(F, start, n) {
  let south = 0;
  for (let i = 0; i < n; i++) if (F.e_kind[F.es_edges[start + i]] === EDGE_S) south++;
  if (south < P.ESC_MIN) return;
  const id = F.nesc;
  if (id >= SIZE.ESCARPMENTS || F.nesfaces + south > SIZE.ESC_FACES) {
    F.over++;
    return;
  }
  F.es_edge_start[id] = start;
  F.es_edge_count[id] = n;
  F.es_south[id] = south;
  F.es_face_start[id] = F.nesfaces;
  for (let i = 0; i < n; i++) {
    const e = F.es_edges[start + i];
    if (F.e_kind[e] !== EDGE_S) continue;
    F.es_faces[F.nesfaces++] = F.e_cell[e];
    F.face_esc[F.e_cell[e]] = id;
  }
  F.nesc++;
  F.nesedges = start + n;
}

// Rotates a loop to start after a back rim edge and cuts it at the back rims.
function stretches_of(F, lp) {
  const start = F.lp_start[lp];
  const n = F.lp_count[lp];
  let r = -1;
  for (let i = 0; i < n && r < 0; i++) if (F.e_kind[F.lseq[start + i]] === EDGE_N) r = i;
  let cur = F.nesedges;
  let len = 0;
  for (let j = 0; j < n; j++) {
    const e = F.lseq[start + (r < 0 ? j : (r + j) % n)];
    if (F.e_kind[e] === EDGE_N) {
      flush_stretch(F, cur, len);
      cur = F.nesedges;
      len = 0;
    } else F.es_edges[cur + len++] = e;
  }
  flush_stretch(F, cur, len);
}

function find_stair_cells(F, J) {
  F.nstair = 0;
  const g = F.g;
  for (let c = 0; c < g.nr; c++) {
    if (!J.stair[c] || !F.level[c] || c + g.rw >= g.nr || F.level[c + g.rw]) continue;
    if (F.nstair < SIZE.STAIRS) F.stair_cells[F.nstair++] = c;
    else F.over++;
  }
}

// An escarpment's stairs (the stair cells among its faces, by cell) and falls (the feet of the falls whose lip is a face, in the
// falls' order).
function stairs_and_falls(F, e) {
  F.es_stair_start[e] = F.nesstairs;
  for (let i = 0; i < F.nstair; i++) {
    const c = F.stair_cells[i];
    if (F.face_esc[c] === e && F.nesstairs < SIZE.ESC_STAIRS) F.es_stairs[F.nesstairs++] = c;
  }
  F.es_stair_count[e] = F.nesstairs - F.es_stair_start[e];
  F.es_fall_start[e] = F.nesfalls;
  for (let i = 0; i < F.nfalls; i++) {
    if (F.face_esc[F.fall_lip[i]] === e && F.nesfalls < SIZE.ESC_FALLS) F.es_falls[F.nesfalls++] = F.fall_foot[i];
  }
  F.es_fall_count[e] = F.nesfalls - F.es_fall_start[e];
}

// Needs F.level, and F.nfalls with the falls' lips and feet.
export function land_lines(F, J) {
  F.face_esc.fill(-1);
  F.nesc = 0;
  F.nesedges = 0;
  F.nesfaces = 0;
  F.nesstairs = 0;
  F.nesfalls = 0;
  build_edges(F);
  trace_loops(F);
  for (let lp = 0; lp < F.nloops && lp < SIZE.LOOPS; lp++) stretches_of(F, lp);
  find_stair_cells(F, J);
  for (let e = 0; e < F.nesc; e++) stairs_and_falls(F, e);
}
