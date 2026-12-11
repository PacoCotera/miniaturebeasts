// The foot of What the pods hold, for the ring's place: the line it says and what its ✓ does, and the ring round a strip card.
import * as N from "../nursery.mjs";
import { fill } from "./words.mjs";
import { goalLook } from "./goal-block-view.mjs";

// -> { left (the words at the foot), ok (the word of ✓, or null) }:
// Show the pods on a row whose pods could bring a new look, Aim for the look on a strip card, Drop this aim on the block.
export function ringLine({ board, block, place, row }, spec, whichPods) {
  const holds = spec.strings.nursery.holds;
  const goal = spec.strings.goal;
  if (place.zone === "block") return { left: fill(goal.block, { look: goalLook(goal, block.word) }), ok: goal.clear };
  if (place.zone === "strip") {
    const look = place.cards[place.card];
    const name = N.lookName(false, look.word, look.traitName);
    return { left: `${name}: ${whichPods(holds, look)}`, ok: fill(goal.set, { look: goalLook(goal, look.word) }) };
  }
  if (!row) return { left: "", ok: null };
  const news = board.byTrait[row.id];
  const left = news ? fill(news.pods === 1 ? holds.newLook1 : holds.newLook, { trait: row.name, n: news.pods }) : fill(holds.noNew, { trait: row.name });
  return { left, ok: news ? holds.show : null };
}

// The ring round the strip's card: the card with its two lines (the strip is one card a line).
export const stripRing = (strip, card) => {
  const { dx, dy, w, h } = strip.ring;
  return [strip.x + dx, strip.top + card * strip.pitch + dy, w, h];
};
