// The converter's account of what it did not carry: a plain record { list, err } the converter fills as it reads, and the helpers that read a field as a whole number of a fixed range.
// A dropped entry is { field, count, step, why, listed }: the old save's field path, how many values it held (a list's length, an object's keys, 1 for a value, 0 for an empty one), the plan step
// that will carry it (0: dropped on purpose), the reason, and whether dropped.mjs names the field. Nothing here throws; a field of the wrong kind sets `err` and the converter gives up with it.
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_ERR_SIZE } from '../../data/save-limits.mjs';
import { dropped_row } from './dropped.mjs';

export function scan_new() {
  return { list: [], err: SAVE_OK };
}

// The first failure is the one reported.
export function scan_fail(sc, code) {
  if (sc.err === SAVE_OK) sc.err = code;
}

// A number the old save wrote as a percent over 100 (two decimals at most, like a creature's b): whole hundredths, lo to hi. Anything finer is an error, never rounded.
export function scan_hundredths(sc, v, lo, hi, dflt) {
  if (v === undefined || v === null) return dflt;
  const h = typeof v === 'number' ? Math.round(v * 100) : NaN;
  if (Number.isFinite(h) && Math.abs(v * 100 - h) < 1e-6 && h >= lo && h <= hi) return h;
  scan_fail(sc, SAVE_ERR_FIELD);
  return dflt;
}

// A whole number of the field, in [lo, hi]. An absent field takes dflt; any other value that is not a whole number in range is an error, and dflt comes back.
export function scan_int(sc, v, lo, hi, dflt) {
  if (v === undefined || v === null) return dflt;
  if (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi) return v;
  scan_fail(sc, SAVE_ERR_FIELD);
  return dflt;
}

// A list that must fit its record's array: its length, or 0 with SAVE_ERR_SIZE when it is longer than max (a list is never cut) and SAVE_ERR_FIELD when it is not a list.
export function scan_len(sc, list, max) {
  if (!Array.isArray(list)) { scan_fail(sc, SAVE_ERR_FIELD); return 0; }
  if (list.length > max) { scan_fail(sc, SAVE_ERR_SIZE); return 0; }
  return list.length;
}

function count_of(v) {
  if (Array.isArray(v)) return v.length;
  if (v !== null && typeof v === 'object') return Object.keys(v).length;
  return v === null || v === undefined ? 0 : 1;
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
  for (let i = 0; i < keys.length; i++) if (!taken.includes(keys[i])) scan_add(sc, prefix ? prefix + '.' + keys[i] : keys[i], count_of(obj[keys[i]]));
}

// The same over a list of objects: a key's count is the number of entries that hold it (their own counts added).
export function scan_elems(sc, prefix, list, taken) {
  for (let i = 0; i < list.length; i++) if (list[i] !== null && typeof list[i] === 'object') scan_keys(sc, prefix, list[i], taken);
}

// The same over an object whose values are objects (keyed by cell or id).
export function scan_group(sc, prefix, group, taken) {
  scan_elems(sc, prefix, Object.values(group), taken);
}
