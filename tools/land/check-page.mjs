// The page checker (rewrite-land-page-1-3, job 20 of the land maker's port): what the reference's page used to make of a seed beside what the port and the baker make now.
//   sector   sectorOf for every cell of the home region and sectorOfRegion, against land_sector and land_sector_region (check-page-sector.mjs), every key whole
//   files    realm.json, creatures.json and roam.json made by the baker into /tmp/rewrite-land-page-1-3/<seed>/ against baked/land/<version>/seeds/<seed>/, byte for byte
//            (check-page-files.mjs)
// usage: node tools/land/check-page.mjs [--all] [--part sector|files] [seed ...]      default: the three seeds of ref.mjs; --all: the 48
// The reference is read from LAND_REF, else .scratch/refx (no export or tap line is needed).
import { ref_root, seeds_of, run_module, parts_line } from './ref.mjs';
import { land_ctx } from '../../src/land/ctx.mjs';
import { ctx_new } from '../../src/land/ctx-fixture.test.mjs';
import { open_sector_ref, check_sector_cells, check_sector_region } from './check-page-sector.mjs';

function arguments_of(argv) {
  const args = { all: false, part: '', seeds: [] };
  for (let at = 0; at < argv.length; at++) {
    if (argv[at] === '--all') args.all = true;
    else if (argv[at] === '--part') args.part = argv[++at];
    else args.seeds.push(Number(argv[at]));
  }
  return args;
}

async function sector_part(seeds) {
  const ref = await open_sector_ref();
  const ctx = ctx_new();
  const found = new Map();
  for (const seed of seeds) {
    land_ctx(seed, ctx);
    found.set(seed, check_sector_cells(ref, ctx, seed) || check_sector_region(ref, ctx, seed));
  }
  return run_module('page sector', seeds, (seed) => found.get(seed));
}

async function main() {
  const args = arguments_of(process.argv.slice(2));
  const seeds = args.seeds.length > 0 ? args.seeds : seeds_of(args.all, 'page');
  const parts = [];
  let code = 0;
  if (args.part === '' || args.part === 'sector') {
    parts.push('sector');
    code |= await sector_part(seeds);
  }
  parts_line('page', parts);
  console.log(`reference ${ref_root()}`);
  process.exit(code);
}

main();
