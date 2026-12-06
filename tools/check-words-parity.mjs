// Row 27 of docs/maintainability.md (section 7.5), the comparisons with the reference: the words checks, the type check and the sound
// check of parity/ run in the gate where the reference is (REF_TREE, else .scratch/refx of this tree) and print SKIPPED with the reason
// where it is not. `assets/data.json` names, in each row's `check`, the one of these that covers the file.
// usage: node tools/check-words-parity.mjs      exit code 1 when a check finds a difference
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const GAME_ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const PINNED_FILE = 'prototypes/exploration/src/data/words.mjs';

// The checks, each with how it is told where the reference is: probe-words takes the tree as its argument, the rest read REF_TREE.
export const PARITY_CHECKS = [
  { script: 'parity/check-sound.mjs', by_argument: false },
  { script: 'parity/check-probe-words.mjs', by_argument: true },
  { script: 'parity/check-words-11b.mjs', by_argument: false },
  { script: 'parity/check-words-acts.mjs', by_argument: false },
  { script: 'parity/check-words-beat.mjs', by_argument: false },
  { script: 'parity/check-words-diet.mjs', by_argument: false },
  { script: 'parity/check-words-ease.mjs', by_argument: false },
  { script: 'parity/check-words-lines.mjs', by_argument: false },
  { script: 'parity/check-words-habit.mjs', by_argument: false },
  { script: 'parity/check-words-night.mjs', by_argument: false },
  { script: 'parity/check-words-end.mjs', by_argument: false },
  { script: 'parity/check-words-own.mjs', by_argument: false },
  { script: 'parity/check-words-turn.mjs', by_argument: false },
  { script: 'parity/check-type.mjs', by_argument: false },
];

// Where the reference is, or null: REF_TREE, else the .scratch/refx of the tree.
export function reference_tree(root) {
  const tree = process.env.REF_TREE || join(root, '.scratch', 'refx');
  return existsSync(join(tree, PINNED_FILE)) ? tree : null;
}

// One check run on the tree: { ok, line } with the last line it printed.
function run_check(root, tree, check) {
  const args = [join(root, check.script), ...(check.by_argument ? [tree] : [])];
  const done = spawnSync(process.execPath, args, { env: { ...process.env, REF_TREE: tree }, encoding: 'utf8' });
  const lines = (done.stdout + done.stderr).trim().split('\n');
  return { ok: done.status === 0, line: lines[lines.length - 1] };
}

// The checks of PARITY_CHECKS, one line each; the failures' lines are the checks' own. Returns the exit code.
export function parity_main(root) {
  const tree = reference_tree(root);
  if (tree === null) {
    console.log('SKIPPED: the reference is not here (set REF_TREE to the unpacked pinned tree, or put it at .scratch/refx): '
      + PARITY_CHECKS.length + ' checks not run');
    return 0;
  }
  let bad = 0;
  for (const check of PARITY_CHECKS) {
    const { ok, line } = run_check(root, tree, check);
    if (!ok) bad += 1;
    console.log((ok ? 'ok   ' : 'FAIL ') + check.script + ': ' + line);
  }
  console.log('check-words-parity: ' + (PARITY_CHECKS.length - bad) + ' of ' + PARITY_CHECKS.length + ' checks agree with the reference');
  return bad === 0 ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(parity_main(GAME_ROOT));
