// What each tile of a place's ground looks like, from the game's own drawer (render/placepic.mjs): one letter a tile
// (classes.mjs ground_letter), read at the tile's centre from the ground picture, without props. Shared by scan.mjs and render.mjs.
import { readFileSync } from 'node:fs';
import { APRON, TILE, VIEW_W } from '../../src/data/walk.mjs';
import { tiles_load } from '../../src/store/tiles.mjs';
import { level_make } from '../../src/store/level.mjs';
import { placepic_new, placepic_begin, placepic_cut } from '../../src/render/placepic.mjs';
import { walkart_load } from '../../src/store/walkart.mjs';
import { ground_letter } from './classes.mjs';

export const CHUNK_W = 8, CHUNK_H = 11;   // the drawer's chunk, in tiles
const root = new URL('../../', import.meta.url).pathname;
export const tiles = tiles_load(new Uint8Array(readFileSync(root + 'baked/pack/tiles.pack')));
export const pal = walkart_load(new Uint8Array(readFileSync(root + 'baked/pack/walk.pack'))).art.palette;
export const pp = placepic_new();

// the letter of the tile (i, j) of the chunk cut into pp
function tile_letter(i, j) {
  const at = pp.ground[(j * TILE + TILE / 2) * VIEW_W + i * TILE + TILE / 2] * 3;
  return ground_letter(pal[at], pal[at + 1], pal[at + 2]);
}

// Calls `each(tx, ty)` for each chunk of the place, its picture cut into pp; `ground` (a letter a tile) is filled as it goes.
export function draw_place(place, each) {
  const width = place.width, height = place.height, ground = Array(width * height).fill('g');
  placepic_begin(pp, place, level_make(place, tiles.set.blocked), tiles.set);
  for (let ty = 0; ty < height; ty += CHUNK_H) for (let tx = 0; tx < width; tx += CHUNK_W) {
    placepic_cut(pp, () => 1, (APRON + tx) * TILE, (APRON + ty) * TILE);
    for (let j = 0; j < CHUNK_H && ty + j < height; j++) {
      for (let i = 0; i < CHUNK_W && tx + i < width; i++) ground[(ty + j) * width + tx + i] = tile_letter(i, j);
    }
    each?.(tx, ty);
  }
  return ground;
}
