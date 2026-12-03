// The stills of rewrite-screens-1 (the first screens of the Companion): the set-out screens from a fresh page, then the place, its menu and the pages behind it from a game gone in.
// The Station's own page (screens-1 pairs 19 to 22) is not here: the rewrite has no Station page to put beside the reference's.
import { SET_OUT, FIRST_PLACE, menu_to } from './lib.mjs';

export default [
  // a fresh page on both sides, then each press of the set-out: the start map (the rewrite has none: its first ✓ shows the reach view), the reach view, the menu on it
  { id: 'fresh', keys: ['wait:2500', 'shot:first-screen', 'confirm', 'wait:1500', 'shot:start-here', 'ref:confirm', 'ref:until:!!window.__mb.S.exp && window.__mb.S.phase === "map"', 'wait:1500', 'shot:reach-map', 'back', 'shot:menu-on-map'] },
  { id: 'in-place', save: FIRST_PLACE, keys: ['shot:place', 'back', 'shot:menu'] },
  { id: 'her-page', save: FIRST_PLACE, keys: [...menu_to('her'), 'confirm', 'shot:her-page'] },
  { id: 'log', save: FIRST_PLACE, keys: [...menu_to('log'), 'shot:menu-last-row', 'confirm', 'shot:log-page'] },
  { id: 'case', save: FIRST_PLACE, keys: [...menu_to('case'), 'confirm', 'shot:case-page', 'confirm', 'shot:end-expedition-case'] },
  { id: 'sealed', keys: [...SET_OUT.map((k) => 'ref:' + k), 'rw:confirm', 'rw:wait:1500', 'back', 'confirm', 'wait:800', 'confirm', 'wait:1500', 'shot:sealed', 'back', 'shot:sealed-menu'] },
  // the next expedition after the sealed screen
  { id: 'next', keys: [...SET_OUT.map((k) => 'ref:' + k), 'rw:confirm', 'rw:wait:1500', 'back', 'confirm', 'wait:800', 'confirm', 'wait:1500', 'confirm', 'wait:1500', 'shot:next-expedition'] },
];
