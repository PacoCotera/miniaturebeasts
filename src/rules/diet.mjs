// The bottom line's diet words and act tag for a kind (the reference's dietLine and actTag, index.html,
// commit f901589). Pure: each returns the code of the form (data/diet.mjs), and the ui looks the word up
// (data/diet-words.mjs). Nothing here reads or writes the game; the caller says whether the kind is
// identified, whether the act is paid and how much Data the hold carries.
import { DIET_KINDS, DIET_EATS, DIET_DRINKS, DIET_SETTLE, DIET_FORM, DIET_UNKNOWN, DIET_EATS_FRUIT } from '../data/diet.mjs';
import { TAG_NONE, TAG_DATA, TAG_FULL } from '../data/diet.mjs';
import { CAP } from '../data/hold.mjs';

// The diet line's form for kind `sp`: unknown when the Station has not identified it; a kind that eats
// says only that; the long form adds that it settles when he keeps still (the short form never does).
export function diet_code(known, sp, long) {
  if (!known || sp < 0 || sp >= DIET_KINDS) return DIET_UNKNOWN;
  if (DIET_EATS[sp]) return DIET_EATS_FRUIT;
  return DIET_FORM[DIET_DRINKS[sp] * 3 + (long ? DIET_SETTLE[sp] : 0)];
}

// The act tag: the Data the act on this creature will pay, said before it is done. "+1 Data" while the
// act is open and the hold has room, the hold-full line when it is full, nothing once the act is paid,
// for an unidentified kind (no act leaks) and for a kind that eats (eating pays no Data). Only a kind
// that settles has an act here. `done`: the act is paid (the walk's moment for this creature);
// `data`: the Data the hold carries.
export function act_code(known, sp, done, data) {
  if (!known || sp < 0 || sp >= DIET_KINDS || DIET_EATS[sp] || DIET_SETTLE[sp] === 0 || done) return TAG_NONE;
  return data < CAP ? TAG_DATA : TAG_FULL;
}
