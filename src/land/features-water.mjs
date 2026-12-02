// The realm's water bodies and streams (reference gen7/features.mjs waterOf), read off the land, the flow and the level.
// A body is a run of cells in one shared array (start and count); a stream is the same; a Set of cells is a byte a cell.
// J holds: land, coast, wkind, ford, acc, down (arrays a cell); the level is passed on its own because the cuts step asks with its
// working copy.
import { P, WATER, SIZE, SOURCE_ROUNDS, KIND_RIVER, KIND_LAKE, KIND_POND, DROP_NONE } from './features-k.mjs';
import { MOUTH_END, MOUTH_COAST, MOUTH_BODY, MOUTH_WATER, MOUTH_STREAM } from './features-k.mjs';
import { nb_at } from './features-grid.mjs';
import { stable_sort } from './features-sort.mjs';

export function water_make(g) {
  const nr = g.nr;
  return {
    g, over: 0, uphill: 0,
    nbodies: 0, nbcells: 0, nfcells: 0,
    body: new Int32Array(nr), body_kind: new Uint8Array(SIZE.BODIES),
    body_start: new Int32Array(SIZE.BODIES), body_count: new Int32Array(SIZE.BODIES), body_cells: new Int32Array(nr),
    ford_start: new Int32Array(SIZE.BODIES), ford_count: new Int32Array(SIZE.BODIES), ford_cells: new Int32Array(nr),
    nstreams: 0, nscells: 0, sid: new Int32Array(nr),
    st_start: new Int32Array(SIZE.STREAMS), st_count: new Int32Array(SIZE.STREAMS), st_cells: new Int32Array(nr + 8),
    st_mouth_kind: new Uint8Array(SIZE.STREAMS), st_mouth_c: new Int32Array(SIZE.STREAMS), st_mouth_ref: new Int32Array(SIZE.STREAMS),
    st_seen: new Int32Array(SIZE.STREAMS), st_drop: new Uint8Array(SIZE.STREAMS),
    ex: new Uint8Array(nr), sources: new Int32Array(nr), nsources: 0, tmp: new Int32Array(nr),
    lake_n: new Int32Array(SIZE.BODIES), lake_best: new Int32Array(SIZE.BODIES), mouth: new Int32Array(3),
  };
}

function water_reset(w) {
  w.over = 0;
  w.uphill = 0;
  w.nbodies = 0;
  w.nbcells = 0;
  w.nfcells = 0;
  w.nstreams = 0;
  w.nscells = 0;
  w.body.fill(-1);
  w.sid.fill(-1);
  w.ex.fill(0);
}

// Breadth-first from s over wet cells off the coast ring; the body's cells are appended to body_cells in the order found.
function grow_body(w, J, s, id) {
  const start = w.nbcells;
  let tail = start;
  w.body_cells[tail++] = s;
  w.body[s] = id;
  for (let h = start; h < tail; h++) {
    for (let k = 0; k < 4; k++) {
      const n = nb_at(w.g, w.body_cells[h], k);
      if (n < 0 || J.land[n] !== WATER || J.coast[n] || w.body[n] >= 0) continue;
      w.body[n] = id;
      w.body_cells[tail++] = n;
    }
  }
  return tail - start;
}

function body_kind_of(w, J, start, n) {
  let rivers = 0;
  for (let i = 0; i < n; i++) if (J.wkind[w.body_cells[start + i]] === 1) rivers++;
  if (rivers * 2 >= n) return KIND_RIVER;
  return n >= P.LAKE_MIN ? KIND_LAKE : KIND_POND;
}

function add_body(w, J, s) {
  const id = w.nbodies;
  if (id >= SIZE.BODIES) {
    w.over++;
    return;
  }
  const start = w.nbcells;
  const n = grow_body(w, J, s, id);
  w.nbcells += n;
  w.nbodies++;
  w.body_start[id] = start;
  w.body_count[id] = n;
  w.body_kind[id] = body_kind_of(w, J, start, n);
  w.ford_start[id] = w.nfcells;
  for (let i = 0; i < n; i++) {
    const c = w.body_cells[start + i];
    if (J.ford[c]) w.ford_cells[w.nfcells++] = c;
  }
  w.ford_count[id] = w.nfcells - w.ford_start[id];
}

function find_bodies(w, J) {
  for (let s = 0; s < w.g.nr; s++) {
    if (J.land[s] !== WATER || J.coast[s] || w.body[s] >= 0) continue;
    add_body(w, J, s);
  }
}

function is_stream(w, J, c) {
  return J.land[c] !== WATER && !J.coast[c] && J.acc[c] >= P.STREAM_ACC && !w.ex[c];
}

function has_up(w, J, c) {
  for (let k = 0; k < 4; k++) {
    const m = nb_at(w.g, c, k);
    if (m >= 0 && J.down[m] === c && is_stream(w, J, m)) return true;
  }
  return false;
}

function collect_sources(w, J) {
  let n = 0;
  for (let c = 0; c < w.g.nr; c++) if (is_stream(w, J, c) && !has_up(w, J, c)) w.sources[n++] = c;
  w.nsources = n;
}

// The lake or pond beside source s by its k-th neighbour, or -1 (a river, no body, or a body an earlier neighbour already gave).
function lake_of(w, s, k) {
  const n = nb_at(w.g, s, k);
  const b = n < 0 ? -1 : w.body[n];
  if (b < 0 || w.body_kind[b] === KIND_RIVER) return -1;
  for (let j = 0; j < k; j++) {
    const m = nb_at(w.g, s, j);
    if (m >= 0 && w.body[m] === b) return -1;
  }
  return b;
}

// A source beats another when its flow is larger, the lower cell on a tie.
function beats(J, s, t) {
  return J.acc[s] > J.acc[t] || (J.acc[s] === J.acc[t] && s < t);
}

function count_lakes(w, J) {
  w.lake_n.fill(0, 0, w.nbodies);
  w.lake_best.fill(-1, 0, w.nbodies);
  for (let i = 0; i < w.nsources; i++) {
    const s = w.sources[i];
    for (let k = 0; k < 4; k++) {
      const b = lake_of(w, s, k);
      if (b < 0) continue;
      w.lake_n[b]++;
      if (w.lake_best[b] < 0 || beats(J, s, w.lake_best[b])) w.lake_best[b] = s;
    }
  }
}

// A lake lets out one stream: of the lines that start on its shore the one with the most flow stays and the others start one cell on.
// Returns whether any source was moved. (The reference sorts each lake's sources and drops all but the first: the first is the best.)
function drop_extra_sources(w, J) {
  count_lakes(w, J);
  let moved = false;
  for (let i = 0; i < w.nsources; i++) {
    const s = w.sources[i];
    for (let k = 0; k < 4; k++) {
      const b = lake_of(w, s, k);
      if (b < 0 || w.lake_n[b] < 2 || w.lake_best[b] === s) continue;
      w.ex[s] = 1;
      moved = true;
    }
  }
  return moved;
}

function cmp_source(J, a, b) {
  return J.acc[b] - J.acc[a] || a - b;
}

function pick_sources(w, J) {
  for (let round = 0; round < SOURCE_ROUNDS; round++) {
    collect_sources(w, J);
    if (!drop_extra_sources(w, J)) break;
  }
  stable_sort(w.sources, w.nsources, w.tmp, J, cmp_source);
}

// Where the walk down the flow stops at c: water or the coast (the body's kind), or a stream already made; 0 when it goes on.
function mouth_stop(w, J, c, mouth) {
  if (J.land[c] === WATER || J.coast[c]) {
    const b = w.body[c];
    mouth[0] = J.coast[c] ? MOUTH_COAST : b >= 0 ? MOUTH_BODY + w.body_kind[b] : MOUTH_WATER;
    mouth[1] = c;
    mouth[2] = b;
    return 1;
  }
  if (w.sid[c] < 0) return 0;
  mouth[0] = MOUTH_STREAM;
  mouth[1] = c;
  mouth[2] = w.sid[c];
  return 1;
}

function commit_stream(w, start, n, mouth) {
  const id = w.nstreams;
  if (id >= SIZE.STREAMS) {
    w.over++;
    return;
  }
  for (let i = 0; i < n; i++) w.sid[w.st_cells[start + i]] = id;
  w.nstreams++;
  w.nscells += n;
  w.st_start[id] = start;
  w.st_count[id] = n;
  w.st_mouth_kind[id] = mouth[0];
  w.st_mouth_c[id] = mouth[1];
  w.st_mouth_ref[id] = mouth[2];
  w.st_seen[id] = 0;
  w.st_drop[id] = DROP_NONE;
}

// One stream followed from its source: the cells are written after the committed ones and kept only if there are STREAM_MIN of them.
// Where the flow climbs a level the stream starts again above it.
function follow(w, J, level, s) {
  const start = w.nscells;
  const mouth = w.mouth;
  let n = 0;
  let c = s;
  mouth[0] = MOUTH_END;
  mouth[1] = -1;
  mouth[2] = -1;
  while (c >= 0) {
    if (mouth_stop(w, J, c, mouth)) break;
    if (n > 0 && level[c] > level[w.st_cells[start + n - 1]]) {
      w.uphill++;
      n = 0;
    }
    w.st_cells[start + n++] = c;
    c = J.down[c];
  }
  if (n >= P.STREAM_MIN) commit_stream(w, start, n, mouth);
}

// Fills w with the bodies, streams and the uphill count for the land of J and the level given.
export function water_run(w, J, level) {
  water_reset(w);
  find_bodies(w, J);
  pick_sources(w, J);
  for (let i = 0; i < w.nsources; i++) follow(w, J, level, w.sources[i]);
}
