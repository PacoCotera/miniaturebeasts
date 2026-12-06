// Unit tests of store/stones.mjs and the record of state/stones.mjs: a stones pack read into the record, the fit a set of shut sides picks,
// a file that is not whole; and, where the land folder is baked, seed 1's file against the place records (places/<cell>.bin) it was made from.
// Run: node --test src/store/stones.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { stones_load, STONES_OK, STONES_ERR_FORMAT, STONES_ERR_SIZE } from './stones.mjs';
import { stones_new, stones_fit_of, stones_first, stones_end } from '../state/stones.mjs';
import { stones_bytes } from './seed-hand.test.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { STONES_T_FIRST } from '../data/seed-file.mjs';
import { PACK_HEADER, PACK_ENTRY, PACK_E_AT } from '../data/pack-file.mjs';
import { SET_LAND_VERSION } from '../data/sets.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from './place.mjs';

const REC = {
  seed: 9, cells: [
    { cell: 5, w: 26, h: 30, sides: [0, 1, 0, 0], by: [0, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2], fits: [[[0, 4, 4, 0]], [[0, 4, 4, 0], [1, 9, 8, 2]], []] },
    { cell: 40, w: 26, h: 30, sides: [0, 0, 0, 0], by: [], fits: [[[3, 1, 2, 3]]] },
  ],
};

test('a file is read into the record: the cells, each fit\'s stones, the sides and the picks', () => {
  const s = stones_new();
  assert.equal(stones_load(s, stones_bytes(REC)), STONES_OK);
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
  assert.equal(s.count, 4);
});

test('a set of shut sides picks its fit; a pick the place has no fit for is the first', () => {
  const s = stones_new();
  stones_load(s, stones_bytes(REC));
  assert.equal(stones_fit_of(s, 5, 1), 1);
  assert.equal(stones_fit_of(s, 5, 15), 2);
  assert.equal(stones_fit_of(s, 5, 0), 0);
  assert.equal(stones_fit_of(s, 40, 7), 0);   // a place with one fit has no picks
  assert.equal(stones_fit_of(s, 5, 16), 0);
});

test('no file is no stones; a file that is not whole is an error code and changes nothing', () => {
  const s = stones_new();
  assert.equal(stones_load(s, null), STONES_OK);
  assert.equal(s.count, 0);
  const bytes = stones_bytes(REC);
  assert.equal(stones_load(s, bytes.subarray(0, bytes.length - 4)), STONES_ERR_FORMAT);
  assert.equal(stones_load(s, new Uint8Array(64)), STONES_ERR_FORMAT);
  assert.equal(s.count, 0);
  assert.equal(s.has[5], 0);
});

test('a table of another length, or a fit that starts past the last stone, is refused', () => {
  const short = stones_bytes({ seed: 9, cells: [] });
  const tables = new Uint16Array(short.buffer, short.byteOffset, short.length >> 1);
  const first_at = new Uint32Array(short.buffer, short.byteOffset + PACK_HEADER + PACK_ENTRY * STONES_T_FIRST + PACK_E_AT, 1)[0];
  tables[(first_at >> 1) + 3] = 1;   // cell 0's fit 3 starts at stone 1, and the file has none
  assert.equal(stones_load(stones_new(), short), STONES_ERR_SIZE);
});

const dir = new URL('../../baked/land/' + SET_LAND_VERSION + '/seeds/1/', import.meta.url).pathname;

test('seed 1\'s baked file holds the stones of its places, fit by fit', { skip: !existsSync(dir + 'stones.bin') }, () => {
  const s = stones_new();
  assert.equal(stones_load(s, new Uint8Array(readFileSync(dir + 'stones.bin'))), STONES_OK);
  const place = place_new();
  let checked = 0;
  for (let cell = 0; cell < MAP_CELLS && checked < 40; cell++) {
    if (s.has[cell] === 0) continue;
    assert.equal(place_view(new Uint8Array(readFileSync(dir + 'places/' + cell + '.bin')), place), PLACE_VIEW_OK);
    const fit = place.fit[0];
    const stones = [];
    for (let k = 0; k < fit.feat_n; k++) if (fit.feat_kind[k] === FEAT_STONE) stones.push(k);
    assert.equal(stones_end(s, cell, 0) - stones_first(s, cell, 0), stones.length);
    for (let i = 0; i < stones.length; i++) {
      const at = stones_first(s, cell, 0) + i;
      assert.deepEqual([s.id[at], s.x[at], s.y[at], s.ch[at]], [fit.feat_id[stones[i]], fit.feat_x[stones[i]], fit.feat_y[stones[i]], fit.feat_ch[stones[i]]]);
    }
    checked += 1;
  }
  assert.ok(checked > 0);
});
