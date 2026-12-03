// Which screen is up over the place: asked here and nowhere else, so a new screen is added in one ladder. Only one of the screens of
// the field is open at a time (each one that opens another shuts itself first); the card, the held peek and the wait of the boot are
// not screens of the field and are asked by their own modules.
import { cargo_is_open, cargo_is_end } from './ui/cargo.mjs';
import { log_is_open } from './ui/log.mjs';
import { riding_is_open } from './ui/riding.mjs';
import { menu_is_open } from './ui/menu.mjs';
import { map_is_open } from './ui/map.mjs';
import { faces_is_open } from './main-faces.mjs';

export const SCREEN_FIELD = 0;     // none: the place is the screen
export const SCREEN_FACES = 1;     // the Probe or her page
export const SCREEN_MAP = 2;
export const SCREEN_MENU = 3;
export const SCREEN_RIDING = 4;
export const SCREEN_LOG = 5;
export const SCREEN_END_CASE = 6;  // the Case opened from End expedition
export const SCREEN_CASE = 7;

// The screen that takes the keys, the one on top first.
export function screen_up() {
  if (faces_is_open() === 1) return SCREEN_FACES;
  if (map_is_open() === 1) return SCREEN_MAP;
  if (menu_is_open() === 1) return SCREEN_MENU;
  if (riding_is_open() === 1) return SCREEN_RIDING;
  if (log_is_open() === 1) return SCREEN_LOG;
  if (cargo_is_end() === 1) return SCREEN_END_CASE;
  if (cargo_is_open() === 1) return SCREEN_CASE;
  return SCREEN_FIELD;
}
