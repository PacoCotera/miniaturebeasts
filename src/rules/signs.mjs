// The signs that follow the state after an action in a place (the reference's noteHud :7461, noteState :7469 and the Call's
// own :3232): open ground under a strong storm, a fog bank within two cells, and a Call made inside the bank. The warned
// strike's sign is made where the strike is aimed (rules/strike.mjs). A sign is a note; rules/notes.mjs decides whether it
// shows and spends it. The ring's sign is the rewrite's own: it says what the carry ring is when one is drawn; so is the partner's, the
// first place she walks in; so are the two first-time lines of the Tuikis's glow (a Call in the fog, a step in the night).
// Writes only through state/ (game_note_say).
import {
  MSG_SIGN_SHELTER, MSG_SIGN_FOG, MSG_SIGN_MUFFLED, MSG_SIGN_RING, MSG_SIGN_PARTNER, MSG_SIGN_GLOW_FOG, MSG_SIGN_GLOW_DARK, MSG_LEE,
  MSG_PT_SETTLES, MSG_PT_BOUNCES, MSG_SIGN_RING_MORE, MSG_SIGN_HIDE,
} from '../data/codes.mjs';
import { MAP_W } from '../data/expedition.mjs';
import { GROUND_CAVE } from '../data/hold.mjs';
import { LEVEL_RAIN } from '../data/weather.mjs';
import { SIGN_PRI_HAZARD, SIGN_PRI_NOTICE } from '../data/signs.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { level_sheltered } from '../state/level.mjs';
import { partner_heel, partner_lights, partner_hides } from '../state/partner-lights.mjs';
import { partner_lee } from './lee.mjs';
import { partner_weather } from '../state/partner-weather.mjs';
import { PW_NONE, PW_SETTLE } from '../data/partner.mjs';
import { weather_pt_told } from '../state/weather.mjs';
import { ring_extra } from '../state/ring.mjs';
import { strike_lee_told } from '../state/strike.mjs';
import { her_screen } from './her-screen.mjs';
import { wild_line_new, wild_line_fill } from './wild-line.mjs';
import { ease_env_fill, ease_hidden, ease_part } from './ease.mjs';
import { notes_louder_waiting } from './notes.mjs';
import { signs_marks } from './signs-marks.mjs';
import { landmark_pay } from './landmark-pay.mjs';
import { at_night } from '../state/night.mjs';
import { weather_level, weather_bank_near, weather_in_bank } from '../state/weather.mjs';

const ring_line = wild_line_new();   // what the status record will hold of the named Loika in sight: ring_drawn reads its ring

// Is the carry ring drawn now: the status record asks for one by the radius wild_line_fill gives it.
function ring_drawn(game, lv) {
  wild_line_fill(ring_line, game, lv, her_screen(game, lv));
  return ring_line.ring > 0;
}

// Is he hidden on his tile (rules/ease.mjs ease_hidden), read on the place as it stands now.
function hidden_here(game, lv) {
  ease_env_fill(game, lv, ease_part(game, 0));
  return ease_hidden(game.x, game.y) === 1;
}

// Open ground: an overhang or a cave shelters, trees do not; so does her lee (rules/lee.mjs).
function is_sheltered(lv, game) {
  return lv.ground === GROUND_CAVE || level_sheltered(lv, game.y * lv.grid.width + game.x) === 1 || partner_lee(game) === 1;
}

// Her lee's line, the first press in her lee in rain that has nothing louder to say (a warning, a sign not yet spent, a note above the
// plain): it shows over the weather's lines, a wild one's line and the press's own. Never held over: when a louder line is there it is
// not said, not spent, and the next press asks again. Nor in a rest (it runs on after the press and the rain may end in it: the line would
// stand untrue). One priority above the plain so it is the line shown. press_action asks last.
export function signs_lee_line(game) {
  if (partner_lee(game) === 0 || game.strike.lee_told === 1) return;
  if (game.rest.on === 1 || notes_louder_waiting(game) !== 0) return;
  strike_lee_told(game.strike);
  game_note_say(game, MSG_LEE, 0, 0, SIGN_PRI_HAZARD);   // one above the plain priority, so it is the line shown
}

// Her weather line (the Peplos at his heel): when she settles or bounces anew, the line of it, once for each turn of the weather and never
// the same line twice in a row. Like her lee's line it is never held over: a louder line waiting, or a rest, and it is not said, not
// spent, and the next press asks again.
export function signs_partner_weather(game) {
  const reading = partner_weather(game);
  if (reading === PW_NONE || reading === game.weather.pt_told) return;
  if (game.rest.on === 1 || notes_louder_waiting(game) !== 0) return;
  weather_pt_told(game.weather, reading);
  game_note_say(game, reading === PW_SETTLE ? MSG_PT_SETTLES : MSG_PT_BOUNCES, 0, 0, SIGN_PRI_HAZARD);
}

// The Wickle at his heel hides him: he stands in reeds with her.
function hide_sign(game, lv) {
  if (partner_hides(game) === 1 && hidden_here(game, lv)) game_note_say(game, MSG_SIGN_HIDE, 0, 0, SIGN_PRI_NOTICE);
}

// After an action that spent light in a place. `lv` is the place he is in.
export function signs_after_act(game, lv, world = null) {
  if (weather_bank_near(game.weather, game.acts, game.cell) === 1) game_note_say(game, MSG_SIGN_FOG, 0, 0, SIGN_PRI_NOTICE);
  if (weather_level(game.weather, game.cell % MAP_W) >= LEVEL_RAIN && !is_sheltered(lv, game)) {
    game_note_say(game, MSG_SIGN_SHELTER, 0, 0, SIGN_PRI_HAZARD);
  }
  if (ring_drawn(game, lv)) game_note_say(game, MSG_SIGN_RING, 0, 0, SIGN_PRI_NOTICE);
  if (partner_heel(game) === 1) game_note_say(game, MSG_SIGN_PARTNER, 0, 0, SIGN_PRI_NOTICE);   // her partner walks at his heel
  if (ring_extra(game) === 1) game_note_say(game, MSG_SIGN_RING_MORE, 0, 0, SIGN_PRI_NOTICE);   // a Tuliko along: the ring more
  hide_sign(game, lv);
  signs_marks(game, world, game_note_say);
  landmark_pay(game, 1);   // a landmark found by this act pays; one that found no room waits
  // the Tuikis at his heel lights the night: his sight is five tiles, not three and a half
  if (partner_lights(game) === 1 && at_night(game)) game_note_say(game, MSG_SIGN_GLOW_DARK, 0, 0, SIGN_PRI_NOTICE);
}

// After a Call in a place: inside the bank the fog muffles it (a cave has no veil to muffle).
export function signs_after_call(game, lv) {
  if (lv.ground !== GROUND_CAVE && weather_in_bank(game.weather, game.acts, game.cell) === 1) {
    game_note_say(game, MSG_SIGN_MUFFLED, 0, 0, SIGN_PRI_HAZARD);
    // and with the Tuikis at his heel it reaches six tiles, not four
    if (partner_lights(game) === 1) game_note_say(game, MSG_SIGN_GLOW_FOG, 0, 0, SIGN_PRI_NOTICE);
  }
}
