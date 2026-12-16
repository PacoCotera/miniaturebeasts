// The camp and what the night left round it (the morning find, rules/camp-find.mjs): the tile the expedition ended on, and the prints of the
// wild ones whose way passed within CAMP_RING tiles of it in the night just passed. Run-time only: not saved (a find in a save is none).
// Plain numbers in fixed arrays; the creature is held by its realm id, the haunt by its place in the place's site list.
import { CR_MAX } from '../data/creatures.mjs';

export const CAMP_MAX = CR_MAX * 2;   // each wild one leaves at most two prints: her way to the night haunt and her way from it

export function camp_new() {
  return {
    cell: -1,       // writer: camp_set. The realm cell of the camp, -1 for none.
    x: 0,           // writer: camp_set. The camp's tile in its place.
    y: 0,           // writer: camp_set
    days: -1,       // writer: camp_found, camp_set. The day the find lies on (game.days of the morning), -1 for none.
    n: 0,           // writer: camp_add, camp_set. How many prints lie.
    id: new Int16Array(CAMP_MAX),      // writer: camp_add. The wild one's realm id.
    site: new Int16Array(CAMP_MAX),    // writer: camp_add. The haunt her way led to, its place in the site list.
    part: new Uint8Array(CAMP_MAX),    // writer: camp_add. The part of day she was there (night, or dawn).
    yday: new Uint8Array(CAMP_MAX),    // writer: camp_add. 1 when that part was the night before the morning.
    px: new Uint8Array(CAMP_MAX),      // writer: camp_add. The tile the print lies on.
    py: new Uint8Array(CAMP_MAX),      // writer: camp_add
  };
}

// An expedition ended on tile (x, y) of the cell: the camp. What an earlier camp left is gone.
export function camp_set(camp, cell, x, y) {
  camp.cell = cell;
  camp.x = x;
  camp.y = y;
  camp.days = -1;
  camp.n = 0;
}

// A print of the night's find: wild one `id` was on her way to the haunt `site`, at part `part` of day (`yday`: the night before).
export function camp_add(camp, id, site, part, yday, x, y) {
  if (camp.n >= CAMP_MAX) return;
  camp.id[camp.n] = id;
  camp.site[camp.n] = site;
  camp.part[camp.n] = part;
  camp.yday[camp.n] = yday;
  camp.px[camp.n] = x;
  camp.py[camp.n] = y;
  camp.n += 1;
}

// The find is made: it lies on day `days` until the morning ends.
export function camp_found(camp, days) {
  camp.days = days;
}

// What lies is gone (the day that holds it has turned).
export function camp_clear(camp) {
  camp.n = 0;
  camp.days = -1;
}
