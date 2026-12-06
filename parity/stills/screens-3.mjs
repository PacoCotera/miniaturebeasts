// The stills of rewrite-screens-3 (the same screens again, the second pass): the start map, the reach view, the place and what is pressed there, the Probe, the Case, the end.
// The place ones start from a fresh reference game gone in, so both sides stand in the same place (the first pass found the fresh starts differ: docs/differences.md).
import { SET_OUT, FIRST_PLACE, menu_to } from './lib.mjs';

export default [
  { id: 'map', keys: [...SET_OUT.map((k) => 'ref:' + k), 'rw:confirm', 'rw:wait:1500', 'shot:reach-view'] },
  { id: 'place', save: FIRST_PLACE, keys: ['shot:first', 'back', 'shot:menu'] },
  // a press right and left in the place: the box on the water or bush in the way, then the left key
  { id: 'walk', save: FIRST_PLACE, keys: ['right', 'right', 'right', 'right', 'right', 'right', 'right', 'right', 'shot:edge-bump', 'left', 'shot:left-key'] },
  { id: 'call', save: FIRST_PLACE, keys: ['call', 'wait:500', 'shot:call-in-place'] },
  { id: 'her', save: FIRST_PLACE, keys: [...menu_to('her'), 'confirm', 'shot:her-page'] },
  { id: 'log', save: FIRST_PLACE, keys: [...menu_to('log'), 'confirm', 'shot:log-first'] },
  { id: 'case', save: FIRST_PLACE, keys: [...menu_to('case'), 'confirm', 'shot:case-empty', 'confirm', 'shot:end-card'] },
  { id: 'probe', save: FIRST_PLACE, keys: [...menu_to('probe'), 'confirm', 'wait:800', 'shot:probe-first'] },
  { id: 'end', save: FIRST_PLACE, keys: [...menu_to('end'), 'confirm', 'wait:800', 'confirm', 'wait:1500', 'shot:end-report', 'confirm', 'wait:1500', 'shot:end-next-expedition'] },
];
