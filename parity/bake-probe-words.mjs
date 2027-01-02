// Step 11a: the words of the Probe's sign tiles, written from the reference (the pinned commit, unpacked), so none is retyped: src/data/probe-tiles.mjs. The kinds' names are written by parity/bake-species.mjs.
// The tiles' rows are read from the reference page's own TILES table (its text) and the words its WORDS table gives a row that takes them from there.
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

// The rewrite's own tiles, after the reference's (its pictures are composed from the map's pieces, not baked: src/ui/probe-marks.mjs). The
// reference's tiles stay as they are, so the pack's pieces and the once codes of the first 36 do not move.
const EXTRA = [
  { id: 'landmark', name: 'Landmark \u00b7 a named place', short: 'Landmark' },
  { id: 'landmarkq', name: 'Landmark ? \u00b7 not found yet', short: 'Landmark ?' },
  { id: 'bed', name: 'Bed \u00b7 she sleeps here', short: 'Bed' },
  { id: 'keeps', name: 'Dotted ring \u00b7 she keeps here', short: 'Dotted ring' },
  { id: 'seen', name: 'Last seen \u00b7 she stood here', short: 'Last seen' },
  { id: 'dots', name: 'Dots \u00b7 the way you walked', short: 'Dots' },
  { id: 'way', name: 'Way \u00b7 to your target', short: 'Way' },
  { id: 'target', name: 'Target \u00b7 the place you chose', short: 'Target' },
  { id: 'reach', name: 'Reach \u00b7 how far you can go', short: 'Reach' },
  { id: 'cursor', name: 'Cursor \u00b7 where you look', short: 'Cursor' },
];
// The rewrite's own words for rows of the reference's tiles (the picture and the once code stay): the ring that exists is the one the game's
// own sign explains; the fed tile says what the game's sign says (PR 1405).
const OWN_WORDS = {
  ring: { name: 'Ring \u00b7 wild ones inside hear you' },
  untuva: { name: 'Fed \u00b7 she curls into a pod' },
  beat: { name: 'Slow beat \u00b7 a pod' },
};
for (const t of tiles) Object.assign(t, OWN_WORDS[t.id] || {});
const ref_count = tiles.length;
tiles.push(...EXTRA);

const q = (s) => JSON.stringify(s);
const lines = [];
// an array, its items filling lines of at most 140 characters
const wrap = (head, items) => {
  const out = [head + ' = ['];
  let row = ' ';
  for (const item of items) {
    if ((row + ' ' + item + ',').length > 138) { out.push(row); row = ' '; }
    row += ' ' + item + ',';
  }
  out.push(row, '];');
  return out;
};
lines.push('// The Probe\'s sign tiles: the words as the reference writes them (its TILES table, commit f901589). Written by parity/bake-probe-words.mjs;');
lines.push('// never edited by hand. A tile\'s name is the heading and the bottom line\'s first form, the short form its second.');
lines.push('export const TILE_COUNT = ' + tiles.length + ';');
lines.push('// The reference\'s tiles come first, with pictures in the Probe\'s pack; the rest are the rewrite\'s, composed from the map\'s pieces.');
lines.push('export const TILE_REF_COUNT = ' + ref_count + ';');
tiles.forEach((t, i) => lines.push('export const TILE_' + t.id.toUpperCase() + ' = ' + i + ';'));
lines.push(...wrap('export const TILE_ID', tiles.map((t) => q(t.id))));
lines.push('export const TILE_NAME = [');
tiles.forEach((t) => lines.push('  ' + q(t.name) + ','));
lines.push('];');
lines.push('export const TILE_SHORT = [');
tiles.forEach((t) => lines.push('  ' + q(t.short) + ','));
lines.push('];');
// the pieces of baked/probe-art.json (parity/bake-probe-art.py), by number: the tiles, then her cut, then the six parts of the day
const parts = ['dawn', 'morning', 'midday', 'afternoon', 'dusk', 'night'];
lines.push('// The pieces of baked/probe-art.json in order: a picture for each tile, her cut on her page, the six pictures of the part of day');
lines.push('// (dawn first), the ground tile and the three free places.');
lines.push('export const PIECE_HER = ' + ref_count + ';');
lines.push('export const PIECE_DAY = ' + (ref_count + 1) + ';');
lines.push('export const PIECE_BG = ' + (ref_count + 1 + parts.length) + ';          // the view\'s ground tile, 64 x 64');
lines.push('export const PIECE_SLOT = ' + (ref_count + 2 + parts.length) + ';        // the three free places of the hold, on that ground');
lines.push('export const PIECE_ENERGY = ' + (ref_count + 5 + parts.length) + ';      // the Energy icon with the ground behind it, 16 x 16');
lines.push('export const PIECE_KEEPS = ' + (ref_count + 6 + parts.length) + ';        // the dotted ring\'s tile, 40 x 40');
lines.push('export const PIECE_COUNT = ' + (ref_count + 7 + parts.length) + ';');
const piece_names = tiles.slice(0, ref_count).map((t) => q('tile_' + t.id));
piece_names.push(q('her'), ...parts.map((p) => q('day_' + p)), q('bg'), q('slot_0'), q('slot_1'), q('slot_2'), q('energy'),
  q('tile_keeps'));
lines.push(...wrap('export const PIECE_NAME', piece_names));
lines.push('// The Fed tile\'s short form once the Station has identified an Untuva (kind 2), else its own (the plain one).');
lines.push('export const WORD_FED_KNOWN = ' + q(untuva[1]) + ';');
lines.push('export const SPECIES_COUNT = ' + SPECIES.length + ';');
writeFileSync(out, lines.join('\n') + '\n');
console.log('wrote', out, tiles.length, 'tiles (' + ref_count + ' of the reference)', SPECIES.length, 'kinds');
