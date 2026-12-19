// Which baked picture a wild creature shows (world.mjs draws it): the Loika's, Untuva's and Tuikis's own eat and curled
// frames, and the Azkon's curled frames.
import { SP_AZKON, SP_UNTUVA, SP_TUIKIS } from '../data/species.mjs';
import { FEAT_CUP } from '../data/pieces.mjs';
import { WILD_DRINK_LEAN_X, WILD_DRINK_LEAN_Y } from '../data/effects.mjs';

// The eat frames of a kind: the Untuva's, the Tuikis's or the Loika's.
function eat_art(art, kind) {
  if (kind === SP_UNTUVA) return art.creature_untuva_eat;
  return kind === SP_TUIKIS ? art.creature_tuikis_eat : art.creature_eat;
}

// The picture of a pose that is not the step frame: drink (the Tuikis at a dew cup), eat, alert, shake, else the frame itself.
export function pose_or(art, pose, frame, kind) {
  if (pose.drink >= 0) return art.creature_tuikis_drink[pose.drink];
  if (pose.eat >= 0) return eat_art(art, kind)[pose.eat];
  if (pose.alert >= 0) return art.creature_alert[pose.alert];
  return pose.shake >= 0 ? art.creature_shake[pose.shake] : frame;
}

// The curled frames of a sleeper: the saddled one's, the Untuva's, the Azkon's, the Tuikis's or the Loika's.
export function curl_art(art, kind, saddled) {
  if (saddled) return art.creature_saddled_curl;
  if (kind === SP_AZKON) return art.creature_azkon_curl;
  if (kind === SP_TUIKIS) return art.creature_tuikis_curl;
  return kind === SP_UNTUVA ? art.creature_untuva_curl : art.creature_curl;
}

// Where a Tuikis drinking is drawn from her tile, toward the cup she drinks at (cr_fid keeps its place in the level's list): `lean` (0 to 1)
// of WILD_DRINK_LEAN_X pixels east or west, else of WILD_DRINK_LEAN_Y pixels north or south. Only what is drawn moves, never her tile.
function cup_step(lv, pl, i, axis) {
  const slot = pl.cr_fid[i];
  if (slot < 0 || slot >= lv.feat_n || lv.feat_kind[slot] !== FEAT_CUP) return 0;
  const dx = Math.sign(lv.feat_x[slot] - pl.cr_x[i]);
  if (axis === 0) return dx;
  return dx === 0 ? Math.sign(lv.feat_y[slot] - pl.cr_y[i]) : 0;
}

export const drink_lean_x = (lv, pl, i, lean) => Math.round(cup_step(lv, pl, i, 0) * WILD_DRINK_LEAN_X * lean);
export const drink_lean_y = (lv, pl, i, lean) => Math.round(cup_step(lv, pl, i, 1) * WILD_DRINK_LEAN_Y * lean);
