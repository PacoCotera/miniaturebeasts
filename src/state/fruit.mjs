// The fruit lying on the ground of a place (the reference's live.fr and live.fid): kept in the place's record as g.place[cell].fruit, as the slab and the pods are.
// A note names the setter rules call; the file's own copy, clear and load functions and the save's load (restore.mjs) assign too.
// Nothing outside state/ assigns to them. A fruit is a tile, an id (the place's next id when it came to lie) and whether he put it down
// (put 1) or it fell (put 0).
import { FRUIT_PLACE_MAX } from '../data/hold.mjs';

export function fruit_new() {
  return {
    n: 0,                                       // writer: fruit_add, fruit_remove, fruit_load
    x: new Uint8Array(FRUIT_PLACE_MAX),         // writer: fruit_add, fruit_remove, fruit_load
    y: new Uint8Array(FRUIT_PLACE_MAX),
    id: new Int32Array(FRUIT_PLACE_MAX),
    put: new Uint8Array(FRUIT_PLACE_MAX),       // 1 when he put it down: acted on and drawn even under the veil
    next: 0,                                    // writer: fruit_add, fruit_set_next. The id the next fruit gets (the reference's fid).
  };
}

// A fruit comes to lie on tile (x, y), with the place's next id. Returns 1, or 0 when the place has no room (nothing changes).
export function fruit_add(f, x, y, put) {
  if (f.n >= FRUIT_PLACE_MAX) return 0;
  f.x[f.n] = x;
  f.y[f.n] = y;
  f.id[f.n] = f.next;
  f.put[f.n] = put;
  f.next += 1;
  f.n += 1;
  return 1;
}

// The fruit at place `at` of the list leaves the ground; the ones after it move up, so the order of lying stays.
export function fruit_remove(f, at) {
  for (let i = at; i < f.n - 1; i++) {
    f.x[i] = f.x[i + 1];
    f.y[i] = f.y[i + 1];
    f.id[i] = f.id[i + 1];
    f.put[i] = f.put[i + 1];
  }
  f.n -= 1;
  f.x[f.n] = 0;   // the vacated place is cleared, so two lists that hold the same fruit are the same bytes
  f.y[f.n] = 0;
  f.id[f.n] = 0;
  f.put[f.n] = 0;
}

// A fruit taken up from a save keeps its own id (restore-fruit.mjs); the next id is set apart (fruit_set_next).
export function fruit_load(f, x, y, id, put) {
  if (f.n >= FRUIT_PLACE_MAX) return 0;
  f.x[f.n] = x;
  f.y[f.n] = y;
  f.id[f.n] = id;
  f.put[f.n] = put;
  f.n += 1;
  return 1;
}

export function fruit_set_next(f, next) {
  f.next = next;
}

// Queries: read-only. The fruit on tile (x, y) as its place in the list, or -1.
export function fruit_at(f, x, y) {
  for (let i = 0; i < f.n; i++) if (f.x[i] === x && f.y[i] === y) return i;
  return -1;
}
