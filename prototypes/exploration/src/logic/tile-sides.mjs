// The side between two land cells of a generator 7 region, read off both places' walk grids: their tiles, and the steps the bake wrote as refused (lay.rimSteps: across a drawn rim line).
// A change of level with no line drawn is a slope and walks. No game state: two layouts in, the answer out; the same answer from either cell.
import { T_BLOCK } from "./world.mjs";
import { RIM_BIT } from "./rim.mjs";

const BACK = { up: 'down', down: 'up', left: 'right', right: 'left' };
const tilesWalk = (la, a, lb, b) => !T_BLOCK[la.tiles[a]] && !T_BLOCK[lb.tiles[b]];

// The side between la and lb, la being the west cell (east) or the north one: open where its tiles hold a run of 2+ pairs that walk, closed otherwise.
// mask: one byte a tile along the side (north to south, or west to east), 1 where open.
export function sideOf(la, lb, east) {
  const len = east ? la.h : la.w, mask = new Uint8Array(len);
  for (let k = 0, s = 0; k <= len; k++) {
    if (k < len && (east ? tilesWalk(la, k * la.w + la.w - 1, lb, k * lb.w) : tilesWalk(la, (la.h - 1) * la.w + k, lb, k))) continue;
    if (k - s >= 2) mask.fill(1, s, k);
    s = k + 1; }
  return { open: mask.includes(1), mask, len, east };
}

// A step toward dir from tile x, y of la into lb: the tile it lands on (the same row or column, continued), or null where the grids refuse it: a tile that does not walk, or a rim line
// drawn between the two in either place (the line is never crossed, from either side).
export function landingOf(la, lb, dir, x, y) {
  const bx = dir === 'right' ? 0 : dir === 'left' ? lb.w - 1 : x, by = dir === 'down' ? 0 : dir === 'up' ? lb.h - 1 : y, a = y * la.w + x, b = by * lb.w + bx;
  return tilesWalk(la, a, lb, b) && !(la.rimSteps[a] & RIM_BIT[dir]) && !(lb.rimSteps[b] & RIM_BIT[BACK[dir]]) ? { x: bx, y: by } : null;
}
