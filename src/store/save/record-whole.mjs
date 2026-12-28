// The crate whole and the places' pod ids of the save's record (format 3). record.mjs spreads them into save_new.
import { POD_MAX, SAMPLE_MAX, WORLD_POD_MAX, NO_CELL, GOT_NONE, LAND_MEADOWS } from '../../data/hold.mjs';
import { BAY, WEV_MAX } from '../../data/cargo.mjs';
import { MAP_CELLS, KNOWN_MAX, LM_TRIP_MAX } from '../../data/save-limits.mjs';

// Format 3, the crate whole. A pod row everywhere keeps its species, the kind and numbers of its id (data/pod-id.mjs), its genome
// seed and, in the case and the crates, the place it was taken in; her pod keeps her name's number. A crate keeps which end of the day it
// was, the world turn, the species met on the walk and the events of the turn at its end; a sample keeps its id. The walk's met species are
// the expedition's. The world turn and the day's ends are the old save's `turn` and `day_camps` above (the converter reads them already).
// First the expedition's and the case's part.
export function whole_case_new() {
  return {
    exp_met_count: 0,
    exp_met: new Uint8Array(KNOWN_MAX),
    exp_habits: 0,                       // format 58: a bit for each habit row the walk noted
    exp_lm: new Uint16Array(LM_TRIP_MAX),   // format 58: the landmarks the walk found, land slot * LM_SPAN + cell + 1
    hold_pod_sp: new Uint8Array(POD_MAX),
    hold_pod_idk: new Uint8Array(POD_MAX),
    hold_pod_ida: new Int16Array(POD_MAX),
    hold_pod_idb: new Uint16Array(POD_MAX),
    hold_pod_gs: new Uint32Array(POD_MAX),
    hold_pod_cell: new Int16Array(POD_MAX).fill(NO_CELL),
    hold_pod_name: new Uint16Array(POD_MAX),
    hold_pod_part: new Uint8Array(POD_MAX).fill(GOT_NONE),   // format 5: the part of day and the ground of the place a pod was taken in
    hold_pod_land: new Uint8Array(POD_MAX).fill(GOT_NONE),
    // format 51: the land it was taken in (the atlas slot; land above is a ground)
    hold_pod_atlas: new Uint8Array(POD_MAX).fill(LAND_MEADOWS),
    hold_sample_id: new Uint32Array(SAMPLE_MAX),
  };
}

// The crates' part.
export function whole_bay_new() {
  const pod_slots = BAY * POD_MAX;
  return {
    bay_trip: new Uint8Array(BAY),
    bay_turn: new Uint32Array(BAY),
    bay_pod_bx: new Uint8Array(pod_slots),
    bay_pod_by: new Uint8Array(pod_slots),
    bay_pod_sp: new Uint8Array(pod_slots),
    bay_pod_idk: new Uint8Array(pod_slots),
    bay_pod_ida: new Int16Array(pod_slots),
    bay_pod_idb: new Uint16Array(pod_slots),
    bay_pod_gs: new Uint32Array(pod_slots),
    bay_pod_cell: new Int16Array(pod_slots).fill(NO_CELL),
    bay_pod_name: new Uint16Array(pod_slots),
    bay_pod_part: new Uint8Array(pod_slots).fill(GOT_NONE),
    bay_pod_land: new Uint8Array(pod_slots).fill(GOT_NONE),
    bay_pod_atlas: new Uint8Array(pod_slots).fill(LAND_MEADOWS),
    bay_sample_id: new Uint32Array(BAY * SAMPLE_MAX),
    bay_met_n: new Uint8Array(BAY),
    bay_met: new Uint8Array(BAY * KNOWN_MAX),
    bay_ev_n: new Uint8Array(BAY),
    bay_ev_kind: new Uint8Array(BAY * WEV_MAX),
    bay_ev_place: new Uint8Array(BAY * WEV_MAX),
    bay_ev_who: new Int16Array(BAY * WEV_MAX).fill(-1),
    bay_ev_amt: new Int16Array(BAY * WEV_MAX),
  };
}

// The places' pod ids.
export function whole_place_new() {
  const pod_slots = MAP_CELLS * WORLD_POD_MAX;
  return {
    pl_pod_sp: new Uint8Array(pod_slots),
    pl_pod_idk: new Uint8Array(pod_slots),
    pl_pod_ida: new Int16Array(pod_slots),
    pl_pod_idb: new Uint16Array(pod_slots),
    pl_pod_gs: new Uint32Array(pod_slots),
    pl_pod_name: new Uint16Array(pod_slots),
  };
}
