// The words of his Rupar's digs (msg_a: 0 a way up, 1 a way down; msg_b: the line 0 to 3, the last as the way opens).
// Pure: strings in, strings out. Joined to MSG_DIG_LINE by ui/line-table.mjs.
import { WORD_DIG_UP, WORD_DIG_DOWN } from '../data/words.mjs';

export function dig_line(st) {
  return (st.msg_a === 0 ? WORD_DIG_UP : WORD_DIG_DOWN)[st.msg_b];
}
