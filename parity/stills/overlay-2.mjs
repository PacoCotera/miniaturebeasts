// The stills of rewrite-overlay-2: the sealed screen with its large menu open (seed 6, nothing explored), and the same with New world armed (the first ✓ on its row), the
// pairs the lead looks at before and after the cover. The field menu over a place and over the map are in screens-1.mjs (in-place menu, fresh menu-on-map).
import { SET_OUT } from './lib.mjs';

const SEALED_MENU = [...SET_OUT.map((k) => 'ref:' + k), 'rw:confirm', 'rw:wait:1500', 'back', 'confirm', 'wait:800', 'confirm', 'wait:1500', 'back'];

export default [
  { id: 'sealed', keys: [...SEALED_MENU, 'shot:menu'] },
  { id: 'armed', keys: [...SEALED_MENU, 'down', 'down', 'down', 'down', 'down', 'confirm', 'wait:500', 'shot:new-world-armed'] },
];
