import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parameter_counts, params_over } from './check-sizes-params.mjs';

const counts = (src) => parameter_counts(src).map((f) => f.count);

test('5 parameters do not count over 5, 6 do', () => {
  assert.equal(params_over('function a(p, q, r, s, t) {\n}', 5).length, 0);
  assert.equal(params_over('function a(p, q, r, s, t, u) {\n}', 5).length, 1);
});

test('a destructured or default parameter is one each, a rest parameter is one', () => {
  assert.deepEqual(counts('function a({ x, y, z }, [p, q], d = f(1, 2), ...rest) {}'), [4]);
  assert.equal(params_over('function a({ a, b, c, d, e, f }) {}', 5).length, 0);
});

test('arrow, method, nested and anonymous functions count', () => {
  assert.deepEqual(counts('const f = (a, b, c, d, e, g) => a;'), [6]);
  assert.deepEqual(counts('const f = x => x;'), [1]);
  assert.deepEqual(counts('class K {\n  move(a, b, c, d, e, f) {}\n  async go(a) {}\n}'), [6, 1]);
  assert.deepEqual(counts('function a() { return function (p, q) {}; }'), [0, 2]);
});

test('control statements are not functions; comments, strings and templates are not read', () => {
  assert.deepEqual(counts('if (a, b) {\n} for (const x of y) {\n} while (z) {\n} try {} catch (e) {}'), []);
  const source = '// function a(p, q, r, s, t, u) {}\nconst s = "function b(1,2,3,4,5,6) {}"; const t = `${(a, b) => 1} (x, y, z) => 1`;';
  assert.deepEqual(counts(source), [2]);
  assert.deepEqual(counts('const r = /\\(a, b\\) => /g; function a(b) {}'), [1]);
});

test('an empty list and a trailing comma', () => {
  assert.deepEqual(counts('function a() {}\nfunction b(x,\n y,\n) {}'), [0, 2]);
});
