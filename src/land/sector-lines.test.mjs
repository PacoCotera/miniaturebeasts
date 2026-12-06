import test from 'node:test';
import assert from 'node:assert/strict';
import { land_sector_new, sector_trails, sector_streams, sector_marks, sector_dest, sector_ramps } from './sector-lines.mjs';
import { CW, CH } from './levels-k.mjs';
import { SL_TRAIL, SL_STREAM, SM_BRIDGE, SM_FORD, SEC_PTS } from './sector-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

const HOME_X = 2 * 16;
const HOME_Y = 2 * 20;

// The first cell of the home region (row-major) that holds something, by the function that asks: the cell, its record.
function first_cell(ask, has) {
  const ctx = fixture();
  const out = land_sector_new();
  for (let cell = 0; cell < 320; cell++) {
    out.nl = 0;
    out.nm = 0;
    out.nd = 0;
    out.nr = 0;
    ask(ctx, out, HOME_X + (cell % 16), HOME_Y + Math.floor(cell / 16));
    if (has(out)) return { cell, out };
  }
  return null;
}

test('a trail through a cell has a line from each port to one bend point, inside the cell', () => {
  const found = first_cell(sector_trails, (out) => out.nl === 2);
  assert.ok(found);
  const { cell, out } = found;
  assert.equal(out.n_trails, 2);
  const left = (HOME_X + (cell % 16)) * CW;
  const top = (HOME_Y + Math.floor(cell / 16)) * CH;
  assert.equal(out.l_kind[0], SL_TRAIL);
  assert.equal(out.l_n[0], 4);
  assert.equal(out.l_pts[2], out.l_pts[SEC_PTS + 2]);
  assert.equal(out.l_pts[3], out.l_pts[SEC_PTS + 3]);
  assert.ok(out.l_pts[2] >= left + 3 && out.l_pts[2] <= left + CW - 4);
  assert.ok(out.l_pts[3] >= top + 3 && out.l_pts[3] <= top + CH - 4);
});

test('a stream piece is a line of 2 to 6 numbers whose ends lie on the cell\'s edges', () => {
  const found = first_cell(sector_streams, (out) => out.nl > 0);
  assert.ok(found);
  const { cell, out } = found;
  assert.equal(out.l_kind[0], SL_STREAM);
  assert.ok(out.l_n[0] === 2 || out.l_n[0] === 4 || out.l_n[0] === 6);
  const left = (HOME_X + (cell % 16)) * CW;
  const top = (HOME_Y + Math.floor(cell / 16)) * CH;
  if (out.l_n[0] >= 4) {
    const edge_x = out.l_pts[0];
    const edge_y = out.l_pts[1];
    assert.ok(edge_x === left || edge_x === left + CW || edge_y === top || edge_y === top + CH);
  }
});

test('a mark stands at the cell\'s middle: a bridge or a ford', () => {
  const found = first_cell(sector_marks, (out) => out.nm > 0);
  assert.ok(found);
  const { cell, out } = found;
  assert.ok(out.m_kind[0] === SM_BRIDGE || out.m_kind[0] === SM_FORD);
  assert.equal(out.m_x[0], (HOME_X + (cell % 16)) * CW + 12);
  assert.equal(out.m_y[0], (HOME_Y + Math.floor(cell / 16)) * CH + 14);
});

test('a destination and a south stair of the home region: each in its own cell, the stair on the cell\'s south edge', () => {
  const dest = first_cell(sector_dest, (out) => out.nd > 0);
  assert.ok(dest);
  const ramp = first_cell(sector_ramps, (out) => out.nr > 0);
  assert.ok(ramp);
  assert.equal(ramp.out.r_y[0], (HOME_Y + Math.floor(ramp.cell / 16) + 1) * CH);
  assert.ok(ramp.out.r_hia[0] === 0 || ramp.out.r_hia[0] === 1);
});
