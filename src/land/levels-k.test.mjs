import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL_TILES, RIM, RIM_WOBBLE, RIM_KNOT, RAMP, WET_AT, WET_REACH, LAND_POND, LAND_WATER, COAST_IN, COAST_OUT } from './levels-k.mjs';

test('the cell is 24 x 28 tiles and the rim, the ramp and the wet numbers are the reference ones', () => {
  assert.equal(CELL_TILES, 672);
  assert.deepEqual([RIM, RIM_WOBBLE, RIM_KNOT, RAMP, COAST_IN, COAST_OUT], [22, 7, 18, 23000, 3, 8]);
  assert.deepEqual([WET_AT, WET_REACH, LAND_POND, LAND_WATER], [0.72, 14, 1, 4]);
});
