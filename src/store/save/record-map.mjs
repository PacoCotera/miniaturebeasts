// The save record's part for what the map keeps of each place (format 22), by the place's realm cell: the kinds of tracks the Probe read
// and the turn of that reading (format 38: the slow beat and the charged stone it read too), the world turn a tile of the place was last
// lifted or he was last in it, the fruit he has seen there and not taken, and where he stepped on this expedition (one bit a tile, as
// the veil's rows are, ROWS_MAX rows a place). The same plain numbers as the place record of state/place.mjs, which state/restore-map.mjs
// moves them from and to. A Loika's last sighting tile is seen_tile, beside her other sighting fields (record-pages.mjs).
import { MAP_CELLS, ROWS_MAX } from '../../data/save-limits.mjs';
import { MARKS_MAX } from '../../data/map.mjs';
import { CASSETTE_MAX } from '../../data/cassette.mjs';
import { LAND_MEADOWS } from '../../data/hold.mjs';

export function map_rec_new() {
  return {
    pl_tracks: new Uint32Array(MAP_CELLS),
    // The world turn of the sweep that read the place's signs (tracks, beat, charge). The key is the one format 22 gave it, when the
    // tracks were all the sweep read.
    pl_tracks_turn: new Int16Array(MAP_CELLS),
    pl_signs: new Uint8Array(MAP_CELLS),       // format 38: the sweep's beat and charge, a bit each (SWEEP_* of data/map.mjs)
    pl_kinds: new Uint32Array(MAP_CELLS),      // format 30: the kinds seen in the place, one bit a kind number
    pl_seen_day: new Int16Array(MAP_CELLS).fill(-1),
    pl_fruit: new Uint8Array(MAP_CELLS),
    trod_rows: new Uint32Array(MAP_CELLS * ROWS_MAX),
    target_cell: new Int16Array(1).fill(-1),   // format 27: the realm cell of the place he has made his target, -1 for none
    target_who: new Int16Array(1).fill(-1),    // format 28: the id of the Loika he is finding, -1 for none; never set with a target place
    last_start: new Int16Array(1).fill(-1),    // format 43: the realm cell of the last set-out, -1 for none; start_cell is -1 at home
    // format 42: his own marks, oldest first (state/own-marks.mjs): how many, each one's place, tile and shape
    mark_count: 0,
    mark_cell: new Int16Array(MARKS_MAX).fill(-1),
    mark_x: new Uint8Array(MARKS_MAX),
    mark_y: new Uint8Array(MARKS_MAX),
    mark_shape: new Uint8Array(MARKS_MAX),
    // format 44: where each cassette of the realm's set is, by its number in the set (state/cassette.mjs): 0 waits, 1 on the ground, 2 in
    // the satchel; one on the ground has its place's realm cell and its tile. Format 60: 48 numbers (a block of six for each of eight
    // kinds), and for each its owner (a wild one's id, -1 none), the land it lies in (an atlas slot) and its by (her name's place in her
    // kind's table, kept with it as names are per land, and the spot: 0 by her place, 1 where she stops). An older record's six are the Loika's block, all Meadows, owner -1.
    cassette_state: new Uint8Array(CASSETTE_MAX),
    cassette_owner: new Int16Array(CASSETTE_MAX).fill(-1),
    cassette_land: new Uint8Array(CASSETTE_MAX).fill(LAND_MEADOWS),
    cassette_by: new Uint8Array(CASSETTE_MAX),
    cassette_cell: new Int16Array(CASSETTE_MAX).fill(-1),
    cassette_x: new Uint8Array(CASSETTE_MAX),
    cassette_y: new Uint8Array(CASSETTE_MAX),
  };
}
