// Sharpening her young's bars with Data (the block "Her young may land", rules/young.mjs): for SHARPEN_PRICE Data the next empty coat (tint
// bar) or face (eyes bar) square of a habit already noted fills, as that note would have, and the bar narrows as that note's would
// (rules/young.mjs: two steps for the first square, 7 to 5); at most
// SHARPEN_PER_DAY a game day. It never fills "where she goes". The square is marked REC_SHARP_COAT or REC_SHARP_FACE in her
// habit's record: filled, in the Data blue, until a note of its own gives the GOT_* bit; the bar counts it once. Writes the
// record, the Data and the day's count (state/her.mjs her_sharp_put).
import { HAB_NONE, HAB_N, GOT_COAT, GOT_FACE, REC_NOTED, REC_SHARP_COAT, REC_SHARP_FACE } from '../data/habit.mjs';
import { MAT_D } from '../data/hold.mjs';
import { SHARPEN_PRICE, SHARPEN_PER_DAY, SHARP_DONE, SHARP_NOTHING, SHARP_TWICE, SHARP_SHORT } from '../data/her.mjs';
import { night_rec, night_rec_set } from '../state/night.mjs';
import { hold_set_mat } from '../state/hold.mjs';
import { her_sharp_put } from '../state/her.mjs';
import { YOUNG_TINT } from './young.mjs';

// How many more notes may be sharpened today.
export function sharpen_left(game) {
  const used = game.her.sharp_day === game.days ? game.her.sharp_n : 0;
  return Math.max(0, SHARPEN_PER_DAY - used);
}

// The habit whose square for `bar` (coat: tint, face: eyes) is the next empty one of a habit noted, in the order her page
// draws them (shake, calm, sleep); HAB_NONE when there is none.
function sharpen_habit(game, id, bar) {
  const got = bar === YOUNG_TINT ? GOT_COAT | REC_SHARP_COAT : GOT_FACE | REC_SHARP_FACE;
  for (let hab = HAB_N - 1; hab > HAB_NONE; hab--) {
    const bits = night_rec(game.night, id, hab);
    if ((bits & REC_NOTED) !== 0 && (bits & got) === 0) return hab;
  }
  return HAB_NONE;
}

// Sharpens Loika `id`'s bar (YOUNG_TINT or YOUNG_EYES). Returns SHARP_*; a refusal takes nothing. A bar goes from seven steps to two at
// the narrowest, and each of its three squares narrows it once, so a square left to fill never takes it below two.
export function sharpen_bar(game, id, bar) {
  const hab = sharpen_habit(game, id, bar);
  if (hab === HAB_NONE) return SHARP_NOTHING;
  if (sharpen_left(game) === 0) return SHARP_TWICE;
  if (game.hold.mat[MAT_D] < SHARPEN_PRICE) return SHARP_SHORT;
  hold_set_mat(game.hold, MAT_D, game.hold.mat[MAT_D] - SHARPEN_PRICE);
  night_rec_set(game.night, id, hab, bar === YOUNG_TINT ? REC_SHARP_COAT : REC_SHARP_FACE);
  her_sharp_put(game.her, game.days, SHARPEN_PER_DAY - sharpen_left(game) + 1);
  return SHARP_DONE;
}
