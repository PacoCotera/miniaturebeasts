// The rewrite's save record: what a game is, as plain fields and fixed-size arrays (a list is a count and typed arrays, never a list of
// objects), so the same record is a C struct. It holds the realm's numbers, the one region, what is seen
// of each place, the wild creatures, what the explorer carries and where he stands. Fields the rewrite does not model yet are not here;
// the converter lists each of them by name in its `dropped` result. `state/game.mjs` is the running state of a place; this is the whole
// game as it is written to disk. save_new puts the sub-records together in the order the fields are written.
import { CR_MAX as CR_PLACE_MAX, SLOT_N } from '../../data/creatures.mjs';
import { POD_MAX, SAMPLE_MAX, WORLD_POD_MAX, NO_CELL, GOT_NONE } from '../../data/hold.mjs';
import { NOTE_MAX } from '../../data/day.mjs';
import { ID_MAX, FED_MAX, MET_MAX, NO_LOIKA } from '../../data/night.mjs';
import { BAY, WEV_MAX } from '../../data/cargo.mjs';
import { TRIP_MAX, REFUSED_MAX, RET_MAX } from '../../data/dock.mjs';
import { FEAT_MAX } from '../../data/walk.mjs';
import { WD_N } from '../../data/weather.mjs';
import { strike_rec_new } from './record-strike.mjs';
import { habit_rec_new } from './record-habit.mjs';
import { ease_rec_new } from './record-ease.mjs';
import { PIECE_SAVE_MAX, FRESH_SAVE_MAX, TUFT_SAVE_MAX, WARM_MAX } from '../../data/pieces.mjs';
import {
  SAVE_FORMAT, MAP_CELLS, ROWS_MAX, CR_MAX, MIBI_MAX, KNOWN_MAX, FOUND_MAX, REACH_MAX, ENTERED_MAX, BARE_MAX, LIVE_CR_MAX,
  FRUIT_MAX, CARRY_MAX, AFOOT_NO, CARRY_NONE, FACE_UP,
} from '../../data/save-limits.mjs';

// The realm.
function realm_new() {
  return {
    format: SAVE_FORMAT,
    seed: 0,
    began: 0,                     // the real time the game began (milliseconds since 1970); kept so the Station's care reads the same age
    turn: 0,                      // the world turn
    exp_n: 1,                     // the expedition's number
    tier: 1,
    deep_read: 0,
    total_actions: 0,
    next_id: 1,                   // the next creature or pod id's number
    realm_rev: 0,
    biome_v: 1,
    shield: 0,
    walk_turn: -1,
    probe_seen: 0,
    carry_seen: 0,                // the Station's carry requests seen
    lead_id: -1,                  // the mibi that leads, or -1
  };
}

// Region 1, the only region (the Meadows, at the centre of the atlas).
function region_new() {
  return {
    region_gen: 7,
    region_slot_x: 2,
    region_slot_y: 2,
    region_turn_seen: 0,
  };
}

// What is seen: per map cell, a flag each. rev: the map shows the cell; been: crossed or entered; into: the explorer went into the place;
// walked: the place is explored. And per place the veil's rows: one bit a tile, row y bit x, as state/game.mjs `seen`.
// tile_cell[i] is the place, tile_h[i] its rows, tile_rows[i * ROWS_MAX + y] the row.
function seen_new() {
  return {
    rev: new Uint8Array(MAP_CELLS),
    been: new Uint8Array(MAP_CELLS),
    into: new Uint8Array(MAP_CELLS),
    walked: new Uint8Array(MAP_CELLS),
    tile_count: 0,
    tile_cell: new Int16Array(MAP_CELLS),
    tile_h: new Uint8Array(MAP_CELLS),
    tile_rows: new Uint32Array(MAP_CELLS * ROWS_MAX),
  };
}

// The wild creatures of the region: one record each (the old save's second record of the same creature, its token, is not kept: plan 3.4).
function wild_new() {
  return {
    cr_count: 0,
    cr_id: new Int32Array(CR_MAX),
    cr_sp: new Uint8Array(CR_MAX),
    cr_cell: new Int16Array(CR_MAX),
    cr_b: new Int32Array(CR_MAX),     // the old b (a percent over 100, written with two decimals) in whole hundredths, 0 to 100
    cr_s: new Int32Array(CR_MAX),     // s and cv as they are, unnamed
    cr_cv: new Int32Array(CR_MAX),
    cr_young: new Uint8Array(CR_MAX),
  };
}

// What the player changed in a place: bushes emptied. bare_kind is the first letter's code of the feature's id (b: a bush), bare_n its
// number.
function bare_new() {
  return {
    bare_count: 0,
    bare_cell: new Int16Array(BARE_MAX),
    bare_kind: new Uint8Array(BARE_MAX),
    bare_n: new Int32Array(BARE_MAX),
  };
}

// The day, what he knows and the mibis. known and met are species numbers (the game's SP_ORDER); found is the finds' names, as the old save
// wrote them: the data layer gives them codes. The mibis are the Companion's copies; carried is who is carried.
function known_new() {
  return {
    day_spent: 0,                 // light spent today
    day_camps: 0,
    known_count: 0,
    known: new Uint8Array(KNOWN_MAX),
    met_count: 0,
    met: new Uint8Array(KNOWN_MAX),
    found_count: 0,
    found: new Array(FOUND_MAX).fill(''),
    mibi_count: 0,
    mibi_id: new Int32Array(MIBI_MAX),
    mibi_sp: new Uint8Array(MIBI_MAX),
    mibi_born: new Int32Array(MIBI_MAX),
    mibi_bonded: new Uint8Array(MIBI_MAX),
    mibi_name: new Array(MIBI_MAX).fill(''),   // text: the C record bounds it to a char array when the names are decided
    carried_count: 0,
    carried_id: new Int32Array(CARRY_MAX),
  };
}

// The expedition. exp_on: one is under way; afoot: the explorer was in a place on foot when the game was written.
function expedition_new() {
  return {
    exp_on: 0,
    afoot: AFOOT_NO,
    exp_no: 1,                    // the expedition's own number (the old exp.n)
    exp_cell: 0,                  // the place he stands in
    exp_start: 0,
    exp_x: 0,
    exp_y: 0,
    exp_facing: FACE_UP,
    exp_range: 0,
    exp_hold: 0,                  // the hold's size
    exp_carry: CARRY_NONE,
    exp_actions: 0,
    exp_shield: 0,
    exp_smax: 0,
    cargo_d: 0,
    cargo_e: 0,
    cargo_s: 0,
    reach_count: 0,
    reach: new Int16Array(REACH_MAX),
    entered_count: 0,
    entered: new Int16Array(ENTERED_MAX),
  };
}

// The creatures standing in the places of the expedition, and the fruit lying on the ground there.
function live_new() {
  return {
    lc_count: 0,
    lc_cell: new Int16Array(LIVE_CR_MAX),
    lc_id: new Int32Array(LIVE_CR_MAX),
    lc_sp: new Uint8Array(LIVE_CR_MAX),
    lc_x: new Int16Array(LIVE_CR_MAX),
    lc_y: new Int16Array(LIVE_CR_MAX),
    // format 6: what she is doing (data/creatures.mjs ST_*), her timer, whether she is hiding (and for how long), her facing
    // (-1 left, 1 right) and whether she is gone (bolted)
    lc_st: new Uint8Array(LIVE_CR_MAX),
    lc_t: new Int16Array(LIVE_CR_MAX),
    lc_hide: new Uint8Array(LIVE_CR_MAX),
    lc_face: new Int8Array(LIVE_CR_MAX).fill(1),
    lc_gone: new Uint8Array(LIVE_CR_MAX),
    lc_live: new Uint8Array(MAP_CELLS),     // format 6: 1 where the save holds a live entry for the place, so it holds exactly those listed
    fr_count: 0,
    fr_cell: new Int16Array(FRUIT_MAX),
    fr_id: new Int32Array(FRUIT_MAX),
    fr_x: new Int16Array(FRUIT_MAX),
    fr_y: new Int16Array(FRUIT_MAX),
    fr_put: new Uint8Array(FRUIT_MAX),    // 1 when he put it down (a find lying there is 0)
    fr_next: new Int32Array(MAP_CELLS),   // format 8: the id the next fruit of the place gets (the reference's live.fid), by cell; 0 where none was kept
  };
}

// What the page's own game keeps that the old save has no field for. An old save leaves all of it at its start values; the page
// writes it after every action.
function play_new() {
  return {
    exp_nights: 0,                // the nights that have passed in the expedition (state `days`)
    play_on: 0,                   // 1 when the page wrote this record (the block below is its own)
    play_phase: 0,                // the screen: the start map, the reach view or a place (an old save's is told by exp_on and afoot)
    play_cursor: -1,              // the start map's cursor
    play_last_dir: -1,            // the way he last stepped from cell to cell
    play_presses: 0,
    play_moves: 0,
    play_calls: 0,
    play_crossings: 0,
    play_told_fruit: 0,
  };
}

// What the case carries (pods and samples) and the notes that wait for the next press.
function case_new() {
  return {
    hold_pod_n: 0,
    hold_pod_ground: new Uint8Array(POD_MAX),
    hold_pod_how: new Uint8Array(POD_MAX),
    hold_pod_day: new Uint8Array(POD_MAX),
    hold_sample_n: 0,
    hold_sample_item: new Uint8Array(SAMPLE_MAX),
    hold_sample_from: new Int16Array(SAMPLE_MAX),
    held_n: 0,                                         // the notes that wait for the next press
    held_kind: new Uint8Array(NOTE_MAX),
    held_a: new Int32Array(NOTE_MAX),
    held_b: new Int32Array(NOTE_MAX),
    held_pri: new Uint8Array(NOTE_MAX),
    held_age: new Uint8Array(NOTE_MAX),
  };
}

// Who has been met and named (in the order they were met; an old save's `named` and `metIds`), who is fed today, who stands eating,
// whose pod opened in the press, the pod a confirm waits on, and the Loika's pod rows of the case (hold_pod_*, 1 to 3) and of the places
// (pl_pod_*, below).
function night_new() {
  return {
    named_count: 0,
    named_id: new Int16Array(MET_MAX),
    night_fed_count: 0,
    night_fed_id: new Int16Array(FED_MAX),
    night_eat: new Uint8Array(ID_MAX),
    night_woke: new Uint8Array(ID_MAX),
    night_confirm: -1,
    hold_pod_loika: new Int16Array(POD_MAX).fill(NO_LOIKA),
    hold_pod_bx: new Uint8Array(POD_MAX),
    hold_pod_by: new Uint8Array(POD_MAX),
  };
}

// The walk's counters, the report of the expedition that has just ended (the sealed screen) and the Bay's crates (an old save's
// `bay` is not converted: it is listed as left out).
function report_new() {
  return {
    play_moments: 0,
    play_habits: 0,
    play_pages: 0,
    rep_kind: 0,
    rep_n: 0,
    rep_days: 0,
    rep_places: 0,
    rep_habits: 0,
    rep_tier: 0,
    rep_data: 0,
    rep_acts: 0,
    rep_sealed: -1,
  };
}

// The Bay's crates: what each holds.
function bay_new() {
  return {
    bay_n: 0,
    bay_num: new Uint16Array(BAY),
    bay_mat: new Uint8Array(BAY * 3),
    bay_explored: new Uint8Array(BAY),
    bay_of: new Uint8Array(BAY),
    bay_pod_n: new Uint8Array(BAY),
    bay_pod_ground: new Uint8Array(BAY * POD_MAX),
    bay_pod_how: new Uint8Array(BAY * POD_MAX),
    bay_pod_day: new Uint8Array(BAY * POD_MAX),
    bay_pod_loika: new Int16Array(BAY * POD_MAX).fill(NO_LOIKA),
    bay_sample_n: new Uint8Array(BAY),
    bay_sample_item: new Uint8Array(BAY * SAMPLE_MAX),
    bay_sample_from: new Int16Array(BAY * SAMPLE_MAX),
  };
}

// Each place of the realm has its own part, at its cell: the arrays have room for MAP_CELLS places, the part of cell c at c * the size of
// one (what the game keeps in g.place[c]). First the places' wild creatures.
function place_creatures_new() {
  const n = MAP_CELLS * CR_PLACE_MAX;
  return {
    pl_turned: new Uint16Array(MAP_CELLS),             // the days passed when the place was last turned (bushes borne again, pods opened)
    pl_made: new Uint8Array(MAP_CELLS),               // the place's wild Loikas have been made
    pl_cr_n: new Uint8Array(MAP_CELLS),
    pl_cr_id: new Int16Array(n),
    pl_cr_x: new Uint8Array(n),
    pl_cr_y: new Uint8Array(n),
    pl_cr_px: new Int16Array(n).fill(-1),
    pl_cr_py: new Int16Array(n).fill(-1),
    pl_cr_face: new Int8Array(n),
    pl_cr_held: new Uint8Array(n),
    pl_cr_go_part: new Int8Array(n).fill(-1),
    pl_cr_go_tile: new Int16Array(n).fill(-1),
    pl_cr_wary: new Uint8Array(n),
    pl_cr_drive: new Uint8Array(n),
    pl_cr_late: new Uint8Array(n),
    // format 6: the place's creatures are a save's list, kept until the place is first entered (then only their haunts are drawn)
    pl_live: new Uint8Array(MAP_CELLS),
    pl_cr_st: new Uint8Array(n),
    pl_cr_t: new Int16Array(n),
    pl_cr_hide: new Uint8Array(n),
    pl_cr_gone: new Uint8Array(n),
    pl_cr_hs: new Int16Array(n * SLOT_N).fill(-1),
  };
}

// The places' slabs and pods.
function place_things_new() {
  const p = MAP_CELLS * WORLD_POD_MAX;
  return {
    pl_slab_moved: new Uint8Array(MAP_CELLS * FEAT_MAX),
    pl_slab_x: new Uint8Array(MAP_CELLS * FEAT_MAX),
    pl_slab_y: new Uint8Array(MAP_CELLS * FEAT_MAX),
    pl_slab_left: new Int8Array(MAP_CELLS * FEAT_MAX).fill(-1),
    pl_pod_n: new Uint8Array(MAP_CELLS),
    pl_pod_x: new Uint8Array(p),
    pl_pod_y: new Uint8Array(p),
    pl_pod_ground: new Uint8Array(p),
    pl_pod_how: new Uint8Array(p),
    pl_pod_out: new Uint8Array(p),
    pl_pod_loika: new Int16Array(p).fill(NO_LOIKA),
    pl_pod_bx: new Uint8Array(p),
    pl_pod_by: new Uint8Array(p),
    pl_pod_night: new Uint8Array(p),
  };
}

// Format 3, the crate whole. A pod row everywhere keeps its species, the kind and numbers of its id (data/pod-id.mjs), its genome
// seed and, in the case and the crates, the place it was taken in; her pod keeps her name's number. A crate keeps which end of the day it
// was, the world turn, the species met on the walk and the events of the turn at its end; a sample keeps its id. The walk's met species are
// the expedition's. The world turn and the day's ends are the old save's `turn` and `day_camps` above (the converter reads them already).
// First the expedition's and the case's part.
function whole_case_new() {
  return {
    exp_met_count: 0,
    exp_met: new Uint8Array(KNOWN_MAX),
    hold_pod_sp: new Uint8Array(POD_MAX),
    hold_pod_idk: new Uint8Array(POD_MAX),
    hold_pod_ida: new Int16Array(POD_MAX),
    hold_pod_idb: new Uint16Array(POD_MAX),
    hold_pod_gs: new Uint32Array(POD_MAX),
    hold_pod_cell: new Int16Array(POD_MAX).fill(NO_CELL),
    hold_pod_name: new Uint16Array(POD_MAX),
    hold_pod_part: new Uint8Array(POD_MAX).fill(GOT_NONE),   // format 5: the part of day and the ground of the place a pod was taken in
    hold_pod_land: new Uint8Array(POD_MAX).fill(GOT_NONE),
    hold_sample_id: new Uint32Array(SAMPLE_MAX),
  };
}

// The crates' part.
function whole_bay_new() {
  const p = BAY * POD_MAX;
  return {
    bay_trip: new Uint8Array(BAY),
    bay_turn: new Uint32Array(BAY),
    bay_pod_bx: new Uint8Array(p),
    bay_pod_by: new Uint8Array(p),
    bay_pod_sp: new Uint8Array(p),
    bay_pod_idk: new Uint8Array(p),
    bay_pod_ida: new Int16Array(p),
    bay_pod_idb: new Uint16Array(p),
    bay_pod_gs: new Uint32Array(p),
    bay_pod_cell: new Int16Array(p).fill(NO_CELL),
    bay_pod_name: new Uint16Array(p),
    bay_pod_part: new Uint8Array(p).fill(GOT_NONE),
    bay_pod_land: new Uint8Array(p).fill(GOT_NONE),
    bay_sample_id: new Uint32Array(BAY * SAMPLE_MAX),
    bay_met_n: new Uint8Array(BAY),
    bay_met: new Uint8Array(BAY * KNOWN_MAX),
    bay_ev_n: new Uint8Array(BAY),
    bay_ev_kind: new Uint8Array(BAY * WEV_MAX),
    bay_ev_place: new Uint8Array(BAY * WEV_MAX),
    bay_ev_who: new Int16Array(BAY * WEV_MAX).fill(-1),
    bay_ev_amt: new Int16Array(BAY * WEV_MAX),
  };
}

// The places' pod ids.
function whole_place_new() {
  const p = MAP_CELLS * WORLD_POD_MAX;
  return {
    pl_pod_sp: new Uint8Array(p),
    pl_pod_idk: new Uint8Array(p),
    pl_pod_ida: new Int16Array(p),
    pl_pod_idb: new Uint16Array(p),
    pl_pod_gs: new Uint32Array(p),
    pl_pod_name: new Uint16Array(p),
  };
}

// Format 4, the dock. The Probe's tier and Shield, the Station's numbers taken (probe_seen, carry_seen above), the mibis, the
// carried set and the kinds known are the fields above; the dock adds whether the Companion sits in the cradle, the dock count taken, what
// each mibi carries from the Station (growing time, arrival time, the pod it came from, released), the refusals kept and the trips waiting.
function dock_new() {
  return {
    dock_seated: 0,
    dock_seen: 0,
    mibi_grow_at: new Uint32Array(MIBI_MAX),           // real seconds, 0 none
    mibi_since: new Uint32Array(MIBI_MAX),             // real seconds, 0 none
    mibi_since_floor: new Uint8Array(MIBI_MAX),
    mibi_from: new Uint16Array(MIBI_MAX),
    mibi_released: new Uint8Array(MIBI_MAX),
    refused_count: 0,
    refused_seq: new Uint16Array(REFUSED_MAX),
    refused_id: new Int32Array(REFUSED_MAX),
    refused_why: new Uint8Array(REFUSED_MAX),
    trip_count: 0,
    trip_num: new Uint16Array(TRIP_MAX),
    trip_partner: new Int32Array(TRIP_MAX).fill(-1),
    trip_places: new Uint8Array(TRIP_MAX),
    trip_storm: new Uint8Array(TRIP_MAX),
    trip_carried_n: new Uint8Array(TRIP_MAX),
    trip_carried: new Int32Array(TRIP_MAX * CARRY_MAX),
  };
}

// Added to format 4 (a text without them reads them at their start values: no pod returned, none waiting): the last pod the
// Station returned that was taken in, and the ones waiting to be buried.
function pending_new() {
  return {
    ret_seen: 0,
    pend_count: 0,
    pend_ret: new Uint16Array(RET_MAX),
    pend_sp: new Uint8Array(RET_MAX),
    pend_ground: new Uint8Array(RET_MAX),
    pend_gs: new Uint32Array(RET_MAX),
    pend_cell: new Int16Array(RET_MAX),
    pend_shed: new Uint16Array(RET_MAX),
  };
}

// Added in format 7 (a record of format 6 reads them at their start values: no band, no bank, nothing marked, no anchor): the weather of the expedition (state/weather.mjs). wx_d is the doubles: the band's x,
// then the bank's x, y, dx, dy (the one list the codec takes finite numbers for).
function weather_new() {
  return {
    wx_d: new Float64Array(WD_N),
    wx_band_on: 0,
    wx_band_dir: 0,
    wx_band_t: 0,
    wx_bank_on: 0,
    wx_bank_at: 0,
    wx_marks: new Uint8Array(MAP_CELLS),
    wx_kept: new Int16Array(MAP_CELLS),   // added in format 11: the cells an earlier end of the day kept, in the order the turn visits them first (the reference's day.pend.storm)
    wx_kept_n: 0,
    wx_trip: 0,
    wx_had: 0,
    wx_anchor: -1,
  };
}

// Added in format 9 (a record of format 8 reads them at their start values: nothing kept of a stone, a cup, a mark or a tuft, no warm stone): what the places keep of their stones, dew cups and strike marks
// (state/pieces.mjs). pc_* is one entry for each piece whose state is not as made, by the place's cell, the kind letter of the piece's id (data/pieces.mjs PK_*) and its number; a field of an entry that was
// never set is -1 (charge, full, turns), as the reference's absent field is. A fresh mark is told by its number, the turn it came. pf_* are the fresh marks of the places, tf_* the tufts (their ids are the
// fruit's), wm_* the stones warm this turn (the reference's ex.warm).
function pieces_new() {
  return {
    pc_count: 0,
    pc_cell: new Int16Array(PIECE_SAVE_MAX),
    pc_kind: new Uint8Array(PIECE_SAVE_MAX),
    pc_n: new Int32Array(PIECE_SAVE_MAX),
    pc_ch: new Int8Array(PIECE_SAVE_MAX).fill(-1),
    pc_wt: new Int32Array(PIECE_SAVE_MAX).fill(-1),
    pc_ws: new Int32Array(PIECE_SAVE_MAX).fill(-1),
    pc_wseen: new Int32Array(PIECE_SAVE_MAX).fill(-1),
    pc_full: new Int8Array(PIECE_SAVE_MAX).fill(-1),
    pc_at: new Int32Array(PIECE_SAVE_MAX).fill(-1),
    pc_took: new Int32Array(PIECE_SAVE_MAX),
    pc_read: new Int32Array(PIECE_SAVE_MAX).fill(-1),
    pf_count: 0,
    pf_cell: new Int16Array(FRESH_SAVE_MAX),
    pf_x: new Uint8Array(FRESH_SAVE_MAX),
    pf_y: new Uint8Array(FRESH_SAVE_MAX),
    pf_born: new Int32Array(FRESH_SAVE_MAX),
    tf_count: 0,
    tf_cell: new Int16Array(TUFT_SAVE_MAX),
    tf_id: new Int32Array(TUFT_SAVE_MAX),
    tf_x: new Uint8Array(TUFT_SAVE_MAX),
    tf_y: new Uint8Array(TUFT_SAVE_MAX),
    wm_count: 0,
    wm_cell: new Int16Array(WARM_MAX),
    wm_id: new Int32Array(WARM_MAX),
  };
}

// Added in format 10 (a record of format 9 reads them at their start values; store/save/migrate.mjs sets a returned pod buried): whether a pod lying in a place is hidden (a Call must find it) and buried (the check
// button says "Dig up the pod"), and whether a pod in the case was buried (it keeps the word "from a hole"). The reference's `h` and `bur`.
function buried_new() {
  const p = MAP_CELLS * WORLD_POD_MAX;
  return {
    pl_pod_hid: new Uint8Array(p),
    pl_pod_bur: new Uint8Array(p),
    hold_pod_bur: new Uint8Array(POD_MAX),
  };
}

// The sub-records in the order the fields were always written, so a save's text is the same as before the split.
export function save_new() {
  return {
    ...realm_new(), ...region_new(), ...seen_new(), ...wild_new(), ...bare_new(), ...known_new(), ...expedition_new(), ...live_new(),
    ...play_new(), ...case_new(), ...night_new(), ...report_new(), ...bay_new(),
    ...place_creatures_new(), ...place_things_new(),
    ...whole_case_new(), ...whole_bay_new(), ...whole_place_new(),
    ...dock_new(), ...pending_new(), ...weather_new(), ...strike_rec_new(), ...pieces_new(), ...buried_new(),
    ...habit_rec_new(), ...ease_rec_new(),
  };
}
