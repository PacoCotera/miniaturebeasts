import test from 'node:test';
import assert from 'node:assert/strict';
import { land_raised_grid, land_coast_water } from './ir-grid.mjs';
import { env } from './ir-fixture.test.mjs';
import { CW, CH } from './levels-k.mjs';
import { land_raised } from './levels-cell.mjs';

test('the raised grid is one byte a tile of the cell, 1 where the world tile is raised land', () => {
  const E = env();
  const out = new Uint8Array(CW * CH).fill(9);
  land_raised_grid(E.C, E.land[0], E.land[1], out);
  for (let i = 0; i < CW * CH; i++) {
    assert.equal(out[i], land_raised(E.C.V, E.land[0] * CW + (i % CW), E.land[1] * CH + Math.floor(i / CW)) ? 1 : 0);
  }
});

test('some cell of the region has raised land, so the grid is not always empty', () => {
  const E = env();
  const out = new Uint8Array(CW * CH);
  let found = 0;
  for (let c = 0; c < 320 && found === 0; c++) {
    land_raised_grid(E.C, 32 + (c % 16), 40 + Math.floor(c / 16), out);
    found = out.some((v) => v === 1) ? 1 : 0;
  }
  assert.equal(found, 1);
});

test('the coast band is water within COAST_REACH tiles of the border: the cell at the edge of the world is in it, a middle one is not', () => {
  const E = env();
  assert.equal(land_coast_water(E.C, 0, 0, 0, 0), 1);
  assert.equal(land_coast_water(E.C, E.land[0], E.land[1], 12, 14), 0);
});
