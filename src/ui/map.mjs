// The map screen opened from the field's menu: its own state (open, which size) and its bottom line. The picture is render/map.mjs's,
// drawn into the view; nothing here changes the game, spends light or is saved.
// Call changes between the reach and the whole land; back closes the map back to the field.
import { ACT_CALL, ACT_BACK } from '../data/codes.mjs';
import { MAP_SIZE_REACH, MAP_SIZE_WHOLE } from '../data/map.mjs';
import { WORD_MAP_CLOSE, WORD_MAP_CALL_WHOLE, WORD_MAP_CALL_CLOSER } from '../data/map-words.mjs';
import { screen_line_set } from './screen.mjs';

const st = { open: 0, size: MAP_SIZE_REACH };

export function map_is_open() {
  return st.open;
}

// The size the map is shown at: it opens at the reach, and the reach view before a place is the reach.
export function map_size() {
  return st.open === 1 ? st.size : MAP_SIZE_REACH;
}

export function map_open() {
  st.open = 1;
  st.size = MAP_SIZE_REACH;
}

// One press on the map: Call changes the size, back closes it. Every other key does nothing here.
export function map_key(action) {
  if (action === ACT_BACK) st.open = 0;
  else if (action === ACT_CALL) st.size = st.size === MAP_SIZE_REACH ? MAP_SIZE_WHOLE : MAP_SIZE_REACH;
}

// The bottom line while the map is up: back closes it, Call says what it changes to.
export function map_line_show() {
  screen_line_set('', WORD_MAP_CLOSE, false, [st.size === MAP_SIZE_REACH ? WORD_MAP_CALL_WHOLE : WORD_MAP_CALL_CLOSER]);
}
