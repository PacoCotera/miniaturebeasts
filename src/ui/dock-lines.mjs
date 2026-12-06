// The words of the dock in the message box: what the freeze says, and what the Station says when it has taken the crates. Joined to their
// MSG_ codes by ui/line-table.mjs. Pure: strings in, strings out.
import { WORD_DOCK_SAY, WORD_STATION_HAS, WORD_STATION_HAS_PODS, WORD_STATION_HAS_SUPPLIES } from '../data/dock-words.mjs';

export function dock_say(st) {
  return WORD_DOCK_SAY[st.msg_a] || WORD_DOCK_SAY[0];
}

// "The Station has them · 2 pods" (msg_a: the pods in the crates it took), "· the supplies" when the crates held none.
export function dock_station_has(st) {
  if (st.msg_a === 0) return WORD_STATION_HAS + WORD_STATION_HAS_SUPPLIES;
  return WORD_STATION_HAS + st.msg_a + WORD_STATION_HAS_PODS[st.msg_a === 1 ? 0 : 1];
}
