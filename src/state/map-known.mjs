// What he knows of the land, for the map's marks (render/mapmarks.mjs) and the card to come: read-only queries, no field of their own, all
// answered from what the game keeps for every place (the lifted tiles, the places walked in, the pods lying there) and what the map file
// and the manifest's sides say. One seen test of a tile stands behind all of them, so a mark and the land under it cannot disagree.
// Tiles are named by their place in the whole land: x across, y down.
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H, MAPFILE_TILES_W, MAPFILE_TILES_H } from '../data/mapfile.mjs';

const LAND_TILES_W = MAPFILE_CELLS_W * MAPFILE_TILES_W;
const LAND_TILES_H = MAPFILE_CELLS_H * MAPFILE_TILES_H;
const GATE_CODES = [7, 8, 9];                 // the side codes of a gate: loose scree, an earth bank, muddy water (docs/place-format.md)
// The tiles along each side, north, south, west, east: the first one's x and y and the step to the next.
const SIDE_TILES = [[0, 0, 1, 0], [0, MAPFILE_TILES_H - 1, 1, 0], [0, 0, 0, 1], [MAPFILE_TILES_W - 1, 0, 0, 1]];

// Is tile (x, y) of the whole land seen on the map: in a place he has been in, or lifted? A tile off the land is not.
export function known_tile_seen(game, x, y) {
  if (x < 0 || y < 0 || x >= LAND_TILES_W || y >= LAND_TILES_H) return 0;
  const cell = ((y / MAPFILE_TILES_H) | 0) * MAPFILE_CELLS_W + ((x / MAPFILE_TILES_W) | 0);
  const place = game.place[cell];
  return place.entered === 1 ? 1 : (place.seen[y % MAPFILE_TILES_H] >>> (x % MAPFILE_TILES_W)) & 1;
}

// Is tile (tx, ty) of the place at `cell` seen on the map?
function place_tile_seen(game, cell, tx, ty) {
  return known_tile_seen(game, (cell % MAPFILE_CELLS_W) * MAPFILE_TILES_W + tx, ((cell / MAPFILE_CELLS_W) | 0) * MAPFILE_TILES_H + ty);
}

// Has the place at `cell` a landmark? `map` is the map file's record (store/mapfile.mjs); a seed with no map file has none.
export function known_has_landmark(map, cell) {
  return map.ok === 1 && map.lm_kind[cell] !== 0 ? 1 : 0;
}

// Is the landmark of the place at `cell` found: the tile it stands on is seen? 0 for a place with no landmark.
export function known_landmark_found(game, map, cell) {
  return known_has_landmark(map, cell) === 1 ? place_tile_seen(game, cell, map.lm_x[cell], map.lm_y[cell]) : 0;
}

// Is the gate of a side of the place at `cell` learned (the side's code is a gate's, and any tile of the place's row or column along that
// side is seen)? `sides` holds the four codes of every place, north, south, west, east (state/stones.mjs); `side` is 0 to 3 in that order.
export function known_gate_learned(game, sides, cell, side) {
  if (!GATE_CODES.includes(sides[cell * 4 + side])) return 0;
  const [first_x, first_y, step_x, step_y] = SIDE_TILES[side];
  const along = step_x === 1 ? MAPFILE_TILES_W : MAPFILE_TILES_H;
  for (let i = 0; i < along; i++) {
    if (place_tile_seen(game, cell, first_x + i * step_x, first_y + i * step_y) === 1) return 1;
  }
  return 0;
}

// Is pod `i` of the place at `cell` known: it lies in the place, is not hidden, and the tile it lies on is seen?
export function known_pod(game, cell, i) {
  const pods = game.place[cell].pod;
  return i < pods.n && pods.hid[i] === 0 ? place_tile_seen(game, cell, pods.x[i], pods.y[i]) : 0;
}
