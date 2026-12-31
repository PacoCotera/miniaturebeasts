// The map's layer switch (docs/map.md): which of the four states the marks are in, and the words that name it on the bottom line.
// The state is the screen's: it lives while the page lives, the map opening does not reset it, and nothing here is saved or reaches the
// rules. It has its own module because the map's own (ui/map.mjs) draws the menu's line through ui/screen.mjs, which has to name the state
// on the start map and the reach view too.
import { MAP_SHOW } from '../data/map.mjs';
import { WORD_LAYER_STATE, WORD_LAYER_HOLD, WORD_LAYER_HOLD_SHORT } from '../data/map-words.mjs';
import { MID } from './text.mjs';

const state = new Uint8Array(1);   // the index into MAP_SHOW, one byte: All marks first (0)

// The bits of the groups the marks are drawn in, for the drawer (render/map.mjs).
export function map_layers() {
  return MAP_SHOW[state[0]];
}

// Holding Call steps to the next state, and from the last to the first.
export function map_hold() {
  state[0] = (state[0] + 1) % MAP_SHOW.length;
}

// The menu's Map line, longest first: the state, what Call does here (`call`, empty where the line says none), the key as "hold Call ·
// layers" and as "hold · layers"; then the state with the key, then the state alone.
export function map_layers_forms(call) {
  const name = WORD_LAYER_STATE[state[0]];
  const tails = [name + MID + WORD_LAYER_HOLD, name + MID + WORD_LAYER_HOLD_SHORT, name];
  if (call === '') return tails;
  return [name + MID + call + MID + WORD_LAYER_HOLD, name + MID + call + MID + WORD_LAYER_HOLD_SHORT, tails[0], name];
}

// The line of the start map and the reach view, which say things of their own (the place, the storm, what lies ahead): each of their
// forms, longest first, with the state's words after it, as many of them as fit; then the forms as they are. A form that holds one of
// `keep` (a word or a list of words the line must not lose: the start's "no warm stone here today", "toward the Cliffs") is tried bare
// after its own tails, before the shorter forms.
export function map_layers_join(forms, keep = []) {
  const tails = map_layers_forms('');
  const words = [].concat(keep).filter((word) => word !== '');
  const kept = (form) => words.some((word) => form.includes(word));
  return forms.flatMap((form) => [...tails.map((tail) => form + MID + tail), ...(kept(form) ? [form] : [])])
    .concat(forms.filter((form) => !kept(form)));
}
