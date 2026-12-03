// The crate whole in the record and out of it (step 9a, format 3): what restore.mjs leaves to this file, which has the room: the pods'
// species, ids, genome seeds, places taken in and her name's number in the case, the crates and the places; the samples' ids; the crates'
// day, world turn, species met and world events; the walk's own species met; and the realm's seed and clock the crate and the genome seeds
// are made from. Like restore.mjs it assigns to the game record's fields and goes through no rule.
import { POD_MAX, SAMPLE_MAX, WORLD_POD_MAX } from '../data/hold.mjs';
import { BAY, WEV_MAX } from '../data/cargo.mjs';
import { KNOWN_MAX } from '../data/save-limits.mjs';

// The pods lying in the place at `cell` (the rest of their row is restore.mjs's).
export function load_place_pods(rec, g, cell) {
  const p = cell * WORLD_POD_MAX;
  const pod = g.place[cell].pod;
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    pod.sp[i] = rec.pl_pod_sp[p + i];
    pod.idk[i] = rec.pl_pod_idk[p + i];
    pod.ida[i] = rec.pl_pod_ida[p + i];
    pod.idb[i] = rec.pl_pod_idb[p + i];
    pod.gs[i] = rec.pl_pod_gs[p + i];
    pod.name[i] = rec.pl_pod_name[p + i];
    pod.hid[i] = rec.pl_pod_hid[p + i];
    pod.bur[i] = rec.pl_pod_bur[p + i];
  }
}

export function write_place_pods(rec, g, cell) {
  const p = cell * WORLD_POD_MAX;
  const pod = g.place[cell].pod;
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    rec.pl_pod_sp[p + i] = pod.sp[i];
    rec.pl_pod_idk[p + i] = pod.idk[i];
    rec.pl_pod_ida[p + i] = pod.ida[i];
    rec.pl_pod_idb[p + i] = pod.idb[i];
    rec.pl_pod_gs[p + i] = pod.gs[i];
    rec.pl_pod_name[p + i] = pod.name[i];
    rec.pl_pod_hid[p + i] = pod.hid[i];
    rec.pl_pod_bur[p + i] = pod.bur[i];
  }
}

function load_hold_ids(rec, g) {
  const h = g.hold;
  for (let i = 0; i < POD_MAX; i++) {
    h.pod_sp[i] = rec.hold_pod_sp[i];
    h.pod_idk[i] = rec.hold_pod_idk[i];
    h.pod_ida[i] = rec.hold_pod_ida[i];
    h.pod_idb[i] = rec.hold_pod_idb[i];
    h.pod_gs[i] = rec.hold_pod_gs[i];
    h.pod_cell[i] = rec.hold_pod_cell[i];
    h.pod_name[i] = rec.hold_pod_name[i];
    h.pod_part[i] = rec.hold_pod_part[i];
    h.pod_land[i] = rec.hold_pod_land[i];
    h.pod_bur[i] = rec.hold_pod_bur[i];
  }
  for (let i = 0; i < SAMPLE_MAX; i++) h.sample_id[i] = rec.hold_sample_id[i];
}

function load_bay_pods(rec, g) {
  const b = g.bay;
  for (let i = 0; i < BAY * POD_MAX; i++) {
    b.pod_bx[i] = rec.bay_pod_bx[i];
    b.pod_by[i] = rec.bay_pod_by[i];
    b.pod_sp[i] = rec.bay_pod_sp[i];
    b.pod_idk[i] = rec.bay_pod_idk[i];
    b.pod_ida[i] = rec.bay_pod_ida[i];
    b.pod_idb[i] = rec.bay_pod_idb[i];
    b.pod_gs[i] = rec.bay_pod_gs[i];
    b.pod_cell[i] = rec.bay_pod_cell[i];
    b.pod_name[i] = rec.bay_pod_name[i];
    b.pod_part[i] = rec.bay_pod_part[i];
    b.pod_land[i] = rec.bay_pod_land[i];
  }
  for (let i = 0; i < BAY * SAMPLE_MAX; i++) b.sample_id[i] = rec.bay_sample_id[i];
}

function load_bay_world(rec, g) {
  const b = g.bay;
  for (let i = 0; i < BAY; i++) {
    b.trip[i] = rec.bay_trip[i];
    b.turn[i] = rec.bay_turn[i];
    b.met_n[i] = rec.bay_met_n[i];
    b.ev_n[i] = rec.bay_ev_n[i];
  }
  for (let i = 0; i < BAY * KNOWN_MAX; i++) b.met[i] = rec.bay_met[i];
  for (let i = 0; i < BAY * WEV_MAX; i++) {
    b.ev_kind[i] = rec.bay_ev_kind[i];
    b.ev_place[i] = rec.bay_ev_place[i];
    b.ev_who[i] = rec.bay_ev_who[i];
    b.ev_amt[i] = rec.bay_ev_amt[i];
  }
}

// The realm's seed and clock, the walk's species met, the case's pods and samples, the crates.
export function load_crate(rec, g) {
  const t = g.trip;
  t.seed = rec.seed;
  t.turn = rec.turn;
  t.camps = rec.day_camps;
  t.met_n = rec.exp_met_count;
  for (let i = 0; i < KNOWN_MAX; i++) t.met[i] = rec.exp_met[i];
  load_hold_ids(rec, g);
  load_bay_pods(rec, g);
  load_bay_world(rec, g);
}

function write_hold_ids(rec, g) {
  const h = g.hold;
  for (let i = 0; i < POD_MAX; i++) {
    rec.hold_pod_sp[i] = h.pod_sp[i];
    rec.hold_pod_idk[i] = h.pod_idk[i];
    rec.hold_pod_ida[i] = h.pod_ida[i];
    rec.hold_pod_idb[i] = h.pod_idb[i];
    rec.hold_pod_gs[i] = h.pod_gs[i];
    rec.hold_pod_cell[i] = h.pod_cell[i];
    rec.hold_pod_name[i] = h.pod_name[i];
    rec.hold_pod_part[i] = h.pod_part[i];
    rec.hold_pod_land[i] = h.pod_land[i];
    rec.hold_pod_bur[i] = h.pod_bur[i];
  }
  for (let i = 0; i < SAMPLE_MAX; i++) rec.hold_sample_id[i] = h.sample_id[i];
}

function write_bay_pods(rec, g) {
  const b = g.bay;
  for (let i = 0; i < BAY * POD_MAX; i++) {
    rec.bay_pod_bx[i] = b.pod_bx[i];
    rec.bay_pod_by[i] = b.pod_by[i];
    rec.bay_pod_sp[i] = b.pod_sp[i];
    rec.bay_pod_idk[i] = b.pod_idk[i];
    rec.bay_pod_ida[i] = b.pod_ida[i];
    rec.bay_pod_idb[i] = b.pod_idb[i];
    rec.bay_pod_gs[i] = b.pod_gs[i];
    rec.bay_pod_cell[i] = b.pod_cell[i];
    rec.bay_pod_name[i] = b.pod_name[i];
    rec.bay_pod_part[i] = b.pod_part[i];
    rec.bay_pod_land[i] = b.pod_land[i];
  }
  for (let i = 0; i < BAY * SAMPLE_MAX; i++) rec.bay_sample_id[i] = b.sample_id[i];
}

function write_bay_world(rec, g) {
  const b = g.bay;
  for (let i = 0; i < BAY; i++) {
    rec.bay_trip[i] = b.trip[i];
    rec.bay_turn[i] = b.turn[i];
    rec.bay_met_n[i] = b.met_n[i];
    rec.bay_ev_n[i] = b.ev_n[i];
  }
  for (let i = 0; i < BAY * KNOWN_MAX; i++) rec.bay_met[i] = b.met[i];
  for (let i = 0; i < BAY * WEV_MAX; i++) {
    rec.bay_ev_kind[i] = b.ev_kind[i];
    rec.bay_ev_place[i] = b.ev_place[i];
    rec.bay_ev_who[i] = b.ev_who[i];
    rec.bay_ev_amt[i] = b.ev_amt[i];
  }
}

export function write_crate(rec, g) {
  const t = g.trip;
  rec.turn = t.turn;
  rec.day_camps = t.camps;
  rec.exp_met_count = t.met_n;
  for (let i = 0; i < KNOWN_MAX; i++) rec.exp_met[i] = t.met[i];
  write_hold_ids(rec, g);
  write_bay_pods(rec, g);
  write_bay_world(rec, g);
}
