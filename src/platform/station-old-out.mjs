// The Companion's side of the old Station's file: dock_out (what the rewrite says at a dock) laid out as the fields the reference's Companion writes into the shared save (step 9 design, tables 2.1 and 5).
// Pure: a plain object in, a plain object out, no storage. The Station's part (`st`) is carried through as it was stored and never read into the rest. Not C-shaped and never ported: the device has a link driver in its place.
import { WEV_NAME, WEV_MAX } from '../data/cargo.mjs';
import { POD_MAX, SAMPLE_MAX, NO_CELL, GOT_NONE, POD_DV, SP_LOIKA, ITEM_HABIT_WORD, IDK_RETURNED } from '../data/hold.mjs';
import { ret_fields, ret_shed_find } from './station-old-ret.mjs';
import { WORD_GROUND, WORD_LAND_OF_GROUND } from '../data/hold-words.mjs';
import { WORD_PARTS } from '../data/words.mjs';
import { KNOWN_MAX, CARRY_MAX } from '../data/save-limits.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { pod_id_text } from '../data/pod-id.mjs';
import { loika_name, loika_name_of } from '../data/loika-names.mjs';
import { CARE_NO_GROWN, CARE_NO_MEM, REFUSE_FULL, REFUSE_CARRIED, REFUSE_RELEASED, REFUSE_UNKNOWN } from '../data/dock.mjs';

export const OLD_SAVE_V = 10;                                  // the save version the Station reads (state.mjs SAVE_V)
const HOW_WORD = ['ground', 'slab', 'night'];                  // how a pod was found, by data/hold.mjs HOW_*
const CHAPTER_WORD = ['', 'coat', 'face', 'legs-tail'];        // the Station's chapter a sample answers, by ITEM_* (a tuft is the Coat's, a whisker the Face's, a claw the Legs & Tail's)
const WHY_WORD = [];
WHY_WORD[REFUSE_FULL] = 'full';
WHY_WORD[REFUSE_CARRIED] = 'carried';
WHY_WORD[REFUSE_RELEASED] = 'released';
WHY_WORD[REFUSE_UNKNOWN] = 'unknown';
const LAND_WORD = ['meadow', 'pond edge', 'rock field', 'wood', 'ford', 'cliff'];   // the reference's LAND_NAME: a care row's remembered ground and a world event's place (1 is the first; 0 is none)
const HABIT_WORD = ['calm', 'tiptoe', 'stone-sense', 'slab-lift', 'break-through', 'bank-dig', 'high-look', 'ride-current', 'pod-carry', 'dew-find', 'find-hug', 'fog-lift', 'fog-wait', 'catch-strike', 'beacon-sit', 'wind-stream'];   // the bits of a care row's habits: the first sixteen of the Station's FIELD_ONLY_HABITS, in its order (the rewrite sends none yet)
const TRIPS_KEPT = 40;                                         // the reference keeps the last 40 trips (tripsWith)
const NO_NAMES = new Uint8Array(0);                             // a crate written with no table of names: every sample reads "a Loika"

// The world's id, as the reference makes it from the seed (index.html: 'w' and the seed in base 36).
export function station_wid(seed) {
  return 'w' + (seed >>> 0).toString(36);
}

// A crate's id as the reference spells it: x<wid>-<n>, and c<trip> after a second end in one day.
function crate_id(wid, num, trip) {
  return 'x' + wid + '-' + num + (trip > 0 ? 'c' + trip : '');
}

// The reference's `got` of a pod: the expedition (d), the part of day (part) and the place's ground word (place), as its gotNow() writes them. A part or place the record does not know is left out.
function got_row(b, k) {
  const got = { d: b.pod_day[k] };
  if (b.pod_part[k] !== GOT_NONE) got.part = WORD_PARTS[b.pod_part[k]];
  if (b.pod_land[k] !== GOT_NONE) got.place = WORD_LAND_OF_GROUND[b.pod_land[k]];
  return got;
}

// `sheds` is the adapter's table of released mibis' lines (station-old-ret.mjs): a pod the Station returned carries its mibi's number in its id's first number, and its line comes back onto it here.
function pod_row(b, k, sheds) {
  const loika = b.pod_loika[k];
  const row = {
    id: pod_id_text(b.pod_idk[k], b.pod_ida[k], b.pod_idb[k]), sp: b.pod_sp[k], g: WORD_GROUND[b.pod_ground[k]], how: HOW_WORD[b.pod_how[k]],
    gs: b.pod_gs[k], dv: POD_DV, k: b.pod_cell[k] === NO_CELL ? null : String(b.pod_cell[k]), got: got_row(b, k),
  };
  if (loika !== NO_LOIKA) { row.loika = String(loika); row.nm = loika_name_of(b.pod_name[k]); row.bx = b.pod_bx[k]; row.by = b.pod_by[k]; }
  if (b.pod_idk[k] === IDK_RETURNED && b.pod_ida[k] > 0) {
    const line = ret_shed_find(sheds, b.pod_ida[k]);
    row.shed = b.pod_ida[k];
    if (line !== null) { row.of = line[1]; if (line[2] !== null) row.genome = line[2]; }
  }
  return row;
}

function sample_row(b, k, names) {
  const item = b.sample_item[k];
  return { id: 's' + b.sample_id[k].toString(36), lo: b.sample_from[k], name: loika_name(names, b.sample_from[k]), sp: SP_LOIKA, habit: ITEM_HABIT_WORD[item], item: ['', 'tuft', 'whisker', 'claw'][item], chapter: CHAPTER_WORD[item] };
}

function event_row(b, k) {
  const place = b.ev_place[k];
  return [WEV_NAME[b.ev_kind[k]], place === 0 ? null : LAND_WORD[place - 1], b.ev_who[k] === -1 ? null : b.ev_who[k], b.ev_amt[k]];
}

// One crate of dock_out's Bay, as the reference's S.bay holds it. `at` is the real time of the dock (the Station never reads it).
export function station_crate(b, i, wid, at, sheds = null, names = NO_NAMES) {
  const pods = [];
  for (let k = 0; k < b.pod_n[i]; k++) pods.push(pod_row(b, i * POD_MAX + k, sheds));
  const samples = [];
  for (let k = 0; k < b.sample_n[i]; k++) samples.push(sample_row(b, i * SAMPLE_MAX + k, names));
  const met = [];
  for (let k = 0; k < b.met_n[i]; k++) met.push(b.met[i * KNOWN_MAX + k]);
  const ev = [];
  for (let k = 0; k < b.ev_n[i] && k < WEV_MAX; k++) ev.push(event_row(b, i * WEV_MAX + k));
  const crate = { id: crate_id(wid, b.num[i], b.trip[i]), n: b.num[i], turn: b.turn[i], at, e: b.mat[i * 3], d: b.mat[i * 3 + 1], s: b.mat[i * 3 + 2] };
  if (samples.length) crate.samples = samples;
  crate.pods = pods;
  crate.met = met;
  crate.explored = b.explored[i];
  crate.of = b.of[i];
  crate.lines = [];
  crate.world = { v: 1, turn: b.turn[i], ev };
  return crate;
}

function habits_of(bits) {
  const list = [];
  for (let k = 0; k < HABIT_WORD.length; k++) if ((bits & (1 << k)) !== 0) list.push(HABIT_WORD[k]);
  return list;
}

// The mibis: the Station's own row for each id (its name and kind) with the care numbers of dock_out laid over it. A care row leaves out what the rewrite does not keep (the start values).
function mibi_rows(out, st) {
  const rows = [];
  const theirs = st && Array.isArray(st.mibis) ? st.mibis : [];
  for (let i = 0; i < out.care_n; i++) {
    const own = theirs.find((m) => m && m.id === out.care_id[i]);
    const row = { id: out.care_id[i], name: own ? own.name : '', sp: own ? own.sp : 0, born: own ? own.born || 0 : 0, from: own && own.from ? own.from.n : 0 };
    row.outings = out.care_outings[i];
    row.notches = out.care_notches[i];
    row.plays = out.care_plays[i];
    row.grownTurn = out.care_grown[i] === CARE_NO_GROWN ? null : out.care_grown[i];
    row.bonded = out.care_bonded[i] !== 0;
    if (out.care_mem[i] !== CARE_NO_MEM) row.mem = LAND_WORD[out.care_mem[i]];
    row.habitsDone = habits_of(out.care_habits[i]);
    rows.push(row);
  }
  return rows;
}

function trip_row(out, i) {
  const carried = [];
  for (let k = 0; k < out.trip_carried_n[i]; k++) carried.push(out.trip_carried[i * CARRY_MAX + k]);
  const places = [];
  for (let k = 0; k < WORD_GROUND.length; k++) if ((out.trip_places[i] & (1 << k)) !== 0) places.push(WORD_GROUND[k]);
  return { v: 1, n: out.trip_num[i], partner: out.trip_partner[i] < 0 ? null : out.trip_partner[i], places, storm: out.trip_storm[i] !== 0, carried };
}

// The trips the document keeps: the ones it had, then the new ones not already there, the last 40.
function trip_rows(out, had) {
  const list = Array.isArray(had) ? had.slice() : [];
  for (let i = 0; i < out.trip_n; i++) {
    const row = trip_row(out, i);
    const text = JSON.stringify(row);
    if (!list.some((r) => JSON.stringify(r) === text)) list.push(row);
  }
  return list.slice(-TRIPS_KEPT);
}

function refused_rows(out) {
  const rows = [];
  for (let i = 0; i < out.refused_n; i++) rows.push({ seq: out.refused_seq[i], id: out.refused_id[i], why: WHY_WORD[out.refused_why[i]] });
  return rows;
}

// The document of the shared save: dock_out's facts in the reference's field names, and the Station's part exactly as stored (`prev` is the stored document, or null). A part that belongs to another world is left out, as the reference does.
export function station_doc_make(out, prev, id, at) {
  const wid = station_wid(out.seed);
  const st = station_part(prev, wid);
  const ret = ret_fields(prev && prev.wid === wid ? prev : null, st && Array.isArray(st.returned) ? st.returned : [], out.ret_seen);   // the numbers and lines of another world are not this one's
  const bay = [];
  for (let i = 0; i < out.bay.n; i++) bay.push(station_crate(out.bay, i, wid, at, ret.sheds, out.names));
  const carried = [];
  for (let i = 0; i < out.carried_n; i++) carried.push(out.carried[i]);
  const doc = {
    v: OLD_SAVE_V, wid, seed: out.seed, companionId: id, turn: out.turn, tier: out.tier, shield: out.shield,
    probeSeen: out.probe_seen, carrySeen: out.carry_seen, dockSeen: out.dock_seen,
    carried, lead: out.lead < 0 ? null : out.lead, carryRefused: refused_rows(out),
    mibis: mibi_rows(out, st), trips: trip_rows(out, prev ? prev.trips : null), bay,
    retSeen: ret.seen, retLog: ret.log, retN: ret.top, retSheds: ret.sheds,   // retSeen is the reference's own list: the returned pods the Companion has taken in; the rest are the adapter's tables
  };
  if (st) doc.st = st;
  return doc;
}

// The Station's part of the stored document, when it is of this world (a part of another world is left out, as the reference does), or null.
function station_part(prev, wid) {
  return prev && prev.st && typeof prev.st === 'object' && prev.st.wid === wid ? prev.st : null;
}
