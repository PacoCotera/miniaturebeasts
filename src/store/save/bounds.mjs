// What a record read from text may hold, beyond its kind: a list's value must fit the width of its own list (a Uint8 list takes 0 to 255)
// and a count must not be more than the list it counts; a code of a word table must be in the table. The codec refuses a text that breaks
// any (it never clamps: a count or a value
// out of range means the text is not one this game wrote, and cutting it would load a different game).
// A count is a scalar of the record and its list is another field; the pairs are written out here because the record's
// names carry no rule for them.
import { BOOK_LIES, FROM_WEST, LOG_NOTE_MAX } from '../../data/log.mjs';
import { DAY_PART_N } from '../../data/day.mjs';
import { HINT_STONES } from '../../data/diet.mjs';
import { ID_MAX } from '../../data/night.mjs';
import { LOOKS_SADDLE } from '../../data/her.mjs';
import { WORD_LAND_NAME } from '../../data/words.mjs';
import { MAP_CELLS, FRUIT_MAX, LANDS_MAX } from '../../data/save-limits.mjs';
import { FEAT_MAX, PLACE_MAX_W, PLACE_MAX_H } from '../../data/walk.mjs';
import { SP_N } from '../../data/species.mjs';
import { SWEEP_ALL, MARK_SHAPES } from '../../data/map.mjs';
import { TILE_KEY } from '../../data/creatures.mjs';
import { DUG_DONE } from '../../data/dug.mjs';
import { CASSETTE_SEALED, CASSETTE_MAX, CASSETTE_CRATE_MAX } from '../../data/cassette.mjs';
import { PARTNER_AWAY } from '../../data/partner.mjs';
import { MIBI_VIGOUR_MASK, MIBI_ELDER_BIT } from '../../data/dock.mjs';

const TRACKS_ALL = 2 ** SP_N - 1;   // one bit a kind number: the tracks read in a place, and the kinds seen in it
import {
  RANGE_N, GOT_COAT, GOT_FACE, GOT_PLACE, REC_NOTED, REC_KEPT, REC_SHARP_COAT, REC_SHARP_FACE, NOTED_SIGHT, CW_STATE, CW_CAME,
} from '../../data/habit.mjs';

const NOTES_ALL = (1 << RANGE_N) - 1;
const REC_ALL = GOT_COAT | GOT_FACE | GOT_PLACE | REC_NOTED | REC_KEPT | REC_SHARP_COAT | REC_SHARP_FACE;
const NOTED_ALL = (1 << (NOTED_SIGHT + 1)) - 1;

// [count field, the list it counts]
const COUNTS = [
  ['tile_count', 'tile_cell'], ['cr_count', 'cr_id'], ['bare_count', 'bare_cell'], ['known_count', 'known'],
  ['met_count', 'met'], ['found_count', 'found'], ['mibi_count', 'mibi_id'], ['carried_count', 'carried_id'],
  ['reach_count', 'reach'], ['lc_count', 'lc_cell'], ['fr_count', 'fr_cell'],
  ['hold_pod_n', 'hold_pod_how'], ['hold_sample_n', 'hold_sample_item'], ['held_n', 'held_kind'],
  ['named_count', 'named_id'], ['night_fed_count', 'night_fed_id'], ['bay_n', 'bay_num'],
  ['exp_met_count', 'exp_met'], ['refused_count', 'refused_seq'], ['trip_count', 'trip_num'],
  ['pend_count', 'pend_ret'], ['wx_kept_n', 'wx_kept'], ['pc_count', 'pc_cell'], ['pf_count', 'pf_cell'],
  ['fp_sk_count', 'fp_sk_cell'], ['mark_count', 'mark_cell'],
  ['tf_count', 'tf_cell'], ['wm_count', 'wm_cell'], ['sk_ps_count', 'sk_ps_cell'], ['ss_count', 'ss_cell'],
  ['dg_count', 'dg_cell'], ['book_n', 'book_kind'], ['night_read_n', 'night_read_id'], ['land_n', 'land_slot'],
];

// [list, the most a value of it may be, the count that bounds how many of its values are read (or 0: all of them)]: a code the game has
// no word for
// would index past its table, so a text that holds one is refused. Rows past their count are never read and so are not looked at.
const CODES = [
  ['land_slot', LANDS_MAX - 1, 'land_n'],
  ['hold_pod_atlas', LANDS_MAX - 1, 'hold_pod_n'], ['hold_sample_atlas', LANDS_MAX - 1, 'hold_sample_n'],
  ['pend_atlas', LANDS_MAX - 1, 'pend_count'], ['book_atlas', LANDS_MAX - 1, 'book_n'],
  ['bay_pod_atlas', LANDS_MAX - 1, 0], ['bay_sample_atlas', LANDS_MAX - 1, 0], ['land_walked', 1, 0],
  ['book_kind', BOOK_LIES, 'book_n'], ['book_part', DAY_PART_N - 1, 'book_n'], ['book_land', WORD_LAND_NAME.length - 1, 'book_n'],
  ['book_from', FROM_WEST, 'book_n'],
  ['her_part', DAY_PART_N - 1, 0], ['her_land', WORD_LAND_NAME.length - 1, 0], ['her_from', FROM_WEST, 0],
  ['book_when', Math.max(2 * DAY_PART_N, LOG_NOTE_MAX), 'book_n'], ['her_keep_k', HINT_STONES, 0],
  ['night_read_id', ID_MAX - 1, 'night_read_n'],
  ['pl_cr_hab_notes', NOTES_ALL, 0], ['lc_hab_notes', NOTES_ALL, 0], ['night_hab_rec', REC_ALL, 0], ['night_noted', NOTED_ALL, 0],
  ['night_calm_win', CW_STATE | CW_CAME, 0],
  ['looks', LOOKS_SADDLE, 0], ['bed_seen', 1, 0],
  ['fp_sk_cell', MAP_CELLS - 1, 'fp_sk_count'],
  ['dg_cell', MAP_CELLS - 1, 'dg_count'], ['dg_kind', DUG_DONE, 'dg_count'], ['dg_x', PLACE_MAX_W - 1, 'dg_count'],
  ['dg_y', PLACE_MAX_H - 1, 'dg_count'],
  ['mark_cell', MAP_CELLS - 1, 'mark_count'], ['mark_x', PLACE_MAX_W - 1, 'mark_count'],
  ['mark_y', PLACE_MAX_H - 1, 'mark_count'], ['mark_shape', MARK_SHAPES - 1, 'mark_count'],
  ['pl_pt_x', PLACE_MAX_W - 1, 0], ['pl_pt_y', PLACE_MAX_H - 1, 0], ['pl_pt_stay', PARTNER_AWAY, 0], ['pl_paid', 2, 0],
  ['cassette_state', CASSETTE_SEALED, 0], ['cassette_owner', ID_MAX - 1, 0], ['cassette_land', 255, 0],
  ['cassette_by', 191, 0], ['cassette_cell', MAP_CELLS - 1, 0],
  ['night_home', 255, 0], ['night_earned', 7, 0],
  ['bay_cass_n', CASSETTE_CRATE_MAX, 0], ['bay_cass', CASSETTE_MAX - 1, 0], ['rep_cass', CASSETTE_CRATE_MAX, 0],
  ['seen_cell', MAP_CELLS - 1, 0], ['keep_cell', MAP_CELLS - 1, 0], ['target_cell', MAP_CELLS - 1, 0], ['last_start', MAP_CELLS - 1, 0],
  ['target_who', ID_MAX - 1, 0], ['pl_tracks', TRACKS_ALL, 0], ['pl_signs', SWEEP_ALL, 0],['pl_kinds', TRACKS_ALL, 0],
  ['pl_taken', TRACKS_ALL, 0], ['mibi_vigour', MIBI_VIGOUR_MASK + MIBI_ELDER_BIT, 0],
  ['pl_fruit', FEAT_MAX + FRUIT_MAX, 0],
  ['seen_tile', PLACE_MAX_H * 256 - 1, 0], ['last_tile', PLACE_MAX_H * 256 - 1, 0], ['her_follow', ID_MAX - 1, 0], ['her_sharp', 32767, 0],
  ['lc_gone_tile', PLACE_MAX_H * TILE_KEY - 1, 'lc_count'],
  ['pl_cr_bold', 100, 0], ['lc_bold', 100, 0], ['pl_cr_ready', 1, 0], ['lc_ready', 1, 0], ['pl_cr_go', 1, 0], ['lc_go', 1, 0],
  ['pl_cr_wet', 1, 0], ['lc_wet', 1, 0], ['pl_cr_edge_in', 1, 0], ['lc_edge_in', 1, 0],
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
  const width = width_of(to);
  if (width === null) return true;
  for (let i = 0; i < from.length; i++) if (from[i] < width[0] || from[i] > width[1]) return false;
  return true;
}

// The lists that hold a number below zero only as -1 for "none" (a last sighting's cell and tile, a bolt's target tile, the day a place was
// last seen), or none at all (the turn of a reading of tracks): [list, the least a value of it may be].
const LEAST = [
  ['seen_cell', -1], ['keep_cell', -1], ['target_cell', -1], ['last_start', -1], ['target_who', -1], ['seen_tile', -1], ['last_tile', -1],
  ['her_follow', -1], ['lc_gone_tile', -1], ['cassette_cell', -1], ['cassette_owner', -1],
  ['pl_pt_x', -1], ['pl_pt_y', -1], ['pl_seen_day', -1], ['pl_tracks_turn', 0],
  ['land_opened', 0], ['land_played', 0],
];

// Is every code of the record one the game has a word for, and every cell of a last sighting a cell of the map or -1?
export function bounds_codes(rec) {
  for (const [list, most, count] of CODES) {
    const length = count === 0 ? rec[list].length : rec[count];
    for (let i = 0; i < length; i++) if (rec[list][i] > most) return false;
  }
  for (const [list, least] of LEAST) {
    for (let i = 0; i < rec[list].length; i++) if (rec[list][i] < least) return false;
  }
  return rec.exp_find >= -1 && rec.exp_find < SP_N;   // the kind Find a kind marks: one number, -1 for none, else a kind that exists
}

// Is every count of the record no more than the list it counts (and not below 0)?
export function bounds_counts(rec) {
  for (const [count, list] of COUNTS) if (rec[count] < 0 || rec[count] > rec[list].length) return false;
  return rec.land_n >= 1 && rec.land_now >= 0 && rec.land_now < rec.land_n;   // a game holds a land, and the land in play is one of them
}
