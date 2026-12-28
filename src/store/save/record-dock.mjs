// The dock part of the save's record (format 4, and the returned pods waiting, added to it later). record.mjs spreads it into save_new.
import { TRIP_MAX, REFUSED_MAX, PEND_MAX } from '../../data/dock.mjs';
import { MIBI_MAX, CARRY_MAX, LM_TRIP_MAX } from '../../data/save-limits.mjs';
import { LAND_MEADOWS } from '../../data/hold.mjs';

// Format 4, the dock. The Probe's tier and Shield, the Station's numbers taken (probe_seen, carry_seen above), the mibis, the
// carried set and the kinds known are the fields above; the dock adds whether the Companion sits in the cradle, the dock count taken, what
// each mibi carries from the Station (growing time, arrival time, the pod it came from, released), the refusals kept and the trips waiting.
export function dock_new() {
  return {
    dock_seated: 0,
    dock_seen: 0,
    mibi_grow_at: new Uint32Array(MIBI_MAX),           // real seconds, 0 none
    mibi_since: new Uint32Array(MIBI_MAX),             // real seconds, 0 none
    mibi_vigour: new Uint8Array(MIBI_MAX),             // format 54: her vigour in percent and the elder bit (data/dock.mjs), 0 none
    mibi_from: new Uint16Array(MIBI_MAX),
    mibi_released: new Uint8Array(MIBI_MAX),
    refused_count: 0,
    refused_seq: new Uint16Array(REFUSED_MAX),
    refused_id: new Int32Array(REFUSED_MAX),
    refused_why: new Uint8Array(REFUSED_MAX),
    trip_count: 0,
    trip_num: new Uint16Array(TRIP_MAX),
    trip_partner: new Int32Array(TRIP_MAX).fill(-1),
    trip_places: new Uint8Array(TRIP_MAX),
    trip_storm: new Uint8Array(TRIP_MAX),
    trip_days: new Uint8Array(TRIP_MAX),
    trip_walked: new Uint8Array(TRIP_MAX),
    trip_habits: new Uint32Array(TRIP_MAX),   // format 58: a bit for each habit row the trip noted
    trip_lm: new Uint16Array(TRIP_MAX * LM_TRIP_MAX),   // format 58: the landmarks the trip found, land slot * LM_SPAN + cell + 1
    trip_carried_n: new Uint8Array(TRIP_MAX),
    trip_carried: new Int32Array(TRIP_MAX * CARRY_MAX),
  };
}

// Added to format 4 (a text without them reads them at their start values: no pod returned, none waiting): the last pod the
// Station returned that was taken in, and the ones waiting to be buried.
export function pending_new() {
  return {
    ret_seen: 0,
    pend_count: 0,
    pend_ret: new Uint16Array(PEND_MAX),
    pend_sp: new Uint8Array(PEND_MAX),
    pend_ground: new Uint8Array(PEND_MAX),
    pend_gs: new Uint32Array(PEND_MAX),
    pend_cell: new Int16Array(PEND_MAX),
    pend_atlas: new Uint8Array(PEND_MAX).fill(LAND_MEADOWS),   // format 51: the land of the place it is buried in
    pend_shed: new Uint16Array(PEND_MAX),
  };
}
