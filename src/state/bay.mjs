// The records of the Bay inside the one game record (state/game.mjs holds them as g.bay, g.trip and g.report): the Companion's sealed Bay, three crates at most, one for each expedition that brought something home,
// the facts of the walk and of the realm's clock a crate carries (the trip), and the report of the expedition that has just ended.
// A note names the setter rules call; the file's own copy, clear and load functions and the save's load (restore.mjs) assign too.
// Nothing outside state/ assigns to them. Plain numbers in fixed arrays (the reference's S.bay, S.report, S.turn, S.day.camps and ex.met).
import { BAY, WEV_MAX } from '../data/cargo.mjs';
import { POD_MAX, SAMPLE_MAX, NO_CELL, GOT_NONE } from '../data/hold.mjs';
import { KNOWN_MAX } from '../data/save-limits.mjs';
import { REP_NONE } from '../data/end.mjs';
import { NO_LOIKA } from '../data/night.mjs';

// The crates. A crate is the hold as it was sealed: its supplies, its pods, its satchel's samples, how much of the reach the walk explored, and what the day and the world were: which end of the day it was
// (trip), the world turn, the species met on the walk and the events the world turn at its end made. Crate i holds pods at i * POD_MAX, samples at i * SAMPLE_MAX, met kinds at i * KNOWN_MAX and events at i * WEV_MAX.
export function bay_new() {
  return {
    n: 0,                                               // writer: bay_seal. The crates in the Bay.
    num: new Uint16Array(BAY),                          // writer: bay_seal. The number of the expedition that sealed it.
    trip: new Uint8Array(BAY),                          // writer: bay_seal. Which end of the day it was: 0 the first, one more for each end made since the day began (the reference's crate id suffix `c<trip>`).
    turn: new Uint32Array(BAY),                         // writer: bay_seal. The world turn when it was sealed (the reference's S.turn).
    mat: new Uint8Array(BAY * 3),                       // writer: bay_seal. Energy, Data, Essence (data/hold.mjs MAT_*).
    explored: new Uint8Array(BAY),                      // writer: bay_seal. The places of the reach the walk explored.
    of: new Uint8Array(BAY),                            // writer: bay_seal. The places of the reach.
    pod_n: new Uint8Array(BAY),                         // writer: bay_seal
    pod_ground: new Uint8Array(BAY * POD_MAX),          // writer: bay_seal
    pod_how: new Uint8Array(BAY * POD_MAX),             // writer: bay_seal
    pod_day: new Uint8Array(BAY * POD_MAX),             // writer: bay_seal
    pod_part: new Uint8Array(BAY * POD_MAX).fill(GOT_NONE),   // writer: bay_seal. The part of day and the ground of the place it was taken in (state/hold.mjs), or GOT_NONE.
    pod_land: new Uint8Array(BAY * POD_MAX).fill(GOT_NONE),   // writer: bay_seal
    pod_loika: new Int16Array(BAY * POD_MAX).fill(NO_LOIKA),   // writer: bay_seal. Whose pod it is (a Loika's id), or NO_LOIKA: the sleeper's pod travels in the crate.
    pod_bx: new Uint8Array(BAY * POD_MAX),              // writer: bay_seal. The tile of her bed.
    pod_by: new Uint8Array(BAY * POD_MAX),              // writer: bay_seal
    pod_sp: new Uint8Array(BAY * POD_MAX),              // writer: bay_seal. The pod rows keep what the case's did (state/hold.mjs): the species, the id's kind and numbers, the genome seed, the place taken in, her name's number.
    pod_idk: new Uint8Array(BAY * POD_MAX),             // writer: bay_seal
    pod_ida: new Int16Array(BAY * POD_MAX),             // writer: bay_seal
    pod_idb: new Uint16Array(BAY * POD_MAX),            // writer: bay_seal
    pod_gs: new Uint32Array(BAY * POD_MAX),             // writer: bay_seal
    pod_cell: new Int16Array(BAY * POD_MAX).fill(NO_CELL),   // writer: bay_seal
    pod_name: new Uint16Array(BAY * POD_MAX),           // writer: bay_seal
    sample_n: new Uint8Array(BAY),                      // writer: bay_seal
    sample_item: new Uint8Array(BAY * SAMPLE_MAX),      // writer: bay_seal
    sample_from: new Int16Array(BAY * SAMPLE_MAX),      // writer: bay_seal
    sample_id: new Uint32Array(BAY * SAMPLE_MAX),       // writer: bay_seal
    met_n: new Uint8Array(BAY),                         // writer: bay_seal. The species met on the walk, in the order met.
    met: new Uint8Array(BAY * KNOWN_MAX),               // writer: bay_seal
    ev_n: new Uint8Array(BAY),                          // writer: bay_seal. The events the world turn at its end made (at most WEV_MAX).
    ev_kind: new Uint8Array(BAY * WEV_MAX),             // writer: bay_seal. WEV_*.
    ev_place: new Uint8Array(BAY * WEV_MAX),            // writer: bay_seal. A kind of land, 0 for none.
    ev_who: new Int16Array(BAY * WEV_MAX).fill(-1),     // writer: bay_seal. A creature or mibi id, -1 for none.
    ev_amt: new Int16Array(BAY * WEV_MAX),              // writer: bay_seal. A count or a code.
  };
}

// The hold goes into the next place of the Bay as one crate; returns its place. h: the hold (state/hold.mjs), t: the trip, num: the expedition's number, trip: which end of the day this is,
// evl: the events of the world turn at its end (evl_new; empty when no world turn ended it).
export function bay_seal(b, h, t, num, trip, explored, of, evl) {
  const at = b.n;
  b.num[at] = num;
  b.trip[at] = trip;
  b.turn[at] = t.turn;
  for (let k = 0; k < 3; k++) b.mat[at * 3 + k] = h.mat[k];
  b.explored[at] = explored;
  b.of[at] = of;
  b.pod_n[at] = h.pod_n;
  for (let i = 0; i < h.pod_n; i++) bay_seal_pod(b, h, at * POD_MAX + i, i);
  b.sample_n[at] = h.sample_n;
  for (let i = 0; i < h.sample_n; i++) {
    b.sample_item[at * SAMPLE_MAX + i] = h.sample_item[i];
    b.sample_from[at * SAMPLE_MAX + i] = h.sample_from[i];
    b.sample_id[at * SAMPLE_MAX + i] = h.sample_id[i];
  }
  b.met_n[at] = t.met_n;
  for (let i = 0; i < t.met_n; i++) b.met[at * KNOWN_MAX + i] = t.met[i];
  b.ev_n[at] = evl.n;
  for (let i = 0; i < evl.n; i++) {
    b.ev_kind[at * WEV_MAX + i] = evl.kind[i];
    b.ev_place[at * WEV_MAX + i] = evl.place[i];
    b.ev_who[at * WEV_MAX + i] = evl.who[i];
    b.ev_amt[at * WEV_MAX + i] = evl.amt[i];
  }
  b.n += 1;
  return at;
}

// A run of `size` rows of a crates' list moves from crate `from` of the list `src` to crate `to` of `dst`.
function run_move(dst, src, size, to, from) {
  for (let k = 0; k < size; k++) dst[to * size + k] = src[from * size + k];
}

// Crate `from` of the Bay `src` becomes crate `to` of the Bay `dst`, every field of it (the one list of a crate's fields: a new field of the crate is added here).
function crate_move(dst, to, src, from) {
  dst.num[to] = src.num[from];
  dst.trip[to] = src.trip[from];
  dst.turn[to] = src.turn[from];
  dst.explored[to] = src.explored[from];
  dst.of[to] = src.of[from];
  dst.pod_n[to] = src.pod_n[from];
  dst.sample_n[to] = src.sample_n[from];
  dst.met_n[to] = src.met_n[from];
  dst.ev_n[to] = src.ev_n[from];
  run_move(dst.mat, src.mat, 3, to, from);
  run_move(dst.pod_ground, src.pod_ground, POD_MAX, to, from);
  run_move(dst.pod_how, src.pod_how, POD_MAX, to, from);
  run_move(dst.pod_day, src.pod_day, POD_MAX, to, from);
  run_move(dst.pod_part, src.pod_part, POD_MAX, to, from);
  run_move(dst.pod_land, src.pod_land, POD_MAX, to, from);
  run_move(dst.pod_loika, src.pod_loika, POD_MAX, to, from);
  run_move(dst.pod_bx, src.pod_bx, POD_MAX, to, from);
  run_move(dst.pod_by, src.pod_by, POD_MAX, to, from);
  run_move(dst.pod_sp, src.pod_sp, POD_MAX, to, from);
  run_move(dst.pod_idk, src.pod_idk, POD_MAX, to, from);
  run_move(dst.pod_ida, src.pod_ida, POD_MAX, to, from);
  run_move(dst.pod_idb, src.pod_idb, POD_MAX, to, from);
  run_move(dst.pod_gs, src.pod_gs, POD_MAX, to, from);
  run_move(dst.pod_cell, src.pod_cell, POD_MAX, to, from);
  run_move(dst.pod_name, src.pod_name, POD_MAX, to, from);
  run_move(dst.sample_item, src.sample_item, SAMPLE_MAX, to, from);
  run_move(dst.sample_from, src.sample_from, SAMPLE_MAX, to, from);
  run_move(dst.sample_id, src.sample_id, SAMPLE_MAX, to, from);
  run_move(dst.met, src.met, KNOWN_MAX, to, from);
  run_move(dst.ev_kind, src.ev_kind, WEV_MAX, to, from);
  run_move(dst.ev_place, src.ev_place, WEV_MAX, to, from);
  run_move(dst.ev_who, src.ev_who, WEV_MAX, to, from);
  run_move(dst.ev_amt, src.ev_amt, WEV_MAX, to, from);
}

const EMPTY_BAY = bay_new();   // never written: the start values a vacated crate goes back to

// The Station took crate `at` (writer of the crates leaving): the crates after it move up and the last place is empty again.
export function bay_take(b, at) {
  for (let i = at; i < b.n - 1; i++) crate_move(b, i, b, i + 1);
  crate_move(b, b.n - 1, EMPTY_BAY, 0);
  b.n -= 1;
}

// The Bay `from` copied whole into `to` (dock_out carries the crates as they stand).
export function bay_copy(to, from) {
  to.n = from.n;
  for (let i = 0; i < BAY; i++) crate_move(to, i, from, i);
}

// A pod or sample of a crate taken up from a record that kept no genome seed or id for it gets one (rules/pods.mjs pods_settle). `at` is the row of the crates' lists.
export function bay_pod_set_gs(b, at, gs) {
  b.pod_gs[at] = gs;
}

export function bay_pod_set_name(b, at, name) {
  b.pod_name[at] = name;
}

export function bay_sample_set_id(b, at, id) {
  b.sample_id[at] = id;
}

// Pod `from` of the hold becomes row `to` of the crates' lists.
function bay_seal_pod(b, h, to, from) {
  b.pod_ground[to] = h.pod_ground[from];
  b.pod_how[to] = h.pod_how[from];
  b.pod_day[to] = h.pod_day[from];
  b.pod_part[to] = h.pod_part[from];
  b.pod_land[to] = h.pod_land[from];
  b.pod_loika[to] = h.pod_loika[from];
  b.pod_bx[to] = h.pod_bx[from];
  b.pod_by[to] = h.pod_by[from];
  b.pod_sp[to] = h.pod_sp[from];
  b.pod_idk[to] = h.pod_idk[from];
  b.pod_ida[to] = h.pod_ida[from];
  b.pod_idb[to] = h.pod_idb[from];
  b.pod_gs[to] = h.pod_gs[from];
  b.pod_cell[to] = h.pod_cell[from];
  b.pod_name[to] = h.pod_name[from];
}

// The events a world turn made, to go into the crate that ends the day (the reference's turned.ev).
export function evl_new() {
  return {
    n: 0,                                               // writer: evl_put
    kind: new Uint8Array(WEV_MAX),                      // writer: evl_put
    place: new Uint8Array(WEV_MAX),                     // writer: evl_put
    who: new Int16Array(WEV_MAX).fill(-1),              // writer: evl_put
    amt: new Int16Array(WEV_MAX),                       // writer: evl_put
  };
}

export function evl_put(e, kind, place, who, amt) {
  if (e.n >= WEV_MAX) return;
  e.kind[e.n] = kind;
  e.place[e.n] = place;
  e.who[e.n] = who;
  e.amt[e.n] = amt;
  e.n += 1;
}

// The facts of the walk and of the realm's clock that a crate carries.
export function trip_new() {
  return {
    seed: 0,                                            // writer: trip_set_seed. The realm's seed (the genome seed and the sample id hash it).
    turn: 0,                                            // writer: trip_set_turn, trip_day_turn. The world turns the realm has made (the reference's S.turn).
    camps: 0,                                           // writer: trip_set_turn, trip_day_turn, trip_camp. The ends made since the day began (the reference's S.day.camps).
    met_n: 0,                                           // writer: trip_met_add, trip_met_clear
    met: new Uint8Array(KNOWN_MAX),                     // writer: trip_met_add, trip_met_clear. The species met on this walk, in the order met (the reference's ex.met).
  };
}

export function trip_set_seed(t, seed) {
  t.seed = seed;
}

export function trip_set_turn(t, turn, camps) {
  t.turn = turn;
  t.camps = camps;
}

// The night passes: the realm's clock is one more and a new day begins with no end made in it.
export function trip_day_turn(t) {
  t.turn += 1;
  t.camps = 0;
}

// An expedition ends (any end that is not the night's): one more end of the day.
export function trip_camp(t) {
  t.camps += 1;
}

// A species seen on the walk for the first time: returns 1 when it was new.
export function trip_met_add(t, sp) {
  for (let i = 0; i < t.met_n; i++) if (t.met[i] === sp) return 0;
  if (t.met_n >= KNOWN_MAX) return 0;
  t.met[t.met_n] = sp;
  t.met_n += 1;
  return 1;
}

// The walk is over: the next one meets its species afresh.
export function trip_met_clear(t) {
  t.met_n = 0;
}

// What the sealed screen says of the expedition that has ended.
export function report_new() {
  return {
    kind: REP_NONE,     // writer: report_set. REP_*.
    n: 0,               // writer: report_set. The expedition's number.
    days: 0,            // writer: report_set. The days the expedition lasted (the nights that passed, and one).
    places: 0,          // writer: report_set. The places walked.
    habits: 0,          // writer: report_set. The habits noted.
    tier: 0,            // writer: report_set. The highest tier of place entered (data/end.mjs GROUND_TIER).
    data: 0,            // writer: report_set. The Data the walk brought in from strike marks and creature acts.
    acts: 0,            // writer: report_set. The creature acts the walk saw.
    sealed: -1,         // writer: report_set. The crate's place in the Bay when one was sealed, else -1.
  };
}

// The crate the report names left the Bay (-1), or the ones before it did and its place is one less (writer with report_set).
export function report_set_sealed(r, sealed) {
  r.sealed = sealed;
}

export function report_set(r, kind, n, days, places, habits, tier, data, acts, sealed) {
  r.kind = kind;
  r.n = n;
  r.days = days;
  r.places = places;
  r.habits = habits;
  r.tier = tier;
  r.data = data;
  r.acts = acts;
  r.sealed = sealed;
}
