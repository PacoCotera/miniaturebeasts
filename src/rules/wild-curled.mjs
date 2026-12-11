// Whether a wild Loika or Untuva is drawn curled: the reference's curledNow (index.html f901589 :2103), a sleeper at her bed whose ease
// is 0, or at night one resting where she stands (idle, nobody near enough to stir her, no habit playing): no bed is needed. Stirred
// (ease 1) she shows her idle with her ears up; any other state (alert, flee, seek ...) or the dawn wakes her. Render reads no rules, so
// main asks this for each creature before a draw (main-fx.mjs).
import { SP_LOIKA, SP_UNTUVA } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { PART_NIGHT } from '../data/day.mjs';
import { ST_IDLE } from '../data/creatures.mjs';
import { HAB_NONE } from '../data/habit.mjs';
import { day_part } from '../state/night.mjs';
import { habit_asleep } from './habit.mjs';
import { creatures_rt_part } from './creatures.mjs';

export function wild_curled(game, i) {
  const pl = game_here(game);
  if ((pl.cr_sp[i] !== SP_LOIKA && pl.cr_sp[i] !== SP_UNTUVA) || pl.cr_ease[i] !== 0) return 0;
  if (habit_asleep(game, i, creatures_rt_part(game.spent, 1), 0) === 1) return 1;
  const resting = pl.cr_st[i] === ST_IDLE && pl.cr_hab[i] === HAB_NONE && pl.cr_hide[i] === 0 && pl.cr_gone[i] === 0;
  return resting && day_part(game.spent) === PART_NIGHT ? 1 : 0;
}
