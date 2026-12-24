// The Untuva's nose (her help at his heel): after a step of his, a buried pod within PARTNER_NOSE_REACH tiles of her that no Call has
// shown shows as a Call shows it, with no light spent and nobody startled; she leaves his heel, walks to a free side of its tile (never
// its own tile, never between him and it), one tile for each step of his, and waits there, her face to it (PARTNER_NOSE: no help, no extra
// tile, the top bar says she stays) until he digs it up (she is at his heel again) or tells her to come (the pod stays shown, so it is
// not found twice). Writes only through state/.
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
import { SITE_FIELD, SITE_QUEUE } from './sites.mjs';

// The tiles between two tiles, up and down and across.
function tiles_between(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// May she step or wait on tile (x, y): ground a wild one can stand on, and never the pod's own tile (it stays empty, the pod shows whole).
function free_for_her(game, lv, x, y, pod) {
  return (x !== pod.x || y !== pod.y) && stand_wild(game, lv, -1, x, y) === 1 ? 1 : 0;
}

// The scratch of rules/sites.mjs, as left_feed_fruit uses it: PARENT holds, of each tile she can walk to, the tile before it on the way from
// hers (-1 hers, -2 not reached); QUEUE the tiles reached, nearest first.
const PARENT = SITE_FIELD;
const QUEUE = SITE_QUEUE;

// Spreads out from her tile over the tiles she can walk to, not through the pod's tile, nor his, nor a bush or a cliff. Returns how many.
function reach_fill(game, lv, place, pod) {
  const width = lv.grid.width;
  PARENT.fill(-2, 0, width * lv.grid.height);
  QUEUE[0] = place.pt_y * width + place.pt_x;
  PARENT[QUEUE[0]] = -1;
  let tail = 1;
  for (let head = 0; head < tail; head++) {
    const [col, row] = [QUEUE[head] % width, Math.floor(QUEUE[head] / width)];
    for (let dir = 0; dir < 4; dir++) {
      const [nx, ny] = [col + DIR_DX[dir], row + DIR_DY[dir]];
      if (free_for_her(game, lv, nx, ny, pod) === 0 || PARENT[ny * width + nx] !== -2) continue;
      PARENT[ny * width + nx] = QUEUE[head];
      QUEUE[tail++] = ny * width + nx;
    }
  }
  return tail;
}

// One tile on her way to the tile `to`, or, when a cliff or a bush shuts the way, to the nearest tile she can reach: she stops there and
// the pod shows all the same. She walks round him and round the pod.
function nose_step(game, lv, place, to, pod) {
  const [width, count] = [lv.grid.width, reach_fill(game, lv, place, pod)];
  const far = (i) => tiles_between(QUEUE[i] % width, Math.floor(QUEUE[i] / width), to.x, to.y);
  let best = 0;
  for (let i = 1; i < count; i++) if (far(i) < far(best)) best = i;
  let at = QUEUE[best];
  if (PARENT[at] < 0) return;   // she is on the nearest tile already
  while (PARENT[PARENT[at]] >= 0) at = PARENT[at];
  place.pt_x = at % width;
  place.pt_y = Math.floor(at / width);
}

// Where the tile (fx, fy) lies on the line through the pod and the tile (sx, sy) beside it: above 0 on the side of (sx, sy), below 0 across
// the pod, 0 when the three are not in one line (or it is the pod's own).
function line_dot(fx, fy, sx, sy, pod) {
  const [dx, dy, hx, hy] = [sx - pod.x, sy - pod.y, fx - pod.x, fy - pod.y];
  return hx * dy - hy * dx === 0 ? hx * dx + hy * dy : 0;
}

// The side of the pod she waits on is ranked: east and west first, then north, south last (her picture would stand over the pod's); the
// tile nearer her way first. Rank -1: not free, or on his line to the pod (she would stand in front of it).
const SIDE_TIER = [1, 2, 0, 0];   // by direction: up, down, left, right
function side_rank(game, lv, place, dir, pod) {
  const [sx, sy] = [pod.x + DIR_DX[dir], pod.y + DIR_DY[dir]];
  if (line_dot(game.x, game.y, sx, sy, pod) > 0) return -1;
  const own = sx === place.pt_x && sy === place.pt_y;
  return own || free_for_her(game, lv, sx, sy, pod) === 1 ? SIDE_TIER[dir] * 100 + tiles_between(place.pt_x, place.pt_y, sx, sy) : -1;
}

// The direction from the pod of the side she waits on, or -1 when none of its four sides can be stood on.
function side_pick(game, lv, place, pod) {
  let best = -1;
  let best_rank = -1;
  for (let dir = 0; dir < 4; dir++) {
    const rank = side_rank(game, lv, place, dir, pod);
    if (rank >= 0 && (best < 0 || rank < best_rank)) { best = dir; best_rank = rank; }
  }
  return best;
}

// One tile toward a free side of the pod `at` of the list, and there she waits, her face to it (render/partner.mjs). Beside it already, and
// not on his line to it, she stays. With no side to stand on she goes for the nearest tile she can reach.
function nose_walk(game, lv, place, at) {
  const pod = { x: place.pod.x[at], y: place.pod.y[at] };
  if (tiles_between(place.pt_x, place.pt_y, pod.x, pod.y) === 1 && line_dot(game.x, game.y, place.pt_x, place.pt_y, pod) <= 0) return;
  const side = side_pick(game, lv, place, pod);
  nose_step(game, lv, place, side < 0 ? pod : { x: pod.x + DIR_DX[side], y: pod.y + DIR_DY[side] }, pod);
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
