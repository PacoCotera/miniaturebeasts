// Bakes who lives in each baked place, from the reference's own realm (docs/place-format.md, step 5): the ids of the cell's wild Loikas in the realm's order, and which of the place's openings are ways in
// (the reference's openingKind is not 'closed' on a fresh game). The land itself is the place file's; this is what a realm holds on top of it.
//   node tools/bake-creatures.mjs --ref <reference tree> [--out baked]            write baked/creatures.json for every place in baked/places
//   node tools/bake-creatures.mjs --ref <reference tree> [--out baked] --check    bake again and compare with the file
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const REF_COMMIT = 'f901589';
const FORMAT = 1;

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

const a = args(process.argv.slice(2));
const harness = await import(pathToFileURL(join(a.ref, 'prototypes/exploration/tests/page-harness.mjs')).href);
const ids = readdirSync(join(a.out, 'places')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
const places = {};
let seed = 0;
for (const id of ids) {
  const rec = JSON.parse(readFileSync(join(a.out, 'places', id + '.json'), 'utf8'));
  seed = rec.seed;
  const p = harness.makePage({ console: 'silent' });
  // The step's fixture, before the place is entered: only the cell's wild Loikas and the bushes among the set pieces, no pods.
  p.run(`newWorld(${rec.seed}); startExpedition('weather', ${rec.cell}); S.exp.storm = null; S.exp.hadStorm = false;`);
  p.run(`{ const lay = layout(String(${rec.cell})); lay.feats.splice(0, lay.feats.length, ...lay.feats.filter((f) => f.kind === 'b')); S.pods.length = 0; S.cr.splice(0, S.cr.length, ...S.cr.filter((w) => w.c === ${rec.cell} && w.sp === 0)); indexCreatures(); }`);
  p.run('enterPatch(); S.exp.fog = null; S.exp.storm = null;');
  const o = JSON.parse(p.run(`JSON.stringify({ loika: S.cr.map((w) => w.id), ways: curLay().openings.map((o) => openingKind(curLay(), o).kind !== 'closed' ? 1 : 0), key: S.exp.patch.key })`));
  if (Number(o.key) !== rec.cell) throw new Error('the page stands in place ' + o.key + ', not ' + rec.cell);
  places[id] = { cell: rec.cell, loika: o.loika, ways: o.ways };
}
const doc = { format: FORMAT, reference: REF_COMMIT, seed, places };
const text = JSON.stringify(doc, null, 1) + '\n';
const file = join(a.out, 'creatures.json');
if (a.check) {
  const same = readFileSync(file, 'utf8') === text;
  console.log(same ? 'creatures.json is what the reference gives' : 'creatures.json DIFFERS from the reference');
  process.exit(same ? 0 : 1);
}
writeFileSync(file, text);
console.log('wrote ' + file + ' for ' + ids.length + ' places');
