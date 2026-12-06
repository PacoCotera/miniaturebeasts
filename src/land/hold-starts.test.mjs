import test from 'node:test';
import assert from 'node:assert/strict';
import { fixture } from './ctx-fixture.test.mjs';
import { land_starts_new, land_starts, land_is_start, land_bare, land_host, land_hosts_strike } from './hold-starts.mjs';
import { MW, MH } from './realm-k.mjs';
import { HOST_OWN_BARE } from './hold-k.mjs';

test('the starts are the regions spawn cells in order, made once a seed', () => {
  const C = fixture();
  const ST = land_starts_new();
  land_starts(C, ST);
  assert.ok(ST.n > 0);
  let n = 0;
  for (const G of C.W.regions) n += G.nsp;
  assert.equal(ST.n, n);
  const n0 = ST.n;
  ST.X[0] = -5;
  land_starts(C, ST);
  assert.equal(ST.X[0], -5, 'the second call keeps the list');
  assert.equal(ST.n, n0);
});

test('a start cell is a start and its neighbour need not be', () => {
  const C = fixture();
  const ST = land_starts_new();
  land_starts(C, ST);
  assert.equal(land_is_start(C, ST, ST.X[0], ST.Y[0]), 1);
  assert.equal(land_is_start(C, ST, -1, -1), 0);
});

test('the bare tiles of a cell are a count within its tiles', () => {
  const C = fixture();
  const ST = land_starts_new();
  land_starts(C, ST);
  const n = land_bare(C, ST.X[0], ST.Y[0]);
  assert.ok(n >= 0 && n <= 20 * 14 * 4);
});

test('the host of a start is within one cell of it, in its region, and is kept', () => {
  const C = fixture();
  const ST = land_starts_new();
  land_starts(C, ST);
  for (let i = 0; i < Math.min(ST.n, 6); i++) {
    land_host(C, ST, i);
    assert.equal(ST.host_ok[i], 1);
    assert.ok(Math.abs(ST.host_x[i] - ST.X[i]) <= 1 && Math.abs(ST.host_y[i] - ST.Y[i]) <= 1);
    assert.equal(Math.floor(ST.host_x[i] / MW), Math.floor(ST.X[i] / MW));
    assert.equal(Math.floor(ST.host_y[i] / MH), Math.floor(ST.Y[i] / MH));
    assert.equal(land_hosts_strike(C, ST, ST.host_x[i], ST.host_y[i]), 1);
  }
  assert.ok(HOST_OWN_BARE > 0);
});
