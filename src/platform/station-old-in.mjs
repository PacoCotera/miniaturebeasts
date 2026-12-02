// The Station's side of the old file: the Station's part of the shared save (`doc.st`) read into dock_in, the record the rewrite applies (step 9 design, tables 2.2 and 5). Pure: a parsed document and a dock_in
// record in; the record is filled, nothing is written. Not C-shaped and never ported (the device has a link driver in its place).
import { BAY } from '../data/cargo.mjs';
import { MIBI_MAX, KNOWN_MAX } from '../data/save-limits.mjs';
import { REQ_MAX, REQ_ADD, REQ_HOME, NAME_MAX, RET_MAX } from '../data/dock.mjs';
import { WORD_GROUND } from '../data/hold-words.mjs';
import { ret_assign } from './station-old-ret.mjs';

const NAME_ROW = NAME_MAX + 1;
const CRATE_ID = /^x.+-(\d+)(?:c(\d+))?$/;
const encoder = new TextEncoder();

// Every number of dock_in back to its start (a record the adapter fills is first made empty).
export function station_in_clear(inn) {
  for (const key of Object.keys(inn)) {
    if (typeof inn[key] === 'number') inn[key] = 0;
    else inn[key].fill(0);
  }
}

const seconds = (ms) => (Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0);

// The crates of the Companion's Bay the Station took: the ones its own list of held crates or of accepted ones names.
function read_taken(doc, st, inn) {
  const gone = new Set();
  for (const c of Array.isArray(st.bayHeld) ? st.bayHeld : []) if (c) gone.add(c.id);
  for (const id of Array.isArray(st.accepted) ? st.accepted : []) gone.add(id);
  for (const c of Array.isArray(doc.bay) ? doc.bay : []) {
    const m = CRATE_ID.exec(c.id);
    if (!gone.has(c.id) || !m || inn.taken_n >= BAY) continue;
    inn.taken_num[inn.taken_n] = Number(m[1]);
    inn.taken_trip[inn.taken_n] = m[2] === undefined ? 0 : Number(m[2]);
    inn.taken_n += 1;
  }
}

function read_probe(st, inn) {
  const p = st.probe;
  if (!p || typeof p !== 'object') return;
  inn.probe_seq = p.seq | 0;
  inn.probe_tier = p.tier | 0;
  inn.probe_shield = p.shield | 0;
  inn.probe_smax = p.smax | 0;
}

function read_name(name, inn, at) {
  const bytes = encoder.encode(typeof name === 'string' ? name : '');
  const n = Math.min(bytes.length, NAME_MAX);
  for (let k = 0; k < n; k++) inn.mibi_name[at * NAME_ROW + k] = bytes[k];
}

function read_mibis(st, inn) {
  const list = Array.isArray(st.mibis) ? st.mibis : [];
  for (let i = 0; i < list.length && inn.mibi_n < MIBI_MAX; i++) {
    const m = list[i];
    if (!m || !Number.isInteger(m.id)) continue;
    const at = inn.mibi_n;
    inn.mibi_id[at] = m.id;
    inn.mibi_sp[at] = m.sp | 0;
    inn.mibi_born[at] = m.born | 0;
    inn.mibi_grow_at[at] = seconds(m.growAt);
    inn.mibi_since[at] = seconds(m.since);
    inn.mibi_since_floor[at] = m.sinceFloor ? 1 : 0;
    inn.mibi_released[at] = m.released ? 1 : 0;
    inn.mibi_bonded[at] = m.bonded ? 1 : 0;
    inn.mibi_from[at] = m.from ? m.from.n | 0 : 0;
    read_name(m.name, inn, at);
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
    const r = list[i];
    if (!r || !(r.seq > seen) || !Number.isInteger(r.id)) continue;
    if (r.op !== 'add' && r.op !== 'home') continue;
    inn.req_seq[inn.req_n] = r.seq;
    inn.req_op[inn.req_n] = r.op === 'add' ? REQ_ADD : REQ_HOME;
    inn.req_id[inn.req_n] = r.id;
    inn.req_n += 1;
  }
}

// The pods the Station returned to the wild that the Companion has not taken in (the ones whose ids the document's `retSeen` does not name), each with the number the adapter gave it (station-old-ret.mjs). The grounds
// are the old words; a pod whose place is not a number is sent as the place -1, which the Companion takes in and forgets, as the reference does.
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

// One returned pod of the Station as row `at` of dock_in. A ground the old words do not name is the meadow; a place that is no number is -1; a line's number that does not fit a u16 is no line.
function ret_row(inn, at, r, num) {
  const ground = WORD_GROUND.indexOf(r.g);
  inn.ret_seq[at] = num;
  inn.ret_sp[at] = r.sp | 0;
  inn.ret_ground[at] = ground < 0 ? 0 : ground;
  inn.ret_gs[at] = (r.gs | 0) >>> 0;
  inn.ret_dv[at] = r.dv | 0;
  inn.ret_cell[at] = typeof r.k === 'string' && /^\d+$/.test(r.k) ? Number(r.k) : -1;
  inn.ret_shed[at] = Number.isInteger(r.shed) && r.shed > 0 && r.shed <= 65535 ? r.shed : 0;
}

// dock_in from the stored document, or 0 when the document is not this Companion's or holds no Station's part of its world.
export function station_in_read(doc, id, inn) {
  station_in_clear(inn);
  if (!doc || typeof doc !== 'object' || doc.companionId !== id || typeof doc.wid !== 'string') return 0;
  const st = doc.st;
  if (!st || typeof st !== 'object' || st.wid !== doc.wid) return 0;
  inn.dock_n = (st.dockN | 0) & 0xffff;
  inn.docked = st.dock && st.dock.docked ? 1 : 0;
  inn.turn = st.turn | 0;
  read_taken(doc, st, inn);
  read_probe(st, inn);
  read_mibis(st, inn);
  read_known(st, inn);
  read_requests(doc, st, inn);
  read_returned(doc, st, inn);
  return 1;
}
