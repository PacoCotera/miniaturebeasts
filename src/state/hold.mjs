// The records of the hold inside the one game record (state/game.mjs holds them as g.hold and, for each place, g.place[cell].slab and
// .pod): what the explorer carries, what has become of each slab, and the pods lying in the place. A note names the setter rules call; the
// file's own copy, clear and load functions and the save's load (restore.mjs) assign too. Nothing outside state/ assigns to them. Plain
// numbers in fixed arrays (the reference's cargo, fs() and S.pods).
import { MAT_COUNT, POD_MAX, SAMPLE_MAX, WORLD_POD_MAX, ITEM_COUNT, NO_CELL, GOT_NONE } from '../data/hold.mjs';
import { FEAT_MAX } from '../data/walk.mjs';
import { PHASE_MAP, PHASE_PLACE, MAP_CELLS } from '../data/expedition.mjs';
import { BAY } from '../data/cargo.mjs';
import { END_NOTHING, END_EMPTY, END_FULL, END_NIGHT, END_SEAL, END_BREAK, TALLY_N, TALLY_FROM, TALLY_TO } from '../data/end.mjs';
import { NO_LOIKA } from '../data/night.mjs';

// What is carried: the three supplies, the pods in the case, the satchel's samples (flat, like kinds kept together in the order each kind
// first came: the reference's capStacks).
export function hold_new() {
  return {
    mat: new Uint8Array(MAT_COUNT),         // writer: hold_set_mat. Energy, Data, Essence, each at most CAP.
    pod_n: 0,                               // writer: hold_pod_put_her
    pod_ground: new Uint8Array(POD_MAX),    // writer: hold_pod_put_her. The ground it lay on (its shell).
    pod_how: new Uint8Array(POD_MAX),       // writer: hold_pod_put_her. How it came: HOW_*.
    pod_day: new Uint8Array(POD_MAX),       // writer: hold_pod_put_her. The expedition it was taken on.
    // writer: hold_pod_put_her. Whose pod it is (a Loika's id), or NO_LOIKA. One pod is one row wherever it lies: this one is the same row
    // as her pod on the ground.
    pod_loika: new Int16Array(POD_MAX).fill(NO_LOIKA),
    pod_bx: new Uint8Array(POD_MAX),        // writer: hold_pod_put_her. The tile of her bed.
    pod_by: new Uint8Array(POD_MAX),
    pod_sp: new Uint8Array(POD_MAX),        // writer: hold_pod_set_id. The species (SP_*).
    pod_idk: new Uint8Array(POD_MAX),       // writer: hold_pod_set_id. How its id is made (IDK_*); data/pod-id.mjs spells it.
    pod_ida: new Int16Array(POD_MAX),       // writer: hold_pod_set_id. The id's first number: a slab's cell, or her id.
    pod_idb: new Uint16Array(POD_MAX),      // writer: hold_pod_set_id. The id's second number: a slab's feature, or a count.
    pod_gs: new Uint32Array(POD_MAX),       // writer: hold_pod_set_id. The genome seed, fixed when the pod was taken (GS_NONE before).
    pod_cell: new Int16Array(POD_MAX).fill(NO_CELL),   // writer: hold_pod_set_id. The place it was taken in.
    pod_name: new Uint16Array(POD_MAX),     // writer: hold_pod_set_id. Her name's number (data/loika-names.mjs), 0 for any other pod.
    // writer: hold_pod_put_her (none), hold_pod_set_got. The part of day it was taken in (PART_*), or GOT_NONE.
    pod_part: new Uint8Array(POD_MAX).fill(GOT_NONE),
    // writer: hold_pod_put_her (none), hold_pod_set_got. The ground word of the place it was taken in (the ground's number), or GOT_NONE.
    pod_land: new Uint8Array(POD_MAX).fill(GOT_NONE),
    // writer: hold_pod_put_her (0), hold_pod_set_bur. 1 when it was dug up (the reference's `bur`): it says "from a hole".
    pod_bur: new Uint8Array(POD_MAX),
    sample_n: 0,                            // writer: hold_sample_put, hold_clear
    sample_item: new Uint8Array(SAMPLE_MAX),    // writer: hold_sample_put. ITEM_*.
    sample_from: new Int16Array(SAMPLE_MAX),    // writer: hold_sample_put. Who left it (a creature's id).
    // writer: hold_sample_put. The reference's hash(seed, 'sample', her id, habit), fixed at the find.
    sample_id: new Uint32Array(SAMPLE_MAX),
  };
}

export function hold_set_mat(h, k, n) {
  h.mat[k] = n;
}

// One pod row of the case moves from place `from` to place `to`.
function hold_pod_copy(h, to, from) {
  h.pod_ground[to] = h.pod_ground[from];
  h.pod_how[to] = h.pod_how[from];
  h.pod_day[to] = h.pod_day[from];
  h.pod_loika[to] = h.pod_loika[from];
  h.pod_bx[to] = h.pod_bx[from];
  h.pod_by[to] = h.pod_by[from];
  h.pod_sp[to] = h.pod_sp[from];
  h.pod_idk[to] = h.pod_idk[from];
  h.pod_ida[to] = h.pod_ida[from];
  h.pod_idb[to] = h.pod_idb[from];
  h.pod_gs[to] = h.pod_gs[from];
  h.pod_cell[to] = h.pod_cell[from];
  h.pod_name[to] = h.pod_name[from];
  h.pod_part[to] = h.pod_part[from];
  h.pod_land[to] = h.pod_land[from];
  h.pod_bur[to] = h.pod_bur[from];
}

// The pod at `at` of the case was dug up (1) or lay on the ground (0).
export function hold_pod_set_bur(h, at, bur) {
  h.pod_bur[at] = bur;
}

// A pod joins the case at place `at`; `loika` is the sleeper whose pod it is (NO_LOIKA for any other), bx and by the tile of her bed. Its
// id and genome seed are set apart (hold_pod_set_id): until then it has none.
export function hold_pod_put_her(h, at, ground, how, day, loika, bx, by) {
  for (let i = h.pod_n; i > at; i--) hold_pod_copy(h, i, i - 1);
  h.pod_ground[at] = ground;
  h.pod_how[at] = how;
  h.pod_day[at] = day;
  h.pod_loika[at] = loika;
  h.pod_bx[at] = bx;
  h.pod_by[at] = by;
  hold_pod_set_id(h, at, 0, 0, 0, 0, NO_CELL, 0, 0);
  hold_pod_set_got(h, at, GOT_NONE, GOT_NONE);
  h.pod_bur[at] = 0;
  h.pod_n += 1;
}

// The pod at `at` was taken in part of day `part` (PART_*) and in a place of ground `land` (the ground's number): the reference's
// `got.part` and `got.place`, the words the Station keeps with a crate's pods.
export function hold_pod_set_got(h, at, part, land) {
  h.pod_part[at] = part;
  h.pod_land[at] = land;
}

// The pod at `at` is the one of this id (idk, ida, idb: data/pod-id.mjs), of species `sp`, taken in place `cell`, her name's number `name`,
// with the genome seed `gs`.
export function hold_pod_set_id(h, at, sp, idk, ida, idb, cell, name, gs) {
  h.pod_sp[at] = sp;
  h.pod_idk[at] = idk;
  h.pod_ida[at] = ida;
  h.pod_idb[at] = idb;
  h.pod_cell[at] = cell;
  h.pod_name[at] = name;
  h.pod_gs[at] = gs;
}

// A pod taken up from a record has her name's number made again from the game's names (rules/pods.mjs pods_settle).
export function hold_pod_set_name(h, at, name) {
  h.pod_name[at] = name;
}

// A pod taken up from a record that kept no genome seed for it gets one (rules/pods.mjs pods_settle).
export function hold_pod_set_gs(h, at, gs) {
  h.pod_gs[at] = gs;
}

// The same for a sample that kept no id.
export function hold_sample_set_id(h, at, id) {
  h.sample_id[at] = id;
}

// The pod at place `at` leaves the case (the sleeper set down on the ground when the Bay is full); the pods after it move up.
export function hold_pod_take(h, at) {
  for (let i = at; i < h.pod_n - 1; i++) hold_pod_copy(h, i, i + 1);
  h.pod_n -= 1;
}

// The hold goes into a sealed crate: nothing is carried any more (the reference's S.hold = null).
export function hold_clear(h) {
  h.mat.fill(0);
  h.pod_n = 0;
  h.sample_n = 0;
}


// The Probe went dark: the three supplies and the pods in the case are gone (the pods fell, the supplies are lost); the satchel's
// samples stay until the expedition ends (the reference's goDark clears
// cargo.e, .d, .s and the pods, and only the end's `S.hold = null` takes the samples).
export function hold_lose(h) {
  h.mat.fill(0);
  h.pod_n = 0;
}

// A sample joins the end of its kind's run, or the end of the list when its kind is new. `id` is the reference's sample id, fixed
// at the find.
export function hold_sample_put(h, item, from, id) {
  let at = h.sample_n;
  for (let i = h.sample_n - 1; i >= 0; i--) {
    if (h.sample_item[i] === item) { at = i + 1; break; }
  }
  for (let i = h.sample_n; i > at; i--) {
    h.sample_item[i] = h.sample_item[i - 1];
    h.sample_from[i] = h.sample_from[i - 1];
    h.sample_id[i] = h.sample_id[i - 1];
  }
  h.sample_item[at] = item;
  h.sample_from[at] = from;
  h.sample_id[at] = id;
  h.sample_n += 1;
}

// What has become of each slab of the place, by its place in the level's list: whether it moved and where it lies, and what is still on its
// old tile (-1 for nothing said yet).
export function slab_new() {
  return {
    moved: new Uint8Array(FEAT_MAX),    // writer: slab_move
    x: new Uint8Array(FEAT_MAX),        // writer: slab_move. Where it lies once moved.
    y: new Uint8Array(FEAT_MAX),
    // writer: slab_set_left. What did not fit when it was pushed (Essence or Data); -1 until a push left something.
    left: new Int8Array(FEAT_MAX).fill(-1),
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
    // writer: podw_set_night, podw_remove. The night (days passed) her pod closed in: it opens at the first light after it, here or when
    // he comes back.
    night: new Uint8Array(WORLD_POD_MAX),
    sp: new Uint8Array(WORLD_POD_MAX),      // writer: podw_set_id, podw_remove. The species (SP_*).
    idk: new Uint8Array(WORLD_POD_MAX),     // writer: podw_set_id, podw_remove. How its id is made (IDK_*).
    // writer: podw_set_id, podw_remove. The id's numbers, as in the case (pod_ida and pod_idb above).
    ida: new Int16Array(WORLD_POD_MAX),
    idb: new Uint16Array(WORLD_POD_MAX),    // writer: podw_set_id, podw_remove
    // writer: podw_set_id, podw_remove. The genome seed it carries: GS_NONE until a take fixes it (a pod set down again loses it,
    // as the reference's).
    gs: new Uint32Array(WORLD_POD_MAX),
    name: new Uint16Array(WORLD_POD_MAX),   // writer: podw_set_id, podw_remove. Her name's number, 0 for any other pod.
    // writer: podw_put_her (0), podw_set_buried, podw_show, podw_remove. 1 while it lies hidden: a Call whose reach holds its tile finds it
    // (the reference's `h`).
    hid: new Uint8Array(WORLD_POD_MAX),
    // writer: podw_put_her (0), podw_set_buried, podw_remove. 1 for a pod buried (the reference's `bur`): the check button says "Dig
    // up the pod".
    bur: new Uint8Array(WORLD_POD_MAX),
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
  p.night[p.n] = 0;
  p.hid[p.n] = 0;
  p.bur[p.n] = 0;
  podw_set_id(p, p.n, 0, 0, 0, 0, 0, 0);
  p.n += 1;
}

// The pod at `at` lies hidden or in sight (`hid`) and is buried or not (`bur`).
export function podw_set_buried(p, at, hid, bur) {
  p.hid[at] = hid;
  p.bur[at] = bur;
}

// A Call found the hidden pod at `at`: it is in sight and stays outlined (the reference's `h = 0, out = 1`).
export function podw_show(p, at) {
  p.hid[at] = 0;
  p.out[at] = 1;
}

// The pod at `at` of the list is the one of this id (data/pod-id.mjs), of species `sp`, with her name's number and its genome seed
// (podw_put_her leaves them all zero: a pod made without an id).
export function podw_set_id(p, at, sp, idk, ida, idb, name, gs) {
  p.sp[at] = sp;
  p.idk[at] = idk;
  p.ida[at] = ida;
  p.idb[at] = idb;
  p.name[at] = name;
  p.gs[at] = gs;
}

export function podw_set_name(p, at, name) {
  p.name[at] = name;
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
    p.sp[i] = p.sp[i + 1];
    p.idk[i] = p.idk[i + 1];
    p.ida[i] = p.ida[i + 1];
    p.idb[i] = p.idb[i + 1];
    p.gs[i] = p.gs[i + 1];
    p.name[i] = p.name[i + 1];
    p.hid[i] = p.hid[i + 1];
    p.bur[i] = p.bur[i + 1];
  }
  p.n -= 1;
}

export function podw_set_out(p, at) {
  p.out[at] = 1;
}

// Queries: read-only. The satchel's stacks: the kinds in the order each first came (the flat list keeps a kind's samples together), each
// with how many it holds.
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

// The pod in sight on tile (x, y): a hidden pod is nothing to act on or to stand on (the reference's `standers` and occupant
// count only `!p.h`).
export function podw_shown_at(p, x, y) {
  for (let i = 0; i < p.n; i++) if (p.hid[i] === 0 && p.x[i] === x && p.y[i] === y) return i;
  return -1;
}

// The expedition may be ended where it was set out from (the reference's ex.pos === ex.start): on the reach view at the start, or in the
// start's own place.
export function end_can_send(g) {
  return (g.phase === PHASE_MAP || g.phase === PHASE_PLACE) && g.cell === g.start_cell ? 1 : 0;
}

// The places he has been in on this expedition (the reference's ex.entered, made new at each set-out: reachLine :1624, rep.places :3913).
export function end_places(g) {
  let n = 0;
  for (let i = 0; i < MAP_CELLS; i++) n += g.place[i].exp_in;
  return n;
}

export function end_hold_empty(h) {
  return h.mat[0] === 0 && h.mat[1] === 0 && h.mat[2] === 0 && h.pod_n === 0 && h.sample_n === 0 ? 1 : 0;
}

// The place in the case of the sleeper's pod (the reference's isNightPod: a Loika's pod that slept through the night), or -1.
export function end_sleeper(h) {
  for (let i = 0; i < h.pod_n; i++) if (h.pod_loika[i] !== NO_LOIKA) return i;
  return -1;
}

// What End does with the hold (the reference's sealBranch). Nothing has been dug yet (the burrows are a later step's), so only a walk into
// a place counts as exploring.
export function end_branch(g) {
  if (g.strike.dark !== 0) return END_BREAK;   // a dark Probe's End is the break (:3887), whatever it explored
  if (end_places(g) === 0) return END_NOTHING;
  if (end_hold_empty(g.hold)) return END_EMPTY;
  if (g.bay.n >= BAY) return END_FULL;
  return end_sleeper(g.hold) >= 0 ? END_NIGHT : END_SEAL;
}

// The tally draws only where End seals a crate.
export function end_seals(g) {
  const b = end_branch(g);
  return b === END_NIGHT || b === END_SEAL ? 1 : 0;
}

// What the tally brings home: the pods in the case, the samples in the satchel, and the pages the walk wrote in the Log.
// out: TALLY_N numbers.
export function end_tally(g, out) {
  out[0] = g.hold.pod_n;
  out[1] = g.hold.sample_n;
  out[2] = g.pages;
}

// What each count shows e milliseconds into the tally: a stretch counts 0 to N evenly, one step more than N values so the last lands at its
// end. out: TALLY_N numbers.
export function end_tally_shown(tot, e, out) {
  for (let i = 0; i < TALLY_N; i++) {
    const a = TALLY_FROM[i];
    const b = TALLY_TO[i];
    if (e >= b) out[i] = tot[i];
    else if (e <= a) out[i] = 0;
    else {
      const n = Math.floor(((e - a) * (tot[i] + 1)) / (b - a));
      out[i] = n < tot[i] ? n : tot[i];
    }
  }
}
