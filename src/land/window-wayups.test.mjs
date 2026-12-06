// Unit tests of the ways up and the earth banks of a window (window-wayups.mjs) on the reference's window of three cells of seed 1
// (window-fixture.test.mjs). Run: node --test src/land/window-wayups.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_origin } from './window.mjs';
import { land_win_wayups, land_win_banks } from './window-wayups.mjs';
import { CELLS, kit } from './window-fixture.test.mjs';
import { WAYUP_W, WAYUP_H } from './window-k.mjs';

test('the ways up of the cells are the reference counts, each 2 wide and 1 tall, inside the window', () => {
  const { C, win } = kit();
  for (const cell of CELLS) {
    land_win_origin(win, cell.X, cell.Y);
    land_win_wayups(C, win, cell.X, cell.Y);
    assert.equal(win.wayups.n, cell.sums.streams.wu, `the cell ${cell.X},${cell.Y}`);
    for (let k = 0; k < win.wayups.n; k++) {
      assert.equal(win.wayups.w[k], WAYUP_W);
      assert.equal(win.wayups.h[k], WAYUP_H);
      assert.ok(win.wayups.x[k] - 1 >= win.gx0 && win.wayups.x[k] + 3 <= win.gx0 + win.W);
    }
    land_win_banks(C, win, cell.X, cell.Y);
    assert.equal(win.banks.n, cell.sums.final.ba);
  }
  assert.equal(win.over, 0);
});
