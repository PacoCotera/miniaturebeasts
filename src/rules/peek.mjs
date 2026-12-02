// What the peek marks in the place in play (the reference's drawLookAround: leftItemsAll kept to pods, slabs and fruit, sorted by row): each thing still to take that is in sight, as its mark and its tile.
// A pod lying where it can be reached, a bush that shows fruit. (A slab's leftovers are listed by the reference too, but its mark is an empty slot: nothing is drawn.) Writes nothing in the game; the record is the caller's.
import { FEAT_MAX, FEAT_BUSH } from '../data/walk.mjs';
import { WORLD_POD_MAX } from '../data/hold.mjs';
import { LOOK_MARK_POD, LOOK_MARK_FRUIT } from '../data/look.mjs';
import { game_here } from '../state/game.mjs';
import { seen_is_seen } from './seen.mjs';
import { finds_reachable_near, finds_fruit_in_sight } from './finds.mjs';

export function peek_new() {
  const room = FEAT_MAX + WORLD_POD_MAX;
  return { n: 0, mark: new Uint8Array(room), x: new Uint8Array(room), y: new Uint8Array(room) };
}

// One thing at (x, y), put in among the others by its row: after those on the same row or above (the reference's sort is stable).
function peek_add(out, mark, x, y) {
  let at = out.n;
  while (at > 0 && out.y[at - 1] > y) {
    out.mark[at] = out.mark[at - 1];
    out.x[at] = out.x[at - 1];
    out.y[at] = out.y[at - 1];
    at -= 1;
  }
  out.mark[at] = mark;
  out.x[at] = x;
  out.y[at] = y;
  out.n += 1;
}

// out: the record of peek_new, filled again. The pods come first in the reference's list, then the bushes in the place's order; a row's order is that order.
export function peek_fill(out, g, lv) {
  const pl = game_here(g);
  out.n = 0;
  for (let i = 0; i < pl.pod.n; i++) {
    if (pl.pod.hid[i] === 0 && seen_is_seen(g, lv, pl.pod.x[i], pl.pod.y[i]) && finds_reachable_near(lv, pl.pod.x[i], pl.pod.y[i])) peek_add(out, LOOK_MARK_POD, pl.pod.x[i], pl.pod.y[i]);
  }
  for (let s = 0; s < lv.feat_n; s++) {
    if (lv.feat_kind[s] === FEAT_BUSH && finds_fruit_in_sight(g, lv, s)) peek_add(out, LOOK_MARK_FRUIT, lv.feat_x[s], lv.feat_y[s]);
  }
}
