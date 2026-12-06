// Bakes what the page needs to open one old save: the land of its seed (realm.json), the places it stands in, has been in or can reach,
// and who lives in them, into baked/seeds/<seed>/.
// Each file is the reference's own (tools/bake-place.mjs and parity/bake-realm.mjs, run as they are); this script only chooses which
// cells. It prints counts, never a value of the save.
// usage: node tools/bake-save.mjs <old save file> [--ref <reference tree>]
import { readFileSync, mkdirSync, copyFileSync, existsSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { save_convert } from '../src/convert/convert.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
// the reference's data/playtest-seeds.mjs: the land of the playtest seeds is the one a save written at this revision stands on
const PLAYTEST_REALM_REV = 12;
const PLAYTEST_BIOME_V = 3;
const args = process.argv.slice(2);
const file = args[0];
const ref = args.indexOf('--ref') >= 0 ? args[args.indexOf('--ref') + 1] : join(ROOT, '.scratch', 'refx');

const out = save_convert(JSON.parse(readFileSync(file, 'utf8')), Date.UTC(2026, 11, 1));
if (!out.record) { console.error('the save does not convert (code ' + out.err + ')'); process.exit(2); }
const record = out.record;
if (record.realm_rev !== PLAYTEST_REALM_REV
  || record.biome_v !== PLAYTEST_BIOME_V) {
  console.error('the save stands on land of another revision than the reference bakes: not baked');
  process.exit(3);
}

const cells = new Set([record.exp_cell]);
for (let cell = 0; cell < record.into.length; cell++) if (record.into[cell] || record.been[cell]) cells.add(cell);
for (let i = 0; i < record.reach_count; i++) cells.add(record.reach[i]);
const dir = join(ROOT, 'baked', 'seeds', String(record.seed));
const scratch = join(process.env.TMPDIR || '/tmp', 'bake-save-' + record.seed);
mkdirSync(join(dir, 'places'), { recursive: true });
mkdirSync(scratch, { recursive: true });

execFileSync('node', [join(ROOT, 'parity', 'bake-realm.mjs'), String(record.seed), join(dir, 'realm.json')],
  { cwd: ROOT, stdio: 'pipe', env: { ...process.env, REF_TREE: ref } });
let made = 0;
let skipped = 0;
for (const cell of [...cells].sort((left, right) => left - right)) {
  let text;
  try {
    text = execFileSync('node', [join(ROOT, 'tools', 'bake-place.mjs'), '--ref', ref, '--seed', String(record.seed), '--cell', String(cell),
      '--out', scratch], { cwd: ROOT, stdio: 'pipe' }).toString();
  } catch (error) { skipped += 1; continue; }
  const id = /\/places\/([^/\s]+)\.json /.exec(text)[1];
  copyFileSync(join(scratch, 'places', id + '.json'), join(dir, 'places', id + '.json'));
  made += 1;
}
execFileSync('node', [join(ROOT, 'tools', 'bake-creatures.mjs'), '--ref', ref, '--out', dir], { cwd: ROOT, stdio: 'pipe' });
// the page reads the index files to know which seeds and places it has
execFileSync('node', [join(ROOT, 'tools', 'bake-index.mjs')], { cwd: ROOT, stdio: 'pipe' });
const have = readdirSync(join(dir, 'places')).length;
console.log('baked ' + made + ' places of ' + cells.size + ' cells (' + skipped + ' the reference does not make as a place), ' + have
  + ' in the folder');
