// The camp and what the night left round it (the morning find, rules/prints.mjs camp_find_dawn), kept in the trip record (g.trip.camp):
// the tile an expedition ended on, and the prints of the wild ones whose way passed within CAMP_RING tiles of it in the night just passed.
// Run-time only: not saved (a find in a save is none). A print is the wild one's realm id (its own 16 bits) and one word: the haunt her
// way led to (its place in the place's site list, 8 bits), 1 for her way to her night haunt and 0 for her way from it, and the tile it
// lies on (y * 64 + x, 12 bits), and a last bit for
// a print read this morning (the find's own mark, apart from the night's record of her haunts read).
import { CAMP_MAX } from '../data/prints.mjs';

// The prints of the find, as said above: the one game in play holds one camp, so they are kept here, not in the record.
const WORD = new Uint32Array(CAMP_MAX);
const WHO = new Uint16Array(CAMP_MAX);

export function camp_new() {
  return {
    cell: -1,       // writer: camp_set. The realm cell of the camp, -1 for none.
    at_x: 0,        // writer: camp_set. The camp's tile in its place.
    at_y: 0,        // writer: camp_set
    days: -1,       // writer: camp_set. The day the find lies on (the morning's game.days), -1 for none.
    made: 1,        // writer: camp_set, camp_made. 0 while the morning waits for the camp's place to be entered, then 1.
    count: 0,       // writer: camp_add, camp_set. How many prints lie.
  };
}

// The night passed after an expedition ended on tile (tile_x, tile_y) of the cell: the camp, and the morning `days` waits for its place.
// What an earlier camp left is gone.
export function camp_set(camp, cell, tile_x, tile_y, days) {
  camp.cell = cell;
  camp.at_x = tile_x;
  camp.at_y = tile_y;
  camp.days = days;
  camp.made = 0;
  camp.count = 0;
}

// A print of the night's find: wild one `id` was on her way to the haunt `site` (`night`: 1 on her way to her night haunt, 0 on her way
// from it); it lies on `tile` (y * 64 + x).
export function camp_add(camp, id, site, night, tile) {
  if (camp.count >= CAMP_MAX) return;
  WHO[camp.count] = id;
  WORD[camp.count] = (site << 9) | (night << 17) | (tile << 18);
  camp.count += 1;
}

export function camp_id(camp, k) {
  return WHO[k];
}

export function camp_site(camp, k) {
  return (WORD[k] >>> 9) & 255;
}

export function camp_night(camp, k) {
  return (WORD[k] >>> 17) & 1;
}

export function camp_tile(camp, k) {
  return (WORD[k] >>> 18) & 4095;
}

// The find is made, or none lies: the morning does not wait any more.
export function camp_made(camp) {
  camp.made = 1;
}

// The print of the find for wild one `id` at the haunt `site` (`night` as camp_add), or -1.
export function camp_find(camp, id, site, night) {
  for (let k = 0; k < camp.count; k++) {
    if (camp_id(camp, k) === id && camp_site(camp, k) === site && camp_night(camp, k) === night) return k;
  }
  return -1;
}

// Was print `k` of the find read this morning, and read it.
export function camp_read_has(camp, k) {
  return (WORD[k] >>> 30) & 1;
}

export function camp_read_add(camp, k) {
  WORD[k] |= 1 << 30;
}
