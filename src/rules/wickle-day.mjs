// The Wickle's sway with the stems, as a day's thing (data/habit.mjs HAB_SWAY, played by rules/notice.mjs): when it is still to come, and
// the mark that it has begun. Its bit of her day's record (SWAY_DAY_BIT) is the whole of its state: nothing is saved of its own.
import { MAP_W } from '../data/expedition.mjs';
import { RT_MIDDAY, RT_AFTERNOON } from '../data/creatures.mjs';
import { HAB_SWAY, ROW_SWAY, SWAY_DAY_BIT, habit_row } from '../data/habit.mjs';
import { SP_WICKLE } from '../data/species.mjs';
import { game_here } from '../state/game.mjs';
import { night_has_page, night_sleep_of, night_sleep_set } from '../state/night.mjs';
import { weather_rain } from '../state/weather.mjs';
import { creatures_rt_part } from './night.mjs';
import { round_grass_is_tall } from './round.mjs';

// Has a Wickle of this place begun her sway today? One is seen in a place a day (the others settle as on any day).
function sway_had_here(game) {
  const place = game_here(game);
  for (let j = 0; j < place.cr_n; j++) {
    if (place.cr_sp[j] === SP_WICKLE && (night_sleep_of(game.night, place.cr_id[j]) & SWAY_DAY_BIT) !== 0) return 1;
  }
  return 0;
}

// Is her sway still to come today: it is midday or the afternoon (creatures_tick's rt), she is named and it is not begun today, no rain, she
// is not hiding and not stirred, no Wickle of the place has swayed today, and her place for this part of the day is tall grass (a place
// that draws her only a flower has none: there she settles by day as any other). Then she does not settle: the count is not kept and does
// not hold her, so she goes to her grass and sways (rules/notice.mjs sway_tick asks this too, so the two cannot differ).
export function sway_to_come(game, level, i) {
  const place = game_here(game), id = place.cr_id[i], rt = creatures_rt_part(game.spent, 1);
  if ((rt !== RT_MIDDAY && rt !== RT_AFTERNOON) || habit_row(place.cr_sp[i], HAB_SWAY) !== ROW_SWAY) return 0;
  if (night_has_page(game.night, id) === 0 || weather_rain(game.weather, game.cell % MAP_W) || place.cr_hide[i] !== 0 || place.cr_ease[i] !== 0) return 0;
  return sway_had_here(game) === 0 && round_grass_is_tall(level, id) === 1 ? 1 : 0;
}

// Her sway begins (rules/notice.mjs sway_tick): its bit of her day's record is set.
export function sway_mark(game, i) {
  const id = game_here(game).cr_id[i];
  night_sleep_set(game.night, id, night_sleep_of(game.night, id) | SWAY_DAY_BIT);
}
