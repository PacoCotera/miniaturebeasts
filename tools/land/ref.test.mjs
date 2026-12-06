import test from 'node:test';
import assert from 'node:assert/strict';
import { same_double, diff_doubles, diff_ints, diff_record, seeds_of, run_module, ref_root } from './ref.mjs';

test('doubles are told apart by their bits', () => {
  assert.equal(same_double(1.5, 1.5), true);
  assert.equal(same_double(NaN, NaN), true);
  assert.equal(same_double(0, -0), false);
  assert.equal(same_double(0.1 + 0.2, 0.3), false);
});

test('arrays of doubles name the first index', () => {
  assert.equal(diff_doubles([1, 2, NaN], [1, 2, NaN]), null);
  assert.deepEqual(diff_doubles([1, 0, 3], [1, -0, 3]), { key: '', index: 1 });
  assert.deepEqual(diff_doubles([1, 2], [1, 2, 3]), { key: '', index: -1 });
});

test('whole-number arrays', () => {
  assert.equal(diff_ints([1, 2, 3], [1, 2, 3]), null);
  assert.deepEqual(diff_ints([1, 2, 3], [1, 9, 3]), { key: '', index: 1 });
  assert.deepEqual(diff_ints([1, 2.5], [1, 2.5]), { key: '', index: 1 });
});

test('records ignore key order and name the first difference', () => {
  assert.equal(diff_record({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1 }), null);
  assert.deepEqual(diff_record({ a: 1, b: { c: [1, 2, 3] } }, { a: 1, b: { c: [1, 2, 4] } }), { key: 'b.c', index: 2 });
  assert.deepEqual(diff_record({ a: 1 }, { a: 1, z: 2 }), { key: 'z', index: -1 });
});

test('seeds: three by default, the whole set with all', () => {
  assert.equal(seeds_of(false).length, 3);
  assert.equal(seeds_of(true).length, 48);
});

test('run_module prints one line and answers the exit code', async () => {
  const lines = [];
  const log = console.log;
  console.log = (s) => lines.push(s);
  const ok = await run_module('m', [1, 2], () => null);
  const bad = await run_module('m', [1, 2], (s) => (s === 2 ? { key: 'k', index: 5 } : null));
  console.log = log;
  assert.equal(ok, 0);
  assert.equal(bad, 1);
  assert.equal(lines[0], 'm: 2 of 2 seeds equal');
  assert.equal(lines[1], 'm: 1 of 2 seeds equal; first difference seed 2, key k, index 5');
});

test('the reference tree defaults to .scratch/refx', () => {
  const was = process.env.LAND_REF;
  delete process.env.LAND_REF;
  assert.ok(ref_root().endsWith('/.scratch/refx'));
  process.env.LAND_REF = '/x';
  assert.equal(ref_root(), '/x');
  if (was === undefined) delete process.env.LAND_REF;
  else process.env.LAND_REF = was;
});
