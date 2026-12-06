import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layer_lines, layer_of } from './coverage-read.mjs';

const lcov = [
  'TN:', 'SF:src/rules/a.mjs', 'LF:10', 'LH:8', 'end_of_record',
  'SF:src/rules/a.test.mjs', 'LF:50', 'LH:50', 'end_of_record',
  'SF:src/main.mjs', 'LF:20', 'LH:10', 'end_of_record',
  'SF:tools/x.mjs', 'LF:99', 'LH:99', 'end_of_record',
].join('\n');

test('layer is the first folder under src, main for a top file', () => {
  assert.equal(layer_of('rules/a.mjs'), 'rules');
  assert.equal(layer_of('main-fx.mjs'), 'main');
});

test('sums by layer, leaves out tests and paths outside src, counts an unloaded file as uncovered', () => {
  const files = { 'rules/a.mjs': 10, 'rules/b.mjs': 10, 'main.mjs': 20 };
  const got = layer_lines(lcov, files);
  assert.deepEqual(got.rules, { covered: 8, total: 20, percent: 40 });
  assert.deepEqual(got.main, { covered: 10, total: 20, percent: 50 });
  assert.deepEqual(Object.keys(got).sort(), ['main', 'rules']);
});
