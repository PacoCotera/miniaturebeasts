// Whether a wild Loika or Untuva is drawn curled: the reference's curledNow (index.html f901589 :2103), a sleeper at her bed whose ease
// is 0. Stirred (ease 1) she shows her idle with her ears up. Render reads no rules, so main asks this
// for each creature before a draw (main-fx.mjs).
import { SP_LOIKA, SP_UNTUVA } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { habit_asleep } from './habit.mjs';
import { creatures_rt_part } from './creatures.mjs';

export function wild_curled(game, i) {
  const pl = game_here(game);
  if ((pl.cr_sp[i] !== SP_LOIKA && pl.cr_sp[i] !== SP_UNTUVA) || pl.cr_ease[i] !== 0) return 0;
  return habit_asleep(game, i, creatures_rt_part(game.spent, 1), 0);
}
