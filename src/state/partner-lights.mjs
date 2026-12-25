// Does the partner walk at his heel, and does she light his way: the questions state/night.mjs (his sight, the Call's reach, the lamp)
// and the rules ask. Reads only the game record (in a place the slot is a cell: the place he is in); state/partner.mjs holds the writers.
import { PHASE_PLACE } from '../data/expedition.mjs';
import {
  PARTNER_HEEL, PARTNER_AWAY, PARTNER_STAY, PARTNER_CALM_REACH, PARTNER_CALM_MIN, PARTNER_ELDER_TIMES, PARTNER_GLOW_BASE,
  PARTNER_GLOW_VIGOUR, PARTNER_REACH_BASE, PARTNER_REACH_VIGOUR
} from '../data/partner.mjs';
import { MIBI_VIGOUR_MASK, MIBI_ELDER_BIT } from '../data/dock.mjs';
import { hiding_at } from './sites.mjs';
import { SP_TUIKIS, SP_LOIKA, SP_TULIKO, SP_WICKLE, SP_RUPAR } from '../data/species.mjs';

// Does she walk with him in the place he is in, at his heel (not told to stay)?
export function partner_heel(game) {
  return game.partner >= 0 && game.phase === PHASE_PLACE && game.place[game.slot].pt_stay === PARTNER_HEEL ? 1 : 0;
}

// Is she waiting where a help of hers took her (the Untuva by a pod, the Rupar at a way she dug)? The ← menu's row says "come" then.
export function partner_away(game) {
  return game.partner >= 0 && game.phase === PHASE_PLACE && game.place[game.slot].pt_stay === PARTNER_AWAY ? 1 : 0;
}

// Is she told to stay where she stands (not nosing a pod)? The ← menu's row says "come" then.
export function partner_waits(game) {
  return game.partner >= 0 && game.phase === PHASE_PLACE && game.place[game.slot].pt_stay === PARTNER_STAY ? 1 : 0;
}

// Her vigour, 0.5 to 1: what the Station handed over at the dock in percent; a mibi with none (an old save, one carried already) is full.
export function partner_vigour(game) {
  const percent = game.partner >= 0 ? game.dock.mibi_vigour[game.partner] & MIBI_VIGOUR_MASK : 0;
  return percent > 0 ? percent / 100 : 1;
}

// How far her calm reaches, in tiles: 4 x her vigour to the whole tile (2 at the least), an elder's twice that (8, or 4 at the lowest).
export function partner_calm_reach(game) {
  const reach = Math.max(PARTNER_CALM_MIN, Math.round(PARTNER_CALM_REACH * partner_vigour(game)));
  return (game.dock.mibi_vigour[game.partner] & MIBI_ELDER_BIT) !== 0 ? reach * PARTNER_ELDER_TIMES : reach;
}

// How far the Tuikis's glow lights him at night, in tiles: 3.5 + 1.5 x her vigour to the whole tile (5 at full vigour, 4 at the lowest).
export function partner_glow_reach(game) {
  return Math.round(PARTNER_GLOW_BASE + PARTNER_GLOW_VIGOUR * partner_vigour(game));
}

// How far her help reaches, in tiles (the Untuva's nose, the Rupar's spade): 1 + 2 x her vigour to the whole tile (3 full, 2 lowest).
export function partner_reach(game) {
  return Math.round(PARTNER_REACH_BASE + PARTNER_REACH_VIGOUR * partner_vigour(game));
}

// Does she light his way: she is at his heel and her kind is the Tuikis (her tail glows gold). Told to stay, she does not.
export function partner_lights(game) {
  return partner_heel(game) === 1 && game.dock.mibi_sp[game.partner] === SP_TUIKIS ? 1 : 0;
}

// Does her calm reach creature i of the place: she is at his heel, her kind is the Loika, and the creature stands within her calm reach
// (partner_calm_reach) of him (the largest of the two distances, as the notice range). Told to stay, or any other kind, none.
export function partner_calms(game, i) {
  if (partner_heel(game) === 0 || game.dock.mibi_sp[game.partner] !== SP_LOIKA) return 0;
  const place = game.place[game.slot];
  return Math.max(Math.abs(place.cr_x[i] - game.x), Math.abs(place.cr_y[i] - game.y)) <= partner_calm_reach(game) ? 1 : 0;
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

// Is the one who walks with him a Rupar, whose spade digs a way up or down a bank (rules/partner-dig.mjs)? At heel or told to stay.
export function partner_rupar(game) {
  return game.partner >= 0 && game.dock.mibi_sp[game.partner] === SP_RUPAR ? 1 : 0;
}

// Is the one who walks with him a Tuliko, whose ring makes the Probe's square one place wider (state/ring.mjs)? At heel or told to stay.
export function partner_tulikos(game) {
  return game.partner >= 0 && game.dock.mibi_sp[game.partner] === SP_TULIKO ? 1 : 0;
}
