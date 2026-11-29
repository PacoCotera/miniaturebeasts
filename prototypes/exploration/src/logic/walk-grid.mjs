// The walk grid of a generator 7 place, as the bake wrote it: per tile, whether it walks (lay.tiles, from the place's block mask) and, one bit a side, the steps out of it that a drawn rim
// line refuses (lay.rimSteps, from the bake's rimSteps: a ring cell is walked, the step across its line is not). One rule reads it, for a step inside a place and for a step over its
// border. No game state: layouts in, the answer out.
import { T_BLOCK } from "./world.mjs";

export const RIM_BIT = { up: 1, down: 2, left: 4, right: 8 };
const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' }, STEP = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const rimAt = (lay, x, y, dir) => !!(lay.rimSteps && lay.rimSteps[y * lay.w + x] & RIM_BIT[dir]);

// The one step: from tile x, y of la toward dir. Returns { x, y, out, rim }: the tile it lands on; out: the step leaves la, and x, y are then the tile across the border in the place
// beyond (the same row or column, continued; lb is that place, where it is known); rim: a rim line is drawn between the two tiles, in la or, over the border, in lb (the line is never
// crossed, from either side). Whether the tile landed on can be stood on is its own question (the page's occupant, or tileWalks below).
export function gridStep(la, x, y, dir, lb) {
  const [dx, dy] = STEP[dir], X = x + dx, Y = y + dy, rim = rimAt(la, x, y, dir);
  if (X >= 0 && Y >= 0 && X < la.w && Y < la.h) return { x: X, y: Y, out: false, rim };
  if (!lb) return { x: X, y: Y, out: true, rim };
  const bx = dx > 0 ? 0 : dx < 0 ? lb.w - 1 : x, by = dy > 0 ? 0 : dy < 0 ? lb.h - 1 : y;
  return { x: bx, y: by, out: true, rim: rim || rimAt(lb, bx, by, BACK[dir]) };
}
// The same check for whoever else steps inside a place (a wild one, a partner, a path search): the orthogonal step from (fx, fy) to (tx, ty) crosses a drawn rim line.
// Whoever already stands on the far side keeps its level: only the step across is refused.
export function rimRefuses(lay, fx, fy, tx, ty) {
  if (fx < 0 || fy < 0 || fx >= lay.w || fy >= lay.h) return false;
  const dx = tx - fx, dy = ty - fy; if (Math.abs(dx) + Math.abs(dy) !== 1) return false;
  return rimAt(lay, fx, fy, dy < 0 ? 'up' : dy > 0 ? 'down' : dx < 0 ? 'left' : 'right');
}

// The map's summary of the side between la and lb, la being the west cell (east) or the north one: open where its tiles hold a run of 2+ pairs that walk, closed otherwise.
// mask: one byte a tile along the side (north to south, or west to east), 1 where open.
const tilesWalk = (la, a, lb, b) => !T_BLOCK[la.tiles[a]] && !T_BLOCK[lb.tiles[b]];
export function sideOf(la, lb, east) {
  const len = east ? la.h : la.w, mask = new Uint8Array(len);
  for (let k = 0, s = 0; k <= len; k++) {
    if (k < len && (east ? tilesWalk(la, k * la.w + la.w - 1, lb, k * lb.w) : tilesWalk(la, (la.h - 1) * la.w + k, lb, k))) continue;
    if (k - s >= 2) mask.fill(1, s, k);
    s = k + 1; }
  return { open: mask.includes(1), mask, len, east };
}
