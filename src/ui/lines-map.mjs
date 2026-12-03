// The words of the maps and the edge for the bars and the message box: the line that says what the next step across an edge costs, and the
// messages of the map that need numbers or the place's word. Pure: strings in, strings out, no LVGL call. The sentences are the editor's,
// by code (data/words.mjs). Joined to their codes by ui/line-table.mjs.
import { COST_MAP_STEP } from '../data/day.mjs';
import { WORD_EDGE_COST, WORD_NEXT_DOOR, WORD_LAND_NAME, WORD_EXPLORED } from '../data/words.mjs';
import {
  WORD_STORM_IN, WORD_STORM_BEHIND, WORD_STORM_ACTIONS, WORD_MAP_AHEAD, WORD_MAP_CLIFF, WORD_MAP_FOG, WORD_MAP_RANGE_EDGE,
} from '../data/map-words.mjs';
import { AHEAD_NONE, AHEAD_LAND, AHEAD_FOG } from '../data/map.mjs';
import { GAP_NONE, GAP_IN, GAP_BEHIND } from '../data/weather.mjs';
import { text_cap, MID } from './text.mjs';

// Facing an edge the next step crosses, the bottom line says what it costs, alone. Empty otherwise.
export function lines_map_edge(st) {
  return st.edge ? COST_MAP_STEP + WORD_EDGE_COST : '';
}

// The Call's round reached next door: how many cells it lifted a part of, or the plain line when none is counted.
export function lines_map_next_door(st) {
  return WORD_NEXT_DOOR[0] + (st.msg_a === 0 ? WORD_NEXT_DOOR[1] : st.msg_a + (st.msg_a === 1 ? WORD_NEXT_DOOR[2] : WORD_NEXT_DOOR[3]));
}

// The start map's storm words for the cell under the cursor (status.storm, rules/weather.mjs weather_start_gap); empty with no storm.
export function lines_map_storm(gap) {
  if (gap === GAP_NONE) return '';
  if (gap === GAP_IN) return WORD_STORM_IN;
  if (gap === GAP_BEHIND) return WORD_STORM_BEHIND;
  return WORD_STORM_ACTIONS[0] + gap + (gap === 1 ? WORD_STORM_ACTIONS[1] : WORD_STORM_ACTIONS[2]);
}

// The start map's middle: the place and the storm's words (the reference's first-placement forms), the storm alone, then the place.
export function lines_map_start(st, land) {
  const storm = lines_map_storm(st.storm);
  return storm === '' ? [land] : [land + MID + storm, storm, land];
}

// What lies in the cell he faces (status.ahead, rules/map-ahead.mjs): its land, "fog" while the map does not show it, or the reach's edge.
function beyond_words(st) {
  if (st.ahead === AHEAD_LAND) return WORD_LAND_NAME[st.ahead_land];
  return st.ahead === AHEAD_FOG ? WORD_MAP_FOG : WORD_MAP_RANGE_EDGE;
}

// The reach view's middle (the reference's mapContext without the signs): where he stands, then the cell he faces and the side to it,
// longest first; a side that does not open is never cut away, the cell beyond goes first. land: the place's word, lower case.
export function lines_map_reach(st, land) {
  const here = st.walked ? land + MID + WORD_EXPLORED : land;
  if (st.ahead === AHEAD_NONE) return [here];
  const cliff = st.ahead_cliff ? WORD_MAP_CLIFF : '';
  const full = WORD_MAP_AHEAD + (cliff ? cliff + MID + beyond_words(st) : beyond_words(st));
  if (!cliff) return [here + MID + full, full, here];
  const short = WORD_MAP_AHEAD + cliff;
  return [here + MID + full, full, here + MID + short, short, cliff, here];
}

// The place's name, the first time he is in it. land: the place's word, lower case.
export function lines_map_place_named(st, land) {
  return text_cap(land);
}
