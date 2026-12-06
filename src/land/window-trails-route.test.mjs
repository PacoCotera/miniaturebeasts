// Unit tests of a trail's routes inside a cell (window-trails-route.mjs) on a ground made by hand. Run: node --test src/land/window-trails-route.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { tr_lx, tr_ly, land_win_near_open } from './window-trails-route.mjs';
import { land_win_trail_masks } from './window-trails.mjs';
import { CW, CH } from './levels-k.mjs';
import { kit, blank } from './window-fixture.test.mjs';

test('a world tile is held inside the cell being drawn', () => {
  const tr = { cx: 2, cy: 3 };
  assert.equal(tr_lx(tr, 2 * CW - 5), 0);
  assert.equal(tr_lx(tr, 2 * CW + 5), 5);
  assert.equal(tr_lx(tr, 3 * CW + 9), CW - 1);
  assert.equal(tr_ly(tr, 3 * CH - 1), 0);
  assert.equal(tr_ly(tr, 3 * CH + 4), 4);
});

test('the hub tile of open ground is the tile itself', () => {
  const { win } = kit();
  blank(win, 28, 40);
  land_win_trail_masks(win);
  const tr = win.tr;
  tr.cx = 31;
  tr.cy = 40;
  tr.ox = 3 * CW;
  tr.oy = 4 * CH;
  tr.bk = win.bl;
  tr.px = tr.cx * CW + 12;
  tr.py = tr.cy * CH + 14;
  land_win_near_open(win);
  assert.equal(tr.tx, tr.px);
  assert.equal(tr.ty, tr.py);
});
