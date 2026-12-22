// Does the partner walk at his heel, and does she light his way: the questions state/night.mjs (his sight, the Call's reach, the lamp)
// and the rules ask. Reads only the game record (in a place the slot is a cell: the place he is in); state/partner.mjs holds the writers.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { SP_TUIKIS } from '../data/species.mjs';
import { PARTNER_HEEL } from '../data/partner.mjs';

// Does she walk with him in the place he is in, at his heel (not told to stay)?
export function partner_heel(game) {
  return game.partner >= 0 && game.phase === PHASE_PLACE && game.place[game.slot].pt_stay === PARTNER_HEEL ? 1 : 0;
}

// Does she light his way: she is at his heel and her kind is the Tuikis (her tail glows gold). Told to stay, she does not.
export function partner_lights(game) {
  return partner_heel(game) === 1 && game.dock.mibi_sp[game.partner] === SP_TUIKIS ? 1 : 0;
}
