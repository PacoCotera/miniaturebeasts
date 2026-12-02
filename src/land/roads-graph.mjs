// The trails as a graph of cells (reference roadGraph) and the rings of distance from them (ringDist).
// The reference keeps the edges in a Set of `a * 16384 + b` (a < b) and the graph in a Map of arrays; both are walked in the order they
// were filled, and the trail network's answers depend on it
// (the runs of the spurs start at `adj.keys()`, the forks and ends come out in that order, a run's first step is the first neighbour). So
// here an edge is marked in a BYTE TABLE, a cell and a side
// (slot = 2 * the lower cell + 0 for the edge to its east cell, 1 for the edge to its south cell), which answers `has` as the Set does,
// and the edges are also written in order of first
// appearance (ea, eb); the neighbours of a cell are four slots a cell, in the order the edges came; the cells with a neighbour are listed
// in the order they first had one (keys).
// A sorted array would walk the edges in another order and the checker would say so.
//   { nr, on, seen, ne, ea, eb, deg, nbr, keys, nkeys, over }
//   over counts an edge between two cells that are not neighbours on the grid (the reference's key would hold it; the maker never makes
// one).

export function graph_make(nr) {
  return {
    nr, on: new Uint8Array(nr), seen: new Uint8Array(nr * 2), ne: 0, ea: new Int32Array(nr * 2), eb: new Int32Array(nr * 2),
    deg: new Uint8Array(nr), nbr: new Int32Array(nr * 4), keys: new Int32Array(nr), nkeys: 0, over: 0,
  };
}

export function graph_reset(g) {
  g.on.fill(0);
  g.seen.fill(0);
  g.deg.fill(0);
  g.ne = 0;
  g.nkeys = 0;
  g.over = 0;
}

// The slot of the edge between the neighbours a and b in a table of two bytes a cell.
export function edge_slot(a, b) {
  const lo = a < b ? a : b;
  const d = a < b ? b - a : a - b;
  return lo * 2 + (d === 1 ? 0 : 1);
}

function add_edge(g, rw, a, b) {
  const d = a < b ? b - a : a - b;
  if (d !== 1 && d !== rw) {
    g.over++;
    return;
  }
  const slot = edge_slot(a, b);
  if (g.seen[slot]) return;
  g.seen[slot] = 1;
  g.ea[g.ne] = a < b ? a : b;
  g.eb[g.ne++] = a < b ? b : a;
}

function link_edge(g, a, b) {
  if (g.deg[a] === 0) g.keys[g.nkeys++] = a;
  if (g.deg[b] === 0) g.keys[g.nkeys++] = b;
  g.nbr[a * 4 + g.deg[a]++] = b;
  g.nbr[b * 4 + g.deg[b]++] = a;
}

// roadGraph(NR, RW, lists) for lists held as runs of one array: list i is cells[start[i] .. start[i] + count[i]).
export function graph_build(g, rw, nl, start, count, cells) {
  graph_reset(g);
  for (let i = 0; i < nl; i++) {
    for (let j = 0; j < count[i]; j++) {
      const c = cells[start[i] + j];
      g.on[c] = 1;
      if (j > 0) add_edge(g, rw, cells[start[i] + j - 1], c);
    }
  }
  for (let k = 0; k < g.ne; k++) link_edge(g, g.ea[k], g.eb[k]);
  return g;
}

// The neighbour of cell v in the graph, other than `not` (the first one in the order the edges came), or -1.
export function graph_other(g, v, not) {
  for (let k = 0; k < g.deg[v]; k++) if (g.nbr[v * 4 + k] !== not) return g.nbr[v * 4 + k];
  return -1;
}

function ring_step(d, q, qn, rw, rh, c) {
  const x = c % rw;
  const y = (c / rw) | 0;
  let n = qn;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx;
      const Y = y + dy;
      if (X < 0 || Y < 0 || X >= rw || Y >= rh) continue;
      const m = Y * rw + X;
      if (d[m] > d[c] + 1) {
        d[m] = d[c] + 1;
        q[n++] = m;
      }
    }
  }
  return n;
}

// ringDist(on, RW, RH) into d (Int16Array(rw * rh)) with q a scratch Int32Array of rw * rh: the distance in cells (Chebyshev rings) from
// every cell to the nearest trail cell, 999 where none.
export function ring_dist_into(d, q, on, rw, rh) {
  const nr = rw * rh;
  let qn = 0;
  d.fill(999);
  for (let c = 0; c < nr; c++) {
    if (on[c]) {
      d[c] = 0;
      q[qn++] = c;
    }
  }
  for (let h = 0; h < qn; h++) qn = ring_step(d, q, qn, rw, rh, q[h]);
  return d;
}

export function ring_dist(on, rw, rh) {
  return ring_dist_into(new Int16Array(rw * rh), new Int32Array(rw * rh), on, rw, rh);
}
