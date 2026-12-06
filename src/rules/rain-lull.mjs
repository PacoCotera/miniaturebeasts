// A lull in the rain of a place (the reference's patchTick, :3363-3364): the place remembers whether it was raining at his last action in
// it, so when the storm's quiet spell comes over the column and it was raining there, the place says the rain eases for a moment. A place
// he has not acted in yet, or acted in away from the rain, says nothing: one action back in the band does not answer it, because he may
// come to a place after other actions elsewhere.
import { MAP_W } from '../data/expedition.mjs';
import { RAIN_OFF } from '../data/weather.mjs';
import { MSG_RAIN_LULL } from '../data/codes.mjs';
import { NOTE_PRI_FAINT } from '../data/day.mjs';
import { game_here, game_rain_on_put } from '../state/game.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { weather_lull, weather_off, weather_rain } from '../state/weather.mjs';

// Called once an action in a place that is not a cave, before the place's turn is made.
export function rain_lull_act(game) {
  const weather = game.weather;
  const col = game.cell % MAP_W;
  if (weather_lull(weather) && weather_off(weather, col) < RAIN_OFF && game_here(game).rain_on !== 0) {
    game_note_say(game, MSG_RAIN_LULL, 0, 0, NOTE_PRI_FAINT);
  }
  game_rain_on_put(game, game.slot, weather_rain(weather, col) ? 1 : 0);
}
