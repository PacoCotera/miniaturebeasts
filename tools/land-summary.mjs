// Sums what tools/bake-all.mjs wrote under baked/land/<version>/seeds/ into baked/land-summary.json (committed: the land itself is not, it
// is made again by tools/bake-all.sh): seeds, cells, bytes raw and
// gzip, what was not made, and one hash over every file, so a bake made again can be told to be the same land.
//   node tools/land-summary.mjs [--check] | --lands [...]     --check compares the folder with the summary written
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');
// --lands [seed:across,down ...] [--ring1 <biome>]: one line a land kept beside a seed's Meadows (lands/<across>-<down>/), and the
//   totals; writes nothing
if (process.argv.includes('--lands')) {
  const { lands_summary } = await import('./land-summary-lands.mjs');
  lands_summary(BAKED, process.argv.slice(2).filter((arg) => arg !== '--lands'));
  process.exit(process.exitCode || 0);
}
const dir = join(BAKED, 'land', SET_LAND_VERSION, 'seeds');
const tree = createHash('sha256');
const sum = { format: 1, version: SET_LAND_VERSION, reference: 'f901589',   // fits: the places' grid.fits, summed (tools/bake-all.mjs)
 seeds: SET_SEEDS.length, cells: 0, baked: 0, rawBytes: 0, gzipBytes: 0,
   fits: { placesWithFit: 0, distinctFits: 0, rawBytes: 0, gzipBytes: 0 }, notMade: [], perSeed: [] };
let missing = 0;
for (const seed of SET_SEEDS) {
  let st;
  try { st = JSON.parse(readFileSync(join(dir, String(seed), 'stats.json'), 'utf8')); } catch (error) { missing += 1; console.error('seed '
    + seed + ' has no stats.json'); continue; }
  // the .json of places/ only: the summary names the land the baker made; the .bin beside them are the bridge's (tools/place-pack.mjs)
  const files = readdirSync(join(dir, String(seed), 'places')).filter((name) => name.endsWith('.json')).sort();
  let folder = 0;
  for (const file of files) { tree.update(seed + '/' + file
    + ':'); tree.update(readFileSync(join(dir, String(seed), 'places', file))); folder += 1; }
  for (const file of ['realm.json', 'creatures.json', 'stones.json', 'map.bin']) { tree.update(seed + '/' + file
    + ':'); tree.update(readFileSync(join(dir, String(seed), file))); }
  if (folder !== st.baked) { missing += 1; console.error('seed ' + seed + ': ' + folder + ' files, stats say ' + st.baked); }
  sum.cells += st.cells;
  sum.baked += st.baked;
  sum.rawBytes += st.rawBytes;
  sum.gzipBytes += st.gzipBytes;
  for (const k of Object.keys(sum.fits)) sum.fits[k] += st.fits[k];
  for (const failure of st.failed) sum.notMade.push({ seed: seed, cell: failure.cell, why: failure.why });
  sum.perSeed.push({ seed: seed, baked: st.baked, rawBytes: st.rawBytes, gzipBytes: st.gzipBytes, fits: st.fits, ms: st.ms });
}
sum.treeSha256 = tree.digest('hex');
const file = join(BAKED, 'land-summary.json');
if (process.argv.includes('--check')) {
  const want = JSON.parse(readFileSync(file, 'utf8'));
  const same = want.treeSha256 === sum.treeSha256 && want.baked === sum.baked;
  console.log(same ? 'the land folder is the summary\'s land' : 'the land folder DIFFERS from baked/land-summary.json');
  process.exit(same && missing === 0 ? 0 : 1);
}
writeFileSync(file, JSON.stringify(sum, null, 1) + '\n');
console.log(sum.seeds + ' seeds, ' + sum.baked + ' of ' + sum.cells + ' cells, ' + sum.rawBytes + ' bytes (' + sum.gzipBytes + ' gzip), '
  + sum.notMade.length + ' not made, tree ' + sum.treeSha256.slice(0, 12));
if (missing > 0) process.exit(1);
