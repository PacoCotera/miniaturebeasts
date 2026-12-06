// The saddle of every wild Loika of every start seed: src/data/coat.mjs, written from the reference page's own answers
// (parity/fixtures/coat-page.json, made by parity/probe-coat-page.mjs: the old game asked WILD.shows for each id 0..1023 on a fresh game
// of each seed, once its places were aboard). The page's answer is taken whole, not derived: the Loika a realm forces to show the
// saddle is picked from the named Loikas in reach of the first offered start, and that start and its reach depend on places the baked
// realm does not hold (markedCandidates, index.html f901589 :2269-2281).
// usage: node tools/bake-coat.mjs           writes src/data/coat.mjs
//        node tools/bake-coat.mjs --check   writes nothing; exit 1 if the file on disk is not what it would write
import { readFileSync, writeFileSync } from 'node:fs';
import { SET_SEEDS } from '../src/data/sets.mjs';
import { CR_MAX } from '../src/data/save-limits.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const COAT_ROW = CR_MAX / 8;
const PER_LINE = 16;

// One seed's row from the page's string of CR_MAX digits: bit i of byte j is the saddle of id 8 * j + i.
export function coat_row(bits) {
  if (bits.length !== CR_MAX) throw new Error('the page answered ' + bits.length + ' ids, not ' + CR_MAX);
  const row = new Uint8Array(COAT_ROW);
  for (let id = 0; id < CR_MAX; id++) if (bits[id] === '1') row[id >> 3] |= 1 << (id & 7);
  return row;
}

function module_text(rows) {
  const lines = [];
  for (const row of rows) {
    for (let from = 0; from < row.length; from += PER_LINE) lines.push('  ' + row.slice(from, from + PER_LINE).join(', ') + ',');
  }
  return [
    '// Which wild Loikas show the saddle, one row of ' + COAT_ROW + ' bytes for each start seed of data/sets.mjs SET_SEEDS:',
    '// bit (id & 7) of byte (id >> 3) of the row. Written by tools/bake-coat.mjs from the reference page\'s answers',
    '// (parity/fixtures/coat-page.json); never edited by hand. The one Loika a realm forces to show it is in the row already.',
    'export const COAT_ROW = ' + COAT_ROW + ';',
    'export const COAT_SADDLE = Uint8Array.from([',
    ...lines,
    ']);',
    '',
  ].join('\n');
}

function main() {
  const check = process.argv.includes('--check');
  const page = JSON.parse(readFileSync(new URL('../parity/fixtures/coat-page.json', import.meta.url), 'utf8'));
  const missing = SET_SEEDS.filter((seed) => !page[seed]);
  if (missing.length) { console.error('the page has not answered for seeds ' + missing.join(' ')); process.exit(2); }
  const text = module_text(SET_SEEDS.map((seed) => coat_row(page[seed].bits)));
  const file = ROOT + 'src/data/coat.mjs';
  if (check) {
    const same = readFileSync(file, 'utf8') === text;
    console.log(same ? 'coat.mjs is what the page answers make' : 'coat.mjs differs from what the page answers make');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, text);
  console.log('wrote ' + file + ': ' + SET_SEEDS.length + ' seeds x ' + COAT_ROW + ' bytes');
}

if (process.argv[1] === new URL(import.meta.url).pathname) main();
