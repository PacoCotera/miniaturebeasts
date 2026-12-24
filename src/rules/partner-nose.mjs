// The Untuva's nose (her help at his heel): after a step of his, a buried pod within PARTNER_NOSE_REACH tiles of her that no Call has
// shown shows as a Call shows it, with no light spent and nobody startled; she leaves his heel, walks to a free side of its tile (never
// its own tile, never between him and it), one tile for each step of his, and waits there, her face to it (PARTNER_NOSE: no help, no extra
// tile, the top bar says she stays) until he digs it up (she is at his heel again) or tells her to come (the pod stays shown, so it is
// not found twice). Writes only through state/.
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_DX, DIR_DY } from '../data/walk.mjs';
import { PARTNER_HEEL, PARTNER_NOSE, PARTNER_NOSE_REACH, PARTNER_NOSE_KIND } from '../data/partner.mjs';
import { MSG_SIGN_NOSE_HERE, MSG_SIGN_NOSE_NEAR } from '../data/codes.mjs';
import { SIGN_PRI_NOTICE } from '../data/signs.mjs';
import { game_here } from '../state/game.mjs';
import { podw_show } from '../state/hold.mjs';
import { game_note_say } from '../state/note-say.mjs';
import { game_partner_stay } from '../state/partner.mjs';
import { partner_heel } from '../state/partner-lights.mjs';
import { pods_nose_find, pods_shown_buried_near } from './pods.mjs';
import { sites_rim_refuses } from './sites.mjs';
import { stand_wild } from './stand.mjs';

// The tiles between two tiles, up and down and across.
function tiles_between(ax, ay, bx, by) {
  return Math.abs(ax - bx) + Math.abs(ay - by);
}

// May she step or wait on tile (x, y): ground a wild one can stand on, and never the pod's own tile (it stays empty, the pod shows whole).
function free_for_her(game, lv, x, y, pod) {
  return (x !== pod.x || y !== pod.y) && stand_wild(game, lv, -1, x, y) === 1 ? 1 : 0;
}

// May she take the step `dir` from her tile: a free tile, and no cliff line between the two.
function step_free(game, lv, place, dir, pod) {
  const [nx, ny] = [place.pt_x + DIR_DX[dir], place.pt_y + DIR_DY[dir]];
  return sites_rim_refuses(lv, place.pt_x, place.pt_y, nx, ny) === 0 ? free_for_her(game, lv, nx, ny, pod) : 0;
}

// Does the step `dir` from her tile bring her nearer the tile `to`?
function steps_nearer(place, dir, to) {
  const [nx, ny] = [place.pt_x + DIR_DX[dir], place.pt_y + DIR_DY[dir]];
  return tiles_between(nx, ny, to.x, to.y) < tiles_between(place.pt_x, place.pt_y, to.x, to.y) ? 1 : 0;
}

// Of the steps nearer the tile `to` onto a free tile, the one along the axis with the most left to go (so she rounds a corner late, not
// early), or -1 when there is none.
function nearer_free(game, lv, place, to, pod) {
  let best = -1;
  let most = -1;
  for (let dir = 0; dir < 4; dir++) {
    const along = DIR_DX[dir] !== 0 ? Math.abs(to.x - place.pt_x) : Math.abs(to.y - place.pt_y);
    const free = step_free(game, lv, place, dir, pod);
    if (steps_nearer(place, dir, to) === 1 && free === 1 && along > most) { best = dir; most = along; }
  }
  return best;
}

// The step nearer `to` that the pod's tile or his is on, or -1: she goes round it, to a free tile across the way.
function round_dir(game, lv, place, to, pod) {
  for (let dir = 0; dir < 4; dir++) {
    const [nx, ny] = [place.pt_x + DIR_DX[dir], place.pt_y + DIR_DY[dir]];
    if (steps_nearer(place, dir, to) === 0 || ((nx !== pod.x || ny !== pod.y) && (nx !== game.x || ny !== game.y))) continue;
    for (let across = 0; across < 4; across++) {
      const crossing = DIR_DX[across] * DIR_DX[dir] + DIR_DY[across] * DIR_DY[dir] === 0;
      if (crossing && step_free(game, lv, place, across, pod) === 1) return across;
    }
  }
  return -1;
}

// One tile toward the tile `to`; round him or the pod when one is in her way. A cliff or a bush in the way stops her on the nearest tile
// and the pod shows all the same.
function nose_step(game, lv, place, to, pod) {
  let dir = nearer_free(game, lv, place, to, pod);
  if (dir < 0) dir = round_dir(game, lv, place, to, pod);
  if (dir < 0) return;
  place.pt_x += DIR_DX[dir];
  place.pt_y += DIR_DY[dir];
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
    if (going < 0) game_partner_stay(game, PARTNER_HEEL);   // dug up by some other way: she is at his heel again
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

// He dug a pod up: she is at his heel again, whatever other pod shows. She keeps her tile, seen, and follows at his next step.
export function partner_nose_dug(game) {
  if (untuva_partner(game) === 0) return;
  const place = game_here(game);
  if (place.pt_stay === PARTNER_NOSE) game_partner_stay(game, PARTNER_HEEL);
}
