// Bakes every cell of one seed's realm by the land maker's port, into the folder the page fetches places from on demand (docs/place-format.md, "The land folder").
//   node tools/bake-all.mjs --seed N --pages <seed folder of an earlier land> [--out baked/land/<version>/seeds/N]
// Writes <out>/places/<id>.json (one file a cell) and <out>/stats.json. A cell the maker does not make as a place is listed in stats.json, never skipped silently.
// realm.json, creatures.json and roam.json have no port yet (the page's own pass makes them: rewrite-land-page-1-3): they are copied byte for byte from <pages>, the seed's folder in an earlier land
// of the same reference. tools/bake-all.sh runs the seeds side by side.
import { writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { portOpen, bakePlace, placeFile } from './bake-place.mjs';
import { SET_LAND_VERSION } from '../src/data/sets.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const MAP_CELLS = 320;   // the realm is 16 x 20 cells (src/data/expedition.mjs)
const PAGE_FILES = ['realm.json', 'creatures.json', 'roam.json'];

function args(argv) {
  const a = { seed: 0, pages: '', out: '' };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--seed') a.seed = Number(argv[++i]);
    else if (argv[i] === '--pages') a.pages = argv[++i];
    else if (argv[i] === '--out') a.out = argv[++i];
    else throw new Error('unknown argument ' + argv[i]);
  }
  if (!(a.seed > 0) || !a.pages) throw new Error('--seed N and --pages <seed folder of an earlier land> are needed');
  if (!a.out) a.out = join(ROOT, 'baked', 'land', SET_LAND_VERSION, 'seeds', String(a.seed));
  return a;
}

const a = args(process.argv.slice(2));
const t0 = Date.now();
mkdirSync(join(a.out, 'places'), { recursive: true });
for (const name of PAGE_FILES) copyFileSync(join(a.pages, name), join(a.out, name));

const W = await portOpen();
const failed = [];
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
  baked += 1;
  raw += Buffer.byteLength(text);
  zipped += gzipSync(text).length;
}
writeFileSync(join(a.out, 'stats.json'), JSON.stringify({ seed: a.seed, cells: MAP_CELLS, baked: baked, failed: failed, rawBytes: raw, gzipBytes: zipped, fits: fit, ms: Date.now() - t0 }) + '\n');
const megabytes = process.memoryUsage().rss >> 20;
console.log('seed ' + a.seed + ': ' + baked + ' of ' + MAP_CELLS + ' cells, ' + raw + ' bytes (' + zipped + ' gzip), ' + failed.length + ' not made, ' + (Date.now() - t0) + ' ms, rss ' + megabytes + ' MB');
