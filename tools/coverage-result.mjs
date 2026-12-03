// Where THE RESULT of tools/coverage-run.sh lives, for the script that writes it and the gate row that reads it:
// one JSON file outside the repo, named after the repository (not the worktree, so every worktree reads the nightly's file).
import { execFileSync } from 'node:child_process';
import { basename, join } from 'node:path';

export const RESULT_DIR = '/home/mb/mb/coverage-result';

export function result_path(root) {
  const url = execFileSync('git', ['-C', root, 'remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim();
  return join(RESULT_DIR, basename(url, '.git') + '-last.json');
}
