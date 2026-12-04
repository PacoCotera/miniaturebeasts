// The teaching line the message box takes when nothing else holds it: where the food comes from
// (the reference's loikaTeach :984-991, inside teachStep :899-915).
// Due when a named Loika is in sight with her ease below gone, it is the first walk, no fruit is in the hand
// and `teach:eats` is not spent. The flag is spent at the first feed from his hand (rules/feed.mjs, as
// awardMoment :3117 does), so the line stops for good then, whatever the Station knows.
// No pod in the Case: teachStep reaches loikaTeach only where the Case holds none (:905-909),
// the pod's own lines come first. Reads the game; writes nothing.
import { EASE_GONE } from '../data/ease.mjs';
import { ONCE_TEACH_EATS } from '../data/once.mjs';
import { once_has } from '../state/once.mjs';
import { first_walk } from './first-walk.mjs';

// 1 when the line is due for `her`, the named Loika the screen names in the place where he stands
// (rules/her-screen.mjs, -1 for none).
export function teach_fruit_due(game, her) {
  if (her < 0 || game.carry !== 0 || game.hold.pod_n > 0) return 0;
  if (first_walk(game) === 0 || once_has(game.once, ONCE_TEACH_EATS) === 1) return 0;
  const here = game.place[game.slot];
  for (let i = 0; i < here.cr_n; i++) {
    if (here.cr_id[i] === her) return here.cr_ease[i] < EASE_GONE ? 1 : 0;
  }
  return 0;
}
