// The records of the Bay inside the one game record (state/game.mjs holds them as g.bay, g.trip and g.report): the Companion's sealed Bay,
// three crates at most, one for each expedition that brought something home, the facts of the walk and of the realm's clock a crate carries
// (the trip), and the report of the expedition that has just ended. A note names the setter rules call; the file's own copy, clear and load
// functions and the save's load (restore.mjs) assign too. Nothing outside state/ assigns to them. Plain numbers in fixed arrays (the
// reference's S.bay, S.report, S.turn, S.day.camps and ex.met).
import { BAY, WEV_MAX } from '../data/cargo.mjs';
import { POD_MAX, SAMPLE_MAX, NO_CELL, GOT_NONE, LAND_MEADOWS } from '../data/hold.mjs';
import { KNOWN_MAX, LM_TRIP_MAX, LM_SPAN } from '../data/save-limits.mjs';
import { REP_NONE } from '../data/end.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { camp_new } from './camp.mjs';
import { CASSETTE_CRATE_MAX } from '../data/cassette.mjs';

// The crates. A crate is the hold as it was sealed: its supplies, its pods, its satchel's samples, how much of the reach the walk
// explored, and what the day and the world were: which end of the day it was (trip), the world turn, the species met on the walk and
// the events the world turn at its end made. Crate i holds pods at i * POD_MAX, samples at i * SAMPLE_MAX, met kinds at i * KNOWN_MAX
// and events at i * WEV_MAX.
export function bay_new() {
  return {
    count: 0,                                               // writer: bay_seal. The crates in the Bay.
    num: new Uint16Array(BAY),                          // writer: bay_seal. The number of the expedition that sealed it.
    // writer: bay_seal. Which end of the day it was: 0 the first, one more for each end made since the day began
    // (the reference's crate id suffix `c<trip>`).
    trip: new Uint8Array(BAY),
    turn: new Uint32Array(BAY),                         // writer: bay_seal. The world turn when it was sealed (the reference's S.turn).
    mat: new Uint8Array(BAY * 3),                       // writer: bay_seal. Energy, Data, Essence (data/hold.mjs MAT_*).
    explored: new Uint8Array(BAY),                      // writer: bay_seal. The places of the reach the walk explored.
    of: new Uint8Array(BAY),                            // writer: bay_seal. The places of the reach.
    pod_n: new Uint8Array(BAY),                         // writer: bay_seal
    pod_ground: new Uint8Array(BAY * POD_MAX),          // writer: bay_seal
    pod_how: new Uint8Array(BAY * POD_MAX),             // writer: bay_seal
    pod_day: new Uint8Array(BAY * POD_MAX),             // writer: bay_seal
    // writer: bay_seal. The part of day and the ground of the place it was taken in (state/hold.mjs), or GOT_NONE.
    pod_part: new Uint8Array(BAY * POD_MAX).fill(GOT_NONE),
    pod_land: new Uint8Array(BAY * POD_MAX).fill(GOT_NONE),   // writer: bay_seal
    pod_atlas: new Uint8Array(BAY * POD_MAX).fill(LAND_MEADOWS),   // writer: bay_seal. The land it was taken in (the atlas slot).
    // writer: bay_seal. Whose pod it is (a Loika's id), or NO_LOIKA: the sleeper's pod travels in the crate.
    pod_loika: new Int16Array(BAY * POD_MAX).fill(NO_LOIKA),
    pod_bx: new Uint8Array(BAY * POD_MAX),              // writer: bay_seal. The tile of her bed.
    pod_by: new Uint8Array(BAY * POD_MAX),              // writer: bay_seal
    // writer: bay_seal. The pod rows keep what the case's did (state/hold.mjs): the species, the id's kind and numbers, the genome seed,
    // the place taken in, her name's number.
    pod_sp: new Uint8Array(BAY * POD_MAX),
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
    // writer: bay_seal. The sample rows keep what the case's did (state/hold.mjs): the land, her name's number and her kind.
    sample_atlas: new Uint8Array(BAY * SAMPLE_MAX).fill(LAND_MEADOWS),
    sample_name: new Uint16Array(BAY * SAMPLE_MAX),
    sample_sp: new Uint8Array(BAY * SAMPLE_MAX),
    cass_n: new Uint8Array(BAY),                        // writer: bay_seal. The cassettes sealed in it (state/cassette.mjs cassette_seal).
    cass: new Uint8Array(BAY * CASSETTE_CRATE_MAX),     // writer: bay_seal. Their numbers in the realm's set.
    met_n: new Uint8Array(BAY),                         // writer: bay_seal. The species met on the walk, in the order met.
    met: new Uint8Array(BAY * KNOWN_MAX),               // writer: bay_seal
    // The ev_* fields are written by state/restore-crate.mjs alone: a converted save's crates carry events, no rule seals any.
    // writer: restore-crate. The events the world turn at its end made (at most WEV_MAX).
    ev_n: new Uint8Array(BAY),
    ev_kind: new Uint8Array(BAY * WEV_MAX),             // writer: restore-crate. WEV_*.
    ev_place: new Uint8Array(BAY * WEV_MAX),            // writer: restore-crate. A kind of land, 0 for none.
    ev_who: new Int16Array(BAY * WEV_MAX).fill(-1),     // writer: restore-crate. A creature or mibi id, -1 for none.
    ev_amt: new Int16Array(BAY * WEV_MAX),              // writer: restore-crate. A count or a code.
  };
}

// The hold goes into the next place of the Bay as one crate; returns its place. hold: the hold (state/hold.mjs), trip: the trip, `crate`:
// { num, day_end, explored, of }: the expedition's number, which end of the day this is, and the places of the reach the
// walk explored and the reach has. The crate holds no world-turn events: the rewrite's turn collects none
// (docs/differences.md), and bay_take empties a place.
export function bay_seal(bay, hold, trip, crate) {
  const at = bay.count;
  bay.num[at] = crate.num;
  bay.trip[at] = crate.day_end;
  bay.turn[at] = trip.turn;
  for (let k = 0; k < 3; k++) bay.mat[at * 3 + k] = hold.mat[k];
  bay.explored[at] = crate.explored;
  bay.of[at] = crate.of;
  bay.pod_n[at] = hold.pod_n;
  for (let i = 0; i < hold.pod_n; i++) bay_seal_pod(bay, hold, at * POD_MAX + i, i);
  bay.sample_n[at] = hold.sample_n;
  for (let i = 0; i < hold.sample_n; i++) {
    bay.sample_item[at * SAMPLE_MAX + i] = hold.sample_item[i];
    bay.sample_from[at * SAMPLE_MAX + i] = hold.sample_from[i];
    bay.sample_id[at * SAMPLE_MAX + i] = hold.sample_id[i];
    bay.sample_atlas[at * SAMPLE_MAX + i] = hold.sample_atlas[i];
    bay.sample_name[at * SAMPLE_MAX + i] = hold.sample_name[i];
    bay.sample_sp[at * SAMPLE_MAX + i] = hold.sample_sp[i];
  }
  bay.met_n[at] = trip.met_n;
  for (let i = 0; i < trip.met_n; i++) bay.met[at * KNOWN_MAX + i] = trip.met[i];
  bay.cass_n[at] = crate.cass_n | 0;
  for (let i = 0; i < (crate.cass_n | 0); i++) bay.cass[at * CASSETTE_CRATE_MAX + i] = crate.cass[i];
  bay.count += 1;
  return at;
}

// A run of `size` rows of a crates' list moves from crate `from` of the list `src` to crate `to` of `dst`.
function run_move(dst, src, size, to, from) {
  for (let k = 0; k < size; k++) dst[to * size + k] = src[from * size + k];
}

// Crate `from` of the Bay `src` becomes crate `to` of the Bay `dst`, every field of it (the one list of a crate's fields: a new field
// of the crate is added here).
function crate_move(dst, to, src, from) {
  dst.num[to] = src.num[from];
  dst.trip[to] = src.trip[from];
  dst.turn[to] = src.turn[from];
  dst.explored[to] = src.explored[from];
  dst.of[to] = src.of[from];
  dst.pod_n[to] = src.pod_n[from];
  dst.sample_n[to] = src.sample_n[from];
  dst.met_n[to] = src.met_n[from];
  dst.cass_n[to] = src.cass_n[from];
  dst.ev_n[to] = src.ev_n[from];
  run_move(dst.mat, src.mat, 3, to, from);
  run_move(dst.pod_ground, src.pod_ground, POD_MAX, to, from);
  run_move(dst.pod_how, src.pod_how, POD_MAX, to, from);
  run_move(dst.pod_day, src.pod_day, POD_MAX, to, from);
  run_move(dst.pod_part, src.pod_part, POD_MAX, to, from);
  run_move(dst.pod_land, src.pod_land, POD_MAX, to, from);
  run_move(dst.pod_atlas, src.pod_atlas, POD_MAX, to, from);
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
  run_move(dst.sample_atlas, src.sample_atlas, SAMPLE_MAX, to, from);
  run_move(dst.sample_name, src.sample_name, SAMPLE_MAX, to, from);
  run_move(dst.sample_sp, src.sample_sp, SAMPLE_MAX, to, from);
  run_move(dst.met, src.met, KNOWN_MAX, to, from);
  run_move(dst.cass, src.cass, CASSETTE_CRATE_MAX, to, from);
  run_move(dst.ev_kind, src.ev_kind, WEV_MAX, to, from);
  run_move(dst.ev_place, src.ev_place, WEV_MAX, to, from);
  run_move(dst.ev_who, src.ev_who, WEV_MAX, to, from);
  run_move(dst.ev_amt, src.ev_amt, WEV_MAX, to, from);
}

const EMPTY_BAY = bay_new();   // never written: the start values a vacated crate goes back to

// The Station took crate `at` (writer of the crates leaving): the crates after it move up and the last place is empty again.
export function bay_take(bay, at) {
  for (let i = at; i < bay.count - 1; i++) crate_move(bay, i, bay, i + 1);
  crate_move(bay, bay.count - 1, EMPTY_BAY, 0);
  bay.count -= 1;
}

// The Bay `from` copied whole into `to` (dock_out carries the crates as they stand).
export function bay_copy(to, from) {
  to.count = from.count;
  for (let i = 0; i < BAY; i++) crate_move(to, i, from, i);
}

// A pod or sample of a crate taken up from a record that kept no genome seed or id for it gets one (rules/pods.mjs pods_settle). `at` is
// the row of the crates' lists.
export function bay_pod_set_gs(bay, at, gs) {
  bay.pod_gs[at] = gs;
}

export function bay_pod_set_name(bay, at, name) {
  bay.pod_name[at] = name;
}

export function bay_sample_set_whose(bay, at, name, sp) {
  bay.sample_name[at] = name;
  bay.sample_sp[at] = sp;
}

export function bay_sample_set_id(bay, at, id) {
  bay.sample_id[at] = id;
}

// Pod `from` of the hold becomes row `to` of the crates' lists.
function bay_seal_pod(bay, hold, to, from) {
  bay.pod_ground[to] = hold.pod_ground[from];
  bay.pod_how[to] = hold.pod_how[from];
  bay.pod_day[to] = hold.pod_day[from];
  bay.pod_part[to] = hold.pod_part[from];
  bay.pod_land[to] = hold.pod_land[from];
  bay.pod_atlas[to] = hold.pod_atlas[from];
  bay.pod_loika[to] = hold.pod_loika[from];
  bay.pod_bx[to] = hold.pod_bx[from];
  bay.pod_by[to] = hold.pod_by[from];
  bay.pod_sp[to] = hold.pod_sp[from];
  bay.pod_idk[to] = hold.pod_idk[from];
  bay.pod_ida[to] = hold.pod_ida[from];
  bay.pod_idb[to] = hold.pod_idb[from];
  bay.pod_gs[to] = hold.pod_gs[from];
  bay.pod_cell[to] = hold.pod_cell[from];
  bay.pod_name[to] = hold.pod_name[from];
}

// The facts of the walk and of the realm's clock that a crate carries.
export function trip_new() {
  return {
    // writer: trip_set_seed. The realm's seed (the genome seed and the sample id hash it).
    seed: 0,
    // writer: trip_day_turn, restore-crate. The world turns the realm has made (the reference's S.turn).
    turn: 0,
    // writer: restore. The land in play: its slot in the atlas (down * 5 + across). A
    // pod, sample, returned pod and Log row take it when made.
    atlas: LAND_MEADOWS,
    // writer: trip_day_turn, trip_camp, restore-crate. The ends made since the day began (the reference's S.day.camps).
    camps: 0,
    met_n: 0,                                           // writer: trip_met_add, trip_walk_clear
    // writer: trip_met_add, trip_walk_clear. The species met on this walk, in the order met (the reference's ex.met).
    met: new Uint8Array(KNOWN_MAX),
    // writer: trip_habit_add, trip_lm_add, trip_walk_clear. What the walk noted: a bit for each habit row (data/habit.mjs), and
    // the landmarks found, as land slot * LM_SPAN + cell + 1 (0 none; data/save-limits.mjs LM_SPAN), in the order found.
    habits: 0,
    lm: new Uint16Array(LM_TRIP_MAX),
    camp: camp_new(),   // the camp and the night's find round it, run-time only (state/camp.mjs holds its writers)
  };
}

export function trip_set_seed(trip, seed) {
  trip.seed = seed;
}

// The night passes: the realm's clock is one more and a new day begins with no end made in it.
export function trip_day_turn(trip) {
  trip.turn += 1;
  trip.camps = 0;
}

// An expedition ends (any end that is not the night's): one more end of the day.
export function trip_camp(trip) {
  trip.camps += 1;
}

// A species seen on the walk for the first time: returns 1 when it was new.
export function trip_met_add(trip, sp) {
  for (let i = 0; i < trip.met_n; i++) if (trip.met[i] === sp) return 0;
  if (trip.met_n >= KNOWN_MAX) return 0;
  trip.met[trip.met_n] = sp;
  trip.met_n += 1;
  return 1;
}

// Has the walk met this species.
export function trip_met_has(trip, sp) {
  for (let i = 0; i < trip.met_n; i++) if (trip.met[i] === sp) return 1;
  return 0;
}

// The walk is over: the next one meets its species, notes its habits and finds its landmarks afresh.
export function trip_walk_clear(trip) {
  trip.met_n = 0;
  trip.habits = 0;
  trip.lm.fill(0);
}

// A habit noted on the walk (its row, data/habit.mjs).
export function trip_habit_add(trip, row) {
  trip.habits |= 1 << row;
}

// A landmark found on the walk, in the place `cell` of the land of `slot`: kept once (as slot * LM_SPAN + cell + 1), up to LM_TRIP_MAX.
export function trip_lm_add(trip, slot, cell) {
  const code = slot * LM_SPAN + cell + 1;
  for (let i = 0; i < LM_TRIP_MAX; i++) {
    if (trip.lm[i] === code) return;
    if (trip.lm[i] === 0) { trip.lm[i] = code; return; }
  }
}

// What the sealed screen says of the expedition that has ended.
export function report_new() {
  return {
    kind: REP_NONE,     // writer: report_set. REP_*.
    number: 0,               // writer: report_set. The expedition's number.
    days: 0,            // writer: report_set. The days the expedition lasted (the nights that passed, and one).
    places: 0,          // writer: report_set. The places walked.
    tier: 0,            // writer: report_set. The highest tier of place entered (data/end.mjs GROUND_TIER).
    data: 0,            // writer: report_set. The Data the walk brought in from strike marks and creature acts.
    acts: 0,            // writer: report_set. The creature acts the walk saw.
    sealed: -1,         // writer: report_set. The crate's place in the Bay when one was sealed, else -1.
    pods: 0,            // writer: report_set. The pods the sealed crate held; kept after the Station takes the crate, for the card.
    cass: 0,            // writer: report_set. The cassettes the sealed crate held; kept the same way.
    cass: 0,            // writer: report_set. The cassettes the sealed crate held; kept the same way.
  };
}

// The crate the report names left the Bay (-1), or the ones before it did and its place is one less (writer with report_set).
export function report_set_sealed(report, sealed) {
  report.sealed = sealed;
}

// The card of an expedition's end: `made` is { kind, number, days, places, tier, data, acts }, and `crate` is { sealed, pods }: the crate
// the end sealed (sealed -1 and pods 0 when none), whose pods the card keeps after the Station takes it.
export function report_set(report, made, crate) {
  report.kind = made.kind;
  report.number = made.number;
  report.days = made.days;
  report.places = made.places;
  report.tier = made.tier;
  report.data = made.data;
  report.acts = made.acts;
  report.sealed = crate.sealed;
  report.pods = crate.pods;
  report.cass = crate.cass_n | 0;   // its cassettes, kept the same way
}
