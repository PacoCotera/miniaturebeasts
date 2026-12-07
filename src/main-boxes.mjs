// The boxes over the place, kept out of main.mjs: the menu and the empty haunt card are painted on the one cover over the screen, so they
// are built together and shown by one rule: the menu when it is the screen up, else the cover goes, and then the card, which puts it back
// when it is up. The card's words stand off the screen while it is not.
import { menu_build, menu_show, menu_hide } from './ui/menu.mjs';
import { haunt_card_build, haunt_card_show } from './ui/haunt-card.mjs';
import { SCREEN_MENU, SCREEN_HAUNT } from './main-screen.mjs';

// cover: the picture the boxes are painted on (main-load.mjs's cover_image).
export function boxes_build(cover) {
  menu_build(cover);
  haunt_card_build(cover);
}

// Shows what `up` (main-screen.mjs screen_up) says is up. left: the menu stands on the left; hart: its pictures.
export function boxes_show(up, left, hart) {
  if (up === SCREEN_MENU) menu_show(left, hart); else menu_hide();
  haunt_card_show();
}

// Is a box up that lies over part of the place, the place and its name tag staying under it?
export function boxes_up(up) {
  return up === SCREEN_MENU || up === SCREEN_HAUNT ? 1 : 0;
}
