// What a record read from text may hold, beyond its kind: a list's value must fit the width of its own list (a Uint8 list takes 0 to 255)
// and a count must not be more than the list it counts. The codec refuses a text that breaks either (it never clamps: a count or a value
// out of range means the text is not one this game wrote, and cutting it would load a different game).
// A count is a scalar of the record and its list is another field; the pairs are written out here because the record's names carry no
// rule for them.

// [count field, the list it counts]
const COUNTS = [
  ['tile_count', 'tile_cell'], ['cr_count', 'cr_id'], ['bare_count', 'bare_cell'], ['known_count', 'known'],
  ['met_count', 'met'], ['found_count', 'found'], ['mibi_count', 'mibi_id'], ['carried_count', 'carried_id'],
  ['reach_count', 'reach'], ['entered_count', 'entered'], ['lc_count', 'lc_cell'], ['fr_count', 'fr_cell'],
  ['hold_pod_n', 'hold_pod_how'], ['hold_sample_n', 'hold_sample_item'], ['held_n', 'held_kind'],
  ['named_count', 'named_id'], ['night_fed_count', 'night_fed_id'], ['bay_n', 'bay_num'],
  ['exp_met_count', 'exp_met'], ['refused_count', 'refused_seq'], ['trip_count', 'trip_num'],
  ['pend_count', 'pend_ret'], ['wx_kept_n', 'wx_kept'], ['pc_count', 'pc_cell'], ['pf_count', 'pf_cell'],
  ['tf_count', 'tf_cell'], ['wm_count', 'wm_cell'], ['sk_ps_count', 'sk_ps_cell'], ['ss_count', 'ss_cell'],
];

// The smallest and largest value the list holds; a list of doubles or of text has no width to check.
function width_of(list) {
  if (list instanceof Uint8Array) return [0, 0xff];
  if (list instanceof Uint16Array) return [0, 0xffff];
  if (list instanceof Uint32Array) return [0, 0xffffffff];
  if (list instanceof Int16Array) return [-0x8000, 0x7fff];
  if (list instanceof Int32Array) return [-0x80000000, 0x7fffffff];
  return null;
}

// Does every value of `from` (a whole-number list read from the text) fit the record's list `to`?
export function bounds_fit(to, from) {
  const w = width_of(to);
  if (w === null) return true;
  for (let i = 0; i < from.length; i++) if (from[i] < w[0] || from[i] > w[1]) return false;
  return true;
}

// Is every count of the record no more than the list it counts (and not below 0)?
export function bounds_counts(rec) {
  for (const [count, list] of COUNTS) if (rec[count] < 0 || rec[count] > rec[list].length) return false;
  return true;
}
