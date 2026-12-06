import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bindings, one_letter_names } from './check-sizes-names.mjs';

const counted = (src) => one_letter_names(src).map((b) => b.name);

test('parameters of one letter count, one each', () => {
  assert.deepEqual(counted('const fn = (g, w) => g;'), ['g', 'w']);
  assert.equal(counted('function a(g, w) {}').length, 2);
  assert.deepEqual(counted('const fn = s => s;'), ['s']);
  assert.equal(counted('class K {\n  move(a, b) {}\n}').length, 2);
});

test('long names and the five that pass do not count', () => {
  assert.equal(counted('function a(game, x, y) {}').length, 0);
  assert.equal(counted('function a(i, j, k) {}').length, 0);
  assert.equal(counted('function a(_) {}').length, 0);
  assert.equal(counted('function a(_, __, _a) {}').length, 0);
});

test('locals count: const, let, var, for and catch bindings', () => {
  assert.deepEqual(counted('const c = 1;'), ['c']);
  assert.deepEqual(counted('for (let i = 0; i < n; i++) {}'), []);
  assert.deepEqual(counted('for (const w of ws) {}'), ['w']);
  assert.deepEqual(counted('for (const [a, b] of ws) {}'), ['a', 'b']);
  assert.deepEqual(counted('let a = 1, bb = 2, c;'), ['a', 'c']);
  assert.deepEqual(counted('try {} catch (e) {}'), ['e']);
  assert.deepEqual(counted('var q = [1, 2].map((u) => u);'), ['u', 'q']);
});

test('a destructuring binds its names, not its keys or defaults', () => {
  assert.deepEqual(counted('const { a, b } = o;'), ['a', 'b']);
  assert.deepEqual(counted('function f({ a, b }) {}'), ['a', 'b']);
  assert.deepEqual(counted('const { a: size, b: c } = o;'), ['c']);
  assert.deepEqual(counted('function f(pp = g(1, 2), { dd = e } = {}) {}'), []);
  assert.deepEqual(counted('function f(...r) {}'), ['r']);
});

test('comments, strings, a property named like a keyword and calls are not bindings', () => {
  assert.deepEqual(counted('// const c = 1;\nconst s = "let d = 2"; o.let = 1; a(b, c);'), ['s']);
  assert.deepEqual(bindings('const fn = (g) => { const h = 1; };').map((b) => b.kind + ' ' + b.name),
    ['parameter g', 'local fn', 'local h']);
});
