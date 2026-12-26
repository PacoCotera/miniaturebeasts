// Which screen is up over the place: asked here and nowhere else, so a new screen is added in one ladder. Only one of the screens of
// the field is open at a time (each one that opens another shuts itself first); the card, the held peek and the wait of the boot are
// not screens of the field and are asked by their own modules.
import { cargo_is_open, cargo_is_end } from './ui/cargo.mjs';
import { log_is_open } from './ui/log.mjs';
import { riding_is_open } from './ui/riding.mjs';
import { menu_is_open } from './ui/menu.mjs';
import { map_is_open } from './ui/map.mjs';
import { haunt_card_is_open } from './ui/haunt-card.mjs';
import { watch_is_open } from './ui/watch.mjs';
import { card_is_up } from './ui/card.mjs';
import { PHASE_PLACE } from './data/expedition.mjs';
import { boot_active } from './main-boot.mjs';
import { faces_is_open } from './main-faces.mjs';

export const SCREEN_FIELD = 0;     // none: the place is the screen
export const SCREEN_FACES = 1;     // the Probe or her page
export const SCREEN_MAP = 2;
export const SCREEN_MENU = 3;
export const SCREEN_RIDING = 4;
export const SCREEN_LOG = 5;
export const SCREEN_END_CASE = 6;  // the Case opened from End expedition
export const SCREEN_CASE = 7;
export const SCREEN_HAUNT = 8;     // the empty haunt card over the place
export const SCREEN_WATCH = 9;     // the watch view of a named wild one at her habit, and the field note card over it

export const HOLD_NONE = 0;        // Call cannot be held here: a tap fires on the key's press
export const HOLD_PEEK = 1;        // the place is the screen: the hold looks around
export const HOLD_MAP = 2;         // a screen that draws the map: the hold steps the map's layers

// A screen of the boot or a card is up: an arrow is one press that screen takes, never a walk (a held arrow's repeats do nothing).
export function arrow_is_press() { return boot_active() === 1 || card_is_up() === 1 ? 1 : 0; }

// What holding Call does on the screen that is up: "more of what this screen shows" (the peek in the place, the next layers on the start
// map, the reach view and the menu's Map). Nothing while the boot's screen or a card is up, or the peek is already held.
export function screen_hold(play) {
  if (!play.ready || boot_active() === 1 || card_is_up() === 1) return HOLD_NONE;
  const up = screen_up();
  const field = up === SCREEN_FIELD;
  if (up === SCREEN_MAP || (field && play.game.phase !== PHASE_PLACE)) return HOLD_MAP;
  return field && !play.peeking ? HOLD_PEEK : HOLD_NONE;
}

// The screen that takes the keys, the one on top first.
export function screen_up() {
  if (faces_is_open() === 1) return SCREEN_FACES;
  if (map_is_open() === 1) return SCREEN_MAP;
  if (menu_is_open() === 1) return SCREEN_MENU;
  if (haunt_card_is_open() === 1) return SCREEN_HAUNT;
  if (watch_is_open() === 1) return SCREEN_WATCH;
  if (riding_is_open() === 1) return SCREEN_RIDING;
  if (log_is_open() === 1) return SCREEN_LOG;
  if (cargo_is_end() === 1) return SCREEN_END_CASE;
  if (cargo_is_open() === 1) return SCREEN_CASE;
  return SCREEN_FIELD;
}
