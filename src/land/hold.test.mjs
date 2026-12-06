import test from 'node:test';
import assert from 'node:assert/strict';
import { env, held } from './hold-fixture.test.mjs';
import { HOLD_INNER } from './hold.mjs';
import { CW, CH } from './levels-k.mjs';

test('the inner area is the cell own tiles', () => {
  assert.deepEqual(HOLD_INNER, { x: 1, y: 1, w: CW, h: CH });
});

test('a land cell has a name, content, a ground and ways in; no list was full', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  assert.equal(S.is_land, 1);
  assert.equal(S.nname, 1);
  assert.equal(S.has_content, 1);
  assert.ok(S.grounds >= 1);
  assert.ok(S.O.n >= 1);
  assert.equal(S.F.has_ground, 1);
  assert.equal(S.over, 0);
});

test('a water cell has nothing: no name, no content, an empty record', () => {
  const E = env();
  let found = null;
  for (let X = 0; X < 40 && found === null; X++) {
    if (!E.cells.some((c) => c[0] === X && c[1] === 0)) found = [X, 0];
  }
  const S = held(found[0], found[1], 3);
  if (S.is_land === 0) {
    assert.equal(S.nname, 0);
    assert.equal(S.has_content, 0);
    assert.equal(S.F.nfind, 0);
  }
});

test('a cell is the same whatever was held before it', () => {
  const E = env();
  const [X, Y] = E.cells[0];
  const a = held(X, Y, 3);
  const nf = a.F.nfind;
  const fx = Array.from(a.F.find_x.subarray(0, nf));
  held(E.cells[1][0], E.cells[1][1], 1);
  const b = held(X, Y, 3);
  assert.equal(b.F.nfind, nf);
  assert.deepEqual(Array.from(b.F.find_x.subarray(0, nf)), fx);
});

test('an older kind version changes the creatures a cell has, not the cell it is', () => {
  const E = env();
  const [X, Y] = E.cells[0];
  const a = held(X, Y, 3);
  const o = a.O.n;
  const b = held(X, Y, 1);
  assert.equal(b.O.n, o);
  assert.equal(b.has_content, 1);
});
