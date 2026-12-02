// The record as bytes and back: JSON text of the record's fields, versioned by `format`. A list that ends in the start values is written without them (the record has them again on the way in),
// so the text of a game with little in it is small. The reader checks the version and every field's kind and size, and never throws: a bad text comes back as a code and the caller keeps its game.
import { SAVE_FORMAT, SAVE_FORMAT_MIN, SAVE_OK, SAVE_ERR_BROKEN, SAVE_ERR_NEWER, SAVE_ERR_SIZE, SAVE_ERR_FIELD } from '../../data/save-limits.mjs';
import { save_new } from './record.mjs';
import { migrate_2_to_3, migrate_3_to_4, migrate_4_to_5, migrate_5_to_6, migrate_6_to_7, migrate_7_to_8, migrate_8_to_9 } from './migrate.mjs';

function is_list(v) {
  return Array.isArray(v) || ArrayBuffer.isView(v);
}

// The list without the run of start values at its end.
function trimmed(list, start) {
  let n = list.length;
  while (n > 0 && list[n - 1] === start[n - 1]) n -= 1;
  const out = new Array(n);
  for (let i = 0; i < n; i++) out[i] = list[i];
  return out;
}

export function codec_write(rec) {
  const start = save_new();
  const doc = {};
  for (const k of Object.keys(start)) {
    if (!is_list(start[k])) { doc[k] = rec[k]; continue; }
    const list = trimmed(rec[k], start[k]);
    if (list.length > 0) doc[k] = list;   // a list at its start values is not written: the reader has it
  }
  return JSON.stringify(doc);
}

function whole(v) {
  return typeof v === 'number' && Number.isInteger(v);
}

// The list into the record's own list: whole numbers (or text, for a list of names) no more than it has room for.
function list_in(to, from) {
  if (!Array.isArray(from)) return SAVE_ERR_FIELD;
  if (from.length > to.length) return SAVE_ERR_SIZE;
  const text = typeof to[0] === 'string';
  const doubles = to instanceof Float64Array;   // a list the record holds as doubles takes any finite number, not only a whole one
  for (let i = 0; i < from.length; i++) {
    if (text ? typeof from[i] !== 'string' : doubles ? !(typeof from[i] === 'number' && Number.isFinite(from[i])) : !whole(from[i])) return SAVE_ERR_FIELD;
    to[i] = from[i];
  }
  return SAVE_OK;
}

// text: what codec_write made. Returns { err, record }.
export function codec_read(text) {
  const out = { err: SAVE_OK, record: null };
  let doc = null;
  try { doc = JSON.parse(text); } catch (e) { doc = null; }
  if (doc === null || typeof doc !== 'object' || Array.isArray(doc)) { out.err = SAVE_ERR_BROKEN; return out; }
  if (!whole(doc.format)) { out.err = SAVE_ERR_BROKEN; return out; }
  if (doc.format > SAVE_FORMAT) { out.err = SAVE_ERR_NEWER; return out; }
  if (doc.format < SAVE_FORMAT_MIN) { out.err = SAVE_ERR_BROKEN; return out; }
  const rec = save_new();
  for (const k of Object.keys(rec)) {
    if (doc[k] === undefined) continue;
    if (is_list(rec[k])) {
      const err = list_in(rec[k], doc[k]);
      if (err !== SAVE_OK) { out.err = err; return out; }
    } else if (whole(doc[k]) && whole(rec[k])) rec[k] = doc[k];
    else { out.err = SAVE_ERR_FIELD; return out; }
  }
  if (doc.format < 3) migrate_2_to_3(rec);   // a format 2 record's pods get their ids
  if (doc.format < 4) migrate_3_to_4(rec);   // the dock's part starts at its start values
  if (doc.format < 5) migrate_4_to_5(rec);   // a pod's part of day starts unknown and its place is its ground
  if (doc.format < 6) migrate_5_to_6(rec);   // a place's creatures start idle, none hidden or gone, and no place is kept as made from a save's list
  if (doc.format < 7) migrate_6_to_7(rec);   // the weather starts with no band, no bank, nothing marked and no anchor
  if (doc.format < 8) migrate_7_to_8(rec);   // a place's next fruit id starts at 0: it goes on after the largest it holds
  if (doc.format < SAVE_FORMAT) migrate_8_to_9(rec);   // no stone, cup or mark has a state, no fresh mark, tuft or warm stone is kept
  out.record = rec;
  return out;
}
