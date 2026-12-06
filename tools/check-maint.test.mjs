import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unit_measure, LINE, score_of, geometric_mean } from './check-maint.mjs';
import { parse_text, units_of } from './src-parse.mjs';

// The measure of the first unit of a source text.
const measure = (src) => unit_measure(units_of(parse_text(src))[0].node);
const cog = (src) => measure(src).cog;

test('an if / else if / else chain is 3', () => {
  assert.equal(cog('function f(a) { if (a === 1) { return 1; } else if (a === 2) { return 2; } else { return 3; } }'), 3);
});

test('three loops inside each other are 6', () => {
  assert.equal(cog('function f(a) { for (const p of a) { for (const q of p) { while (q) { q = q.next; } } } }'), 6);
});

test('a run of one logical operator is 1, a change of operator is one more', () => {
  assert.equal(cog('function f(a, b, c) { return a && b && c; }'), 1);
  assert.equal(cog('function f(a, b, c) { return a && b || c; }'), 2);
});

test('a switch of five cases is 1', () => {
  assert.equal(cog('function f(a) { switch (a) { case 1: return 1; case 2: return 2; case 3: return 3; '
    + 'case 4: return 4; case 5: return 5; } }'), 1);
});

test('an if inside a callback inside a loop is 1 + 3', () => {
  assert.equal(cog('function f(a) { for (const p of a) { p.each(() => { if (p.ok) { p.go(); } }); } }'), 4);
});

test('a break to a label is 1 more', () => {
  assert.equal(cog('function f(a) { out: for (const p of a) { for (const q of p) { if (q) { break out; } } } }'), 1 + 2 + 3 + 1);
});

test('SonarSource white paper: sumOfPrimes is 7 and getWords is 1', () => {
  const sum_of_primes = 'function sumOfPrimes(max) { let total = 0; OUT: for (let i = 1; i <= max; ++i) '
    + '{ for (let j = 2; j < i; ++j) { if (i % j == 0) { continue OUT; } } total += i; } return total; }';
  const get_words = 'function getWords(number) { switch (number) { case 1: return "one"; case 2: return "a couple"; '
    + 'case 3: return "a few"; default: return "lots"; } }';
  assert.equal(cog(sum_of_primes), 7);
  assert.equal(cog(get_words), 1);
});

test('else counts without nesting, a ternary counts with it', () => {
  assert.equal(cog('function f(a) { if (a) { return 1; } else { return 2; } }'), 2);
  assert.equal(cog('function f(a, b) { if (a) { return b ? 1 : 2; } return 0; }'), 1 + 2);
});

test('McCabe: 1, and 1 for each branch, loop, case, catch, ?:, &&, || and ??', () => {
  assert.equal(measure('function f() { return 1; }').mccabe, 1);
  assert.equal(measure('function f(a, b) { if (a && b) { return a ? 1 : 2; } return b ?? 0; }').mccabe, 5);
  assert.equal(measure('function f(a) { switch (a) { case 1: return 1; case 2: return 2; default: return 0; } }').mccabe, 3);
  assert.equal(measure('function f(a) { try { a(); } catch (e) { return 0; } for (;;) { break; } }').mccabe, 3);
});

test('a function inside the unit is counted in it, nested one level', () => {
  assert.equal(cog('function f(a) { const g = () => { if (a) { return 1; } return 0; }; return g; }'), 2);
});

test('the 4-star lines are SIG v18.2 section 3: size, McCabe, interfacing, coupling, duplication', () => {
  assert.deepEqual(LINE.size, [48.0, 24.2, 9.1]);
  assert.deepEqual(LINE.mccabe, [20.7, 7.5, 1.1]);
  assert.deepEqual(LINE.params, [15.4, 3.4, 0.9]);
  assert.deepEqual(LINE.coupling, [9.7, 5.3, 1.8]);
  assert.deepEqual(LINE.duplication, [5.8]);
});

test('a profile is scored against the new lines: on the line is 4, half of it 5, twice it 2', () => {
  assert.equal(score_of([48.0, 24.2, 9.1], LINE.size).score, 4);
  assert.equal(score_of([24.0, 12.1, 4.5], LINE.size).score, 5);
  assert.equal(score_of([20.7, 15.0, 1.1], LINE.mccabe).score, 2);
  assert.equal(score_of([2.9], LINE.duplication).score, 5);
});

test('the overall score is the geometric mean: one high score does not pull up a low one', () => {
  assert.equal(geometric_mean([4, 4, 4]), 4);
  assert.equal(geometric_mean([1, 5]), 2.2);
  assert.equal(geometric_mean([1, 1, 5, 5]), 2.2);
});

test('units are the outermost functions; code lines leave out comments and blanks', () => {
  const units = units_of(parse_text(
    '// head\nfunction a() {\n  // note\n\n  return () => 1;\n}\nexport const b = (p) => {\n  return p;\n};\n',
  ));
  assert.deepEqual(units.map((u) => [u.name, u.code_lines, u.params]), [['a', 3, 0], ['b', 3, 1]]);
});
