// What he sets at home, on the Station's side of the old file: his marks and his target, written into the Station's part of the shared
// save (`doc.st.plan`) for the Companion to take at lift (rules/dock.mjs dock_plan_take). Two acts, each on a parsed document: set a
// mark, set or clear the target. The marks are the game's own list (state/own-marks.mjs: eight, a ninth takes the place of the oldest,
// one to a tile) and the target is a realm cell as the game keeps it; the Station keeps no other copy of either: the marks start from
// the save the dock carries (the map room's working copy of it). A plan belongs to the
// dock it was made in (`dockN`), so one left from an earlier dock is never taken. Not C-shaped and never ported: the device
// has a link driver in its place, not this file.
import { own_marks_put } from '../state/own-marks.mjs';
import { MAP_CELLS } from '../data/save-limits.mjs';
import { PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
import { MARK_SHAPES } from '../data/map.mjs';

const in_range = (value, top) => Number.isInteger(value) && value >= 0 && value < top;

// The plan of this dock, made at the first act of it; the Station's part of this world, or null when the document holds none.
function plan_of(doc) {
  const st = doc && doc.st;
  if (!st || typeof st !== 'object' || st.wid !== doc.wid) return null;
  if (!st.plan || typeof st.plan !== 'object' || st.plan.dockN !== (st.dockN | 0)) st.plan = { dockN: st.dockN | 0 };
  return st.plan;
}

// A mark `mark` ({ cell, x, y, shape }: a shape on tile (x, y) of the place at realm cell `cell`), wherever it was set: as the game
// does it, it replaces the mark already on that tile and, with eight standing, takes the place of the oldest. `marks` is his marks as
// they stand at home (the game's own record, the map room's working copy of the docked save with the plan so far on it); the mark goes
// into it, and the plan takes the whole list. Returns 1 when it stands, 0 when the document holds no Station's part of this world or the
// mark is no mark of the land.
export function station_plan_mark(doc, marks, mark) {
  const plan = plan_of(doc);
  const fits = in_range(mark.cell, MAP_CELLS) && in_range(mark.x, PLACE_MAX_W) && in_range(mark.y, PLACE_MAX_H)
    && in_range(mark.shape, MARK_SHAPES);
  if (plan === null || !fits) return 0;
  own_marks_put(marks, mark.cell, mark.x, mark.y, mark.shape);
  plan.marks = [];
  for (let i = 0; i < marks.count; i++) {
    plan.marks.push({ c: marks.cell[i], x: marks.tile_x[i], y: marks.tile_y[i], s: marks.shape[i] });
  }
  return 1;
}

// The one target: the realm cell of a place, or -1 for none. Returns 1 when it is set, 0 when the document holds no Station's part of this
// world or the cell is no place of the land.
export function station_plan_target(doc, cell) {
  const plan = plan_of(doc);
  if (plan === null || !(cell === -1 || in_range(cell, MAP_CELLS))) return 0;
  plan.target = cell;
  return 1;
}
