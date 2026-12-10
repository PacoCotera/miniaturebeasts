// Which shelf rows reach the breeding goal (goal.mjs), the one row function behind the shelf's mark, its odds and the order chip's
// "your aim first". A pair's row reaches it when some young of its two parents can wear the look (goal-block.mjs landShare); a wild
// row reaches it when the Companion saw the look on its parent. The goal never moves a row on its own: only the chip's own value
// ("goal") sorts by it, and the chip is his to set.
import { frameOf } from "./genome.mjs";
import { goalOf } from "./goal.mjs";
import { traitOf, landShare } from "./goal-block.mjs";
import * as N from "./nursery.mjs";

// The row's reach of its kind's goal: { share } (a pair's chance 0..1; null for a wild row), or null when the row does not reach it.
export function goalReach(st, row) {
  const goal = goalOf(st, row.species), frame = goal && frameOf(row.species), trait = frame && traitOf(frame, goal.trait);
  if (!trait) return null;
  if (row.kind === "wild") {
    return row.words.some((word) => word.trait === trait.id && String(word.word) === goal.look) ? { share: null } : null;
  }
  if (row.kind !== "pair" || !row.kept) return null;
  const share = landShare(frame, trait, row.kept[0], row.kept[1], goal.look);
  return share > 0 ? { share } : null;
}

// The orders the chip offers: "goal" (your aim first) only while some kind has a goal; never set by the game.
export const ordersOf = (st) => {
  const set = Object.values(st.aim ?? {}).some((aim) => aim?.pin);
  return set ? [...N.ORDERS, "goal"] : N.ORDERS;
};

// The shelf's rows in the order the chip chose; "goal" puts the rows that reach the goal first, then the usual order.
export function shelfRowsBy(st, order = "newest", only = null) {
  if (order !== "goal") return N.shelfRows(st, order, only);
  const rows = N.shelfRows(st, "newest", only).map((row) => ({ row, miss: goalReach(st, row) ? 0 : 1 }));
  return rows.sort((first, second) => first.miss - second.miss).map(({ row }) => row);
}
