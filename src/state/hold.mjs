// The records of the hold inside the one game record (state/game.mjs holds them as g.hold and, for each place, g.place[cell].slab and
// .pod): what the explorer carries, what has become of each slab, and the pods lying in the place. A note names the setter rules call; the
// file's own copy, clear and load functions and the save's load (restore.mjs) assign too. Nothing outside state/ assigns to them. Plain
// numbers in fixed arrays (the reference's cargo, fs() and S.pods).
import {
  MAT_COUNT, POD_MAX, SAMPLE_MAX, WORLD_POD_MAX, HOLD_PODS, ITEM_COUNT, NO_CELL, GOT_NONE, LAND_MEADOWS, IDK_GROUND,
} from '../data/hold.mjs';
import { item_noun } from '../data/habit.mjs';
import { FEAT_MAX } from '../data/walk.mjs';
import { PHASE_MAP, PHASE_PLACE, MAP_CELLS } from '../data/expedition.mjs';
import { BAY } from '../data/cargo.mjs';
import { END_NOTHING, END_EMPTY, END_FULL, END_NIGHT, END_SEAL, END_BREAK, TALLY_N, TALLY_FROM, TALLY_TO } from '../data/end.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { CASSETTE_CARRIED } from '../data/cassette.mjs';

// What is carried: the three supplies, the pods in the case, the satchel's samples (flat, like kinds kept together in the order each
// kind first came: the reference's capStacks).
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
    // writer: hold_pod_put_her (the Meadows), hold_pod_set_atlas. The land it was
    // taken in: its slot in the atlas (pod_land above is a ground).
    pod_atlas: new Uint8Array(POD_MAX).fill(LAND_MEADOWS),
    // writer: hold_pod_put_her (0), hold_pod_set_bur. 1 when it was dug up (the reference's `bur`): it says "from a hole".
    pod_bur: new Uint8Array(POD_MAX),
    sample_n: 0,                            // writer: hold_sample_put, hold_clear
    sample_item: new Uint8Array(SAMPLE_MAX),    // writer: hold_sample_put. ITEM_*.
    sample_from: new Int16Array(SAMPLE_MAX),    // writer: hold_sample_put. Who left it (a creature's id).
    // writer: hold_sample_put. The land it was found in (its slot in the atlas), her name's number (the kind in the high byte) and her
    // kind, as they were at the find: a sample of another land cannot read them from the tables of the land in play.
    sample_atlas: new Uint8Array(SAMPLE_MAX).fill(LAND_MEADOWS),
    sample_name: new Uint16Array(SAMPLE_MAX),
    sample_sp: new Uint8Array(SAMPLE_MAX),
    // writer: hold_sample_put. The reference's hash(seed, 'sample', her id, habit), fixed at the find.
    sample_id: new Uint32Array(SAMPLE_MAX),
  };
}

export function hold_set_mat(hold, k, count) {
  hold.mat[k] = count;
}

// One pod row of the case moves from place `from` to place `to`.
function hold_pod_copy(hold, to, from) {
  hold.pod_ground[to] = hold.pod_ground[from];
  hold.pod_how[to] = hold.pod_how[from];
  hold.pod_day[to] = hold.pod_day[from];
  hold.pod_loika[to] = hold.pod_loika[from];
  hold.pod_bx[to] = hold.pod_bx[from];
  hold.pod_by[to] = hold.pod_by[from];
  hold.pod_sp[to] = hold.pod_sp[from];
  hold.pod_idk[to] = hold.pod_idk[from];
  hold.pod_ida[to] = hold.pod_ida[from];
  hold.pod_idb[to] = hold.pod_idb[from];
  hold.pod_gs[to] = hold.pod_gs[from];
  hold.pod_cell[to] = hold.pod_cell[from];
  hold.pod_name[to] = hold.pod_name[from];
  hold.pod_part[to] = hold.pod_part[from];
  hold.pod_land[to] = hold.pod_land[from];
  hold.pod_atlas[to] = hold.pod_atlas[from];
  hold.pod_bur[to] = hold.pod_bur[from];
}

// The pod at `at` of the case was dug up (1) or lay on the ground (0).
export function hold_pod_set_bur(hold, at, bur) {
  hold.pod_bur[at] = bur;
}

// A pod joins the case at place `at`: `pod` is { ground, how, day, loika, bx, by }; `loika` is the sleeper whose pod it is (NO_LOIKA for
// any other), bx and by the tile of her bed. Its id and genome seed are set apart (hold_pod_set_id): until then it has none.
export function hold_pod_put_her(hold, at, pod) {
  for (let i = hold.pod_n; i > at; i--) hold_pod_copy(hold, i, i - 1);
  hold.pod_ground[at] = pod.ground;
  hold.pod_how[at] = pod.how;
  hold.pod_day[at] = pod.day;
  hold.pod_loika[at] = pod.loika;
  hold.pod_bx[at] = pod.bx;
  hold.pod_by[at] = pod.by;
  hold_pod_set_id(hold, at, { sp: 0, idk: 0, ida: 0, idb: 0, cell: NO_CELL, name: 0, gs: 0 });
  hold_pod_set_got(hold, at, GOT_NONE, GOT_NONE);
  hold.pod_atlas[at] = LAND_MEADOWS;
  hold.pod_bur[at] = 0;
  hold.pod_n += 1;
}

// The pod at `at` was taken in part of day `part` (PART_*) and in a place of ground `land` (the ground's number): the reference's
// `got.part` and `got.place`, the words the Station keeps with a crate's pods.
export function hold_pod_set_got(hold, at, part, land) {
  hold.pod_part[at] = part;
  hold.pod_land[at] = land;
}

// The pod at `at` is the one of this id: `id` is { sp, idk, ida, idb, cell, name, gs }, of species `sp`, its id (idk, ida, idb:
// data/pod-id.mjs), taken in place `cell`, her name's number `name`, with the genome seed `gs`.
export function hold_pod_set_id(hold, at, id) {
  hold.pod_sp[at] = id.sp;
  hold.pod_idk[at] = id.idk;
  hold.pod_ida[at] = id.ida;
  hold.pod_idb[at] = id.idb;
  hold.pod_cell[at] = id.cell;
  hold.pod_name[at] = id.name;
  hold.pod_gs[at] = id.gs;
}

// The land the pod at `at` was taken in: its slot in the atlas.
export function hold_pod_set_atlas(hold, at, atlas) {
  hold.pod_atlas[at] = atlas;
}

// A pod taken up from a record has her name's number made again from the game's names (rules/pods.mjs pods_settle).
export function hold_pod_set_name(hold, at, name) {
  hold.pod_name[at] = name;
}

// A pod taken up from a record that kept no genome seed for it gets one (rules/pods.mjs pods_settle).
export function hold_pod_set_gs(hold, at, gs) {
  hold.pod_gs[at] = gs;
}

// The land the sample at `at` was found in: its slot in the atlas.
export function hold_sample_set_atlas(hold, at, atlas) {
  hold.sample_atlas[at] = atlas;
}

// A sample taken up from a record has her name's number and her kind made again from the game's tables (rules/pods.mjs pods_settle).
export function hold_sample_set_whose(hold, at, name, sp) {
  hold.sample_name[at] = name;
  hold.sample_sp[at] = sp;
}

// The same for a sample that kept no id.
export function hold_sample_set_id(hold, at, id) {
  hold.sample_id[at] = id;
}

// Is every cradle of the case taken: no pod can join it (1), or is one free (0).
export function hold_pods_full(hold) {
  return hold.pod_n >= HOLD_PODS ? 1 : 0;
}

// The pod at place `at` leaves the case (the sleeper set down on the ground when the Bay is full); the pods after it move up.
export function hold_pod_take(hold, at) {
  for (let i = at; i < hold.pod_n - 1; i++) hold_pod_copy(hold, i, i + 1);
  hold.pod_n -= 1;
}

// The hold goes into a sealed crate: nothing is carried any more (the reference's S.hold = null).
export function hold_clear(hold) {
  hold.mat.fill(0);
  hold.pod_n = 0;
  hold.sample_n = 0;
}


// The Probe went dark: the three supplies and the pods in the case are gone (the pods fell, the supplies are lost); the satchel's
// samples stay until the expedition ends (the reference's goDark clears
// cargo.e, .d, .s and the pods, and only the end's `S.hold = null` takes the samples).
export function hold_lose(hold) {
  hold.mat.fill(0);
  hold.pod_n = 0;
}

// A sample joins the end of its kind's run, or the end of the list when its kind is new. `id` is the reference's
// sample id, fixed at the find.
export function hold_sample_put(hold, item, from, id) {
  let at = hold.sample_n;
  for (let i = hold.sample_n - 1; i >= 0; i--) {
    if (hold.sample_item[i] === item) { at = i + 1; break; }
  }
  for (let i = hold.sample_n; i > at; i--) {
    hold.sample_item[i] = hold.sample_item[i - 1];
    hold.sample_from[i] = hold.sample_from[i - 1];
    hold.sample_id[i] = hold.sample_id[i - 1];
    hold.sample_atlas[i] = hold.sample_atlas[i - 1];
    hold.sample_name[i] = hold.sample_name[i - 1];
    hold.sample_sp[i] = hold.sample_sp[i - 1];
  }
  hold.sample_item[at] = item;
  hold.sample_from[at] = from;
  hold.sample_id[at] = id;
  hold.sample_atlas[at] = LAND_MEADOWS;
  hold.sample_name[at] = 0;
  hold.sample_sp[at] = 0;
  hold.sample_n += 1;
  return at;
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

export function slab_move(slabs, slot, x, y) {
  slabs.moved[slot] = 1;
  slabs.x[slot] = x;
  slabs.y[slot] = y;
}

export function slab_set_left(slabs, slot, count) {
  slabs.left[slot] = count;
}

// The pods lying in the place.
export function podw_new() {
  return {
    count: 0,                                   // writer: podw_put, podw_remove
    x: new Uint8Array(WORLD_POD_MAX),       // writer: podw_put, podw_remove
    y: new Uint8Array(WORLD_POD_MAX),
    ground: new Uint8Array(WORLD_POD_MAX),
    how: new Uint8Array(WORLD_POD_MAX),
    out: new Uint8Array(WORLD_POD_MAX),     // writer: podw_set_out. 1 once a Call has shown it: it stays outlined until taken.
    loika: new Int16Array(WORLD_POD_MAX).fill(NO_LOIKA),   // writer: podw_put_her, podw_put, podw_remove. Whose pod it is, or NO_LOIKA.
    bx: new Uint8Array(WORLD_POD_MAX),      // writer: podw_put_her, podw_remove. The tile of her bed.
    by: new Uint8Array(WORLD_POD_MAX),
    // writer: podw_set_night, podw_remove. The night (days passed) her pod closed in: it opens at the first light after it,
    // here or when he comes back.
    night: new Uint8Array(WORLD_POD_MAX),
    sp: new Uint8Array(WORLD_POD_MAX),      // writer: podw_set_id, podw_remove. The species (SP_*).
    idk: new Uint8Array(WORLD_POD_MAX),     // writer: podw_set_id, podw_remove. How its id is made (IDK_*).
    // writer: podw_set_id, podw_remove. The id's numbers, as in the case (pod_ida and pod_idb above).
    ida: new Int16Array(WORLD_POD_MAX),
    idb: new Uint16Array(WORLD_POD_MAX),    // writer: podw_set_id, podw_remove
    // writer: podw_set_id, podw_remove. The genome seed it carries: GS_NONE until a take fixes it (a pod set down
    // again loses it, as the reference's).
    gs: new Uint32Array(WORLD_POD_MAX),
    name: new Uint16Array(WORLD_POD_MAX),   // writer: podw_set_id, podw_remove. Her name's number, 0 for any other pod.
    // writer: podw_put_her (0), podw_set_buried, podw_show, podw_remove. 1 while it lies hidden: a Call whose reach holds its
    // tile finds it (the reference's `h`).
    hid: new Uint8Array(WORLD_POD_MAX),
    // writer: podw_put_her (0), podw_set_buried, podw_remove. 1 for a pod buried (the reference's `bur`): the check
    // button says "Dig up the pod".
    bur: new Uint8Array(WORLD_POD_MAX),
  };
}

export function podw_set_night(pods, at, night) {
  pods.night[at] = night;
}

export function podw_put(pods, x, y, ground, how) {
  podw_put_her(pods, x, y, { ground, how, loika: NO_LOIKA, bx: 0, by: 0 });
}

// A pod lies on tile (x, y): `pod` is { ground, how, loika, bx, by }; `loika` is the sleeper whose pod it is (NO_LOIKA for any other),
// bx and by the tile of her bed.
export function podw_put_her(pods, x, y, pod) {
  pods.x[pods.count] = x;
  pods.y[pods.count] = y;
  pods.ground[pods.count] = pod.ground;
  pods.how[pods.count] = pod.how;
  pods.out[pods.count] = 0;
  pods.loika[pods.count] = pod.loika;
  pods.bx[pods.count] = pod.bx;
  pods.by[pods.count] = pod.by;
  pods.night[pods.count] = 0;
  pods.hid[pods.count] = 0;
  pods.bur[pods.count] = 0;
  podw_set_id(pods, pods.count, { sp: 0, idk: 0, ida: 0, idb: 0, name: 0, gs: 0 });
  pods.count += 1;
}

// The pod at `at` lies hidden or in sight (`hid`) and is buried or not (`bur`).
export function podw_set_buried(pods, at, hid, bur) {
  pods.hid[at] = hid;
  pods.bur[at] = bur;
}

// A Call found the hidden pod at `at`: it is in sight and stays outlined (the reference's `h = 0, out = 1`).
export function podw_show(pods, at) {
  pods.hid[at] = 0;
  pods.out[at] = 1;
}

// The pod at `at` of the list is the one of this id: `id` is { sp, idk, ida, idb, name, gs }, of species `sp`, its id (data/pod-id.mjs),
// her name's number and its genome seed (podw_put_her leaves them all zero: a pod made without an id).
export function podw_set_id(pods, at, id) {
  pods.sp[at] = id.sp;
  pods.idk[at] = id.idk;
  pods.ida[at] = id.ida;
  pods.idb[at] = id.idb;
  pods.name[at] = id.name;
  pods.gs[at] = id.gs;
}

// Does a pod lie buried on a tile a step from (x, y), a diagonal too: 1 or 0.
export function podw_buried_beside(pods, x, y) {
  for (let k = 0; k < pods.count; k++) if (pods.bur[k] === 1 && Math.abs(pods.x[k] - x) <= 1 && Math.abs(pods.y[k] - y) <= 1) return 1;
  return 0;
}

// The id of a pod of the Hills' ground: its kind and the number its id carries (rules/pods.mjs).
export function podw_set_ground(pods, at, sp, idb) {
  pods.sp[at] = sp;
  pods.idk[at] = IDK_GROUND;
  pods.ida[at] = 0;
  pods.idb[at] = idb;
  pods.name[at] = 0;
  pods.gs[at] = 0;
}

export function podw_set_name(pods, at, name) {
  pods.name[at] = name;
}

// What a line says of a pod rides in the message's b: the name the pod carries (0 for none) and, above it, her kind (`sp`). The pod may
// be of another land, so the land in play's table of ids cannot name her (ui/night-lines.mjs pod_who reads this).
export function pod_who_code(name, sp) {
  return sp * 65536 + name;
}

// Who the pod at `at` of a place is, for a line that speaks of her.
export function podw_who(pods, at) {
  return pod_who_code(pods.name[at], pods.sp[at]);
}

export function podw_remove(pods, at) {
  for (let i = at; i < pods.count - 1; i++) {
    pods.x[i] = pods.x[i + 1];
    pods.y[i] = pods.y[i + 1];
    pods.ground[i] = pods.ground[i + 1];
    pods.how[i] = pods.how[i + 1];
    pods.out[i] = pods.out[i + 1];
    pods.loika[i] = pods.loika[i + 1];
    pods.bx[i] = pods.bx[i + 1];
    pods.by[i] = pods.by[i + 1];
    pods.night[i] = pods.night[i + 1];
    pods.sp[i] = pods.sp[i + 1];
    pods.idk[i] = pods.idk[i + 1];
    pods.ida[i] = pods.ida[i + 1];
    pods.idb[i] = pods.idb[i + 1];
    pods.gs[i] = pods.gs[i + 1];
    pods.name[i] = pods.name[i + 1];
    pods.hid[i] = pods.hid[i + 1];
    pods.bur[i] = pods.bur[i + 1];
  }
  pods.count -= 1;
}

export function podw_set_out(pods, at) {
  pods.out[at] = 1;
}

// Queries: read-only. The satchel's stacks: the kinds in the order each first came (the flat list keeps a kind's samples together),
// each with how many it holds.
export function hold_stack_count(hold) {
  const seen = new Uint8Array(ITEM_COUNT + 1);
  let count = 0;
  for (let i = 0; i < hold.sample_n; i++) {
    const noun = item_noun(hold.sample_sp[i], hold.sample_item[i]);
    if (seen[noun] === 0) { seen[noun] = 1; count += 1; }
  }
  return count;
}

// The noun (data/habit.mjs item_noun: a Tuikis's claw is her shed scale, a stack of its own) of the i-th stack, or 0 when there is none.
export function hold_stack_item(hold, index) {
  const seen = new Uint8Array(ITEM_COUNT + 1);
  let count = 0;
  for (let i = 0; i < hold.sample_n; i++) {
    const noun = item_noun(hold.sample_sp[i], hold.sample_item[i]);
    if (seen[noun] === 0) {
      if (count === index) return noun;
      seen[noun] = 1;
      count += 1;
    }
  }
  return 0;
}

// How many samples a stack of noun `noun` holds.
export function hold_stack_size(hold, noun) {
  let count = 0;
  for (let i = 0; i < hold.sample_n; i++) if (item_noun(hold.sample_sp[i], hold.sample_item[i]) === noun) count += 1;
  return count;
}

// Where slab `slot` lies now: the tile it was baked on (home_x, home_y), or the one it was pushed to.
export function slab_x_now(slabs, slot, home_x) {
  return slabs.moved[slot] ? slabs.x[slot] : home_x;
}

export function slab_y_now(slabs, slot, home_y) {
  return slabs.moved[slot] ? slabs.y[slot] : home_y;
}

export function podw_at(pods, x, y) {
  for (let i = 0; i < pods.count; i++) if (pods.x[i] === x && pods.y[i] === y) return i;
  return -1;
}

// The pod in sight on tile (x, y): a hidden pod is nothing to act on or to stand on (the reference's
// `standers` and occupant count only `!p.h`).
export function podw_shown_at(pods, x, y) {
  for (let i = 0; i < pods.count; i++) if (pods.hid[i] === 0 && pods.x[i] === x && pods.y[i] === y) return i;
  return -1;
}

// The expedition may be ended where it was set out from (the reference's ex.pos === ex.start): on the reach view at the start,
// or in the start's own place.
export function end_can_send(game) {
  return (game.phase === PHASE_MAP || game.phase === PHASE_PLACE) && game.cell === game.start_cell ? 1 : 0;
}

// The places he has been in on this expedition (the reference's ex.entered, made new at each set-out: reachLine :1624, rep.places :3913).
export function end_places(game) {
  let count = 0;
  for (let i = 0; i < MAP_CELLS; i++) count += game.place[i].exp_in;
  return count + game.away.places;   // and the places of the lands he left on this expedition
}

export function end_hold_empty(hold) {
  return hold.mat[0] === 0 && hold.mat[1] === 0 && hold.mat[2] === 0 && hold.pod_n === 0 && hold.sample_n === 0 ? 1 : 0;
}

// The place in the case of the sleeper's pod (the reference's isNightPod: a Loika's pod that slept through the night), or -1.
export function end_sleeper(hold) {
  for (let i = 0; i < hold.pod_n; i++) if (hold.pod_loika[i] !== NO_LOIKA) return i;
  return -1;
}

// What End does with the hold (the reference's sealBranch). Nothing is dug (the rewrite has no burrows), so only a walk
// into a place counts as exploring.
export function end_branch(game) {
  if (game.strike.dark !== 0) return END_BREAK;   // a dark Probe's End is the break (:3887), whatever it explored
  if (end_places(game) === 0) return END_NOTHING;
  const cassettes = game.cassette.state.includes(CASSETTE_CARRIED);   // a cassette in the satchel goes home
  if (end_hold_empty(game.hold) === 1 && !cassettes) return END_EMPTY;
  if (game.bay.count >= BAY) return END_FULL;
  return end_sleeper(game.hold) >= 0 ? END_NIGHT : END_SEAL;
}

// The tally draws only where End seals a crate.
export function end_seals(game) {
  const branch = end_branch(game);
  return branch === END_NIGHT || branch === END_SEAL ? 1 : 0;
}

// What the tally brings home: the pods in the case, the samples in the satchel, and the pages the walk wrote in the Log.
// out: TALLY_N numbers.
export function end_tally(game, out) {
  out[0] = game.hold.pod_n;
  out[1] = game.hold.sample_n;
  out[2] = game.pages;
}

// What each count shows e milliseconds into the tally: a stretch counts 0 to N evenly, one step more than N values so the last lands
// at its end. out: TALLY_N numbers.
export function end_tally_shown(tot, elapsed, out) {
  for (let i = 0; i < TALLY_N; i++) {
    const from_ms = TALLY_FROM[i];
    const to_ms = TALLY_TO[i];
    if (elapsed >= to_ms) out[i] = tot[i];
    else if (elapsed <= from_ms) out[i] = 0;
    else {
      const shown = Math.floor(((elapsed - from_ms) * (tot[i] + 1)) / (to_ms - from_ms));
      out[i] = shown < tot[i] ? shown : tot[i];
    }
  }
}
