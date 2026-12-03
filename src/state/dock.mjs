// The dock's part of the one game record (state/game.mjs holds it as g.dock) and the two records the dock exchanges with the Station: dock_out, what the Companion says at a dock, and dock_in, what the Station says back
// (the design: step 9 of the plan, sections 2.1 and 2.2). A note beside a field names the setters here that the rules call; the save's load (restore-dock.mjs load_*) and the old-save converter (convert/) assign the fields too, and nothing else does. Plain numbers in fixed arrays, so each record is a C struct.
// Readers, outside this file: seated, said and carry_seen are read by rules/dock.mjs (seated also by main-dock.mjs, main-page.mjs,
// rules/expedition.mjs and ui/end.mjs); exp_shield and exp_smax by main-fx.mjs, rules/dark.mjs, rules/strike.mjs and rules/probe.mjs;
// tier, shield, probe_seen, known and known_n by rules/dock.mjs and rules/probe.mjs (tier also rules/expedition.mjs, known also
// rules/wild-line.mjs); mibi_n by main-keys.mjs, ui/menu.mjs and rules/first-walk.mjs; ret_seen, pend_n and pend_cell by
// rules/first-walk.mjs, rules/idle-beat.mjs and rules/dock-return.mjs. The mibi_*, carried, lead, refused_* and trip_* lists are read
// by dock_out_fill here, rules/dock.mjs (through the dock_* finders) and restore-dock.mjs write_*.
// A name is a run of letter codes ending in 0 (NAME_MAX letters and the end) in a list of MIBI_MAX of them: the one text the dock carries is the player's own, typed at the Station.
import { BAY } from '../data/cargo.mjs';
import { ID_MAX } from '../data/night.mjs';
import { MIBI_MAX, KNOWN_MAX, CARRY_MAX } from '../data/save-limits.mjs';
import { DOCK_VER, TRIP_MAX, REQ_MAX, RET_MAX, REFUSED_MAX, NAME_MAX, TIER_SHIELD, CARE_NO_GROWN, CARE_NO_MEM } from '../data/dock.mjs';
import { bay_new, bay_copy } from './bay.mjs';

const NAME_ROW = NAME_MAX + 1;

// ---------------------------------------------------------------- the dock's part of the game record
export function dock_new() {
  return {
    seated: 0,                                        // writer: dock_set_seated. 1 while the Companion sits in the Station's cradle (the Station's own flag, as it was last read or pressed).
    said: 0,                                          // writer: dock_set_said. 1 once the freeze has said why this dock; the later refusals are short. Lift starts it again.
    dock_seen: 0,                                     // writer: dock_set_dock_seen. The Station's dock count the Companion has taken (the reference's S.dockSeen).
    probe_seen: 0,                                    // writer: dock_set_probe. The Station's Probe number the Companion has taken.
    carry_seen: 0,                                    // writer: dock_set_carry_seen. The Station's last carry request the Companion has answered.
    ret_seen: 0,                                      // writer: dock_pend_put, dock_set_ret_seen. The number of the last pod the Station returned that the Companion has taken in (the adapter numbers them, step 9g).
    pend_n: 0,                                        // writer: dock_pend_put, dock_pend_remove. Pods returned and not yet buried: each waits for the first time he comes into its place (the reference's x -1).
    pend_ret: new Uint16Array(RET_MAX),               // writer: dock_pend_put, dock_pend_remove. Its number: the pod's id is `r` and this.
    pend_sp: new Uint8Array(RET_MAX),                 // writer: dock_pend_put, dock_pend_remove
    pend_ground: new Uint8Array(RET_MAX),             // writer: dock_pend_put, dock_pend_remove. The ground it lies on, its shell.
    pend_gs: new Uint32Array(RET_MAX),                // writer: dock_pend_put, dock_pend_remove. The genome seed it comes back with.
    pend_cell: new Int16Array(RET_MAX),               // writer: dock_pend_put, dock_pend_remove. The place it is buried in.
    pend_shed: new Uint16Array(RET_MAX),              // writer: dock_pend_put, dock_pend_remove. Its kept line (a released mibi), 0 none.
    tier: 1,                                         // writer: dock_set_probe. The Probe's tier; a new one waits for the next set-out (dock_set_out).
    shield: 0,                                        // writer: dock_set_probe, dock_set_out, dock_set_shield. Plates between expeditions; 0 till the Station says.
    exp_shield: 0,                                    // writer: dock_set_out, dock_set_exp_shield. The Shield of the expedition under way.
    exp_smax: 0,                                      // writer: dock_set_out. The most the expedition's Shield has (its tier's, as set out).
    known_n: 0,                                       // writer: dock_known_add. The kinds the Station has identified.
    known: new Uint8Array(KNOWN_MAX),                 // writer: dock_known_add
    mibi_n: 0,                                        // writer: dock_mibi_add
    mibi_id: new Int32Array(MIBI_MAX),                // writer: dock_mibi_add
    mibi_sp: new Uint8Array(MIBI_MAX),                // writer: dock_mibi_add
    mibi_born: new Int32Array(MIBI_MAX),              // writer: dock_mibi_add, dock_mibi_set. The world turn it was born in.
    mibi_grow_at: new Uint32Array(MIBI_MAX),          // writer: dock_mibi_add, dock_mibi_set. The real time (seconds) it is grown, 0 none.
    mibi_since: new Uint32Array(MIBI_MAX),            // writer: dock_mibi_add, dock_mibi_set. Seconds as the player's, 0 none.
    mibi_since_floor: new Uint8Array(MIBI_MAX),       // writer: dock_mibi_add, dock_mibi_set
    mibi_from: new Uint16Array(MIBI_MAX),             // writer: dock_mibi_add. The number of the pod it came from.
    mibi_bonded: new Uint8Array(MIBI_MAX),            // writer: dock_mibi_add, dock_mibi_set. Never goes back.
    mibi_released: new Uint8Array(MIBI_MAX),          // writer: dock_mibi_add, dock_mibi_release
    mibi_name: new Uint8Array(MIBI_MAX * NAME_ROW),   // writer: dock_mibi_add, dock_mibi_set
    carried_n: 0,                                     // writer: dock_carry_add, dock_carry_remove
    carried: new Int32Array(CARRY_MAX),               // writer: dock_carry_add, dock_carry_remove. The mibis with him, in the order taken.
    lead: -1,                                         // writer: dock_set_lead. The mibi that leads, or -1.
    refused_n: 0,                                     // writer: dock_refused_put. The last refusals, so the Station can say "stayed home".
    refused_seq: new Uint16Array(REFUSED_MAX),        // writer: dock_refused_put
    refused_id: new Int32Array(REFUSED_MAX),          // writer: dock_refused_put
    refused_why: new Uint8Array(REFUSED_MAX),         // writer: dock_refused_put
    trip_n: 0,                                        // writer: dock_trip_put, dock_trips_handed. The trips made and not yet handed to the Station.
    trip_num: new Uint16Array(TRIP_MAX),              // writer: dock_trip_put. The expedition's number.
    trip_partner: new Int32Array(TRIP_MAX).fill(-1),  // writer: dock_trip_put. The mibi that walked with him: none yet (the partner on the field is left out of step 9).
    trip_places: new Uint8Array(TRIP_MAX),            // writer: dock_trip_put. A bit for each ground entered (1 << GROUND_*).
    trip_storm: new Uint8Array(TRIP_MAX),             // writer: dock_trip_put
    trip_carried_n: new Uint8Array(TRIP_MAX),         // writer: dock_trip_put
    trip_carried: new Int32Array(TRIP_MAX * CARRY_MAX),   // writer: dock_trip_put. Who was with him, as the carried list stood at the end.
  };
}

export function dock_set_seated(d, seated) {
  d.seated = seated;
}

export function dock_set_said(d, said) {
  d.said = said;
}

export function dock_set_dock_seen(d, n) {
  d.dock_seen = n;
}

export function dock_set_carry_seen(d, seq) {
  d.carry_seen = seq;
}

// A pod the Station returned waits to be buried: `ret` is its number, taken in from now on.
export function dock_pend_put(d, ret, sp, ground, gs, cell, shed) {
  const at = d.pend_n;
  d.pend_ret[at] = ret;
  d.pend_sp[at] = sp;
  d.pend_ground[at] = ground;
  d.pend_gs[at] = gs;
  d.pend_cell[at] = cell;
  d.pend_shed[at] = shed;
  d.pend_n += 1;
  d.ret_seen = ret;
}

// A number the Station gave a returned pod is taken in without a pod to wait (its place is none the game holds): it is not asked again.
export function dock_set_ret_seen(d, ret) {
  d.ret_seen = ret;
}

// The pod waiting at place `at` was buried; the ones after it move up.
export function dock_pend_remove(d, at) {
  for (let i = at; i < d.pend_n - 1; i++) {
    d.pend_ret[i] = d.pend_ret[i + 1];
    d.pend_sp[i] = d.pend_sp[i + 1];
    d.pend_ground[i] = d.pend_ground[i + 1];
    d.pend_gs[i] = d.pend_gs[i + 1];
    d.pend_cell[i] = d.pend_cell[i + 1];
    d.pend_shed[i] = d.pend_shed[i + 1];
  }
  d.pend_n -= 1;
}

// The Station's Probe number taken, with its tier and plates.
export function dock_set_probe(d, seq, tier, shield) {
  d.probe_seen = seq;
  d.tier = tier;
  d.shield = shield;
}

// An expedition sets out with the Probe as it is: its plates and its most.
export function dock_set_out(d, shield, smax) {
  d.shield = shield;
  d.exp_shield = shield;
  d.exp_smax = smax;
}

// The Station mended the expedition's Shield.
// The expedition broke: the Probe has no plates between expeditions until the cradle mends it (the reference's `S.shield = 0`).
export function dock_set_shield(d, shield) {
  d.shield = shield;
}

export function dock_set_exp_shield(d, shield) {
  d.exp_shield = shield;
}

export function dock_set_lead(d, id) {
  d.lead = id;
}

export function dock_known_add(d, sp) {
  d.known[d.known_n] = sp;
  d.known_n += 1;
}

// A mibi comes home to the Companion's list, with the numbers it arrived with (dock_mibi_set puts the rest).
export function dock_mibi_add(d, id, sp, from) {
  const at = d.mibi_n;
  d.mibi_id[at] = id;
  d.mibi_sp[at] = sp;
  d.mibi_from[at] = from;
  d.mibi_born[at] = 0;
  d.mibi_grow_at[at] = 0;
  d.mibi_since[at] = 0;
  d.mibi_since_floor[at] = 0;
  d.mibi_bonded[at] = 0;
  d.mibi_released[at] = 0;
  d.mibi_name.fill(0, at * NAME_ROW, at * NAME_ROW + NAME_ROW);
  d.mibi_n += 1;
  return at;
}

// What the Station says of a mibi at each dock: its name, its birth, its growing time, since when it is the player's, and a bond (a bond is for good: it is only ever set).
export function dock_mibi_set(d, at, born, grow_at, since, since_floor, bonded, name, name_at) {
  d.mibi_born[at] = born;
  if (grow_at > 0) d.mibi_grow_at[at] = grow_at;
  d.mibi_since[at] = since;
  d.mibi_since_floor[at] = since_floor;
  if (bonded) d.mibi_bonded[at] = 1;
  const row = at * NAME_ROW;
  for (let k = 0; k < NAME_MAX; k++) d.mibi_name[row + k] = name[name_at * NAME_ROW + k];
  d.mibi_name[row + NAME_MAX] = 0;
}

// The Station has released it: from now the Companion treats it as gone.
export function dock_mibi_release(d, at) {
  d.mibi_released[at] = 1;
}

export function dock_carry_add(d, id) {
  d.carried[d.carried_n] = id;
  d.carried_n += 1;
}

// The mibi at place `at` of the carried list stays home; the ones after it move up.
export function dock_carry_remove(d, at) {
  for (let i = at; i < d.carried_n - 1; i++) d.carried[i] = d.carried[i + 1];
  d.carried_n -= 1;
}

// A refusal is kept; only the last REFUSED_MAX stay.
export function dock_refused_put(d, seq, id, why) {
  if (d.refused_n >= REFUSED_MAX) {
    for (let i = 0; i < REFUSED_MAX - 1; i++) {
      d.refused_seq[i] = d.refused_seq[i + 1];
      d.refused_id[i] = d.refused_id[i + 1];
      d.refused_why[i] = d.refused_why[i + 1];
    }
    d.refused_n = REFUSED_MAX - 1;
  }
  d.refused_seq[d.refused_n] = seq;
  d.refused_id[d.refused_n] = id;
  d.refused_why[d.refused_n] = why;
  d.refused_n += 1;
}

// A trip made at the end of an expedition that explored (the oldest goes when the list is full).
export function dock_trip_put(d, num, places, storm) {
  if (d.trip_n >= TRIP_MAX) {
    for (let i = 0; i < TRIP_MAX - 1; i++) trip_move(d, i, i + 1);
    d.trip_n = TRIP_MAX - 1;
  }
  const at = d.trip_n;
  d.trip_num[at] = num;
  d.trip_partner[at] = -1;
  d.trip_places[at] = places;
  d.trip_storm[at] = storm;
  d.trip_carried_n[at] = d.carried_n;
  for (let k = 0; k < CARRY_MAX; k++) d.trip_carried[at * CARRY_MAX + k] = k < d.carried_n ? d.carried[k] : 0;
  d.trip_n += 1;
}

function trip_move(d, to, from) {
  d.trip_num[to] = d.trip_num[from];
  d.trip_partner[to] = d.trip_partner[from];
  d.trip_places[to] = d.trip_places[from];
  d.trip_storm[to] = d.trip_storm[from];
  d.trip_carried_n[to] = d.trip_carried_n[from];
  for (let k = 0; k < CARRY_MAX; k++) d.trip_carried[to * CARRY_MAX + k] = d.trip_carried[from * CARRY_MAX + k];
}

// The trips were handed to the Station's adapter, which keeps them: none waits any more.
export function dock_trips_handed(d) {
  d.trip_n = 0;
}

// Queries: read-only.
export function dock_mibi_find(d, id) {
  for (let i = 0; i < d.mibi_n; i++) if (d.mibi_id[i] === id) return i;
  return -1;
}

export function dock_carried_find(d, id) {
  for (let i = 0; i < d.carried_n; i++) if (d.carried[i] === id) return i;
  return -1;
}

export function dock_known_has(d, sp) {
  for (let i = 0; i < d.known_n; i++) if (d.known[i] === sp) return 1;
  return 0;
}

// ---------------------------------------------------------------- dock_out: the Companion's words, filled by rules/dock.mjs dock_offer; the Station only reads
export function dock_out_new() {
  return {
    ver: DOCK_VER,                // hello: the version of the record
    seed: 0,                      // the realm's seed
    names: new Uint8Array(ID_MAX),// the name number of each Loika met, by id (the sample's `name` is hers)
    kinds: new Uint8Array(ID_MAX),// the kind of each creature of the realm's list, by id (the sample's `sp` is hers)
    turn: 0,                      // the world turn
    exp_n: 0,                     // the expedition's number
    dock_seen: 0,
    probe_seen: 0,
    carry_seen: 0,
    ret_seen: 0,                  // the last returned pod taken in (the adapter writes it into the document's own list of those it saw)
    tier: 0,                      // probe
    shield: 0,
    smax: 0,
    bay: bay_new(),               // the crates as they stand (each: n, trip, turn, supplies, explored, of, its pods, samples, species met and events: state/bay.mjs)
    care_n: 0,                    // care: one row for each mibi; a fact the rewrite keeps no part of is sent as its start value, which the Station's merge leaves alone
    care_id: new Int32Array(MIBI_MAX),
    care_outings: new Uint16Array(MIBI_MAX),
    care_notches: new Uint8Array(MIBI_MAX),
    care_plays: new Uint8Array(MIBI_MAX),
    care_grown: new Int32Array(MIBI_MAX).fill(-1),
    care_bonded: new Uint8Array(MIBI_MAX),
    care_mem: new Uint8Array(MIBI_MAX).fill(255),
    care_habits: new Uint16Array(MIBI_MAX),
    carried_n: 0,                 // carry
    carried: new Int32Array(CARRY_MAX),
    lead: -1,
    refused_n: 0,
    refused_seq: new Uint16Array(REFUSED_MAX),
    refused_id: new Int32Array(REFUSED_MAX),
    refused_why: new Uint8Array(REFUSED_MAX),
    trip_n: 0,                    // trip
    trip_num: new Uint16Array(TRIP_MAX),
    trip_partner: new Int32Array(TRIP_MAX).fill(-1),
    trip_places: new Uint8Array(TRIP_MAX),
    trip_storm: new Uint8Array(TRIP_MAX),
    trip_carried_n: new Uint8Array(TRIP_MAX),
    trip_carried: new Int32Array(TRIP_MAX * CARRY_MAX),
  };
}

// dock_out says what d, the bay b, the trip record t and the expedition's number n say now; `shield` is the Probe's plates as they stand (the expedition's own while one runs). The one writer of dock_out.
export function dock_out_fill(out, d, b, t, exp_n, shield, names) {
  out.ver = DOCK_VER;
  out.names.set(names);
  out.seed = t.seed;
  out.turn = t.turn;
  out.exp_n = exp_n;
  out.dock_seen = d.dock_seen;
  out.probe_seen = d.probe_seen;
  out.carry_seen = d.carry_seen;
  out.ret_seen = d.ret_seen;
  out.tier = d.tier;
  out.shield = shield;
  out.smax = TIER_SHIELD[d.tier];
  bay_copy(out.bay, b);
  out.care_n = d.mibi_n;
  for (let i = 0; i < d.mibi_n; i++) {
    out.care_id[i] = d.mibi_id[i];
    out.care_outings[i] = 0;
    out.care_notches[i] = 0;
    out.care_plays[i] = 0;
    out.care_grown[i] = CARE_NO_GROWN;
    out.care_bonded[i] = d.mibi_bonded[i];
    out.care_mem[i] = CARE_NO_MEM;
    out.care_habits[i] = 0;
  }
  out.carried_n = d.carried_n;
  for (let i = 0; i < CARRY_MAX; i++) out.carried[i] = i < d.carried_n ? d.carried[i] : 0;
  out.lead = d.lead;
  out.refused_n = d.refused_n;
  for (let i = 0; i < REFUSED_MAX; i++) {
    out.refused_seq[i] = i < d.refused_n ? d.refused_seq[i] : 0;
    out.refused_id[i] = i < d.refused_n ? d.refused_id[i] : 0;
    out.refused_why[i] = i < d.refused_n ? d.refused_why[i] : 0;
  }
  out.trip_n = d.trip_n;
  for (let i = 0; i < d.trip_n; i++) {
    out.trip_num[i] = d.trip_num[i];
    out.trip_partner[i] = d.trip_partner[i];
    out.trip_places[i] = d.trip_places[i];
    out.trip_storm[i] = d.trip_storm[i];
    out.trip_carried_n[i] = d.trip_carried_n[i];
    for (let k = 0; k < CARRY_MAX; k++) out.trip_carried[i * CARRY_MAX + k] = d.trip_carried[i * CARRY_MAX + k];
  }
}

// ---------------------------------------------------------------- dock_in: the Station's words, filled by the adapter (platform/station-old.mjs, the stand-in for the wire; it assigns the fields itself); the Companion only applies (rules/dock.mjs dock_take)
export function dock_in_new() {
  return {
    dock_n: 0,                    // state: the Station's dock count
    docked: 0,
    taken_n: 0,                   // taken: the crates that crossed, by their expedition number and which end of the day
    taken_num: new Uint16Array(BAY),
    taken_trip: new Uint8Array(BAY),
    probe_seq: 0,                 // probe: 0 when the Station sent none
    probe_tier: 0,
    probe_shield: 0,
    probe_smax: 0,
    mibi_n: 0,                    // mibi: one row for each the Station knows
    mibi_id: new Int32Array(MIBI_MAX),
    mibi_sp: new Uint8Array(MIBI_MAX),
    mibi_born: new Int32Array(MIBI_MAX),
    mibi_grow_at: new Uint32Array(MIBI_MAX),
    mibi_since: new Uint32Array(MIBI_MAX),
    mibi_since_floor: new Uint8Array(MIBI_MAX),
    mibi_released: new Uint8Array(MIBI_MAX),
    mibi_bonded: new Uint8Array(MIBI_MAX),
    mibi_from: new Uint16Array(MIBI_MAX),
    mibi_name: new Uint8Array(MIBI_MAX * NAME_ROW),
    known_n: 0,                   // known
    known: new Uint8Array(KNOWN_MAX),
    req_n: 0,                     // req
    req_seq: new Uint16Array(REQ_MAX),
    req_op: new Uint8Array(REQ_MAX),
    req_id: new Int32Array(REQ_MAX),
    ret_n: 0,                     // returned (step 9g): a pod the Station gives back to the wild
    ret_seq: new Uint16Array(RET_MAX),
    ret_sp: new Uint8Array(RET_MAX),
    ret_ground: new Uint8Array(RET_MAX),
    ret_gs: new Uint32Array(RET_MAX),
    ret_dv: new Uint8Array(RET_MAX),
    ret_cell: new Int16Array(RET_MAX),
    ret_shed: new Uint16Array(RET_MAX),
  };
}
