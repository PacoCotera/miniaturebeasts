// Unit tests of the notches and the lone tiles (gaps-settle.mjs) on windows made by hand. Run: node --test src/land/gaps-settle.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_settle_gaps } from './gaps-settle.mjs';
import { TV_GRASS, TV_THICKET, TV_WATER } from './terrain-k.mjs';
import { GAP_RUN } from './gates-k.mjs';
import { GW, gap_kit } from './gates-fixture.test.mjs';

function window_thicket() {
  return new Uint8Array(GW * GW).fill(TV_THICKET);
}

// Marks the rectangle as gap tiles of grass.
function gap_rect(kit, x0, y0, x1, y1) {
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      kit.K.t[y * GW + x] = TV_GRASS;
      kit.K.gaps[y * GW + x] = 1;
      kit.K.gate[y * GW + x] = 1;
    }
  }
}

function kit_with(t) {
  const kit = gap_kit();
  kit.K.t = t;
  return kit;
}

test('a straight run of gap tiles longer than GAP_RUN with thicket across it gets a notch at its middle', () => {
  const kit = kit_with(window_thicket());
  gap_rect(kit, 10, 20, 18, 22);   // 8 long, 2 wide: thicket above and below
  land_settle_gaps(kit.K);
  const t = kit.K.t;
  assert.equal(t[19 * GW + 14], TV_GRASS, 'the notch above the middle (x = 10 + 4)');
  assert.equal(kit.K.gaps[19 * GW + 14], 1);
  assert.equal(kit.K.gate[19 * GW + 14], 1);
  assert.equal(t[22 * GW + 14], TV_GRASS, 'and below it');
});

test('a run of GAP_RUN tiles or fewer is left straight', () => {
  const kit = kit_with(window_thicket());
  gap_rect(kit, 10, 20, 10 + GAP_RUN, 22);
  const before = kit.K.t.slice();
  land_settle_gaps(kit.K);
  assert.deepEqual(kit.K.t, before);
});

test('a lone gap tile is widened into the block that needs the fewest tiles cut, the first on a tie', () => {
  const kit = kit_with(window_thicket());
  kit.K.t[30 * GW + 30] = TV_GRASS;
  kit.K.gaps[30 * GW + 30] = 1;
  land_settle_gaps(kit.K);
  const t = kit.K.t;
  for (const [x, y] of [[29, 29], [30, 29], [29, 30], [30, 30]]) {
    assert.equal(t[y * GW + x], TV_GRASS, x + ',' + y);
    assert.equal(kit.K.gaps[y * GW + x], 1);
  }
  assert.equal(t[30 * GW + 31], TV_THICKET);
});

test('a lone tile beside a block of gap grass that already holds it is left', () => {
  const kit = kit_with(window_thicket());
  gap_rect(kit, 30, 30, 32, 32);
  const before = kit.K.t.slice();
  land_settle_gaps(kit.K);
  assert.deepEqual(kit.K.t, before);
});

test('a lone tile at the window corner takes the one block that fits', () => {
  const kit = kit_with(window_thicket());
  kit.K.t[0] = TV_GRASS;
  kit.K.gaps[0] = 1;
  land_settle_gaps(kit.K);
  for (const i of [0, 1, GW, GW + 1]) assert.equal(kit.K.t[i], TV_GRASS);
});

test('where the thicket does not allow a block the lone tile goes back to thicket and the gap mark is cleared', () => {
  const t = new Uint8Array(GW * GW).fill(TV_WATER);
  const kit = kit_with(t);
  kit.K.t[30 * GW + 30] = TV_GRASS;
  kit.K.gaps[30 * GW + 30] = 1;
  land_settle_gaps(kit.K);
  assert.equal(kit.K.t[30 * GW + 30], TV_THICKET);
  assert.equal(kit.K.gaps[30 * GW + 30], 0);
});

test('nothing marked, nothing done', () => {
  const kit = kit_with(window_thicket());
  const before = kit.K.t.slice();
  land_settle_gaps(kit.K);
  assert.deepEqual(kit.K.t, before);
});
