// Where THE RESULT of tools/coverage-run.sh lives, for the script that writes it and the gate row that reads it:
// one JSON file outside the repo, named after the repository (not the worktree, so every worktree reads the nightly's file).
// The played result (tools/check-coverage-played.mjs: main and platform from the played tests) sits beside it,
// with the lines no played path reaches.
import { execFileSync } from 'node:child_process';
import { basename, join } from 'node:path';

export const RESULT_DIR = '/home/mb/mb/coverage-result';

const repo_name = (root) => basename(execFileSync('git', ['-C', root, 'remote', 'get-url', 'origin'], { encoding: 'utf8' }).trim(), '.git');

export const result_path = (root) => join(RESULT_DIR, repo_name(root) + '-last.json');
export const played_result_path = (root) => join(RESULT_DIR, repo_name(root) + '-played-last.json');
export const played_missed_path = (root) => join(RESULT_DIR, repo_name(root) + '-played-missed.json');
