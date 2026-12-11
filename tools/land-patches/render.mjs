// node tools/land-patches/render.mjs <dir> <seed>:<cell>...
// Each patch (the place of <cell> and the one east of it, 48 x 28 tiles) drawn whole at 48 px a tile by the game's own drawer
// (render/placepic.mjs, as tools/bake-map.mjs does), in the day's clear light, no creature, fruit or pod, into <dir>/r-<seed>-<cell>.rgb
// (2304 x 1344 x 3 bytes) with <dir>/r-<seed>-<cell>.json (width, height, and the patch's tile classes, one letter a tile: classes.mjs).
import { writeFileSync } from 'node:fs';
import { TILE, VIEW_W } from '../../src/data/walk.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../../src/store/place.mjs';
import { place_classes, patch_classes } from './classes.mjs';
import { CHUNK_W, CHUNK_H, pal, pp, draw_place } from './ground.mjs';
import { place_bytes } from './fetch.mjs';

const [dir, ...pairs] = process.argv.slice(2);
const PLACE_W = 24;   // tiles of one place; a patch is two of them side by side
const PATCH_PX = 2 * PLACE_W * TILE;

// copies the chunk at tile (tx, ty) of the place `half` (0 left, 1 right) from pp into the patch's rgb
function copy_chunk(rgb, place, half, tx, ty) {
  for (let y = 0; y < CHUNK_H * TILE && ty * TILE + y < place.height * TILE; y++) {
    for (let x = 0; x < CHUNK_W * TILE && tx * TILE + x < place.width * TILE; x++) {
      const sprite = pp.sprites[y * VIEW_W + x], at = (sprite !== 0 ? sprite : pp.ground[y * VIEW_W + x]) * 3;
      const out = ((ty * TILE + y) * PATCH_PX + half * PLACE_W * TILE + tx * TILE + x) * 3;
      rgb[out] = pal[at]; rgb[out + 1] = pal[at + 1]; rgb[out + 2] = pal[at + 2];
    }
  }
}

async function render_half(rgb, seed, cell, half) {
  const place = place_new();
  const bytes = await place_bytes(dir, seed, cell + half);
  if (place_view(bytes, place) !== PLACE_VIEW_OK) throw new Error('place ' + (cell + half) + ' not whole');
  const ground = draw_place(place, (tx, ty) => copy_chunk(rgb, place, half, tx, ty));
  return place_classes(place, ground);
}

async function one(seed, cell) {
  const rgb = Buffer.alloc(PATCH_PX * 28 * TILE * 3);
  const left = await render_half(rgb, seed, cell, 0), right = await render_half(rgb, seed, cell, 1);
  const name = dir + '/r-' + seed + '-' + cell;
  writeFileSync(name + '.rgb', rgb);
  writeFileSync(name + '.json', JSON.stringify({ seed, cell, width: PATCH_PX, height: 28 * TILE, classes: patch_classes(left, right) }));
}
for (const pair of pairs) { const [seed, cell] = pair.split(':').map(Number); await one(seed, cell); }
