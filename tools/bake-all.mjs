// Bakes every cell of one seed's realm by the land maker's port, into the folder the page fetches places from on demand (docs/place-format.md, "The land folder").
//   node tools/bake-all.mjs --seed N --ref <reference tree> [--out baked/land/<version>/seeds/N]
// Writes <out>/places/<id>.json (one file a cell), <out>/realm.json and <out>/creatures.json (the seed's page files, made by the port: parity/bake-realm.mjs, tools/bake-creatures.mjs) and
// <out>/stats.json. A cell the maker does not make as a place is listed in stats.json, never skipped silently. roam.json is made by tools/bake-roam.mjs (tools/bake-all.sh calls it for every seed).
// --ref names the reference's tree (parity/ref-unpack.sh): four answers of the two page files are still the page's, read behind it (tools/bake-page-ref.mjs: reach, named and range of each
// start place and the four sides of each cell, for which the rewrite has no rule yet). Everything else of the seed's folder comes from the port; with --ref given, the baker needs the
// reference only for those four answers. tools/bake-all.sh runs the seeds side by side.
import { writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { portOpen, bakePlace, placeFile } from './bake-place.mjs';
import { land_ctx } from '../src/land/ctx.mjs';
import { realm_new, realm_text } from '../parity/bake-realm.mjs';
import { roam_new, roam_rows } from './bake-roam.mjs';
import { rows_of_places, creatures_text } from './bake-creatures.mjs';
import { open_page, page_answers } from './bake-page-ref.mjs';
import { SET_LAND_VERSION } from '../src/data/sets.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const MAP_CELLS = 320;   // the realm is 16 x 20 cells (src/data/expedition.mjs)

function args(argv) {
  const a = { seed: 0, ref: '', out: '' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--seed') a.seed = Number(argv[++i]);
    else if (argv[i] === '--ref') a.ref = argv[++i];
    else if (argv[i] === '--out') a.out = argv[++i];
    else throw new Error('unknown argument ' + argv[i]);
  }
  if (!(a.seed > 0) || !a.ref) throw new Error('--seed N and --ref <reference tree> are needed (the page still answers the reach of a start and the sides of a cell)');
  if (!a.out) a.out = join(ROOT, 'baked', 'land', SET_LAND_VERSION, 'seeds', String(a.seed));
  return a;
}

const a = args(process.argv.slice(2));
const t0 = Date.now();
mkdirSync(join(a.out, 'places'), { recursive: true });

const W = await portOpen();
const failed = [];
const made = [];   // the places made: { id, cell, openings }, for the manifest
let baked = 0;
let raw = 0;
let zipped = 0;
const fit = { placesWithFit: 0, distinctFits: 0, rawBytes: 0, gzipBytes: 0 };   // what the fits (grid.fits) add: places with any fit, distinct fits, their bytes written whole
for (let cell = 0; cell < MAP_CELLS; cell++) {
  let place;
  let text;
  try {
    place = bakePlace(W, a.seed, cell);
    text = placeFile(place);
  } catch (e) {
    failed.push({ cell: cell, why: String(e.message).slice(0, 120) });
    continue;
  }
  if (place.grid.fits.list.length > 0) {
    const fits = JSON.stringify(place.grid.fits);
    fit.placesWithFit += 1;
    fit.distinctFits += place.grid.fits.list.length;
    fit.rawBytes += Buffer.byteLength(fits);
    fit.gzipBytes += gzipSync(fits).length;
  }
  writeFileSync(join(a.out, 'places', place.id + '.json'), text);
  made.push({ id: place.id, cell: place.cell, openings: place.grid.openings });
  baked += 1;
  raw += Buffer.byteLength(text);
  zipped += gzipSync(text).length;
}

// The seed's page files: the context holds the seed (the first place made it; a seed with no place has it made here).
if (W.E.C.seed !== a.seed) land_ctx(a.seed, W.E.C);
const answers = page_answers(await open_page(a.ref), a.seed);
writeFileSync(join(a.out, 'realm.json'), realm_text(W.E.C, a.seed, realm_new(), answers));
writeFileSync(join(a.out, 'creatures.json'), creatures_text(a.seed, rows_of_places(made, roam_rows(W.E.C, a.seed, roam_new()), answers)));
writeFileSync(join(a.out, 'stats.json'), JSON.stringify({ seed: a.seed, cells: MAP_CELLS, baked: baked, failed: failed, rawBytes: raw, gzipBytes: zipped, fits: fit, ms: Date.now() - t0 }) + '\n');
const megabytes = process.memoryUsage().rss >> 20;
console.log('seed ' + a.seed + ': ' + baked + ' of ' + MAP_CELLS + ' cells, ' + raw + ' bytes (' + zipped + ' gzip), ' + failed.length + ' not made, ' + (Date.now() - t0) + ' ms, rss ' + megabytes + ' MB');
