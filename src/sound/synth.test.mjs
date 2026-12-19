import { test } from 'node:test';
import assert from 'node:assert/strict';
import { render, RATE } from './synth.mjs';
import { SND_ROWS, SND_FIRST, SND_LEN, SND_TELL, SND_FRUIT, SND_STRIKE_LAND } from '../data/effects.mjs';

const rows_of = (code) => SND_ROWS.slice(SND_FIRST[code], SND_FIRST[code] + SND_LEN[code]);
const peak = (samples) => samples.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

test('one table renders to the length of its last note plus the tail, in 32-bit samples, and its peak is under its loudest gain', () => {
  const samples = render(rows_of(SND_TELL));
  assert.ok(samples instanceof Float32Array);
  assert.equal(samples.length, Math.ceil(((110 + 150 + 60) / 1000) * RATE));
  assert.ok(peak(samples) > 0.003 && peak(samples) <= 0.011 * 1.2, 'peak ' + peak(samples));
});

test('a square blip falls to nothing over its length and is silent before it starts', () => {
  const samples = render([[2, 500, 0, 100, 70, 40, 0, 70]]);
  const at = Math.round(0.1 * RATE);
  assert.equal(peak(samples.subarray(0, at - 1)), 0);
  assert.ok(peak(samples.subarray(at, at + 200)) > peak(samples.subarray(at + 1000, at + 1200)));
  assert.ok(peak(samples) <= 0.04 * 1.2);
});

test('the same table renders the same samples; the noise registers run on across notes', () => {
  const a = render(rows_of(SND_STRIKE_LAND));
  const b = render(rows_of(SND_STRIKE_LAND));
  assert.deepEqual(a, b);
  assert.ok(peak(a) > 0.005 && peak(a) < 0.03);
  const two = render([[4, 5500, 0, 0, 12, 5, 0, 12], [4, 5500, 0, 150, 12, 5, 0, 12]]);
  const one = render([[4, 5500, 0, 0, 12, 5, 0, 12]]);
  const second = Math.round(0.15 * RATE);
  assert.notDeepEqual(two.subarray(second, second + 200), one.subarray(0, 200), 'the register is not reset for the next note');
});

test('nothing goes over full scale and a pulse sits round zero', () => {
  const samples = render([[0, 300, 0, 0, 200, 200, 0, 0], [1, 300, 0, 0, 200, 200, 0, 0]]);
  assert.ok(peak(render([[2, 300, 0, 0, 100, 5000, 0, 0]])) <= 1);
  const mean = samples.reduce((sum, v) => sum + v, 0) / samples.length;
  assert.ok(Math.abs(mean) < 0.1, 'mean ' + mean);
  assert.ok(peak(render(rows_of(SND_FRUIT))) > 0);
});
