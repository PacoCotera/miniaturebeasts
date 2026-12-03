// What her page keeps of each Loika, inside the one game record (state/game.mjs holds it as g.her): when and where she was met (the
// reference's S.pages[id].met: the day, the part of day, the place,
// where from the flag, and the world turn) and where and when she was last seen (S.seenAt[id]). Plain numbers in fixed arrays indexed by
// the Loika's realm id; the save record holds the same fields
// (store/save/record-pages.mjs) and state/restore-pages.mjs moves them between the two. Her page reads them (rules/her.mjs her_fill), the
// Log's entry of her meeting is state/book.mjs.
// A note names the setter rules call; the save's load (restore-pages.mjs) assigns too. Nothing else outside state/ assigns to them.
// Readers: rules/her.mjs her_fill (every field) for her page, state/restore-pages.mjs write_pages (every field).
// The Log drops its row after three days, her page keeps hers.
import { ID_MAX } from '../data/night.mjs';

export function her_new() {
  return {
    day: new Int16Array(ID_MAX),                  // writer: her_met_put. The expedition's number she was met in; 0 for one never written (an old save).
    turn: new Int16Array(ID_MAX),                 // writer: her_met_put. The world turn
    part: new Uint8Array(ID_MAX),                 // writer: her_met_put. The part of day
    land: new Uint8Array(ID_MAX),                 // writer: her_met_put. The land of the place she was met in (its word is WORD_LAND_NAME[land])
    from: new Uint8Array(ID_MAX),                 // writer: her_met_put. Where that place lies from the flag (data/log.mjs FROM_*)
    seen_cell: new Int16Array(ID_MAX).fill(-1),   // writer: her_seen_put, her_seen_clear. The realm cell she was last seen in, -1 for none
    seen_turn: new Int16Array(ID_MAX),            // writer: her_seen_put. The world turn she was last seen on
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

// Her pod went home: nobody is left to have seen.
export function her_seen_clear(h, id) {
  h.seen_cell[id] = -1;
  h.seen_turn[id] = 0;
}
