// The dock's part of the game in the record and out of it (step 9b, format 4): the Probe, the Station's numbers taken, the mibis, the
// carried set, the kinds known, the refusals kept, the trips waiting. Like restore.mjs it assigns to the game record's fields and goes
// through no rule. A mibi's name is text in the record (the old save's) and a run of bytes in the game, UTF-8 bounded to NAME_MAX bytes at
// a letter's edge, the way the C record bounds a char array.
import { MIBI_MAX, KNOWN_MAX, CARRY_MAX } from '../data/save-limits.mjs';
import { TRIP_MAX, REFUSED_MAX, NAME_MAX, TIER_MAX, RET_MAX } from '../data/dock.mjs';

const ROW = NAME_MAX + 1;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

// The text into row `at` of the names, cut at a letter's edge so it fits NAME_MAX bytes.
function name_in(names, at, text) {
  const bytes = encoder.encode(text);
  let n = bytes.length < NAME_MAX ? bytes.length : NAME_MAX;
  while (n > 0 && n < bytes.length && (bytes[n] & 0xc0) === 0x80) n -= 1;
  names.fill(0, at * ROW, at * ROW + ROW);
  for (let k = 0; k < n; k++) names[at * ROW + k] = bytes[k];
}

function name_out(names, at) {
  let n = 0;
  while (n < NAME_MAX && names[at * ROW + n] !== 0) n += 1;
  return decoder.decode(names.subarray(at * ROW, at * ROW + n));
}

function load_mibis(rec, d) {
  d.mibi_n = rec.mibi_count;
  for (let i = 0; i < MIBI_MAX; i++) {
    d.mibi_id[i] = rec.mibi_id[i];
    d.mibi_sp[i] = rec.mibi_sp[i];
    d.mibi_born[i] = rec.mibi_born[i];
    d.mibi_bonded[i] = rec.mibi_bonded[i];
    d.mibi_grow_at[i] = rec.mibi_grow_at[i];
    d.mibi_since[i] = rec.mibi_since[i];
    d.mibi_since_floor[i] = rec.mibi_since_floor[i];
    d.mibi_from[i] = rec.mibi_from[i];
    d.mibi_released[i] = rec.mibi_released[i];
    name_in(d.mibi_name, i, rec.mibi_name[i]);
  }
}

function load_lists(rec, d) {
  d.known_n = rec.known_count;
  for (let i = 0; i < KNOWN_MAX; i++) d.known[i] = rec.known[i];
  d.carried_n = rec.carried_count;
  for (let i = 0; i < CARRY_MAX; i++) d.carried[i] = rec.carried_id[i];
  d.refused_n = rec.refused_count;
  for (let i = 0; i < REFUSED_MAX; i++) {
    d.refused_seq[i] = rec.refused_seq[i];
    d.refused_id[i] = rec.refused_id[i];
    d.refused_why[i] = rec.refused_why[i];
  }
  d.trip_n = rec.trip_count;
  for (let i = 0; i < TRIP_MAX; i++) {
    d.trip_num[i] = rec.trip_num[i];
    d.trip_partner[i] = rec.trip_partner[i];
    d.trip_places[i] = rec.trip_places[i];
    d.trip_storm[i] = rec.trip_storm[i];
    d.trip_carried_n[i] = rec.trip_carried_n[i];
  }
  for (let i = 0; i < TRIP_MAX * CARRY_MAX; i++) d.trip_carried[i] = rec.trip_carried[i];
}

// The pods the Station returned: the last one taken in, and the ones waiting to be buried.
function load_returned(rec, d) {
  d.ret_seen = rec.ret_seen;
  d.pend_n = rec.pend_count <= RET_MAX ? rec.pend_count : RET_MAX;
  for (let i = 0; i < RET_MAX; i++) {
    d.pend_ret[i] = rec.pend_ret[i];
    d.pend_sp[i] = rec.pend_sp[i];
    d.pend_ground[i] = rec.pend_ground[i];
    d.pend_gs[i] = rec.pend_gs[i];
    d.pend_cell[i] = rec.pend_cell[i];
    d.pend_shed[i] = rec.pend_shed[i];
  }
}

function write_returned(rec, d) {
  rec.ret_seen = d.ret_seen;
  rec.pend_count = d.pend_n;
  for (let i = 0; i < RET_MAX; i++) {
    rec.pend_ret[i] = d.pend_ret[i];
    rec.pend_sp[i] = d.pend_sp[i];
    rec.pend_ground[i] = d.pend_ground[i];
    rec.pend_gs[i] = d.pend_gs[i];
    rec.pend_cell[i] = d.pend_cell[i];
    rec.pend_shed[i] = d.pend_shed[i];
  }
}

export function load_dock(rec, g) {
  const d = g.dock;
  d.seated = rec.dock_seated;
  d.dock_seen = rec.dock_seen;
  d.probe_seen = rec.probe_seen;
  d.carry_seen = rec.carry_seen;
  d.tier = rec.tier >= 1 && rec.tier <= TIER_MAX ? rec.tier : 1;   // the reference plays two tiers
  d.shield = rec.shield;
  d.exp_shield = rec.exp_shield;
  d.exp_smax = rec.exp_smax;
  d.lead = rec.lead_id;
  load_mibis(rec, d);
  load_lists(rec, d);
  load_returned(rec, d);
}

function write_mibis(rec, d) {
  rec.mibi_count = d.mibi_n;
  for (let i = 0; i < MIBI_MAX; i++) {
    rec.mibi_id[i] = d.mibi_id[i];
    rec.mibi_sp[i] = d.mibi_sp[i];
    rec.mibi_born[i] = d.mibi_born[i];
    rec.mibi_bonded[i] = d.mibi_bonded[i];
    rec.mibi_grow_at[i] = d.mibi_grow_at[i];
    rec.mibi_since[i] = d.mibi_since[i];
    rec.mibi_since_floor[i] = d.mibi_since_floor[i];
    rec.mibi_from[i] = d.mibi_from[i];
    rec.mibi_released[i] = d.mibi_released[i];
    rec.mibi_name[i] = name_out(d.mibi_name, i);
  }
}

function write_lists(rec, d) {
  rec.known_count = d.known_n;
  for (let i = 0; i < KNOWN_MAX; i++) rec.known[i] = d.known[i];
  rec.carried_count = d.carried_n;
  for (let i = 0; i < CARRY_MAX; i++) rec.carried_id[i] = d.carried[i];
  rec.refused_count = d.refused_n;
  for (let i = 0; i < REFUSED_MAX; i++) {
    rec.refused_seq[i] = d.refused_seq[i];
    rec.refused_id[i] = d.refused_id[i];
    rec.refused_why[i] = d.refused_why[i];
  }
  rec.trip_count = d.trip_n;
  for (let i = 0; i < TRIP_MAX; i++) {
    rec.trip_num[i] = d.trip_num[i];
    rec.trip_partner[i] = d.trip_partner[i];
    rec.trip_places[i] = d.trip_places[i];
    rec.trip_storm[i] = d.trip_storm[i];
    rec.trip_carried_n[i] = d.trip_carried_n[i];
  }
  for (let i = 0; i < TRIP_MAX * CARRY_MAX; i++) rec.trip_carried[i] = d.trip_carried[i];
}

export function write_dock(rec, g) {
  const d = g.dock;
  rec.dock_seated = d.seated;
  rec.dock_seen = d.dock_seen;
  rec.probe_seen = d.probe_seen;
  rec.carry_seen = d.carry_seen;
  rec.tier = d.tier;
  rec.shield = d.shield;
  rec.exp_shield = d.exp_shield;
  rec.exp_smax = d.exp_smax;
  rec.lead_id = d.lead;
  write_mibis(rec, d);
  write_lists(rec, d);
  write_returned(rec, d);
}
