// The Untuva's nose (her help at his heel): after a step of his, a buried pod within PARTNER_NOSE_REACH tiles of her that no Call has
// shown shows as a Call shows it, with no light spent and nobody startled; she leaves his heel, walks to its tile one tile for each step
// of his and waits there (PARTNER_NOSE: no help, no extra tile, the top bar says she stays) until he digs it up (she is at his heel
// again) or tells her to come (the pod stays shown, so it is not found twice). Writes only through state/.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { PARTNER_NOSE, PARTNER_NOSE_REACH, PARTNER_NOSE_KIND } from '../data/partner.mjs';
import { MSG_SIGN_NOSE_HERE, MSG_SIGN_NOSE_NEAR } from '../data/codes.mjs';
import { SIGN_PRI_NOTICE } from '../data/signs.mjs';
import { game_here } from '../state/game.mjs';
import { podw_show } from '../state/hold.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { game_partner_put, game_partner_stay } from '../state/partner.mjs';
import { partner_heel } from '../state/partner-lights.mjs';
import { pods_nose_find, pods_shown_buried_near } from './pods.mjs';
import { stand_wild } from './stand.mjs';

// The tiles between two tiles, up and down and across.
function tiles_between(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// The neighbour of her tile, direction `dir`: nearer the pod tile (tx, ty) than her own tile, or -1 when it is not.
function nearer_dir(place, dir, tx, ty) {
  const here = tiles_between(place.pt_x, place.pt_y, tx, ty);
  return tiles_between(place.pt_x + DIR_DX[dir], place.pt_y + DIR_DY[dir], tx, ty) < here ? dir : -1;
}

// One tile toward the pod `at` of the list: a free tile nearer it. When the nearer tile is his own she steps round him, to a free tile
// across the way; when a cliff or a bush is in the way she stops on the nearest tile and the pod shows all the same.
function nose_walk(game, lv, place, at) {
  const [tx, ty] = [place.pod.x[at], place.pod.y[at]];
  let round = -1;   // the direction of the tile nearer the pod that is his: she goes round it
  for (let dir = 0; dir < 4; dir++) {
    if (nearer_dir(place, dir, tx, ty) < 0) continue;
    const [nx, ny] = [place.pt_x + DIR_DX[dir], place.pt_y + DIR_DY[dir]];
    if (stand_wild(game, lv, -1, nx, ny) === 1) { place.pt_x = nx; place.pt_y = ny; return; }
    if (nx === game.x && ny === game.y) round = dir;
  }
  if (round < 0) return;
  for (let dir = 0; dir < 4; dir++) {
    const [nx, ny] = [place.pt_x + DIR_DX[dir], place.pt_y + DIR_DY[dir]];
    const across = DIR_DX[dir] * DIR_DX[round] + DIR_DY[dir] * DIR_DY[round] === 0;
    if (across && stand_wild(game, lv, -1, nx, ny) === 1) { place.pt_x = nx; place.pt_y = ny; return; }
  }
}

function untuva_partner(game) {
  return game.partner >= 0 && game.phase === PHASE_PLACE && game.dock.mibi_sp[game.partner] === PARTNER_NOSE_KIND ? 1 : 0;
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
