// Bakes every cell of one seed's realm with the reference's own baker, into the folder the page fetches places from on demand (docs/place-format.md, "The land folder").
//   node tools/bake-all.mjs --ref <reference tree> --seed N [--out baked/land/<version>/seeds/N]
// Writes <out>/realm.json, <out>/creatures.json (the manifest: place id -> cell, who lives there, which ways are open), <out>/places/<id>.json (one file a cell) and <out>/stats.json.
// A cell the reference does not make as a place (water, off the island) is listed in stats.json, never skipped silently. tools/bake-all.sh runs the seeds side by side.
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { openReference, bakePlace, placeFile } from './bake-place.mjs';
import { open_harness, creatures_of, creatures_text } from './bake-creatures.mjs';
import { SET_LAND_VERSION } from '../src/data/sets.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const MAP_CELLS = 320;   // the realm is 16 x 20 cells (src/data/expedition.mjs)

function args(argv) {
  const a = { ref: '', seed: 0, out: '' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--ref') a.ref = argv[++i];
    else if (argv[i] === '--seed') a.seed = Number(argv[++i]);
    else if (argv[i] === '--out') a.out = argv[++i];
    else throw new Error('unknown argument ' + argv[i]);
  }
  if (!a.ref || !(a.seed > 0)) throw new Error('--ref <reference tree> and --seed N are needed');
  if (!a.out) a.out = join(ROOT, 'baked', 'land', SET_LAND_VERSION, 'seeds', String(a.seed));
  return a;
}

const a = args(process.argv.slice(2));
const t0 = Date.now();
mkdirSync(join(a.out, 'places'), { recursive: true });
execFileSync('node', [join(ROOT, 'parity', 'bake-realm.mjs'), String(a.seed), join(a.out, 'realm.json')], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, REF_TREE: a.ref } });

const R = await openReference(a.ref);
const page = (await open_harness(a.ref)).makePage({ console: 'silent' });   // one page serves the whole seed: its land is made once
const manifest = {};
const failed = [];
let raw = 0;
let zipped = 0;
const fit = { placesWithFit: 0, distinctFits: 0, rawBytes: 0, gzipBytes: 0 };   // what the fits (grid.fits) add: places with any fit, distinct fits, their bytes written whole
for (let cell = 0; cell < MAP_CELLS; cell++) {
  let p;
  let text;
  try {
    p = bakePlace(R, a.seed, cell);
    if (p.cell !== cell) throw new Error('baked cell ' + p.cell);
    if (p.layoutDiffers.length) throw new Error('layout differs: ' + p.layoutDiffers.join(','));
    manifest[p.id] = creatures_of(page, a.seed, cell);
    text = placeFile(p);
    if (p.grid.fits.list.length > 0) {
      const f = JSON.stringify(p.grid.fits);
      fit.placesWithFit += 1;
      fit.distinctFits += p.grid.fits.list.length;
      fit.rawBytes += Buffer.byteLength(f);
      fit.gzipBytes += gzipSync(f).length;
    }
  } catch (e) {
    failed.push({ cell: cell, why: String(e.message).slice(0, 120) });
    delete manifest[p ? p.id : ''];
    continue;
  }
  writeFileSync(join(a.out, 'places', p.id + '.json'), text);
  raw += Buffer.byteLength(text);
  zipped += gzipSync(text).length;
}
writeFileSync(join(a.out, 'creatures.json'), creatures_text(a.seed, manifest));
const n = Object.keys(manifest).length;
writeFileSync(join(a.out, 'stats.json'), JSON.stringify({ seed: a.seed, cells: MAP_CELLS, baked: n, failed: failed, rawBytes: raw, gzipBytes: zipped, fits: fit, ms: Date.now() - t0 }) + '\n');
console.log('seed ' + a.seed + ': ' + n + ' of ' + MAP_CELLS + ' cells, ' + raw + ' bytes (' + zipped + ' gzip), ' + failed.length + ' not made, ' + (Date.now() - t0) + ' ms');
