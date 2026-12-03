import test from 'node:test';
import assert from 'node:assert/strict';
import { env, made_ir } from './ir-fixture.test.mjs';
import { land_cell } from './cell.mjs';
import { CELL_W, CELL_H } from './cell-k.mjs';

test('a land cell is the cell and one tile of apron: terrain, top and tone of 26 x 30, props and decals in order', () => {
  const E = env();
  const O = made_ir(E.land[0], E.land[1]);
  assert.equal(O.sea, 0);
  assert.equal(O.w, CELL_W);
  assert.equal(O.h, CELL_H);
  assert.equal(O.x0, E.land[0] * 24 - 1);
  assert.equal(O.has_land, 1);
  assert.ok(O.props.n > 0 && O.decals.n > 0);
  assert.equal(O.L.pre.lost + O.L.dpre.lost, 0);
  for (let i = 1; i < O.props.n; i++) {
    const before = O.props.y[i - 1] < O.props.y[i] || (O.props.y[i - 1] === O.props.y[i] && O.props.x[i - 1] <= O.props.x[i]);
    assert.ok(before, 'props out of order at ' + i);
  }
});

test('the terrain is the cell terrain but for the heart patches, which only take grass-like ground', () => {
  const E = env();
  const O = made_ir(E.land[0], E.land[1]);
  const c = land_cell(E.C, E.land[0], E.land[1]);
  for (let i = 0; i < CELL_W * CELL_H; i++) {
    if (O.terrain[i] === c.terrain[i]) continue;
    assert.ok([6, 11, 12, 13].includes(c.terrain[i]), 'a patch lies on ' + c.terrain[i]);
    assert.ok(O.terrain[i] >= 15, 'a patch ground is ' + O.terrain[i]);
  }
});

test('a cell is made the same whatever was made before it', () => {
  const E = env();
  const a = Array.from(made_ir(E.land[0], E.land[1]).terrain);
  const n = E.O.props.n;
  made_ir(E.sea[0], E.sea[1]);
  made_ir(E.land[0], E.land[1]);
  assert.deepEqual(Array.from(E.O.terrain), a);
  assert.equal(E.O.props.n, n);
});

test('a wide-water cell holds nothing: its ground, no props, no land, no tone', () => {
  const E = env();
  const O = made_ir(E.sea[0], E.sea[1]);
  assert.equal(O.sea, 1);
  assert.equal(O.has_land, 0);
  assert.equal(O.has_top, 0);
  assert.equal(O.props.n + O.decals.n + O.wayups.n + O.falls.n + O.banks.n + O.reeds.n, 0);
  assert.ok(O.tone.every((v) => v === 0));
  assert.ok(O.terrain.some((v) => v === 1 || v === 2));
});
