// An order of drawing by insertion: no list is made and no comparator is passed, so the same lines are the C twin's.

// Puts order[0..n) (indices into key) in the order of key, smallest first; indices with equal keys stand in index order, or in the reverse
// of it when later_first is 1.
export function order_sort(order, count, key, later_first) {
  for (let i = 1; i < count; i++) {
    const moved = order[i];
    let j = i - 1;
    while (j >= 0 && order_after(key, order[j], moved, later_first)) {
      order[j + 1] = order[j];
      j -= 1;
    }
    order[j + 1] = moved;
  }
}

// Whether index first must be drawn after index second.
function order_after(key, first, second, later_first) {
  if (key[first] !== key[second]) return key[first] > key[second];
  return later_first === 1 ? first < second : first > second;
}
