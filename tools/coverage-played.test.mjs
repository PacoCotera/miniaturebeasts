import test from 'node:test';
import assert from 'node:assert/strict';
import { code_lines, failed_tests } from './coverage-played.mjs';

test('failed_tests: names the tests that failed, and none when all passed', () => {
  const tests = ['PASS play-4 (exit 0): ok', 'FAIL play-arrows (exit 1): open ArrowRight differs', 'FAIL play-bake-all: no such file'];
  assert.deepEqual(failed_tests(tests), ['play-arrows', 'play-bake-all']);
  assert.deepEqual(failed_tests(tests.slice(0, 1)), []);
});

const text = 'const a = 1;\n// a comment\n\nfunction f() {\n  return a;\n}\n';

test('code_lines: blank and comment lines are not counted; a line is hit when one of its characters ran', () => {
  const ran = new Uint8Array(text.length);
  ran.fill(1, 0, 12);
  assert.deepEqual(code_lines(text, ran), [
    { line: 1, hit: true },
    { line: 4, hit: false },
    { line: 5, hit: false },
    { line: 6, hit: false },
  ]);
});

test('code_lines: a file no page loaded has every code line missed', () => {
  assert.equal(code_lines(text, undefined).every((entry) => !entry.hit), true);
});
