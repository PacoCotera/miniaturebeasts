// The codes of the reference's once-flags (the keys its `found` list can hold), written from the reference's own tables so none is retyped: src/data/once.mjs.
// The keys come from the SIGN table (each key and each `also` spelling), the TILES table's own flags, APPROACH_ONCE and the literal keys the page spends. The `met:` + tile keys come last (the reference's 36, then the rewrite's own), in the order of TILES.
// usage: node parity/bake-once.mjs <reference tree> <out file>       node parity/bake-once.mjs --check <reference tree> <out file>   (exit 1 when the file is not what this writes)
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TILE_ID } from '../src/data/probe-tiles.mjs';

const args = process.argv.slice(2);
const check = args[0] === '--check';
const [ref, out] = check ? args.slice(1) : args;
const text = readFileSync(join(ref, 'prototypes/exploration/index.html'), 'utf8');

const keys = [];
const add = (k) => { if (!keys.includes(k)) keys.push(k); };
const find = (re, what) => { const m = text.match(re); if (!m) throw new Error('the reference no longer has ' + what); return m; };

// the SIGN table: `add(id, key, ...)` rows, their `also` spellings after the signs' own keys; `holdfull` is once an expedition (S.exp.once), never in `found`
const sign_from = text.indexOf('const SIGN = {};');
const sign_to = text.indexOf('const SIGN_RANK', sign_from);
const rows = text.slice(sign_from, sign_to).split('\n').filter((l) => l.trim().startsWith("add('"));
const alsos = [];
// each key's tile, as the reference's TILES builds its `keys`: the tile's own met: key, its row's extras, the keys of the signs that name it
const tile_of_key = {};
for (const row of rows) {
  const m = row.match(/add\('([A-Za-z]+)', '([^']+)', (\d), '([A-Za-z]+)',(.*)\);/);
  if (!m) continue;
  if (m[5].includes('local: true')) continue;
  add(m[2]);
  tile_of_key[m[2]] = m[4];
  const a = m[5].match(/also: \[([^\]]*)\]/);
  if (a) for (const k of a[1].split(',')) { alsos.push(k.trim().slice(1, -1)); tile_of_key[k.trim().slice(1, -1)] = m[4]; }
}
const map = find(/for \(const k of \[([^\]]*)\]\) add\('m:' \+ k, 'sign:' \+ k/, 'the map signs loop')[1];
const sign_tile = find(/const SIGN_TILE_OF = \{([^}]*)\}/, 'SIGN_TILE_OF')[1];
for (const k of map.split(',')) {
  const name = k.trim().slice(1, -1);
  add('sign:' + name);
  tile_of_key['sign:' + name] = sign_tile.match(new RegExp('\\b' + name + ": '([A-Za-z]+)'"))[1];
}

// the flags a tile's own row names that no sign spends (the first pin, the flag's older spelling)
const tiles_from = text.indexOf('const TILES = [');
const tiles_to = text.indexOf('].map(([id, name, short, pic, keys])', tiles_from);
const tile_rows = text.slice(tiles_from, tiles_to).split('\n').map((l) => l.trim()).filter((l) => l.startsWith("['"));
const tile_ids = [];
const name_tile = (key, id) => {
  const was = tile_of_key[key];
  if (was !== undefined && was !== id) throw new Error('the key ' + key + ' names two tiles: ' + was + ' and ' + id);
  tile_of_key[key] = id;
};
for (const row of tile_rows) {
  const id = row.match(/^\['([A-Za-z0-9]+)'/)[1];
  tile_ids.push(id);
  const k = row.match(/, \[([^\]]*)\]\],?$/)[1];
  for (const s of k.split(',')) {
    const key = s.trim().slice(1, -1);
    if (key) name_tile(key, id);
    if (key && !alsos.includes(key)) add(key);
  }
}
for (const k of alsos) add(k);

// the literal keys of the page: hints, one-time notes, the three approach lines and the two teaching lines
const lits = ["'callmap'", "'pinoff'", "'rider'", "'wedged'", "'teach:nightpod'", "'teach:eats'"];
for (const l of lits) { if (!text.includes(l)) throw new Error('the reference no longer spends ' + l); add(l.slice(1, -1)); }
const appr = find(/const APPROACH_ONCE = \{([^}]*)\}/, 'APPROACH_ONCE')[1];
for (const m of appr.matchAll(/'(teach:[a-z]+)'/g)) add(m[1]);

if (tile_ids.join() !== TILE_ID.slice(0, tile_ids.length).join()) throw new Error('the reference\'s TILES are not the order of data/probe-tiles.mjs: bake that first');
const met_base = keys.length + 1;
// the reference's tiles have a `met:` code each, in the order of the tiles; then the six first-time lines of the partner (rules/partner.mjs,
// data/partner.mjs: their codes 90 to 95 are in saves and have no tile); then the rewrite's own tiles (data/probe-tiles.mjs, after the
// reference's), each with a `met:` code after those
const ref_tile_n = tile_ids.length;
for (const id of tile_ids) { add('met:' + id); name_tile('met:' + id, id); }
const partner_keys = ['rw:glowfog', 'rw:glowdark', 'rw:calm', 'rw:ringmore', 'rw:hide', 'rw:nose'];
for (const key of partner_keys) add(key);
const own_base = keys.length + 1;
for (const id of TILE_ID) { if (!tile_ids.includes(id)) tile_ids.push(id); }
for (const id of tile_ids.slice(ref_tile_n)) { add('met:' + id); name_tile('met:' + id, id); }
add('rw:beyond');   // the rewrite's own, after the tiles': the first pod reached the Station (rules/dock.mjs, rules/beyond.mjs)
const code_of = (k) => keys.indexOf(k) + 1;
// the tile each code opens in the Probe's list, -1 for a code that opens none (a hint, a teaching line, an approach line)
const tile_of_code = [-1].concat(keys.map((k) => (tile_of_key[k] === undefined ? -1 : tile_ids.indexOf(tile_of_key[k]))));

const q = (s) => JSON.stringify(s);
const lines = [];
lines.push('// The codes of the once-flags: one number for each key the reference can put in its `found` list (commit f901589).');
lines.push('// Written by parity/bake-once.mjs; never edited by hand. These numbers are in saves and never change:');
lines.push('// a new flag is appended, a code is never reused. 0 is none.');
lines.push('// A tile\'s `met:` code is ONCE_MET plus the tile\'s number for the reference\'s tiles, ONCE_MET_OWN plus the number');
lines.push('// after them for the rest (data/once-met.mjs does it). The codes between are the partner\'s lines (data/partner.mjs), no tile.');
lines.push('export const ONCE_N = ' + keys.length + ';');
lines.push('export const ONCE_FRUIT = ' + code_of('fruithelp') + ';            // the fruit sign, key fruithelp');
lines.push('export const ONCE_TEACH_EATS = ' + code_of('teach:eats') + ';      // key teach:eats: the teaching line for a Loika eating from his hand');
lines.push('export const ONCE_MET = ' + met_base + ';              // met:tracks; the ' + ref_tile_n + ' `met:` codes follow in the order of the tiles');
lines.push('export const ONCE_MET_OWN = ' + own_base + ';          // met:landmark; the rewrite\'s own tiles\' ' + (tile_ids.length - ref_tile_n) + ' `met:` codes follow');
lines.push('export const ONCE_BEYOND = ' + code_of('rw:beyond') + ';         // the first pod reached the Station, no tile (the land beyond on the start map)');
lines.push('// The reference\'s spelling of each code, read only by the converter and the migration.');
lines.push('export const ONCE_KEY = [');
lines.push('  \'\',');
for (let i = 0; i < keys.length; i += 6) lines.push('  ' + keys.slice(i, i + 6).map(q).join(', ') + ',');
lines.push('];');
lines.push('// The tile of data/probe-tiles.mjs each code opens in the Probe\'s list of signs met (metTiles :1085), -1 for none.');
lines.push('export const ONCE_TILE = [');
for (let i = 0; i < tile_of_code.length; i += 18) lines.push('  ' + tile_of_code.slice(i, i + 18).join(', ') + ',');
lines.push('];');
const body = lines.join('\n') + '\n';

if (check) {
  const have = readFileSync(out, 'utf8');
  if (have !== body) { console.error('bake-once: ' + out + ' is not what the reference gives; run without --check'); process.exit(1); }
  console.log('bake-once: ' + out + ' is current,', keys.length, 'codes');
} else {
  writeFileSync(out, body);
  console.log('wrote', out, keys.length, 'codes');
}
