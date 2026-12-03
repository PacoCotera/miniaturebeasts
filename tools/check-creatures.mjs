// The ratchet on the creatures of a place: plays the rewrite's side of the 83 recorded replays again (parity/rerun-all-12.sh) and fails when, in any replay, more presses differ on the set of creatures
// than parity/baseline-creatures.json records. At the baseline it passes; below it, it says so and the job that made it better lowers the baseline in its own commit.
// usage: node tools/check-creatures.mjs            checks
//        node tools/check-creatures.mjs --write    records the counts as the new baseline (only ever lower than before: it refuses a rise)
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const baseline_file = join(root, 'parity/baseline-creatures.json');
const baseline = JSON.parse(readFileSync(baseline_file, 'utf8'));
const out = mkdtempSync(join(tmpdir(), 'creatures-'));

try {
  execFileSync('sh', [join(root, 'parity/rerun-all-12.sh'), out], { stdio: 'ignore' });
} catch {
  console.log('creatures: the replays did not run (is .scratch/parity12 linked? tools/worktree-ready.sh)');
  process.exit(1);
}
const counts = {};
for (const f of readdirSync(out).filter((n) => n.endsWith('.line'))) {
  const d = JSON.parse(readFileSync(join(out, f), 'utf8'));
  if (d.error) { console.log('creatures: ' + f + ' gave an error: ' + d.error); process.exit(1); }
  counts[f.replace('.line', '')] = d.creature_wrong_presses;
}
rmSync(out, { recursive: true });

const worse = Object.keys(counts).filter((k) => !(k in baseline) || counts[k] > baseline[k]);
const better = Object.keys(counts).filter((k) => k in baseline && counts[k] < baseline[k]);
const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
if (process.argv[2] === '--write') {
  if (worse.length > 0 && Object.keys(baseline).length > 0) { console.log('creatures: refusing to write a baseline above the old one: ' + worse.join(' ')); process.exit(1); }
  writeFileSync(baseline_file, JSON.stringify(counts, null, 1) + '\n');
  console.log('creatures: baseline written, ' + sum(counts) + ' differing presses');
  process.exit(0);
}
for (const k of worse) console.log('RATCHET: ' + k + ' differs on the creatures at ' + counts[k] + ' presses, baseline ' + (k in baseline ? baseline[k] : 'none'));
console.log('creatures: differing presses ' + sum(counts) + ' (baseline ' + sum(baseline) + '); ' + better.length + ' replays below their baseline' + (better.length > 0 ? ' (lower it: node tools/check-creatures.mjs --write)' : ''));
process.exit(worse.length > 0 ? 1 : 0);
