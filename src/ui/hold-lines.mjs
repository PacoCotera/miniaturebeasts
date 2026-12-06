// The words the hold adds to the message box: the push and full lines, and the list of what is in sight to take. Each composer takes (st,
// land): the status record and the place's word in lower case. Joined to their codes by ui/line-table.mjs. Pure: strings in, strings out.
import { WAY_CLOSE } from '../data/walk.mjs';
import { LEFT_KINDS, LEFT_WAY_BASE, LEFT_COUNT_BASE } from '../data/hold.mjs';
import { WORD_PUSHED_MAT, WORD_PUSHED_FIND, WORD_MATS, WORD_FULL, WORD_LEFT_ONE, WORD_LEFT_MANY } from '../data/hold-words.mjs';
import { WORD_CLOSE_BY, WORD_WAY, WORD_EXPLORED } from '../data/words.mjs';
import { MID, text_cap } from './text.mjs';

const LIST_ROOM = 44;   // the reference's leftPhrase room: a list stops adding kinds once it is longer than this

// "a pod north", "2 pushed slabs close by", "fruit north": one kind with its count and the way to its nearest.
export function hold_left_phrase(kind, count, way) {
  const word = count === 1 ? WORD_LEFT_ONE[kind] : count + ' ' + WORD_LEFT_MANY[kind];
  return word + ' ' + (way === WAY_CLOSE ? WORD_CLOSE_BY : WORD_WAY[way]);
}

// The Call's list: each kind in turn, "a pod north, fruit west", stopping when the line grows past the room.
function call_list(st) {
  let out = '';
  let counts = st.msg_b;
  let ways = Math.floor(st.msg_a / 2);
  for (let k = 0; k < LEFT_KINDS; k++) {
    const count = counts % LEFT_COUNT_BASE[k];
    const way = ways % LEFT_WAY_BASE;
    counts = Math.floor(counts / LEFT_COUNT_BASE[k]);
    ways = Math.floor(ways / LEFT_WAY_BASE);
    if (count === 0) continue;
    const part = hold_left_phrase(k, count, way);
    const text = out === '' ? part : out + ', ' + part;
    if (out !== '' && text.length > LIST_ROOM) break;
    out = text;
  }
  return out;
}

export function hold_call_left(st, land) {
  const list = call_list(st);
  return (st.msg_a % 2) ? text_cap(land) + MID + WORD_EXPLORED + MID + list : text_cap(list);
}

export function hold_push_mat(st) {
  return WORD_PUSHED_MAT[0] + st.msg_a + WORD_PUSHED_MAT[1];
}

export function hold_push_find(st) {
  return WORD_PUSHED_FIND[0] + st.msg_a + WORD_PUSHED_FIND[1];
}

export function hold_full(st) {
  return WORD_FULL[0] + WORD_MATS[st.msg_a] + WORD_FULL[1];
}
