// The words of the maps and the edge for the bars and the message box: the line that says what the next step across an edge costs, and the
// messages of the map that need numbers or the place's word. Pure: strings in, strings out, no LVGL call. The sentences are the editor's,
// by code (data/words.mjs). Joined to their codes by ui/line-table.mjs.
import { COST_MAP_STEP } from '../data/day.mjs';
import { WORD_EDGE_COST, WORD_NEXT_DOOR } from '../data/words.mjs';
import { text_cap } from './text.mjs';

// Facing an edge the next step crosses, the bottom line says what it costs, alone. Empty otherwise.
export function lines_map_edge(st) {
  return st.edge ? COST_MAP_STEP + WORD_EDGE_COST : '';
}

// The Call's round reached next door: how many cells it lifted a part of, or the plain line when none is counted.
export function lines_map_next_door(st) {
  return WORD_NEXT_DOOR[0] + (st.msg_a === 0 ? WORD_NEXT_DOOR[1] : st.msg_a + (st.msg_a === 1 ? WORD_NEXT_DOOR[2] : WORD_NEXT_DOOR[3]));
}

// The place's name, the first time he is in it. land: the place's word, lower case.
export function lines_map_place_named(st, land) {
  return text_cap(land);
}
