// The one ratchet over counts a replay column keeps (tools/check-creatures.mjs, tools/check-teach.mjs): a baseline file holds, for each
// replay, how many presses differ in the column. The check fails when a
// replay's count rises above its baseline or has none; at the baseline it passes; below it, it says so and the job that made it
// better lowers the baseline in its own commit.
import { readFileSync, writeFileSync } from 'node:fs';
import { require_rebased } from './rebased-tree.mjs';

const sum = (counts) => Object.values(counts).reduce((total, count) => total + count, 0);

// name: what the lines start with; what: what the count is of ("on the creatures"); counts: { replay: presses differing }.
// Exits the process: 0 passed or written, 1 failed.
// With `--write` as the first argument the counts become the new baseline, and only ever a lower one.
export function ratchet(name, baseline_file, what, counts) {
  let baseline = {};
  try { baseline = JSON.parse(readFileSync(baseline_file, 'utf8')); } catch { /* no baseline yet: --write makes it */ }
  const worse = Object.keys(counts).filter((k) => !(k in baseline) || counts[k] > baseline[k]);
  const better = Object.keys(counts).filter((k) => k in baseline && counts[k] < baseline[k]);
  if (process.argv[2] === '--write') {
    require_rebased(baseline_file);
    if (worse.length > 0 && Object.keys(baseline).length > 0) { console.log(name + ': refusing to write a baseline above the old one: '
      + worse.join(' ')); process.exit(1); }
    writeFileSync(baseline_file, JSON.stringify(counts, null, 1) + '\n');
    console.log(name + ': baseline written, ' + sum(counts) + ' differing presses');
    process.exit(0);
  }
  for (const k of worse) console.log('RATCHET: ' + k + ' differs ' + what + ' at ' + counts[k] + ' presses, baseline '
    + (k in baseline ? baseline[k] : 'none'));
  console.log(name + ': differing presses ' + sum(counts) + ' (baseline ' + sum(baseline) + '); ' + better.length
    + ' replays below their baseline' + (better.length > 0 ? ' (lower it: node tools/check-' + name + '.mjs --write)' : ''));
  process.exit(worse.length > 0 ? 1 : 0);
}
