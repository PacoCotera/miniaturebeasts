// The save's fixed sizes and result codes. Plain numbers only, so each line has a C twin (#define or enum).
// The old save is JSON of any size; the record the rewrite keeps is fixed: every list has a maximum here, and a save that exceeds one is
// refused with a code, never cut.
import { PLACE_MAX_H } from './walk.mjs';

// the rewrite's own save version: the record of record.mjs
// (64: what he did with each named one for good, night_earned of record.mjs, 0 none;
// 63: the kind the Map marks for this expedition, exp_find, -1 none; 62: the Loika whose pod went home, night_home of record.mjs, kept
// after the Station takes the crate out of the Bay; 61: the cassettes sealed in each crate and in the report,
// bay_cass_n, bay_cass and rep_cass of record.mjs; 60: 48 cassettes, with owner, land and spot, cassette_* of record-map.mjs;
// 59: the day the expedition set out on, exp_out_day, -1 when not known;
// 58: the habits noted and landmarks found on the walk and on each trip,
// exp_habits, exp_lm, trip_habits, trip_lm; 57: the days and places each trip walked, trip_days and trip_walked of
// record-dock.mjs, kept for an empty trip too; 56: whether each place's landmark has paid, pl_paid of record.mjs;
// 55: each mibi's vigour in percent and whether she is an elder, mibi_vigour of record-dock.mjs;
// 54: no new field, the day is 1800 light and a stored count of its light is times three, migrate-54.mjs; 53: who has settled,
// pl_cr_calm, pl_taken and moment_acts of
// record-others.mjs; 48: no new field, the tables by creature id hold every id of the realm's list,
// 1,025 places, were 320, and a met list's repeats are dropped, migrate-48.mjs; 47: where her partner stands in each place and whether
// she stays there, pl_pt_x, pl_pt_y and pl_pt_stay of record.mjs; 46: no new field, an older save's waiting tell line is dropped,
// migrate-46.mjs; 45: the game day notes were last sharpened with Data and how many that day had,
// her_sharp of record-pages.mjs; 44: where each cassette of the realm's set is, cas_* of record-map.mjs;
// 43: the cell of the last set-out, last_start of record-map.mjs, kept at home;
// 42: his own marks on the map, mark_* of record-map.mjs;
// 41: each Loika's next idle beat action count, pl_cr_bt of record-ease.mjs;
// 40: the strike marks drawn for places not held, fp_sk_* of record-pieces.mjs;
// 39: whether he saw a Loika at her bed from dusk on, bed_seen of record-pages;
// 38: what the Probe's sweep read in a place besides its tracks, a slow beat
// and a charged stone, pl_signs of record-map.mjs; 37: whether a named Loika shows the saddle once it was asked, looks of
// record-pages.mjs; 36: the tile a Loika was last seen on, kept when she leaves it, last_tile, and
// the Loika the goal follows, her_follow, of record-pages.mjs; 35: what the storm did to the stones and cups of the places not held, fp_ch
// and fp_cup of record-pieces.mjs; 34: the Loikas he named, named_id, take every id of the realm, not 16, and the pods waiting for their
// first visit, pend_*, are 64, not 8, and a place keeps whether it was raining at his last action, pl_rain_on;
// 33: where the last turn said the storm was, wx_last_storm of record-pieces.mjs;
// 32: the Probe broke, dock_broken;
// 31: the day's record of a Loika's calm habit and of an Untuva's round, night_calmed (one byte), and the calm
// habit as a note's habit in the Log's rows; 30: the place her haunts lie in, keep_cell, and the kinds seen in a place, pl_kinds; 29: the
// trail walked; 28: the Loika he is finding, target_who of record-map.mjs; 27: the map's
// target, target_cell of record-map.mjs; 26: the pods the sealed
// card names, rep_pods, kept after the Station takes the crate; 25: the tile a bolted Loika of an old save's list walks to, lc_gone_tile;
// 24: the calm window: the creature a Loika drew, pl_cr_visitor and lc_visitor
// of record-others.mjs, and how her window went today, night_calm_win; 23: the day's record of a Loika's shake habit, night_shake, and
// the habit a waiting tell or beat line names, held_b; 22: what the map keeps, a Loika's last sighting tile seen_tile, a place's
// tracks read and their turn, the day a tile of it was last lifted, the fruit known there and the trodden line, record-map.mjs; 21: a
// creature of any kind keeps its bold, ready, go, fl, fid, wet, visit and edge_in, pl_cr_bold and the rest of record-others.mjs, and
// lc_* for an old save's list; 20: noting a habit: what her notes gave and her keepsakes, night_hab_rec (her sleep card's
// night_sleep_got is its sleep byte), the day's notes night_noted and the ranges noted of a play, pl_cr_hab_notes and lc_hab_notes;
// 19: where she keeps, the haunt of each part of the day her prints were read at,
// her_keep_*, a prints row's own time, book_when, and the
// day's prints read, night_read_n and its rows; 18: a place's creature has its kind, pl_cr_sp, and a place keeps 16, not 12;
// 17: the Log's rows, when and where each Loika was met and where she was last
// seen, book_*, her_* and seen_*, which two keys beside the save held before; 16: the once-flags spent as codes, found, the Calls made in
// each place and the
// places entered on this and the last expedition, pl_calls, pl_exp_in and pl_last_in; the dead fields play_told_fruit, play_habits,
// rep_habits, sk_lost_i, sk_lost_press and the list of places entered are gone, and exp_no is exp_own_n; 15: a creature's ease, quiet
// count, stay count and the end of her bolt,
// pl_cr_ease* and pl_cr_gone_key, pl_cr_gone_rest; 14: a creature's habit that plays, pl_cr_hab*, and the day's sleep record and her sleep
// card's learnt bits, night_sleep, night_sleep_got; 13: the dark Probe, what it cost and the skulls, sk_dark* and
// sk_skull; 12: the strikes, sk_* and ss_*; 11: the marked cells the day keeps, in order, wx_kept, wx_kept_n; 10: a pod keeps
// whether it is hidden and buried, pl_pod_hid, pl_pod_bur, hold_pod_bur; 9: the state of stones, cups and strike marks, the fresh
// marks, the tufts and the warm stones, pc_*, pf_*, tf_*, wm_*; 8: the next fruit id of each place, fr_next; 7: the weather's
// band and bank, the marked cells and the anchor, wx_*; 6: a creature keeps state, timer, hiding, facing and bolt; 5: a pod keeps
// the part of day and the ground of the place it was taken in; 4: the dock's part, the mibis whole, the trips; 3: the crate
// whole, pods with ids and genome seeds; 2: a place's part at its realm cell, no list of cells; 1 kept them by load order)
export const LM_TRIP_MAX = 4;   // landmarks a trip names (found on that expedition; a fifth is not named)
export const SAVE_FORMAT = 64;
// the oldest the reader takes up: format 2 is read and brought to the newest (store/save/migrate.mjs); format 1 kept the places by load
// order and is refused as broken
export const SAVE_FORMAT_MIN = 2;
// the land revision and kind version the baked places are made from (the reference's playtest numbers); a new game's record says so
export const SAVE_REALM_REV = 12;
export const SAVE_BIOME_V = 3;

// The reference's world map (world.mjs MW x MH cells); a cell is one place.
export const MAP_W = 16;
export const MAP_H = 20;
export const MAP_CELLS = 320;
// a landmark is kept as land slot * LM_SPAN + cell + 1 (0: none): the land of its own place, in 16 bits
export const LM_SPAN = MAP_CELLS + 1;
export const ROWS_MAX = PLACE_MAX_H;   // seen rows of one place: the record's stride is the game's place height, one number

// The old save's versions. The reference plays only SAVE_V_PLAY; it resets 7, 8 and 9 (play/src/realm/reset.mjs RESET_FROM) and
// keeps anything above as it is.
export const SAVE_V_PLAY = 10;
export const SAVE_V_FLAT = 8;          // the last flat (one map) version; src/logic/regions.mjs migrate8 makes a realm of it
export const SAVE_V_RESET_MIN = 7;
export const SAVE_V_RESET_MAX = 9;
export const GEN_PLAYED = 7;           // the one land generator the reference plays (world.mjs GENS)

// Fixed list sizes of the record.
export const LANDS_MAX = 25;           // lands of the realm (the atlas is 5 by 5): the list of open lands holds at most one each
export const CR_MAX = 1024;            // wild creatures of the region (the saves hold 647 to 676)
export const MIBI_MAX = 64;
export const KNOWN_MAX = 32;           // species ids the player knows, has found or has met: lists of species numbers
export const FOUND_MAX = 128;          // the spent once-flags, as codes of data/once.mjs (105 of them: the list cannot outgrow them)
export const REACH_MAX = 64;
export const BARE_MAX = 512;           // feature states the player changed (a bush emptied)
export const LIVE_CR_MAX = 256;        // creatures standing in the places of the expedition
export const FRUIT_MAX = 128;          // fruit lying on the ground
export const CALLS_MAX = 255;          // the Calls counted in one place stop here: a byte of the record (the pack's most is 52)
export const CARRY_MAX = 3;           // the Companion's carry cap (care.mjs CARRY_MAX)

// Results. A save is converted to { err, record, dropped }; err is one of these and the record is empty unless it is SAVE_OK.
export const SAVE_OK = 0;
export const SAVE_ERR_BROKEN = 1;      // bytes or a shape this reader cannot use
export const SAVE_ERR_NEWER = 2;       // a version or a land generator newer than the reference plays: kept as stored
export const SAVE_ERR_RESET = 3;       // a version the reference resets (7, 9); the converter does not carry it over
export const SAVE_ERR_SIZE = 4;        // a list is longer than its maximum above
export const SAVE_ERR_FIELD = 5;       // a field is of the wrong kind (a number that is not a whole number, a cell off the map)
export const SAVE_ERR_NOWORLD = 6;     // a save with only the Station's part: the reference starts a new world and keeps the Station's part

// How an expedition stands: the screen it was saved on is not kept, only whether the explorer is afoot in a place.
export const AFOOT_NO = 0;
export const AFOOT_YES = 1;

// What the explorer's hand holds (the reference's exp.carry).
export const CARRY_NONE = 0;
export const CARRY_FRUIT = 1;

// Facing, in the order of data/walk.mjs DIR_*.
export const FACE_UP = 0;
export const FACE_DOWN = 1;
export const FACE_LEFT = 2;
export const FACE_RIGHT = 3;
