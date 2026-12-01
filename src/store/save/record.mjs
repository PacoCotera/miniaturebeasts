// The rewrite's save record: what a game is, as plain fields and fixed-size arrays (a list is a count and typed arrays, never a list of objects), so the same record is a C struct.
// It holds what the plan's step 8 names: the realm's numbers, the one region, what is seen of each place, the wild creatures, what the explorer carries and where he stands. Fields the rewrite does
// not model yet are not here; the converter lists each of them by name in its `dropped` result. `state/game.mjs` is the running state of a place; this is the whole game as it is written to disk.
import { SAVE_FORMAT, MAP_CELLS, ROWS_MAX, CR_MAX, MIBI_MAX, KNOWN_MAX, FOUND_MAX, REACH_MAX, ENTERED_MAX, BARE_MAX, LIVE_CR_MAX, FRUIT_MAX, CARRY_MAX, AFOOT_NO, CARRY_NONE, FACE_UP } from './limits.mjs';

export function save_new() {
  return {
    format: SAVE_FORMAT,

    // The realm.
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

    // Region 1, the only region (the Meadows, at the centre of the atlas).
    region_gen: 7,
    region_slot_x: 2,
    region_slot_y: 2,
    region_turn_seen: 0,

    // What is seen: per map cell, a flag each. rev: the map shows the cell; been: crossed or entered; into: the explorer went into the place; walked: the place is explored.
    rev: new Uint8Array(MAP_CELLS),
    been: new Uint8Array(MAP_CELLS),
    into: new Uint8Array(MAP_CELLS),
    walked: new Uint8Array(MAP_CELLS),
    // And per place the veil's rows: one bit a tile, row y bit x, as state/game.mjs `seen`. tile_cell[i] is the place, tile_h[i] its rows, tile_rows[i * ROWS_MAX + y] the row.
    tile_count: 0,
    tile_cell: new Int16Array(MAP_CELLS),
    tile_h: new Uint8Array(MAP_CELLS),
    tile_rows: new Uint32Array(MAP_CELLS * ROWS_MAX),

    // The wild creatures of the region: one record each (the old save's second record of the same creature, its token, is not kept: plan 3.4).
    cr_count: 0,
    cr_id: new Int32Array(CR_MAX),
    cr_sp: new Uint8Array(CR_MAX),
    cr_cell: new Int16Array(CR_MAX),
    cr_b: new Int32Array(CR_MAX),     // the old b (a percent over 100, written with two decimals) in whole hundredths, 0 to 100; s and cv as they are: step 5 gives each its name
    cr_s: new Int32Array(CR_MAX),
    cr_cv: new Int32Array(CR_MAX),
    cr_young: new Uint8Array(CR_MAX),

    // What the player changed in a place: bushes emptied. bare_kind is the first letter's code of the feature's id (b: a bush), bare_n its number.
    bare_count: 0,
    bare_cell: new Int16Array(BARE_MAX),
    bare_kind: new Uint8Array(BARE_MAX),
    bare_n: new Int32Array(BARE_MAX),

    // The day.
    day_spent: 0,                 // light spent today
    day_camps: 0,

    // What he knows. known and met are species numbers (the game's SP_ORDER); found is the finds' names, as the old save wrote them: the data layer gives them codes.
    known_count: 0,
    known: new Uint8Array(KNOWN_MAX),
    met_count: 0,
    met: new Uint8Array(KNOWN_MAX),
    found_count: 0,
    found: new Array(FOUND_MAX).fill(''),

    // The mibis (the Companion's copies) and who is carried.
    mibi_count: 0,
    mibi_id: new Int32Array(MIBI_MAX),
    mibi_sp: new Uint8Array(MIBI_MAX),
    mibi_born: new Int32Array(MIBI_MAX),
    mibi_bonded: new Uint8Array(MIBI_MAX),
    mibi_name: new Array(MIBI_MAX).fill(''),   // text: the C record bounds it to a char array when the names are decided
    carried_count: 0,
    carried_id: new Int32Array(CARRY_MAX),

    // The expedition. exp_on: one is under way; afoot: the explorer was in a place on foot when the game was written.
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

    // The creatures standing in the places of the expedition, and the fruit lying on the ground there.
    lc_count: 0,
    lc_cell: new Int16Array(LIVE_CR_MAX),
    lc_id: new Int32Array(LIVE_CR_MAX),
    lc_sp: new Uint8Array(LIVE_CR_MAX),
    lc_x: new Int16Array(LIVE_CR_MAX),
    lc_y: new Int16Array(LIVE_CR_MAX),
    fr_count: 0,
    fr_cell: new Int16Array(FRUIT_MAX),
    fr_id: new Int32Array(FRUIT_MAX),
    fr_x: new Int16Array(FRUIT_MAX),
    fr_y: new Int16Array(FRUIT_MAX),
    fr_put: new Uint8Array(FRUIT_MAX),    // 1 when he put it down (a find lying there is 0)
  };
}
