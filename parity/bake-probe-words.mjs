// Step 11a: the words of the Probe's sign tiles and the species names of its field guide, written from the reference (the pinned commit, unpacked), so none is retyped: src/data/probe-tiles.mjs.
// The tiles' rows are read from the reference page's own TILES table (its text), the words its WORDS table gives a row that takes them from there, and the kinds' names from its species table.
// usage: node parity/bake-probe-words.mjs <reference tree> <out file>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [ref, out] = process.argv.slice(2);
const root = join(ref, 'prototypes/exploration');
const text = readFileSync(join(root, 'index.html'), 'utf8');
const { WORDS } = await import(pathToFileURL(join(root, 'src/data/words.mjs')).href);
const { SPECIES } = await import(pathToFileURL(join(root, 'src/logic/species.mjs')).href);

const start = text.indexOf('const TILES = [');
const end = text.indexOf('].map(([id, name, short, pic, keys])', start);
const rows = text.slice(start + 'const TILES = ['.length, end).split('\n').map((l) => l.trim()).filter((l) => l.startsWith("['"));

// a row's word is a quoted string, a path into WORDS, or (the untuva row) a function of the known kinds, whose two answers are given by hand from its own text
function word(expr) {
  const e = expr.trim();
  if (e.startsWith("'")) return e.slice(1, -1);
  if (e.startsWith('WORDS.')) return e.slice(6).split('.').reduce((o, k) => o[k], WORDS);
  throw new Error('a tile word this does not read: ' + e);
}
const tiles = [];
for (const row of rows) {
  const m = row.match(/^\['([A-Za-z0-9]+)', (.+?), (\(\) => S\.known\.includes\(2\) \? 'Fed Untuva' : 'Fed creature'|'[^']*'|WORDS\.[A-Za-z.]+), ('[^']*'), \[/);
  if (!m) throw new Error('a tile row this does not read: ' + row);
  tiles.push({ id: m[1], name: word(m[2]), short: m[3].startsWith('()') ? 'Fed creature' : word(m[3]), pic: m[4].slice(1, -1) });
}
const untuva = text.match(/\(\) => S\.known\.includes\(2\) \? '([^']*)' : '([^']*)'/);
if (!untuva) throw new Error('the untuva row has changed');

const q = (s) => JSON.stringify(s);
const lines = [];
lines.push('// The Probe\'s sign tiles and the kinds of its field guide: the words as the reference writes them (its TILES table and species table, commit f901589). Written by parity/bake-probe-words.mjs; never edited by hand.');
lines.push('// A tile\'s name is the heading and the bottom line\'s first form, the short form its second.');
lines.push('export const TILE_COUNT = ' + tiles.length + ';');
tiles.forEach((t, i) => lines.push('export const TILE_' + t.id.toUpperCase() + ' = ' + i + ';'));
lines.push('export const TILE_ID = [' + tiles.map((t) => q(t.id)).join(', ') + '];');
lines.push('export const TILE_NAME = [');
tiles.forEach((t) => lines.push('  ' + q(t.name) + ','));
lines.push('];');
lines.push('export const TILE_SHORT = [');
tiles.forEach((t) => lines.push('  ' + q(t.short) + ','));
lines.push('];');
// the pieces of baked/probe-art.json (parity/bake-probe-art.py), by number: the tiles, then her cut, then the six parts of the day
const parts = ['dawn', 'morning', 'midday', 'afternoon', 'dusk', 'night'];
lines.push('// The pieces of baked/probe-art.json in order: a picture for each tile, her cut on her page, the six pictures of the part of day (dawn first), the ground tile and the three free places.');
lines.push('export const PIECE_HER = ' + tiles.length + ';');
lines.push('export const PIECE_DAY = ' + (tiles.length + 1) + ';');
lines.push('export const PIECE_BG = ' + (tiles.length + 1 + parts.length) + ';          // the view\'s ground tile, 64 x 64');
lines.push('export const PIECE_SLOT = ' + (tiles.length + 2 + parts.length) + ';        // the three free places of the hold, on that ground');
lines.push('export const PIECE_ENERGY = ' + (tiles.length + 5 + parts.length) + ';      // the Energy icon with the ground behind it, 16 x 16');
lines.push('export const PIECE_COUNT = ' + (tiles.length + 6 + parts.length) + ';');
lines.push('export const PIECE_NAME = [' + tiles.map((t) => q('tile_' + t.id)).concat([q('her')], parts.map((p) => q('day_' + p)), [q('bg'), q('slot_0'), q('slot_1'), q('slot_2'), q('energy')]).join(', ') + '];');
lines.push('// The Fed tile\'s short form once the Station has identified an Untuva (kind 2), else its own (the plain one).');
lines.push('export const WORD_FED_KNOWN = ' + q(untuva[1]) + ';');
lines.push('export const SPECIES_COUNT = ' + SPECIES.length + ';');
lines.push('export const SPECIES_NAME = [' + SPECIES.map((s) => q(s.name)).join(', ') + '];');
writeFileSync(out, lines.join('\n') + '\n');
console.log('wrote', out, tiles.length, 'tiles', SPECIES.length, 'kinds');
