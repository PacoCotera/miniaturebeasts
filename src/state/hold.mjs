// The records of the hold inside the one game record (state/game.mjs holds them as g.hold and, for each place, g.place[cell].slab and .pod): what the explorer carries, what has become of each slab, and the pods lying in the place.
// Each field has one writer, named beside it; nothing outside this file assigns to them. Plain numbers in fixed arrays (the reference's cargo, fs() and S.pods).
import { MAT_COUNT, POD_MAX, SAMPLE_MAX, WORLD_POD_MAX, ITEM_COUNT } from '../data/hold.mjs';
import { FEAT_MAX } from '../data/walk.mjs';
import { NO_LOIKA } from '../data/night.mjs';

// What is carried: the three supplies, the pods in the case, the satchel's samples (flat, like kinds kept together in the order each kind first came: the reference's capStacks).
export function hold_new() {
  return {
    mat: new Uint8Array(MAT_COUNT),         // writer: hold_set_mat. Energy, Data, Essence, each at most CAP.
    pod_n: 0,                               // writer: hold_pod_put
    pod_ground: new Uint8Array(POD_MAX),    // writer: hold_pod_put. The ground it lay on (its shell).
    pod_how: new Uint8Array(POD_MAX),       // writer: hold_pod_put. How it came: HOW_*.
    pod_day: new Uint8Array(POD_MAX),       // writer: hold_pod_put. The expedition it was taken on.
    pod_loika: new Int16Array(POD_MAX).fill(NO_LOIKA),   // writer: hold_pod_put_her. Whose pod it is (a Loika's id), or NO_LOIKA. One pod is one row wherever it lies: this one is the same row as her pod on the ground.
    pod_bx: new Uint8Array(POD_MAX),        // writer: hold_pod_put_her. The tile of her bed.
    pod_by: new Uint8Array(POD_MAX),
    sample_n: 0,                            // writer: hold_sample_put, hold_clear
    sample_item: new Uint8Array(SAMPLE_MAX),    // writer: hold_sample_put. ITEM_*.
    sample_from: new Int16Array(SAMPLE_MAX),    // writer: hold_sample_put. Who left it (a creature's id).
  };
}

export function hold_set_mat(h, k, n) {
  h.mat[k] = n;
}

export function hold_pod_put(h, at, ground, how, day) {
  hold_pod_put_her(h, at, ground, how, day, NO_LOIKA, 0, 0);
}

// A pod joins the case at place `at`; `loika` is the sleeper whose pod it is (NO_LOIKA for any other), bx and by the tile of her bed.
export function hold_pod_put_her(h, at, ground, how, day, loika, bx, by) {
  for (let i = h.pod_n; i > at; i--) {
    h.pod_ground[i] = h.pod_ground[i - 1];
    h.pod_how[i] = h.pod_how[i - 1];
    h.pod_day[i] = h.pod_day[i - 1];
    h.pod_loika[i] = h.pod_loika[i - 1];
    h.pod_bx[i] = h.pod_bx[i - 1];
    h.pod_by[i] = h.pod_by[i - 1];
  }
  h.pod_ground[at] = ground;
  h.pod_how[at] = how;
  h.pod_day[at] = day;
  h.pod_loika[at] = loika;
  h.pod_bx[at] = bx;
  h.pod_by[at] = by;
  h.pod_n += 1;
}

// The pod at place `at` leaves the case (the sleeper set down on the ground when the Bay is full); the pods after it move up.
export function hold_pod_take(h, at) {
  for (let i = at; i < h.pod_n - 1; i++) {
    h.pod_ground[i] = h.pod_ground[i + 1];
    h.pod_how[i] = h.pod_how[i + 1];
    h.pod_day[i] = h.pod_day[i + 1];
    h.pod_loika[i] = h.pod_loika[i + 1];
    h.pod_bx[i] = h.pod_bx[i + 1];
    h.pod_by[i] = h.pod_by[i + 1];
  }
  h.pod_n -= 1;
}

// The hold goes into a sealed crate: nothing is carried any more (the reference's S.hold = null).
export function hold_clear(h) {
  h.mat.fill(0);
  h.pod_n = 0;
  h.sample_n = 0;
}


// A sample joins the end of its kind's run, or the end of the list when its kind is new.
export function hold_sample_put(h, item, from) {
  let at = h.sample_n;
  for (let i = h.sample_n - 1; i >= 0; i--) {
    if (h.sample_item[i] === item) { at = i + 1; break; }
  }
  for (let i = h.sample_n; i > at; i--) {
    h.sample_item[i] = h.sample_item[i - 1];
    h.sample_from[i] = h.sample_from[i - 1];
  }
  h.sample_item[at] = item;
  h.sample_from[at] = from;
  h.sample_n += 1;
}

// What has become of each slab of the place, by its place in the level's list: whether it moved and where it lies, and what is still on its old tile (-1 for nothing said yet).
export function slab_new() {
  return {
    moved: new Uint8Array(FEAT_MAX),    // writer: slab_move
    x: new Uint8Array(FEAT_MAX),        // writer: slab_move. Where it lies once moved.
    y: new Uint8Array(FEAT_MAX),
    left: new Int8Array(FEAT_MAX).fill(-1),   // writer: slab_set_left. What did not fit when it was pushed (Essence or Data); -1 until a push left something.
  };
}

export function slab_move(s, slot, x, y) {
  s.moved[slot] = 1;
  s.x[slot] = x;
  s.y[slot] = y;
}

export function slab_set_left(s, slot, n) {
  s.left[slot] = n;
}

// The pods lying in the place.
export function podw_new() {
  return {
    n: 0,                                   // writer: podw_put, podw_remove
    x: new Uint8Array(WORLD_POD_MAX),       // writer: podw_put, podw_remove
    y: new Uint8Array(WORLD_POD_MAX),
    ground: new Uint8Array(WORLD_POD_MAX),
    how: new Uint8Array(WORLD_POD_MAX),
    out: new Uint8Array(WORLD_POD_MAX),     // writer: podw_set_out. 1 once a Call has shown it: it stays outlined until taken.
    loika: new Int16Array(WORLD_POD_MAX).fill(NO_LOIKA),   // writer: podw_put_her, podw_put, podw_remove. Whose pod it is, or NO_LOIKA.
    bx: new Uint8Array(WORLD_POD_MAX),      // writer: podw_put_her, podw_remove. The tile of her bed.
    by: new Uint8Array(WORLD_POD_MAX),
    night: new Uint8Array(WORLD_POD_MAX),   // writer: podw_set_night, podw_remove. The night (days passed) her pod closed in: it opens at the first light after it, here or when he comes back.
  };
}

export function podw_set_night(p, at, night) {
  p.night[at] = night;
}

export function podw_put(p, x, y, ground, how) {
  podw_put_her(p, x, y, ground, how, NO_LOIKA, 0, 0);
}

// A pod lies on tile (x, y); `loika` is the sleeper whose pod it is (NO_LOIKA for any other), bx and by the tile of her bed.
export function podw_put_her(p, x, y, ground, how, loika, bx, by) {
  p.x[p.n] = x;
  p.y[p.n] = y;
  p.ground[p.n] = ground;
  p.how[p.n] = how;
  p.out[p.n] = 0;
  p.loika[p.n] = loika;
  p.bx[p.n] = bx;
  p.by[p.n] = by;
  p.n += 1;
}

export function podw_remove(p, at) {
  for (let i = at; i < p.n - 1; i++) {
    p.x[i] = p.x[i + 1];
    p.y[i] = p.y[i + 1];
    p.ground[i] = p.ground[i + 1];
    p.how[i] = p.how[i + 1];
    p.out[i] = p.out[i + 1];
    p.loika[i] = p.loika[i + 1];
    p.bx[i] = p.bx[i + 1];
    p.by[i] = p.by[i + 1];
    p.night[i] = p.night[i + 1];
  }
  p.n -= 1;
}

export function podw_set_out(p, at) {
  p.out[at] = 1;
}

// Queries: read-only.
// The satchel's stacks: the kinds in the order each first came (the flat list keeps a kind's samples together), each with how many it holds.
export function hold_stack_count(h) {
  const seen = new Uint8Array(ITEM_COUNT);
  let n = 0;
  for (let i = 0; i < h.sample_n; i++) {
    const item = h.sample_item[i];
    if (seen[item] === 0) { seen[item] = 1; n += 1; }
  }
  return n;
}

// The kind of the i-th stack, or 0 when there is none.
export function hold_stack_item(h, index) {
  const seen = new Uint8Array(ITEM_COUNT);
  let n = 0;
  for (let i = 0; i < h.sample_n; i++) {
    const item = h.sample_item[i];
    if (seen[item] === 0) {
      if (n === index) return item;
      seen[item] = 1;
      n += 1;
    }
  }
  return 0;
}

export function hold_stack_size(h, item) {
  let n = 0;
  for (let i = 0; i < h.sample_n; i++) if (h.sample_item[i] === item) n += 1;
  return n;
}

// Where slab `slot` lies now: the tile it was baked on (home_x, home_y), or the one it was pushed to.
export function slab_x_now(s, slot, home_x) {
  return s.moved[slot] ? s.x[slot] : home_x;
}

export function slab_y_now(s, slot, home_y) {
  return s.moved[slot] ? s.y[slot] : home_y;
}

export function podw_at(p, x, y) {
  for (let i = 0; i < p.n; i++) if (p.x[i] === x && p.y[i] === y) return i;
  return -1;
}
