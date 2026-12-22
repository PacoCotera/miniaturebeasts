// The record as bytes and back: JSON text of the record's fields, versioned by `format`. A list that ends in the start values is
// written without them (the record has them again on the way in), so the text of a game with little in it is small. The reader checks
// the version and every field's kind, size and width and every count against its list, and never throws: a bad text comes back as a
// code and the caller keeps its game.
import {
  SAVE_FORMAT, SAVE_FORMAT_MIN, SAVE_OK, SAVE_ERR_BROKEN, SAVE_ERR_NEWER, SAVE_ERR_SIZE, SAVE_ERR_FIELD
} from '../../data/save-limits.mjs';
import { save_new } from './record.mjs';
import { migrate_up, migrate_lift } from './migrate.mjs';
import { bounds_fit, bounds_counts, bounds_codes } from './bounds.mjs';
import { SAVE_LAND } from '../../data/save-lands.mjs';

const PART_FORMAT_MIN = 51;   // the first format that keeps a part of the record as text of its own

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

// The text of the fields `keys` of the record, as the whole record writes them (a list at its start values is not written).
function pack_text(rec, keys, doc) {
  const start = save_new();
  for (const k of keys) {
    if (!is_list(start[k])) { doc[k] = rec[k]; continue; }
    const list = trimmed(rec[k], start[k]);
    if (list.length > 0) doc[k] = list;   // a list at its start values is not written: the reader has it
  }
  return JSON.stringify(doc);
}

export function codec_write(rec) {
  return pack_text(rec, Object.keys(save_new()), {});
}

// A part of the record as text: the fields `keys` by the same rules as the whole, and the format that wrote them. A land put away is
// kept so inside the one save text (store/save/lands.mjs).
export function codec_pack(rec, keys) {
  return pack_text(rec, keys, { format: SAVE_FORMAT });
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

// The text of a part as a document of a format this game keeps parts in, holding only the fields `keys`, or the code that says why not.
function part_parse(text, keys) {
  let doc = null;
  try { doc = JSON.parse(text); } catch (error) { doc = null; }
  if (doc === null || typeof doc !== 'object' || Array.isArray(doc) || !whole(doc.format)) return { err: SAVE_ERR_BROKEN, doc: null };
  if (doc.format > SAVE_FORMAT) return { err: SAVE_ERR_NEWER, doc: null };
  if (doc.format < PART_FORMAT_MIN) return { err: SAVE_ERR_BROKEN, doc: null };
  const allowed = new Set(keys);
  if (Object.keys(doc).some((key) => key !== 'format' && !allowed.has(key))) return { err: SAVE_ERR_FIELD, doc: null };
  return { err: SAVE_OK, doc };
}

// The text of a part into the fresh record `into`, every value checked as a whole record's are; the code.
function part_in(text, keys, into) {
  const parsed = part_parse(text, keys);
  if (parsed.err !== SAVE_OK) return parsed.err;
  for (const key of keys) {
    const err = field_in(into, parsed.doc, key);
    if (err !== SAVE_OK) return err;
  }
  if (!bounds_counts(into)) return SAVE_ERR_SIZE;
  return bounds_codes(into) ? SAVE_OK : SAVE_ERR_FIELD;
}

// A part of the record back from codec_pack's text, into `rec`: only the fields `keys`, which the text may hold some of (the rest are
// at their start values); '' is all of them at their start values. Every value is checked as a whole record's are, and nothing of `rec`
// changes unless all of them pass. Returns the code. The text's format is the least a land has been kept in (51): a later format that
// changes a land's field lifts the older texts here before this reads them.
export function codec_unpack(text, keys, rec) {
  const into = save_new();
  const err = text === '' ? SAVE_OK : part_in(text, keys, into);
  if (err !== SAVE_OK) return err;
  for (const key of keys) {
    if (is_list(rec[key])) for (let i = 0; i < rec[key].length; i++) rec[key][i] = into[key][i];
    else rec[key] = into[key];
  }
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
  // a land put away is read whole now, so a bad one is refused at the load, not at a crossing
  for (let row = 0; row < rec.land_n; row++) {
      const away = rec.land_away[row];
      if (away !== '' && codec_unpack(away, SAVE_LAND, save_new()) !== SAVE_OK) { out.err = SAVE_ERR_FIELD; return out; }
  }
  migrate_up(doc.format, rec, old);   // an older record is brought up one format at a time (store/save/migrate.mjs)
  out.record = rec;
  return out;
}
