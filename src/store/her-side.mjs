// What her page keeps of when and where each Loika was met, kept beside the save in a store entry of its own, so the save's format stays as it is (a decision, DECISIONS.md: the save's next version takes it into
// itself; DECISIONS.md). The entry is as old as the game it belongs to: it names the game by the time it began, and a game that began another time reads none of it. Text in, text out; the page's storage is
// the caller's.
import { ID_MAX } from '../data/night.mjs';
import { her_met_put, her_clear } from '../state/her.mjs';

export const HERSIDE_VERSION = 1;

// The facts of every Loika written in `her`, as text, for the game that began at `began`: one row [id, day, turn, part, cell, from] each.
export function her_side_write(her, began) {
  const rows = [];
  for (let id = 0; id < ID_MAX; id++) if (her.day[id] > 0) rows.push([id, her.day[id], her.turn[id], her.part[id], her.cell[id], her.from[id]]);
  return JSON.stringify({ v: HERSIDE_VERSION, began, rows });
}

// Fills `her` from the text when it is a whole entry of the game that began at `began`. Returns 1 when it did, 0 when it is left empty.
export function her_side_read(text, began, her) {
  her_clear(her);
  let rec = null;
  try { rec = JSON.parse(text); } catch (e) { return 0; }
  if (!rec || rec.v !== HERSIDE_VERSION || rec.began !== began || !Array.isArray(rec.rows) || rec.rows.length > ID_MAX) return 0;
  for (const r of rec.rows) {
    if (!Array.isArray(r) || r.length !== 6 || !r.every((v) => Number.isInteger(v)) || r[0] < 0 || r[0] >= ID_MAX) { her_clear(her); return 0; }
    her_met_put(her, r[0], r[1], r[2], r[3], r[4], r[5]);
  }
  return 1;
}
