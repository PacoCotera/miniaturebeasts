// Does her partner stand on a tile of her own to be drawn: she walks with him, not under his feet? (Her picture is render/world.mjs's:
// her kind's own frames, drawn where the rules put her, rules/partner.mjs; her own coat on the walk is a later art step.)
import { game_here } from '../state/game.mjs';
import { curl_own } from './creaturepose.mjs';
import { PARTNER_STAY, PARTNER_WATCH_KIND } from '../data/partner.mjs';
import { partner_lee } from '../rules/lee.mjs';

export const POSE_IDLE = 0;   // at his heel
export const POSE_CURL = 1;   // waiting at night
export const POSE_WATCH = 2;  // waiting by day, in her kind's alert frame
export const POSE_PLANTED = 4; // planted at his side in rain (her lee): the Azkon's setting frame, then her held frame
export const POSE_WAIT = 3;   // waiting by day, a kind with no alert frame, or at night no curl of its own: her idle frame, held

export function partner_drawn(game) {
  const place = game_here(game);
  return game.partner >= 0 && place.pt_x >= 0 && (place.pt_x !== game.x || place.pt_y !== game.y) ? 1 : 0;
}

// Has her kind frames in the pack (a kind with no frames is not drawn, never another kind's)?
export function partner_in_pack(frames) {
  return frames > 0 ? 1 : 0;
}

// Which of her poses she shows on her tile.
export function partner_pose(game, night) {
  if (partner_lee(game) === 1) return POSE_PLANTED;
  if (game_here(game).pt_stay !== PARTNER_STAY) return POSE_IDLE;
  const kind = game.dock.mibi_sp[game.partner];
  if (night && curl_own(kind) === 1) return POSE_CURL;
  return kind === PARTNER_WATCH_KIND ? POSE_WATCH : POSE_WAIT;
}
