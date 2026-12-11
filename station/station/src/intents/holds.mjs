// What the pods hold: its keys (station step 9-1; the accepted walk-4 picture 13). The blue key in the nursery opens the board; the blue key again or ← returns to the shelf, the ring where it was. The pad moves the ring over the
// rows (down and up through the left column and then the right; left and right cross to the other column); ✓ on a row whose pods could bring a new look ("Show the pods") opens the nursery's shelf with only those rows,
// and ← there returns to the board on the same row. A pod is never read.
// The ring also stands above the rows (holds-ring.mjs): ✓ on a strip look sets the kind's goal (goal.mjs), ✓ on the block clears it.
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
  const p = pods(h), rows = N.shelfRows(h.st, p.order ?? "newest"), kind = boardKind(h.st, rows, ringOf(h.st, p, rows.length));
  p.view = "holds"; p.only = null; p.arrival = null; p.holdKind = kind; p.hold = { row: 0 }; p.ringBefore = null;
}
// ← or the blue key on the board: the shelf, the ring where it was (p.ring was never touched).
export function closeHolds(h) { const p = pods(h); p.view = "nursery"; p.only = null; p.holdKind = null; }
// ← on the filtered shelf: the board, on the row "Show the pods" was pressed on, and the shelf's ring put back.
export function backToHolds(h) {
  const p = pods(h), o = p.only;
  p.view = "holds"; p.hold = { row: o?.holdRow ?? 0 }; p.only = null;
  if (p.ringBefore !== undefined) p.ring = p.ringBefore;
  p.ringBefore = null; p.first = 0;
}

// A finger on a chapter's name moves the ring there; every other key is the board's
export function holdsIntent(h, target, verb) {
  if (verb === "confirm" && target?.startsWith("chapter.")) return toChapter(pods(h), holdsOf(h.st, pods(h), 0).board, +target.slice(8));
  return keysIntent(h, target, verb);
}
function keysIntent(h, target, verb) {
  const p = pods(h), max = h.specs.pods.regions.page.holds.strip.max;
  if (verb === "back") return closeHolds(h);
  const { board, place, row } = holdsOf(h.st, p, max); if (!board) return;
  if (verb && verb.startsWith("step:")) { p.hold = ringStep(board, place, verb.slice(5)); return; }
  if (verb !== "confirm") return;
  if (place.zone === "strip") return setGoalFrom(h, board, place.cards[place.card]);
  if (place.zone === "block") return dropGoal(h, board);
  if (!row) return;
  const news = board.byTrait[row.id], Sg = h.specs.pods.strings.nursery.holds;
  if (!news) return h.say(fill(Sg.noNew, { trait: row.name }));
  // "Show the pods": the shelf with only the rows whose pods could bring that look
  p.ringBefore = p.ring; p.only = { trait: row.id, name: row.name, keys: news.keys, holdRow: place.row };
  p.view = "nursery"; p.ring = { z: "shelf", i: 0 }; p.first = 0;
}
// A finger on a chapter's name: the ring goes to that chapter's first row (the keys walk on from there).
function toChapter(p, board, at) {
  const first = board?.chapters[at]?.traits[0]; if (!first) return;
  p.hold = { row: Math.max(0, board.flat.findIndex((f) => f.id === first.id)) };
}
// ✓ on a look of the strip: it becomes the kind's goal, and the ring stays with it on the block that takes the strip's place.
function setGoalFrom(ctx, board, card) {
  setGoal(ctx.st, board.species, card.trait, card.word); ctx.save(); pods(ctx).hold = { zone: "block" };
}
// ✓ on the block: the goal is cleared, the strip comes back, and the ring goes to its first look (else the first row).
function dropGoal(ctx, board) {
  clearGoal(ctx.st, board.species); ctx.save();
  const again = holdsOf(ctx.st, pods(ctx), ctx.specs.pods.regions.page.holds.strip.max);
  pods(ctx).hold = again.place.above ?? { row: 0 };
}
