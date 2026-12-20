// The ratchet on the standing teaching line: plays the rewrite's side of the eight saves recorded with a frame after each press
// (parity/record-teach-12.sh, .scratch/parity12t) and fails when, in any of them, more presses differ in the `teach` column than
// parity/baseline-teach.json records (tools/ratchet-counts.mjs). The count falls when the rules that carry the teaching line over
// (the spent flag, the first-walk rule) match the reference.
// usage: node tools/check-teach.mjs            checks
//        node tools/check-teach.mjs --write    records the counts as the new baseline (only ever lower than before: it refuses a rise)
//        node tools/check-teach.mjs --write --accept-rise "<reason>"   a rise, once docs/differences.md says why
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ratchet } from './ratchet-counts.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const recordings = join(root, '.scratch/parity12t');
const labels = readdirSync(recordings).filter((name) => name.endsWith('.json')).map((name) => name.replace('.json', ''));
const out = mkdtempSync(join(tmpdir(), 'teach-'));

try {
  execFileSync('bash', [join(root, 'parity/rerun-check-12.sh'), out, ...labels],
    { stdio: 'ignore', env: { ...process.env, P12: recordings } });
} catch {
  console.log('teach: the replays did not run (are the recordings in .scratch/parity12t? parity/record-teach-12.sh)');
  process.exit(1);
}
const counts = {};
for (const label of labels) {
  const result = JSON.parse(readFileSync(join(out, label + '.line'), 'utf8'));
  if (result.error) { console.log('teach: ' + label + ' gave an error: ' + result.error); process.exit(1); }
  counts[label] = result.teach_wrong_presses;
}
rmSync(out, { recursive: true });
ratchet('teach', join(root, 'parity/baseline-teach.json'), 'in the teach column', counts);
