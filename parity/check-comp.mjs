// The walkable part of a land (the reference's G.comp) beside the rewrite's (store/roam-comp.mjs, made from the seed's baked edges), for every seed the game ships and
// the scratch seeds of the saves: the land maker's port makes each seed's home region, the rewrite reads the same seed's files. Prints one line a differing seed and a total;
// exit 1 when any differs. usage: node parity/check-comp.mjs
import { readdirSync } from 'node:fs';
import { SET_SEEDS } from '../src/data/sets.mjs';
import { set_build, SET_OK } from '../src/store/set.mjs';
import { set_files_at, SCRATCH_SEEDS } from './set-files-at.mjs';
import { land_ctx } from '../src/land/ctx.mjs';
import { home_region } from './bake-realm.mjs';
import { portOpen } from '../tools/bake-place.mjs';

const seeds = [...SET_SEEDS, ...readdirSync(SCRATCH_SEEDS).map(Number).filter((seed) => !SET_SEEDS.includes(seed))];
const env = await portOpen();
let differing = 0;
for (const seed of seeds) {
  const built = set_build(set_files_at(seed, null, new Set()));
  if (built.err !== SET_OK) { console.log('seed ' + seed + ': the files did not load (' + built.err + ')'); differing++; continue; }
  if (env.E.C.seed !== seed) land_ctx(seed, env.E.C);
  const want = home_region(env.E.C).comp;
  const got = built.world.realm.comp;
  let cells = 0;
  for (let cell = 0; cell < got.length; cell++) if ((want[cell] !== 0) !== (got[cell] !== 0)) cells++;
  if (cells > 0) { console.log('seed ' + seed + ': ' + cells + ' cells differ'); differing++; }
}
console.log('comp: ' + (seeds.length - differing) + ' of ' + seeds.length + ' seeds equal');
process.exit(differing > 0 ? 1 : 0);
