// Bakes the light tables the day's parts do not grade: lit-near (the explorer's and the carried fruit's dusk colour, the reference's own code, snapped to the
// palette), and the tile set's dark, storm and fog tables, so the render holds one file. The grades of dusk, night and the night's trees are
// parity/bake-day-light.mjs's, as dawn, morning and afternoon are. It writes assets/light/tables.json and its source row (the pack's other table, the
// veil's, is made by src/render/veil-cover.mjs). The lit-near table is over the palette's numbers and must be taken again by the job that moves one.
// usage: node parity/bake-light.mjs
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { REF_TREE } from './ref-plain.mjs';
import { table_read, sources_write } from '../tools/art-source.mjs';

const R = REF_TREE + '/prototypes/';
const walk_palette = table_read(new URL('../', import.meta.url).pathname, 'walk/palette').tables['walk/palette'];
const set = JSON.parse(readFileSync(new URL('../assets/tiles/tileset.json', import.meta.url), 'utf8'));
const table = (name) => Uint8Array.from(set.lightTables.find((t) => t.name === name).map);

const rgbOf = (packed) => [(packed >> 16) & 255, (packed >> 8) & 255, packed & 255];
const palette = walk_palette;
const view_rgb = Array.from({ length: 256 }, (_, i) => (i && palette[i] ? rgbOf(palette[i]) : undefined));
const dark = table('dark');

// The art the page draws itself (the explorer, the bush, the fruit) takes the page's own dusk: each colour darkened 20% and leaned 10% to the amber's dark (exploration/src/render/dusk.mjs), exact on the page,
// here the nearest of the 256 (the page's nearestPal: the first 48 snap among the first 48; weights 3, 4, 2).
const { duskLitRgb } = await import(pathToFileURL(R + 'exploration/src/render/dusk.mjs').href);
const amber_dark = view_rgb[dark[40]];
const nearest = (c, n) => { let best = 0, bd = 1e9; for (let i = 1; i < n; i++) { const q = view_rgb[i]; if (!q) continue; const d = (q[0] - c[0]) ** 2 * 3 + (q[1] - c[1]) ** 2 * 4 + (q[2] - c[2]) ** 2 * 2; if (d < bd) { bd = d; best = i; } } return best; };
const lit_near = Array.from({ length: 256 }, (_, i) => (i === 0 ? 0 : view_rgb[i] ? nearest(duskLitRgb(view_rgb[i], amber_dark), i < 48 ? 48 : 256) : i));

const ROOT = new URL('../', import.meta.url).pathname;
// Bare earth in rain (art's signed steps, 2026-12-22): sand takes a wet brown, not a pale slab; the grass tips at bare ground stay green.
const storm = table('storm');
// Stony ground in rain (art's signed steps, 2026-12-22 21:36): the pale stone takes a wet grey, so the way up in a wall reads as rock.
const STORM_STEPS = [[136, 180], [141, 119], [129, 51], [117, 50], [130, 182], [207, 191], [211, 191], [191, 50], [218, 207], [237, 211]];
for (const [colour, step] of STORM_STEPS) storm[colour] = step;
const tables = { 'lit-near': lit_near, dark, storm, fog: table('fog') };
const text = '{\n"format": 1,\n"tables": {\n'
  + Object.entries(tables).map(([name, numbers]) => JSON.stringify('light/table_' + name) + ': ' + JSON.stringify(Array.from(numbers))).join(',\n')
  + '\n}\n}\n';
const by = 'parity/bake-light.mjs: lit-near from the reference\'s own code (exploration/src/render/dusk.mjs) over the walk palette, over the palette\'s numbers (taken again, '
  + 'where the reference is, by the job that next moves one); dark, storm and fog are the tile set\'s own tables, copied';
sources_write(ROOT, 'light', [{ row: { name: 'light/tables', origin: 'rewrite', path: 'parity/bake-light.mjs', made: 'taken from the reference\'s code',
  by, desk: 'art', sign: 'table', licence: 'ours' }, text }]);
