// The one test every floor-writing tool runs before it writes (--write, --write-floor): a floor is written
// only from a tree that is on top of origin/main
// and has no change outside the floor file, so the number written is the number main will hold (runs/rewrite-gate-green-1: a
// floor written from a stale tree put main red).
import { execFileSync } from 'node:child_process';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const game_root = join(dirname(fileURLToPath(import.meta.url)), '..');

const git = (root, args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });

// Why a floor cannot be written from `root` now, or null when it can. floor_file is the file about
// to be written (absolute or relative to root).
export function floor_refusal(root, floor_file) {
  try { git(root, ['fetch', '--quiet',
    'origin']); } catch { return 'cannot fetch origin: a floor is written only from a tree known to be on top of origin/main'; }
  try { git(root, ['merge-base', '--is-ancestor', 'origin/main',
    'HEAD']); } catch { return 'HEAD is not on top of origin/main: rebase onto origin/main, then run it again'; }
  const floor = relative(root, resolve(root, floor_file));
  const others = git(root, ['status', '--porcelain', '--untracked-files=all']).split('\n')
    .filter((status_line) => status_line !== '' && status_line.slice(3) !== floor);
  if (others.length > 0) return 'the tree has changes outside ' + floor + ': commit them (after the rebase), then run it again\n  '
    + others.slice(0, 10).join('\n  ');
  return null;
}

// For a tool's --write: prints the refusal and exits 1, or returns.
export function require_rebased(floor_file, root = game_root) {
  const why = floor_refusal(root, floor_file);
  if (why !== null) { console.log('REFUSED: ' + why); process.exit(1); }
}
