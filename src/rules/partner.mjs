// The mibi that walks with him (the first step of the partner on the walk). She is the first grown one of the carried list (the Station's
// partnerOf: young ones ride along); in a place she steps into the tile he left, one tile behind, until he tells her to stay. While she is
// at his heel his steps are heard one tile farther (rules/ease.mjs adds CARRY_HEEL). Staying, she keeps her tile and the extra tile is
// gone.
// Coming into a place, or a new one, puts her at his heel again. Writes only through state/.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { PARTNER_NONE, PARTNER_HEEL, PARTNER_STAY } from '../data/partner.mjs';
import { game_here } from '../state/game.mjs';
import { dock_mibi_find } from '../state/dock.mjs';
import { game_set_partner, game_partner_put, game_partner_stay } from '../state/partner.mjs';
import { partner_heel } from '../state/partner-lights.mjs';

// The partner among the carried: `now` is the wall clock in seconds, the time a mibi's growing time is measured against. A mibi the
// Station released does not walk, and one with no growing time is not grown.
export function partner_pick(game, now) {
  const dock = game.dock;
  let found = PARTNER_NONE;
  for (let k = 0; k < dock.carried_n && found === PARTNER_NONE; k++) {
    const at = dock_mibi_find(dock, dock.carried[k]);
    if (at >= 0 && dock.mibi_released[at] === 0 && dock.mibi_grow_at[at] > 0 && dock.mibi_grow_at[at] <= now) found = at;
  }
  game_set_partner(game, found);
}

// Does she wait on tile (x, y), so that it is not free to step on?
export function partner_stands(game, x, y) {
  if (game.partner < 0 || game.phase !== PHASE_PLACE) return 0;
  const place = game_here(game);
  return place.pt_stay === PARTNER_STAY && place.pt_x === x && place.pt_y === y ? 1 : 0;
}

// Is she on tile (x, y), at his heel or waiting? A wild creature does not step onto it.
export function partner_on(game, x, y) {
  if (game.partner < 0 || game.phase !== PHASE_PLACE) return 0;
  const place = game_here(game);
  return place.pt_x === x && place.pt_y === y ? 1 : 0;
}

// He comes into a place at (x, y): she is with him, at his heel.
export function partner_arrive(game, x, y) {
  if (game.partner >= 0) game_partner_put(game, x, y);
}

// He took a step from (x, y): at his heel she steps into the tile he left.
export function partner_follow(game, x, y) {
  if (partner_heel(game) === 1) game_partner_put(game, x, y);
}

// The ← menu's row and the check button beside her: she stays where she is, or comes back to his heel.
export function partner_stay(game) {
  if (game.partner >= 0 && game_here(game).pt_x < 0) game_partner_put(game, game.x, game.y);
  game_partner_stay(game, PARTNER_STAY);
}

export function partner_come(game) {
  game_partner_stay(game, PARTNER_HEEL);
}
