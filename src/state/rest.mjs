// The rest at camp inside the one game record (state/game.mjs holds it as g.rest): the hold that lasts across frames (rules/keep.mjs).
// on: 1 while slices remain; slot: the creature it holds on, its place in the place's list, or -1 for none (the menu's Wait); from: the
// light spent when it began; ends: how many rests have ended (a press asks whether one ended in it);
// left: the light it runs for; camp: 1 when it began at a camp (rules/keep.mjs camp_can_rest), 0 for a wait away from one;
// menu: 1 when the rest is the menu's Wait (it runs to its part and watches for nothing: rules/keep.mjs), 0 for the foot's Keep still;
// idle: 1 when the idle Keep still (nobody to hold on) rests too, 0 for the reference's one wait (the parity players set it,
// parity/start.mjs). Run-time, not saved: a reload in the middle of a rest finds none, as the reference's closure is gone.
// Nothing outside this file assigns to them.

export function rest_new() {
  return { on: 0, slot: -1, from: 0, left: 0, idle: 1, ends: 0, camp: 0, menu: 0 };
}

export function rest_idle_set(rest, idle) {
  rest.idle = idle;
}

// A rest begins at `spent` light: on creature `slot` (-1: none) and for `left` light.
export function rest_begin(rest, spent, slot, left, camp) {
  rest.camp = camp;
  rest.on = 1;
  rest.slot = slot;
  rest.from = spent;
  rest.left = left;
  rest.menu = 0;
}

// The rest just begun is the menu's Wait.
export function rest_menu_set(rest) {
  rest.menu = 1;
}

// The rest is over, run out or stopped.
export function rest_end(rest) {
  rest.on = 0;
  rest.ends++;
}
