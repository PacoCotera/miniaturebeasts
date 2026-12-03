// The words the stone family adds to the message box and the check button: each composer takes (st, land), the status record and the
// place's word, and the codes are joined to them in ui/line-table.mjs. The words are data/pieces-words.mjs's, copied from the reference.
// Pure: strings in, strings out.
import { WORD_MATS } from '../data/hold-words.mjs';
import {
  WORD_TOOK_CHARGE, WORD_TOOK_ESSENCE, WORD_READ_MARK, WORD_PRESS_NO_ROOM, WORD_STONE_KEEPS, WORD_MARK_CTX, WORD_MARK_CTX_SHORT,
} from '../data/pieces-words.mjs';

export function pieces_took_charge(st) {
  return WORD_TOOK_CHARGE[0] + st.msg_a + WORD_TOOK_CHARGE[1];
}

export function pieces_took_essence(st) {
  return WORD_TOOK_ESSENCE[0] + st.msg_a + WORD_TOOK_ESSENCE[1];
}

export function pieces_read_mark(st) {
  return WORD_READ_MARK[0] + st.msg_a + WORD_READ_MARK[1];
}

export function pieces_press_no_room(st) {
  return WORD_PRESS_NO_ROOM[0] + st.msg_a + WORD_PRESS_NO_ROOM[1];
}

export function pieces_stone_keeps(st) {
  return WORD_STONE_KEEPS[0] + WORD_MATS[st.msg_a] + WORD_STONE_KEEPS[1];
}

// The two context forms beside the label of a read ("strike mark · +3 Data", then "+3 Data"): count is the Data the read would
// add (status check_a).
export function pieces_mark_ctx(count) {
  return [WORD_MARK_CTX[0] + count + WORD_MARK_CTX[1], WORD_MARK_CTX_SHORT[0] + count + WORD_MARK_CTX_SHORT[1]];
}
