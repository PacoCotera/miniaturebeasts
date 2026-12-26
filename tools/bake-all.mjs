// Bakes every cell of one seed's realm by the land maker's port, into the folder the page fetches places from on
// demand (docs/place-format.md, "The land folder").
//   node tools/bake-all.mjs --seed N --ref <reference tree> [--slot across,down] [--out baked/land/<version>/seeds/N]
// --slot names the land of the realm to bake (default the centre, the Meadows [2,2]); a land of another slot is kept in
//   lands/<across>-<down>/ of the
// seed's folder (tools/land-slot.mjs).
// Writes <out>/places/<id>.json (one file a cell), <out>/realm.json and <out>/creatures.json (the seed's page files, made by the port:
// parity/bake-realm.mjs, tools/bake-creatures.mjs) and
// <out>/stats.json. A cell the maker does not make as a place is listed in stats.json, never skipped silently. roam.json is made by
// tools/bake-roam.mjs (tools/bake-all.sh calls it for every seed).
// --ref names the reference's tree (tools/land/ref-make.sh: the pin with the owner-bug-161 roads, as the port has them):
// four answers of the two page files are still the page's, read behind it
// (tools/bake-page-ref.mjs: reach, named and range of each
// start place and the four sides of each cell, for which the rewrite has no rule yet). Everything else of the seed's folder comes from
// the port; with --ref given, the baker needs the
// reference only for those four answers. tools/bake-all.sh runs the seeds side by side.
import { writeFileSync, mkdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';
import { portOpen, bakePlace, placeFile, GROUND_FAULT } from './bake-place.mjs';
import { land_ctx } from '../src/land/ctx.mjs';
import { realm_new, realm_text } from '../parity/bake-realm.mjs';
import { roam_new, roam_rows } from './bake-roam.mjs';
import { rows_of_places, creatures_text } from './bake-creatures.mjs';
import { open_page, page_answers } from './bake-page-ref.mjs';
import { HOME_SLOT, land_word, land_dir, slot_of } from './land-slot.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');
const MAP_CELLS = 320;   // the realm is 16 x 20 cells (src/data/expedition.mjs)

function args(argv) {
  const options = { seed: 0, ref: '', out: '', slot: HOME_SLOT };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--seed') options.seed = Number(argv[++i]);
    else if (argv[i] === '--ref') options.ref = argv[++i];
    else if (argv[i] === '--out') options.out = argv[++i];
    else if (argv[i] === '--slot') options.slot = slot_of(argv[++i]);
    else throw new Error('unknown argument ' + argv[i]);
  }
  if (!(options.seed > 0) || !options.ref)
    throw new Error('--seed N and --ref <reference tree> are needed (the page still answers the reach of a start and the sides of a cell)');
  if (!options.out) options.out = land_dir(BAKED, options.seed, options.slot);
  return options;
}

const options = args(process.argv.slice(2));
const t0 = Date.now();
mkdirSync(join(options.out, 'places'), { recursive: true });

const env = await portOpen();
const failed = [];
const made = [];   // the places made: { id, cell, openings }, for the manifest
let baked = 0;
let raw = 0;
let zipped = 0;
// what the fits (grid.fits) add: places with any fit, distinct fits, their bytes written whole
const fit = { placesWithFit: 0, distinctFits: 0, rawBytes: 0, gzipBytes: 0 };
for (let cell = 0; cell < MAP_CELLS; cell++) {
  let place;
  let text;
  try {
    place = bakePlace(env, options.seed, cell, options.slot);
    text = placeFile(place);
  } catch (error) {
    failed.push({ cell: cell, why: String(error.message).slice(0, 120) });
    continue;
  }
  if (place.grid.fits.list.length > 0) {
    const fits = JSON.stringify(place.grid.fits);
    fit.placesWithFit += 1;
    fit.distinctFits += place.grid.fits.list.length;
    fit.rawBytes += Buffer.byteLength(fits);
    fit.gzipBytes += gzipSync(fits).length;
  }
  writeFileSync(join(options.out, 'places', place.id + '.json'), text);
  made.push({ id: place.id, cell: place.cell, openings: place.grid.openings });
  baked += 1;
  raw += Buffer.byteLength(text);
  zipped += gzipSync(text).length;
}

// The seed's page files: the context holds the seed (the first place made it; a seed with no place has it made here).
if (env.E.C.seed !== options.seed) land_ctx(options.seed, env.E.C);
const answers = page_answers(await open_page(options.ref), options.seed, options.slot);
writeFileSync(join(options.out, 'realm.json'), realm_text(env.E.C, options.seed, realm_new(), answers, options.slot));
writeFileSync(join(options.out, 'creatures.json'), creatures_text(options.seed, rows_of_places(made, roam_rows(env.E.C, options.seed,
  roam_new(), options.slot), answers)));
writeFileSync(join(options.out, 'stats.json'),
  JSON.stringify({ seed: options.seed, cells: MAP_CELLS, baked: baked, failed: failed, rawBytes: raw, gzipBytes: zipped, fits: fit,
  ms: Date.now() - t0 }) + '\n');
const megabytes = process.memoryUsage().rss >> 20;
console.log('seed ' + options.seed + land_word(options.slot) + ': ' + baked + ' of ' + MAP_CELLS + ' cells, ' + raw + ' bytes ('
  + zipped + ' gzip), ' + failed.length + ' not made, ' + (Date.now() - t0) + ' ms, rss ' + megabytes + ' MB');
// A place with no ground is never baked quietly: the run ends with a failing exit code (the names are in stats.json, `failed`).
const faults = failed.filter((miss) => miss.why.startsWith(GROUND_FAULT));
for (const fault of faults) console.error(fault.why);
if (faults.length > 0) process.exitCode = 1;
