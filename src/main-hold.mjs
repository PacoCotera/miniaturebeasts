// Where Call can be held, and what the hold means there. The screen that is up says: in the place the hold looks around (the peek); on a
// screen that draws the map (the start map, the reach view, the menu's Map) it is "more of what this screen shows", the map's next layers.
import { PHASE_PLACE } from './data/expedition.mjs';
import { card_is_up } from './ui/card.mjs';
import { boot_active } from './main-boot.mjs';
import { screen_up, SCREEN_FIELD, SCREEN_MAP } from './main-screen.mjs';

// The place is the screen: the field shows it alone, no menu, no Case, no sealed report, no map, no card, nothing held.
export function walk_can(play) {
  const field = play.game.phase === PHASE_PLACE && screen_up() === SCREEN_FIELD;
  return play.ready && boot_active() === 0 && field && card_is_up() === 0 && !play.peeking ? 1 : 0;
}

// Does a screen that draws the map show: the menu's Map, or the field before a place (the start map and the reach view)?
export function map_up(game) {
  const up = screen_up();
  return up === SCREEN_MAP || (game.phase !== PHASE_PLACE && up === SCREEN_FIELD) ? 1 : 0;
}

// Call can be held in the place and on the screens that draw the map, where no card is up.
export function hold_can(play) {
  const map = map_up(play.game) === 1 && play.ready && boot_active() === 0 && card_is_up() === 0;
  return walk_can(play) === 1 || map ? 1 : 0;
}
