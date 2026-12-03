// The words her prints add to the message box and the bottom line (the reference's printsLine and dewWent, index.html f901589): what a print
// says of when she was there and where she went. Each composer takes the status record; the print's
// message number is data/prints.mjs's. Joined to their codes by ui/line-table.mjs. Pure: strings in, strings out.
import {
  PRINT_WENT_NONE, PRINT_WENT_ANY, PRINT_SAY_YDAY, PRINT_SAY_BOLTED, PRINT_SAY_WENT, PRINT_SAY_LEFT, PRINT_SAY_PART_MASK,
} from '../data/prints.mjs';
import { HINT_BED } from '../data/diet.mjs';
import {
  WORD_PRINTS_WAS_HERE, WORD_PRINTS_BOLTED, WORD_PRINTS_PAGE, WORD_PRINTS_BED, WORD_PRINTS_ANY, WORD_PRINTS_WENT, WORD_PRINTS_WHEN,
  WORD_PRINTS_WHEN_YDAY, WORD_PRINTS_LEFT_AT, WORD_PRINTS_PLACE,
} from '../data/prints-words.mjs';
import { loika_name } from '../data/loika-names.mjs';

// Where she went, as the dew's prints point: " and left for the reed bank in the morning"; nothing when they do not point.
function went_words(bits) {
  const went = (bits >> PRINT_SAY_WENT) & PRINT_SAY_PART_MASK;
  if (went === PRINT_WENT_NONE) return '';
  let place = WORD_PRINTS_ANY;
  if (went === HINT_BED) place = WORD_PRINTS_BED;
  else if (went !== PRINT_WENT_ANY) place = WORD_PRINTS_PLACE[went];
  return WORD_PRINTS_WENT[0] + place + WORD_PRINTS_WENT[1] + WORD_PRINTS_LEFT_AT[(bits >> PRINT_SAY_LEFT) & PRINT_SAY_PART_MASK];
}

// The line of a print: when she was there and where she went, or that she bolted.
function print_line(st) {
  const name = loika_name(st.names, st.msg_a);
  if ((st.msg_b >> PRINT_SAY_BOLTED) & 1) return name + WORD_PRINTS_BOLTED;
  const when = ((st.msg_b >> PRINT_SAY_YDAY) & 1) ? WORD_PRINTS_WHEN_YDAY : WORD_PRINTS_WHEN;
  return name + WORD_PRINTS_WAS_HERE + when[st.msg_b & PRINT_SAY_PART_MASK] + went_words(st.msg_b);
}

// A print read just now: the line, and that her page has it.
export function prints_read(st) {
  return print_line(st) + WORD_PRINTS_PAGE;
}

// A print read already: the line alone.
export function prints_again(st) {
  return print_line(st);
}
