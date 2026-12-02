// Bakes the land of every save in a list into a scratch root (default .scratch/seeds), so the full-loop parity pass (rewrite-parity-1) can open saves whose seed baked/seeds does not hold.
// The same bakers as tools/bake-save.mjs (the reference's own, run as they are); the difference is only where the files go: nothing is written under baked/. One folder a seed holds the union of the
// places its saves stand in, have been in or can reach. Prints counts, never a value of a save.
// usage: node parity/bake-saves-scratch.mjs <list file: one save path per line> [<scratch root>]
import { readFileSync, mkdirSync, copyFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { save_convert } from '../src/store/save/convert.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const REV = 12;   // the land of the playtest seeds (tools/bake-save.mjs)
const BIOME = 3;
const ref = process.env.REF_TREE || join(ROOT, '.scratch', 'refx');
const list = readFileSync(process.argv[2], 'utf8').split('\n').filter((l) => l);
const out = process.argv[3] || join(ROOT, '.scratch', 'seeds');

const wanted = {};   // seed -> Set of cells
const skipped = { other_land: 0, broken: 0 };
for (const path of list) {
  const c = save_convert(JSON.parse(readFileSync(path, 'utf8')), Date.UTC(2026, 11, 1));
  if (!c.record) { skipped.broken += 1; continue; }
  const r = c.record;
  if (r.realm_rev !== REV || r.biome_v !== BIOME) { skipped.other_land += 1; continue; }
  if (existsSync(join(ROOT, 'baked', 'seeds', String(r.seed), 'index.json'))) continue;   // the repo holds it
  const set = wanted[r.seed] || (wanted[r.seed] = new Set());
  set.add(r.exp_cell);
  for (let i = 0; i < r.into.length; i++) if (r.into[i] || r.been[i]) set.add(i);
  for (let i = 0; i < r.reach_count; i++) set.add(r.reach[i]);
}
const tmp = join(process.env.TMPDIR || '/tmp', 'bake-saves-scratch');
mkdirSync(tmp, { recursive: true });
for (const seed of Object.keys(wanted)) {
  const dir = join(out, seed);
  mkdirSync(join(dir, 'places'), { recursive: true });
  if (!existsSync(join(dir, 'realm.json'))) execFileSync('node', [join(ROOT, 'parity', 'bake-realm.mjs'), seed, join(dir, 'realm.json')], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, REF_TREE: ref } });
  let made = 0, not_a_place = 0, had = 0;
  const have_cells = new Set(readdirSync(join(dir, 'places')).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(dir, 'places', f), 'utf8')).cell));
  const missed_file = join(dir, 'not-places.json');   // cells the reference does not make as a place: not tried again
  const missed = new Set(existsSync(missed_file) ? JSON.parse(readFileSync(missed_file, 'utf8')) : []);
  for (const cell of [...wanted[seed]].sort((a, b) => a - b)) {
    if (have_cells.has(cell)) { had += 1; continue; }
    if (missed.has(cell)) { not_a_place += 1; continue; }
    let text;
    try { text = execFileSync('node', [join(ROOT, 'tools', 'bake-place.mjs'), '--ref', ref, '--seed', seed, '--cell', String(cell), '--out', tmp], { cwd: ROOT, stdio: 'pipe' }).toString(); } catch (e) { not_a_place += 1; missed.add(cell); writeFileSync(missed_file, JSON.stringify([...missed])); continue; }
    const id = /\/places\/([^/\s]+)\.json /.exec(text)[1];
    if (existsSync(join(dir, 'places', id + '.json'))) { had += 1; continue; }
    copyFileSync(join(tmp, 'places', id + '.json'), join(dir, 'places', id + '.json'));
    made += 1;
  }
  execFileSync('node', [join(ROOT, 'tools', 'bake-creatures.mjs'), '--ref', ref, '--out', dir], { cwd: ROOT, stdio: 'pipe' });
  const ids = readdirSync(join(dir, 'places')).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort();
  writeFileSync(join(dir, 'index.json'), JSON.stringify({ format: 1, seed: Number(seed), places: ids }) + '\n');
  console.log(`seed ${seed}: ${made} places baked, ${had} already there, ${not_a_place} cells are not places; ${ids.length} in the folder`);
}
console.log(`saves skipped: ${skipped.other_land} on land of another revision, ${skipped.broken} that do not convert`);
