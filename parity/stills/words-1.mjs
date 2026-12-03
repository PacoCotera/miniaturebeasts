// The stills of rewrite-screens-words-1: the Log, the first place and its menu, the sealed screen. The in-place ones start from a fresh reference game gone in (the save is made once).
import { SET_OUT, FIRST_PLACE, menu_to } from './lib.mjs';

export default [
  // the Log from the menu in the first place: the entry of the Loika met, the check button on it
  { id: 'log', save: FIRST_PLACE, keys: [...menu_to('log'), 'confirm', 'shot:log'] },
  { id: 'place', save: FIRST_PLACE, keys: ['shot:first', 'back', 'shot:menu'] },
  // End expedition on the reach view with nothing walked (the map's menu: End expedition, then its Case card): the sealed screen "Nothing explored". A fresh page on both sides:
  // a save taken on the reach view opens the rewrite in the place, so this one is played from the start, each side with its own waits.
  { id: 'sealed', keys: [...SET_OUT.map((k) => 'ref:' + k), 'rw:confirm', 'rw:wait:1500', 'back', 'confirm', 'wait:800', 'confirm', 'wait:1500', 'shot:sealed'] },
];
