// The levels checker, first half (docs/land-maker-port.md, rule 7; job rewrite-land-levels-1): gen7/levels.mjs lines 1-720 beside
// src/land/levels-*.mjs, every number by its bits.
//   node tools/land/check-levels-1.mjs [--all] [--part coast|field|raster]    the default seeds
//   (ref.mjs), the 48 with --all; no --part runs all three
// The reference tree is LAND_REF (tools/land/ref.mjs). Part coast reads the tree as it is. Parts field and raster read the private copy
// made by bash tools/land/ref-make.sh <dir>; on a copy without its exports and taps they fail.
// (its export lines and tap lines come from tools/land/check-levels-1-ref.mjs), then LAND_REF=<dir>. "levels-1: N of M seeds equal" is the
// field and the raster parts together; "levels-1 parts run: ..." says which parts ran.
import { pathToFileURL } from 'node:url';
import { ref_root, seeds_of, run_module, parts_line } from './ref.mjs';
import { coast_part } from './check-levels-1-coast.mjs';
import { field_part } from './check-levels-1-field.mjs';
import { raster_part } from './check-levels-1-raster.mjs';

async function open_ref() {
  const prefix = ref_root().replace(/\/$/, '') + '/prototypes/exploration/src/';
  const levels = await import(pathToFileURL(prefix + 'gen7/levels.mjs').href);
  const region = await import(pathToFileURL(prefix + 'gen7/region.mjs').href);
  return { levels, region, P: prefix };
}

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf('--part');
  const part = at >= 0 ? args[at + 1] : 'all';
  const ref = await open_ref();
  const ran = [];
  let code = 0;
  if (part === 'all' || part === 'coast') {
    code |= await coast_part(ref);
    ran.push('coast');
  }
  if (part === 'coast') {
    parts_line('levels-1', ran);
    return code;
  }
  const field = part === 'all' || part === 'field' ? await field_part(ref) : () => null;
  const raster = part === 'all' || part === 'raster' ? await raster_part(ref) : { check: () => null, report: () => 0 };
  code |= await run_module('levels-1', seeds_of(args.includes('--all'), 'levels-1'), (seed) => field(seed) || raster.check(seed));
  code |= raster.report();
  if (part === 'all' || part === 'field') ran.push('field');
  if (part === 'all' || part === 'raster') ran.push('raster');
  parts_line('levels-1', ran);
  return code;
}

process.exitCode = await main();
