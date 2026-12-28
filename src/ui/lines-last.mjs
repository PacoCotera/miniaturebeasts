// The goal band's last-seen line (the reference's WORDS.target.line): the Loika's name, where he last saw her from where he stands and the
// place's name. Pure: strings in, strings out.
import {
  WORD_WAY, WORD_LAST_SEEN, WORD_LAST_HERE, WORD_LAST_IN, WORD_LAST_ON,
  WORD_LAND_HEATH, WORD_HEARD, WORD_PRINTS_LEAD } from '../data/words.mjs';
import { HUD_BAND_ROOM } from '../data/hud.mjs';
import { LAST_NO_WAY } from '../data/codes.mjs';
import { loika_name } from '../data/loika-names.mjs';
import { MID } from './text.mjs';
import { type_w, type_clean } from './type.mjs';

// The words that lead the side when she is heard ("heard to the ") or her prints lead on ("her prints lead "); '' for neither.
function lead_word(st) {
  if (st.goal_heard === 1) return WORD_HEARD;
  return st.goal_prints === 1 ? WORD_PRINTS_LEAD : '';
}

// The line for Loika `st.goal_id` seen `st.goal_way` of where he stands, in the place called `st.goal_name` (empty when it has no name).
// Full: "Sorrel · last seen west, in the meadow"; the way alone when the full does not fit the band; "here" for the tile he stands on; the
// place alone when the way is not known; her name alone when neither is. With her prints leading (st.goal_prints) the words are "her
// prints lead west", as the heard line's are "heard to the west".
export function lines_last(st) {
  const name = loika_name(st.names, st.goal_id);
  const lead = lead_word(st);
  if (st.goal_way > 0 && lead !== '') return name + MID + lead + WORD_WAY[st.goal_way];
  const seen = name + MID + WORD_LAST_SEEN;
  const where = st.goal_name === '' ? '' : (st.goal_name === WORD_LAND_HEATH ? WORD_LAST_ON : WORD_LAST_IN) + st.goal_name;
  if (st.goal_way === LAST_NO_WAY) return where === '' ? name : seen + ' ' + where;
  if (st.goal_way === 0) return seen + ' ' + WORD_LAST_HERE;
  const short = seen + ' ' + WORD_WAY[st.goal_way];
  const full = short + ', ' + where;
  return where === '' || type_w(type_clean(full), 0) > HUD_BAND_ROOM ? short : full;
}
