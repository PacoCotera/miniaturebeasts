// The lines of her page that stand in the text column (the reference's drawHer, commit f901589): when and where she was met, then the
// "last seen" pair or her state. Pure: a record of rules/her.mjs in, words out; ui/herpage.mjs wraps and places them.
import { WORD_PARTS, word_of_land } from '../data/words.mjs';
import { HER_STATE_HOME } from '../data/her.mjs';
import { FROM_FLAG, FROM_NORTH, FROM_EAST, FROM_SOUTH } from '../data/log.mjs';
import {
  WORD_HER_MET, WORD_HER_TURN, WORD_HER_PLACE, WORD_HER_AT_FLAG, WORD_HER_FROM_FLAG, WORD_HER_WAYS,
  WORD_HER_FED, WORD_HER_ASLEEP, WORD_HER_IN_CASE, WORD_HER_SEEN, WORD_HER_GONE,
} from '../data/her-words.mjs';

// Where from the flag, in the editor's words.
function from_words(from) {
  if (from === FROM_FLAG) return WORD_HER_AT_FLAG;
  const way = from === FROM_NORTH ? 0 : from === FROM_EAST ? 1 : from === FROM_SOUTH ? 2 : 3;
  return WORD_HER_WAYS[way] + WORD_HER_FROM_FLAG[0];
}
// Her state in words, by HER_STATE_*: none, fed today, asleep in her pod, her pod in the Case. Gone home is not in the
// table: its words carry the expedition she went home in (state_words).
// she went home in.
const STATE_WORDS = ['', WORD_HER_FED, WORD_HER_ASLEEP, WORD_HER_IN_CASE];

function state_words(rec) {
  return rec.state === HER_STATE_HOME ? WORD_HER_GONE + rec.home_day : STATE_WORDS[rec.state];
}

// Fills `text` (an array, emptied first) with the lines in order: when she was met, where, her state or the day she was last seen, and
// the place she was last seen when that was today.
export function her_lines(rec, text) {
  text.length = 0;
  if (rec.met === 1) {
    const turn = rec.turn > 0 ? WORD_HER_TURN + rec.turn + WORD_HER_MET[1] : '';
    text.push(WORD_HER_MET[0] + rec.day + WORD_HER_MET[1] + turn + WORD_PARTS[rec.part]);
    text.push(WORD_HER_PLACE + word_of_land(rec.land, rec.hills) + WORD_HER_MET[1] + from_words(rec.from));
  }
  // her state takes the when-line of the "last seen" pair
  const state = state_words(rec);
  if (state !== '') text.push(state);
  else if (rec.seen === 1) {
    const when = WORD_HER_SEEN[rec.seen_today === 1 ? 1 : 2];
    text.push(WORD_HER_SEEN[0] + when + WORD_HER_MET[1] + WORD_HER_TURN + rec.seen_turn);
  }
  // the reference names the place only while its layout is at hand: the place seen today; an earlier day's gets no place line
  if (rec.seen === 1 && rec.seen_today === 1) text.push(WORD_HER_PLACE + word_of_land(rec.seen_land, rec.hills));
}
