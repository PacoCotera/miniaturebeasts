// Does the partner walk at his heel, and does she light his way: the questions state/night.mjs (his sight, the Call's reach, the lamp)
// and the rules ask. Reads only the game record (in a place the slot is a cell: the place he is in); state/partner.mjs holds the writers.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { PARTNER_HEEL, PARTNER_NOSE, PARTNER_CALM_REACH } from '../data/partner.mjs';
import { hiding_at } from './sites.mjs';
import { SP_TUIKIS, SP_LOIKA, SP_TULIKO, SP_WICKLE } from '../data/species.mjs';

// Does she walk with him in the place he is in, at his heel (not told to stay)?
export function partner_heel(game) {
  return game.partner >= 0 && game.phase === PHASE_PLACE && game.place[game.slot].pt_stay === PARTNER_HEEL ? 1 : 0;
}

// Is she waiting on a buried pod she smelled (the Untuva's nose, rules/partner-nose.mjs)? The ← menu's row says "come" then.
export function partner_nosing(game) {
  return game.partner >= 0 && game.phase === PHASE_PLACE && game.place[game.slot].pt_stay === PARTNER_NOSE ? 1 : 0;
}

// Does she light his way: she is at his heel and her kind is the Tuikis (her tail glows gold). Told to stay, she does not.
export function partner_lights(game) {
  return partner_heel(game) === 1 && game.dock.mibi_sp[game.partner] === SP_TUIKIS ? 1 : 0;
}

// Does her calm reach creature i of the place: she is at his heel, her kind is the Loika, and the creature stands within PARTNER_CALM_REACH
// tiles of him (the largest of the two distances, as the notice range). Told to stay, or any other kind, none.
export function partner_calms(game, i) {
  if (partner_heel(game) === 0 || game.dock.mibi_sp[game.partner] !== SP_LOIKA) return 0;
  const place = game.place[game.slot];
  return Math.max(Math.abs(place.cr_x[i] - game.x), Math.abs(place.cr_y[i] - game.y)) <= PARTNER_CALM_REACH ? 1 : 0;
}

// Does she hide him where the reeds stand round him: she is at his heel and her kind is the Wickle (a partner is always grown);
// told to stay, she does not.
export function partner_hides(game) {
  return partner_heel(game) === 1 && game.dock.mibi_sp[game.partner] === SP_WICKLE ? 1 : 0;
}

// Does she stand in reeds too, where she stands (the tile he left: she steps into it at his press): both are cut by the stems, or he is not
// hidden. 0 when she does not hide him.
export function partner_in_reeds(game, lv) {
  const place = game.place[game.slot];   // partner_hides says the slot is a cell
  return partner_hides(game) === 1 && hiding_at(lv, place.pt_x, place.pt_y) === 1 ? 1 : 0;
}

// Is he hidden on tile (x, y) of the level `lv`: she hides him, he and she both stand in reeds (she stands on the tile he left, as
// she is drawn). The one question the rules and the drawing ask.
export function partner_hidden(game, lv, x, y) {
  return partner_in_reeds(game, lv) === 1 && hiding_at(lv, x, y) === 1 ? 1 : 0;
}

// Is the one who walks with him a Tuliko, whose ring makes the Probe's square one place wider (state/ring.mjs)? At heel or told to stay.
export function partner_tulikos(game) {
  return game.partner >= 0 && game.dock.mibi_sp[game.partner] === SP_TULIKO ? 1 : 0;
}
