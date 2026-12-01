// The records of step 7 inside the one game record (state/game.mjs holds them as g.bay and g.report): the Companion's sealed Bay, three crates at most, one for each expedition that brought something home,
// and the report of the expedition that has just ended. Each field has one writer, named beside it; nothing outside this file assigns to them. Plain numbers in fixed arrays (the reference's S.bay and S.report).
import { BAY } from '../data/cargo.mjs';
import { POD_MAX, SAMPLE_MAX } from '../data/hold.mjs';
import { REP_NONE } from '../data/end.mjs';
import { NO_LOIKA } from '../data/night.mjs';

// The crates. A crate is the hold as it was sealed: its supplies, its pods, its satchel's samples, and how much of the reach the walk explored. Crate i holds pods at i * POD_MAX and samples at i * SAMPLE_MAX.
export function bay_new() {
  return {
    n: 0,                                               // writer: bay_seal. The crates in the Bay.
    num: new Uint16Array(BAY),                          // writer: bay_seal. The number of the expedition that sealed it.
    mat: new Uint8Array(BAY * 3),                       // writer: bay_seal. Energy, Data, Essence (data/hold.mjs MAT_*).
    explored: new Uint8Array(BAY),                      // writer: bay_seal. The places of the reach the walk explored.
    of: new Uint8Array(BAY),                            // writer: bay_seal. The places of the reach.
    pod_n: new Uint8Array(BAY),                         // writer: bay_seal
    pod_ground: new Uint8Array(BAY * POD_MAX),          // writer: bay_seal
    pod_how: new Uint8Array(BAY * POD_MAX),             // writer: bay_seal
    pod_day: new Uint8Array(BAY * POD_MAX),             // writer: bay_seal
    pod_loika: new Int16Array(BAY * POD_MAX).fill(NO_LOIKA),   // writer: bay_seal. Whose pod it is (a Loika's id), or NO_LOIKA: the sleeper's pod travels in the crate (step 6).
    sample_n: new Uint8Array(BAY),                      // writer: bay_seal
    sample_item: new Uint8Array(BAY * SAMPLE_MAX),      // writer: bay_seal
    sample_from: new Int16Array(BAY * SAMPLE_MAX),      // writer: bay_seal
  };
}

// The hold goes into the next place of the Bay as one crate; returns its place. h: the hold (state/hold.mjs), num: the expedition's number.
export function bay_seal(b, h, num, explored, of) {
  const at = b.n;
  b.num[at] = num;
  for (let k = 0; k < 3; k++) b.mat[at * 3 + k] = h.mat[k];
  b.explored[at] = explored;
  b.of[at] = of;
  b.pod_n[at] = h.pod_n;
  for (let i = 0; i < h.pod_n; i++) {
    b.pod_ground[at * POD_MAX + i] = h.pod_ground[i];
    b.pod_how[at * POD_MAX + i] = h.pod_how[i];
    b.pod_day[at * POD_MAX + i] = h.pod_day[i];
    b.pod_loika[at * POD_MAX + i] = h.pod_loika[i];
  }
  b.sample_n[at] = h.sample_n;
  for (let i = 0; i < h.sample_n; i++) {
    b.sample_item[at * SAMPLE_MAX + i] = h.sample_item[i];
    b.sample_from[at * SAMPLE_MAX + i] = h.sample_from[i];
  }
  b.n += 1;
  return at;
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
