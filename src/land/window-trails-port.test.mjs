// Unit tests of where a trail meets a cell's edge (window-trails-port.mjs) on a ground made by hand. Run: node --test src/land/window-trails-port.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_win_anchor } from './window-trails-port.mjs';
import { land_win_trail_masks } from './window-trails.mjs';
import { land_port_tiles } from './ctx-trails.mjs';
import { kit, blank } from './window-fixture.test.mjs';

test('on open ground the port is where the cell\'s edge is crossed, the hashed tile', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  land_win_trail_masks(win);
  const tr = win.tr;
  tr.cx = 28;
  tr.cy = 40;
  tr.nx = 28;
  tr.ny = 41;
  tr.lc = 0;
  tr.lo = 0;
  tr.nstem = 0;
  assert.equal(land_win_anchor(C, win), 1);
  land_port_tiles(C, 28, 40, 28, 41, 0, win.pt);
  assert.equal(tr.px, win.pt[0]);
  assert.equal(tr.py, win.pt[1]);
  assert.equal(tr.ptop, 0);
});

test('a way into a higher cell with no stair there has no port', () => {
  const { C, win } = kit();
  blank(win, 28, 40);
  land_win_trail_masks(win);
  const tr = win.tr;
  tr.cx = 28;
  tr.cy = 40;
  tr.nx = 29;
  tr.ny = 40;
  tr.lc = 1;
  tr.lo = 0;
  assert.equal(land_win_anchor(C, win), 0);
});
