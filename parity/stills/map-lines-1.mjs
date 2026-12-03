// The stills of rewrite-screens-map-lines-1: the start map's bottom line, the reach view's lines, the Probe's reach grid and the second expedition's first screen.
// The reference's first ✓ opens its pick ("Start here"), which the rewrite's first screen already is; the expedition behind its second ✓ is read before the reach view shows.
// Both sides start on cell 196 (seed 1's first place, rewrite-start-196-1), so the same keys put them on the same place.
import { SET_OUT, FIRST_PLACE } from './lib.mjs';

// The place menu's rows to press down to (the reference's, and the rewrite's now that its menu has the Map row after her page).
const ROW = { end: { ref: 3, rw: 2 }, probe: { ref: 5, rw: 3 } };

function menu_to(name) {
  return ['back', ...Array(ROW[name].ref).fill('ref:down'), ...Array(ROW[name].rw).fill('rw:down')];
}

export default [
  // the player's first screen; then the cursor moved to the same cell on both sides (the reference hops toward the key's direction and goes down to 307, the rewrite
  // steps through its list and reaches 307 by ▲ from the first): the pair's states say whether both cursors are on the same cell
  { id: 'start', keys: ['ref:wait:500', 'ref:confirm', 'ref:until:window.__mb.S.phase === "place"', 'ref:wait:1500', 'rw:wait:1500', 'shot:start-map'] },
  { id: 'startmove', keys: ['ref:wait:500', 'ref:confirm', 'ref:until:window.__mb.S.phase === "place"', 'ref:wait:1500', 'rw:wait:1500', 'ref:down', 'rw:up', 'wait:500', 'shot:start-map-moved'] },
  { id: 'reach', keys: [...SET_OUT.map((k) => 'ref:' + k), 'rw:confirm', 'rw:wait:1500', 'shot:reach-view'] },
  { id: 'probe', save: FIRST_PLACE, keys: [...menu_to('probe'), 'confirm', 'wait:800', 'shot:probe-first'] },
  { id: 'next', save: FIRST_PLACE, keys: [...menu_to('end'), 'confirm', 'wait:800', 'confirm', 'wait:1500', 'confirm', 'wait:1500', 'shot:next-expedition'] },
];
