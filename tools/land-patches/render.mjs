// node tools/land-patches/render.mjs <dir> <seed>:<cell>...
// Each patch (the place of <cell> and the one east of it, 48 x 28 tiles) drawn whole at 48 px a tile by the game's own drawer
// (render/placepic.mjs, as tools/bake-map.mjs does), in the day's clear light, no creature, fruit or pod, into <dir>/r-<seed>-<cell>.rgb
// (2304 x 1344 x 3 bytes) with <dir>/r-<seed>-<cell>.json (width, height, and the patch's tile classes, one letter a tile: classes.mjs).
import { readFileSync, writeFileSync } from 'node:fs';
import { APRON, TILE, VIEW_W } from '../../src/data/walk.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../../src/store/place.mjs';
import { tiles_load } from '../../src/store/tiles.mjs';
import { level_make } from '../../src/store/level.mjs';
import { placepic_new, placepic_begin, placepic_cut } from '../../src/render/placepic.mjs';
import { walkart_load } from '../../src/store/walkart.mjs';
import { place_classes, patch_classes } from './classes.mjs';
import { place_bytes } from './fetch.mjs';

const [dir, ...pairs] = process.argv.slice(2);
const root = new URL('../../', import.meta.url).pathname;
const tiles = tiles_load(new Uint8Array(readFileSync(root + 'baked/pack/tiles.pack')));
const pal = walkart_load(new Uint8Array(readFileSync(root + 'baked/pack/walk.pack'))).art.palette;
const pp = placepic_new();
const CW = 8, CH = 11;

async function one(seed, cell) {
  const rgb = Buffer.alloc(2 * 24 * TILE * 28 * TILE * 3), W = 48 * TILE, classes = [];
  for (let k = 0; k < 2; k++) {
    const place = place_new();
    if (place_view(await place_bytes(dir, seed, cell + k), place) !== PLACE_VIEW_OK) throw new Error('place ' + (cell + k) + ' not whole');
    classes.push(place_classes(place));
    placepic_begin(pp, place, level_make(place, tiles.set.blocked), tiles.set);
    const TW = place.width, TH = place.height;
    for (let ty = 0; ty < TH; ty += CH) for (let tx = 0; tx < TW; tx += CW) {
      placepic_cut(pp, () => 1, (APRON + tx) * TILE, (APRON + ty) * TILE);
      for (let y = 0; y < CH * TILE && ty * TILE + y < TH * TILE; y++) for (let x = 0; x < CW * TILE && tx * TILE + x < TW * TILE; x++) {
        const s = pp.sprites[y * VIEW_W + x], c = (s !== 0 ? s : pp.ground[y * VIEW_W + x]) * 3;
        const o = ((ty * TILE + y) * W + k * 24 * TILE + tx * TILE + x) * 3;
        rgb[o] = pal[c]; rgb[o + 1] = pal[c + 1]; rgb[o + 2] = pal[c + 2];
      }
    }
  }
  const name = dir + '/r-' + seed + '-' + cell;
  writeFileSync(name + '.rgb', rgb);
  writeFileSync(name + '.json', JSON.stringify({ seed, cell, width: W, height: 28 * TILE, classes: patch_classes(classes[0], classes[1]) }));
}
for (const p of pairs) { const [seed, cell] = p.split(':').map(Number); await one(seed, cell); }
