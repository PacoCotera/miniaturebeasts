// The priority queue of the reference's flatqueue 3.1.0 as a record of two fixed arrays and a length: a binary min-heap of whole-number ids by double priority.
// The sift steps are the package's, in its order, so items of equal priority come out in the same order as the package's (the package promises none; the land's results stand on it).
// A push past the size is counted and refused: the heap never grows. A pop of an empty heap answers -1 and its peek of the priority NaN (the package answers undefined).
//   { ids: Int32Array(size), values: Float64Array(size), length, size, refused }

export function heap_new(size) {
  return { ids: new Int32Array(size), values: new Float64Array(size), length: 0, size, refused: 0 };
}

export function heap_clear(h) {
  h.length = 0;
}

// Adds id with the priority; answers 1, or 0 (and counts it in h.refused) when the heap is full.
export function heap_push(h, id, priority) {
  if (h.length === h.size) {
    h.refused++;
    return 0;
  }
  let pos = h.length++;
  while (pos > 0) {
    const parent = (pos - 1) >> 1;
    const parent_value = h.values[parent];
    if (priority >= parent_value) break;
    h.ids[pos] = h.ids[parent];
    h.values[pos] = parent_value;
    pos = parent;
  }
  h.ids[pos] = id;
  h.values[pos] = priority;
  return 1;
}

// The last entry sifted down from the root of the first `last` entries.
function sift_down(h, last) {
  const id = h.ids[last];
  const value = h.values[last];
  let pos = 0;
  const half = last >> 1;
  while (pos < half) {
    const left = (pos << 1) + 1;
    const right = left + 1;
    const child = left + (+(right < last) & +(h.values[right] < h.values[left]));
    if (h.values[child] >= value) break;
    h.ids[pos] = h.ids[child];
    h.values[pos] = h.values[child];
    pos = child;
  }
  h.ids[pos] = id;
  h.values[pos] = value;
}

// Removes the entry of lowest priority and answers its id, or -1 when the heap is empty.
export function heap_pop(h) {
  if (h.length === 0) return -1;
  const top = h.ids[0];
  const last = --h.length;
  if (last > 0) sift_down(h, last);
  return top;
}

// The priority of the entry at the head, or NaN when the heap is empty.
export function heap_peek_value(h) {
  return h.length > 0 ? h.values[0] : NaN;
}
