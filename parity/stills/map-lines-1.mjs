// The stills of rewrite-screens-map-lines-1: the start map's bottom line, the reach view's lines, the Probe's reach grid and the second expedition's first screen.
// The reference's first ✓ opens its pick ("Start here"), which the rewrite's first screen already is; the expedition behind its second ✓ is read before the reach view shows.
// The reference's first place is cell 196 and the rewrite's cursor starts on cell 29 (T5 of rewrite-screens-3, the lead's to rule): the rewrite's ▼ moves its cursor
// to 196, so both sides stand on the same place.
import { SET_OUT, FIRST_PLACE } from './lib.mjs';

// The place menu's rows to press down to (the reference's, and the rewrite's now that its menu has the Map row after her page).
const ROW = { end: { ref: 3, rw: 2 }, probe: { ref: 5, rw: 3 } };

function menu_to(name) {
  return ['back', ...Array(ROW[name].ref).fill('ref:down'), ...Array(ROW[name].rw).fill('rw:down')];
}

export default [
  // the player's first screen: the rewrite's cursor on its own first place (29), the reference's on 196 (T5)
  { id: 'start', keys: ['ref:wait:500', 'ref:confirm', 'ref:until:window.__mb.S.phase === "place"', 'ref:wait:1500', 'rw:wait:1500', 'shot:start-map'] },
  // the same place on both sides; the rewrite's storm is laid from its first place (29), the reference's from 196, so the storm words differ here (T5)
  { id: 'start196', keys: ['ref:wait:500', 'ref:confirm', 'ref:until:window.__mb.S.phase === "place"', 'ref:wait:1500', 'rw:wait:1500', 'rw:down', 'shot:start-map-196'] },
  { id: 'reach', keys: [...SET_OUT.map((k) => 'ref:' + k), 'rw:down', 'rw:confirm', 'rw:wait:1500', 'shot:reach-view'] },
  { id: 'probe', save: FIRST_PLACE, keys: [...menu_to('probe'), 'confirm', 'wait:800', 'shot:probe-first'] },
  { id: 'next', save: FIRST_PLACE, keys: [...menu_to('end'), 'confirm', 'wait:800', 'confirm', 'wait:1500', 'confirm', 'wait:1500', 'shot:next-expedition'] },
];
