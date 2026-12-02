// Bakes who lives in each baked place, from the reference's own realm (docs/place-format.md, step 5): the ids of the cell's wild Loikas in the realm's order, and which of the place's openings are ways in
// (the reference's openingKind is not 'closed' on a fresh game). The land itself is the place file's; this is what a realm holds on top of it.
//   node tools/bake-creatures.mjs --ref <reference tree> [--out baked]            write baked/creatures.json for every place in baked/places
//   node tools/bake-creatures.mjs --ref <reference tree> [--out baked] --check    bake again and compare with the file
// tools/bake-all.mjs imports creatures_of and runs it over every cell of a seed.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

export const CREATURES_FORMAT = 1;
const REF_COMMIT = 'f901589';
const FORMAT = CREATURES_FORMAT;

function args(argv) {
  const a = { ref: '', out: 'baked', check: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--check') a.check = true;
    else if (argv[i] === '--ref') a.ref = argv[++i];
    else if (argv[i] === '--out') a.out = argv[++i];
    else throw new Error('unknown argument ' + argv[i]);
  }
  if (!a.ref) throw new Error('--ref <reference tree> is needed');
  return a;
}

export async function open_harness(ref) {
  return import(pathToFileURL(join(ref, 'prototypes/exploration/tests/page-harness.mjs')).href);
}

// What the reference's crossReason(cell, dir, true) answers for a side with every neighbour in range and no mibi along, and the code the manifest's `sides` holds for it (docs/place-format.md).
// Codes 0 open; 1 the map's edge with more land beyond (the page's 'range' kind); 2-6 closed; 7-9 gates. An answer not listed stops the bake. A cliff answer's tail (stairs seen) is play state, so it is read by its start.
export const SIDE_ANSWERS = [
  [0, null],
  [1, 'More land · opens as you explore'],
  [2, 'Wide water · no way across'],
  [3, 'High cliffs · no way past'],
  [4, 'Cliff · too steep'],
  [5, 'Fast water · needs a swimmer'],
  [6, 'Wide water · too deep to cross'],
  [7, 'Loose scree · needs a rambler'],
  [8, 'Earth bank · needs a digger'],
  [9, 'Muddy water · needs a rambler'],
];

export function side_code(answer) {
  for (const [code, text] of SIDE_ANSWERS) {
    if (text === null ? answer === null : (code === 4 ? answer !== null && answer.startsWith(text) : answer === text)) return code;
  }
  throw new Error('a side answer with no code: ' + answer);
}

// One place's row: { cell, loika, ways, sides } read from a page of the reference (p) standing in the cell; newWorld starts the seed again, so one page can serve every cell of a seed.
export function creatures_of(p, seed, cell) {
  // The step's fixture, before the place is entered: only the cell's wild Loikas and the bushes among the set pieces, no pods.
  p.run(`newWorld(${seed}); startExpedition('weather', ${cell}); S.exp.storm = null; S.exp.hadStorm = false;`);
  p.run(`{ const lay = layout(String(${cell})); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b')); S.pods.length = 0; S.cr.splice(0, S.cr.length, ...S.cr.filter((w) => w.c === ${cell} && w.sp === 0)); indexCreatures(); }`);
  p.run('enterPatch(); S.exp.fog = null; S.exp.storm = null;');
  const o = JSON.parse(p.run(`JSON.stringify({ loika: S.cr.map((w) => w.id), ways: curLay().openings.map((o) => openingKind(curLay(), o).kind !== 'closed' ? 1 : 0), key: S.exp.patch.key })`));
  if (Number(o.key) !== cell) throw new Error('the page stands in place ' + o.key + ', not ' + cell);
  // The sides as the page answers with every neighbour in range and no mibi along (N, S, W, E), read after the ways above so they are not touched.
  p.run('S.exp.range = 99;');
  const answers = JSON.parse(p.run(`JSON.stringify(['up', 'down', 'left', 'right'].map((d) => crossReason(${cell}, d, true)))`));
  if (JSON.parse(p.run('JSON.stringify(!!(canSure() || canBank()))'))) throw new Error('a mibi is along');
  return { cell: cell, loika: o.loika, ways: o.ways, sides: answers.map(side_code) };
}

export function creatures_text(seed, places) {
  return JSON.stringify({ format: FORMAT, reference: REF_COMMIT, seed: seed, places: places }, null, 1) + '\n';
}

async function main() {
  const a = args(process.argv.slice(2));
  const harness = await open_harness(a.ref);
  const ids = readdirSync(join(a.out, 'places')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  const places = {};
  let seed = 0;
  for (const id of ids) {
    const rec = JSON.parse(readFileSync(join(a.out, 'places', id + '.json'), 'utf8'));
    seed = rec.seed;
    places[id] = creatures_of(harness.makePage({ console: 'silent' }), rec.seed, rec.cell);   // a fresh page each, as the first bake did
  }
  const text = creatures_text(seed, places);
  const file = join(a.out, 'creatures.json');
  if (a.check) {
    const same = readFileSync(file, 'utf8') === text;
    console.log(same ? 'creatures.json is what the reference gives' : 'creatures.json DIFFERS from the reference');
    process.exit(same ? 0 : 1);
  }
  writeFileSync(file, text);
  console.log('wrote ' + file + ' for ' + ids.length + ' places');
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) await main();
