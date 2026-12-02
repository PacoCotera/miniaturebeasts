// What he sees and how far the Call reaches, read only (the reference's sightR, inSight's limit and callPlace's reach). Rules and screens ask these; nothing here writes.
import { SIGHT_NIGHT_SQ } from '../data/night.mjs';
import { SIGHT_FOG_SQ } from '../data/weather.mjs';
import { PART_NIGHT, CALL_R_NIGHT } from '../data/day.mjs';
import { CALL_R } from '../data/walk.mjs';
import { day_part } from './read-day.mjs';
import { weather_in_bank } from './read-weather.mjs';

function at_night(g) {
  return day_part(g.spent) === PART_NIGHT;
}

function in_bank(g) {
  return weather_in_bank(g.weather, g.cr_acts, g.cell);
}

// The squared sight in whole numbers: 0 for no limit (by day outside the bank), the night's 12, the bank's 20 by day; at night in the bank the smaller, which is the night's.
export function sight_d2(g) {
  if (at_night(g)) return SIGHT_NIGHT_SQ;
  return in_bank(g) !== 0 ? SIGHT_FOG_SQ : 0;
}

// The Call's reach in tiles: 4 at night or in the bank, else 7.
export function sight_call_reach(g) {
  return at_night(g) || in_bank(g) !== 0 ? CALL_R_NIGHT : CALL_R;
}
