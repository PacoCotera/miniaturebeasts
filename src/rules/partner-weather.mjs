// The weather's turn, read by the partner at his heel (design 12-22, the Peplos's help). A grown Peplos not told to stay settles when rain
// or a fog bank will reach the place he stands in within PARTNER_WEATHER_LIGHT, and bounces when the rain will stop or pause, or the fog
// leave, within it. One reading for both weathers: the nearer turn wins, and a settle beats a bounce on the same light. The forecast reads
// the weather the game has already fixed (state/weather.mjs weather_rain_turns_in, rules/weather.mjs weather_bank_turns_in): nothing is
// drawn and nothing changes by asking. Reads only; her line is signs.mjs's.
import { MAP_W } from '../data/expedition.mjs';
import { PARTNER_WEATHER_KINDS, PARTNER_WEATHER_LIGHT, PW_NONE, PW_SETTLE, PW_BOUNCE } from '../data/partner.mjs';
import { weather_rain, weather_in_bank, weather_rain_turns_in } from '../state/weather.mjs';
import { partner_heel } from '../state/partner-lights.mjs';
import { weather_bank_turns_in } from './weather.mjs';

// The reading of one weather: `in` light until it turns (0 when it does not), `now` 1 while it is on his place.
function turn_says(light, now) {
  return light === 0 ? PW_NONE : now === 1 ? PW_BOUNCE : PW_SETTLE;
}

// The nearer of two readings (a reading of PW_NONE has no turn); on the same light a settle beats a bounce.
function nearer(rain, rain_says, fog, fog_says) {
  if (rain_says === PW_NONE || fog_says === PW_NONE) return rain_says === PW_NONE ? fog_says : rain_says;
  if (rain !== fog) return rain < fog ? rain_says : fog_says;
  return rain_says === PW_SETTLE || fog_says === PW_SETTLE ? PW_SETTLE : PW_BOUNCE;
}

// What she shows now: PW_NONE, PW_SETTLE or PW_BOUNCE.
export function partner_weather(game) {
  if (partner_heel(game) === 0 || PARTNER_WEATHER_KINDS.indexOf(game.dock.mibi_sp[game.partner]) < 0) return PW_NONE;
  const weather = game.weather, col = game.cell % MAP_W;
  const rain = weather_rain_turns_in(weather, col, PARTNER_WEATHER_LIGHT);
  const fog = weather_bank_turns_in(weather, game.acts, game.cell, PARTNER_WEATHER_LIGHT);
  const rain_says = turn_says(rain, weather_rain(weather, col) ? 1 : 0);
  return nearer(rain, rain_says, fog, turn_says(fog, weather_in_bank(weather, game.acts, game.cell)));
}
