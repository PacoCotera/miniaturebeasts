// The levels checker, first half (docs/land-maker-port.md, rule 7; job rewrite-land-levels-1): gen7/levels.mjs lines 1-720 beside src/land/levels-*.mjs, every number by its bits.
//   node tools/land/check-levels-1.mjs [--all] [--part coast|field|raster]    3 seeds by default, the 48 with --all; no --part runs all three
// The reference tree is LAND_REF, else .scratch/refx (tools/land/ref.mjs). Parts coast and field read the tree as it is. Part raster needs a private copy with `export` lines and tap lines
// (tools/lan./check-levels-1-raster.mjs says which): bash parity/ref-unpack.sh /tmp/<id>/refx-land, then LAND_REF=that.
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

const PARTS = { coast: coast_part, field: field_part, raster: raster_part };

async function main() {
  const args = process.argv.slice(2);
  const all = args.includes('--all');
  const at = args.indexOf('--part');
  const names = at >= 0 ? [args[at + 1]] : Object.keys(PARTS);
  const ref = await open_ref();
  let code = 0;
  for (const name of names) {
    const part = PARTS[name];
    if (!part) {
      console.log('unknown part ' + name);
      return 1;
    }
    if (name === 'coast') code |= await part(ref, all);
    else code |= await run_module('levels-1 ' + name, seeds_of(all), await part(ref));
  }
  return code;
}

process.exitCode = await main();
