// The rewrite's save record: what a game is, as plain fields and fixed-size arrays (a list is a count and typed arrays, never a list of
// objects), so the same record is a C struct. It holds the realm's numbers, the one region, what is seen
// of each place, the wild creatures, what the explorer carries and where he stands. Fields the rewrite does not model yet are not here;
// the converter lists each of them by name in its `dropped` result. `state/game.mjs` is the running state of a place; this is the whole
// game as it is written to disk. save_new puts the sub-records together in the order the fields are written.
import { CR_MAX as CR_PLACE_MAX, SLOT_N } from '../../data/creatures.mjs';
import { POD_MAX, SAMPLE_MAX, WORLD_POD_MAX, LAND_MEADOWS } from '../../data/hold.mjs';
import { NOTE_MAX } from '../../data/day.mjs';
import { ID_MAX, FED_MAX, MET_MAX, NO_LOIKA } from '../../data/night.mjs';
import { BAY } from '../../data/cargo.mjs';
import { CASSETTE_CRATE_MAX } from '../../data/cassette.mjs';
import { FEAT_MAX } from '../../data/walk.mjs';
import { strike_rec_new } from './record-strike.mjs';
import { habit_rec_new } from './record-habit.mjs';
import { ease_rec_new } from './record-ease.mjs';
import { others_rec_new } from './record-others.mjs';
import { map_rec_new } from './record-map.mjs';
import { whole_case_new, whole_bay_new, whole_place_new } from './record-whole.mjs';
import { dock_new, pending_new } from './record-dock.mjs';
import { weather_new, pieces_new, far_rec_new, buried_new, dug_rec_new } from './record-pieces.mjs';
import { pages_new } from './record-pages.mjs';
import {
  SAVE_FORMAT, MAP_CELLS, ROWS_MAX, CR_MAX, MIBI_MAX, KNOWN_MAX, FOUND_MAX, REACH_MAX, BARE_MAX, LIVE_CR_MAX,
  FRUIT_MAX, CARRY_MAX, AFOOT_NO, CARRY_NONE, FACE_UP, LANDS_MAX,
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
    dock_broken: 0,               // added in format 30: 1 from a break until the cradle mends the Probe
    walk_turn: -1,
    probe_seen: 0,
    carry_seen: 0,                // the Station's carry requests seen
    lead_id: -1,                  // the mibi that leads, or -1
  };
}

// The lands that are open, one row each: its slot in the atlas (down * 5 + across), the world turn it opened, the world turn it was
// last played; and which row is the land in play. A new game has the Meadows only, opened at turn 0. Format 51 adds for each land
// whether it was walked on the expedition under way, the places and the grounds entered there on it (a bit a ground) and the expedition
// it was last walked on; and land_away, the land put away: its own fields packed by the codec into one text (store/save/lands.mjs), ''
// for the land in play and for a land never walked.
function region_new() {
  const land_slot = new Uint8Array(LANDS_MAX);
  land_slot[0] = LAND_MEADOWS;
  return {
    region_gen: 7,
    land_n: 1,
    land_slot,
    land_opened: new Int32Array(LANDS_MAX),
    land_played: new Int32Array(LANDS_MAX),
    land_now: 0,
    land_walked: new Uint8Array(LANDS_MAX),
    land_places: new Uint16Array(LANDS_MAX),
    land_grounds: new Uint32Array(LANDS_MAX),
    land_exp: new Int32Array(LANDS_MAX),
    land_away: new Array(LANDS_MAX).fill(''),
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

// What he did in each place, by cell as `into` is: the Calls made there on this expedition (stops at 255), whether he entered it on this
// expedition, and whether he had entered it when the last night passed or the last expedition ended.
function visits_new() {
  return {
    pl_calls: new Uint8Array(MAP_CELLS),
    pl_exp_in: new Uint8Array(MAP_CELLS),
    pl_last_in: new Uint8Array(MAP_CELLS),
    pl_rain_on: new Uint8Array(MAP_CELLS),   // 1: it was raining in the place at his last action in it (the reference's live.rainOn)
    pl_pt_x: new Int16Array(MAP_CELLS).fill(-1),   // format 47: her partner's tile in the place, -1 for none
    pl_pt_y: new Int16Array(MAP_CELLS).fill(-1),
    pl_paid: new Uint8Array(MAP_CELLS),   // format 56: 1 paid, 2 told it waits (0 in an older save: it pays once)
    pl_pt_stay: new Uint8Array(MAP_CELLS),   // 1: she was told to stay on that tile, 2: the Untuva waits on the pod she smelled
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

// What the player changed in a place: bushes emptied. bare_kind is the first letter's code of the feature's id
// (b: a bush), bare_n its number.
function bare_new() {
  return {
    bare_count: 0,
    bare_cell: new Int16Array(BARE_MAX),
    bare_kind: new Uint8Array(BARE_MAX),
    bare_n: new Int32Array(BARE_MAX),
  };
}

// The day, what he knows and the mibis. known and met are species numbers (the game's SP_ORDER); found is the once-flags spent, as codes of
// data/once.mjs in the order spent. The mibis are the Companion's copies; carried is who is carried.
export function known_new() {
  return {
    day_spent: 0,                 // light spent today
    day_camps: 0,
    known_count: 0,
    known: new Uint8Array(KNOWN_MAX),
    met_count: 0,
    met: new Uint8Array(KNOWN_MAX),
    found_count: 0,
    found: new Uint8Array(FOUND_MAX),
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
    exp_own_n: 1,                 // the expedition's own number (the old exp.n), read by the replay checkers; exp_n is the realm's count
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
    // format 8: the id the next fruit of the place gets (the reference's live.fid), by cell; 0 where none was kept
    fr_next: new Int32Array(MAP_CELLS),
  };
}

// What the page's own game keeps that the old save has no field for. An old save leaves all of it at its start values; the
// page writes it after every action.
function play_new() {
  return {
    exp_out_day: -1,              // format 59: the day (exp_nights) the expedition set out on; -1 when not known
    exp_find: -1,                 // format 63: the kind the Map marks for this expedition (Find a kind, game.find_kind); -1 none
    exp_nights: 0,                // the nights that have passed in the expedition (state `days`)
    play_on: 0,                   // 1 when the page wrote this record (the block below is its own)
    play_phase: 0,                // the screen: the start map, the reach view or a place (an old save's is told by exp_on and afoot)
    play_cursor: -1,              // the start map's cursor
    play_last_dir: -1,            // the way he last stepped from cell to cell
    play_presses: 0,
    play_moves: 0,
    play_calls: 0,
    play_crossings: 0,
  };
}

// What the case carries (pods and samples) and the notes that wait for the next press.
export function case_new() {
  return {
    hold_pod_n: 0,
    hold_pod_ground: new Uint8Array(POD_MAX),
    hold_pod_how: new Uint8Array(POD_MAX),
    hold_pod_day: new Uint8Array(POD_MAX),
    hold_sample_n: 0,
    hold_sample_item: new Uint8Array(SAMPLE_MAX),
    hold_sample_from: new Int16Array(SAMPLE_MAX),
    hold_sample_atlas: new Uint8Array(SAMPLE_MAX).fill(LAND_MEADOWS),   // format 51: the land it was found in (the atlas slot)
    // format 51: her name's number (the kind in the high byte) at the find
    hold_sample_name: new Uint16Array(SAMPLE_MAX),
    hold_sample_sp: new Uint8Array(SAMPLE_MAX),                          // format 51: her kind at the find
    held_n: 0,                                         // the notes that wait for the next press
    held_kind: new Uint8Array(NOTE_MAX),
    held_a: new Int32Array(NOTE_MAX),
    held_b: new Int32Array(NOTE_MAX),
    held_pri: new Uint8Array(NOTE_MAX),
    held_age: new Uint8Array(NOTE_MAX),
  };
}

// Who has been met and named (in the order they were met; an old save's `named` and `metIds`), who is fed today, who stands
// eating, whose pod opened in the press, the pod a confirm waits on, and the Loika's pod rows of the case (hold_pod_*, 1 to 3)
// and of the places (pl_pod_*, below).
export function night_new() {
  return {
    named_count: 0,
    named_id: new Int16Array(MET_MAX),
    night_fed_count: 0,
    night_fed_id: new Int16Array(FED_MAX),
    night_eat: new Uint8Array(ID_MAX),
    night_woke: new Uint8Array(ID_MAX),
    night_home: new Uint8Array(ID_MAX),                                  // format 62: the expedition her pod went home in, 0 before
    night_earned: new Uint8Array(ID_MAX),                                // format 64: what he did with her, for good (EARNED_*), 0 before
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
    play_pages: 0,
    rep_kind: 0,
    rep_n: 0,
    rep_days: 0,
    rep_places: 0,
    rep_tier: 0,
    rep_data: 0,
    rep_acts: 0,
    rep_sealed: -1,
    rep_pods: 0,
    rep_cass: 0,                                                         // format 61: the cassettes the sealed crate held
  };
}

// The Bay's crates: what each holds.
export function bay_new() {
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
    bay_sample_atlas: new Uint8Array(BAY * SAMPLE_MAX).fill(LAND_MEADOWS),
    bay_sample_name: new Uint16Array(BAY * SAMPLE_MAX),
    bay_sample_sp: new Uint8Array(BAY * SAMPLE_MAX),
    bay_cass_n: new Uint8Array(BAY),                                     // format 61: the cassettes sealed in the crate
    bay_cass: new Uint8Array(BAY * CASSETTE_CRATE_MAX),
  };
}

// Each place of the realm has its own part, at its cell: the arrays have room for MAP_CELLS places, the part of cell c at c * the size of
// one (what the game keeps in g.place[c]). First the places' wild creatures.
function place_creatures_new() {
  const slots = MAP_CELLS * CR_PLACE_MAX;
  return {
    pl_turned: new Uint16Array(MAP_CELLS),             // the days passed when the place was last turned (bushes borne again, pods opened)
    pl_made: new Uint8Array(MAP_CELLS),               // the place's wild creatures have been made
    pl_cr_n: new Uint8Array(MAP_CELLS),
    pl_cr_id: new Int16Array(slots),
    pl_cr_sp: new Uint8Array(slots),
    pl_cr_x: new Uint8Array(slots),
    pl_cr_y: new Uint8Array(slots),
    pl_cr_px: new Int16Array(slots).fill(-1),
    pl_cr_py: new Int16Array(slots).fill(-1),
    pl_cr_face: new Int8Array(slots),
    pl_cr_held: new Uint8Array(slots),
    pl_cr_go_part: new Int8Array(slots).fill(-1),
    pl_cr_go_tile: new Int16Array(slots).fill(-1),
    pl_cr_wary: new Uint8Array(slots),
    pl_cr_drive: new Uint8Array(slots),
    pl_cr_late: new Uint8Array(slots),
    // format 6: the place's creatures are a save's list, kept until the place is first entered (then only their haunts are drawn)
    pl_live: new Uint8Array(MAP_CELLS),
    pl_cr_st: new Uint8Array(slots),
    pl_cr_t: new Int16Array(slots),
    pl_cr_hide: new Uint8Array(slots),
    pl_cr_gone: new Uint8Array(slots),
    pl_cr_hs: new Int16Array(slots * SLOT_N).fill(-1),
  };
}

// The places' slabs and pods.
function place_things_new() {
  const pod_slots = MAP_CELLS * WORLD_POD_MAX;
  return {
    pl_slab_moved: new Uint8Array(MAP_CELLS * FEAT_MAX),
    pl_slab_x: new Uint8Array(MAP_CELLS * FEAT_MAX),
    pl_slab_y: new Uint8Array(MAP_CELLS * FEAT_MAX),
    pl_slab_left: new Int8Array(MAP_CELLS * FEAT_MAX).fill(-1),
    pl_pod_n: new Uint8Array(MAP_CELLS),
    pl_pod_x: new Uint8Array(pod_slots),
    pl_pod_y: new Uint8Array(pod_slots),
    pl_pod_ground: new Uint8Array(pod_slots),
    pl_pod_how: new Uint8Array(pod_slots),
    pl_pod_out: new Uint8Array(pod_slots),
    pl_pod_loika: new Int16Array(pod_slots).fill(NO_LOIKA),
    pl_pod_bx: new Uint8Array(pod_slots),
    pl_pod_by: new Uint8Array(pod_slots),
    pl_pod_night: new Uint8Array(pod_slots),
  };
}

// The sub-records in the order the fields were always written, so a save's text is the same as before the split.
export function save_new() {
  return {
    ...realm_new(), ...region_new(), ...seen_new(), ...visits_new(), ...wild_new(), ...bare_new(), ...known_new(), ...expedition_new(),
    ...live_new(), ...play_new(), ...case_new(), ...night_new(), ...report_new(), ...bay_new(),
    ...place_creatures_new(), ...place_things_new(),
    ...whole_case_new(), ...whole_bay_new(), ...whole_place_new(),
    ...dock_new(), ...pending_new(), ...weather_new(), ...strike_rec_new(), ...pieces_new(), ...far_rec_new(), ...buried_new(),
    ...dug_rec_new(),
    ...habit_rec_new(), ...ease_rec_new(), ...pages_new(), ...others_rec_new(), ...map_rec_new(),
  };
}
