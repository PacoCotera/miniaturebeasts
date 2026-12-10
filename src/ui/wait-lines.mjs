// The message box's line for a wait that changed something in sight: the weather's parts (data/wait-words.mjs) in the message numbers a
// and b, two to a number, then the creatures' parts above them (one in each), joined by " · " with the first letter a capital. Joined to
// MSG_WAIT_WORDS by ui/line-table.mjs.
// Pure: strings in, strings out.
import {
  WAIT_WORDS, WAIT_WAY_WORDS, WAIT_CODE_MASK, WAIT_WAY_SHIFT, CREATURE_SHIFT, CREATURE_MASK,
  WCR_VIEW, WCR_ROUTINE, WCR_N_SHIFT, WCR_N_MASK, WCR_SP_SHIFT, WCR_SP_MASK, WCR_KNOWN_SHIFT,
  WORD_WCR_VERB, WORD_WCR_ROUTINE, WORD_WCR_ROUTINE_ANY, WORD_WCR_THE, WORD_WCR_A, WORD_WCR_AN, WORD_WCR_CREATURE, WORD_WCR_CREATURES,
} from '../data/wait-words.mjs';
import { WORD_NUM } from '../data/words.mjs';
import { WORD_SPECIES, WORD_SPECIES_PLURAL } from '../data/species-words.mjs';
import { MID, text_cap } from './text.mjs';

const VERB_MASK = (1 << WCR_N_SHIFT) - 1;

function part_text(part) {
  return WAIT_WORDS[part & WAIT_CODE_MASK] + WAIT_WAY_WORDS[part >> WAIT_WAY_SHIFT];
}

// "an Untuva", "a creature": one coming into view.
export function a_kind(name) {
  return (/^[aeiou]/i.test(name) ? WORD_WCR_AN : WORD_WCR_A) + name;
}

// What the creatures did, as the reference's waitChanges words it: "the Loika grazes again", "two Loikas wander", "a Usvel comes into
// view", "five creatures are eating" for kinds the Station has not identified.
function creature_text(part) {
  const verb = part & VERB_MASK;
  const count = (part >> WCR_N_SHIFT) & WCR_N_MASK;
  const sp = (part >> WCR_SP_SHIFT) & WCR_SP_MASK;
  const known = (part >> WCR_KNOWN_SHIFT) & 1;
  const words = verb === WCR_ROUTINE ? (known === 1 ? WORD_WCR_ROUTINE[sp] : WORD_WCR_ROUTINE_ANY) : WORD_WCR_VERB[verb];
  const name = known === 1 ? WORD_SPECIES[sp] : WORD_WCR_CREATURE;
  if (count > 1) {
    const plural = known === 1 ? WORD_SPECIES_PLURAL[sp] : WORD_WCR_CREATURES;
    return (WORD_NUM[count] || String(count)) + ' ' + plural + ' ' + words[1];
  }
  return (verb === WCR_VIEW ? a_kind(name) : WORD_WCR_THE + name) + ' ' + words[0];
}

export function wait_lines(st) {
  let line = '';
  for (let k = 0; k < 4; k++) {
    const part = ((k < 2 ? st.msg_a : st.msg_b) >> (8 * (k & 1))) & 255;
    if (part !== 0) line += (line === '' ? '' : MID) + part_text(part);
  }
  for (const word of [st.msg_a, st.msg_b]) {
    const part = (word >> CREATURE_SHIFT) & CREATURE_MASK;
    if (part !== 0) line += (line === '' ? '' : MID) + creature_text(part);
  }
  return text_cap(line);
}
