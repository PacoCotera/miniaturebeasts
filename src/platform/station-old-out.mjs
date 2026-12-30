// The Companion's side of the old Station's file: dock_out (what the rewrite says at a dock) laid out as the fields the reference's
// Companion writes into the shared save (the file layout is in station-old.mjs). Pure: a plain object in, a plain object out, no storage.
// The Station's part (`st`) is carried through as it was stored and never read into the rest. Not C-shaped and never ported: the device has
// a link driver in its place.
import { WEV_NAME, WEV_MAX } from '../data/cargo.mjs';
import { CASSETTE_CRATE_MAX } from '../data/cassette.mjs';
import {
  POD_MAX, SAMPLE_MAX, NO_CELL, GOT_NONE, POD_DV, ITEM_HABIT_WORD, ITEM_HABIT_WORD_UNTUVA, SAMPLE_WORDS_TUIKIS, SAMPLE_WORDS_WICKLE,
  SAMPLE_WORDS_TUIKIS_SCALE, SAMPLE_WORDS_RUPAR, SAMPLE_WORDS_TULIKO, SAMPLE_WORDS_AZKON, ITEM_TUFT, ITEM_CLAW, IDK_RETURNED,
} from '../data/hold.mjs';
import { ret_fields, ret_shed_find } from './station-old-ret.mjs';
import { WORD_GROUND, WORD_LAND_OF_GROUND } from '../data/hold-words.mjs';
import { WORD_PARTS } from '../data/words.mjs';
import { KNOWN_MAX, CARRY_MAX } from '../data/save-limits.mjs';
import { NO_LOIKA } from '../data/night.mjs';
import { SP_UNTUVA, SP_TUIKIS, SP_WICKLE, SP_RUPAR, SP_TULIKO, SP_AZKON } from '../data/species.mjs';
import { pod_id_text } from '../data/pod-id.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { CARE_NO_GROWN, CARE_NO_MEM, REFUSE_FULL, REFUSE_CARRIED, REFUSE_RELEASED, REFUSE_UNKNOWN } from '../data/dock.mjs';

export const OLD_SAVE_V = 10;                                  // the save version the Station reads (state.mjs SAVE_V)
const HOW_WORD = ['ground', 'slab', 'night'];                  // how a pod was found, by data/hold.mjs HOW_*
// the Station's chapter a sample answers, by ITEM_* (a tuft is the Coat's, a whisker the Face's, a claw the Legs & Tail's)
const CHAPTER_WORD = ['', 'coat', 'face', 'legs-tail', 'coat'];
// An Untuva's keepsake is the tuft code too (her nap's): her frame's own key for it, a tuft of her coat.
const SAMPLE_WORDS_UNTUVA = { habit: 'sleep-curled', item: 'tuft', chapter: 'coat' };
// a tuft's words by kind
const SAMPLE_OWN = {
  [SP_TUIKIS]: SAMPLE_WORDS_TUIKIS, [SP_WICKLE]: SAMPLE_WORDS_WICKLE, [SP_UNTUVA]: SAMPLE_WORDS_UNTUVA, [SP_AZKON]: SAMPLE_WORDS_AZKON,
};
// a claw's words by kind
const SAMPLE_OWN_CLAW = { [SP_TUIKIS]: SAMPLE_WORDS_TUIKIS_SCALE, [SP_RUPAR]: SAMPLE_WORDS_RUPAR, [SP_TULIKO]: SAMPLE_WORDS_TULIKO };
const WHY_WORD = [];
WHY_WORD[REFUSE_FULL] = 'full';
WHY_WORD[REFUSE_CARRIED] = 'carried';
WHY_WORD[REFUSE_RELEASED] = 'released';
WHY_WORD[REFUSE_UNKNOWN] = 'unknown';
// the reference's LAND_NAME: a care row's remembered ground and a world event's place (1 is the first; 0 is none)
const LAND_WORD = ['meadow', 'pond edge', 'rock field', 'wood', 'ford', 'cliff'];
// the bits of a care row's habits: the first sixteen of the Station's FIELD_ONLY_HABITS, in its order (the rewrite sends none yet)
const HABIT_WORD = [
  'calm', 'tiptoe', 'stone-sense', 'slab-lift', 'break-through', 'bank-dig', 'high-look', 'ride-current', 'pod-carry', 'dew-find',
  'find-hug', 'fog-lift', 'fog-wait', 'catch-strike', 'beacon-sit', 'wind-stream'
];
const TRIPS_KEPT = 40;                                         // the reference keeps the last 40 trips (tripsWith)

// The world's id, as the reference makes it from the seed (index.html: 'w' and the seed in base 36).
export function station_wid(seed) {
  return 'w' + (seed >>> 0).toString(36);
}

// True when the stored document holds a Station part of a world other than `wid`, the Companion's own, that is more than brand new:
// mibis, pods, a growing pod (caps), rooms built, or Energy, Data or Samples changed. Then the Companion reads nothing from it and
// writes nothing over it. A part with no world, or a brand-new one, is taken by the first Companion.
// The same test as `kept` in station/station/src/state.mjs (its START is 4, 6, 6).
const filled = (list) => Array.isArray(list) && list.some(Boolean);
const changed = (st) => st.e !== 4 || st.d !== 6 || st.s !== 6;
const touched = (st) => [st.mibis, st.tray, st.waiting, st.caps].some(filled) || st.rooms > 1 || changed(st);
// `began` is when the Companion's realm began (0: not said): a realm of the same land begun at another time is another one too.
export function station_other_realm(doc, wid, began = 0) {
  const st = doc && typeof doc === 'object' ? doc.st : null;
  if (!st || typeof st !== 'object' || st.wid == null) return false;
  return (st.wid !== wid || station_other_began(doc, began)) && touched(st);
}

// Does the Companion's save in the document say its realm began at another time? There are 48 lands, so an emptied Companion can come
// upon the same one. What either side does not say is no difference.
export function station_other_began(doc, began) {
  if (began === 0 || typeof doc.save !== 'string') return false;
  let had = 0;
  try { had = JSON.parse(doc.save).began || 0; } catch { return false; }
  return had !== 0 && had !== began;
}

// A crate's id as the reference spells it: x<wid>-<n>, and c<trip> after a second end in one day.
function crate_id(wid, num, trip) {
  return 'x' + wid + '-' + num + (trip > 0 ? 'c' + trip : '');
}

// The reference's `got` of a pod: the expedition (d), the part of day (part) and the place's ground word (place), as its gotNow() writes
// them. A part or place the record does not know is left out.
function got_row(bay, k) {
  const got = { d: bay.pod_day[k] };
  if (bay.pod_part[k] !== GOT_NONE) got.part = WORD_PARTS[bay.pod_part[k]];
  if (bay.pod_land[k] !== GOT_NONE) got.place = WORD_LAND_OF_GROUND[bay.pod_land[k]];
  return got;
}

// `sheds` is the adapter's table of released mibis' lines (station-old-ret.mjs): a pod the Station returned carries its mibi's number in
// its id's first number, and its line comes back onto it here.
function pod_row(bay, k, sheds) {
  const loika = bay.pod_loika[k];
  const row = {
    id: pod_id_text(bay.pod_idk[k], bay.pod_ida[k], bay.pod_idb[k], bay.pod_atlas[k]), sp: bay.pod_sp[k], g: WORD_GROUND[bay.pod_ground[k]],
    how: HOW_WORD[bay.pod_how[k]],
    gs: bay.pod_gs[k], dv: POD_DV, k: bay.pod_cell[k] === NO_CELL ? null : String(bay.pod_cell[k]), got: got_row(bay, k),
  };
  if (loika !== NO_LOIKA) {
    row.loika = String(loika); row.nm = loika_name_of(bay.pod_name[k]); row.bx = bay.pod_bx[k]; row.by = bay.pod_by[k];
  }
  if (bay.pod_idk[k] === IDK_RETURNED && bay.pod_ida[k] > 0) {
    const line = ret_shed_find(sheds, bay.pod_ida[k]);
    row.shed = bay.pod_ida[k];
    if (line !== null) { row.of = line[1]; if (line[2] !== null) row.genome = line[2]; }
  }
  return row;
}

function sample_row(out, k) {
  const bay = out.bay;
  const item = bay.sample_item[k];
  const words = bay.sample_sp[k] === SP_UNTUVA ? ITEM_HABIT_WORD_UNTUVA : ITEM_HABIT_WORD;
  // a Tuikis's fleck and shed scale, a Wickle's plume, a Rupar's claw: not a Loika's tuft and claw
  const own = item === ITEM_TUFT ? SAMPLE_OWN[bay.sample_sp[k]] : item === ITEM_CLAW ? SAMPLE_OWN_CLAW[bay.sample_sp[k]] : undefined;
  return {
    id: 's' + bay.sample_id[k].toString(36), lo: bay.sample_from[k], name: loika_name_of(bay.sample_name[k]),
    sp: bay.sample_sp[k], habit: own?.habit ?? words[item], item: own?.item ?? ['', 'tuft', 'whisker', 'claw', 'tuft'][item],
    chapter: own?.chapter ?? CHAPTER_WORD[item]
  };
}

function event_row(bay, k) {
  const place = bay.ev_place[k];
  return [WEV_NAME[bay.ev_kind[k]], place === 0 ? null : LAND_WORD[place - 1], bay.ev_who[k] === -1 ? null : bay.ev_who[k], bay.ev_amt[k]];
}

// One crate of dock_out's Bay, as the reference's S.bay holds it. `at` is the real time of the dock (the Station never reads it).
function station_crate(out, i, wid, at, sheds) {
  const bay = out.bay;
  const pods = [];
  for (let k = 0; k < bay.pod_n[i]; k++) pods.push(pod_row(bay, i * POD_MAX + k, sheds));
  const samples = [];
  for (let k = 0; k < bay.sample_n[i]; k++) samples.push(sample_row(out, i * SAMPLE_MAX + k));
  const met = [];
  for (let k = 0; k < bay.met_n[i]; k++) met.push(bay.met[i * KNOWN_MAX + k]);
  const ev = [];
  for (let k = 0; k < bay.ev_n[i] && k < WEV_MAX; k++) ev.push(event_row(bay, i * WEV_MAX + k));
  const crate = {
    id: crate_id(wid, bay.num[i], bay.trip[i]), n: bay.num[i], turn: bay.turn[i], at,
    e: bay.mat[i * 3], d: bay.mat[i * 3 + 1], s: bay.mat[i * 3 + 2]
  };
  if (samples.length) crate.samples = samples;
  crate.pods = pods;
  // the keys the Station keeps the cassettes sealed with it by (seed:number)
  if (bay.cass_n[i] > 0) {
    crate.cassettes = Array.from({ length: bay.cass_n[i] }, (_, k) => out.seed + ':' + bay.cass[i * CASSETTE_CRATE_MAX + k]);
  }
  crate.met = met;
  crate.explored = bay.explored[i];
  crate.of = bay.of[i];
  crate.lines = [];
  crate.world = { v: 1, turn: bay.turn[i], ev };
  return crate;
}

// The words of the set bits of `bits`: bit k is words[k].
function bit_words(bits, words) {
  const list = [];
  for (let k = 0; k < words.length; k++) if ((bits >>> k & 1) !== 0) list.push(words[k]);
  return list;
}

const habits_of = (bits) => bit_words(bits, HABIT_WORD);
const HABIT_ROWS = Array.from({ length: 32 }, (_, k) => k);   // a trip's habit rows (data/habit.mjs) go as their numbers

// The mibis: the Station's own row for each id (its name and kind) with the care numbers of dock_out laid over it. A care row leaves out
// what the rewrite does not keep (the start values).
function mibi_rows(out, st) {
  const rows = [];
  const theirs = st && Array.isArray(st.mibis) ? st.mibis : [];
  for (let i = 0; i < out.care_n; i++) rows.push(care_row(out, i, theirs.find((mibi) => mibi && mibi.id === out.care_id[i])));
  return rows;
}

// The outings the Station already holds for a mibi (none for one it has no row for).
function held_outings(own) {
  return own ? own.outings || 0 : 0;
}

// One mibi's row: the Station's own (or none) with the care numbers of the i-th care row laid over it.
function care_row(out, i, own) {
  const row = {
    id: out.care_id[i], name: own ? own.name : '', sp: own ? own.sp : 0, born: own ? own.born || 0 : 0,
    from: own && own.from ? own.from.n : 0
  };
  row.outings = held_outings(own) + out.care_outings[i];   // what the dock sends now is added to what the Station already holds
  row.notches = out.care_notches[i];
  row.plays = out.care_plays[i];
  row.grownTurn = out.care_grown[i] === CARE_NO_GROWN ? null : out.care_grown[i];
  row.bonded = out.care_bonded[i] !== 0;
  if (out.care_mem[i] !== CARE_NO_MEM) row.mem = LAND_WORD[out.care_mem[i]];
  row.habitsDone = habits_of(out.care_habits[i]);
  return row;
}

// `names` and `kinds`: the landmarks the trip found, named and kinded from the map; none reads as none.
function trip_row(out, i, names = [], kinds = []) {
  const carried = [];
  for (let k = 0; k < out.trip_carried_n[i]; k++) carried.push(out.trip_carried[i * CARRY_MAX + k]);
  const places = bit_words(out.trip_places[i], WORD_GROUND);
  return {
    v: 1, n: out.trip_num[i], partner: out.trip_partner[i] < 0 ? null : out.trip_partner[i], places, storm: out.trip_storm[i] !== 0,
    days: out.trip_days[i], walked: out.trip_walked[i], habits: bit_words(out.trip_habits[i], HABIT_ROWS),
    landmarks: names.slice(), landmark_kinds: kinds.slice(), carried
  };
}

// The trips the document keeps: the ones it had, then the new ones not already there, the last 40.
function trip_rows(out, had, landmarks) {
  const list = Array.isArray(had) ? had.slice() : [];
  for (let i = 0; i < out.trip_n; i++) {
    const row = trip_row(out, i, landmarks.names[i], landmarks.kinds[i]);
    const text = JSON.stringify(row);
    if (!list.some((known) => JSON.stringify(known) === text)) list.push(row);
  }
  return list.slice(-TRIPS_KEPT);
}

function refused_rows(out) {
  const rows = [];
  for (let i = 0; i < out.refused_n; i++) rows.push({ seq: out.refused_seq[i], id: out.refused_id[i], why: WHY_WORD[out.refused_why[i]] });
  return rows;
}

// The document of the shared save: dock_out's facts in the reference's field names, the Companion's whole save as its own codec text
// (`save`, store/save/codec.mjs: the Station's map room reads his marks, his target and what he has seen from it), and the Station's part
// exactly as stored (`prev` is the stored document, or null). A part that belongs to another world is left out, as the reference does.
// `stamp`: { id: the Companion's id, at: the real time of the dock };
// `landmarks`: { names, kinds }, the landmarks each pending trip found, named and kinded from the map.
export function station_doc_make(out, prev, stamp, save, landmarks = { names: [], kinds: [] }) {
  const wid = station_wid(out.seed);
  const st = station_part(prev, wid);
  // the numbers and lines of another world are not this one's
  const ret = ret_fields(prev && prev.wid === wid ? prev : null, st && Array.isArray(st.returned) ? st.returned : [], out.ret_seen);
  const bay = [];
  for (let i = 0; i < out.bay.count; i++) bay.push(station_crate(out, i, wid, stamp.at, ret.sheds));
  const carried = [];
  for (let i = 0; i < out.carried_n; i++) carried.push(out.carried[i]);
  const doc = {
    v: OLD_SAVE_V, wid, seed: out.seed, companionId: stamp.id, turn: out.turn, tier: out.tier, shield: out.shield,
    probeSeen: out.probe_seen, carrySeen: out.carry_seen, dockSeen: out.dock_seen,
    expOut: out.exp_out !== 0, aboardPods: out.hold_pods, aboardKeepsakes: out.hold_keepsakes, aboardSupplies: out.hold_supplies !== 0,
    carried, lead: out.lead < 0 ? null : out.lead, carryRefused: refused_rows(out),
    mibis: mibi_rows(out, st), trips: trip_rows(out, prev ? prev.trips : null, landmarks), bay,
    // retSeen is the reference's own list: the returned pods the Companion has taken in; the rest are the adapter's tables
    retSeen: ret.seen, retLog: ret.log, retN: ret.top, retSheds: ret.sheds,
    save,
  };
  if (st) doc.st = st;
  return doc;
}

// The Station's part of the stored document, when it is of this world (a part of another world is left out,
// as the reference does), or null.
function station_part(prev, wid) {
  return prev && prev.st && typeof prev.st === 'object' && prev.st.wid === wid ? prev.st : null;
}
