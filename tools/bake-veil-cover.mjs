// Writes baked/veil-cover.bin: the veil's dither of an eighth of a tile for each of the 512 states of it and its
// neighbours (73,728 bytes, one byte a pixel, 1 far).
// usage: node tools/bake-veil-cover.mjs
import { writeFileSync } from 'node:fs';
import { cover_table } from '../src/render/veil-cover.mjs';

const path = new URL('../baked/veil-cover.bin', import.meta.url).pathname;
const table = cover_table();
writeFileSync(path, table);
console.log('wrote ' + path + ' (' + table.length + ' bytes)');
