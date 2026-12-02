// Bakes what the world turn's roam asks of a seed (the reference's regionTurn :4040-4050): the kind of every cell edge (G.edge: 2 a cell, its east side then its south side), the gate's cell (a kind-1
// creature there goes into the cave) and the realm's creature list as a new game has it (S.cr after newWorld: id, kind, cell, in a cave, bold in hundredths, s, young). The land, the island and the
// water of a cell are in realm.json already. One file a seed: baked/land/<version>/seeds/<seed>/roam.json. The reference's own page makes it, read, never made again.
//   REF_TREE=<reference tree> node tools/bake-roam.mjs [seed ...]     no seeds: all the set's seeds
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { makePage } from '../parity/ref-plain.mjs';
import { SET_SEEDS, SET_LAND_VERSION } from '../src/data/sets.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const BAKED = process.env.MB_LAND_ROOT || join(ROOT, 'baked');

export function bake_seed(seed, dir) {
  const p = makePage({ console: 'silent' });
  const data = JSON.parse(p.run(`newWorld(${seed}); S.phase = 'place'; ensureMap(); JSON.stringify({ gate: G.gate, edge: Array.from(G.edge),
    cr: S.cr.map(w => [w.id, w.sp, w.c, w.cv ? 1 : 0, Math.round((w.b || 0) * 100), w.s || 0, w.young ? 1 : 0]) })`));
  const text = JSON.stringify({ format: 1, seed, gate: data.gate, edge: data.edge, cr: data.cr });
  writeFileSync(join(dir || join(BAKED, 'land', SET_LAND_VERSION, 'seeds', String(seed)), 'roam.json'), text + '\n');
  return { creatures: data.cr.length, bytes: text.length };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const seeds = process.argv.length > 2 ? process.argv.slice(2).map(Number) : SET_SEEDS;
  const root = process.env.ROAM_SEEDS_ROOT;   // a folder of <seed>/ folders (parity/bake-saves-scratch.mjs's .scratch/seeds) instead of the land folder
  for (const seed of seeds) console.log(JSON.stringify({ seed, ...bake_seed(seed, root ? join(root, String(seed)) : undefined) }));
}
