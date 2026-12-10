// The ring on What the pods hold. It is on a row of the board (hold { i }, in the ring's order: the left column, then the right), or above the rows on a look of the strip (hold { z: "strip", k }),
// or, while a goal is set and the block stands in the strip's place, on the block (hold { z: "block" }). Only a set's look can be a goal, so only those cards take the ring.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// The strip's cards the ring can stand on: the first `max` looks that are a set's. The strip lists sets first, so k is the strip's own index.
export const settable = (board, max) => board.strip.slice(0, max).filter((s) => s.shape === "set");

// Where the ring is: { zone: "rows" | "strip" | "block", i (the row), k (the card), cards, above (the hold ↑ from the first row goes to, or null) }.
export function ringPlace(board, block, hold, max) {
  const cards = block ? [] : settable(board, max), z = hold?.z;
  const zone = block ? (z === "block" ? "block" : "rows") : z === "strip" && cards.length ? "strip" : "rows";
  const above = block ? { z: "block" } : cards.length ? { z: "strip", k: 0 } : null;
  return { zone, cards, above, k: clamp(hold?.k ?? 0, 0, Math.max(0, cards.length - 1)), i: clamp(hold?.i ?? 0, 0, Math.max(0, board.flat.length - 1)) };
}

// One step of the pad (d: up, down, left, right) -> the new hold.
export function ringStep(board, place, d) {
  const n = board.flat.length, n0 = board.flat.filter((r) => r.col === 0).length, { zone, cards, k, i } = place;
  if (zone === "block") return d === "down" ? { i: 0 } : { z: "block" };
  if (zone === "strip") {
    if (d === "down") return { i: k === 0 ? 0 : Math.min(n0, n - 1) };
    return { z: "strip", k: clamp(k + (d === "right") - (d === "left"), 0, cards.length - 1) };
  }
  if (d === "down") return { i: Math.min(n - 1, i + 1) };
  if (d === "up") return i === 0 && place.above ? place.above : { i: Math.max(0, i - 1) };
  if (d === "right" && i < n0 && n > n0) return { i: n0 + Math.min(i, n - n0 - 1) };
  if (d === "left" && i >= n0) return { i: Math.min(i - n0, n0 - 1) };
  return { i };
}
