// Unit tests of store/stones.mjs and the record of state/stones.mjs: a stones.json read into the fixed record, the fit a set of shut sides picks, a file that is not whole; and, where the land folder is
// baked, seed 1's file against the place records (places/<cell>.bin) it was made from.
// Run: node --test src/store/stones.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { stones_load, STONES_OK, STONES_ERR_FORMAT, STONES_ERR_CELL, STONES_ERR_SIZE } from './stones.mjs';
import { stones_new, stones_fit_of, stones_first, stones_end } from '../state/stones.mjs';
import { STONES_MAX } from '../data/stones.mjs';
import { SET_LAND_VERSION } from '../data/sets.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from './place.mjs';

const REC = {
  format: 1, seed: 9, cells: [
    { cell: 5, w: 26, h: 30, sides: [0, 1, 0, 0], by: [0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2], fits: [[[0, 4, 4, 0]], [[0, 4, 4, 0], [1, 9, 8, 2]], []] },
    { cell: 40, w: 26, h: 30, sides: [0, 0, 0, 0], by: [], fits: [[[3, 1, 2, 3]]] },
  ],
};

test('a file is read into the record: the cells, each fit\'s stones, the sides and the picks', () => {
  const s = stones_new();
  assert.equal(stones_load(s, REC), STONES_OK);
  assert.equal(s.has[5], 1);
  assert.equal(s.has[6], 0);
  assert.equal(s.w[5], 26);
  assert.equal(s.sides[5 * 4 + 1], 1);
  assert.equal(s.fit_n[5], 3);
  assert.equal(stones_end(s, 5, 0) - stones_first(s, 5, 0), 1);
  assert.equal(stones_end(s, 5, 1) - stones_first(s, 5, 1), 2);
  assert.equal(stones_end(s, 5, 2) - stones_first(s, 5, 2), 0);
  const at = stones_first(s, 5, 1) + 1;
  assert.deepEqual([s.id[at], s.x[at], s.y[at], s.ch[at]], [1, 9, 8, 2]);
  assert.equal(s.id[stones_first(s, 40, 0)], 3);
  assert.equal(s.n, 4);
});

test('a set of shut sides picks its fit; a pick the place has no fit for is the first', () => {
  const s = stones_new();
  stones_load(s, REC);
  assert.equal(stones_fit_of(s, 5, 1), 1);
  assert.equal(stones_fit_of(s, 5, 15), 2);
  assert.equal(stones_fit_of(s, 5, 0), 0);
  assert.equal(stones_fit_of(s, 40, 7), 0);   // a place with one fit has no picks
  assert.equal(stones_fit_of(s, 5, 16), 0);
});

test('no file is no stones; a file that is not whole is an error code and changes nothing it should not', () => {
  const s = stones_new();
  assert.equal(stones_load(s, null), STONES_OK);
  assert.equal(s.n, 0);
  assert.equal(stones_load(s, { format: 2, cells: [] }), STONES_ERR_FORMAT);
  assert.equal(stones_load(s, { format: 1, cells: [{ cell: 400, w: 1, h: 1, sides: [0, 0, 0, 0], by: [], fits: [[]] }] }), STONES_ERR_CELL);
  assert.equal(stones_load(s, { format: 1, cells: [{ cell: 1, w: 1, h: 1, sides: [0, 0], by: [], fits: [[]] }] }), STONES_ERR_CELL);
  const many = [];
  for (let i = 0; i < STONES_MAX + 1; i++) many.push([i & 255, 1, 1, 0]);
  assert.equal(stones_load(stones_new(), { format: 1, cells: [{ cell: 1, w: 26, h: 30, sides: [0, 0, 0, 0], by: [], fits: [many] }] }), STONES_ERR_SIZE);
});

const dir = new URL('../../baked/land/' + SET_LAND_VERSION + '/seeds/1/', import.meta.url).pathname;

test('seed 1\'s baked file holds the stones of its places, fit by fit', { skip: !existsSync(dir + 'stones.json') }, () => {
  const s = stones_new();
  const rec = JSON.parse(readFileSync(dir + 'stones.json', 'utf8'));
  assert.equal(stones_load(s, rec), STONES_OK);
  const place = place_new();
  let checked = 0;
  for (const c of rec.cells.slice(0, 40)) {
    assert.equal(place_view(new Uint8Array(readFileSync(dir + 'places/' + c.cell + '.bin')), place), PLACE_VIEW_OK);
    const fit = place.fit[0];
    const stones = [];
    for (let k = 0; k < fit.feat_n; k++) if (fit.feat_kind[k] === FEAT_STONE) stones.push(k);
    assert.equal(stones_end(s, c.cell, 0) - stones_first(s, c.cell, 0), stones.length);
    for (let i = 0; i < stones.length; i++) {
      const at = stones_first(s, c.cell, 0) + i;
      assert.deepEqual([s.id[at], s.x[at], s.y[at], s.ch[at]], [fit.feat_id[stones[i]], fit.feat_x[stones[i]], fit.feat_y[stones[i]], fit.feat_ch[stones[i]]]);
    }
    checked += 1;
  }
  assert.ok(checked > 0);
});
