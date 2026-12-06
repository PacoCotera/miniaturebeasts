// The signs that follow the state after an action in a place (the reference's noteHud :7461, noteState :7469 and the Call's own :3232): open
// ground under a strong storm, a fog bank within two cells, and a Call made inside the bank. The warned strike's sign is made where the
// strike is aimed (rules/strike.mjs). A sign is a note; rules/notes.mjs decides whether it shows and spends it.
// Writes only through state/ (game_note_add).
import { MSG_SIGN_SHELTER, MSG_SIGN_FOG, MSG_SIGN_MUFFLED } from '../data/codes.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { LEVEL_RAIN } from '../data/weather.mjs';
import { SIGN_PRI_HAZARD, SIGN_PRI_NOTICE } from '../data/signs.mjs';
import { game_note_add } from '../state/game.mjs';
import { level_sheltered } from '../state/level.mjs';
import { weather_level, weather_bank_near, weather_in_bank } from '../state/weather.mjs';

function sign_note(game, kind, pri) {
  game_note_add(game, { kind, a: 0, b: 0, pri, age: 0 });
}

// Open ground: an overhang or a cave shelters, trees do not.
function is_sheltered(lv, game) {
  return lv.ground === GROUND_CAVE || level_sheltered(lv, game.y * lv.grid.w + game.x) === 1;
}

// After an action that spent light in a place. `lv` is the place he is in.
export function signs_after_act(game, lv) {
  if (weather_bank_near(game.weather, game.acts, game.cell) === 1) sign_note(game, MSG_SIGN_FOG, SIGN_PRI_NOTICE);
  if (weather_level(game.weather, game.cell % MAP_W) >= LEVEL_RAIN && !is_sheltered(lv, game)) {
    sign_note(game, MSG_SIGN_SHELTER, SIGN_PRI_HAZARD);
  }
}

// After a Call in a place: inside the bank the fog muffles it (a cave has no veil to muffle).
export function signs_after_call(game, lv) {
  if (lv.ground !== GROUND_CAVE && weather_in_bank(game.weather, game.acts, game.cell) === 1) {
    sign_note(game, MSG_SIGN_MUFFLED, SIGN_PRI_HAZARD);
  }
}
