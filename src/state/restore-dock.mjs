// The dock's part of the game in the record and out of it (format 4): the Probe, the Station's numbers taken, the mibis, the
// carried set, the kinds known, the refusals kept, the trips waiting. Like restore.mjs it assigns to the game record's fields and goes
// through no rule. A mibi's name is text in the record (the old save's) and a run of bytes in the game, UTF-8 bounded to NAME_MAX bytes at
// a letter's edge, the way the C record bounds a char array.
import { MIBI_MAX, KNOWN_MAX, CARRY_MAX } from '../data/save-limits.mjs';
import { TRIP_MAX, REFUSED_MAX, NAME_MAX, TIER_MAX, PEND_MAX } from '../data/dock.mjs';

const ROW = NAME_MAX + 1;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

// The text into row `at` of the names, cut at a letter's edge so it fits NAME_MAX bytes.
function name_in(names, at, text) {
  const bytes = encoder.encode(text);
  let length = bytes.length < NAME_MAX ? bytes.length : NAME_MAX;
  while (length > 0 && length < bytes.length && (bytes[length] & 0xc0) === 0x80) length -= 1;
  names.fill(0, at * ROW, at * ROW + ROW);
  for (let k = 0; k < length; k++) names[at * ROW + k] = bytes[k];
}

// Row `at` of the names as text: the one reader of a mibi's name (the save's, the top bar's and the menu's).
export function name_out(names, at) {
  let length = 0;
  while (length < NAME_MAX && names[at * ROW + length] !== 0) length += 1;
  return decoder.decode(names.subarray(at * ROW, at * ROW + length));
}

function load_mibis(rec, dock) {
  dock.mibi_n = rec.mibi_count;
  for (let i = 0; i < MIBI_MAX; i++) {
    dock.mibi_id[i] = rec.mibi_id[i];
    dock.mibi_sp[i] = rec.mibi_sp[i];
    dock.mibi_born[i] = rec.mibi_born[i];
    dock.mibi_bonded[i] = rec.mibi_bonded[i];
    dock.mibi_grow_at[i] = rec.mibi_grow_at[i];
    dock.mibi_since[i] = rec.mibi_since[i];
    dock.mibi_vigour[i] = rec.mibi_vigour[i];
    dock.mibi_from[i] = rec.mibi_from[i];
    dock.mibi_released[i] = rec.mibi_released[i];
    name_in(dock.mibi_name, i, rec.mibi_name[i]);
  }
}

function load_lists(rec, dock) {
  dock.known_n = rec.known_count;
  for (let i = 0; i < KNOWN_MAX; i++) dock.known[i] = rec.known[i];
  dock.carried_n = rec.carried_count;
  for (let i = 0; i < CARRY_MAX; i++) dock.carried[i] = rec.carried_id[i];
  dock.refused_n = rec.refused_count;
  for (let i = 0; i < REFUSED_MAX; i++) {
    dock.refused_seq[i] = rec.refused_seq[i];
    dock.refused_id[i] = rec.refused_id[i];
    dock.refused_why[i] = rec.refused_why[i];
  }
  dock.trip_n = rec.trip_count;
  for (let i = 0; i < TRIP_MAX; i++) {
    dock.trip_num[i] = rec.trip_num[i];
    dock.trip_partner[i] = rec.trip_partner[i];
    dock.trip_places[i] = rec.trip_places[i];
    dock.trip_storm[i] = rec.trip_storm[i];
    dock.trip_days[i] = rec.trip_days[i];
    dock.trip_walked[i] = rec.trip_walked[i];
    dock.trip_habits[i] = rec.trip_habits[i];
    dock.trip_carried_n[i] = rec.trip_carried_n[i];
  }
  for (let i = 0; i < TRIP_MAX * CARRY_MAX; i++) dock.trip_carried[i] = rec.trip_carried[i];
  dock.trip_lm.set(rec.trip_lm);
}

// The pods the Station returned: the last one taken in, and the ones waiting to be buried.
function load_returned(rec, dock) {
  dock.ret_seen = rec.ret_seen;
  dock.pend_n = rec.pend_count <= PEND_MAX ? rec.pend_count : PEND_MAX;
  for (let i = 0; i < PEND_MAX; i++) {
    dock.pend_ret[i] = rec.pend_ret[i];
    dock.pend_sp[i] = rec.pend_sp[i];
    dock.pend_ground[i] = rec.pend_ground[i];
    dock.pend_gs[i] = rec.pend_gs[i];
    dock.pend_cell[i] = rec.pend_cell[i];
    dock.pend_atlas[i] = rec.pend_atlas[i];
    dock.pend_shed[i] = rec.pend_shed[i];
  }
}

function write_returned(rec, dock) {
  rec.ret_seen = dock.ret_seen;
  rec.pend_count = dock.pend_n;
  for (let i = 0; i < PEND_MAX; i++) {
    rec.pend_ret[i] = dock.pend_ret[i];
    rec.pend_sp[i] = dock.pend_sp[i];
    rec.pend_ground[i] = dock.pend_ground[i];
    rec.pend_gs[i] = dock.pend_gs[i];
    rec.pend_cell[i] = dock.pend_cell[i];
    rec.pend_atlas[i] = dock.pend_atlas[i];
    rec.pend_shed[i] = dock.pend_shed[i];
  }
}

export function load_dock(rec, game) {
  const dock = game.dock;
  dock.seated = rec.dock_seated;
  dock.dock_seen = rec.dock_seen;
  dock.probe_seen = rec.probe_seen;
  dock.carry_seen = rec.carry_seen;
  dock.tier = rec.tier >= 1 && rec.tier <= TIER_MAX ? rec.tier : 1;   // the reference plays two tiers
  dock.shield = rec.shield;
  dock.broken = rec.dock_broken;
  dock.exp_shield = rec.exp_shield;
  dock.exp_smax = rec.exp_smax;
  dock.lead = rec.lead_id;
  load_mibis(rec, dock);
  load_lists(rec, dock);
  load_returned(rec, dock);
}

function write_mibis(rec, dock) {
  rec.mibi_count = dock.mibi_n;
  for (let i = 0; i < MIBI_MAX; i++) {
    rec.mibi_id[i] = dock.mibi_id[i];
    rec.mibi_sp[i] = dock.mibi_sp[i];
    rec.mibi_born[i] = dock.mibi_born[i];
    rec.mibi_bonded[i] = dock.mibi_bonded[i];
    rec.mibi_grow_at[i] = dock.mibi_grow_at[i];
    rec.mibi_since[i] = dock.mibi_since[i];
    rec.mibi_vigour[i] = dock.mibi_vigour[i];
    rec.mibi_from[i] = dock.mibi_from[i];
    rec.mibi_released[i] = dock.mibi_released[i];
    rec.mibi_name[i] = name_out(dock.mibi_name, i);
  }
}

function write_lists(rec, dock) {
  rec.known_count = dock.known_n;
  for (let i = 0; i < KNOWN_MAX; i++) rec.known[i] = dock.known[i];
  rec.carried_count = dock.carried_n;
  for (let i = 0; i < CARRY_MAX; i++) rec.carried_id[i] = dock.carried[i];
  rec.refused_count = dock.refused_n;
  for (let i = 0; i < REFUSED_MAX; i++) {
    rec.refused_seq[i] = dock.refused_seq[i];
    rec.refused_id[i] = dock.refused_id[i];
    rec.refused_why[i] = dock.refused_why[i];
  }
  rec.trip_count = dock.trip_n;
  for (let i = 0; i < TRIP_MAX; i++) {
    rec.trip_num[i] = dock.trip_num[i];
    rec.trip_partner[i] = dock.trip_partner[i];
    rec.trip_places[i] = dock.trip_places[i];
    rec.trip_storm[i] = dock.trip_storm[i];
    rec.trip_days[i] = dock.trip_days[i];
    rec.trip_walked[i] = dock.trip_walked[i];
    rec.trip_habits[i] = dock.trip_habits[i];
    rec.trip_carried_n[i] = dock.trip_carried_n[i];
  }
  for (let i = 0; i < TRIP_MAX * CARRY_MAX; i++) rec.trip_carried[i] = dock.trip_carried[i];
  rec.trip_lm.set(dock.trip_lm);
}

export function write_dock(rec, game) {
  const dock = game.dock;
  rec.dock_seated = dock.seated;
  rec.dock_seen = dock.dock_seen;
  rec.probe_seen = dock.probe_seen;
  rec.carry_seen = dock.carry_seen;
  rec.tier = dock.tier;
  rec.shield = dock.shield;
  rec.dock_broken = dock.broken;
  rec.exp_shield = dock.exp_shield;
  rec.exp_smax = dock.exp_smax;
  rec.lead_id = dock.lead;
  write_mibis(rec, dock);
  write_lists(rec, dock);
  write_returned(rec, dock);
}
