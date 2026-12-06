// Prints a seed's landmarks as map.bin gives them (the reader's own view): the header's size, the names' length and each place's kind, tile and name.
// usage: node parity/map-names.mjs <seed>
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SET_LAND_VERSION } from '../src/data/sets.mjs';
import { mapfile_new, mapfile_load, mapfile_name } from '../src/store/mapfile.mjs';
import { MAPFILE_CELLS, MAPFILE_HEADER } from '../src/data/mapfile.mjs';

const seed = process.argv[2];
const root = new URL('..', import.meta.url).pathname;
const map = mapfile_new();
const code = mapfile_load(map, new Uint8Array(readFileSync(join(root, 'baked/land', SET_LAND_VERSION, 'seeds', seed, 'map.bin'))));
console.log('load code ' + code + ', header ' + MAPFILE_HEADER + ' bytes, names ' + map.names.length + ' bytes');
const out = new Uint8Array(64);
for (let cell = 0; cell < MAPFILE_CELLS; cell++) {
  if (map.lm_kind[cell] === 0) continue;
  console.log('cell ' + cell + ': kind code ' + (map.lm_kind[cell] - 1) + ' at tile ' + map.lm_x[cell] + ',' + map.lm_y[cell] + ', name "' + String.fromCharCode(...out.subarray(0, mapfile_name(map, cell, out))) + '"');
}
