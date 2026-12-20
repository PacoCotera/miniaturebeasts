// The one ratchet over counts a replay column keeps (tools/check-creatures.mjs, tools/check-teach.mjs): a baseline file holds, for each
// replay, how many presses differ in the column. The check fails when a
// replay's count rises above its baseline or has none; at the baseline it passes; below it, it says so and the job that made it
// better lowers the baseline in its own commit.
// `--write --accept-rise "<reason>"` is the one way to record an intended rise: it needs a reason and, in docs/differences.md on this
// branch, a line for every replay that rose (`bug-20 0 to 121`) and for the total (`2343 against 1363`).
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { game_root, require_rebased } from './rebased-tree.mjs';

const sum = (counts) => Object.values(counts).reduce((total, count) => total + count, 0);

// name: what the lines start with; what: what the count is of ("on the creatures"); counts: { replay: presses differing }.
// Exits the process: 0 passed or written, 1 failed.
// With `--write` as the first argument the counts become the new baseline, and only ever a lower one;
// with `--write --accept-rise "<reason>"` a higher one, once docs/differences.md says why.
// Why a rise cannot be accepted, or null: the reason is empty, or the lines this branch adds to docs/differences.md (against the merge
// base with origin/main) lack a replay's old and new figure or the two totals.
function rise_refusal(reason, baseline, counts, worse) {
  if (reason === undefined || reason.trim() === '') return 'no reason: --accept-rise "<reason>"';
  let added = '';
  try { added = execFileSync('git', ['-C', game_root, 'diff', '--unified=0', 'origin/main...HEAD', '--', 'docs/differences.md'],
    { encoding: 'utf8' }).split('\n').filter((line) => line.startsWith('+') && !line.startsWith('+++')).join('\n'); } catch { /* none */ }
  if (added === '') return 'docs/differences.md has no added lines on this branch against origin/main: say there why each rose';
  const says = (text) => new RegExp('(^|[^\\w-])' + text + '(?!\\d)').test(added);
  const missing = worse.map((replay) => replay + ' ' + (replay in baseline ? baseline[replay] : 0) + ' to ' + counts[replay])
    .filter((figure) => !says(figure));
  const total = sum(counts) + ' against ' + sum(baseline);
  if (!says(total)) missing.push(total);
  return missing.length > 0 ? 'docs/differences.md does not say (added lines): ' + missing.join('; ') : null;
}

// Why `--write` cannot record these counts, or null: a rise is refused unless `--accept-rise "<reason>"` came with it and holds.
function write_refusal(baseline, counts, worse) {
  if (worse.length === 0 || Object.keys(baseline).length === 0) return null;
  if (process.argv[3] !== '--accept-rise') return 'refusing to write a baseline above the old one: ' + worse.join(' ');
  const why = rise_refusal(process.argv[4], baseline, counts, worse);
  return why === null ? null : 'refusing to accept the rise: ' + why;
}

export function ratchet(name, baseline_file, what, counts) {
  let baseline = {};
  try { baseline = JSON.parse(readFileSync(baseline_file, 'utf8')); } catch { /* no baseline yet: --write makes it */ }
  const worse = Object.keys(counts).filter((k) => !(k in baseline) || counts[k] > baseline[k]);
  const better = Object.keys(counts).filter((k) => k in baseline && counts[k] < baseline[k]);
  if (process.argv[2] === '--write') {
    require_rebased(baseline_file);
    const why = write_refusal(baseline, counts, worse);
    if (why !== null) { console.log(name + ': ' + why); process.exit(1); }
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
