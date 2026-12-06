// A closed way in's line (parity D3). The reference's openingKind, lineCells, blockLine and applyLines (index.html:2630-2666 of the pinned
// page), in whole numbers. A way in the bake calls closed (ways[i] 0) turns the tiles of its gap, LINE_DEPTH deep from the page's edge, to
// rock; a way past the Probe's range blocks nothing (the step across is the refusal), except a side that is off the map or on the coast,
// which is closed whatever the range (crossReason's order). A bush or slab under a line tile waits out of the place's lists while the line
// stands. Done for the place he enters (rules/expedition.mjs arrive) and the place he stands in at load (rules/resume.mjs); the other
// places keep the line of their last visit, as the page's cached layouts do.
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, FEAT_BUSH } from '../data/walk.mjs';
import { FEAT_SLAB } from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK } from '../data/pieces.mjs';
import { PLACE_SIDE_N, PLACE_SIDE_S, PLACE_SIDE_W, PLACE_SIDE_E } from '../data/place-file.mjs';
import { MAP_W, MAP_H } from '../data/expedition.mjs';
import { realm_neighbour } from '../state/realm.mjs';
import { level_line_clear, level_line_add, level_feat_hold } from '../state/level.mjs';
import { map_in_range } from './map.mjs';
import { slabs_x, slabs_y } from './stand.mjs';

const LINE_DEPTH = 3;   // counted from the page's cell with its one tile apron: the apron is one of the three, so two tiles of the grid

// The direction a side of the place faces (N up, S down, W left, E right), from the opening's side (PLACE_SIDE_*).
function side_dir(side) {
  if (side === PLACE_SIDE_N) return DIR_UP;
  if (side === PLACE_SIDE_S) return DIR_DOWN;
  return side === PLACE_SIDE_W ? DIR_LEFT : DIR_RIGHT;
}

// Is the cell across a side the realm's border ring (the reference's G.coast) or off the map?
function across_is_coast(cell) {
  if (cell < 0) return 1;
  const x = cell % MAP_W;
  const y = (cell / MAP_W) | 0;
  return x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1 ? 1 : 0;
}

// Does the line of this way in stand? It does unless the side is a range side: the cell across lies past the Probe's
// range and is not the coast.
function line_stands(game, realm, dir) {
  const across = realm_neighbour(realm, game.cell, dir);
  if (across_is_coast(across)) return 1;
  return map_in_range(game, across);
}

// The grid tile `depth` deep from `side` and the gap's k-th (one based) along it, or -1 where it lies outside the grid (the apron).
function line_tile(grid, side, depth, k) {
  const x = side === PLACE_SIDE_W ? depth - 1 : side === PLACE_SIDE_E ? grid.width - depth : k - 1;
  const y = side === PLACE_SIDE_N ? depth - 1 : side === PLACE_SIDE_S ? grid.height - depth : k - 1;
  return x < 0 || y < 0 || x >= grid.width || y >= grid.height ? -1 : y * grid.width + x;
}

// The tiles of opening `origin`: LINE_DEPTH deep along its side, across its gap (from..to, one based), in grid tiles. Written into the
// line mask; ground that blocks already is no line.
function line_cells(lv, origin) {
  const grid = lv.grid;
  for (let depth = 0; depth < LINE_DEPTH; depth++) {
    for (let k = grid.open_from[origin]; k <= grid.open_to[origin]; k++) {
      const tile = line_tile(grid, grid.open_side[origin], depth, k);
      if (tile >= 0 && !lv.blocked[grid.tiles[tile]]) level_line_add(lv, tile);
    }
  }
}

// The set pieces a line stands over, held out of the place's lists (the reference's LINE_FEATS: bushes and slabs
// are the pieces the rewrite has).
function feats_hold(game, lv) {
  for (let feature = 0; feature < lv.feat_n; feature++) {
    const kind = lv.feat_kind[feature];
    // the reference's LINE_FEATS: 'kqujbs' (the cave's pieces are no place of the surface)
    if (kind !== FEAT_BUSH && kind !== FEAT_SLAB && kind !== FEAT_STONE && kind !== FEAT_CUP && kind !== FEAT_MARK) continue;
    const x = kind === FEAT_SLAB ? slabs_x(game, lv, feature) : lv.feat_x[feature];
    const y = kind === FEAT_SLAB ? slabs_y(game, lv, feature) : lv.feat_y[feature];
    if (lv.line[y * lv.grid.width + x] === 1) level_feat_hold(lv, feature);
  }
}

// The lines of the place of `slot`, the cell the game stands in (game.cell), made again: the last visit's come off, the closed
// ways in of now go on.
export function lines_apply(game, world, slot) {
  const lv = world.lv[slot];
  level_line_clear(lv);
  if (!lv.cw) return;
  for (let i = 0; i < lv.grid.open_n; i++) {
    if (lv.cw.ways[i] === 1 || !line_stands(game, world.realm, side_dir(lv.grid.open_side[i]))) continue;
    line_cells(lv, i);
  }
  feats_hold(game, lv);
}
