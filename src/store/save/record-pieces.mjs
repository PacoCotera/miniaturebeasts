// The place's changing ground in the save's record: the weather (format 7), the pieces whose state is not as made (format 9) and the buried
// pods (format 10). record.mjs spreads them into save_new.
import { POD_MAX, WORLD_POD_MAX } from '../../data/hold.mjs';
import { WD_N, TRAIL_THIS, TRAIL_KEPT } from '../../data/weather.mjs';
import { PIECE_SAVE_MAX, FRESH_SAVE_MAX, TUFT_SAVE_MAX, WARM_MAX } from '../../data/pieces.mjs';
import { FAR_CH_BYTES, FAR_CUP_BYTES, FAR_STRIKE_MAX } from '../../data/far.mjs';
import { DUG_MAX } from '../../data/dug.mjs';
import { MAP_CELLS } from '../../data/save-limits.mjs';

// Added in format 7 (a record of format 6 reads them at their start values: no band, no bank, nothing marked, no anchor): the
// weather of the expedition (state/weather.mjs). wx_d is the doubles: the band's x, then the bank's x, y, dx, dy (the one list
// the codec takes finite numbers for).
export function weather_new() {
  return {
    wx_d: new Float64Array(WD_N),
    wx_band_on: 0,
    wx_band_dir: 0,
    wx_band_t: 0,
    wx_bank_on: 0,
    wx_bank_at: 0,
    wx_marks: new Uint8Array(MAP_CELLS),
    // added in format 11: the cells an earlier end of the day kept, in the order the turn
    // visits them first (the reference's day.pend.storm)
    wx_kept: new Int16Array(MAP_CELLS),
    wx_kept_n: 0,
    // added in format 29: the cells he walked on the map, a bit each: 1 this expedition's, 2 kept by an earlier end of the day (the
    // reference's ex.trail and day.pend.trail, which the turn's arrivals keep away from)
    wx_trail: new Uint8Array(MAP_CELLS),
    wx_trip: 0,
    wx_had: 0,
    wx_anchor: -1,
    // added in format 33: where the last turn said the storm was, a place kind plus one (0: it said none), so that the next turn tells
    // only a storm that moved (the reference's S.lastStorm)
    wx_last_storm: 0,
  };
}

// Added in format 9 (a record of format 8 reads them at their start values: nothing kept of a stone, a cup, a mark or a tuft, no warm
// stone): what the places keep of their stones, dew cups and strike marks (state/pieces.mjs). pc_* is one entry for each piece whose state
// is not as made, by the place's cell, the kind letter of the piece's id (data/pieces.mjs PK_*) and its number; a field of an entry that
// was never set is -1 (charge, full, turns), as the reference's absent field is. A fresh mark is told by its number, the turn it came. pf_*
// are the fresh marks of the places, tf_* the tufts (their ids are the fruit's), wm_* the stones warm this turn (the reference's ex.warm).
export function pieces_new() {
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

// Added in format 35 (a record of format 34 reads them at their start values: nothing kept for a place not held): what the storm did to the
// stones and cups of the places the game does not hold (state/far.mjs). fp_ch is a nibble a stone by cell and number (0 none, else the
// charge plus one), fp_cup a bit a cell (the storm filled the cups).
export function far_rec_new() {
  return {
    fp_ch: new Uint8Array(FAR_CH_BYTES),
    fp_cup: new Uint8Array(FAR_CUP_BYTES),
    // Added in format 40 (a record of 39 reads none): the strike marks drawn for places not held, fp_sk_count of them, each with its
    // cell, its world turn and the stream's draw.
    fp_sk_count: 0,
    fp_sk_cell: new Int16Array(FAR_STRIKE_MAX),
    fp_sk_born: new Int16Array(FAR_STRIKE_MAX),
    fp_sk_draw: new Uint32Array(FAR_STRIKE_MAX),
  };
}

// Added in format 10 (a record of format 9 reads them at their start values; store/save/migrate.mjs sets a returned pod buried): whether a
// pod lying in a place is hidden (a Call must find it) and buried (the check button says "Dig up the pod"), and whether a pod in the case
// was buried (it keeps the word "from a hole"). The reference's `h` and `bur`.
export function buried_new() {
  const pod_slots = MAP_CELLS * WORLD_POD_MAX;
  return {
    pl_pod_hid: new Uint8Array(pod_slots),
    pl_pod_bur: new Uint8Array(pod_slots),
    hold_pod_bur: new Uint8Array(POD_MAX),
  };
}

// The trail's two bits a cell (wx_trail): the walk's own and the day's. A land brought in clears the one that has passed (lands.mjs).
export function trail_clear_this(trail) {
  for (let cell = 0; cell < trail.length; cell++) trail[cell] &= TRAIL_KEPT;
}

export function trail_clear_day(trail) {
  for (let cell = 0; cell < trail.length; cell++) trail[cell] &= TRAIL_THIS;
}

export function trail_set_this(trail, cell) {
  trail[cell] |= TRAIL_THIS;
}

// Added in format 52 (a record of format 51 reads them at their start values: nothing left): what a Rupar left in the places on this
// expedition (data/dug.mjs, state/dug.mjs): one entry each, by the place's realm cell, the kind (0 a hole, 1 a dug way) and the tile.
export function dug_rec_new() {
  return {
    dg_count: 0,
    dg_cell: new Int16Array(DUG_MAX),
    dg_kind: new Uint8Array(DUG_MAX),
    dg_x: new Uint8Array(DUG_MAX),
    dg_y: new Uint8Array(DUG_MAX),
  };
}
