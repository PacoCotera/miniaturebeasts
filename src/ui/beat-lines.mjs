// What a Loika's idle beat says (the reference's WORDS.beat, index.html f901589 :3470-3474): her name and what she does. msg_a is her id,
// msg_b the beat's kind (data/beat.mjs BEAT_*, the low two bits) and, for a graze or a sniff, the plant's class (PLANT_*) above them.
// Joined to MSG_BEAT_SAY by ui/line-table.mjs. Pure: strings in, strings out.
import {
  WORD_BEAT_PLANT, WORD_BEAT_GRAZE, WORD_BEAT_SNIFF, WORD_BEAT_SNIFF_FLOWERS, WORD_BEAT_GROOM, WORD_BEAT_LOOK,
} from '../data/beat-words.mjs';
import { BEAT_GROOM, BEAT_SNIFF, BEAT_GRAZE, PLANT_FLOWERS, BEAT_SAY_KIND_MASK, BEAT_SAY_PLANT_SHIFT } from '../data/beat.mjs';
import { loika_name } from '../data/loika-names.mjs';

export function beat_say_line(st) {
  const kind = st.msg_b & BEAT_SAY_KIND_MASK;
  const plant = st.msg_b >> BEAT_SAY_PLANT_SHIFT;
  const name = loika_name(st.names, st.msg_a);
  if (kind === BEAT_GROOM) return name + WORD_BEAT_GROOM;
  if (kind === BEAT_GRAZE) return name + WORD_BEAT_GRAZE + WORD_BEAT_PLANT[plant];
  if (kind === BEAT_SNIFF) return name + WORD_BEAT_SNIFF + (plant === PLANT_FLOWERS ? WORD_BEAT_SNIFF_FLOWERS : WORD_BEAT_PLANT[plant]);
  return name + WORD_BEAT_LOOK;
}
