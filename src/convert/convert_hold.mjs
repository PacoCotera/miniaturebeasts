// The hold half of the converter (rewrite-d1-pods-1): what the old save carries of pods, samples, crates and trips, written into the
// record. Each function reads one field group, writes fixed fields and accounts for what it leaves (scan.mjs). The record holds a pod as
// the rewrite names it (data/pod-id.mjs: kind and two numbers); the old save spells it as text, parsed here.
//  - a pod lying in a place (regions[].map.pods with a tile) is a row of the place's part, hidden (`h`) and buried (`bur`) as the old save
// has it; a pod with no tile yet (x -1: a returned pod waiting for its first visit) is a row of the dock's waiting list (pend_*),
// as one the Station returns;
//  - the pods and samples in the case are exp.cargo's, or the hold the old save keeps between expeditions (`hold`)
// when no expedition is under way;
//  - the Bay's crates are `bay`: each its supplies, pods, samples, species met and the world's events; a crate's end of the day (`trip`)
// is the suffix of its id;
//  - the trips are the last TRIP_MAX of `trips`: the same rule as the trip a game makes (state/dock.mjs dock_trip_put drops the oldest when
// the list is full). An id that none of the five spellings fits takes the next count of the realm as a pod laid back on the ground, as
// store/save/migrate.mjs does (the rule is written there) for a pod of unknown origin.
import {
  POD_MAX, SAMPLE_MAX, WORLD_POD_MAX, NO_CELL, GOT_NONE, HOW_GROUND, HOW_SLAB, IDK_SLAB, IDK_NIGHT, IDK_GROUND, IDK_LAID, IDK_RETURNED,
  GS_NONE
} from '../data/hold.mjs';
import { HOW_NIGHT, NO_LOIKA, ID_MAX } from '../data/night.mjs';
import { BAY, WEV_MAX, WEV_NAME } from '../data/cargo.mjs';
import { TRIP_MAX, PEND_MAX } from '../data/dock.mjs';
import { WORD_GROUND, WORD_LAND_OF_GROUND } from '../data/hold-words.mjs';
import { WORD_PARTS, WORD_LAND_NAME } from '../data/words.mjs';
import { MAP_CELLS, KNOWN_MAX, CARRY_MAX, SAVE_ERR_FIELD, SAVE_ERR_SIZE } from '../data/save-limits.mjs';
import {
  U32, I16_MIN, I16_MAX, I32_MIN, I32_MAX, scan_int, scan_len, scan_fail, scan_add, scan_keys, scan_index, is_absent,
} from './scan.mjs';

const NUMBER_MAX = 65535;       // an id's second number is 16 bits
// the id kinds whose second number is the pod's own, which a waiting pod keeps as its number
const POD_NUMBERED = [IDK_RETURNED, IDK_GROUND, IDK_LAID];
const HOWS = ['ground', 'slab', 'night'];
const HOW_CODE = [HOW_GROUND, HOW_SLAB, HOW_NIGHT];
const ITEMS = ['', 'tuft', 'whisker', 'claw'];
const POD_TAKEN = ['id', 'sp', 'g', 'how', 'gs', 'k', 'got', 'loika', 'bx', 'by'];
const SAMPLE_TAKEN = ['id', 'lo', 'item'];
const EVENT_LAND_BAD = -2;   // an event row that names a land the rewrite has no word for
const POD_LETTER_KIND = { n: IDK_NIGHT, p: IDK_GROUND, b: IDK_LAID, r: IDK_RETURNED };   // the letter an old pod's id starts with

// One pod's columns, read from the old row and held until a writer puts them where they belong; one sample's the same.
const row = {
  sp: 0, idk: 0, ida: 0, idb: 0, gs: 0, cell: NO_CELL, name: 0, part: GOT_NONE, land: GOT_NONE, ground: 0, how: 0, day: 0, loika: NO_LOIKA,
  bx: 0, by: 0, bur: 0
};
const smp = { item: 0, from: 0, id: 0 };

// The cell a pod's `k` names, or NO_CELL for a cave's key (counted).
function pod_cell(sc, k) {
  const cell = scan_index(String(k), MAP_CELLS);
  if (cell >= 0) return cell;
  scan_add(sc, 'pods[].k (a key that is not a place cell)', 1);
  return NO_CELL;
}

// The id text as kind and numbers into row (the fallback is the rule named at the top of this file).
function pod_ident(rec, text) {
  if (pod_ident_slab(text) || pod_ident_letter(text)) return;
  row.idk = IDK_LAID;
  row.ida = 0;
  row.idb = rec.next_id < NUMBER_MAX ? rec.next_id : NUMBER_MAX;
  rec.next_id += 1;
}

// The id of a pod under a slab, `s:<cell>:s<feature>`: true when the text is one.
function pod_ident_slab(text) {
  const match = /^s:([0-9]+):s([0-9]+)$/.exec(text);
  if (!match || +match[1] >= MAP_CELLS || +match[2] > NUMBER_MAX) return false;
  row.idk = IDK_SLAB;
  row.ida = +match[1];
  row.idb = +match[2];
  return true;
}

// The id of a pod the realm or the game numbered, a letter and a number: the night's (n) keeps its number in the first
// place, the others in the second.
function pod_ident_letter(text) {
  const match = /^([npbr])([0-9]+)$/.exec(text);
  const night = match !== null && match[1] === 'n';
  if (!match || +match[2] > (night ? I16_MAX : NUMBER_MAX)) return false;
  row.idk = POD_LETTER_KIND[match[1]];
  row.ida = night ? +match[2] : 0;
  row.idb = night ? 0 : +match[2];
  return true;
}

// Whose pod it is: a Loika's id in the rewrite's table, else none (an id past the table is counted and the pod is an ordinary one).
function pod_loika(sc, value) {
  if (is_absent(value)) return NO_LOIKA;
  const id = typeof value === 'string' ? scan_index(value, ID_MAX) : -1;   // the old save writes her id as text
  if (id >= 0) return id;
  scan_add(sc, 'pods[].loika (not an id of the rewrite\'s table)', 1);
  return NO_LOIKA;
}

// The old pod row `p` into `row`; false when it is not a pod. `day` is the expedition it was taken on when the row says none
// (the case's own, the crate's number).
function pod_read(sc, rec, pod, day) {
  const ground = pod && typeof pod === 'object' ? WORD_GROUND.indexOf(pod.g) : -1;
  if (ground < 0 || typeof pod.id !== 'string') { scan_fail(sc, SAVE_ERR_FIELD); return 0; }
  const how = HOWS.indexOf(pod.how);
  if (how < 0) scan_add(sc, 'pods[].how (a way the rewrite has no code for)', 1);
  row.sp = scan_int(sc, pod.sp, 0, 255, 0);
  row.ground = ground;
  row.how = how < 0 ? HOW_GROUND : HOW_CODE[how];
  pod_whose(sc, pod);
  row.bx = scan_int(sc, pod.bx, 0, 255, 0);
  row.by = scan_int(sc, pod.by, 0, 255, 0);
  pod_got(sc, pod.got && typeof pod.got === 'object' ? pod.got : {}, day);
  pod_ident(rec, pod.id);
  return 1;
}

// What the pod is: its genome seed, the key of its place, its Loika, whether it was buried.
function pod_whose(sc, pod) {
  row.gs = scan_int(sc, pod.gs, 0, U32, GS_NONE);
  row.cell = pod_cell(sc, pod.k);
  row.loika = pod_loika(sc, pod.loika);
  row.name = 0;   // her name's number is the game's to say, from the seed's names, when the record is taken up (rules/pods.mjs pods_settle)
  row.bur = pod.bur ? 1 : 0;
}

// When and where the pod was taken: the expedition's day (`day` when the row says none), the part of day and the ground's word.
function pod_got(sc, got, day) {
  row.day = scan_int(sc, got.d, 0, 255, day);
  row.part = WORD_PARTS.indexOf(got.part) >= 0 ? WORD_PARTS.indexOf(got.part) : GOT_NONE;
  row.land = WORD_LAND_OF_GROUND.indexOf(got.place) >= 0 ? WORD_LAND_OF_GROUND.indexOf(got.place) : GOT_NONE;
}

// A sample: its item, who left it, its id (the reference's `s` and the hash in base 36) into smp; false when it is not a sample.
function sample_read(sc, sample) {
  const item = sample && typeof sample === 'object' ? ITEMS.indexOf(sample.item) : -1;
  const id = item > 0 && typeof sample.id === 'string' && /^s[0-9a-z]+$/.test(sample.id) ? parseInt(sample.id.slice(1), 36) : -1;
  if (item < 1 || id < 0 || id > U32) { scan_fail(sc, SAVE_ERR_FIELD); return 0; }
  smp.item = item;
  smp.from = scan_int(sc, sample.lo, I16_MIN, I16_MAX, 0);
  smp.id = id;
  return 1;
}

// ---------------------------------------------------------------- the pods lying in the places
// One place's pods are at most WORLD_POD_MAX; more is a save too big for the record (never cut). A pod with no tile (-1, -1) is not lying
// anywhere the rewrite shows: dropped, counted. A hidden pod (`h`) is kept and flagged (pl_pod_hid).
function world_put(sc, rec, cell, pod) {
  const at = cell * WORLD_POD_MAX + rec.pl_pod_n[cell];
  rec.pl_pod_x[at] = scan_int(sc, pod.x, 0, 255, 0);
  rec.pl_pod_y[at] = scan_int(sc, pod.y, 0, 255, 0);
  rec.pl_pod_ground[at] = row.ground;
  rec.pl_pod_how[at] = row.how;
  rec.pl_pod_out[at] = pod.out ? 1 : 0;
  rec.pl_pod_loika[at] = row.loika;
  rec.pl_pod_bx[at] = row.bx;
  rec.pl_pod_by[at] = row.by;
  // her pod closed in the night the save was written at: it opens at the next first light
  rec.pl_pod_night[at] = row.loika === NO_LOIKA ? 0 : rec.exp_nights;
  rec.pl_pod_sp[at] = row.sp;
  rec.pl_pod_idk[at] = row.idk;
  rec.pl_pod_ida[at] = row.ida;
  rec.pl_pod_idb[at] = row.idb;
  rec.pl_pod_gs[at] = row.gs;
  rec.pl_pod_name[at] = row.name;
  rec.pl_pod_hid[at] = pod.h ? 1 : 0;
  rec.pl_pod_bur[at] = row.bur;
  rec.pl_pod_n[cell] += 1;
}

// Needs rec.exp_nights (the expedition's part has been read first).
export function conv_world_pods(sc, rec, pods) {
  if (pods === undefined) return;
  const count = scan_len(sc, pods, Infinity);
  for (let i = 0; i < count; i++) {
    const pod = pods[i];
    if (!world_pod_lies(sc, rec, pod) || !pod_read(sc, rec, pod, 0)) continue;
    if (pod.x >= 0 && pod.y >= 0) world_put(sc, rec, +pod.k, pod);
    else waiting_put(sc, rec, pod);
    scan_keys(sc, 'regions[].map.pods[]', pod, POD_TAKEN.concat(['x', 'y', 'h', 'out', 'bur', 'shed']));
  }
}

// A pod with no tile yet (x -1) waits for the first visit to its place, as a pod the Station returned does: a row of the dock's list, which
// buries it hidden 3 to 6 tiles from where he comes in (rules/dock-return.mjs). Its number is the id's, or the next of the realm.
function waiting_put(sc, rec, pod) {
  const at = rec.pend_count;
  const lettered = POD_NUMBERED.includes(row.idk);
  rec.pend_ret[at] = lettered ? row.idb : Math.min(rec.next_id, NUMBER_MAX);
  if (!lettered) rec.next_id += 1;
  rec.pend_sp[at] = row.sp;
  rec.pend_ground[at] = row.ground;
  rec.pend_gs[at] = row.gs === GS_NONE ? 0 : row.gs;
  rec.pend_cell[at] = row.cell;
  rec.pend_shed[at] = scan_int(sc, pod.shed, 0, NUMBER_MAX, 0);
  rec.pend_count += 1;
}

// Does the old pod lie in a place the record holds, or wait for one (a returned pod with no tile yet): in a place cell (not a cave) with
// room for it? What it does not is counted or failed.
function world_pod_lies(sc, rec, pod) {
  if (!pod || typeof pod !== 'object') { scan_fail(sc, SAVE_ERR_FIELD); return false; }
  if (scan_index(String(pod.k), MAP_CELLS) < 0) { scan_add(sc, 'regions[].map.pods (in a cave)', 1); return false; }
  const waits = !(pod.x >= 0 && pod.y >= 0);
  if (waits ? rec.pend_count >= PEND_MAX : rec.pl_pod_n[+pod.k] >= WORLD_POD_MAX) { scan_fail(sc, SAVE_ERR_SIZE); return false; }
  return true;
}

// ---------------------------------------------------------------- the case
function case_pod(rec, i) {
  rec.hold_pod_ground[i] = row.ground;
  rec.hold_pod_how[i] = row.how;
  rec.hold_pod_day[i] = row.day;
  rec.hold_pod_loika[i] = row.loika;
  rec.hold_pod_bx[i] = row.bx;
  rec.hold_pod_by[i] = row.by;
  rec.hold_pod_sp[i] = row.sp;
  rec.hold_pod_idk[i] = row.idk;
  rec.hold_pod_ida[i] = row.ida;
  rec.hold_pod_idb[i] = row.idb;
  rec.hold_pod_gs[i] = row.gs;
  rec.hold_pod_cell[i] = row.cell;
  rec.hold_pod_name[i] = row.name;
  rec.hold_pod_part[i] = row.part;
  rec.hold_pod_land[i] = row.land;
  rec.hold_pod_bur[i] = row.bur;
}

// The case's pods and samples: `cg` is exp.cargo, or the hold an old save keeps between expeditions; `prefix` its path for the account of
// what is left. The pods' day is the expedition's number.
export function conv_case(sc, rec, cg, prefix) {
  const pods = cg.pods || [];
  const np = scan_len(sc, pods, POD_MAX);
  for (let i = 0; i < np; i++) {
    if (!pod_read(sc, rec, pods[i], rec.exp_n)) continue;
    case_pod(rec, i);
    scan_keys(sc, prefix + '.pods[]', pods[i], POD_TAKEN.concat(['bur']));
  }
  rec.hold_pod_n = np;
  const samples = cg.samples || [];
  const ns = scan_len(sc, samples, SAMPLE_MAX);
  for (let i = 0; i < ns; i++) {
    if (!sample_read(sc, samples[i])) continue;
    rec.hold_sample_item[i] = smp.item;
    rec.hold_sample_from[i] = smp.from;
    rec.hold_sample_id[i] = smp.id;
    scan_keys(sc, prefix + '.samples[]', samples[i], SAMPLE_TAKEN);
  }
  rec.hold_sample_n = ns;
}

// ---------------------------------------------------------------- the Bay
function crate_pod(rec, at) {
  rec.bay_pod_ground[at] = row.ground;
  rec.bay_pod_how[at] = row.how;
  rec.bay_pod_day[at] = row.day;
  rec.bay_pod_loika[at] = row.loika;
  rec.bay_pod_bx[at] = row.bx;
  rec.bay_pod_by[at] = row.by;
  rec.bay_pod_sp[at] = row.sp;
  rec.bay_pod_idk[at] = row.idk;
  rec.bay_pod_ida[at] = row.ida;
  rec.bay_pod_idb[at] = row.idb;
  rec.bay_pod_gs[at] = row.gs;
  rec.bay_pod_cell[at] = row.cell;
  rec.bay_pod_name[at] = row.name;
  rec.bay_pod_part[at] = row.part;
  rec.bay_pod_land[at] = row.land;
}

function crate_stock(sc, rec, crate, i) {
  const pods = crate.pods || [];
  const np = scan_len(sc, pods, POD_MAX);
  for (let k = 0; k < np; k++) {
    if (!pod_read(sc, rec, pods[k], rec.bay_num[i])) continue;
    crate_pod(rec, i * POD_MAX + k);
    scan_keys(sc, 'bay[].pods[]', pods[k], POD_TAKEN);
  }
  rec.bay_pod_n[i] = np;
  const samples = crate.samples || [];
  const ns = scan_len(sc, samples, SAMPLE_MAX);
  for (let k = 0; k < ns; k++) {
    if (!sample_read(sc, samples[k])) continue;
    rec.bay_sample_item[i * SAMPLE_MAX + k] = smp.item;
    rec.bay_sample_from[i * SAMPLE_MAX + k] = smp.from;
    rec.bay_sample_id[i * SAMPLE_MAX + k] = smp.id;
    scan_keys(sc, 'bay[].samples[]', samples[k], SAMPLE_TAKEN);
  }
  rec.bay_sample_n[i] = ns;
}

// The world's events of the crate: [name, a kind of land or null, who or null, a count]. A kind the rewrite has no name for, or a land it
// has none for, is a field of the wrong kind.
function crate_events(sc, rec, world, i) {
  const ev = world && Array.isArray(world.ev) ? world.ev : [];
  const count = scan_len(sc, ev, WEV_MAX);
  for (let k = 0; k < count; k++) {
    const kind = event_kind(ev[k]);
    const land = event_land(ev[k]);
    if (kind < 0 || land === EVENT_LAND_BAD) { scan_fail(sc, SAVE_ERR_FIELD); continue; }
    const at = i * WEV_MAX + k;
    rec.bay_ev_kind[at] = kind;
    rec.bay_ev_place[at] = land + 1;
    rec.bay_ev_who[at] = scan_int(sc, ev[k][2], I16_MIN, I16_MAX, -1);
    rec.bay_ev_amt[at] = scan_int(sc, ev[k][3], I16_MIN, I16_MAX, 0);
  }
  rec.bay_ev_n[i] = count;
}

// The kind of an event row ([name, land, who, count]) in the rewrite's table, -1 when the row has none.
function event_kind(event) {
  return Array.isArray(event) ? WEV_NAME.indexOf(event[0]) : -1;
}

// The land of an event row in the rewrite's table, -1 for none (the row names no land), EVENT_LAND_BAD when it names one
// the rewrite has no word for.
function event_land(event) {
  if (!Array.isArray(event)) return EVENT_LAND_BAD;
  if (is_absent(event[1])) return -1;
  const land = WORD_LAND_NAME.indexOf(event[1]);
  return land < 0 ? EVENT_LAND_BAD : land;
}

// A crate's end of the day: the number its id ends in (`c<number>`), 0 when the id has none or the number is past a byte.
function crate_trip(id) {
  const suffix = /c([0-9]+)$/.exec(typeof id === 'string' ? id : '');
  return suffix && +suffix[1] <= 255 ? +suffix[1] : 0;
}

// The kinds met that the crate lists.
function crate_met(sc, rec, crate, i) {
  const met = crate.met || [];
  const count = scan_len(sc, met, KNOWN_MAX);
  for (let k = 0; k < count; k++) rec.bay_met[i * KNOWN_MAX + k] = scan_int(sc, met[k], 0, 255, 0);
  rec.bay_met_n[i] = count;
}

function crate_one(sc, rec, crate, i) {
  if (!crate || typeof crate !== 'object') { scan_fail(sc, SAVE_ERR_FIELD); return; }
  rec.bay_num[i] = scan_int(sc, crate.n, 0, NUMBER_MAX, 0);
  rec.bay_trip[i] = crate_trip(crate.id);
  rec.bay_turn[i] = scan_int(sc, crate.turn, 0, U32, 0);
  rec.bay_mat[i * 3] = scan_int(sc, crate.e, 0, 255, 0);
  rec.bay_mat[i * 3 + 1] = scan_int(sc, crate.d, 0, 255, 0);
  rec.bay_mat[i * 3 + 2] = scan_int(sc, crate.s, 0, 255, 0);
  rec.bay_explored[i] = scan_int(sc, crate.explored, 0, 255, 0);
  rec.bay_of[i] = scan_int(sc, crate.of, 0, 255, 0);
  crate_met(sc, rec, crate, i);
  crate_stock(sc, rec, crate, i);
  crate_events(sc, rec, crate.world, i);
  scan_keys(sc, 'bay[]', crate, ['id', 'n', 'turn', 'e', 'd', 's', 'pods', 'samples', 'met', 'explored', 'of', 'world']);
  if (crate.world && typeof crate.world === 'object') scan_keys(sc, 'bay[].world', crate.world, ['v', 'turn', 'ev']);
}

// The Bay's crates, in the order they were sealed.
export function conv_bay(sc, rec, bay) {
  if (bay === undefined) return;
  const count = scan_len(sc, bay, BAY);
  for (let i = 0; i < count; i++) crate_one(sc, rec, bay[i], i);
  rec.bay_n = count;
}

// ---------------------------------------------------------------- the trips
function trip_places(sc, places) {
  let bits = 0;
  const list = Array.isArray(places) ? places : [];
  for (let k = 0; k < list.length; k++) {
    const ground = WORD_GROUND.indexOf(list[k]);
    if (ground < 0) scan_fail(sc, SAVE_ERR_FIELD);
    else bits |= 1 << ground;
  }
  return bits;
}

// One trip into place `at` of the record's list: its number, who walked along, the grounds it crossed, whether it met a storm, and
// the mibis that were carried on it.
function trip_one(sc, rec, trip, at) {
  if (!trip || typeof trip !== 'object') { scan_fail(sc, SAVE_ERR_FIELD); return; }
  const carried = trip.carried || [];
  const count = scan_len(sc, carried, CARRY_MAX);
  rec.trip_num[at] = scan_int(sc, trip.n, 0, NUMBER_MAX, 0);
  rec.trip_partner[at] = scan_int(sc, trip.partner, I32_MIN, I32_MAX, -1);
  rec.trip_places[at] = trip_places(sc, trip.places);
  rec.trip_storm[at] = trip.storm ? 1 : 0;
  rec.trip_days[at] = scan_int(sc, trip.days, 0, 255, 0);
  rec.trip_walked[at] = scan_int(sc, trip.walked, 0, 255, 0);
  const rows = Array.isArray(trip.habits) ? trip.habits : [];
  for (const row of rows) rec.trip_habits[at] |= 1 << scan_int(sc, row, 0, 31, 0);
  const names = Array.isArray(trip.landmarks) ? trip.landmarks.length : 0;
  if (names > 0) scan_add(sc, 'trips[].landmarks (a name has no cell to keep)', names);
  rec.trip_carried_n[at] = count;
  for (let k = 0; k < count; k++) rec.trip_carried[at * CARRY_MAX + k] = scan_int(sc, carried[k], I32_MIN, I32_MAX, 0);
  scan_keys(sc, 'trips[]', trip, ['v', 'n', 'partner', 'places', 'storm', 'carried', 'days', 'walked', 'habits', 'landmarks']);
}

// The trips the Station has not been handed: the last TRIP_MAX of the old list, the oldest ones counted as dropped.
export function conv_trips(sc, rec, trips) {
  if (trips === undefined) return;
  const total = scan_len(sc, trips, Infinity);
  const first = total > TRIP_MAX ? total - TRIP_MAX : 0;
  if (first > 0) scan_add(sc, 'trips (the oldest, past the ones the record waits with)', first);
  for (let i = first; i < total; i++) trip_one(sc, rec, trips[i], i - first);
  rec.trip_count = total - first;
}
