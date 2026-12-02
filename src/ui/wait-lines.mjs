// The message box's line for a wait that changed the weather: the parts (data/wait-words.mjs) in the message numbers a and b,
// two to a number, joined by " · " with the first letter a capital. Joined to MSG_WAIT_WORDS by ui/line-table.mjs.
// Pure: strings in, strings out.
import { WAIT_WORDS, WAIT_WAY_WORDS, WAIT_CODE_MASK, WAIT_WAY_SHIFT } from '../data/wait-words.mjs';
import { MID, text_cap } from './text.mjs';

function part_text(part) {
  return WAIT_WORDS[part & WAIT_CODE_MASK] + WAIT_WAY_WORDS[part >> WAIT_WAY_SHIFT];
}

export function wait_lines(st) {
  let line = '';
  for (let k = 0; k < 4; k++) {
    const part = ((k < 2 ? st.msg_a : st.msg_b) >> (8 * (k & 1))) & 255;
    if (part !== 0) line += (line === '' ? '' : MID) + part_text(part);
  }
  return text_cap(line);
}
