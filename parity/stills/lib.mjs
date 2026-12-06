// What the scenario files share (docs/stills.md): the presses that make a fresh reference game stand in its first place, and the place menu's rows.
// The reference builds its expedition behind "The Probe is reading the land", so a step waits (until:) for it before the next press.
export const SET_OUT = ['wait:500', 'confirm', 'wait:1500', 'confirm', 'until:!!window.__mb.S.exp && window.__mb.S.phase === "map"', 'wait:1500'];
export const GO_IN = [...SET_OUT, 'confirm', 'until:window.__mb.S.phase === "patch"', 'wait:1500'];

// The save every in-place scene starts from: a fresh reference game on seed 1, set out and gone in.
export const FIRST_PLACE = { seed: 1, keys: GO_IN };

// The place menu's rows: the number of presses down from the first row, on the reference's menu (ref) and the rewrite's (rw: no Look around, Wait, Leave this place or Riding row yet).
const MENU_ROW = { her: { ref: 0, rw: 0 }, end: { ref: 3, rw: 1 }, probe: { ref: 5, rw: 2 }, case: { ref: 6, rw: 3 }, log: { ref: 8, rw: 4 } };

// The presses that open the place menu and go to row `name` (not yet confirmed).
export function menu_to(name) {
  const row = MENU_ROW[name];
  return ['back', ...Array(row.ref).fill('ref:down'), ...Array(row.rw).fill('rw:down')];
}
