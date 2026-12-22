import test from 'node:test';
import assert from 'node:assert/strict';
import {
  seedpack_new, realm_pack, manifest_pack, roam_pack, stones_pack, SEED_PACK_OK, SEED_PACK_ERR_SHAPE, SEED_PACK_ERR_COUNT,
  SEED_PACK_ERR_RANGE,
} from './seed-pack.mjs';
import { pack_new, pack_open, pack_table, PACK_OK } from '../store/pack.mjs';
import { STONES_MAX } from '../data/stones.mjs';
import { PACK_REALM, PACK_MANIFEST, PACK_ROAM, PACK_STONES } from '../data/pack-file.mjs';
import {
  REALM_T_HEAD, REALM_T_BLOCKS, REALM_T_START, REALM_T_REACH_AT, REALM_T_REACH, REALM_T_NAMED_AT, REALM_T_NAMED, REALM_T_COLOURS,
  REALM_COLOURS, MANIFEST_T_HAS, MANIFEST_T_SIDES, MANIFEST_T_WAYS, MANIFEST_T_LOIKA_AT, MANIFEST_T_LOIKA, ROAM_T_HEAD, ROAM_T_EDGE,
  ROAM_T_CREATURES, STONES_T_HAS, STONES_T_BY, STONES_T_FIRST, STONES_T_ID, STONES_T_CH, STONES_T_SIDES,
} from '../data/seed-file.mjs';

const CELLS = 320;
const zeros = (count) => new Array(count).fill(0);

// The packed bytes of a pass, opened as the game's reader opens them.
function opened(packer, family) {
  const pack = pack_new();
  assert.equal(pack_open(Uint8Array.from(packer.out.subarray(0, packer.size)), family, pack), PACK_OK);
  return pack;
}

function realm_rec() {
  const colours = { bark: 12, mist: 5, yellow: 42 };
  REALM_COLOURS.forEach((name, index) => { colours[name] = index + 1; });
  return {
    seed: 9, land: zeros(CELLS), pass: zeros(CELLS).fill(1), island: zeros(CELLS), water: zeros(CELLS), blocks: zeros(CELLS * 16).fill(3),
    fade: zeros(48), start_places: [196, 72], reach: { 196: [196, 180], 72: [72, 56, 88] }, named: { 196: [196], 72: [72, 56] }, colours,
  };
}

test('a realm goes there and back: each list by start, the colours in the file\'s order', () => {
  const packer = seedpack_new();
  assert.equal(realm_pack(packer, realm_rec()), SEED_PACK_OK);
  const pack = opened(packer, PACK_REALM);
  assert.deepEqual([...pack_table(pack, REALM_T_HEAD)], [9]);
  assert.equal(pack_table(pack, REALM_T_BLOCKS).length, CELLS * 16);
  assert.deepEqual([...pack_table(pack, REALM_T_START)], [196, 72]);
  assert.deepEqual([...pack_table(pack, REALM_T_REACH_AT)], [0, 2, 5]);
  assert.deepEqual([...pack_table(pack, REALM_T_REACH)], [196, 180, 72, 56, 88]);
  assert.deepEqual([...pack_table(pack, REALM_T_NAMED_AT)], [0, 1, 3]);
  assert.deepEqual([...pack_table(pack, REALM_T_NAMED)], [196, 72, 56]);
  assert.deepEqual([...pack_table(pack, REALM_T_COLOURS)], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
});

test('a realm is refused with its field: a short list, too many starts, a number too wide', () => {
  const packer = seedpack_new();
  const short = realm_rec();
  short.land = zeros(CELLS - 1);
  assert.equal(realm_pack(packer, short), SEED_PACK_ERR_SHAPE);
  assert.equal(packer.field, 'land');
  const many = realm_rec();
  many.start_places = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  assert.equal(realm_pack(packer, many), SEED_PACK_ERR_COUNT);
  assert.equal(packer.field, 'start_places');
  const wide = realm_rec();
  wide.fade[3] = 256;
  assert.equal(realm_pack(packer, wide), SEED_PACK_ERR_RANGE);
  assert.equal(packer.field, 'fade');
  const long = realm_rec();
  long.reach[196] = zeros(26);
  assert.equal(realm_pack(packer, long), SEED_PACK_ERR_COUNT);
  assert.equal(packer.field, 'reach');
});

function manifest_rec() {
  return {
    seed: 9,
    places: {
      'g7-32-40': { cell: 0, loika: [], ways: [], sides: [1, 6, 1, 0] },
      'g7-34-40': { cell: 2, loika: [5, 7], ways: [1, 0, 1], sides: [1, 0, 0, 0] },
      'g7-35-40': { cell: 3, loika: [276], ways: [0, 1], sides: [0, 0, 0, 0] },
    },
  };
}

test('a manifest is by cell: no id, a way a bit, the Loikas by where each cell\'s begin', () => {
  const packer = seedpack_new();
  assert.equal(manifest_pack(packer, manifest_rec()), SEED_PACK_OK);
  const pack = opened(packer, PACK_MANIFEST);
  assert.deepEqual([...pack_table(pack, MANIFEST_T_HAS).subarray(0, 5)], [1, 0, 1, 1, 0]);
  assert.deepEqual([...pack_table(pack, MANIFEST_T_SIDES).subarray(0, 12)], [1, 6, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0]);
  assert.deepEqual([...pack_table(pack, MANIFEST_T_WAYS).subarray(0, 4)], [0, 0, 5, 2]);
  const at = pack_table(pack, MANIFEST_T_LOIKA_AT);
  assert.equal(at.length, CELLS + 1);
  assert.deepEqual([...at.subarray(0, 5)], [0, 0, 0, 2, 3]);
  assert.deepEqual([...pack_table(pack, MANIFEST_T_LOIKA)], [5, 7, 276]);
});

test('a manifest is refused: a place with no sides, two on a cell, too many ways, a way that is not 0 or 1', () => {
  const packer = seedpack_new();
  const none = manifest_rec();
  delete none.places['g7-32-40'].sides;
  assert.equal(manifest_pack(packer, none), SEED_PACK_ERR_SHAPE);
  assert.equal(packer.field, 'sides');
  const twice = manifest_rec();
  twice.places.again = { cell: 2, loika: [], ways: [], sides: [0, 0, 0, 0] };
  assert.equal(manifest_pack(packer, twice), SEED_PACK_ERR_SHAPE);
  assert.equal(packer.field, 'cell');
  const ways = manifest_rec();
  ways.places['g7-34-40'].ways = zeros(17);
  assert.equal(manifest_pack(packer, ways), SEED_PACK_ERR_COUNT);
  assert.equal(packer.field, 'ways');
  const bit = manifest_rec();
  bit.places['g7-34-40'].ways = [2];
  assert.equal(manifest_pack(packer, bit), SEED_PACK_ERR_RANGE);
  assert.equal(packer.field, 'ways');
});

test('a roam: the seed and the gate, the edges, the creatures in one table', () => {
  const packer = seedpack_new();
  const rec = { seed: 9, gate: 194, edge: zeros(640).fill(1), cr: [[1, 0, 10, 0, 89, 0, 0], [872, 2, 15, 1, 99, 0, 0]] };
  assert.equal(roam_pack(packer, rec), SEED_PACK_OK);
  const pack = opened(packer, PACK_ROAM);
  assert.deepEqual([...pack_table(pack, ROAM_T_HEAD)], [9, 194]);
  assert.equal(pack_table(pack, ROAM_T_EDGE).length, 640);
  assert.deepEqual([...pack_table(pack, ROAM_T_CREATURES)], [1, 0, 10, 0, 89, 0, 0, 872, 2, 15, 1, 99, 0, 0]);
  rec.cr[1] = [1, 2, 3];
  assert.equal(roam_pack(packer, rec), SEED_PACK_ERR_SHAPE);
  assert.equal(packer.field, 'cr');
});

function stones_rec() {
  return {
    seed: 9,
    cells: [
      {
        cell: 1, w: 24, h: 28, sides: [1, 6, 6, 0], by: [0, 1, 0, 1, 0, 1, 0, 1, 2, 3, 2, 3, 2, 3, 2, 3],
        fits: [[[0, 23, 27, 0], [1, 4, 14, 2]], [[0, 5, 5, 0]]],
      },
      { cell: 7, w: 24, h: 28, sides: [1, 0, 0, 0], by: [], fits: [[[0, 10, 11, 0]]] },
    ],
  };
}

test('stones: the lists of the record, a fit\'s first stone by cell, a cell with no entry all 0', () => {
  const packer = seedpack_new();
  assert.equal(stones_pack(packer, stones_rec()), SEED_PACK_OK);
  const pack = opened(packer, PACK_STONES);
  assert.deepEqual([...pack_table(pack, STONES_T_HAS).subarray(0, 8)], [0, 1, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual([...pack_table(pack, STONES_T_SIDES).subarray(4, 8)], [1, 6, 6, 0]);
  assert.deepEqual([...pack_table(pack, STONES_T_BY).subarray(16, 32)], stones_rec().cells[0].by);
  assert.deepEqual([...pack_table(pack, STONES_T_BY).subarray(7 * 16, 8 * 16)], zeros(16));
  const first = pack_table(pack, STONES_T_FIRST);
  assert.deepEqual([...first.subarray(17, 20)], [0, 2, 3]);
  assert.equal(first[17 + 16], 3);
  assert.equal(first[0], 0);
  assert.deepEqual([...first.subarray(7 * 17, 7 * 17 + 3)], [3, 4, 4]);
  assert.deepEqual([...pack_table(pack, STONES_T_ID)], [0, 1, 0, 0]);
  assert.deepEqual([...pack_table(pack, STONES_T_CH)], [0, 2, 0, 0]);
});

test('stones are refused: more than the game holds, a stone that is not four numbers, a cell twice', () => {
  const packer = seedpack_new();
  const full = stones_rec();
  full.cells[1].fits = [new Array(STONES_MAX + 1).fill([0, 1, 1, 0])];
  assert.equal(stones_pack(packer, full), SEED_PACK_ERR_COUNT);
  assert.equal(packer.field, 'fits');
  const odd = stones_rec();
  odd.cells[0].fits[0][0] = [0, 1, 1];
  assert.equal(stones_pack(packer, odd), SEED_PACK_ERR_SHAPE);
  assert.equal(packer.field, 'fits');
  const twice = stones_rec();
  twice.cells[1].cell = 1;
  assert.equal(stones_pack(packer, twice), SEED_PACK_ERR_SHAPE);
  assert.equal(packer.field, 'cell');
  const wide = stones_rec();
  wide.cells[0].fits[0][0][1] = 256;
  assert.equal(stones_pack(packer, wide), SEED_PACK_ERR_RANGE);
  assert.equal(packer.field, 'x');
});
