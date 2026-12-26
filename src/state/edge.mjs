// What two places say about the side they share, and what a step in a place asks of it: whether the side opens at all (a run of two or
// more tile pairs that both walk) and where a step across it lands (the same row or column continued). Pure reads of two level records,
// the reference's logic/tile-sides.mjs sideOf and landingOf in whole numbers. The same answer from either place.
import {
  DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, DIR_DX, DIR_DY, T_WATER, T_ROCK, T_TRUNK, T_DEEP,
  T_WADE, T_SCREE, PRESS_STONE, PRESS_TREE, WHY_OPEN, WHY_EDGE,
  WHY_RIM, WHY_BLOCKED,
} from '../data/walk.mjs';
import { grid_holds } from './grid.mjs';
import { level_walks, level_kind, level_feat_at, level_rim, rim_scree } from './level.mjs';
import { soft_lets, level_soft } from './soft.mjs';
import {
  MSG_BLOCK_WATER, MSG_BLOCK_TREE, MSG_BLOCK_STONE, MSG_BLOCK_ROCK, MSG_CROSS_STEEP,
  MSG_BLOCK_WADE, MSG_BLOCK_SCREE,
} from '../data/codes.mjs';

// Does the tile walk, or let him on as soft ground (state/soft.mjs)? `ask` null: the level alone. `across` 1: the place a step lands in.
function tile_goes(ask, across, lv, i) {
  return level_walks(lv, i) === 1 || soft_lets(ask, ask === null ? -1 : across === 1 ? ask.across : ask.here, lv, i) === 1 ? 1 : 0;
}

function tiles_walk(la, from_tile, lb, to_tile, ask = null) {
  return tile_goes(ask, 0, la, from_tile) && tile_goes(ask, 1, lb, to_tile) ? 1 : 0;
}

// The column and the row in `lb` that a step toward dir from column x, row y of the place beside it lands on:
// the edge it crosses, the same row or column continued.
function across_x(lb, dir, x) {
  return dir === DIR_RIGHT ? 0 : dir === DIR_LEFT ? lb.grid.width - 1 : x;
}

function across_y(lb, dir, y) {
  return dir === DIR_DOWN ? 0 : dir === DIR_UP ? lb.grid.height - 1 : y;
}

// Whether pair `k` of the tiles along the side walks on both sides: the west cell's last column (or the north cell's last row) against the
// east cell's first (or the south's).
function side_pair_walks(west, east, sideways, k) {
  const from_tile = sideways ? k * west.grid.width + west.grid.width - 1 : (west.grid.height - 1) * west.grid.width + k;
  const to_tile = sideways ? k * east.grid.width : k;
  return tiles_walk(west, from_tile, east, to_tile);
}

// Does the side between `la` and `lb` open? dir is the way from la to lb. Open where a run of two or more neighbouring pairs
// of tiles walk on both sides.
export function edge_side_open(la, lb, dir) {
  const west_first = dir === DIR_RIGHT || dir === DIR_DOWN;   // the west cell (or the north one) comes first
  const west = west_first ? la : lb;
  const east = west_first ? lb : la;
  const sideways = dir === DIR_RIGHT || dir === DIR_LEFT;
  const len = sideways ? west.grid.height : west.grid.width;
  let run = 0;
  for (let k = 0; k <= len; k++) {
    if (k < len && side_pair_walks(west, east, sideways, k)) {
      run += 1;
    } else {
      if (run >= 2) return 1;
      run = 0;
    }
  }
  return 0;
}

// Can he stand on tile (x, y) of the place? Ground that walks (mud and scree too where state/soft.mjs lets him on) and no bush on it: what
// a step onto the tile asks first.
export function walk_stands(lv, x, y, ask = null) {
  return tile_goes(ask, 0, lv, y * lv.grid.width + x) === 1 && level_feat_at(lv, x, y) < 0;
}

// Why a step from (x, y) toward dir does not happen, or WHY_OPEN. A pure read of the level.
// No range line is read here: a step past the Probe's reach is answered by the map rules (rules/map.mjs, rules/expedition.mjs).
export function walk_check(lv, x, y, dir, ask = null) {
  const grid = lv.grid;
  const tx = x + DIR_DX[dir];
  const ty = y + DIR_DY[dir];
  const rim = level_rim(lv, x, y, dir);
  if (!grid_holds(grid, tx, ty)) return rim ? WHY_RIM : WHY_EDGE;
  if (rim) return WHY_RIM;
  return walk_stands(lv, tx, ty, ask) ? WHY_OPEN : WHY_BLOCKED;
}

// The tile a step from (x, y) of `la` toward dir lands on in `lb`, as y * 256 + x, or -1 where the grids refuse it: a tile that does not
// walk, or a rim line drawn across the side in either place.
export function edge_landing(la, lb, dir, at, ask = null) {
  const x = at & 255;
  const y = at >> 8;
  const bx = across_x(lb, dir, x);
  const by = across_y(lb, dir, y);
  const from_tile = y * la.grid.width + x;
  const to_tile = by * lb.grid.width + bx;
  if (!tiles_walk(la, from_tile, lb, to_tile, ask)) return -1;
  if (rim_scree(la, x, y) || rim_scree(lb, bx, by)) return by * 256 + bx;   // scree is the way over a rim line across the side (level_rim)
  if (level_rim(la, x, y, dir) === 1 || level_rim(lb, bx, by, dir ^ 1) === 1) return -1;
  return by * 256 + bx;
}

// The words for a step across the side that the grids refuse (the reference's crossBlockWords): the tile across, when it is one
// a word names (mud and scree: a Tuliko could take him over), else the cliff's.
export function edge_refusal_message(lb, dir, x, y) {
  const i = across_y(lb, dir, y) * lb.grid.width + across_x(lb, dir, x);
  if (level_soft(lb, i) === 1) return level_kind(lb, i) === T_WADE ? MSG_BLOCK_WADE : MSG_BLOCK_SCREE;   // a Tuliko could take him over
  return level_walks(lb, i) || lb.grid.steep[i] ? MSG_CROSS_STEEP : solid_refusal_message(lb, i);
}

// The words for water, a tree, a stone or rock across the side; the cliff's for any other tile.
function solid_refusal_message(lb, i) {
  const kind = level_kind(lb, i);
  const press = lb.grid.press[i];
  if (kind === T_WATER || kind === T_DEEP) return MSG_BLOCK_WATER;
  if (kind === T_TRUNK || (kind === T_ROCK && press === PRESS_TREE)) return MSG_BLOCK_TREE;
  if (kind === T_ROCK) return press === PRESS_STONE ? MSG_BLOCK_STONE : MSG_BLOCK_ROCK;
  return MSG_CROSS_STEEP;
}
