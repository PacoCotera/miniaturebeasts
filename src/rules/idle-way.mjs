// The compass word of a way, whole numbers: the reference's dirWord(dx, dy, n) with n the length of (dx, dy). A leg leans its way when its
// square is over 9/400 of the length's square (15 hundredths of n); a leg more than twice the other is said alone. WAY_CLOSE when it leans
// no way. (finds_way_of is the same word with n the longer leg, which the Call's report uses.)
import {
  WAY_CLOSE, WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT,
} from '../data/walk.mjs';
import { MAP_W } from '../data/expedition.mjs';

// A way that leans both up or down and to a side: a leg more than twice the other is said alone, else the corner.
function way_corner(dx, dy, up, side) {
  if (dx * dx > 4 * dy * dy) return side > 0 ? WAY_E : WAY_W;
  if (dy * dy > 4 * dx * dx) return up < 0 ? WAY_N : WAY_S;
  if (up < 0) return side > 0 ? WAY_NE : WAY_NW;
  return side > 0 ? WAY_SE : WAY_SW;
}

// The word of a way from the sides it leans: `up` is -1 north, 1 south or 0, `side` is -1 west, 1 east or 0 (the reference's
// dirWord, once the lean is decided).
export function idle_way_pick(dx, dy, up, side) {
  if (up === 0 && side === 0) return WAY_CLOSE;
  if (up !== 0 && side !== 0) return way_corner(dx, dy, up, side);
  if (up !== 0) return up < 0 ? WAY_N : WAY_S;
  return side > 0 ? WAY_E : WAY_W;
}

export function idle_way_of(dx, dy) {
  const n2 = dx * dx + dy * dy;
  const up = 400 * dy * dy > 9 * n2 ? Math.sign(dy) : 0;
  const side = 400 * dx * dx > 9 * n2 ? Math.sign(dx) : 0;
  return idle_way_pick(dx, dy, up, side);
}

// The word of a drift of `steps` steps that came to (dx, dy) in all (the reference's dirWord over the count of steps, not the length): a
// leg leans its way when its share of the steps is over 15 hundredths, that is 20 times the leg over 3 times the steps.
export function idle_way_over(dx, dy, steps) {
  const up = 20 * Math.abs(dy) > 3 * steps ? Math.sign(dy) : 0;
  const side = 20 * Math.abs(dx) > 3 * steps ? Math.sign(dx) : 0;
  return idle_way_pick(dx, dy, up, side);
}

// One step of a way in x and in y (the reference's DIR_VEC), by WAY_ code; WAY_CLOSE is none.
const WAY_VX = [0, 0, 1, 1, 1, 0, -1, -1, -1];
const WAY_VY = [0, -1, -1, 0, 1, 1, 1, 0, -1];

export function idle_way_vx(way) {
  return WAY_VX[way];
}

export function idle_way_vy(way) {
  return WAY_VY[way];
}

// The facing that turns him toward the tile (tx, ty) from (x, y) (the reference's faceDirOf): the longer axis wins, the row on a
// tie; -1 on his own tile.
export function idle_face_of(x, y, tx, ty) {
  const dx = tx - x;
  const dy = ty - y;
  if (dx === 0 && dy === 0) return -1;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? DIR_LEFT : DIR_RIGHT;
  return dy < 0 ? DIR_UP : DIR_DOWN;
}

// The compass way (a WAY_* code) from the place he is in to the place at realm cell `cell`, by the places across and down.
export function way_to_cell(game, cell) {
  return idle_way_of((cell % MAP_W) - (game.cell % MAP_W), ((cell / MAP_W) | 0) - ((game.cell / MAP_W) | 0));
}
