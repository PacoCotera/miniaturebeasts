// The ring on What the pods hold. It is on a row of the board (hold { row }, in the ring's order: the left column,
// then the right), or above the rows on a look of the strip (hold { zone: "strip", card }), or, while a goal is set
// and the block stands in the strip's place, on the block (hold { zone: "block" }).
// Only a set's look can be a goal, so only those cards take the ring.
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

// The strip's cards the ring can stand on: the first `max` looks that are a set's.
// The strip lists sets first, so a card's number is the strip's own index.
export const settable = (board, max) => board.strip.slice(0, max).filter((look) => look.shape === "set");

// Where the ring is: { zone: "rows" | "strip" | "block", row, card, cards,
// above (the hold ↑ from the first row goes to, or null) }.
export function ringPlace(board, block, hold, max) {
  const cards = block ? [] : settable(board, max);
  const zone = zoneOf(block, cards, hold);
  const above = block ? { zone: "block" } : cards.length ? { zone: "strip", card: 0 } : null;
  return {
    zone,
    cards,
    above,
    card: clamp(hold?.card ?? 0, 0, Math.max(0, cards.length - 1)),
    row: clamp(hold?.row ?? 0, 0, Math.max(0, board.flat.length - 1)),
  };
}
function zoneOf(block, cards, hold) {
  if (block) return hold?.zone === "block" ? "block" : "rows";
  return hold?.zone === "strip" && cards.length ? "strip" : "rows";
}

// One step of the pad (direction: up, down, left, right) -> the new hold.
export function ringStep(board, place, direction) {
  if (place.zone === "block") return direction === "down" ? { row: 0 } : { zone: "block" };
  if (place.zone === "strip") return stepStrip(board, place, direction);
  return stepRows(board, place, direction);
}
const leftColumnLength = (board) => board.flat.filter((row) => row.col === 0).length;
function stepStrip(board, { card, cards }, direction) {
  if (direction === "down") return { row: card === 0 ? 0 : Math.min(leftColumnLength(board), board.flat.length - 1) };
  const moved = card + (direction === "right") - (direction === "left");
  return { zone: "strip", card: clamp(moved, 0, cards.length - 1) };
}
function stepRows(board, place, direction) {
  const count = board.flat.length;
  const left = leftColumnLength(board);
  const { row } = place;
  if (direction === "down") return { row: Math.min(count - 1, row + 1) };
  if (direction === "up") return row === 0 && place.above ? place.above : { row: Math.max(0, row - 1) };
  if (direction === "right" && row < left && count > left) return { row: left + Math.min(row, count - left - 1) };
  if (direction === "left" && row >= left) return { row: Math.min(row - left, left - 1) };
  return { row };
}
