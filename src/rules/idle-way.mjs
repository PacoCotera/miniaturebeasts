// The compass word of a way, whole numbers: the reference's dirWord(dx, dy, n) with n the length of (dx, dy). A leg leans its way when its square is over 9/400 of the length's square (15 hundredths of n);
// a leg more than twice the other is said alone. WAY_CLOSE when it leans no way. (finds_way_of is the same word with n the longer leg, which the Call's report uses.)
import {
  WAY_CLOSE, WAY_N, WAY_NE, WAY_E, WAY_SE, WAY_S, WAY_SW, WAY_W, WAY_NW, DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT,
} from '../data/walk.mjs';

export function idle_way_of(dx, dy) {
  const n2 = dx * dx + dy * dy;
  const lean_x = 400 * dx * dx > 9 * n2;
  const lean_y = 400 * dy * dy > 9 * n2;
  const north = lean_y && dy < 0;
  const south = lean_y && dy > 0;
  const east = lean_x && dx > 0;
  const west = lean_x && dx < 0;
  if (!north && !south && !east && !west) return WAY_CLOSE;
  if ((north || south) && (east || west)) {
    if (dx * dx > 4 * dy * dy) return east ? WAY_E : WAY_W;
    if (dy * dy > 4 * dx * dx) return north ? WAY_N : WAY_S;
    if (north) return east ? WAY_NE : WAY_NW;
    return east ? WAY_SE : WAY_SW;
  }
  if (north) return WAY_N;
  if (south) return WAY_S;
  return east ? WAY_E : WAY_W;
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

// The facing that turns him toward the tile (tx, ty) from (x, y) (the reference's faceDirOf): the longer axis wins, the row on a tie; -1 on
// his own tile.
export function idle_face_of(x, y, tx, ty) {
  const dx = tx - x;
  const dy = ty - y;
  if (dx === 0 && dy === 0) return -1;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? DIR_LEFT : DIR_RIGHT;
  return dy < 0 ? DIR_UP : DIR_DOWN;
}
