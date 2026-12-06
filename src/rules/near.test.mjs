// Unit tests of rules/near.mjs on its own: a tile, or one beside it (not on the diagonal), is ground the explorer can reach. The real-place cases use the walk tile of the replay
// parity/replays/expedition-s1-c196-map.json (cell 195, tile 23,14, recorded on the reference f901589).
// Run: node --test src/rules/near.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { near_reachable } from './near.mjs';
import { json, start_world } from '../../parity/start.mjs';

const REPLAY = new URL('../../parity/replays/expedition-s1-c196-map.json', import.meta.url).pathname;

// A level with only the grid the function reads: w x h, `open` the [x, y] tiles the explorer can reach.
function level(w, h, open) {
  const reach = new Uint8Array(w * h);
  for (const [x, y] of open) reach[y * w + x] = 1;
  return { grid: { width: w, height: h, reach } };
}

test('a reachable tile is reachable', () => {
  assert.equal(near_reachable(level(5, 5, [[2, 2]]), 2, 2), 1);
});

test('a tile with ground to reach on one of its four sides is reachable, on each side', () => {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    assert.equal(near_reachable(level(5, 5, [[2 + dx, 2 + dy]]), 2, 2), 1, `side ${dx},${dy}`);
  }
});

test('ground on the diagonal does not make a tile reachable', () => {
  for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    assert.equal(near_reachable(level(5, 5, [[2 + dx, 2 + dy]]), 2, 2), 0, `diagonal ${dx},${dy}`);
  }
});

test('ground two tiles away does not make a tile reachable', () => {
  assert.equal(near_reachable(level(7, 7, [[5, 3], [1, 3], [3, 5], [3, 1]]), 3, 3), 0);
});

test('a tile with no reachable ground about it is not', () => {
  assert.equal(near_reachable(level(5, 5, []), 2, 2), 0);
});

test('the grid\'s edges: a tile on the rim reads only the tiles the grid has, and never wraps onto the next row', () => {
  const w = 5;
  const h = 4;
  assert.equal(near_reachable(level(w, h, [[w - 1, 1]]), 0, 2), 0);        // the east end of row 1 is not beside the west end of row 2
  assert.equal(near_reachable(level(w, h, [[0, 2]]), w - 1, 1), 0);
  assert.equal(near_reachable(level(w, h, [[0, 0]]), 0, 0), 1);
  assert.equal(near_reachable(level(w, h, [[w - 1, h - 1]]), w - 1, h - 1), 1);
  assert.equal(near_reachable(level(w, h, [[1, 0]]), 0, 0), 1);
  assert.equal(near_reachable(level(w, h, [[0, 1]]), 0, 0), 1);
});

test('a tile off the grid is reachable from the grid\'s tile beside it, and not from further out', () => {
  const lv = level(5, 4, [[0, 0], [4, 3]]);
  assert.equal(near_reachable(lv, -1, 0), 1);       // the west of (0, 0)
  assert.equal(near_reachable(lv, 0, -1), 1);       // the north of (0, 0)
  assert.equal(near_reachable(lv, 5, 3), 1);        // the east of (4, 3)
  assert.equal(near_reachable(lv, 4, 4), 1);        // the south of (4, 3)
  assert.equal(near_reachable(lv, -2, 0), 0);
  assert.equal(near_reachable(lv, 6, 3), 0);
  assert.equal(near_reachable(lv, -1, -1), 0);
});

test('it answers 1 or 0, a whole number, whatever the number of open sides', () => {
  const all = level(3, 3, [[1, 1], [0, 1], [2, 1], [1, 0], [1, 2]]);
  assert.equal(near_reachable(all, 1, 1), 1);
});

test('replay: the tile the walk begins on at cell 195 (23, 14) is reachable, and every tile the reach marks is', () => {
  const doc = json(REPLAY);
  const w = start_world(doc.chain);
  const lv = w.lv[195];
  const s = doc.steps[3];                           // the press that goes in: confirm, onto 23,14
  assert.equal(s.phase, 'patch');
  assert.equal(near_reachable(lv, s.x, s.y), 1);
  const g = lv.grid;
  let marked = 0;
  for (let y = 0; y < g.height; y++) {
    for (let x = 0; x < g.width; x++) {
      if (!g.reach[y * g.width + x]) continue;
      marked += 1;
      assert.equal(near_reachable(lv, x, y), 1);
    }
  }
  assert.ok(marked > 0);
});

test('replay: a tile with no reachable tile on it or beside it, where the real place has one, reads 0', () => {
  const doc = json(REPLAY);
  const w = start_world(doc.chain);
  for (const cell of doc.chain) {
    const g = w.lv[cell].grid;
    const open = (x, y) => x >= 0 && y >= 0 && x < g.width && y < g.height && g.reach[y * g.width + x] === 1;
    let cut = -1;
    for (let y = 0; y < g.height && cut < 0; y++) {
      for (let x = 0; x < g.width && cut < 0; x++) {
        if (!open(x, y) && !open(x + 1, y) && !open(x - 1, y) && !open(x, y + 1) && !open(x, y - 1)) cut = y * g.width + x;
      }
    }
    if (cut < 0) continue;
    assert.equal(near_reachable(w.lv[cell], cut % g.width, (cut / g.width) | 0), 0, 'cell ' + cell);
    return;
  }
  assert.fail('no cut-off tile in the replay\'s places to test');
});
