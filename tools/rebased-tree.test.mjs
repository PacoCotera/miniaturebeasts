import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { floor_refusal } from './rebased-tree.mjs';

// Under the pre-push hook git sets GIT_DIR and friends; a child git here would then act on the repository being pushed, not on its own
// temporary clone (a stray commit "one" landed on main that way, rewrite-map-3w).
for (const name of Object.keys(process.env)) if (name.startsWith('GIT_')) delete process.env[name];

const git = (dir, ...args) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { stdio: 'ignore' });

// A bare origin with one commit on main and a clone of it.
function made() {
  const base = mkdtempSync(join(tmpdir(), 'rebased-'));
  const origin = join(base, 'origin.git');
  const work = join(base, 'work');
  execFileSync('git', ['init', '--bare', '-q', '-b', 'main', origin]);
  execFileSync('git', ['clone', '-q', origin, work], { stdio: 'ignore' });
  writeFileSync(join(work, 'floor.json'), '{}\n');
  git(work, 'add', 'floor.json');
  git(work, 'commit', '-q', '-m', 'one');
  git(work, 'push', '-q', 'origin', 'HEAD:main');
  return { base, origin, work };
}

// Another clone pushes a commit to origin's main.
function advance(base, origin) {
  const other = join(base, 'other');
  execFileSync('git', ['clone', '-q', origin, other], { stdio: 'ignore' });
  writeFileSync(join(other, 'x.txt'), 'x\n');
  git(other, 'add', 'x.txt');
  git(other, 'commit', '-q', '-m', 'two');
  git(other, 'push', '-q', 'origin', 'HEAD:main');
}

test('a tree on top of origin/main with a clean tree may write', () => {
  const { work } = made();
  assert.equal(floor_refusal(work, 'floor.json'), null);
});

test('a change to the floor file alone is allowed', () => {
  const { work } = made();
  writeFileSync(join(work, 'floor.json'), '{"a":1}\n');
  assert.equal(floor_refusal(work, 'floor.json'), null);
});

test('the floor file may be given as an absolute path', () => {
  const { work } = made();
  writeFileSync(join(work, 'floor.json'), '{"a":1}\n');
  assert.equal(floor_refusal(work, join(work, 'floor.json')), null);
});

test('a stale tree is refused with the fix', () => {
  const { base, origin, work } = made();
  advance(base, origin);
  assert.match(floor_refusal(work, 'floor.json'), /rebase onto origin\/main, then run it again/);
});

test('a rebased tree is accepted after it was stale', () => {
  const { base, origin, work } = made();
  advance(base, origin);
  git(work, 'pull', '-q', '--rebase', 'origin', 'main');
  assert.equal(floor_refusal(work, 'floor.json'), null);
});

test('a change or a new file outside the floor file is refused', () => {
  const { work } = made();
  writeFileSync(join(work, 'new.txt'), 'n\n');
  assert.match(floor_refusal(work, 'floor.json'), /changes outside floor\.json/);
});

test('a missing origin is refused', () => {
  const { work } = made();
  git(work, 'remote', 'remove', 'origin');
  assert.match(floor_refusal(work, 'floor.json'), /cannot fetch origin/);
});
