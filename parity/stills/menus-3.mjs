// The stills of rewrite-screens-menus-3: the sealed screen with its large menu open (seed 6, nothing explored), the pair the lead asked
// for before and after the box's position and the dimmed report words.
import { SET_OUT } from './lib.mjs';

export default [
  { id: 'sealed', keys: [...SET_OUT.map((k) => 'ref:' + k), 'rw:confirm', 'rw:wait:1500', 'back', 'confirm', 'wait:800', 'confirm', 'wait:1500', 'back', 'shot:sealed-menu'] },
];
