// The words the night adds to the bottom line and the message box: the check button's labels in front of a Loika with fruit and in front of her pod, and the lines of feeding, dusk and night on a fed day, first light and
// taking her up. Pure: strings in, strings out. Called from ui/lines.mjs, which holds the rest of the lines.
import {
  CHECK_OFFER, CHECK_TAKE_HER, CHECK_ONE_SLEEPER, MSG_FED, MSG_DUSK_FED, MSG_NIGHT_FED, MSG_NIGHT_FED_MORE, MSG_NIGHT_WOKEN, MSG_WOKE_SET, MSG_TOOK_HER, MSG_ONE_SLEEPER,
} from '../data/night.mjs';
import {
  WORD_CHECK_OFFER, WORD_CHECK_TAKE_HER, WORD_CHECK_ONE_SLEEPER, WORD_FED, WORD_DUSK_FED_ONE, WORD_DUSK_FED_MANY, WORD_NIGHT_FED, WORD_NIGHT_FED_MANY, WORD_NIGHT_WOKEN, WORD_WOKE_SET, WORD_TOOK_HER, WORD_ONE_SLEEPER,
} from '../data/night-words.mjs';
import { loika_name } from '../data/loika-names.mjs';

export function night_check(code) {
  if (code === CHECK_OFFER) return WORD_CHECK_OFFER;
  if (code === CHECK_TAKE_HER) return WORD_CHECK_TAKE_HER;
  if (code === CHECK_ONE_SLEEPER) return WORD_CHECK_ONE_SLEEPER;
  return '';
}

// The message box's line for the night's codes, or '' when the code is not one of them.
export function night_message(st) {
  const kind = st.msg_kind;
  if (kind === MSG_FED) return loika_name(st.msg_a) + WORD_FED;
  if (kind === MSG_DUSK_FED) {
    if (st.msg_b <= 1) return WORD_DUSK_FED_ONE[0] + loika_name(st.msg_a) + WORD_DUSK_FED_ONE[1];
    return WORD_DUSK_FED_MANY[0] + loika_name(st.msg_a) + WORD_DUSK_FED_MANY[1] + (st.msg_b - 1) + WORD_DUSK_FED_MANY[2] + (st.msg_b > 2 ? WORD_DUSK_FED_MANY[3] : '') + WORD_DUSK_FED_MANY[4];
  }
  if (kind === MSG_NIGHT_FED) return WORD_NIGHT_FED[0] + loika_name(st.msg_a) + WORD_NIGHT_FED[1];
  if (kind === MSG_NIGHT_FED_MORE) return WORD_NIGHT_FED_MANY[0] + loika_name(st.msg_a) + WORD_NIGHT_FED_MANY[1] + st.msg_b + WORD_NIGHT_FED_MANY[2] + (st.msg_b > 1 ? WORD_NIGHT_FED_MANY[3] : '') + WORD_NIGHT_FED_MANY[4];
  if (kind === MSG_NIGHT_WOKEN) return WORD_NIGHT_WOKEN[0] + loika_name(st.msg_a) + WORD_NIGHT_WOKEN[1];
  if (kind === MSG_WOKE_SET) return loika_name(st.msg_a) + WORD_WOKE_SET;
  if (kind === MSG_TOOK_HER) return loika_name(st.msg_a) + WORD_TOOK_HER[0];
  if (kind === MSG_ONE_SLEEPER) return WORD_ONE_SLEEPER[0] + loika_name(st.msg_a) + WORD_ONE_SLEEPER[1];
  return '';
}
