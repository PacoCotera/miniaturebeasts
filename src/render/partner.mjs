// Does her partner stand on a tile of her own to be drawn: she walks with him, not under his feet? (Her picture is render/world.mjs's:
// her kind's own frames, drawn where the rules put her, rules/partner.mjs; her own coat on the walk is a later art step.)
import { game_here } from '../state/game.mjs';
import { curl_own } from './creaturepose.mjs';
import { creature_row_get, CREATURE_ROW_FRAMES } from '../data/creatures.mjs';
import { PARTNER_STAY, PARTNER_WATCH_KIND } from '../data/partner.mjs';

export const POSE_IDLE = 0;   // at his heel
export const POSE_CURL = 1;   // waiting at night
export const POSE_WATCH = 2;  // waiting by day, in her kind's alert frame
export const POSE_WAIT = 3;   // waiting by day, a kind with no alert frame, or at night no curl of its own: her idle frame, held

export function partner_drawn(game) {
  const place = game_here(game);
  return game.partner >= 0 && place.pt_x >= 0 && (place.pt_x !== game.x || place.pt_y !== game.y) ? 1 : 0;
}

// Is her kind's picture in the pack (a kind with no frames is not drawn, never another kind's)?
export function partner_in_pack(rows, kind) {
  return creature_row_get(rows, kind, CREATURE_ROW_FRAMES) > 0 ? 1 : 0;
}

// Which of her poses she shows on her tile.
export function partner_pose(game, night) {
  if (game_here(game).pt_stay !== PARTNER_STAY) return POSE_IDLE;
  const kind = game.dock.mibi_sp[game.partner];
  if (night && curl_own(kind) === 1) return POSE_CURL;
  return kind === PARTNER_WATCH_KIND ? POSE_WATCH : POSE_WAIT;
}
