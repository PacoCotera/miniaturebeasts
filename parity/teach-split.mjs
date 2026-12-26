// The message box of a press, split the way the reference's recordings hold it (rewrite-parity-teach-1). A plain recording is made on a page that draws no frame, and the reference calls teachFill()
// only from renderFrame, so the box holds the press's own note and never the standing teaching line. The rewrite's status fills both into one box: the standing line is the one status_fill gives
// msg_kind MSG_TEACH_FRUIT (only teach_fill sets that kind; a press's own note never has it); the reach view's "Press ✓ to go into this
// place" is the standing line MSG_TEACH_GO. So the message column compares the own note, and the standing line goes to its own `teach` column,
// compared on the recordings made with TEACH=1 (one teachFill() after each press).
import { MSG_TEACH_FRUIT, MSG_TEACH_GO, MSG_NONE } from '../src/data/codes.mjs';

// st: the rewrite's status record; text: (status record) => the box's words. Returns the press's own note and the standing line, each '' when the box holds none of that kind.
export function message_split(st, text) {
  if (st.msg_kind !== MSG_TEACH_FRUIT && st.msg_kind !== MSG_TEACH_GO) return { own: text(st), standing: '' };
  return { own: text({ ...st, msg_kind: MSG_NONE }), standing: text(st) };
}

// The standing lines the reference draws and the released game does not (main-health-rows-2: "A Loika keeps to the meadow, <way>",
// "<name> eats fruit · pick it from a bush", "<name> · Read her prints"). Where the released game's standing line is empty the check
// expects empty, not the reference's line; where the game says anything else the reference's line still stands as the expected one.
const RELEASED_SILENT = [/^A Loika keeps to the meadow, [a-z-]+$/, /^.+ eats fruit · pick it from a bush$/, /^.+ · Read her prints$/];

// The columns of one press: [name, reference's words, rewrite's words]. `teach` only when the reference's press was recorded with a frame (ref_teach is a string, not undefined).
export function message_columns(ref_msg, ref_teach, split) {
  const columns = [['message', ref_msg, split.own]];
  if (ref_teach !== undefined) columns.push(['teach', split.standing === '' && RELEASED_SILENT.some((re) => re.test(ref_teach)) ? '' : ref_teach, split.standing]);
  return columns;
}
