// Unit tests of the tops (tops.mjs) on windows made by hand. The reference's own windows, byte for byte, are
// tools/land/check-terrain-3.mjs's and cell.test.mjs's. Run: node --test src/land/tops.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_tops } from './tops.mjs';
import { TV_CLIFF, TV_GRASS, TV_WATER, TV_DRY, TV_SCRUB, TV_SCREE, TV_LITTER, TV_PATHTOP } from './terrain-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

const { win } = kit();
const W = win.W;
const at = (x, y) => y * W + x;

// A window of low grass with a raised square (x0, y0, side), whose recipe is `ground`.
function raised_square(x0, y0, side, ground) {
  blank(win, 40, 40);
  win.t.fill(TV_GRASS);
  win.recipe.fill(TV_GRASS);
  for (let y = y0; y < y0 + side; y++) {
    for (let x = x0; x < x0 + side; x++) {
      win.t[at(x, y)] = TV_CLIFF;
      win.recipe[at(x, y)] = ground;
    }
  }
}

test('a raised tile takes the recipe ground when it is a flat one, and grass when it is not', () => {
  raised_square(20, 20, 6, TV_SCRUB);
  win.recipe[at(21, 21)] = TV_WATER;
  win.recipe[at(22, 21)] = TV_GRASS;
  land_tops(win);
  assert.equal(win.top[at(25, 25)], TV_SCRUB);
  assert.equal(win.top[at(21, 21)], 0, 'water stays on the low ground');
  assert.equal(win.top[at(22, 21)], 0, 'grass is no top');
  assert.equal(win.top[at(10, 10)], 0, 'low land has none');
});

test('a path over a top clears the tops within a tile of it, and is itself the path top', () => {
  raised_square(20, 20, 10, TV_DRY);
  win.pathtop[at(25, 25)] = 1;
  land_tops(win);
  assert.equal(win.top[at(25, 25)], TV_PATHTOP);
  for (const [dx, dy] of [[-1, -1], [0, -1], [1, 1], [-1, 0], [1, 0]]) assert.equal(win.top[at(25 + dx, 25 + dy)], 0);
  assert.equal(win.top[at(22, 22)], TV_DRY, 'two tiles away the top stays');
});

test('a block of four different tops gives up the lesser ones to grass, the most kept last', () => {
  raised_square(20, 20, 2, TV_GRASS);
  win.recipe[at(20, 20)] = TV_DRY;
  win.recipe[at(21, 20)] = TV_SCRUB;
  win.recipe[at(20, 21)] = TV_SCREE;
  win.recipe[at(21, 21)] = TV_LITTER;
  land_tops(win);
  assert.equal(win.top[at(20, 20)], 0, 'dry grass ranks lowest');
  assert.equal(win.top[at(21, 21)], TV_LITTER, 'litter ranks highest');
  const kept = new Set([win.top[at(20, 20)], win.top[at(21, 20)], win.top[at(20, 21)], win.top[at(21, 21)]].map((v) => v || TV_GRASS));
  assert.ok(kept.size <= 3, 'a block holds at most three grounds');
});

test('land_tops makes no array, and a second run on the same window gives the same tops', () => {
  raised_square(20, 20, 6, TV_SCREE);
  const top = win.top;
  land_tops(win);
  const first = Uint8Array.from(win.top);
  land_tops(win);
  assert.equal(win.top, top);
  assert.deepEqual(win.top, first);
});
