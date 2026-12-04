import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rename, difference, listing } from './rename-locals.mjs';

const run = (src, map) => rename(src, map);

test('a parameter and a local are renamed with their uses, a property of the same name is not', () => {
  const src = 'function draw(g, w) {\n  const c = g.c + w;\n  return { c, w: c };\n}\n';
  const { out, report } = run(src, { draw: { g: 'game', c: 'creature' } });
  assert.equal(report.refused.length, 0);
  assert.equal(out, 'function draw(game, w) {\n  const creature = game.c + w;\n  return { c: creature, w: creature };\n}\n');
  assert.equal(difference(src, out), null);
});

test('a shorthand property keeps its key, a destructured name keeps its source key', () => {
  const src = 'function f(w) {\n  const { a, b: c } = w;\n  return { a, c };\n}\n';
  const { out } = run(src, { f: { a: 'first', c: 'second' } });
  assert.equal(out, 'function f(w) {\n  const { a: first, b: second } = w;\n  return { a: first, c: second };\n}\n');
  assert.equal(difference(src, out), null);
});

test('arrows and methods are named by what holds them, an inner function by its dotted path', () => {
  const src = 'const fill = (a) => {\n  const each = (b) => a + b;\n  return each(a);\n};\nconst holder = { go(n) { return n; } };\n';
  const rows = listing(src).map((r) => r.fn + ':' + r.name);
  assert.deepEqual(rows, ['fill:a', 'fill.each:b', 'go:n']);
  const { out } = run(src, { fill: { a: 'size' }, 'fill.each': { b: 'step' }, go: { n: 'count' } });
  assert.match(out, /const fill = \(size\)/);
  assert.match(out, /const each = \(step\) => size \+ step/);
  assert.match(out, /go\(count\) \{ return count; \}/);
});

test('a rename that would collide is refused and nothing changes', () => {
  const same_scope = run('function f(a, b) { return a + b; }', { f: { a: 'b' } });
  assert.match(same_scope.report.refused[0], /already declared/);
  const shadows = run('const size = 3;\nfunction f(a) { return a + size; }', { f: { a: 'size' } });
  assert.match(shadows.report.refused[0], /shadow/);
  const global = run('function f(a) { return a + Math.PI; }', { f: { a: 'Math' } });
  assert.match(global.report.refused[0], /shadow/);
  const captured = run('function f(a) { const g = (size) => size + a; return g(1); }', { f: { a: 'size' } });
  assert.match(captured.report.refused[0], /read it/);
  assert.match(run('function f(a) { return a; }', { f: { a: 'class' } }).report.refused[0], /not a usable name/);
});

test('a missing function or binding is reported', () => {
  assert.match(run('function f(a) {}', { g: { a: 'size' } }).report.refused[0], /no function g/);
  assert.match(run('function f(a) {}', { f: { q: 'size' } }).report.refused[0], /no binding q/);
});

test('names inside template text, strings and comments are left alone, a use inside `${}` is renamed', () => {
  const src = 'function f(a) {\n  // a is the size\n  return `a=${a} ${"a"}`;\n}\n';
  const { out } = run(src, { f: { a: 'size' } });
  assert.equal(out, 'function f(size) {\n  // a is the size\n  return `a=${size} ${"a"}`;\n}\n');
});

test('the same-code check sees a use that was missed', () => {
  const before = 'function f(a) { return a + 1; }';
  assert.equal(difference(before, 'function f(size) { return size + 1; }'), null);
  assert.notEqual(difference(before, 'function f(size) { return a + 1; }'), null);
  assert.notEqual(difference(before, 'function f(size) { return size + 2; }'), null);
});

test('a block binding at the top of a module is renamed by the key <module>, a top-level binding is refused', () => {
  const src = 'const list = [1];\nfor (const n of list) console.log(n);\n';
  const { out, report } = run(src, { '<module>': { n: 'number' } });
  assert.equal(report.refused.length, 0);
  assert.equal(out, 'const list = [1];\nfor (const number of list) console.log(number);\n');
  assert.equal(difference(src, out), null);
  const top = run('const a = 1;\nexport { a };\n', { '<module>': { a: 'first' } });
  assert.match(top.report.refused[0], /exported/);
  const own = run('const a = 1;\nconsole.log(a);\n', { '<module>': { a: 'first' } });
  assert.equal(own.out, 'const first = 1;\nconsole.log(first);\n');
});
