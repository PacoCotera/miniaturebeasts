// Which baked picture a wild creature shows (world.mjs draws it): the Loika's and the Untuva's own eat and curled frames, the Azkon's curled ones.
import { SP_AZKON, SP_UNTUVA } from '../data/species.mjs';

// The picture of a pose that is not the step frame: eat, alert, shake, else the frame itself.
export function pose_or(art, pose, frame, kind) {
  if (pose.eat >= 0) return (kind === SP_UNTUVA ? art.creature_untuva_eat : art.creature_eat)[pose.eat];
  if (pose.alert >= 0) return art.creature_alert[pose.alert];
  return pose.shake >= 0 ? art.creature_shake[pose.shake] : frame;
}

// The curled frames of a sleeper: the saddled one's, the Untuva's, the Azkon's or the Loika's.
export function curl_art(art, kind, saddled) {
  if (saddled) return art.creature_saddled_curl;
  if (kind === SP_AZKON) return art.creature_azkon_curl;
  return kind === SP_UNTUVA ? art.creature_untuva_curl : art.creature_curl;
}
