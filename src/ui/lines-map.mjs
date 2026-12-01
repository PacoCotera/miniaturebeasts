// The words of the maps and the edge for the bars and the message box: the maps' check labels, the line that says what the next step across an edge costs, and the messages of an edge and of the map. Pure: strings in,
// strings out, no LVGL call. The sentences are the editor's, by code (data/words.mjs).
import {
  MSG_RANGE, MSG_NOT_ABOARD, MSG_CROSS_STEEP, MSG_PLACE_NAMED, MSG_SHORE, MSG_NEXT_DOOR, CHECK_SET_OUT, CHECK_ENTER,
} from '../data/expedition.mjs';
import { COST_MAP_STEP } from '../data/day.mjs';
import { WORD_EDGE_COST, WORD_CHECK_START, WORD_CHECK_GO_IN, WORD_RANGE, WORD_NOT_ABOARD, WORD_CROSS_STEEP, WORD_SHORE, WORD_NEXT_DOOR } from '../data/words.mjs';

// The check button's label on the start map and the reach view, or empty.
export function lines_map_check(st) {
  if (st.check === CHECK_SET_OUT) return WORD_CHECK_START;
  if (st.check === CHECK_ENTER) return WORD_CHECK_GO_IN;
  return '';
}

// Facing an edge the next step crosses, the bottom line says what it costs, alone. Empty otherwise.
export function lines_map_edge(st) {
  return st.edge ? COST_MAP_STEP + WORD_EDGE_COST : '';
}

// The message box for the codes of this step; empty for any other. land: the place's word, lower case.
export function lines_map_message(st, land) {
  const kind = st.msg_kind;
  if (kind === MSG_RANGE) return WORD_RANGE;
  if (kind === MSG_NOT_ABOARD) return WORD_NOT_ABOARD;
  if (kind === MSG_CROSS_STEEP) return WORD_CROSS_STEEP;
  if (kind === MSG_SHORE) return WORD_SHORE;
  if (kind === MSG_NEXT_DOOR) return WORD_NEXT_DOOR[0] + (st.msg_a === 0 ? WORD_NEXT_DOOR[1] : st.msg_a + (st.msg_a === 1 ? WORD_NEXT_DOOR[2] : WORD_NEXT_DOOR[3]));
  if (kind === MSG_PLACE_NAMED) return land.length === 0 ? land : land[0].toUpperCase() + land.slice(1);
  return '';
}
