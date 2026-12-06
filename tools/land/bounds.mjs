// The bounds run (docs/land-maker-port.md, rule 7): one checker, with every typed array a module makes noting each access
// past its length (tools/land/bounds-hook.mjs).
// JS answers such a read with undefined and drops such a write, so a checker that says "equal" can still hide an index a C port would read
// or corrupt. This lists them, with file and line; it fixes nothing.
//   node tools/land/bounds.mjs <checker> [the checker's own arguments]      e.g. realm-1, roads, levels-1, decor --seeds 1 --cells 8; the
//   reference copy is LAND_REF (tools/land/ref-make.sh)
// Every array is a Proxy, so a checker runs 10 to 50 times slower: run the slow ones (decor,
// levels-2) with the arguments that make them smaller.
// Output: the checker's last line, then one line a site, "<file>:<line>:<column> read|write: key <key> of length <n>, <count> times", the
// maker's own (this repo's src/) first and the rest (the reference, a checker) after.
// A site is noted and the run goes on (JS answers undefined), so one run lists every site, not the first.
// Exit code 1 when the checker fails or a site is found in src/.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const HERE = new URL('.', import.meta.url).pathname;
const [name, ...args] = process.argv.slice(2);
if (!name) {
  console.log('usage: node tools/land/bounds.mjs <checker> [the checker\'s own arguments]');
  process.exit(2);
}

const dir = mkdtempSync(join(tmpdir(), 'land-bounds-'));
const out = join(dir, 'sites.jsonl');
const env = { ...process.env, LAND_BOUNDS_OUT: out, NODE_OPTIONS: `--import ${HERE}bounds-hook.mjs` };
const result = spawnSync(process.execPath, [`${HERE}check-${name}.mjs`, ...args], { env, encoding: 'utf8', maxBuffer: 1 << 26 });
const lines = (result.stdout || '').trim().split('\n');
console.log(`${name}: exit ${result.status}; ${lines[lines.length - 1]}`);

// Each process (the checker, and the workers it starts) appended one line of [site, { count, key, length }].
const sites = new Map();
try {
  for (const line of readFileSync(out, 'utf8').split('\n')) {
    if (line === '') continue;
    for (const [site, entry] of JSON.parse(line)) {
      const have = sites.get(site);
      if (have) have.count += entry.count;
      else sites.set(site, { ...entry });
    }
  }
} catch {
  console.log(`${name}: no bounds report was written`);
}
rmSync(dir, { recursive: true, force: true });

const MAKER = new URL('../../src/', import.meta.url).pathname;
const mine = [...sites].filter(([site]) => site.startsWith(MAKER));
const rest = [...sites].filter(([site]) => !site.startsWith(MAKER));
for (const [title, list] of [['in src/ (the maker)', mine], ['elsewhere (the reference, a checker)', rest]]) {
  console.log(`${title}: ${list.length} sites`);
  for (const [site, entry] of list) console.log(`  ${site}: key ${entry.key} of length ${entry.length}, ${entry.count} times`);
}
process.exit(result.status !== 0 || mine.length > 0 ? 1 : 0);
