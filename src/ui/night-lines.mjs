// The words the night adds to the message box: the lines of feeding, dusk and night on a fed day, first light and taking her up. Each composer takes the status record.
// Joined to their codes by ui/line-table.mjs. Pure: strings in, strings out.
import {
  WORD_FED, WORD_DUSK_FED_ONE, WORD_DUSK_FED_MANY, WORD_NIGHT_FED, WORD_NIGHT_FED_MANY, WORD_NIGHT_WOKEN, WORD_WOKE_SET, WORD_TOOK_HER, WORD_ONE_SLEEPER,
} from '../data/night-words.mjs';
import { loika_name } from '../data/loika-names.mjs';

export function night_fed(st) {
  return loika_name(st.names, st.msg_a) + WORD_FED;
}

export function night_dusk_fed(st) {
  if (st.msg_b <= 1) return WORD_DUSK_FED_ONE[0] + loika_name(st.names, st.msg_a) + WORD_DUSK_FED_ONE[1];
  return WORD_DUSK_FED_MANY[0] + loika_name(st.names, st.msg_a) + WORD_DUSK_FED_MANY[1] + (st.msg_b - 1) + WORD_DUSK_FED_MANY[2] + (st.msg_b > 2 ? WORD_DUSK_FED_MANY[3] : '') + WORD_DUSK_FED_MANY[4];
}

export function night_night_fed(st) {
  return WORD_NIGHT_FED[0] + loika_name(st.names, st.msg_a) + WORD_NIGHT_FED[1];
}

export function night_night_fed_more(st) {
  return WORD_NIGHT_FED_MANY[0] + loika_name(st.names, st.msg_a) + WORD_NIGHT_FED_MANY[1] + st.msg_b + WORD_NIGHT_FED_MANY[2] + (st.msg_b > 1 ? WORD_NIGHT_FED_MANY[3] : '') + WORD_NIGHT_FED_MANY[4];
}

export function night_night_woken(st) {
  return WORD_NIGHT_WOKEN[0] + loika_name(st.names, st.msg_a) + WORD_NIGHT_WOKEN[1];
}

export function night_woke_set(st) {
  return loika_name(st.names, st.msg_a) + WORD_WOKE_SET;
}

export function night_took_her(st) {
  return loika_name(st.names, st.msg_a) + WORD_TOOK_HER[0];
}

export function night_one_sleeper(st) {
  return WORD_ONE_SLEEPER[0] + loika_name(st.names, st.msg_a) + WORD_ONE_SLEEPER[1];
}
