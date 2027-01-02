// Format 63 to 64 (night_earned, what he did with each named one for good, data/night.mjs EARNED_*): an older record did not keep it but
// does know today's acts. A named creature it marks as fed today starts with the FED bit; one whose calm habit played today (the window
// drew a creature to her and the day's record says played: no Untuva has a calm window, and her byte of that record is her round's) with
// the SETTLED bit. The one she follows now (her_follow) is not marked: following her is not yet her pod in the Case. Everyone else is 0.
import { ID_MAX, EARNED_FED, EARNED_SETTLED } from '../../data/night.mjs';
import { DAY_PLAYED, CW_DRAWN, CW_STATE } from '../../data/habit.mjs';

const DAY_CODE = 3;   // the low bits of the day's record of her calm habit: DAY_NONE, DAY_PLAYED, DAY_LOST or DAY_MISSED

export function migrate_63_to_64(rec) {
  rec.format = 64;
  const fed = new Uint8Array(ID_MAX);
  for (let i = 0; i < rec.night_fed_count; i++) fed[rec.night_fed_id[i]] = 1;
  for (let i = 0; i < rec.named_count; i++) {
    const id = rec.named_id[i];
    const settled = (rec.night_calmed[id] & DAY_CODE) === DAY_PLAYED && (rec.night_calm_win[id] & CW_STATE) === CW_DRAWN;
    rec.night_earned[id] = (fed[id] === 1 ? EARNED_FED : 0) | (settled ? EARNED_SETTLED : 0);
  }
}
