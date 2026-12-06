import test from 'node:test';
import assert from 'node:assert/strict';
import { land_route_new, land_route } from './streams-route.mjs';

const flat = () => 1;
const wall = (c, n, rec) => (rec.blocked.includes(n) ? -1 : 1);

test('an open grid: the path runs corner to corner in 2 * (W - 1) + 1 cells, from the start to the goal', () => {
  const Rt = land_route_new(64);
  const n = land_route(Rt, 5, 5, 0, 24, flat, null, 2);
  assert.equal(n, 9);
  assert.equal(Rt.path[0], 0);
  assert.equal(Rt.path[n - 1], 24);
  for (let i = 1; i < n; i++) {
    const a = Rt.path[i];
    const b = Rt.path[i - 1];
    assert.equal(Math.abs((a % 5) - (b % 5)) + Math.abs(((a / 5) | 0) - ((b / 5) | 0)), 1);
  }
});

test('the path goes round a wall, and is none when the goal is shut in', () => {
  const Rt = land_route_new(64);
  const rec = { blocked: [7, 12, 17] };
  const n = land_route(Rt, 5, 5, 10, 14, wall, rec, 2);
  assert.ok(n > 5);
  for (let i = 0; i < n; i++) assert.ok(!rec.blocked.includes(Rt.path[i]));
  rec.blocked = [13, 9, 19];
  assert.equal(land_route(Rt, 5, 5, 10, 14, wall, rec, 2), 0);
});

test('a path from a cell to itself is that cell; the neighbours are tried up, right, down, left', () => {
  const Rt = land_route_new(64);
  assert.equal(land_route(Rt, 5, 5, 12, 12, flat, null, 2), 1);
  assert.equal(Rt.path[0], 12);
  assert.equal(land_route(Rt, 3, 3, 0, 8, flat, null, 2), 5);
  for (let i = 1; i < 5; i++) assert.ok(Rt.path[i] > Rt.path[i - 1]);
  assert.equal(Rt.heap.refused, 0);
});

test('a dearer step is avoided when a cheaper way exists', () => {
  const Rt = land_route_new(64);
  const dear = (c, n) => (n === 2 ? 50 : 1);
  land_route(Rt, 3, 3, 0, 8, dear, null, 0);
  const path = Array.from(Rt.path.subarray(0, Rt.n));
  assert.ok(!path.includes(2));
});
