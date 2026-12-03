// What her page keeps of when and where a Loika was met (the reference's S.pages[id].met: the day, the part of day, the place, where from the flag, and the world turn), inside the one game record
// (state/game.mjs holds it as g.her). Plain numbers in fixed arrays indexed by the Loika's realm id.
// A note names the setter rules call; the file's own copy, clear and load functions and the save's load (restore.mjs) assign too.
// Nothing outside state/ assigns to them.
// It is kept beside the save (store/her-side.mjs), as the Log's rows are, so the save's format stays as it is; the Log drops its row after three days, her page keeps hers.
import { ID_MAX } from '../data/night.mjs';

export function her_new() {
  return {
    day: new Int16Array(ID_MAX),                  // writer: her_met_put. The expedition's number she was met in; 0 for one never written (an old save).
    turn: new Int16Array(ID_MAX),                 // writer: her_met_put. The world turn
    part: new Uint8Array(ID_MAX),                 // writer: her_met_put. The part of day
    cell: new Int16Array(ID_MAX).fill(-1),        // writer: her_met_put. The realm cell she was met in
    from: new Uint8Array(ID_MAX),                 // writer: her_met_put. Where that cell lies from the flag (data/log.mjs FROM_*)
  };
}

export function her_met_put(h, id, day, turn, part, cell, from) {
  h.day[id] = day;
  h.turn[id] = turn;
  h.part[id] = part;
  h.cell[id] = cell;
  h.from[id] = from;
}

// A new world: nobody is written.
export function her_clear(h) {
  h.day.fill(0);
  h.turn.fill(0);
  h.part.fill(0);
  h.cell.fill(-1);
  h.from.fill(0);
}
