// A window's raised land (reference gen7/place.mjs lines 654-669, the stage marks 'raised' and 'cliff minFeature').
// land_win_raised(C, win, X, Y)   the recipe's ground kept (what a raised tile's top takes), then every tile on a level above the lowest
// becomes cliff and is marked
// raised (water lies only on the low ground); the cliff's outline is the blocks' outline and nothing else bites into it: terrain
//                                   the cliff has no pair with keeps one tile of grass between it and the rim, made on its side
//   land_win_cliff(win)             the minimum feature over the cliff alone
// Each cell's levels are read once, a tile at a time, beyond the realm's rim no level is read.
import { RW, RH } from './realm-k.mjs';
import { land_level_cell } from './levels-cell.mjs';
import { land_inland } from './levels-coast.mjs';
import { CW, CH, RAISE_OFF } from './levels-k.mjs';
import { WIN_X, WIN_Y, HX, HY } from './gates-k.mjs';
import { TV_GRASS, TV_CLIFF, LAND_CLIFF_LOWER, LAND_VALUES_CLIFF } from './terrain-k.mjs';
import { land_min_feature } from './passes.mjs';
import { FEATURE_ROUNDS } from './window-k.mjs';

// The tiles of the cell (cx, cy) whose level is above the lowest, at the window offset (ox, oy): raised, and cliff.
function raise_cell(C, win, cx, cy, i, j) {
  const base = land_level_cell(C.V, cx, cy);
  for (let ty = 0; ty < CH; ty++) {
    for (let tx = 0; tx < CW; tx++) {
      if (C.V.cell_r[base + ty * CW + tx] < 1 || land_inland(cx * CW + tx, cy * CH + ty) < RAISE_OFF) continue;
      const k = (j * CH + ty) * win.W + i * CW + tx;
      win.raised[k] = 1;
      win.t[k] = TV_CLIFF;
    }
  }
}

// 1 when the 3 x 3 round (x, y) holds raised land (relief.mjs's touchesRaised).
function touches_raised(win, x, y) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      const X = x + dx;
      const Y = y + dy;
      if (X >= 0 && Y >= 0 && X < win.W && Y < win.H && win.raised[Y * win.W + X] === 1) return true;
    }
  }
  return false;
}

// Terrain the cliff has no pair with keeps one tile of grass between it and the rim, made on its side. Sand too: a sand-grass edge
// reaching the rim would be a three-terrain corner.
function rim_grass(win) {
  for (let y = 0; y < win.H; y++) {
    for (let x = 0; x < win.W; x++) {
      const i = y * win.W + x;
      const v = win.t[i];
      if (!win.raised[i] && v !== TV_GRASS && LAND_CLIFF_LOWER[v] === 0 && touches_raised(win, x, y)) win.t[i] = TV_GRASS;
    }
  }
}

export function land_win_raised(C, win, X, Y) {
  win.recipe.set(win.t);
  win.raised.fill(0);
  for (let j = 0; j < WIN_Y; j++) {
    for (let i = 0; i < WIN_X; i++) {
      const cx = X - HX + i;
      const cy = Y - HY + j;
      if (cx >= 0 && cy >= 0 && cx < RW && cy < RH) raise_cell(C, win, cx, cy, i, j);
    }
  }
  rim_grass(win);
}

export function land_win_cliff(win) {
  land_min_feature(win.t, win.W, win.H, LAND_VALUES_CLIFF, LAND_VALUES_CLIFF, FEATURE_ROUNDS, false, null, null, win.K.w);
}
