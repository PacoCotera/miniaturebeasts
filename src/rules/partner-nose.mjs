// The Untuva's nose (her help at his heel): after a step of his, a buried pod within PARTNER_NOSE_REACH tiles of her that no Call has shown
// shows as a Call shows it, with no light spent and nobody startled; she leaves his heel, walks to its tile one tile for each step of his
// and waits there (PARTNER_NOSE: no help, no extra tile, the top bar says she stays) until he digs it up (she is at his heel again) or tells
// her to come (the pod stays shown, so it is not found twice). Writes only through state/.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { SP_UNTUVA } from '../data/species.mjs';
import { PARTNER_NOSE, PARTNER_NOSE_REACH } from '../data/partner.mjs';
import { MSG_SIGN_NOSE_HERE, MSG_SIGN_NOSE_NEAR } from '../data/codes.mjs';
import { SIGN_PRI_NOTICE } from '../data/signs.mjs';
import { game_here } from '../state/game.mjs';
import { podw_show } from '../state/hold.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { game_partner_put, game_partner_stay } from '../state/partner.mjs';
import { partner_heel } from '../state/partner-lights.mjs';
import { pods_nose_find, pods_shown_buried_near } from './pods.mjs';
import { cr_can_stand, cr_manhattan } from './cr-step.mjs';

// One tile toward the pod `at` of the list, on ground she can stand on and nearer than where she is; when no neighbour is nearer she stops
// (a cliff between: the nearest tile, the pod still shows).
function nose_walk(game, lv, place, at) {
  const tx = place.pod.x[at];
  const ty = place.pod.y[at];
  let best_d = cr_manhattan(place.pt_x, place.pt_y, tx, ty);
  let bx = -1;
  let by = -1;
  for (let dir = 0; dir < 4; dir++) {
    const x = place.pt_x + DIR_DX[dir];
    const y = place.pt_y + DIR_DY[dir];
    const d = cr_manhattan(x, y, tx, ty);
    if (d < best_d && cr_can_stand(game, lv, -1, x, y) === 1) { best_d = d; bx = x; by = y; }
  }
  if (bx >= 0) { place.pt_x = bx; place.pt_y = by; }
}

function untuva_partner(game) {
  return game.partner >= 0 && game.phase === PHASE_PLACE && game.dock.mibi_sp[game.partner] === SP_UNTUVA ? 1 : 0;
}

// He took a step. At his heel she smells the nearest hidden buried pod within her reach and goes to it; on her way she goes on.
export function partner_nose_step(game, lv) {
  if (untuva_partner(game) === 0) return;
  const place = game_here(game);
  if (place.pt_x < 0) return;
  if (place.pt_stay === PARTNER_NOSE) {
    const going = pods_shown_buried_near(place, place.pt_x, place.pt_y);
    if (going < 0) game_partner_put(game, game.x, game.y);   // dug up by some other way: she is at his heel again
    else nose_walk(game, lv, place, going);
    return;
  }
  if (partner_heel(game) === 0) return;
  const at = pods_nose_find(place, place.pt_x, place.pt_y, PARTNER_NOSE_REACH);
  if (at < 0) return;
  podw_show(place.pod, at);
  game_partner_stay(game, PARTNER_NOSE);
  // "Something is buried here" when he stands next to its tile, "close by" when he is farther off (design 12-22)
  const next_to = Math.max(Math.abs(game.x - place.pod.x[at]), Math.abs(game.y - place.pod.y[at])) <= 1;
  game_note_say(game, next_to ? MSG_SIGN_NOSE_HERE : MSG_SIGN_NOSE_NEAR, 0, 0, SIGN_PRI_NOTICE);
  nose_walk(game, lv, place, at);
}

// The check button was pressed: a pod dug up leaves her nothing to wait on, she comes to his heel.
export function partner_nose_dug(game) {
  if (untuva_partner(game) === 0) return;
  const place = game_here(game);
  if (place.pt_stay === PARTNER_NOSE && pods_shown_buried_near(place, place.pt_x, place.pt_y) < 0) game_partner_put(game, game.x, game.y);
}
