// Whose each field of the save is: the realm's, the land's, or it crosses with him. From the table of lands-save-table-2 (every field of
// save_new() in exactly one list; data/save-lands.test.mjs holds it), with the fields of format 51 put by the same reading.
//   realm:   stays in the record whatever land is in play; no set-out and no end makes it new.
//   crosses: stays in the record too; the expedition's (a set-out or an end makes it new). Not swapped.
//   land:    put away with the land he leaves and brought in with the land he enters (store/save/lands.mjs). Three kinds:
//     keeps: the land's own for good.
//     day:   the day's: the turn makes it new for the land in play only, so a land brought in after a night is made new then.
//     exp:   the expedition's, kept with its land: a set-out makes it new for the land in play only, so a land brought in that was not
//            walked on this expedition is made new then (land_new_exp in store/save/lands.mjs says to what).
// A field a later format adds goes in exactly one of these lists in the same commit (the test refuses the commit that does not).

// The realm's, and the list of open lands itself.
export const SAVE_REALM = [
  'format', 'seed', 'began', 'turn', 'exp_n', 'tier', 'deep_read', 'total_actions', 'next_id', 'realm_rev', 'biome_v', 'shield',
  'dock_broken', 'walk_turn', 'probe_seen', 'carry_seen', 'lead_id', 'region_gen', 'land_n', 'land_slot', 'land_opened',
  'land_played', 'land_now', 'day_spent', 'day_camps', 'known_count', 'known', 'met_count', 'met', 'found_count', 'found',
  'mibi_count', 'mibi_id', 'mibi_sp', 'mibi_born', 'mibi_bonded', 'mibi_name', 'carried_count', 'carried_id', 'exp_nights', 'play_on',
  'play_presses', 'play_moves', 'play_calls', 'play_crossings', 'play_moments', 'play_pages', 'rep_kind', 'rep_n', 'rep_days',
  'rep_places', 'rep_tier', 'rep_data', 'rep_acts', 'rep_sealed', 'rep_pods', 'bay_n', 'bay_num', 'bay_mat', 'bay_explored', 'bay_of',
  'rep_cass', 'bay_cass_n', 'bay_cass',
  'bay_pod_n', 'bay_pod_ground', 'bay_pod_how', 'bay_pod_day', 'bay_pod_loika', 'bay_sample_n', 'bay_sample_item', 'bay_sample_from',
  'bay_trip', 'bay_turn', 'bay_pod_bx', 'bay_pod_by', 'bay_pod_sp', 'bay_pod_idk', 'bay_pod_ida', 'bay_pod_idb', 'bay_pod_gs',
  'bay_pod_cell', 'bay_pod_name', 'bay_pod_part', 'bay_pod_land', 'bay_sample_id', 'bay_met_n', 'bay_met', 'bay_ev_n', 'bay_ev_kind',
  'bay_ev_place', 'bay_ev_who', 'bay_ev_amt', 'dock_seated', 'dock_seen', 'mibi_grow_at', 'mibi_since', 'mibi_vigour',
  'mibi_from', 'mibi_released', 'refused_count', 'refused_seq', 'refused_id', 'refused_why', 'trip_count', 'trip_num', 'trip_partner',
  'trip_places', 'trip_storm', 'trip_days', 'trip_walked', 'trip_habits', 'trip_lm', 'trip_carried_n', 'trip_carried', 'ret_seen',
  'pend_count', 'pend_ret', 'pend_sp', 'pend_ground',
  'pend_gs', 'pend_cell', 'pend_shed', 'book_n', 'book_kind', 'book_day', 'book_turn', 'book_part', 'book_land', 'book_from',
  'book_who', 'book_when', 'her_sharp', 'cassette_state', 'cassette_owner', 'cassette_land', 'cassette_by',
  'cassette_cell', 'cassette_x', 'cassette_y', 'land_walked', 'land_places',
  'land_grounds', 'land_exp', 'land_away', 'bay_pod_atlas', 'bay_sample_atlas', 'bay_sample_name', 'bay_sample_sp', 'pend_atlas',
  'book_atlas', 'book_name',
];
// Crosses with him.
export const SAVE_CROSSES = [
  'exp_on', 'afoot', 'exp_own_n', 'exp_cell', 'exp_x', 'exp_y', 'exp_facing', 'exp_range', 'exp_hold', 'exp_carry', 'exp_actions',
  'exp_shield', 'exp_smax', 'cargo_d', 'cargo_e', 'cargo_s', 'play_phase', 'play_cursor', 'play_last_dir', 'hold_pod_n',
  'hold_pod_ground', 'hold_pod_how', 'hold_pod_day', 'hold_sample_n', 'hold_sample_item', 'hold_sample_from', 'held_n', 'held_kind',
  'held_a', 'held_b', 'held_pri', 'held_age', 'night_confirm', 'hold_pod_loika', 'hold_pod_bx', 'hold_pod_by', 'exp_met_count',
  'exp_met', 'exp_habits', 'exp_lm', 'exp_out_day', 'exp_find',
  'hold_pod_sp', 'hold_pod_idk', 'hold_pod_ida', 'hold_pod_idb', 'hold_pod_gs', 'hold_pod_cell', 'hold_pod_name',
  'hold_pod_part', 'hold_pod_land', 'hold_sample_id', 'wx_d', 'wx_band_on', 'wx_band_dir', 'wx_band_t', 'wx_bank_on', 'wx_bank_at',
  'wx_trip', 'wx_had', 'sk_stray_on', 'sk_stray_at', 'sk_stray_scope', 'sk_stray_cell', 'sk_stray_x', 'sk_stray_y', 'sk_pass',
  'sk_hit_at', 'sk_hits', 'sk_dark', 'sk_dark_pods', 'sk_dark_e', 'sk_dark_d', 'sk_dark_s', 'hold_pod_bur', 'hold_pod_atlas',
  'hold_sample_atlas', 'hold_sample_name', 'hold_sample_sp',
];
// The land's own for good.
export const SAVE_LAND_KEEPS = [
  'rev', 'been', 'into', 'walked', 'tile_count', 'tile_cell', 'tile_h', 'tile_rows', 'pl_pt_x', 'pl_pt_y', 'pl_pt_stay',
  'pl_paid', 'cr_count',
  'cr_id', 'cr_sp', 'cr_cell', 'cr_b', 'cr_s', 'cr_cv', 'cr_young', 'bare_count', 'bare_cell', 'bare_kind', 'bare_n', 'lc_count',
  'lc_cell', 'lc_id', 'lc_sp', 'lc_x', 'lc_y', 'lc_st', 'lc_t', 'lc_hide', 'lc_face', 'lc_gone', 'lc_live', 'fr_count', 'fr_cell',
  'fr_id', 'fr_x', 'fr_y', 'fr_put', 'fr_next', 'named_count', 'named_id', 'night_eat', 'night_woke', 'night_home', 'night_earned',
  'pl_turned', 'pl_made',
  'pl_cr_n', 'pl_cr_id', 'pl_cr_sp', 'pl_cr_x', 'pl_cr_y', 'pl_cr_px', 'pl_cr_py', 'pl_cr_face', 'pl_cr_held', 'pl_cr_go_part',
  'pl_cr_go_tile', 'pl_cr_wary', 'pl_cr_drive', 'pl_cr_late', 'pl_live', 'pl_cr_st', 'pl_cr_t', 'pl_cr_hide', 'pl_cr_gone',
  'pl_cr_hs', 'pl_slab_moved', 'pl_slab_x', 'pl_slab_y', 'pl_slab_left', 'pl_pod_n', 'pl_pod_x', 'pl_pod_y', 'pl_pod_ground',
  'pl_pod_how', 'pl_pod_out', 'pl_pod_loika', 'pl_pod_bx', 'pl_pod_by', 'pl_pod_night', 'pl_pod_sp', 'pl_pod_idk', 'pl_pod_ida',
  'pl_pod_idb', 'pl_pod_gs', 'pl_pod_name', 'wx_anchor', 'wx_last_storm', 'sk_skull', 'pc_count', 'pc_cell', 'pc_kind', 'pc_n',
  'pc_ch', 'pc_wt', 'pc_ws', 'pc_wseen', 'pc_full', 'pc_at', 'pc_took', 'pc_read', 'pf_count', 'pf_cell', 'pf_x', 'pf_y', 'pf_born',
  'tf_count', 'tf_cell', 'tf_id', 'tf_x', 'tf_y', 'fp_ch', 'fp_cup', 'fp_sk_count', 'fp_sk_cell', 'fp_sk_born', 'fp_sk_draw',
  'pl_pod_hid', 'pl_pod_bur', 'pl_cr_hab', 'pl_cr_hab_n', 'pl_cr_hab_tell', 'pl_cr_hab_notes', 'lc_hs_at', 'lc_hab', 'lc_hab_n',
  'lc_hab_tell', 'lc_hab_notes', 'night_hab_rec', 'pl_cr_ease', 'pl_cr_quiet', 'pl_cr_crowd', 'pl_cr_gone_key', 'pl_cr_gone_rest',
  'pl_cr_bt', 'lc_ease', 'lc_quiet', 'lc_crowd', 'lc_gone_key', 'lc_gone_rest', 'lc_gone_tile', 'her_keep_x', 'her_keep_y',
  'her_keep_k', 'her_day', 'her_turn', 'her_part', 'her_land', 'her_from', 'seen_cell', 'seen_turn', 'seen_tile', 'keep_cell',
  'last_tile', 'her_follow', 'looks', 'bed_seen', 'pl_cr_bold', 'pl_cr_ready', 'pl_cr_go', 'pl_cr_fl', 'pl_cr_fid', 'pl_cr_wet',
  'pl_cr_calm', 'pl_cr_visitor', 'pl_cr_visit_id', 'pl_cr_visit_until', 'pl_cr_edge_in', 'lc_bold', 'lc_ready', 'lc_go', 'lc_fl', 'lc_fid',
  'lc_wet', 'lc_visitor', 'lc_visit_id', 'lc_visit_until', 'lc_edge_in', 'pl_tracks', 'pl_tracks_turn', 'pl_signs', 'pl_kinds',
  'pl_seen_day', 'pl_fruit', 'last_start', 'mark_count', 'mark_cell', 'mark_x', 'mark_y', 'mark_shape',
];
// The land's, made new by the turn for the land in play only.
export const SAVE_LAND_DAY = [
  'night_fed_count', 'night_fed_id', 'wx_marks', 'wx_kept', 'wx_kept_n', 'night_sleep', 'night_shake', 'night_noted',
  'night_calm_win', 'night_calmed', 'night_read_n', 'night_read_id', 'night_read_x', 'night_read_y',
];
// The land's, made new by a set-out for the land in play only.
export const SAVE_LAND_EXP = [
  'pl_calls', 'pl_exp_in', 'pl_last_in', 'pl_rain_on', 'exp_start', 'reach_count', 'reach', 'wx_trail', 'sk_ms_on', 'sk_ms_cell',
  'dg_count', 'dg_cell', 'dg_kind', 'dg_x', 'dg_y', 'pl_taken', 'moment_acts',
  'sk_ms_at', 'sk_ps_count', 'sk_ps_cell', 'sk_ps_x', 'sk_ps_y', 'sk_ps_at', 'sk_ps_peak', 'ss_count', 'ss_cell', 'ss_n', 'wm_count',
  'wm_cell', 'wm_id', 'trod_rows', 'target_cell', 'target_who',
];
// Every field the land puts away, in the record's order.
export const SAVE_LAND = [...SAVE_LAND_KEEPS, ...SAVE_LAND_DAY, ...SAVE_LAND_EXP];
