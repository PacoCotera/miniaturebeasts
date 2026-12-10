// The breeding goal on the nursery's shelf (the walkthrough's pictures 4 and 4b): a row that reaches the goal carries ONE mark at its
// left edge, and a pair's row gives its odds in the count's place ("1 in 4 · 2 pods"). The rows keep the order the chip chose.
// The reach is goal-rows.mjs's (the one row function); the words are strings.goal and strings.pairing; the place is
// pods.json regions.page.nursery.shelf.goal, the words of the chip strings.nursery.orderGoal.
import { goalReach, ordersOf } from "../goal-rows.mjs";
import { chanceWords } from "../chance-words.mjs";
import { fill } from "./words.mjs";

// The row's goal marking: { mark: { id, x, y } | null, count: the count's words }; `count` stays `plain` ("2 pods") with no odds to give.
export function goalRowOf(st, spec, row, top, plain) {
  const reach = goalReach(st, row), place = spec.regions.page.nursery.shelf;
  if (!reach) return { mark: null, count: plain };
  const mark = { id: place.goal.id, x: place.x + place.goal.dx, y: top + place.goal.dy };
  if (reach.share == null) return { mark, count: plain };
  return { mark, count: fill(spec.strings.goal.lands, { odds: chanceWords(spec.strings.pairing, reach.share), pods: plain }) };
}

// The chip's word for an order: "your aim first" only while a goal is set, else the order falls back to newest.
export function orderWord(st, Sg, order) {
  const shown = ordersOf(st).includes(order) ? order : "newest";
  return { newest: Sg.orderNewest, parents: Sg.orderParents, goal: Sg.orderGoal }[shown];
}
