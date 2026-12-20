// The ratchet on the creatures of a place: plays the rewrite's side of the 83 recorded replays again (parity/rerun-all-12.sh) and fails
// when, in any replay, more presses differ on the set of creatures
// than parity/baseline-creatures.json records (tools/ratchet-counts.mjs).
// usage: node tools/check-creatures.mjs            checks
//        node tools/check-creatures.mjs --write    records the counts as the new baseline (only ever lower than before: it refuses a rise)
//        node tools/check-creatures.mjs --write --accept-rise "<reason>"   a rise, once docs/differences.md says why
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ratchet } from './ratchet-counts.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = mkdtempSync(join(tmpdir(), 'creatures-'));

try {
  execFileSync('sh', [join(root, 'parity/rerun-all-12.sh'), out], { stdio: 'ignore' });
} catch {
  console.log('creatures: the replays did not run (is .scratch/parity12 linked? tools/worktree-ready.sh)');
  process.exit(1);
}
const counts = {};
for (const file_name of readdirSync(out).filter((name) => name.endsWith('.line'))) {
  const result = JSON.parse(readFileSync(join(out, file_name), 'utf8'));
  if (result.error) { console.log('creatures: ' + file_name + ' gave an error: ' + result.error); process.exit(1); }
  counts[file_name.replace('.line', '')] = result.creature_wrong_presses;
}
rmSync(out, { recursive: true });
ratchet('creatures', join(root, 'parity/baseline-creatures.json'), 'on the creatures', counts);
