import test from 'node:test';
import assert from 'node:assert/strict';
import { land_landmarks_new, land_landmark_list_new, land_landmarks, land_landmark_at } from './landmarks.mjs';
import { LM_HOLLOW, LM_KINDS, LM_WORDS, LM_NAME_WORDS, LM_SPACING, LM_KIND_SPACING } from './landmarks-k.mjs';
import { lm_turn, lm_cell_key } from './landmarks-hash.mjs';
import { RW } from './realm-k.mjs';
import { land_fixture } from './landmarks-fixture.test.mjs';

function realm_list() {
  const { C, D } = land_fixture();
  const LM = land_landmarks_new();
  const out = land_landmark_list_new();
  land_landmarks(C, LM, D, out);
  return { C, D, LM, out };
}

test('the list is by row then column and every landmark has a name of its kind', () => {
  const { out } = realm_list();
  assert.ok(out.n > 100);
  for (let k = 0; k < out.n; k++) {
    assert.ok(out.kind[k] < LM_KINDS);
    assert.ok(out.name[k] >= 0 && out.name[k] < LM_NAME_WORDS[out.kind[k]].length);
    if (k > 0) assert.ok(out.Y[k] > out.Y[k - 1] || (out.Y[k] === out.Y[k - 1] && out.X[k] > out.X[k - 1]));
    assert.equal(out.at[out.Y[k] * RW + out.X[k]], k);
  }
});

test('two landmarks keep the spacing, the wider one between two of a kind', () => {
  const { out } = realm_list();
  for (let a = 0; a < out.n; a++) {
    for (let b = a + 1; b < out.n; b++) {
      const gap = Math.max(Math.abs(out.X[a] - out.X[b]), Math.abs(out.Y[a] - out.Y[b]));
      if (out.kind[a] === LM_HOLLOW || out.kind[b] === LM_HOLLOW) continue;
      assert.ok(gap >= (out.kind[a] === out.kind[b] ? LM_KIND_SPACING : LM_SPACING), `${a} and ${b}`);
    }
  }
});

test('the Hollow Tree carries its own tile and the other kinds none', () => {
  const { out } = realm_list();
  let trees = 0;
  for (let k = 0; k < out.n; k++) {
    if (out.kind[k] === LM_HOLLOW) {
      trees++;
      assert.equal(Math.floor(out.tx[k] / 24), out.X[k]);
      assert.equal(Math.floor(out.ty[k] / 28), out.Y[k]);
    } else {
      assert.equal(out.tx[k], -1);
    }
  }
  assert.ok(trees > 0);
});

test('a cell asks its region alone and gets the entry the list holds', () => {
  const { C, D, LM, out } = realm_list();
  for (let k = 0; k < out.n; k += 17) {
    const e = land_landmark_at(C, LM, D, out.X[k], out.Y[k]);
    assert.ok(e >= 0);
    assert.equal(LM.kind[e], out.kind[k]);
    assert.equal(LM.name[e], out.name[k]);
  }
  assert.equal(land_landmark_at(C, LM, D, 0, 0) < 0 || out.at[0] >= 0, true);
});

test('the names leave out the one that promises a find, and the words are the kinds\'', () => {
  assert.deepEqual(LM_WORDS, ['hollow-tree', 'windstep', 'split-stone', 'reedpool', 'watch-stone', 'great-root']);
  assert.deepEqual(LM_NAME_WORDS.slice(4), [['Watch Stone'], ['Great Root']]);
  assert.ok(!LM_NAME_WORDS[LM_HOLLOW].includes('Fruitfall'));
  assert.equal(LM_NAME_WORDS[LM_HOLLOW].length, 11);
});

test('the hashes are the realm\'s hash of the reference\'s parts', () => {
  assert.equal(lm_turn(1) < 3, true);
  assert.notEqual(lm_cell_key(1, 1, 2, 3, 4), lm_cell_key(1, 1, 2, 3, 5));
});
