// Writes the pictures of some places of a seed's map.bin, read back through the reader, as one JSON file for a sheet to be made from (parity/sheet-map-1.py): { palette, places: [{ cell, levels: [{ w, h, pixels }] }] }.
// usage: node parity/dump-map-places.mjs <seed> <out.json> <cell> [cell ...]
import { readFileSync, writeFileSync } from 'node:fs';
import { mapfile_new, mapfile_load, mapfile_place, MAPFILE_OK } from '../src/store/mapfile.mjs';
import { MAPFILE_TILES_W, MAPFILE_TILES_H, MAPFILE_SCALE, MAPFILE_LEVELS } from '../src/data/mapfile.mjs';
import { SET_LAND_VERSION } from '../src/data/sets.mjs';

const [seed, out, ...cells] = process.argv.slice(2);
const root = new URL('../baked/', import.meta.url).pathname;
const map = mapfile_new();
if (mapfile_load(map, new Uint8Array(readFileSync(root + 'land/' + SET_LAND_VERSION + '/seeds/' + seed + '/map.bin'))) !== MAPFILE_OK) throw new Error('map.bin is not whole');
const palette = JSON.parse(readFileSync(root + '../assets/walk/palette.json', 'utf8')).tables['walk/palette'];
const places = cells.map((c) => {
  const levels = [];
  for (let level = 0; level < MAPFILE_LEVELS; level++) {
    const w = MAPFILE_TILES_W * MAPFILE_SCALE[level];
    const h = MAPFILE_TILES_H * MAPFILE_SCALE[level];
    const pixels = new Uint8Array(w * h);
    mapfile_place(map, level, Number(c), pixels);
    levels.push({ w, h, pixels: Array.from(pixels) });
  }
  return { cell: Number(c), levels };
});
writeFileSync(out, JSON.stringify({ palette, places }));
