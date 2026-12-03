// What her page keeps of each Loika, inside the one game record (state/game.mjs holds it as g.her): when and where she was met (the
// reference's S.pages[id].met: the day, the part of day, the place,
// where from the flag, and the world turn) and where and when she was last seen (S.seenAt[id]). Plain numbers in fixed arrays indexed by
// the Loika's realm id; the save record holds the same fields
// (store/save/record-pages.mjs) and state/restore-pages.mjs moves them between the two. Her page reads them (rules/her.mjs her_fill), the
// Log's entry of her meeting is state/book.mjs.
// A note names the setter rules call; the save's load (restore-pages.mjs) assigns too. Nothing else outside state/ assigns to them.
// Readers: rules/her.mjs her_fill (every field but keep_x and keep_y) for her page, state/restore-pages.mjs write_pages (every field). The
// haunts' tiles keep_x and keep_y are read by the map's layers step
// (docs/map.md step 3L, where she keeps), which is not built yet: it needs them in the record, where the converter and the walk both put
// them.
// The Log drops its row after three days, her page keeps hers.
import { ID_MAX } from '../data/night.mjs';
import { DAY_PART_N } from '../data/day.mjs';

export function her_new() {
  return {
    day: new Int16Array(ID_MAX),                  // writer: her_met_put. The expedition's number she was met in; 0 for one never written (an old save).
    turn: new Int16Array(ID_MAX),                 // writer: her_met_put. The world turn
    part: new Uint8Array(ID_MAX),                 // writer: her_met_put. The part of day
    land: new Uint8Array(ID_MAX),                 // writer: her_met_put. The land of the place she was met in (its word is WORD_LAND_NAME[land])
    from: new Uint8Array(ID_MAX),                 // writer: her_met_put. Where that place lies from the flag (data/log.mjs FROM_*)
    seen_cell: new Int16Array(ID_MAX).fill(-1),   // writer: her_seen_put, her_seen_clear. The realm cell she was last seen in, -1 for none
    seen_turn: new Int16Array(ID_MAX),            // writer: her_seen_put. The world turn she was last seen on
    keep_x: new Uint8Array(ID_MAX * DAY_PART_N),  // writer: her_keep_put. The tile in the place of the haunt she was read keeping at a part of day (id * DAY_PART_N + part)
    keep_y: new Uint8Array(ID_MAX * DAY_PART_N),  // writer: her_keep_put
    keep_k: new Uint8Array(ID_MAX * DAY_PART_N),  // writer: her_keep_put. That haunt's kind (HINT_*, her bed among them); HINT_NONE where she was never read
  };
}

export function her_met_put(h, id, day, turn, part, land, from) {
  h.day[id] = day;
  h.turn[id] = turn;
  h.part[id] = part;
  h.land[id] = land;
  h.from[id] = from;
}

// She is in the explorer's sight, here, on this world turn: the last sighting is this one.
export function her_seen_put(h, id, cell, turn) {
  h.seen_cell[id] = cell;
  h.seen_turn[id] = turn;
}

// Her prints were read at the haunt she keeps at `part` of the day: her page says where she keeps then (rules/prints.mjs).
export function her_keep_put(h, id, part, x, y, kind) {
  const at = id * DAY_PART_N + part;
  h.keep_x[at] = x;
  h.keep_y[at] = y;
  h.keep_k[at] = kind;
}

// Her pod went home: nobody is left to have seen.
export function her_seen_clear(h, id) {
  h.seen_cell[id] = -1;
  h.seen_turn[id] = 0;
}
