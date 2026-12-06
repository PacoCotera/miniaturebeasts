// The hashes of the landmarks (reference gen7/landmarks.mjs:77, 85 and 105): the realm's one hash, a part at a time, with the kind's word
// as the hash's own string part.
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';
import { LM_WORDS } from './landmarks-k.mjs';

function head(seed, tag) {
  return dice_str(dice_str(dice_int(dice_start(), seed), 'gen7'), tag);
}

// hash(seed, 'gen7', 'landmark', kind, ax, ay, c): the order of a kind's candidate cells.
export function lm_cell_key(seed, kind, ax, ay, c) {
  return dice_end(dice_int(dice_int(dice_int(dice_str(head(seed, 'landmark'), LM_WORDS[kind]), ax), ay), c));
}

// hash(seed, 'gen7', 'landmark', 'signature') >>> 0, mod 3: how far the lattice of the regions' own kinds is turned.
export function lm_turn(seed) {
  return dice_end(dice_str(head(seed, 'landmark'), 'signature')) % 3;
}

// hash(seed, 'gen7', 'lmname', ax, ay, kind, j): the order of a kind's names in a region.
export function lm_name_key(seed, ax, ay, kind, j) {
  return dice_end(dice_int(dice_str(dice_int(dice_int(head(seed, 'lmname'), ax), ay), LM_WORDS[kind]), j));
}
