// The crate whole in the record and out of it (format 3): what restore.mjs leaves to this file, which has the room: the pods'
// species, ids, genome seeds, places taken in and her name's number in the case, the crates and the places; the samples' ids; the crates'
// day, world turn, species met and world events; the walk's own species met; and the realm's seed and clock the crate and the genome seeds
// are made from. Like restore.mjs it assigns to the game record's fields and goes through no rule.
import { POD_MAX, SAMPLE_MAX, WORLD_POD_MAX } from '../data/hold.mjs';
import { BAY, WEV_MAX } from '../data/cargo.mjs';
import { KNOWN_MAX } from '../data/save-limits.mjs';

// The pods lying in the place at `cell` (the rest of their row is restore.mjs's).
export function load_place_pods(rec, game, cell) {
  const pod_base = cell * WORLD_POD_MAX;
  const pod = game.place[cell].pod;
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    pod.sp[i] = rec.pl_pod_sp[pod_base + i];
    pod.idk[i] = rec.pl_pod_idk[pod_base + i];
    pod.ida[i] = rec.pl_pod_ida[pod_base + i];
    pod.idb[i] = rec.pl_pod_idb[pod_base + i];
    pod.gs[i] = rec.pl_pod_gs[pod_base + i];
    pod.name[i] = rec.pl_pod_name[pod_base + i];
    pod.hid[i] = rec.pl_pod_hid[pod_base + i];
    pod.bur[i] = rec.pl_pod_bur[pod_base + i];
  }
}

export function write_place_pods(rec, game, cell) {
  const pod_base = cell * WORLD_POD_MAX;
  const pod = game.place[cell].pod;
  for (let i = 0; i < WORLD_POD_MAX; i++) {
    rec.pl_pod_sp[pod_base + i] = pod.sp[i];
    rec.pl_pod_idk[pod_base + i] = pod.idk[i];
    rec.pl_pod_ida[pod_base + i] = pod.ida[i];
    rec.pl_pod_idb[pod_base + i] = pod.idb[i];
    rec.pl_pod_gs[pod_base + i] = pod.gs[i];
    rec.pl_pod_name[pod_base + i] = pod.name[i];
    rec.pl_pod_hid[pod_base + i] = pod.hid[i];
    rec.pl_pod_bur[pod_base + i] = pod.bur[i];
  }
}

function load_hold_ids(rec, game) {
  const hold = game.hold;
  for (let i = 0; i < POD_MAX; i++) {
    hold.pod_sp[i] = rec.hold_pod_sp[i];
    hold.pod_idk[i] = rec.hold_pod_idk[i];
    hold.pod_ida[i] = rec.hold_pod_ida[i];
    hold.pod_idb[i] = rec.hold_pod_idb[i];
    hold.pod_gs[i] = rec.hold_pod_gs[i];
    hold.pod_cell[i] = rec.hold_pod_cell[i];
    hold.pod_name[i] = rec.hold_pod_name[i];
    hold.pod_part[i] = rec.hold_pod_part[i];
    hold.pod_land[i] = rec.hold_pod_land[i];
    hold.pod_atlas[i] = rec.hold_pod_atlas[i];
    hold.pod_bur[i] = rec.hold_pod_bur[i];
  }
  for (let i = 0; i < SAMPLE_MAX; i++) {
    hold.sample_id[i] = rec.hold_sample_id[i];
    hold.sample_atlas[i] = rec.hold_sample_atlas[i];
    hold.sample_name[i] = rec.hold_sample_name[i];
    hold.sample_sp[i] = rec.hold_sample_sp[i];
  }
}

function load_bay_pods(rec, game) {
  const bay = game.bay;
  for (let i = 0; i < BAY * POD_MAX; i++) {
    bay.pod_bx[i] = rec.bay_pod_bx[i];
    bay.pod_by[i] = rec.bay_pod_by[i];
    bay.pod_sp[i] = rec.bay_pod_sp[i];
    bay.pod_idk[i] = rec.bay_pod_idk[i];
    bay.pod_ida[i] = rec.bay_pod_ida[i];
    bay.pod_idb[i] = rec.bay_pod_idb[i];
    bay.pod_gs[i] = rec.bay_pod_gs[i];
    bay.pod_cell[i] = rec.bay_pod_cell[i];
    bay.pod_name[i] = rec.bay_pod_name[i];
    bay.pod_part[i] = rec.bay_pod_part[i];
    bay.pod_land[i] = rec.bay_pod_land[i];
    bay.pod_atlas[i] = rec.bay_pod_atlas[i];
  }
  for (let i = 0; i < BAY * SAMPLE_MAX; i++) {
    bay.sample_id[i] = rec.bay_sample_id[i];
    bay.sample_atlas[i] = rec.bay_sample_atlas[i];
    bay.sample_name[i] = rec.bay_sample_name[i];
    bay.sample_sp[i] = rec.bay_sample_sp[i];
  }
}

function load_bay_world(rec, game) {
  const bay = game.bay;
  for (let i = 0; i < BAY; i++) {
    bay.trip[i] = rec.bay_trip[i];
    bay.turn[i] = rec.bay_turn[i];
    bay.met_n[i] = rec.bay_met_n[i];
    bay.ev_n[i] = rec.bay_ev_n[i];
  }
  for (let i = 0; i < BAY * KNOWN_MAX; i++) bay.met[i] = rec.bay_met[i];
  for (let i = 0; i < BAY * WEV_MAX; i++) {
    bay.ev_kind[i] = rec.bay_ev_kind[i];
    bay.ev_place[i] = rec.bay_ev_place[i];
    bay.ev_who[i] = rec.bay_ev_who[i];
    bay.ev_amt[i] = rec.bay_ev_amt[i];
  }
}

// The realm's seed and clock, the walk's species met, the case's pods and samples, the crates.
export function load_crate(rec, game) {
  const trip = game.trip;
  trip.seed = rec.seed;
  trip.turn = rec.turn;
  trip.camps = rec.day_camps;
  trip.met_n = rec.exp_met_count;
  for (let i = 0; i < KNOWN_MAX; i++) trip.met[i] = rec.exp_met[i];
  trip.habits = rec.exp_habits;
  trip.lm.set(rec.exp_lm);
  load_hold_ids(rec, game);
  load_bay_pods(rec, game);
  load_bay_world(rec, game);
}

function write_hold_ids(rec, game) {
  const hold = game.hold;
  for (let i = 0; i < POD_MAX; i++) {
    rec.hold_pod_sp[i] = hold.pod_sp[i];
    rec.hold_pod_idk[i] = hold.pod_idk[i];
    rec.hold_pod_ida[i] = hold.pod_ida[i];
    rec.hold_pod_idb[i] = hold.pod_idb[i];
    rec.hold_pod_gs[i] = hold.pod_gs[i];
    rec.hold_pod_cell[i] = hold.pod_cell[i];
    rec.hold_pod_name[i] = hold.pod_name[i];
    rec.hold_pod_part[i] = hold.pod_part[i];
    rec.hold_pod_land[i] = hold.pod_land[i];
    rec.hold_pod_atlas[i] = hold.pod_atlas[i];
    rec.hold_pod_bur[i] = hold.pod_bur[i];
  }
  for (let i = 0; i < SAMPLE_MAX; i++) {
    rec.hold_sample_id[i] = hold.sample_id[i];
    rec.hold_sample_atlas[i] = hold.sample_atlas[i];
    rec.hold_sample_name[i] = hold.sample_name[i];
    rec.hold_sample_sp[i] = hold.sample_sp[i];
  }
}

function write_bay_pods(rec, game) {
  const bay = game.bay;
  for (let i = 0; i < BAY * POD_MAX; i++) {
    rec.bay_pod_bx[i] = bay.pod_bx[i];
    rec.bay_pod_by[i] = bay.pod_by[i];
    rec.bay_pod_sp[i] = bay.pod_sp[i];
    rec.bay_pod_idk[i] = bay.pod_idk[i];
    rec.bay_pod_ida[i] = bay.pod_ida[i];
    rec.bay_pod_idb[i] = bay.pod_idb[i];
    rec.bay_pod_gs[i] = bay.pod_gs[i];
    rec.bay_pod_cell[i] = bay.pod_cell[i];
    rec.bay_pod_name[i] = bay.pod_name[i];
    rec.bay_pod_part[i] = bay.pod_part[i];
    rec.bay_pod_land[i] = bay.pod_land[i];
    rec.bay_pod_atlas[i] = bay.pod_atlas[i];
  }
  for (let i = 0; i < BAY * SAMPLE_MAX; i++) {
    rec.bay_sample_id[i] = bay.sample_id[i];
    rec.bay_sample_atlas[i] = bay.sample_atlas[i];
    rec.bay_sample_name[i] = bay.sample_name[i];
    rec.bay_sample_sp[i] = bay.sample_sp[i];
  }
}

function write_bay_world(rec, game) {
  const bay = game.bay;
  for (let i = 0; i < BAY; i++) {
    rec.bay_trip[i] = bay.trip[i];
    rec.bay_turn[i] = bay.turn[i];
    rec.bay_met_n[i] = bay.met_n[i];
    rec.bay_ev_n[i] = bay.ev_n[i];
  }
  for (let i = 0; i < BAY * KNOWN_MAX; i++) rec.bay_met[i] = bay.met[i];
  for (let i = 0; i < BAY * WEV_MAX; i++) {
    rec.bay_ev_kind[i] = bay.ev_kind[i];
    rec.bay_ev_place[i] = bay.ev_place[i];
    rec.bay_ev_who[i] = bay.ev_who[i];
    rec.bay_ev_amt[i] = bay.ev_amt[i];
  }
}

export function write_crate(rec, game) {
  const trip = game.trip;
  rec.turn = trip.turn;
  rec.day_camps = trip.camps;
  rec.exp_met_count = trip.met_n;
  for (let i = 0; i < KNOWN_MAX; i++) rec.exp_met[i] = trip.met[i];
  rec.exp_habits = trip.habits;
  rec.exp_lm.set(trip.lm);
  write_hold_ids(rec, game);
  write_bay_pods(rec, game);
  write_bay_world(rec, game);
}
