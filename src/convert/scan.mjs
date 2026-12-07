// The converter's account of what it did not carry: a plain record { list, err } the converter fills as it reads, and the helpers that
// read a field as a whole number of a fixed range. A dropped entry is { field, count, step, why, listed }: the old save's field path, how
// many values it held (a list's length, an object's keys, 1 for a value, 0 for an empty one), the plan step that will carry it (0:
// dropped on purpose), the reason, and whether dropped.mjs names the field. Nothing here throws; a field of the wrong kind sets `err` and
// the converter gives up with it.
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_ERR_SIZE } from '../data/save-limits.mjs';
import { dropped_row } from './dropped.mjs';

// The ranges a field is read in, by the number type of the record that holds it. BIG is a count the old save kept as a double.
export const U32 = 4294967295;
export const I16_MIN = -32768;
export const I16_MAX = 32767;
export const I32_MIN = -2147483648;
export const I32_MAX = 2147483647;
export const BIG = Number.MAX_SAFE_INTEGER;

export function scan_new() {
  return { list: [], err: SAVE_OK };
}

// The first failure is the one reported.
export function scan_fail(sc, code) {
  if (sc.err === SAVE_OK) sc.err = code;
}

// The old save has nothing in the field: the key is missing, or it wrote null.
export function is_absent(value) {
  return value === undefined || value === null;
}

// An object of the old save that is not a list: JSON's { }.
export function is_record(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// A field that holds a record or nothing (the old save writes null for none): the record, or null when there is none to carry. A value
// of any other kind is a field error, and null comes back for it too.
export function scan_record(sc, value) {
  if (is_absent(value)) return null;
  if (is_record(value)) return value;
  scan_fail(sc, SAVE_ERR_FIELD);
  return null;
}

// A field that holds a list or nothing: the list, or null when there is none to carry. A value of any other kind is a field error,
// and null comes back for it too.
export function scan_list(sc, value) {
  if (is_absent(value)) return null;
  if (Array.isArray(value)) return value;
  scan_fail(sc, SAVE_ERR_FIELD);
  return null;
}

// A place in a table of `count` rows as the old save names it, a whole number or the digits of one (an object's key is a string): the
// number, or -1 when the value names no row. The cells of the map and the ids of the named creatures are both read by it.
export function scan_index(value, count) {
  const number = typeof value === 'string' && /^[0-9]+$/.test(value) ? +value : value;
  return Number.isInteger(number) && number >= 0 && number < count ? number : -1;
}

// A number the old save wrote as a percent over 100 (two decimals at most, like a creature's b): whole hundredths, lo to hi. Anything
// finer is an error, never rounded.
export function scan_hundredths(sc, value, lo, hi, dflt) {
  if (is_absent(value)) return dflt;
  const hundredths = typeof value === 'number' ? Math.round(value * 100) : NaN;
  if (Number.isFinite(hundredths) && Math.abs(value * 100 - hundredths) < 1e-6 && hundredths >= lo && hundredths <= hi) return hundredths;
  scan_fail(sc, SAVE_ERR_FIELD);
  return dflt;
}

// A whole number of the field, in [lo, hi]. An absent field takes dflt; any other value that is not a whole number in range is
// an error, and dflt comes back.
export function scan_int(sc, value, lo, hi, dflt) {
  if (is_absent(value)) return dflt;
  if (typeof value === 'number' && Number.isInteger(value) && value >= lo && value <= hi) return value;
  scan_fail(sc, SAVE_ERR_FIELD);
  return dflt;
}

// A list that must fit its record's array: its length, or 0 with SAVE_ERR_SIZE when it is longer than max (a list is never cut) and
// SAVE_ERR_FIELD when it is not a list.
export function scan_len(sc, list, max) {
  if (!Array.isArray(list)) { scan_fail(sc, SAVE_ERR_FIELD); return 0; }
  if (list.length > max) { scan_fail(sc, SAVE_ERR_SIZE); return 0; }
  return list.length;
}

function count_of(value) {
  if (Array.isArray(value)) return value.length;
  if (is_record(value)) return Object.keys(value).length;
  return is_absent(value) ? 0 : 1;
}

// Adds count to the field's entry (one entry a field path).
export function scan_add(sc, field, count) {
  const row = dropped_row(field);
  for (let i = 0; i < sc.list.length; i++) if (sc.list[i].field === field) { sc.list[i].count += count; return; }
  sc.list.push({ field: field, count: count, step: row ? row[1] : -1, why: row ? row[2] : '', listed: row ? 1 : 0 });
}

// Every key of obj that is not in `taken` is dropped; prefix is the path of obj ('' for the top level).
export function scan_keys(sc, prefix, obj, taken) {
  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++)
    if (!taken.includes(keys[i])) scan_add(sc, prefix ? prefix + '.' + keys[i] : keys[i], count_of(obj[keys[i]]));
}

// The same over a list of objects: a key's count is the number of entries that hold it (their own counts added).
export function scan_elems(sc, prefix, list, taken) {
  for (let i = 0; i < list.length; i++) if (list[i] !== null && typeof list[i] === 'object') scan_keys(sc, prefix, list[i], taken);
}
