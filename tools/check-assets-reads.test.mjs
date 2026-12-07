// Row 26 (tools/check-assets-reads.mjs): the loaders of src/store/ run on the packs in git under the counting reader.
// node --test tools/check-assets-reads.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { packs_with_rows } from './check-assets.mjs';
import { reads_check, reads_floor, LIST_NEVER_DRAWN, FLOOR_NEVER_DRAWN } from './check-assets-reads.mjs';
import { FX_ENTRIES } from '../src/data/effects.mjs';

const ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const FLOOR = JSON.parse(readFileSync(join(ROOT, 'tools', 'assets-floor.json'), 'utf8'));
const packs = () => packs_with_rows(ROOT);

// The packs with one more entry (and its manifest row) in the fx pack: an entry a pack and its manifest hold that no loader asks for.
function with_unread_entry() {
  return packs().map((one) => (one.pack !== 'fx' ? one : {
    ...one, entries: [...one.entries, { entry: one.entries.length }], rows: [...one.rows, { entry: one.entries.length, name: 'fx/extra' }],
  }));
}

test('green: every entry of the packs in git is read by a loader and the list is the floor file\'s', async () => {
  const result = await reads_check(ROOT, packs(), FLOOR);
  assert.deepEqual(result.failures, []);
  assert.equal(result.counts.reduce((sum, one) => sum + one.read, 0), result.counts.reduce((sum, one) => sum + one.entries, 0));
});

test('an entry in a pack and its manifest that no loader reads fails by its name', async () => {
  const { failures } = await reads_check(ROOT, with_unread_entry(), FLOOR);
  assert.equal(failures.length, 1);
  assert.match(failures[0], new RegExp('fx: entry ' + FX_ENTRIES + ' "fx\\/extra" is read by no loader'));
});

test('an unread entry on the list is not a failure of the first half, but a listed name no loader reads is', async () => {
  const listed = { ...FLOOR, [LIST_NEVER_DRAWN]: { ...FLOOR[LIST_NEVER_DRAWN], 'fx/extra': 'a test' }, [FLOOR_NEVER_DRAWN]: 99 };
  const { failures } = await reads_check(ROOT, with_unread_entry(), listed);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /fx\/extra is on loaded_never_drawn but no loader reads it/);
});

test('a name on the list that is no entry of any pack fails and leaves the list', async () => {
  const stale = { ...FLOOR, [LIST_NEVER_DRAWN]: { ...FLOOR[LIST_NEVER_DRAWN], 'fx/gone': 'a test' } };
  const result = await reads_check(ROOT, packs(), stale);
  assert.ok(result.failures.some((line) => /fx\/gone is on loaded_never_drawn and is not an entry of any pack/.test(line)));
  assert.ok(result.failures.some((line) => /has 15 names, over its floor 14/.test(line)));
  assert.deepEqual(result.drop, ['fx/gone']);
  assert.equal(Object.hasOwn(reads_floor(stale, result)[LIST_NEVER_DRAWN], 'fx/gone'), false);
});

test('a list longer than its floor fails: only the lead adds a name', async () => {
  const longer = { ...FLOOR, [FLOOR_NEVER_DRAWN]: 13 };
  const { failures } = await reads_check(ROOT, packs(), longer);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /14 names, over its floor 13/);
});

test('a name on the list with no reason fails', async () => {
  const bare = { ...FLOOR, [LIST_NEVER_DRAWN]: { ...FLOOR[LIST_NEVER_DRAWN], 'hud/grid': '' } };
  const { failures } = await reads_check(ROOT, packs(), bare);
  assert.equal(failures.length, 1);
  assert.match(failures[0], /hud\/grid is on loaded_never_drawn with no reason/);
});

test('a floor file with no floor for the list fails', async () => {
  const { failures } = await reads_check(ROOT, packs(), { [LIST_NEVER_DRAWN]: FLOOR[LIST_NEVER_DRAWN] });
  assert.equal(failures.length, 1);
  assert.match(failures[0], /loaded_never_drawn_floor is missing/);
});

test('a pack no loader is named for fails', async () => {
  const strange = [...packs(), { pack: 'sounds', entries: [{ entry: 0 }], rows: [{ entry: 0, name: 'sounds/a' }] }];
  const { failures } = await reads_check(ROOT, strange, FLOOR);
  assert.ok(failures.some((line) => /sounds: no loader is named for this pack/.test(line)));
});
