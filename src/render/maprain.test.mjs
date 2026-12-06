// Tests of the rain on the map (render/maprain.mjs): the streaks' count follows the band's area at each density, nothing falls outside the
// box, the rain stands still with less motion asked for and moves with it, and the reach sizes take the place's piece.
// Run: node --test src/render/maprain.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { maprain_draw } from './maprain.mjs';
import { VIEW_W, VIEW_H } from '../data/walk.mjs';
import { MAPRAIN_ICE, MAPRAIN_STREAK_H, MAPRAIN_STREAK_AREA } from '../data/map.mjs';

const BOX = { x: 100, y: 50, w: 120, h: 300 };
const PIECE = { width: 4, height: 11, pixels: new Uint8Array(44).fill(9) };
const layer = (now, motion) => ({ rain: PIECE, now, motion });

function drawn(scale, now, motion) {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  maprain_draw(view, layer(now, motion), { scale }, BOX);
  return view;
}

const count = (view, colour) => view.reduce((n, c) => n + (c === colour ? 1 : 0), 0);

test('the whole land rains the map\'s 1 x 3 ice streaks, about one for each 882 pixels of the band', () => {
  const streaks = Math.round((BOX.w * BOX.h) / MAPRAIN_STREAK_AREA);
  const ice = count(drawn(1, 0, 0), MAPRAIN_ICE);
  assert.ok(ice > 0 && ice <= streaks * MAPRAIN_STREAK_H, `${ice} ice pixels for ${streaks} streaks`);
});

test('the reach sizes rain the place\'s piece, whole inside the box or cut by it', () => {
  const view = drawn(3, 0, 0);
  assert.ok(count(view, 9) > 0);
  assert.equal(count(view, MAPRAIN_ICE), 0);
});

test('nothing falls outside the box', () => {
  for (const scale of [1, 3]) {
    const view = drawn(scale, 1234, 1);
    for (let y = 0; y < VIEW_H; y++) {
      for (let x = 0; x < VIEW_W; x++) {
        const inside = x >= BOX.x && x < BOX.x + BOX.w && y >= BOX.y && y < BOX.y + BOX.h;
        if (!inside) assert.equal(view[y * VIEW_W + x], 0, `(${x}, ${y}) at scale ${scale}`);
      }
    }
  }
});

test('with less motion asked for the rain stands still; with it the rain has fallen', () => {
  assert.deepEqual(drawn(1, 0, 0), drawn(1, 5000, 0));
  assert.notDeepEqual(drawn(1, 0, 1), drawn(1, 500, 1));
});

test('an empty box draws nothing', () => {
  const view = new Uint8Array(VIEW_W * VIEW_H);
  maprain_draw(view, layer(0, 1), { scale: 1 }, { x: 10, y: 10, w: 0, h: 50 });
  assert.equal(count(view, MAPRAIN_ICE), 0);
});
