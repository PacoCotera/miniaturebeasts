// The rest at camp inside the one game record (state/game.mjs holds it as g.rest): the hold that lasts across frames (rules/keep.mjs).
// on: 1 while slices remain; slot: the creature it holds on, its place in the place's list, or -1 for none (the menu's Wait); from: the
// light spent when it began; left: the light it runs for. Run-time, not saved: a reload in the middle of a rest finds none, as the
// reference's closure is gone. Nothing outside this file assigns to them.

export function rest_new() {
  return { on: 0, slot: -1, from: 0, left: 0 };
}

// A rest begins at `spent` light: on creature `slot` (-1: none) and for `left` light.
export function rest_begin(rest, spent, slot, left) {
  rest.on = 1;
  rest.slot = slot;
  rest.from = spent;
  rest.left = left;
}

// The rest is over, run out or stopped.
export function rest_end(rest) {
  rest.on = 0;
}
