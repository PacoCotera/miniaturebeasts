// Tests of the dotted trail in a place (render/trail.mjs): none without a haunt followed, dots in a row toward the haunt and none on the
// explorer's tile or the haunt's. The dot piece is a solid square of one colour, so a pixel says whether a dot stands there.
// Run: node --test src/render/trail.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { trail_over } from './trail.mjs';
import { game_new } from '../state/game.mjs';
import { haunt_follow_put } from '../state/haunt.mjs';
import { VIEW_W, VIEW_H, TILE, APRON } from '../data/walk.mjs';
import { MAPPIECES, MAPPIECE_DOT_WAY_20, TRAIL_PITCH } from '../data/map.mjs';

const DOT = 77;
const art = {
  widths: new Int32Array(MAPPIECES).fill(20), heights: new Int32Array(MAPPIECES).fill(20),
  pixels: Array.from({ length: MAPPIECES }, () => new Uint16Array(400).fill(DOT)),
};
const cam = { x: 0, y: 0 };
const centre = (tile) => (tile + APRON) * TILE + (TILE >> 1);

function game_at(x, y, follow_x, follow_y) {
  const game = game_new();
  game.x = x;
  game.y = y;
  haunt_follow_put(game.haunt, follow_x, follow_y);
  return game;
}

function dots_in(view, y) {
  let count = 0;
  for (let x = 0; x < VIEW_W; x++) if (view[y * VIEW_W + x] === DOT) count += 1;
  return count;
}

test('no haunt followed draws no trail', () => {
  const view = new Uint16Array(VIEW_W * VIEW_H);
  trail_over(view, art, cam, game_at(2, 2, -1, -1));
  assert.equal(view.every((pixel) => pixel === 0), true);
});

test('the trail runs from the explorer toward the haunt in dots a pitch apart, none on either tile', () => {
  const view = new Uint16Array(VIEW_W * VIEW_H);
  trail_over(view, art, cam, game_at(1, 3, 6, 3));
  const y = centre(3);
  const first = centre(1) + TILE;
  assert.equal(view[y * VIEW_W + first], DOT, 'the first dot lies a tile along');
  assert.equal(view[y * VIEW_W + first + TRAIL_PITCH], DOT, 'the next lies a pitch on');
  assert.equal(view[y * VIEW_W + centre(1)], 0, 'none on the tile he stands on');
  assert.equal(view[y * VIEW_W + centre(6)], 0, 'none on the haunt');
  assert.ok(dots_in(view, y) >= 3 * 20, 'at least three dots');
});
