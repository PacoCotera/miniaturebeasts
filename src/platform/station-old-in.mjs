// The Station's side of the old file: the Station's part of the shared save (`doc.st`) read into dock_in, the record the rewrite applies
// (the file layout is in station-old.mjs). Pure: a parsed document and a dock_in record in; the record is filled, nothing is written. Not
// C-shaped and never ported (the device has a link driver in its place).
import { BAY } from '../data/cargo.mjs';
import { MIBI_MAX, KNOWN_MAX } from '../data/save-limits.mjs';
import { REQ_MAX, REQ_ADD, REQ_HOME, NAME_MAX, RET_MAX, MIBI_ELDER_BIT } from '../data/dock.mjs';
import { WORD_GROUND } from '../data/hold-words.mjs';
import { ret_assign } from './station-old-ret.mjs';

const NAME_ROW = NAME_MAX + 1;
const CRATE_ID = /^x.+-(\d+)(?:c(\d+))?$/;
const encoder = new TextEncoder();

// Every number of dock_in back to its start (a record the adapter fills is first made empty).
function station_in_clear(inn) {
  for (const key of Object.keys(inn)) {
    if (typeof inn[key] === 'number') inn[key] = 0;
    else inn[key].fill(0);
  }
}

const seconds = (ms) => (Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0);

// The ids of the crates the Station holds or has accepted.
function taken_ids(st) {
  const ids = new Set();
  for (const crate of Array.isArray(st.bayHeld) ? st.bayHeld : []) if (crate) ids.add(crate.id);
  for (const id of Array.isArray(st.accepted) ? st.accepted : []) ids.add(id);
  return ids;
}

// The crates of the Companion's Bay the Station took: the ones its own list of held crates or of accepted ones names.
function read_taken(doc, st, inn) {
  const gone = taken_ids(st);
  for (const crate of Array.isArray(doc.bay) ? doc.bay : []) {
    const match = CRATE_ID.exec(crate.id);
    if (!gone.has(crate.id) || !match || inn.taken_n >= BAY) continue;
    inn.taken_num[inn.taken_n] = Number(match[1]);
    inn.taken_trip[inn.taken_n] = match[2] === undefined ? 0 : Number(match[2]);
    inn.taken_n += 1;
  }
}

function read_probe(st, inn) {
  const probe = st.probe;
  if (!probe || typeof probe !== 'object') return;
  inn.probe_seq = probe.seq | 0;
  inn.probe_tier = probe.tier | 0;
  inn.probe_shield = probe.shield | 0;
  inn.probe_smax = probe.smax | 0;
}

function read_name(name, inn, at) {
  const bytes = encoder.encode(typeof name === 'string' ? name : '');
  const length = Math.min(bytes.length, NAME_MAX);
  for (let k = 0; k < length; k++) inn.mibi_name[at * NAME_ROW + k] = bytes[k];
}

// What weakens or doubles her help on the walk, in one byte: her vigour in percent (none counts as full: 0) and the elder bit.
function read_help(mibi, inn, at) {
  const percent = Number.isFinite(mibi.vigour) ? Math.min(100, Math.max(0, Math.round(mibi.vigour))) : 0;
  inn.mibi_vigour[at] = percent | (mibi.elder ? MIBI_ELDER_BIT : 0);
}

function read_mibis(st, inn) {
  const list = Array.isArray(st.mibis) ? st.mibis : [];
  for (let i = 0; i < list.length && inn.mibi_n < MIBI_MAX; i++) {
    const mibi = list[i];
    if (!mibi || !Number.isInteger(mibi.id)) continue;
    const at = inn.mibi_n;
    inn.mibi_id[at] = mibi.id;
    inn.mibi_sp[at] = mibi.sp | 0;
    inn.mibi_born[at] = mibi.born | 0;
    inn.mibi_grow_at[at] = seconds(mibi.growAt);
    inn.mibi_since[at] = seconds(mibi.since);
    read_help(mibi, inn, at);
    inn.mibi_released[at] = mibi.released ? 1 : 0;
    inn.mibi_bonded[at] = mibi.bonded ? 1 : 0;
    inn.mibi_from[at] = mibi.from ? mibi.from.n | 0 : 0;
    read_name(mibi.name, inn, at);
    inn.mibi_n += 1;
  }
}

function read_known(st, inn) {
  const list = Array.isArray(st.known) ? st.known : [];
  for (let i = 0; i < list.length && inn.known_n < KNOWN_MAX; i++) {
    if (!Number.isInteger(list[i]) || list[i] < 0) continue;
    inn.known[inn.known_n] = list[i];
    inn.known_n += 1;
  }
}

// The carry requests above the number the Companion has answered (the document's own `carrySeen`).
function read_requests(doc, st, inn) {
  const list = Array.isArray(st.carryReqs) ? st.carryReqs : [];
  const seen = doc.carrySeen | 0;
  for (let i = 0; i < list.length && inn.req_n < REQ_MAX; i++) {
    const request = list[i];
    if (!request || !(request.seq > seen) || !Number.isInteger(request.id)) continue;
    if (request.op !== 'add' && request.op !== 'home') continue;
    inn.req_seq[inn.req_n] = request.seq;
    inn.req_op[inn.req_n] = request.op === 'add' ? REQ_ADD : REQ_HOME;
    inn.req_id[inn.req_n] = request.id;
    inn.req_n += 1;
  }
}

// The pods the Station returned to the wild that the Companion has not taken in (the ones whose ids the document's `retSeen` does not
// name), each with the number the adapter gave it (station-old-ret.mjs). The grounds are the old words; a pod whose place is not a number
// is sent as the place -1, which the Companion takes in and forgets, as the reference does.
function read_returned(doc, st, inn) {
  const list = Array.isArray(st.returned) ? st.returned : [];
  const seen = Array.isArray(doc.retSeen) ? doc.retSeen : [];
  const given = ret_assign(doc, list);
  for (let i = 0; i < list.length && inn.ret_n < RET_MAX; i++) {
    if (given.nums[i] === 0 || seen.includes(list[i].id)) continue;
    ret_row(inn, inn.ret_n, list[i], given.nums[i]);
    inn.ret_n += 1;
  }
}

// One returned pod of the Station as row `at` of dock_in. A ground the old words do not name is the meadow; a place that is no number is
// -1; a line's number that does not fit a u16 is no line.
function ret_row(inn, at, row, num) {
  const ground = WORD_GROUND.indexOf(row.g);
  inn.ret_seq[at] = num;
  inn.ret_sp[at] = row.sp | 0;
  inn.ret_ground[at] = ground < 0 ? 0 : ground;
  inn.ret_gs[at] = (row.gs | 0) >>> 0;
  inn.ret_dv[at] = row.dv | 0;
  inn.ret_cell[at] = typeof row.k === 'string' && /^\d+$/.test(row.k) ? Number(row.k) : -1;
  inn.ret_shed[at] = Number.isInteger(row.shed) && row.shed > 0 && row.shed <= 65535 ? row.shed : 0;
}

// The Station's part of the stored document when it is this Companion's and of its world `wid` (null: any); else null. A document of
// another world than the Companion's is read for nothing.
function own_part(doc, id, wid) {
  if (!doc || typeof doc !== 'object' || doc.companionId !== id || typeof doc.wid !== 'string') return null;
  if (wid !== null && doc.wid !== wid) return null;
  const st = doc.st;
  return st && typeof st === 'object' && st.wid === doc.wid ? st : null;
}

// dock_in from the stored document, or 0 when the document is not this Companion's or holds no Station's part of its world.
export function station_in_read(doc, id, inn, wid = null) {
  station_in_clear(inn);
  const st = own_part(doc, id, wid);
  if (st === null) return 0;
  inn.dock_n = (st.dockN | 0) & 0xffff;
  inn.docked = st.dock && st.dock.docked ? 1 : 0;
  inn.lost = st.lost ? 1 : 0;
  read_taken(doc, st, inn);
  read_probe(st, inn);
  read_mibis(st, inn);
  read_known(st, inn);
  read_requests(doc, st, inn);
  read_returned(doc, st, inn);
  return 1;
}
