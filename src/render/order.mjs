// An order of drawing by insertion: no list is made and no comparator is passed, so the same lines are the C twin's.
import { TILE, APRON, PROP_SORT_BIAS } from '../data/walk.mjs';
import { SPRITE_FLAG_STAND } from '../data/tileset.mjs';

// Where prop i of the place sorts among the creatures and the pawn, in page rows: its baked feet less the apron and the bias. A hard thing
// one may stand on (SPRITE_FLAG_STAND) sorts no later than `front` rows below the top of its own tile (the creatures' sort less one), so
// who stands on that tile is drawn in front of it; the things on the tiles round it keep their order.
export function prop_sort_get(place, set, i, front) {
  const sort = place.prop_sort[i] - APRON * TILE - PROP_SORT_BIAS;
  if ((set.sprite_flag[place.prop_kind[i]] & SPRITE_FLAG_STAND) === 0) return sort;
  return Math.min(sort, (Math.floor(place.prop_y[i] / TILE) - APRON) * TILE + front);
}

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
