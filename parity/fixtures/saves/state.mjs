// The one game state every frozen save (parity/fixtures/saves/<format>.bin) holds, and the same state as a record of the format in force.
// It is plain data and imports nothing, because write-frozen.mjs runs it inside the tree of an old commit, whose modules are not today's.
//
// state_apply(rec, format, written) sets the state's fields on `rec`, a fresh record:
//  - written true: `rec` is a record of `format` (the fields and layout that format had); the writer of that commit turns it into bytes;
//  - written false: `rec` is a record of the format in force, built directly; what a migration step makes from an older record is set
//    here as the step's own comment says it comes out, so reading the old bytes has to arrive at this record.
// A field a format did not have is skipped by name, so one list serves every format.

// The values below are codes the data files hold today (src/data); state.test.mjs checks each against them.
export const CODES = {
  IDK_NIGHT: 1, IDK_LAID: 3, IDK_RETURNED: 4, HOW_SLAB: 1, HOW_NIGHT: 2, MSG_HAB_TELL: 63, HAB_N: 4, HAB_SLEEP: 1,
  ONCE_SHIELD: 1, ONCE_BANK: 2, ONCE_FRUIT: 9, ONCE_MET_FRUIT: 80, CR_PLACE_OLD: 12, CR_PLACE_NOW: 16,
};
const C = CODES;
const CELL = 9;                   // the place the state's creatures and pod lie in
const POD_ROW = 4;                // pods a place holds
const POD_CRATE = 3;              // pods a crate holds

// What a format added by generic fields is left out of the generic pass: counts (a count with no row behind it), and every field the
// explicit part below sets or a step reads.
const EXPLICIT = /(_n|_count)$|^pl_cr_|_pod_|^bay_|^held_|^rep_|^lc_gone|^found|^entered|^exp_no|^play_|^night_sleep_got|^night_read$|^mibi_|^sk_ps_|^sk_lost/;

function put(rec, key, value) {
  if (key in rec) rec[key] = value;
}

function put_at(rec, key, at, value) {
  if (key in rec) rec[key][at] = value;
}

function put_all(rec, key, values, from = 0) {
  if (key in rec) for (let i = 0; i < values.length; i++) rec[key][from + i] = values[i];
}

// Every field a format added (`added`, the names of the record of that format that the one before had not) gets a value, so the frozen
// record of each format holds something in each field that format made: 1 in a scalar, 1 in row 2 of a list.
export function state_generic(rec, added) {
  for (const key of added) {
    if (EXPLICIT.test(key) || !(key in rec)) continue;
    const list = rec[key];
    if (typeof list === 'number') rec[key] = 1;
    else if (typeof list[0] === 'number') list[Math.min(2, list.length - 1)] = 1;
  }
}

function state_scalars(rec) {
  put(rec, 'seed', 77);
  put(rec, 'began', 3);
  put(rec, 'turn', 5);
  put(rec, 'exp_n', 2);
  put(rec, 'tier', 2);
  put(rec, 'total_actions', 40);
  put(rec, 'shield', 1);
  put(rec, 'day_spent', 60);
  put(rec, 'exp_nights', 4);
  put(rec, 'cargo_d', 1);
  put(rec, 'rep_kind', 2);
  put(rec, 'rep_days', 3);
  put(rec, 'rep_sealed', 1);
}

function state_realm(rec) {
  put_all(rec, 'rev', [0, 1, 1]);
  put_all(rec, 'been', [0, 1]);
  put(rec, 'known_count', 2);
  put_all(rec, 'known', [1, 2]);
  put(rec, 'mibi_count', 1);
  put_at(rec, 'mibi_id', 0, 12);
  put_at(rec, 'mibi_sp', 0, 1);
  put_at(rec, 'mibi_born', 0, 2);
  put_at(rec, 'mibi_name', 0, 'Pip');
  put(rec, 'carried_count', 1);
  put_at(rec, 'carried_id', 0, 12);
  put(rec, 'named_count', 1);
  put_at(rec, 'named_id', 0, 94);
  put(rec, 'cr_count', 1);
  put_at(rec, 'cr_id', 0, 55);
  put_at(rec, 'cr_cell', 0, CELL);
  put_at(rec, 'cr_b', 0, 3);
  put(rec, 'lc_count', 1);
  put_at(rec, 'lc_cell', 0, CELL);
  put_at(rec, 'lc_id', 0, 56);
  put_at(rec, 'lc_x', 0, 4);
  put_at(rec, 'lc_y', 0, 5);
}

// Pods: two in the case (a slab's and a night pod of Loika 94), two in crate 1 (a slab's and Loika 93's), one in the place. A format 2
// record had no ids: the migration gives the pods that are not hers the next counts of the realm (7, 8 and 9 here), in this order.
function state_pods(rec, format, written) {
  put(rec, 'next_id', written && format === 2 ? 7 : 10);
  put(rec, 'hold_pod_n', 2);
  put_all(rec, 'hold_pod_how', [C.HOW_SLAB, C.HOW_NIGHT]);
  put_all(rec, 'hold_pod_loika', [-1, 94]);
  put_all(rec, 'hold_pod_day', [2, 2]);
  put_all(rec, 'hold_pod_ground', [3, 2]);
  put(rec, 'bay_n', 2);
  put_all(rec, 'bay_num', [1, 2]);
  put_at(rec, 'bay_pod_n', 1, 2);
  put_all(rec, 'bay_pod_how', [C.HOW_SLAB, C.HOW_NIGHT], POD_CRATE);
  put_all(rec, 'bay_pod_loika', [-1, 93], POD_CRATE);
  put_all(rec, 'bay_pod_ground', [1, 4], POD_CRATE);
  put_at(rec, 'pl_pod_n', CELL, 1);
  put_at(rec, 'pl_pod_loika', CELL * POD_ROW, -1);
  put_at(rec, 'pl_pod_ground', CELL * POD_ROW, 1);
  if (!(written && format === 2)) {
    put_all(rec, 'hold_pod_idk', [C.IDK_LAID, C.IDK_NIGHT]);
    put_all(rec, 'hold_pod_ida', [0, 94]);
    put_all(rec, 'hold_pod_idb', [7, 0]);
    put_all(rec, 'bay_pod_idk', [C.IDK_LAID, C.IDK_NIGHT], POD_CRATE);
    put_all(rec, 'bay_pod_ida', [0, 93], POD_CRATE);
    put_all(rec, 'bay_pod_idb', [8, 0], POD_CRATE);
    put_all(rec, 'bay_turn', [5, 5]);
    // the place's pod: a format 2 record had no id for it, so it comes out laid, with the third count
    const returned = format >= 3;
    put_at(rec, 'pl_pod_idk', CELL * POD_ROW, returned ? C.IDK_RETURNED : C.IDK_LAID);
    put_at(rec, 'pl_pod_idb', CELL * POD_ROW, returned ? 5 : 9);
  }
  // a pod's place word is its ground from format 5 on; a record before it has the step copy it
  if (!written || format >= 5) {
    put_all(rec, 'hold_pod_land', [3, 2]);
    put_all(rec, 'bay_pod_land', [1, 4], POD_CRATE);
  }
  // a returned pod is buried from format 10; before it the step buries it
  if (!written ? format >= 3 : format >= 10) put_at(rec, 'pl_pod_bur', CELL * POD_ROW, 1);
  // the card counts the pods of the crate it names (format 26's step, from format 25 on)
  if (!written || format >= 26) put(rec, 'rep_pods', 2);
}

// Two creatures in the place; the second is bolted (from format 6) and has a haunt. A record before format 18 held 12 creatures a place.
function state_creatures(rec, format, written) {
  const stride = written && format < 18 ? C.CR_PLACE_OLD : C.CR_PLACE_NOW;
  const at = CELL * stride + 1;
  put_at(rec, 'pl_cr_n', CELL, 2);
  put_at(rec, 'pl_cr_id', at, 55);
  put_at(rec, 'pl_cr_x', at, 4);
  put_at(rec, 'pl_cr_y', at, 5);
  if ('pl_cr_hs' in rec) rec.pl_cr_hs[at * (rec.pl_cr_hs.length / rec.pl_cr_id.length) + 2] = 7;
  if (format >= 6) {
    put_at(rec, 'pl_cr_gone', at, 1);
    put_at(rec, 'lc_gone', 0, 1);
  }
  // the bolt's key: made by the step of 14 to 15 from the clock (60 spent, 4 nights: the morning of night 4 is key 1)
  if (format >= 6 && (!written || format >= 15)) {
    put_at(rec, 'pl_cr_gone_key', at, 1);
    put_at(rec, 'lc_gone_key', 0, 1);
  }
  // the bold of a creature kept is the realm's list's (the step of 20 to 21)
  if (!written || format >= 21) put_at(rec, 'pl_cr_bold', at, 3);
}

// The once-flags, the fruit sign and the places entered: a text of 15 or less holds them as the reference's keys and a list of cells, the
// step of 15 to 16 makes codes and flags of them (the fruit sign spends two codes after the keys').
function state_flags(rec, format, written) {
  if (written && format < 16) {
    put(rec, 'found_count', 2);
    put_all(rec, 'found', ['shield', 'bank']);
    put(rec, 'play_told_fruit', 1);
    put(rec, 'entered_count', 2);
    put_all(rec, 'entered', [4, 5]);
    put(rec, 'exp_no', 3);
    return;
  }
  put(rec, 'found_count', 4);
  put_all(rec, 'found', [C.ONCE_SHIELD, C.ONCE_BANK, C.ONCE_FRUIT, C.ONCE_MET_FRUIT]);
  put_at(rec, 'pl_exp_in', 4, 1);
  put_at(rec, 'pl_exp_in', 5, 1);
  put(rec, 'exp_own_n', 3);
}

// Her sleep card and a line waiting for the next press: the card's learnt bits moved to her habit record at format 20, and a tell line's
// second number named no habit before format 23 (the step gives it the sleep habit); the reader drops a tell line waiting in a record
// older than format 46 (its first number changed meaning), so the direct build holds none for those.
function state_habits(rec, format, written) {
  if (written && format < 20) put_at(rec, 'night_sleep_got', 3, 5);
  else put_at(rec, 'night_hab_rec', 3 * C.HAB_N + C.HAB_SLEEP, 5);
  if (!('held_kind' in rec) || format < 14 || (!written && format < 46)) return;
  put(rec, 'held_n', 1);
  put_at(rec, 'held_kind', 0, C.MSG_HAB_TELL);
  put_at(rec, 'held_a', 0, 2);
  put_at(rec, 'held_b', 0, written && format < 23 ? 0 : C.HAB_SLEEP);
}

// The fields each format added to the record before it, by the format's number (read off the record of that format's own commit): the generic
// pass gives each a value. Counts, and every field the explicit part sets, are left out.
const ADDED = {
  3: ['exp_met', 'hold_sample_id'],
  4: ['dock_seated', 'dock_seen', 'refused_seq', 'refused_id', 'refused_why', 'trip_num', 'trip_partner', 'trip_places', 'trip_storm', 'trip_carried'],
  5: ['ret_seen', 'pend_ret', 'pend_sp', 'pend_ground', 'pend_gs', 'pend_cell', 'pend_shed'],
  6: ['lc_st', 'lc_t', 'lc_hide', 'lc_face', 'lc_live', 'pl_live'],
  7: ['wx_d', 'wx_band_on', 'wx_band_dir', 'wx_band_t', 'wx_bank_on', 'wx_bank_at', 'wx_marks', 'wx_trip', 'wx_had', 'wx_anchor'],
  8: ['fr_next'],
  9: ['pc_cell', 'pc_kind', 'pc_ch', 'pc_wt', 'pc_ws', 'pc_wseen', 'pc_full', 'pc_at', 'pc_took', 'pc_read', 'pf_cell', 'pf_x', 'pf_y', 'pf_born', 'tf_cell', 'tf_id', 'tf_x', 'tf_y', 'wm_cell', 'wm_id'],
  10: [],
  11: ['wx_kept'],
  12: ['sk_stray_on', 'sk_stray_at', 'sk_stray_scope', 'sk_stray_cell', 'sk_stray_x', 'sk_stray_y', 'sk_ms_on', 'sk_ms_cell', 'sk_ms_at', 'sk_pass', 'sk_hit_at', 'sk_hits', 'ss_cell'],
  13: ['sk_dark', 'sk_dark_pods', 'sk_dark_e', 'sk_dark_d', 'sk_dark_s', 'sk_skull'],
  14: ['lc_hs_at', 'lc_hab', 'lc_hab_tell', 'night_sleep'],
  15: ['lc_ease', 'lc_quiet', 'lc_crowd'],
  16: ['pl_calls', 'pl_exp_in', 'pl_last_in'],
  17: ['book_kind', 'book_day', 'book_turn', 'book_part', 'book_land', 'book_from', 'book_who', 'her_day', 'her_turn', 'her_part', 'her_land', 'her_from', 'seen_cell', 'seen_turn'],
  18: [],
  19: ['book_when', 'her_keep_x', 'her_keep_y', 'her_keep_k'],
  20: ['lc_hab_notes', 'night_hab_rec', 'night_noted', 'night_read_id', 'night_read_x', 'night_read_y'],
  21: ['lc_bold', 'lc_ready', 'lc_go', 'lc_fl', 'lc_fid', 'lc_wet', 'lc_visit_id', 'lc_visit_until', 'lc_edge_in'],
  22: ['seen_tile', 'pl_tracks', 'pl_tracks_turn', 'pl_seen_day', 'pl_fruit', 'trod_rows'],
  23: ['night_shake'],
  24: ['night_calm_win', 'lc_visitor'],
  25: [],
  26: [],
  27: ['target_cell'],
  28: ['target_who'],
  29: ['wx_trail'],
  30: ['keep_cell', 'pl_kinds'],
  31: ['night_calmed'],
  32: ['dock_broken'],
  33: ['wx_last_storm'],
  34: ['pl_rain_on'],
  35: ['fp_ch', 'fp_cup'],
  36: ['last_tile', 'her_follow'],
  37: ['looks'],
  38: ['pl_signs'],
  39: ['bed_seen'],
  40: ['fp_sk_count', 'fp_sk_cell', 'fp_sk_born', 'fp_sk_draw'],
  41: ['pl_cr_bt'],
  42: ['mark_count', 'mark_cell', 'mark_x', 'mark_y', 'mark_shape'],
  43: ['last_start'],
  44: ['cassette_state', 'cassette_cell', 'cassette_x', 'cassette_y'],
  45: ['her_sharp'],
  46: [],
  47: ['pl_pt_x', 'pl_pt_y', 'pl_pt_stay'],
  48: [],
  49: [],
  50: [],   // the list of open lands starts at the Meadows, as the record of 49 held it
  51: [],   // every land slot is the Meadows' (the start value), no land away
  52: ['dg_count', 'dg_cell', 'dg_kind', 'dg_x', 'dg_y'],   // nothing left by a Rupar
  53: [],   // nobody has settled: the quiet counts, the places' settle moments and the acts start at 0
  54: [],   // the day is 1800 light: no new field
  55: ['mibi_vigour'],   // none handed over: full vigour, no elder
  56: ['pl_paid'],   // no landmark has paid yet
  57: ['trip_days', 'trip_walked'],   // no trip has days or places yet
  58: ['exp_habits', 'exp_lm', 'trip_habits', 'trip_lm'],   // nothing noted or found yet
  59: ['exp_out_day'],   // the set-out day is not known: -1
  60: ['cassette_owner', 'cassette_land', 'cassette_spot'],   // no owner (-1), every cassette in the Meadows, spot 0
  61: ['bay_cass_n', 'bay_cass', 'rep_cass'],   // no cassette sealed in a crate or the report
  62: ['night_home'],   // no Loika's pod is marked home
  63: ['exp_find'],   // no kind is marked on the Map: -1
  64: ['night_earned'],   // he did nothing with any named one yet: 0
};

export function state_apply(rec, format, written) {
  state_scalars(rec);
  state_realm(rec);
  state_pods(rec, format, written);
  state_creatures(rec, format, written);
  state_flags(rec, format, written);
  if (format >= 14) state_habits(rec, format, written);
  for (let at = 3; at <= format; at++) state_generic(rec, ADDED[at]);
  // format 36 made the sighting's tile apart from the map's mark: a record before it reads with the mark's tile as the sighting's (the
  // record of an old tree, which write-frozen.mjs fills, has no such list)
  if (format < 36 && rec.last_tile !== undefined) rec.last_tile.set(rec.seen_tile);
}
