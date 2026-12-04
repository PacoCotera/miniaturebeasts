// Bakes the three light tables of the day's parts for the 256-colour palette of assets/walk/palette.json, with the reference's own table code (places/src/lighttables.mjs nightTable,
// places/src/ground.mjs duskOf and duskLitOf): night (the clock's night, level 5), dusk (the unseen land at dusk, level 6, snapped to the palette) and dusk-lit (the seen land at dusk: each colour
// its own new colour, written into the free palette numbers; a colour with no free number keeps the dusk table's colour). Also the tile set's dark and dark2 tables, so the render holds one file.
// It writes assets/light/tables.json and its source row (the pack's other table, the veil's, is made by src/render/veil-cover.mjs). The tables over
// the palette's numbers (night, dusk, dusk-lit, lit-near) must be taken again by the job that moves a palette number, where the reference is.
// usage: node parity/bake-light.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { REF_TREE } from './ref-plain.mjs';
import { table_read, sources_write } from '../tools/art-source.mjs';

const R = REF_TREE + '/prototypes/';
const { nightTable } = await import(pathToFileURL(R + 'places/src/lighttables.mjs').href);
const { duskOf, duskLitOf } = await import(pathToFileURL(R + 'places/src/ground.mjs').href);
const walk_palette = table_read(new URL('../', import.meta.url).pathname, 'walk/palette').tables['walk/palette'];
const set = JSON.parse(readFileSync(new URL('../baked/tiles/ninja-test.json', import.meta.url), 'utf8'));
const table = (name) => Uint8Array.from(set.lightTables.find((t) => t.name === name).map);

const rgbOf = (packed) => [(packed >> 16) & 255, (packed >> 8) & 255, packed & 255];
const palette = walk_palette;
const page_rgb = [];   // the page's PT.rgb: the core colours 0..47, then the set's
for (let i = 0; i < 48 + set.palette.length; i++) page_rgb.push(rgbOf(palette[i]));
const night = nightTable(page_rgb);
while (night.length < 256) night.push(night.length);

const view_rgb = Array.from({ length: 256 }, (_, i) => (i && palette[i] ? rgbOf(palette[i]) : undefined));
const dark = table('dark');
const dark2 = table('dark2');
const dusk = duskOf(view_rgb, dark);
const extra = [];
const dusk_lit = duskLitOf(view_rgb, dusk, dark, extra);

// The art the page draws itself (the explorer, the bush, the fruit) takes the page's own dusk: each colour darkened 20% and leaned 10% to the amber's dark (exploration/src/render/dusk.mjs), exact on the page,
// here the nearest of the 256 (the page's nearestPal: the first 48 snap among the first 48; weights 3, 4, 2).
const { duskLitRgb } = await import(pathToFileURL(R + 'exploration/src/render/dusk.mjs').href);
const amber_dark = view_rgb[dark[40]];
const nearest = (c, n) => { let best = 0, bd = 1e9; for (let i = 1; i < n; i++) { const q = view_rgb[i]; if (!q) continue; const d = (q[0] - c[0]) ** 2 * 3 + (q[1] - c[1]) ** 2 * 4 + (q[2] - c[2]) ** 2 * 2; if (d < bd) { bd = d; best = i; } } return best; };
const lit_near = Array.from({ length: 256 }, (_, i) => (i === 0 ? 0 : view_rgb[i] ? nearest(duskLitRgb(view_rgb[i], amber_dark), i < 48 ? 48 : 256) : i));

const ROOT = new URL('../', import.meta.url).pathname;
const tables = { night, dusk, 'dusk-lit': dusk_lit, 'lit-near': lit_near, dark, dark2, storm: table('storm'), fog: table('fog') };
const text = '{\n"format": 1,\n"tables": {\n'
  + Object.entries(tables).map(([name, numbers]) => JSON.stringify('light/table_' + name) + ': ' + JSON.stringify(Array.from(numbers))).join(',\n')
  + '\n}\n}\n';
const by = 'parity/bake-light.mjs: the reference\'s own table code (places/src/lighttables.mjs nightTable, places/src/ground.mjs duskOf and '
  + 'duskLitOf) over the walk palette; night, dusk, dusk-lit and lit-near are over the palette\'s numbers (taken again, where the reference is, '
  + 'by the job that next moves one); dark, dark2, storm and fog are the tile set\'s own tables, copied';
sources_write(ROOT, 'light', [{ row: { name: 'light/tables', origin: 'rewrite', path: 'parity/bake-light.mjs', made: 'taken from the reference\'s code',
  by, desk: 'art', sign: 'table', licence: 'ours' }, text }]);
console.log(JSON.stringify({ new_colours: extra.length, first_new: extra[0] && extra[0].index, last_new: extra.length && extra[extra.length - 1].index }));
