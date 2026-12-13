// node tools/land-patches/render.mjs <dir> <seed>:<cell>[:stone|arch|split[:ring|shadow]]...
// Each patch (the place of <cell> and the one east of it, 48 x 28 tiles) drawn whole at 48 px a tile by the game's own drawer
// (render/placepic.mjs, as tools/bake-map.mjs does), in the day's clear light, no creature, fruit or pod, into <dir>/r-<seed>-<cell>.rgb
// (2304 x 1344 x 3 bytes) with <dir>/r-<seed>-<cell>.json (width, height, and the patch's tile classes, one letter a tile: classes.mjs).
// A patch of rock or wood floor is dressed (dress.mjs); a meadow is drawn as the drawer leaves it.
import { writeFileSync } from 'node:fs';
import { TILE, VIEW_W } from '../../src/data/walk.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../../src/store/place.mjs';
import { place_classes, patch_classes } from './classes.mjs';
import { CHUNK_W, CHUNK_H, tiles, pal, pp, draw_place } from './ground.mjs';
import { plan_of, edit_layers, WATER_HOMES } from './dress.mjs';
import { paint } from './dress-paint.mjs';
import { place_bytes } from './fetch.mjs';

const [dir, ...pairs] = process.argv.slice(2);
const PLACE_W = 24;   // tiles of one place; a patch is two of them side by side
const PATCH_PX = 2 * PLACE_W * TILE;

// copies the chunk at tile (tx, ty) of the place `half` (0 left, 1 right) from pp into the patch's ground and sprite planes
function copy_chunk(img, place, half, tx, ty) {
  for (let y = 0; y < CHUNK_H * TILE && ty * TILE + y < place.height * TILE; y++) {
    for (let x = 0; x < CHUNK_W * TILE && tx * TILE + x < place.width * TILE; x++) {
      const out = (ty * TILE + y) * PATCH_PX + half * PLACE_W * TILE + tx * TILE + x;
      img.ground[out] = pp.ground[y * VIEW_W + x];
      img.sprites[out] = pp.sprites[y * VIEW_W + x];
    }
  }
}

// edit: null, or (place, half) changing the place's ground tiles before it is drawn (dress.mjs)
async function render_half(img, seed, cell, half, edit) {
  const place = place_new();
  const bytes = await place_bytes(dir, seed, cell + half);
  if (place_view(bytes, place) !== PLACE_VIEW_OK) throw new Error('place ' + (cell + half) + ' not whole');
  edit?.(place, half);
  const ground = draw_place(place, (tx, ty) => copy_chunk(img, place, half, tx, ty));
  return place_classes(place, ground);
}

async function draw_patch(seed, cell, edit) {
  const img = { ground: new Uint8Array(PATCH_PX * 28 * TILE), sprites: new Uint8Array(PATCH_PX * 28 * TILE) };
  const left = await render_half(img, seed, cell, 0, edit), right = await render_half(img, seed, cell, 1, edit);
  return { img, rows: patch_classes(left, right) };
}

// a patch of rock or wood floor is drawn twice: the second time with the ground tiles dress.mjs edits, then dressed; a meadow once
async function one(seed, cell, landmark, base) {
  let { img, rows } = await draw_patch(seed, cell, null), spot = null;
  const plan = plan_of(rows, img.ground, pal, WATER_HOMES.has(seed + '-' + cell));
  if (plan) {
    ({ img, rows } = await draw_patch(seed, cell, (place, half) => edit_layers(place, half, plan)));
    spot = paint(img, plan, rows, pal, { set: tiles.set, seed, cell, landmark, base }).landmark;
  }
  const rgb = Buffer.alloc(PATCH_PX * 28 * TILE * 3);
  for (let i = 0; i < img.ground.length; i++) {
    const at = (img.sprites[i] !== 0 ? img.sprites[i] : img.ground[i]) * 3;
    rgb[i * 3] = pal[at]; rgb[i * 3 + 1] = pal[at + 1]; rgb[i * 3 + 2] = pal[at + 2];
  }
  const name = dir + '/r-' + seed + '-' + cell + (landmark ? '-' + landmark + (base ? '-' + base : '') : '');
  writeFileSync(name + '.rgb', rgb);
  const record = { seed, cell, width: PATCH_PX, height: 28 * TILE, classes: rows, ...(spot ? { landmark: spot } : {}) };
  writeFileSync(name + '.json', JSON.stringify(record));
}
for (const pair of pairs) { const [seed, cell, landmark, base] = pair.split(':'); await one(Number(seed), Number(cell), landmark, base); }
