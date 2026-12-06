import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hold_head, hold_h_s, hold_h_si, hold_u_s, hold_u_si, hold_u_ss, hold_u_sii, hold_u_sss, hold_roulette, hold_roulette_ones,
} from './hold-hash.mjs';

test('the same cell and tags give the same hash, another cell another', () => {
  const a = hold_head(1, 33, 40);
  assert.equal(hold_h_s(a, 'trace'), hold_h_s(hold_head(1, 33, 40), 'trace'));
  assert.notEqual(hold_h_s(a, 'trace'), hold_h_s(hold_head(1, 34, 40), 'trace'));
  assert.notEqual(hold_h_si(a, 'f', 1), hold_h_si(a, 'f', 2));
});

test('a share is in [0, 1) and the typed forms differ by their parts', () => {
  const a = hold_head(7, 3, 4);
  const shares = [hold_u_s(a, 'x'), hold_u_si(a, 'x', 3), hold_u_ss(a, 'x', 'y'), hold_u_sii(a, 'x', 1, 2), hold_u_sss(a, 'x', 'y', 'z')];
  for (const u of shares) {
    assert.ok(u >= 0 && u < 1);
  }
  assert.notEqual(hold_u_ss(a, 'x', 'y'), hold_u_ss(a, 'x', 'z'));
});

test('the roulette picks the entry the share falls on, the last past rounding, and none without weight', () => {
  const wt = Float64Array.of(1, 2, 1);
  assert.equal(hold_roulette(wt, 3, 0), 0);
  assert.equal(hold_roulette(wt, 3, 0.3), 1);
  assert.equal(hold_roulette(wt, 3, 0.9), 2);
  assert.equal(hold_roulette(wt, 3, 1), 2);
  assert.equal(hold_roulette(wt, 0, 0.5), -1);
  assert.equal(hold_roulette(Float64Array.of(0, 0), 2, 0.5), -1);
});

test('the roulette of ones is the share times the count, floored', () => {
  assert.equal(hold_roulette_ones(0, 0.5), -1);
  assert.equal(hold_roulette_ones(4, 0.6), 2);
  assert.equal(hold_roulette_ones(4, 0.999), 3);
});
