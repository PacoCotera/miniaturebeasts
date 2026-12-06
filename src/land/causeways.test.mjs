// Unit tests of the pond causeways (causeways.mjs) on windows made by hand. Run: node --test src/land/causeways.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_pond_causeways } from './causeways.mjs';
import { land_gates_window } from './gates.mjs';
import { L_POND } from './realm-level-k.mjs';
import { TV_GRASS, TV_WATER, TV_DEEP, TV_THICKET } from './terrain-k.mjs';
import { SHORE_MIN, POND_OUTER } from './gates-k.mjs';
import {
  X, Y, W, H, GX0, GY0, CW, CH, plain_ctx, region_cell, gates_kit, window_of, at, fill_rect,
} from './gates-fixture.test.mjs';

const OX = X * CW;   // the pond cell's first tile
const OY = Y * CH;

// The pond cell (40, 50) in a lake of water: shore A the west 10 columns of the cell, shore B the east 10.
function lake() {
  const C = plain_ctx();
  C.W.regions[2 * 5 + 2].land[region_cell(X, Y)] = L_POND;
  const t = window_of(TV_WATER);
  fill_rect(t, OX, OY, OX + 10, OY + CH, TV_GRASS);
  fill_rect(t, OX + CW - 10, OY, OX + CW, OY + CH, TV_GRASS);
  return { C, t };
}

function run(C, t, ford = null) {
  const { K } = gates_kit();
  land_gates_window(K, t, GX0, GY0, ford);
  land_pond_causeways(C, K, X, Y);
  return K;
}

// Can the walker go from the first grass tile of the west shore to the east shore inside the cell?
function joined(t) {
  const seen = new Uint8Array(W * H);
  const q = [at(OX, OY)];
  seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const gx = GX0 + (q[h] % W);
    const gy = GY0 + ((q[h] / W) | 0);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = gx + dx;
      const y = gy + dy;
      if (x < OX || y < OY || x >= OX + CW || y >= OY + CH || seen[at(x, y)] || t[at(x, y)] !== TV_GRASS) continue;
      seen[at(x, y)] = 1;
      q.push(at(x, y));
    }
  }
  return seen[at(OX + CW - 1, OY)] === 1;
}

test('two shores of a pond cell that only water joins get one causeway', () => {
  const { C, t } = lake();
  assert.ok(!joined(t));
  const K = run(C, t);
  assert.ok(joined(t));
  let cut = 0;
  for (let i = 0; i < K.gate.length; i++) cut += K.gate[i];
  assert.ok(cut > 0 && cut < 100, 'the causeway is a path, not a fill: ' + cut + ' tiles');
});

test('a causeway never touches the outer rings of the cell, its middle 8 x 8, or anything outside the cell', () => {
  const { C, t } = lake();
  const K = run(C, t);
  const mx = OX + (CW >> 1);
  const my = OY + (CH >> 1);
  for (let i = 0; i < K.gate.length; i++) {
    if (K.gate[i] === 0) continue;
    const gx = GX0 + (i % W);
    const gy = GY0 + ((i / W) | 0);
    assert.ok(gx >= OX + POND_OUTER && gx < OX + CW - POND_OUTER && gy >= OY + POND_OUTER && gy < OY + CH - POND_OUTER);
    assert.ok(!(gx >= mx - 3 && gx < mx + 5 && gy >= my - 3 && gy < my + 5));
  }
});

test('shores a land path already joins get no causeway', () => {
  const { C, t } = lake();
  fill_rect(t, OX, OY + 5, OX + CW, OY + 6, TV_GRASS);
  const before = t.slice();
  const K = run(C, t);
  assert.deepEqual(t, before);
  assert.ok(K.gate.every((v) => v === 0));
});

test('a shore of fewer than SHORE_MIN tiles is none', () => {
  const { C, t } = lake();
  fill_rect(t, OX + CW - 10, OY, OX + CW, OY + CH, TV_WATER);
  fill_rect(t, OX + CW - 1, OY, OX + CW, OY + 1 + (SHORE_MIN >> 2), TV_GRASS);   // a shore of 7 tiles
  const before = t.slice();
  run(C, t);
  assert.deepEqual(t, before);
});

test('deep water in the way is never cut; the causeway goes round it', () => {
  const { C, t } = lake();
  fill_rect(t, OX + 10, OY + 8, OX + CW - 10, OY + 12, TV_DEEP);
  run(C, t);
  assert.ok(joined(t));
  assert.equal(t[at(OX + 11, OY + 9)], TV_DEEP);
});

test('a cell that is not a pond is left alone', () => {
  const { C, t } = lake();
  C.W.regions[2 * 5 + 2].land[region_cell(X, Y)] = 0;
  const before = t.slice();
  run(C, t);
  assert.deepEqual(t, before);
});

test('a pond with fewer than two open edges is left alone', () => {
  const { C, t } = lake();
  const G = C.W.regions[2 * 5 + 2];
  const c = region_cell(X, Y);
  G.edge[2 * c] = 1;       // the east edge a cliff
  G.edge[2 * (c - 1)] = 1; // the west
  G.edge[2 * c + 1] = 1;   // the south
  const before = t.slice();
  run(C, t);
  assert.deepEqual(t, before);
  assert.equal(t[at(OX + 10, OY + 14)], TV_WATER);
  assert.equal(t[at(OX, OY + 14)], TV_GRASS);
});

test('thicket is not walking ground: a shore behind it is no shore', () => {
  const { C, t } = lake();
  fill_rect(t, OX + CW - 10, OY, OX + CW, OY + CH, TV_THICKET);
  const before = t.slice();
  run(C, t);
  assert.deepEqual(t, before);
});
