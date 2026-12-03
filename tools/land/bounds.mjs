// The bounds run (docs/land-maker-port.md, rule 7): each checker once, with every typed array a module makes noting each access past its length (tools/land/bounds-hook.mjs).
// JS answers such a read with undefined and drops such a write, so a checker that says "equal" can still hide an index a C port would read or corrupt. This lists them, with file and line; it fixes nothing.
//   node tools/land/bounds.mjs [checker ...]       the default is the seven checkers of tools/check-land.sh; each runs once on the default seeds, on the reference copy LAND_REF (tools/land/ref-make.sh)
// Output: one line a site, "<file>:<line>:<column> read|write: key <key> of length <n>, <count> times", the maker's own (src/) first and the rest (the reference, a checker) after.
// Exit code 1 when a checker fails or a site is found in src/.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HERE = new URL('.', import.meta.url).pathname;
const CHECKERS = ['realm-1', 'realm-2', 'roads', 'levels-1', 'levels-2', 'decor', 'region'];

function sites_of(file) {
  const all = new Map();
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    if (line === '') continue;
    for (const [site, s] of JSON.parse(line)) {
      const have = all.get(site);
      if (have) have.count += s.count;
      else all.set(site, { ...s });
    }
  }
  return all;
}

const names = process.argv.slice(2);
const dir = mkdtempSync(join(tmpdir(), 'land-bounds-'));
let code = 0;
const found = [];
for (const name of names.length ? names : CHECKERS) {
  const out = join(dir, name + '.jsonl');
  const env = { ...process.env, LAND_BOUNDS_OUT: out, NODE_OPTIONS: `--import ${HERE}bounds-hook.mjs` };
  const r = spawnSync(process.execPath, [`${HERE}check-${name}.mjs`], { env, encoding: 'utf8', maxBuffer: 1 << 26 });
  const lines = (r.stdout || '').trim().split('\n');
  console.log(`${name}: exit ${r.status}; ${lines[lines.length - 1]}`);
  if (r.status !== 0) code = 1;
  let sites = new Map();
  try {
    sites = sites_of(out);
  } catch {
    console.log(`${name}: no bounds report was written`);
    code = 1;
  }
  for (const [site, s] of sites) found.push({ name, site, ...s });
}
rmSync(dir, { recursive: true, force: true });

const mine = found.filter((f) => f.site.includes('/src/'));
const rest = found.filter((f) => !f.site.includes('/src/'));
for (const [title, list] of [['in src/ (the maker)', mine], ['elsewhere (the reference, a checker)', rest]]) {
  console.log(`${title}: ${list.length} sites`);
  for (const f of list) console.log(`  ${f.name}: ${f.site.replace(/ (read|write)$/, ' $1')}: key ${f.key} of length ${f.length}, ${f.count} times`);
}
if (mine.length > 0) code = 1;
process.exit(code);
