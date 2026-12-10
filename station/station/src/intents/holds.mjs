// What the pods hold: its keys (station step 9-1; the accepted walk-4 picture 13). The blue key in the nursery opens the board; the blue key again or ← returns to the shelf, the ring where it was. The pad moves the ring over the
// rows (down and up through the left column and then the right; left and right cross to the other column); ✓ on a row whose pods could bring a new look ("Show the pods") opens the nursery's shelf with only those rows,
// and ← there returns to the board on the same row. A pod is never read. The ring also stands above the rows (holds-ring.mjs): ✓ on a set's look of the strip makes it the kind's goal (goal.mjs), ✓ on the goal's block clears it.
import * as N from "../nursery.mjs";
import { ringOf } from "../views/nursery-props.mjs";
import { holdsOf } from "../views/holds-props.mjs";
import { ringStep } from "../holds-ring.mjs";
import { setGoal, clearGoal } from "../goal.mjs";
import { boardKind } from "../nursery-board.mjs";
import { fill } from "../views/words.mjs";

const pods = (h) => h.ui.pods;

// The blue key in the nursery: the board for the kind of the row the ring is on (else the first row, else your first mibi).
export function openHolds(h) {
  const p = pods(h), rows = N.shelfRows(h.st, p.order ?? "newest"), kind = boardKind(h.st, rows, ringOf(h.st, p, rows));
  p.view = "holds"; p.only = null; p.arrival = null; p.holdKind = kind; p.hold = { i: 0 }; p.ringBefore = null;
}
// ← or the blue key on the board: the shelf, the ring where it was (p.ring was never touched).
export function closeHolds(h) { const p = pods(h); p.view = "nursery"; p.only = null; p.holdKind = null; }
// ← on the filtered shelf: the board, on the row "Show the pods" was pressed on, and the shelf's ring put back.
export function backToHolds(h) { const p = pods(h), o = p.only; p.view = "holds"; p.hold = { i: o?.holdI ?? 0 }; p.only = null; if (p.ringBefore !== undefined) p.ring = p.ringBefore; p.ringBefore = null; p.first = 0; }

export function holdsIntent(h, target, verb) {
  const p = pods(h), max = h.specs.pods.regions.page.holds.strip.max;
  if (verb === "back") return closeHolds(h);
  const { board, place, row } = holdsOf(h.st, p, max); if (!board) return;
  if (verb && verb.startsWith("step:")) { p.hold = ringStep(board, place, verb.slice(5)); return; }
  if (verb !== "confirm") return;
  if (place.zone === "strip") return setGoalFrom(h, board, place.cards[place.k]);
  if (place.zone === "block") return dropGoal(h, board);
  if (!row) return;
  const news = board.byTrait[row.id], Sg = h.specs.pods.strings.nursery.holds;
  if (!news) return h.say(fill(Sg.noNew, { trait: row.name }));
  p.ringBefore = p.ring; p.only = { trait: row.id, name: row.name, keys: news.keys, holdI: place.i };   // "Show the pods": the shelf with only the rows whose pods could bring that look
  p.view = "nursery"; p.ring = { z: "shelf", i: 0 }; p.first = 0;
}
// ✓ on a look of the strip: it becomes the kind's goal, and the ring stays with it on the block that takes the strip's place.
function setGoalFrom(h, board, card) {
  setGoal(h.st, board.species, card.trait, card.word); h.save(); pods(h).hold = { z: "block" };
}
// ✓ on the block: the goal is cleared, the strip comes back and the ring goes to its first look (or the first row when the strip has no look to take it).
function dropGoal(h, board) {
  clearGoal(h.st, board.species); h.save();
  const again = holdsOf(h.st, pods(h), h.specs.pods.regions.page.holds.strip.max);
  pods(h).hold = again.place.above ?? { i: 0 };
}
