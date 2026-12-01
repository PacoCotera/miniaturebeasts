// Bakes what the page needs to open one old save: the land of its seed (realm.json), the places it stands in, has been in or can reach, and who lives in them, into baked/seeds/<seed>/.
// Each file is the reference's own (tools/bake-place.mjs and parity/bake-realm.mjs, run as they are); this script only chooses which cells. It prints counts, never a value of the save.
// usage: node tools/bake-save.mjs <old save file> [--ref <reference tree>]
import { readFileSync, mkdirSync, copyFileSync, existsSync, writeFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { save_convert } from '../src/store/save/convert.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const PLAYTEST_REALM_REV = 12;   // the reference's data/playtest-seeds.mjs: the land of the playtest seeds is the one a save written at this revision stands on
const PLAYTEST_BIOME_V = 3;
const args = process.argv.slice(2);
const file = args[0];
const ref = args.indexOf('--ref') >= 0 ? args[args.indexOf('--ref') + 1] : join(ROOT, '.scratch', 'refx');

const out = save_convert(JSON.parse(readFileSync(file, 'utf8')), Date.UTC(2026, 11, 1));
if (!out.record) { console.error('the save does not convert (code ' + out.err + ')'); process.exit(2); }
const r = out.record;
if (r.realm_rev !== PLAYTEST_REALM_REV || r.biome_v !== PLAYTEST_BIOME_V) { console.error('the save stands on land of another revision than the reference bakes: not baked'); process.exit(3); }

const cells = new Set([r.exp_cell]);
for (let c = 0; c < r.into.length; c++) if (r.into[c] || r.been[c]) cells.add(c);
for (let i = 0; i < r.reach_count; i++) cells.add(r.reach[i]);
const dir = join(ROOT, 'baked', 'seeds', String(r.seed));
const scratch = join(process.env.TMPDIR || '/tmp', 'bake-save-' + r.seed);
mkdirSync(join(dir, 'places'), { recursive: true });
mkdirSync(scratch, { recursive: true });

execFileSync('node', [join(ROOT, 'parity', 'bake-realm.mjs'), String(r.seed), join(dir, 'realm.json')], { cwd: ROOT, stdio: 'pipe', env: { ...process.env, REF_TREE: ref } });
let made = 0;
let skipped = 0;
for (const cell of [...cells].sort((a, b) => a - b)) {
  let text;
  try {
    text = execFileSync('node', [join(ROOT, 'tools', 'bake-place.mjs'), '--ref', ref, '--seed', String(r.seed), '--cell', String(cell), '--out', scratch], { cwd: ROOT, stdio: 'pipe' }).toString();
  } catch (e) { skipped += 1; continue; }
  const id = /\/places\/([^/\s]+)\.json /.exec(text)[1];
  copyFileSync(join(scratch, 'places', id + '.json'), join(dir, 'places', id + '.json'));
  made += 1;
}
execFileSync('node', [join(ROOT, 'tools', 'bake-creatures.mjs'), '--ref', ref, '--out', dir], { cwd: ROOT, stdio: 'pipe' });
execFileSync('node', [join(ROOT, 'tools', 'bake-index.mjs')], { cwd: ROOT, stdio: 'pipe' });   // the page reads the index files to know which seeds and places it has
const have = readdirSync(join(dir, 'places')).length;
console.log('baked ' + made + ' places of ' + cells.size + ' cells (' + skipped + ' the reference does not make as a place), ' + have + ' in the folder');
