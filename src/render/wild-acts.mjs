// A plain Loika's signed frames for what she does: eating, alert, shaking (one pose of render/fx.mjs `wild` each; -1 when she is not).
// Eating: one frame a beat while she eats the fruit on the ground (ST_EAT) or from his hand (night.eat). Alert: the first frame for
// WILD_ALERT_MS from when she became alert (`since`, ms), then the second as long as she stays so. Shaking: four frames in a loop, one each
// WILD_SHAKE_MS; they carry the sway, so no pixel jiggle is added. Without motion she holds the second alert frame and does not shake.
import { ST_EAT, ST_ALERT, CREATURE_SHAKE_FRAMES } from '../data/creatures.mjs';
import { WILD_ALERT_MS, WILD_SHAKE_MS } from '../data/effects.mjs';
import { game_here } from '../state/game.mjs';
import { wild_motion, MOTION_SHAKE } from './wild-motion.mjs';

const eating_of = (pl, game, i) => pl.cr_st[i] === ST_EAT || game.night.eat[pl.cr_id[i]] > 0;
const alert_of = (pose, since, now) => Number(pose.motion === 0 || now - since >= WILD_ALERT_MS);

// Sets pose.eat, pose.alert and pose.shake (and takes the jiggle away from a shake) of creature i, whose pose.game, pose.frame and
// pose.motion are set; `since` is when she became alert (-1 when she is not).
export function wild_acts(pose, game, i, since, now) {
  const pl = game_here(game);
  pose.eat = -1;
  pose.alert = -1;
  pose.shake = -1;
  if (pose.game !== 1) return;
  if (eating_of(pl, game, i)) pose.eat = pose.frame;
  else if (pl.cr_st[i] === ST_ALERT && since >= 0) pose.alert = alert_of(pose, since, now);
  else if (pose.motion !== 0 && wild_motion(pl, i) === MOTION_SHAKE) {
    pose.shake = Math.floor(now / WILD_SHAKE_MS) % CREATURE_SHAKE_FRAMES;
    pose.dx = 0;
  }
}
