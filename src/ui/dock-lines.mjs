// The words of the dock in the message box: what the freeze says. Joined to MSG_DOCKED by ui/line-table.mjs. Pure: strings in, strings out.
import { WORD_DOCK_SAY } from '../data/dock-words.mjs';

export function dock_say(st) {
  return WORD_DOCK_SAY[st.msg_a] || WORD_DOCK_SAY[0];
}
