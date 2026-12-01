// An order of drawing by insertion: no list is made and no comparator is passed, so the same lines are the C twin's.

// Puts order[0..n) (indices into key) in the order of key, smallest first; indices with equal keys stand in index order, or in the reverse
// of it when later_first is 1.
export function order_sort(order, n, key, later_first) {
  for (let i = 1; i < n; i++) {
    const v = order[i];
    let j = i - 1;
    while (j >= 0 && order_after(key, order[j], v, later_first)) {
      order[j + 1] = order[j];
      j -= 1;
    }
    order[j + 1] = v;
  }
}

// Whether index a must be drawn after index b.
function order_after(key, a, b, later_first) {
  if (key[a] !== key[b]) return key[a] > key[b];
  return later_first === 1 ? a < b : a > b;
}
