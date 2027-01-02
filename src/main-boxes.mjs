// The boxes over the place, kept out of main.mjs: the menu and the empty haunt card are painted on the one cover over the screen, so they
// are built together and shown by one rule: the menu when it is the screen up, else the cover goes, and then the card, which puts it back
// when it is up. The card's words stand off the screen while it is not.
import { menu_build, menu_show, menu_hide } from './ui/menu.mjs';
import { faces_kind_icon } from './main-faces.mjs';
import { haunt_card_build, haunt_card_show } from './ui/haunt-card.mjs';
import { screen_hide_message } from './ui/screen.mjs';
import { PHASE_PLACE } from './data/expedition.mjs';
import { screen_up, SCREEN_FIELD, SCREEN_FACES, SCREEN_MENU, SCREEN_HAUNT } from './main-screen.mjs';

// cover: the picture the boxes are painted on (main-load.mjs's cover_image); hud: the top bar's pieces (its Data: Find a kind's icon).
export function boxes_build(cover, hud) {
  menu_build(cover, hud);
  haunt_card_build(cover);
}

// Shows what `up` (main-screen.mjs screen_up) says is up. left: the menu stands on the left; hart: its pictures; creature: the creature
// art (a kind's mini in Find a kind's list).
export function boxes_show(up, left, hart, creature) {
  if (up === SCREEN_MENU) menu_show(left, hart, creature, faces_kind_icon); else menu_hide();
  haunt_card_show();
  // the menu or the card lies over the plate's place: the message stays in the game and shows when it shuts
  if (boxes_up(up) === 1) screen_hide_message();
}

// Is a box up that lies over part of the place, the place and its name tag staying under it?
export function boxes_up(up) {
  return up === SCREEN_MENU || up === SCREEN_HAUNT ? 1 : 0;
}

// The field's view: 1 the place alone, 2 the place with a box (the menu, the haunt card) over part of it (the name tag stays, under it), 0
// any other screen, the peek or a pan (panning: 1). The Probe and her page do not count: the effects are drawn under them as before.
export function fx_world(play, panning) {
  const up = screen_up();
  if (play.game.phase !== PHASE_PLACE || play.game.slot < 0 || play.peeking !== 0 || panning !== 0) return 0;
  if (boxes_up(up) === 1) return 2;
  return up === SCREEN_FIELD || up === SCREEN_FACES ? 1 : 0;
}
