// Whether a wild Loika, Untuva, Azkon, Tuikis, Rupar, Peplos, Wickle or Tuliko is drawn curled: the reference's curledNow (index.html
// f901589 :2103), a sleeper at her bed whose ease
// is 0, or at night one resting where she stands (idle, nobody near enough to stir her, no habit playing): no bed is needed. Stirred
// (ease 1) she shows her idle with her ears up; any other state (alert, flee, seek ...) or the dawn wakes her. Render reads no rules, so
// main asks this for each creature before a draw (main-fx.mjs).
import { SP_LOIKA, SP_AZKON, SP_UNTUVA, SP_TUIKIS, SP_RUPAR, SP_PEPLOS, SP_WICKLE, SP_TULIKO } from '../data/species.mjs';
import { moment_napping } from './moment.mjs';
import { game_here } from '../state/game.mjs';
import { habit_asleep } from './habit.mjs';
import { creatures_rt_part, creature_rests_at_night } from './creatures.mjs';

// the kinds that have curled frames
const CURLERS = [SP_LOIKA, SP_UNTUVA, SP_AZKON, SP_TUIKIS, SP_RUPAR, SP_PEPLOS, SP_WICKLE, SP_TULIKO];

export function wild_curled(game, i) {
  const pl = game_here(game);
  const sp = pl.cr_sp[i];
  if (!CURLERS.includes(sp) || pl.cr_ease[i] !== 0) return 0;
  if (moment_napping(game, i) === 1) return 1;   // her nap, by day
  if (habit_asleep(game, i, creatures_rt_part(game.spent, 1), 0) === 1) return 1;
  return creature_rests_at_night(game, i);
}
