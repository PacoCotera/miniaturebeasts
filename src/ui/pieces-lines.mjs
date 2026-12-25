// The words the stone family adds to the message box and the check button: each composer takes (st, land), the status record and the
// place's word, and the codes are joined to them in ui/line-table.mjs. The words are data/pieces-words.mjs's, copied from the reference.
// Pure: strings in, strings out.
import { WORD_MATS } from '../data/hold-words.mjs';
import {
  WORD_TOOK_CHARGE, WORD_TOOK_ESSENCE, WORD_READ_MARK, WORD_PRESS_NO_ROOM, WORD_STONE_KEEPS, WORD_MARK_CTX, WORD_MARK_CTX_SHORT,
} from '../data/pieces-words.mjs';
import { WORD_LM_NO_NAME, WORD_LM_PAID, WORD_LM_MORE, WORD_LM_WAITS, WORD_LM_WAITS_END, WORD_LM_MORE_WAITS } from '../data/map-words.mjs';
import { LANDMARK_DATA } from '../data/marks.mjs';

export function pieces_took_charge(st) {
  return WORD_TOOK_CHARGE[0] + st.msg_a + WORD_TOOK_CHARGE[1];
}

export function pieces_took_essence(st) {
  return WORD_TOOK_ESSENCE[0] + st.msg_a + WORD_TOOK_ESSENCE[1];
}

export function pieces_read_mark(st) {
  return WORD_READ_MARK[0] + st.msg_a + WORD_READ_MARK[1];
}

// A landmark paid: "<Name> · found · +3 Data" (the name is st.lm_name; none: "A landmark"), or "3 landmarks found · +9 Data".
export function pieces_landmark_paid(st) {
  if (st.msg_a > 1) return st.msg_a + WORD_LM_MORE[0] + st.msg_a * LANDMARK_DATA + WORD_LM_MORE[1];
  return (st.lm_name === '' ? WORD_LM_NO_NAME : st.lm_name) + WORD_LM_PAID + LANDMARK_DATA + WORD_READ_MARK[1];
}

// A found landmark that finds no room: "<Name> · found" and, on a second line, "3 Data when there is room" (none: "A landmark"),
// or for several "3 landmarks found" and "9 Data when there is room".
export function pieces_landmark_waits(st) {
  if (st.msg_a > 1) return st.msg_a + WORD_LM_MORE_WAITS + st.msg_a * LANDMARK_DATA + WORD_LM_WAITS_END;
  return (st.lm_name === '' ? WORD_LM_NO_NAME : st.lm_name) + WORD_LM_WAITS + LANDMARK_DATA + WORD_LM_WAITS_END;
}

export function pieces_press_no_room(st) {
  return WORD_PRESS_NO_ROOM[0] + st.msg_a + WORD_PRESS_NO_ROOM[1];
}

export function pieces_stone_keeps(st) {
  return WORD_STONE_KEEPS[0] + WORD_MATS[st.msg_a] + WORD_STONE_KEEPS[1];
}

// The two context forms beside the label of a read ("strike mark · +3 Data", then "+3 Data"): count is the Data
// the read would add (status check_a).
export function pieces_mark_ctx(count) {
  return [WORD_MARK_CTX[0] + count + WORD_MARK_CTX[1], WORD_MARK_CTX_SHORT[0] + count + WORD_MARK_CTX_SHORT[1]];
}
