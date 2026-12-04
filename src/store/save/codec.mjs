// The record as bytes and back: JSON text of the record's fields, versioned by `format`. A list that ends in the start values is written
// without them (the record has them again on the way in), so the text of a game with little in it is small. The reader checks the version
// and every field's kind, size and width and every count against its list, and never throws: a bad text comes back as a code and the caller
// keeps its game.
import {
  SAVE_FORMAT, SAVE_FORMAT_MIN, SAVE_OK, SAVE_ERR_BROKEN, SAVE_ERR_NEWER, SAVE_ERR_SIZE, SAVE_ERR_FIELD
} from '../../data/save-limits.mjs';
import { save_new } from './record.mjs';
import { migrate_up, migrate_lift } from './migrate.mjs';
import { bounds_fit, bounds_counts, bounds_codes } from './bounds.mjs';

function is_list(value) {
  return Array.isArray(value) || ArrayBuffer.isView(value);
}

// The list without the run of start values at its end.
function trimmed(list, start) {
  let length = list.length;
  while (length > 0 && list[length - 1] === start[length - 1]) length -= 1;
  const out = new Array(length);
  for (let i = 0; i < length; i++) out[i] = list[i];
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

function whole(value) {
  return typeof value === 'number' && Number.isInteger(value);
}

// Is every value of `from` of the kind the record's list `to` holds: text, finite numbers (a list of doubles), or whole numbers that
// fit the list's width (a typed list would wrap one that does not: 300 in a byte list reads as 44)?
function list_ok(to, from) {
  if (typeof to[0] === 'string') return from.every((value) => typeof value === 'string');
  if (to instanceof Float64Array) return from.every((value) => typeof value === 'number' && Number.isFinite(value));
  return from.every(whole) && bounds_fit(to, from);
}

// The list into the record's own list, no more than it has room for.
function list_in(to, from) {
  if (!Array.isArray(from)) return SAVE_ERR_FIELD;
  if (from.length > to.length) return SAVE_ERR_SIZE;
  if (!list_ok(to, from)) return SAVE_ERR_FIELD;
  for (let i = 0; i < from.length; i++) to[i] = from[i];
  return SAVE_OK;
}

// The text as a document of a format this game reads, or the code that says why not. Returns { err, doc }.
function doc_parse(text) {
  let doc = null;
  try { doc = JSON.parse(text); } catch (error) { doc = null; }
  if (doc === null || typeof doc !== 'object' || Array.isArray(doc) || !whole(doc.format)) return { err: SAVE_ERR_BROKEN, doc: null };
  if (doc.format > SAVE_FORMAT) return { err: SAVE_ERR_NEWER, doc: null };
  if (doc.format < SAVE_FORMAT_MIN) return { err: SAVE_ERR_BROKEN, doc: null };
  return { err: SAVE_OK, doc };
}

// One field of the document into the record's own: a list through list_in, a number if both are whole.
function field_in(rec, doc, key) {
  if (doc[key] === undefined) return SAVE_OK;
  if (is_list(rec[key])) return list_in(rec[key], doc[key]);
  if (!whole(doc[key]) || !whole(rec[key])) return SAVE_ERR_FIELD;
  rec[key] = doc[key];
  return SAVE_OK;
}

// text: what codec_write made. Returns { err, record }.
export function codec_read(text) {
  const out = { err: SAVE_OK, record: null };
  const parsed = doc_parse(text);
  if (parsed.err !== SAVE_OK) { out.err = parsed.err; return out; }
  const doc = parsed.doc;
  const old = {};
  const lifted = migrate_lift(doc, old);
  if (lifted !== SAVE_OK) { out.err = lifted; return out; }
  const rec = save_new();
  for (const key of Object.keys(rec)) {
    const err = field_in(rec, doc, key);
    if (err !== SAVE_OK) { out.err = err; return out; }
  }
  if (!bounds_counts(rec)) { out.err = SAVE_ERR_SIZE; return out; }   // before the migration: its loops run to these counts
  if (!bounds_codes(rec)) { out.err = SAVE_ERR_FIELD; return out; }   // a code the game has no word for would index past its table
  migrate_up(doc.format, rec, old);   // an older record is brought up one format at a time (store/save/migrate.mjs)
  out.record = rec;
  return out;
}
