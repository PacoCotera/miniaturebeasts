// The bottom line's diet words and act tag for a kind (the reference's dietLine and actTag, index.html,
// commit f901589). Pure: each returns the code of the form (data/diet.mjs), and the ui looks the word up
// (data/diet-words.mjs). Nothing here reads or writes the game; the caller says whether the kind is
// identified, whether the act is paid and how much Data the hold carries.
import { DIET_SETTLE_FORM, DIET_FORM, DIET_UNKNOWN, DIET_EATS_FRUIT } from '../data/diet.mjs';
import { TAG_NONE, TAG_DATA, TAG_FULL } from '../data/diet.mjs';
import { SP_N, SP_FLAGS, SP_SETTLE, SPF_EATS, SPF_DRINKS, SETTLE_NONE } from '../data/species.mjs';
import { CAP } from '../data/hold.mjs';

// The diet line's form for kind `sp`: unknown when the Station has not identified it; a kind that eats
// says only that; the long form adds that it settles when he keeps still (the short form never does).
export function diet_code(known, sp, long) {
  if (!known || sp < 0 || sp >= SP_N) return DIET_UNKNOWN;
  if (SP_FLAGS[sp] & SPF_EATS) return DIET_EATS_FRUIT;
  const drinks = (SP_FLAGS[sp] & SPF_DRINKS) !== 0 ? 1 : 0;
  return DIET_FORM[drinks * 3 + (long ? DIET_SETTLE_FORM[SP_SETTLE[sp]] : 0)];
}

// The act tag: the Data the act on this creature will pay, said before it is done. "+1 Data" while the
// act is open and the hold has room, the hold-full line when it is full, nothing once the act is paid,
// for an unidentified kind (no act leaks) and for a kind that eats (eating pays no Data). Only a kind
// that settles has an act here. `done`: the act is paid (the walk's moment for this creature);
// `data`: the Data the hold carries.
export function act_code(known, sp, done, data) {
  if (!known || sp < 0 || sp >= SP_N || (SP_FLAGS[sp] & SPF_EATS) || SP_SETTLE[sp] === SETTLE_NONE || done) return TAG_NONE;
  return data < CAP ? TAG_DATA : TAG_FULL;
}
