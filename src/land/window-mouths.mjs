// A path laid on to the mouths of a crossing (owner note 238, "paths and water crossings do not integrate"). Where a path ends in grass
// within MOUTH_REACH tiles of the end of a crossing, on the line of the crossing, the grass between them takes the path's ground, the
// width of the crossing, so the path is one road over the water. No path is made where none comes near. Like the run of a trail on
// to a ford (window-extend.mjs) it changes the drawn land only: the decor and the hold read the land as it was.
// A mouth is a ford tile with grass on one side (its step) and the crossing (ford or water) on the other. The mouth's tiles along its
// edge are one group, the width of the crossing; the group is laid as far as its nearest path.
//   land_win_mouths(win)   changes win.t in place and marks the tiles it laid in win.mouth (the picture draws them; no creature, decor or
//                          hold reads them as path: place-pack.mjs bare_write); answers the number of tiles it laid
import { TV_PATH, TV_GRASS, TV_FORD, TV_WATER, TV_DEEP } from './terrain-k.mjs';
import { land_win_blocks_ok } from './window-tidy.mjs';
import { WIN_W, MOUTH_REACH } from './window-k.mjs';

const STEPS = Int32Array.of(-1, 1, -WIN_W, WIN_W);   // the way out of the crossing: west, east, north, south
const NONE = 99;   // the distance of no path
const MARGIN = MOUTH_REACH + 1;   // the tiles kept off the window's edge

function is_mouth(win, tile, step) {
  const land = win.t;
  const behind = land[tile - step];
  return land[tile] === TV_FORD && land[tile + step] === TV_GRASS && (behind === TV_FORD || behind === TV_WATER || behind === TV_DEEP);
}

// How far out from the mouth tile the nearest path is, over grass only (1 when it touches the crossing); NONE where there is none.
function path_distance(win, tile, step) {
  for (let far = 1; far <= MOUTH_REACH; far++) {
    const ground = win.t[tile + far * step];
    if (ground === TV_PATH) return far;
    if (ground !== TV_GRASS) return NONE;
  }
  return NONE;
}

// The mouth group: its first tile, the way out (step), the way along its edge (side) and the distance its lines are laid to (far).
const group = { first: 0, step: 0, side: 0, far: 0 };

// Sets the tiles of the group's lines nearer than group.far that hold `from` to `ground`; answers the number of tiles set.
function lines_set(win, from, ground) {
  let count = 0;
  for (let at = group.first; is_mouth(win, at, group.step); at += group.side) {
    for (let out = 1; out < group.far; out++) {
      const tile = at + out * group.step;
      if (win.t[tile] !== from) continue;
      win.t[tile] = ground;
      win.mouth[tile] = ground === TV_PATH ? 1 : 0;
      count++;
    }
  }
  return count;
}

// 1 when every 2 x 2 block round the group's laid tiles can be drawn.
function lines_drawable(win) {
  for (let at = group.first; is_mouth(win, at, group.step); at += group.side) {
    for (let out = 1; out < group.far; out++) if (!land_win_blocks_ok(win, at + out * group.step)) return false;
  }
  return true;
}

// The mouth of `step` that starts at `first`: laid as far as its nearest path; answers the number of tiles laid (0 where it is not laid).
function mouth_lay(win, first, step, side) {
  let far = NONE;
  for (let at = first; is_mouth(win, at, step); at += side) far = Math.min(far, path_distance(win, at, step));
  if (far === NONE || far < 2) return 0;
  Object.assign(group, { first, step, side, far });
  const laid = lines_set(win, TV_GRASS, TV_PATH);
  if (lines_drawable(win)) return laid;
  lines_set(win, TV_PATH, TV_GRASS);
  return 0;
}

// The mouths of the four ways that start at the ford tile `tile`; answers the number of tiles laid.
function tile_mouths(win, tile) {
  let laid = 0;
  for (let way = 0; way < 4; way++) {
    const step = STEPS[way];
    const side = way < 2 ? win.W : 1;
    if (is_mouth(win, tile, step) && !is_mouth(win, tile - side, step)) laid += mouth_lay(win, tile, step, side);
  }
  return laid;
}

export function land_win_mouths(win) {
  let laid = 0;
  win.mouth.fill(0);
  for (let row = MARGIN; row < win.H - MARGIN; row++) {
    for (let col = MARGIN; col < win.W - MARGIN; col++) {
      if (win.t[row * win.W + col] === TV_FORD) laid += tile_mouths(win, row * win.W + col);
    }
  }
  return laid;
}
