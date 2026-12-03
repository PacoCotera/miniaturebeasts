// The words of the maps and the edge for the bars and the message box: the line that says what the next step across an edge costs, and the
// messages of the map that need numbers or the place's word. Pure: strings in, strings out, no LVGL call. The sentences are the editor's,
// by code (data/words.mjs). Joined to their codes by ui/line-table.mjs.
import { COST_MAP_STEP } from '../data/day.mjs';
import { WORD_EDGE_COST, WORD_NEXT_DOOR } from '../data/words.mjs';
import { WORD_STORM_IN, WORD_STORM_BEHIND, WORD_STORM_ACTIONS } from '../data/map-words.mjs';
import { GAP_NONE, GAP_IN, GAP_BEHIND } from '../data/weather.mjs';
import { text_cap } from './text.mjs';

// Facing an edge the next step crosses, the bottom line says what it costs, alone. Empty otherwise.
export function lines_map_edge(st) {
  return st.edge ? COST_MAP_STEP + WORD_EDGE_COST : '';
}

// The Call's round reached next door: how many cells it lifted a part of, or the plain line when none is counted.
export function lines_map_next_door(st) {
  return WORD_NEXT_DOOR[0] + (st.msg_a === 0 ? WORD_NEXT_DOOR[1] : st.msg_a + (st.msg_a === 1 ? WORD_NEXT_DOOR[2] : WORD_NEXT_DOOR[3]));
}

// The start map's storm words for the cell under the cursor (status.storm, rules/weather.mjs weather_start_gap): empty when there is no storm
// to speak of.
export function lines_map_storm(gap) {
  if (gap === GAP_NONE) return '';
  if (gap === GAP_IN) return WORD_STORM_IN;
  if (gap === GAP_BEHIND) return WORD_STORM_BEHIND;
  return WORD_STORM_ACTIONS[0] + gap + (gap === 1 ? WORD_STORM_ACTIONS[1] : WORD_STORM_ACTIONS[2]);
}

// The place's name, the first time he is in it. land: the place's word, lower case.
export function lines_map_place_named(st, land) {
  return text_cap(land);
}
