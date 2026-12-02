// The levels checker, first half (docs/land-maker-port.md, rule 7; job rewrite-land-levels-1): gen7/levels.mjs lines 1-720 beside src/land/levels-*.mjs, every number by its bits.
//   node tools/land/check-levels-1.mjs [--all] [--part coast|field|raster]    3 seeds by default, the 48 with --all; no --part runs all three
// The reference tree is LAND_REF, else .scratch/refx (tools/land/ref.mjs). Part coast reads the tree as it is. Parts field and raster read the private copy made by
//   bash parity/ref-unpack.sh /tmp/<id>/refx-land && node tools/land/check-levels-1-ref.mjs /tmp/<id>/refx-land      (export lines and tap lines; field runs without them, less)
// then LAND_REF=/tmp/<id>/refx-land. The last line, "levels-1: N of M seeds equal", is the field and the raster parts together; a line a raster tool follows it.
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module } from './ref.mjs';
import { coast_part } from './check-levels-1-coast.mjs';
import { field_part } from './check-levels-1-field.mjs';
import { raster_part } from './check-levels-1-raster.mjs';

async function open_ref() {
  const P = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/';
  const levels = await import(pathToFileURL(P + 'gen7/levels.mjs').href);
  const region = await import(pathToFileURL(P + 'gen7/region.mjs').href);
  return { levels, region, P };
}

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--part');
  const part = at >= 0 ? args[at + 1] : 'all';
  const ref = await open_ref();
  let code = 0;
  if (part === 'all' || part === 'coast') code |= await coast_part(ref);
  const field = part === 'all' || part === 'field' ? await field_part(ref) : () => null;
  const raster = part === 'all' || part === 'raster' ? await raster_part(ref) : { check: () => null, report: () => 0 };
  if (part === 'coast') return code;
  code |= await run_module('levels-1', seeds_of(args.includes('--all')), (seed) => field(seed) || raster.check(seed));
  return code | raster.report();
}

process.exitCode = await main();
