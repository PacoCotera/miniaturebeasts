// The words the hold adds to the top bar, the bottom line and the message box: the check button's labels for a slab and a pod, the push and full lines, and the list of what is in sight to take.
// Pure: strings in, strings out. Called from ui/lines.mjs, which holds the rest of the lines.
import { WAY_CLOSE } from '../data/walk.mjs';
import {
  CHECK_PUSH, CHECK_TAKE_MAT, CHECK_TAKE_FIND, CHECK_POD, MSG_BLOCK_SLAB, MSG_BLOCK_POD, MSG_SLAB_BUDGE, MSG_PUSH_POD, MSG_PUSH_MAT, MSG_PUSH_FIND, MSG_FULL, MSG_CALL_LEFT, MSG_TOOK_POD, LEFT_KINDS,
} from '../data/hold.mjs';
import {
  WORD_CHECK_PUSH, WORD_CHECK_TAKE_MAT, WORD_CHECK_TAKE_FIND, WORD_CHECK_POD, WORD_BLOCK_SLAB, WORD_BLOCK_POD, WORD_SLAB_BUDGE, WORD_PUSHED_POD, WORD_PUSHED_MAT, WORD_PUSHED_FIND, WORD_TOOK_POD,
  WORD_MATS, WORD_FULL, WORD_LEFT_ONE, WORD_LEFT_MANY,
} from '../data/hold-words.mjs';
import { WORD_CLOSE_BY, WORD_WAY, WORD_EXPLORED } from '../data/words.mjs';

const MID = ' · ';
const LIST_ROOM = 44;   // the reference's leftPhrase room: a list stops adding kinds once it is longer than this

export function hold_check(code) {
  if (code === CHECK_PUSH) return WORD_CHECK_PUSH;
  if (code === CHECK_TAKE_MAT) return WORD_CHECK_TAKE_MAT;
  if (code === CHECK_TAKE_FIND) return WORD_CHECK_TAKE_FIND;
  if (code === CHECK_POD) return WORD_CHECK_POD;
  return '';
}

// "a pod north", "2 pushed slabs close by", "fruit north": one kind with its count and the way to its nearest.
export function hold_left_phrase(kind, count, way) {
  const word = count === 1 ? WORD_LEFT_ONE[kind] : count + ' ' + WORD_LEFT_MANY[kind];
  return word + ' ' + (way === WAY_CLOSE ? WORD_CLOSE_BY : WORD_WAY[way]);
}

// The Call's list: each kind in turn, "a pod north, fruit west", stopping when the line grows past the room.
function call_list(st) {
  let out = '';
  for (let k = 0; k < LEFT_KINDS; k++) {
    const count = (st.msg_b >> (1 + 4 * k)) & 15;
    if (count === 0) continue;
    const part = hold_left_phrase(k, count, (st.msg_a >> (4 * k)) & 15);
    const text = out === '' ? part : out + ', ' + part;
    if (out !== '' && text.length > LIST_ROOM) break;
    out = text;
  }
  return out;
}

// The message box's line for the hold's codes, or '' when the code is not one of them. cap: the first letter capitalised; land: the place's word.
export function hold_message(st, land, cap) {
  const kind = st.msg_kind;
  if (kind === MSG_BLOCK_SLAB) return WORD_BLOCK_SLAB;
  if (kind === MSG_BLOCK_POD) return WORD_BLOCK_POD;
  if (kind === MSG_SLAB_BUDGE) return WORD_SLAB_BUDGE;
  if (kind === MSG_PUSH_POD) return WORD_PUSHED_POD;
  if (kind === MSG_TOOK_POD) return WORD_TOOK_POD;
  if (kind === MSG_PUSH_MAT) return WORD_PUSHED_MAT[0] + st.msg_a + WORD_PUSHED_MAT[1];
  if (kind === MSG_PUSH_FIND) return WORD_PUSHED_FIND[0] + st.msg_a + WORD_PUSHED_FIND[1];
  if (kind === MSG_FULL) return WORD_FULL[0] + WORD_MATS[st.msg_a] + WORD_FULL[1];
  if (kind === MSG_CALL_LEFT) {
    const list = call_list(st);
    return (st.msg_b & 1) ? cap(land) + MID + WORD_EXPLORED + MID + list : cap(list);
  }
  return '';
}
