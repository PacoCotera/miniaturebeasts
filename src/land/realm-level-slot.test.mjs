import test from 'node:test';
import assert from 'node:assert/strict';
import { slot_cells, slot_of, run_sort, run_quantile, run_cut_top, realm_jit } from './realm-level-slot.mjs';
import { dice_start, dice_int, dice_str, dice_end } from '../rules/dice.mjs';

test('the cells of a slot run row by row in the realm', () => {
  const cells = new Int32Array(320);
  assert.equal(slot_cells(0, cells), 320);
  assert.deepEqual([cells[0], cells[15], cells[16], cells[319]], [0, 15, 80, 19 * 80 + 15]);
  slot_cells(7, cells);
  assert.deepEqual([cells[0], cells[16]], [20 * 80 + 2 * 16, 21 * 80 + 2 * 16]);
});

test('the slot of a cell', () => {
  assert.equal(slot_of(0, 0), 0);
  assert.equal(slot_of(15, 19), 0);
  assert.equal(slot_of(16, 19), 1);
  assert.equal(slot_of(15, 20), 5);
  assert.equal(slot_of(79, 99), 24);
});

test('a run sorts stably by value, so equal values keep the order of the cells', () => {
  const v = Float64Array.of(2, 1, 2, 3, 1);
  const a = Int32Array.of(0, 1, 2, 3, 4);
  run_sort(a, 5, v, true, new Int32Array(5));
  assert.deepEqual(Array.from(a), [3, 0, 2, 1, 4]);
  const b = Int32Array.of(0, 1, 2, 3, 4);
  run_sort(b, 5, v, false, new Int32Array(5));
  assert.deepEqual(Array.from(b), [1, 4, 0, 2, 3]);
});

test('the quantile of a run sorted small first, and the cut of one sorted large first', () => {
  const v = Float64Array.of(10, 20, 30, 40, 50);
  const a = Int32Array.of(0, 1, 2, 3, 4);
  assert.equal(run_quantile(v, a, 5, 0.5), 30);
  assert.equal(run_quantile(v, a, 5, 0.99), 40);
  assert.equal(run_quantile(v, a, 0, 0.5), 0);
  const d = Int32Array.of(4, 3, 2, 1, 0);
  assert.equal(run_cut_top(v, d, 5, 2), 35);
  assert.equal(run_cut_top(v, d, 5, 0), Infinity);
  assert.equal(run_cut_top(v, d, 5, 5), -Infinity);
});

test('the jitter is 0 on attempt 0 and the reference hash on the others', () => {
  assert.equal(realm_jit(7, 3, 0, 'riv'), 0);
  let h = dice_str(dice_int(dice_start(), 7), 'gen7');
  h = dice_int(dice_int(dice_str(dice_str(h, 'try'), 'riv'), 3), 2);
  assert.equal(realm_jit(7, 3, 2, 'riv'), (dice_end(h) / 2147483648 - 1) * 1.5);
  for (let t = 1; t < 4; t++) assert.ok(Math.abs(realm_jit(9, 4, t, 'cap')) <= 1 + t / 4);
});
