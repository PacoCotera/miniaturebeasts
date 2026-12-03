// The deer path's heap (reference gen7/place.mjs lines 536-540: the closures less, push and pop of cutThicketGaps).
// Entries are (distance, tile) pairs ordered by distance, then by tile, which is a strict order, so the pop order does not depend on how
// the heap sifts. It is the reference's own small heap, not heap.mjs's (which breaks ties by when an entry came in).
// The record K holds hd (Float64Array) and ht (Int32Array) of the entries, nheap their count, and the last pop in pop_d and pop_t.
// The capacity is 5 * W * H: each tile is pushed once as a start (at most 4 per part tile, 6,000) and then at most once for each of
// the 4 neighbours it is taken from, which happens when it is taken from the heap, which happens once for a tile (an entry whose distance
// was bettered since it was pushed is skipped). heap_over counts a push that found no room (it is 0 on every run).

export function land_heap_arrays(K) {
  const cap = 5 * K.W * K.H;
  K.hd = new Float64Array(cap);
  K.ht = new Int32Array(cap);
  K.nheap = 0;
  K.pop_d = 0;
  K.pop_t = 0;
  K.heap_over = 0;
}

function before(K, i, j) {
  return K.hd[i] < K.hd[j] || (K.hd[i] === K.hd[j] && K.ht[i] < K.ht[j]);
}

function swap(K, i, j) {
  const d = K.hd[i];
  const t = K.ht[i];
  K.hd[i] = K.hd[j];
  K.ht[i] = K.ht[j];
  K.hd[j] = d;
  K.ht[j] = t;
}

export function heap_clear(K) {
  K.nheap = 0;
}

export function heap_push(K, d, t) {
  if (K.nheap >= K.hd.length) {
    K.heap_over++;
    return;
  }
  let i = K.nheap++;
  K.hd[i] = d;
  K.ht[i] = t;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (!before(K, i, p)) break;
    swap(K, i, p);
    i = p;
  }
}

// The least entry into pop_d and pop_t.
export function heap_pop(K) {
  K.pop_d = K.hd[0];
  K.pop_t = K.ht[0];
  K.nheap--;
  if (K.nheap === 0) return;
  K.hd[0] = K.hd[K.nheap];
  K.ht[0] = K.ht[K.nheap];
  let i = 0;
  for (;;) {
    let a = 2 * i + 1;
    if (a >= K.nheap) break;
    if (a + 1 < K.nheap && before(K, a + 1, a)) a++;
    if (!before(K, a, i)) break;
    swap(K, i, a);
    i = a;
  }
}
