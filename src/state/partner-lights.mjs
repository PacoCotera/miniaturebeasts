// Does the partner walk at his heel, and does she light his way: the questions state/night.mjs (his sight, the Call's reach, the lamp)
// and the rules ask. Reads only the game record (in a place the slot is a cell: the place he is in); state/partner.mjs holds the writers.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { PARTNER_HEEL, PARTNER_CALM_REACH } from '../data/partner.mjs';
import { SP_TUIKIS, SP_LOIKA, SP_TULIKO } from '../data/species.mjs';

// Does she walk with him in the place he is in, at his heel (not told to stay)?
export function partner_heel(game) {
  return game.partner >= 0 && game.phase === PHASE_PLACE && game.place[game.slot].pt_stay === PARTNER_HEEL ? 1 : 0;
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

// Is the one who walks with him a Tuliko, whose ring makes the Probe's square one place wider (state/ring.mjs)? At heel or told to stay.
export function partner_tulikos(game) {
  return game.partner >= 0 && game.dock.mibi_sp[game.partner] === SP_TULIKO ? 1 : 0;
}

// Does a Tuliko walk with him so that mud and scree let him on (state/soft.mjs)? In a place she is at his heel; on the map, or on the way
// between places, she is along (told to stay is a place's own, and ends when he leaves it).
export function partner_crosses(game) {
  return partner_tulikos(game) === 1 && (game.phase !== PHASE_PLACE || partner_heel(game) === 1) ? 1 : 0;
}
