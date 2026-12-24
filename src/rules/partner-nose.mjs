// The Untuva's nose (her help at his heel): after a step of his, a buried pod within PARTNER_NOSE_REACH tiles of her that no Call has
// shown shows as a Call shows it, with no light spent and nobody startled; she leaves his heel, walks to its tile one tile for each step
// of his and waits there (PARTNER_NOSE: no help, no extra tile, the top bar says she stays) until he digs it up (she is at his heel
// again) or tells her to come (the pod stays shown, so it is not found twice). Writes only through state/.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY, PLACE_MAX_W, PLACE_MAX_H } from '../data/walk.mjs';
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

const SPAN = PLACE_MAX_W * PLACE_MAX_H;
const came = new Int16Array(SPAN);   // for each tile reached by the search: the tile it was reached from, -1 for not reached
const queue = new Int16Array(SPAN);

// The tiles next to tile `at` of the search that she can stand on and the search has not reached: they join the queue. Returns the new tail.
function reach_expand(game, lv, at, tail) {
  const wide = lv.grid.width;
  const ax = at % wide;
  const ay = (at / wide) | 0;
  let end = tail;
  for (let dir = 0; dir < 4; dir++) {
    const nx = ax + DIR_DX[dir];
    const ny = ay + DIR_DY[dir];
    if (nx < 0 || ny < 0 || nx >= wide || ny >= lv.grid.height || came[ny * wide + nx] >= 0) continue;
    if (stand_wild(game, lv, -1, nx, ny) === 0) continue;
    came[ny * wide + nx] = at;
    queue[end] = ny * wide + nx;
    end += 1;
  }
  return end;
}

// The tile she goes toward from tile `from`: the tile (tx, ty) when she can reach it over ground she can stand on, else the reached tile
// nearest it (a cliff between: she stops there and the pod still shows). Her tile is `from` when she is nearest already.
function reach_goal(game, lv, from, tx, ty) {
  const wide = lv.grid.width;
  came.fill(-1);
  came[from] = from;
  queue[0] = from;
  let head = 0;
  let tail = 1;
  let best = from;
  let best_far = tiles_between(from % wide, (from / wide) | 0, tx, ty);
  while (head < tail && best_far > 0) {
    const at = queue[head];
    head += 1;
    const far = tiles_between(at % wide, (at / wide) | 0, tx, ty);
    if (far < best_far) { best = at; best_far = far; }
    tail = reach_expand(game, lv, at, tail);
  }
  return best;
}

// One tile toward the pod `at` of the list along the shortest way over ground she can stand on, round whatever is in it.
function nose_walk(game, lv, place, at) {
  const wide = lv.grid.width;
  const from = place.pt_y * wide + place.pt_x;
  let goal = reach_goal(game, lv, from, place.pod.x[at], place.pod.y[at]);
  if (goal === from) return;
  while (came[goal] !== from) goal = came[goal];
  place.pt_x = goal % wide;
  place.pt_y = (goal / wide) | 0;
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
