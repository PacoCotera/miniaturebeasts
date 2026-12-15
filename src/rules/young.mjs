// Where her young may land (the block "Her young may land" on a wild Loika's page): two bars of seven steps, tint (redder to
// yellower) and eyes (smaller to bigger), each with the part where her pod can fall. The pod's own step comes from the baked table
// data/young.mjs (the Station's genome engine made it: tools/bake-young.mjs), and the part always holds it. Watching narrows a bar:
// each of her coat squares narrows tint, each of her face squares eyes, so over her three habits a bar is 7 steps wide, then 5, 3
// and 2; never fewer than two. Which side gives way is a hash of (seed, her id, the bar), not where the true step sits, and a side
// that would give up the true step lets the other give instead, so the window slides to stay inside the seven steps. Reads only;
// writes the caller's own record.
import { SET_SEEDS } from '../data/sets.mjs';
import { YOUNG_ROW, YOUNG_ALPHABET, YOUNG_TABLE } from '../data/young.mjs';
import { YOUNG_STEPS } from '../data/her.mjs';
import { HAB_NONE, HAB_N, GOT_COAT, GOT_FACE, REC_SHARP_COAT, REC_SHARP_FACE } from '../data/habit.mjs';
import { dice_start, dice_str, dice_int, dice_end } from './dice.mjs';

export const YOUNG_TINT = 0;
export const YOUNG_EYES = 1;
const CUTS_MAX = 5;   // 7 steps down to 2

// The steps given up after `seen` of her squares are filled (0 to 3): 7 steps, then 5, 3 and 2.
function cuts_after(seen) {
  return seen <= 0 ? 0 : seen === 1 ? 2 : seen === 2 ? 4 : CUTS_MAX;
}

// The row of a start seed in the table, or -1 for a seed it was not baked for.
function row_of(seed) {
  return SET_SEEDS.indexOf(seed);
}

// Her pod's step on the bar (YOUNG_TINT or YOUNG_EYES), 0 to 6; -1 for a seed the table does not hold.
export function young_step(seed, id, bar) {
  const row = row_of(seed);
  if (row < 0 || id < 0 || id >= YOUNG_ROW) return -1;
  const byte = YOUNG_ALPHABET.indexOf(YOUNG_TABLE.charAt(row * YOUNG_ROW + id));
  return bar === YOUNG_TINT ? byte & 7 : (byte >> 3) & 7;
}

// The hash that decides, one bit for each step given up, which side gives way.
function young_hash(seed, id, bar) {
  let hash = dice_int(dice_start(), seed);
  hash = dice_str(hash, 'young');
  hash = dice_int(hash, id);
  hash = dice_int(hash, bar);
  return dice_end(hash);
}

// The first step of the part where her pod can fall on a bar after `seen` squares; its width is young_width(seen).
export function young_lo(seed, id, bar, seen) {
  const step = young_step(seed, id, bar);
  const hash = young_hash(seed, id, bar);
  let lo = 0;
  let hi = YOUNG_STEPS - 1;
  const cuts = cuts_after(seen);
  for (let k = 0; k < cuts; k++) {
    const left = ((hash >>> k) & 1) === 0;
    if (left ? lo < step : hi <= step) lo++;
    else hi--;
  }
  return lo;
}

// How many steps wide the part is after `seen` squares.
export function young_width(seen) {
  return YOUNG_STEPS - cuts_after(seen);
}

// How many of her habits have given what `got` names (a mask of the GOT_* bit and its sharpened one), as her page's record says. A square
// sharpened with Data counts as filled; one both sharpened and watched counts once.
function given(habit, got) {
  let count = 0;
  for (let hab = HAB_NONE + 1; hab < HAB_N; hab++) if ((habit[hab] & got) !== 0) count++;
  return count;
}

// Fills the block's fields of her page's record (rules/her.mjs): young is 1 when the table has her (the realm's seed is a start
// seed), then the part of each bar as its first step and its width.
export function young_fill(out, seed, id) {
  out.young = young_step(seed, id, YOUNG_TINT) >= 0 ? 1 : 0;
  if (out.young === 0) return;
  const coat = given(out.habit, GOT_COAT | REC_SHARP_COAT);
  const face = given(out.habit, GOT_FACE | REC_SHARP_FACE);
  out.tint_lo = young_lo(seed, id, YOUNG_TINT, coat);
  out.tint_n = young_width(coat);
  out.eyes_lo = young_lo(seed, id, YOUNG_EYES, face);
  out.eyes_n = young_width(face);
}
