// The camp and what the night left round it (the morning find, rules/prints.mjs camp_find_dawn), kept in the trip record (g.trip.camp):
// the tile an expedition ended on, and the prints of the wild ones whose way passed within CAMP_RING tiles of it in the night just passed.
// Run-time only: not saved (a find in a save is none). Plain numbers in fixed arrays; the wild one is held by her realm id, the haunt by
// its place in the place's site list, the print's tile as y * TILE_KEY + x.
import { CAMP_MAX } from '../data/prints.mjs';

export function camp_new() {
  return {
    cell: -1,       // writer: camp_set. The realm cell of the camp, -1 for none.
    at_x: 0,        // writer: camp_set. The camp's tile in its place.
    at_y: 0,        // writer: camp_set
    days: -1,       // writer: camp_found, camp_set. The day the find lies on (the morning's game.days), -1 for none.
    count: 0,       // writer: camp_add, camp_set. How many prints lie.
    id: new Int16Array(CAMP_MAX),      // writer: camp_add. The wild one's realm id.
    site: new Int16Array(CAMP_MAX),    // writer: camp_add. The haunt her way led to, its place in the site list.
    part: new Uint8Array(CAMP_MAX),    // writer: camp_add. The part of day she was on her way (the night's or the dawn's).
    tile: new Uint16Array(CAMP_MAX),   // writer: camp_add. The tile the print lies on.
  };
}

// An expedition ended on tile (tile_x, tile_y) of the cell: the camp. What an earlier camp left is gone.
export function camp_set(camp, cell, tile_x, tile_y) {
  camp.cell = cell;
  camp.at_x = tile_x;
  camp.at_y = tile_y;
  camp.days = -1;
  camp.count = 0;
}

// A print of the night's find: wild one `id` was on her way to the haunt `site` at part `part` of day; it lies on `tile`.
export function camp_add(camp, id, site, part, tile) {
  if (camp.count >= CAMP_MAX) return;
  camp.id[camp.count] = id;
  camp.site[camp.count] = site;
  camp.part[camp.count] = part;
  camp.tile[camp.count] = tile;
  camp.count += 1;
}

// The find is made: it lies on day `days` until the morning ends.
export function camp_found(camp, days) {
  camp.days = days;
}
