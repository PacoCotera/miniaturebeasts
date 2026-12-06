// The trail network's own heap (the reference's heap() in gen7/roads.mjs, kept as it is and not the package's flatqueue): a binary
// min-heap of (priority, id) whole numbers, equal priorities
// ordered by the id, so the same cells come out first on every engine. A record of two fixed arrays and a count; a push past the size is
// counted in `refused` and dropped, never grown.
//   { pr: Int32Array(size), id: Int32Array(size), n, size, refused, top }   top: the priority of the entry rheap_pop returned.

export function rheap_new(size) {
  return { pr: new Int32Array(size), id: new Int32Array(size), n: 0, size, refused: 0, top: 0 };
}

export function rheap_clear(h) {
  h.n = 0;
}

function less(h, i, j) {
  return h.pr[i] < h.pr[j] || (h.pr[i] === h.pr[j] && h.id[i] < h.id[j]);
}

function swap(h, i, j) {
  const p = h.pr[i];
  const v = h.id[i];
  h.pr[i] = h.pr[j];
  h.id[i] = h.id[j];
  h.pr[j] = p;
  h.id[j] = v;
}

export function rheap_push(h, p, v) {
  if (h.n >= h.size) {
    h.refused++;
    return;
  }
  h.pr[h.n] = p;
  h.id[h.n] = v;
  let i = h.n++;
  while (i > 0) {
    const q = (i - 1) >> 1;
    if (!less(h, i, q)) break;
    swap(h, i, q);
    i = q;
  }
}

// The child of i that is to go up, or i when neither is before it.
function first_child(h, i) {
  const l = 2 * i + 1;
  const r = l + 1;
  let m = i;
  if (l < h.n && less(h, l, m)) m = l;
  if (r < h.n && less(h, r, m)) m = r;
  return m;
}

// The id of the first entry, its priority in h.top; the heap must not be empty.
export function rheap_pop(h) {
  const v = h.id[0];
  h.top = h.pr[0];
  h.n--;
  if (h.n > 0) {
    h.pr[0] = h.pr[h.n];
    h.id[0] = h.id[h.n];
    let i = 0;
    for (;;) {
      const m = first_child(h, i);
      if (m === i) break;
      swap(h, i, m);
      i = m;
    }
  }
  return v;
}
