// Does her partner stand on a tile of her own to be drawn: she walks with him, not under his feet? (Her picture is render/world.mjs's:
// her kind's own frames, drawn where the rules put her, rules/partner.mjs; her own coat on the walk is a later art step.)
import { game_here } from '../state/game.mjs';
import { podw_shown_at } from '../state/hold.mjs';
import { curl_own, curl_art } from './creaturepose.mjs';
import { PARTNER_STAY, PARTNER_NOSE, PARTNER_WATCH_KIND, PARTNER_ALERT_FRAME } from '../data/partner.mjs';
import { WILD_PLANTED_MS } from '../data/effects.mjs';

export const POSE_IDLE = 0;   // at his heel
export const POSE_CURL = 1;   // waiting at night
export const POSE_WATCH = 2;  // waiting by day, in her kind's alert frame
export const POSE_PLANTED = 4; // planted at his side in rain (her lee): the Azkon's setting frame, then her held frame
export const POSE_NOSE = 5;   // the Untuva on the pod she smelled: her sniff frame, head down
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
export function partner_pose(game, night, lee) {
  if (lee === 1) return POSE_PLANTED;
  const place = game_here(game);
  // on her way to the pod she walks; on its tile she puts her face down
  if (place.pt_stay === PARTNER_NOSE) return podw_shown_at(place.pod, place.pt_x, place.pt_y) >= 0 ? POSE_NOSE : POSE_IDLE;
  if (place.pt_stay !== PARTNER_STAY) return POSE_IDLE;
  const kind = game.dock.mibi_sp[game.partner];
  if (night && curl_own(kind) === 1) return POSE_CURL;
  return kind === PARTNER_WATCH_KIND ? POSE_WATCH : POSE_WAIT;
}

// Her lee: the Azkon's setting frame for WILD_PLANTED_MS from when she planted herself, then her held frame (with less motion: the held
// frame only), as the wild one's (wild-motion.mjs planted_pose). The clock is the render's own, restarted by his next step and by every
// time she is not planted, so each planting sets first.
let planted_since = -1, planted_moves = -1;

// The Untuva's sniff frame, her head down (art.creature_untuva_flinch: 0 her flinch, 1 her sniff); her idle frame when not in the pack.
function sniff_frame(art, idle) {
  return art.creature_untuva_flinch === null ? idle : art.creature_untuva_flinch[1];
}

// Her frame: planted, curled (waiting at night), her alert frame (waiting by day) or `idle` (at heel, or waiting without one).
export function partner_frame(pose, art, idle, sc) {
  if (pose !== POSE_PLANTED) planted_since = -1;
  if (pose === POSE_CURL) return curl_art(art, sc.game.dock.mibi_sp[sc.game.partner], false)[0];
  if (pose === POSE_WATCH) return art.creature_alert[PARTNER_ALERT_FRAME];
  if (pose === POSE_NOSE) return sniff_frame(art, idle);
  if (pose !== POSE_PLANTED) return idle;
  if (planted_since < 0 || planted_moves !== sc.game.moves) { planted_since = sc.now; planted_moves = sc.game.moves; }
  return art.creature_azkon_planted[sc.motion !== 0 && sc.now - planted_since < WILD_PLANTED_MS ? 0 : 1];
}

// Is she drawn turned to him: she watches or is planted, and he is west of her?
export function partner_turned(pose, explorer_x, partner_x) {
  return (pose === POSE_WATCH || pose === POSE_PLANTED) && explorer_x < partner_x;
}
