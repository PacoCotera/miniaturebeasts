import test from 'node:test';
import assert from 'node:assert/strict';
import { land_openings_new, land_openings } from './openings.mjs';
import { SIDE_UP, SIDE_DOWN, SIDE_LEFT, SIDE_RIGHT } from './edge.mjs';
import { TV_GRASS, TV_THICKET, TV_CLIFF } from './terrain-k.mjs';
import { CW, CH } from './levels-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

const W = CW + 2;
const H = CH + 2;

function no_lip() {
  return 0;
}

function area_of(terrain) {
  return { x0: 0, y0: 0, w: W, h: H, terrain, lip: no_lip, rec: null };
}

function grass() {
  return new Uint8Array(W * H).fill(TV_GRASS);
}

test('open grass has a run along every side that the map does not close', () => {
  const C = fixture();
  const O = land_openings_new();
  assert.ok(land_openings(C, O, 0, 0, area_of(grass())) <= 2);
  for (let i = 0; i < O.n; i++) assert.ok(O.side[i] === SIDE_DOWN || O.side[i] === SIDE_RIGHT);
});

test('a run is as long as the tiles that walk on both sides of the border', () => {
  const C = fixture();
  const O = land_openings_new();
  const t = grass();
  for (let x = 0; x < W; x++) t[x] = TV_THICKET;
  for (let x = 5; x < 9; x++) t[x] = TV_GRASS;
  assert.deepEqual(north_run(C, O, area_of(t)), [5, 8]);
});

test('the sides come in the order north, south, west, east, each from its first tile', () => {
  const C = fixture();
  const O = land_openings_new();
  land_openings(C, O, 40, 50, area_of(grass()));
  const order = [SIDE_UP, SIDE_DOWN, SIDE_LEFT, SIDE_RIGHT];
  let last = -1;
  for (let i = 0; i < O.n; i++) {
    const at = order.indexOf(O.side[i]);
    assert.ok(at >= last);
    last = at;
    assert.equal(O.from[i], 1);
    assert.equal(O.to[i], O.side[i] === SIDE_UP || O.side[i] === SIDE_DOWN ? CW : CH);
  }
});

function lip_east(rec, x, y) {
  return y === 0 && x > 10 ? 1 : 0;
}

// The north run of the first cell of the row whose north side the world leaves open, or null.
function north_run(C, O, area) {
  for (let X = 36; X < 46; X++) {
    land_openings(C, O, X, 50, area);
    for (let i = 0; i < O.n; i++) if (O.side[i] === SIDE_UP) return [O.from[i], O.to[i]];
  }
  return null;
}

test('a cliff walks unless it is a lip', () => {
  const C = fixture();
  const O = land_openings_new();
  const t = grass();
  for (let x = 0; x < W; x++) t[x] = TV_CLIFF;
  const run = north_run(C, O, { x0: 0, y0: 0, w: W, h: H, terrain: t, lip: lip_east, rec: null });
  assert.deepEqual(run, [1, 10]);
});
