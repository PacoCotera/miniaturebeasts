import test from 'node:test';
import assert from 'node:assert/strict';
import {
  placepack_new, place_pack, PLACE_PACK_OK, PLACE_PACK_ERR_SHAPE, PLACE_PACK_ERR_COUNT, PLACE_PACK_ERR_RANGE, PLACE_PACK_ERR_WORD, PLACE_PACK_ERR_KEY,
} from './place-pack.mjs';
import { PLACE_MAGIC, PLACE_FORMAT, PLACE_HEADER, PLACE_SIDE_N, PLACE_SIDE_S, PLACE_SIDE_W, PLACE_SIDE_E } from '../data/place-file.mjs';
import { FEAT_BUSH, FEAT_MAX } from '../data/walk.mjs';
import { FEAT_SLAB, UNDER_POD, UNDER_MAT, GROUND_ROCK, GROUND_MEADOW } from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, FEAT_BURROW } from '../data/pieces.mjs';

const N = 24 * 28;
const M = 27 * 31;
const u16 = (bytes, at) => bytes[at] + bytes[at + 1] * 256;
const u32 = (bytes, at) => u16(bytes, at) + u16(bytes, at + 2) * 65536;
const i16 = (bytes, at) => (u16(bytes, at) << 16) >> 16;

// A place made by hand, as the baker's records hold it: nothing is read from a file.
function place_make() {
  const layer = (k) => Array.from({ length: N }, (_, i) => (i * (k + 3) + k) % 7);
  const grid = {
    w: 24, h: 28, name: 'rock', mainComp: 2, compOfSide: { N: 1, S: 3 }, spawnPt: { x: 5, y: 9 },
    tiles: layer(0), reach: layer(1), clear: layer(2), shelter: layer(3), press: layer(4), steep: layer(5), rimSteps: layer(6), compId: layer(7), raised: layer(8),
    openings: [{ side: 'S', from: 1, to: 24 }, { side: 'E', from: 3, to: 7 }, { side: 'N', from: 2, to: 4 }, { side: 'W', from: 9, to: 11 }],
    feats: [
      { id: 'k0', kind: 'k', x: 14, y: 9, ch: 3 }, { id: 'u0', kind: 'u', x: 5, y: 2, full: true, hollow: 0 }, { id: 's0', kind: 's', x: 8, y: 25, under: 'pod' },
      { id: 'b3', kind: 'b', x: 13, y: 15 }, { id: 'g', kind: 'g', x: 1, y: 1 }, { id: 's1', kind: 's', x: 2, y: 3, under: 'mat' }, { id: 'u1', kind: 'u', x: 6, y: 6, full: false },
    ],
    strikes: [{ id: 'm1', x: 7, y: 21, age: 2, glass: true }],
    findSlots: [{ x: 13, y: 10, kinds: ['pod'], chance: 1 }, { x: 4, y: 5, kinds: ['pearl', 'dew'], chance: 0.5 }],
    podSlots: [{ x: 21, y: 4, on: true, forced: false, herd: 1 }],
    spawns: [{ x: 3, y: 21, w: 4, h: 3, species: ['loika'], count: 0 }, { x: 17, y: 2, w: 6, h: 4, species: ['untuva'], count: 1 }],
    fits: { by: [0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1], list: [{ feats: [{ id: 'b0', kind: 'b', x: 1, y: 2 }], strikes: [], findSlots: [], podSlots: [] }] },
  };
  const ground = [0, 1].map((l) => ({ tiles: Array.from({ length: M }, (_, i) => (i % 5 === 0 ? 65535 : (i + l) % 300)) }));
  const place = {
    w: 26, h: 30, ground, terrain: Array.from({ length: 26 * 30 }, (_, at) => at % 9),
    decals: [{ kind: 145, x: -96, y: 5, sortY: 5 }, { kind: 7, x: 1163, y: -3, sortY: -3 }],
    props: [{ kind: 37, x: 1326, y: 3, sortY: 3 }, { kind: 2, x: -96, y: 1583, sortY: 1583 }, { kind: 40, x: 5, y: 6, sortY: 9 }],
    canopy: [{ kind: 3, x: 40, y: -20 }],
  };
  return { place, grid };
}

function packed() {
  const p = placepack_new();
  const { place, grid } = place_make();
  assert.equal(place_pack(p, place, grid, 217, 4000000001), PLACE_PACK_OK);
  return { p, bytes: p.out.subarray(0, p.size), place, grid };
}

test('the header names the record: magic, format, cell, seed, length and the shape', () => {
  const { bytes } = packed();
  assert.deepEqual(Array.from(bytes.subarray(0, 4)), PLACE_MAGIC);
  assert.equal(u16(bytes, 4), PLACE_FORMAT);
  assert.equal(u16(bytes, 6), 217);
  assert.equal(u32(bytes, 8), 4000000001);
  assert.equal(u32(bytes, 12), bytes.length);
  assert.equal(bytes.length % 4, 0);
  assert.deepEqual(Array.from(bytes.subarray(16, 24)), [24, 28, 1, 2, GROUND_ROCK, 5, 9, 2]);
  assert.deepEqual(Array.from(bytes.subarray(24, 28)), [1, 3, 2, 2], 'the sides with no ground take the main ground');
  assert.deepEqual([u16(bytes, 28), u16(bytes, 30), u16(bytes, 32), bytes[34], bytes[35]], [2, 3, 1, 4, 2]);
  assert.deepEqual(Array.from(bytes.subarray(36, 52)), [0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1]);
  assert.equal(u32(bytes, 52), PLACE_HEADER);
  for (let at = 52; at < 80; at += 4) assert.equal(u32(bytes, at) % 4, 0, 'every section starts on a multiple of 4');
});

test('the nine layers are one byte a tile in the order of the format, the ground two bytes a point with 65535 for none', () => {
  const { bytes, grid, place } = packed();
  const names = ['tiles', 'reach', 'clear', 'shelter', 'press', 'steep', 'rimSteps', 'compId', 'raised'];
  for (let k = 0; k < 9; k++) for (const i of [0, 1, 333, N - 1]) assert.equal(bytes[u32(bytes, 52) + k * N + i], grid[names[k]][i], names[k]);
  const at = u32(bytes, 56);
  for (let l = 0; l < 2; l++) for (const i of [0, 1, 5, M - 1]) assert.equal(u16(bytes, at + (l * M + i) * 2), place.ground[l].tiles[i]);
  assert.equal(u16(bytes, at), 65535);
});

test('a list is a field at a time and a number may be negative', () => {
  const { bytes } = packed();
  const decal = u32(bytes, 60);
  assert.deepEqual([i16(bytes, decal), i16(bytes, decal + 2), i16(bytes, decal + 4), i16(bytes, decal + 6)], [-96, 1163, 5, -3]);
  assert.deepEqual([bytes[decal + 8], bytes[decal + 9]], [145, 7]);
  const prop = u32(bytes, 64);
  assert.deepEqual([0, 1, 2].map((i) => i16(bytes, prop + i * 2)), [1326, -96, 5]);
  assert.deepEqual([0, 1, 2].map((i) => i16(bytes, prop + 6 + i * 2)), [3, 1583, 6]);
  assert.deepEqual([0, 1, 2].map((i) => i16(bytes, prop + 12 + i * 2)), [3, 1583, 9], 'sort is its own number');
  assert.deepEqual([0, 1, 2].map((i) => bytes[prop + 18 + i]), [37, 2, 40]);
  const crown = u32(bytes, 68);
  assert.deepEqual([i16(bytes, crown), i16(bytes, crown + 2), bytes[crown + 4]], [40, -20, 3]);
});

test('an opening has a side number, the sides in the order N S W E', () => {
  const { bytes } = packed();
  const open = u32(bytes, 72);
  assert.deepEqual(Array.from(bytes.subarray(open, open + 12)), [PLACE_SIDE_S, PLACE_SIDE_E, PLACE_SIDE_N, PLACE_SIDE_W, 1, 3, 2, 9, 24, 7, 4, 11]);
});

test('the spawn areas follow the openings, a field at a time, the kind the species\' number, and the fits start after their padding', () => {
  const { bytes } = packed();
  const open = u32(bytes, 72);
  const area = open + 12;
  assert.deepEqual(Array.from(bytes.subarray(area, area + 10)), [3, 17, 21, 2, 4, 6, 3, 4, 0, 2], 'x, y, w, h, then the kind of loika (0) and untuva (2)');
  assert.equal(u32(bytes, 76), area + 12 + 84, '10 bytes padded to 12, then the 84 bytes of bare tiles, before the fits');
});

test('a place with no area has no section, and four areas take 20 bytes with no padding', () => {
  const p = placepack_new();
  const none = place_make();
  none.grid.spawns = [];
  assert.equal(place_pack(p, none.place, none.grid, 1, 1), PLACE_PACK_OK);
  assert.equal(p.out[35], 0);
  assert.equal(u32(p.out, 76), u32(p.out, 72) + 12 + 84, 'the bare tiles then the fits follow the openings');
  const four = place_make();
  four.grid.spawns = ['loika', 'tuikis', 'untuva', 'hiljan'].map((s, i) => ({ x: i, y: 10 + i, w: 4, h: 3, species: [s], count: 0 }));
  assert.equal(place_pack(p, four.place, four.grid, 1, 1), PLACE_PACK_OK);
  assert.equal(p.out[35], 4);
  assert.equal(u32(p.out, 76), u32(p.out, 72) + 12 + 20 + 84);
  assert.deepEqual(Array.from(p.out.subarray(u32(p.out, 72) + 12 + 16, u32(p.out, 72) + 12 + 20)), [0, 1, 2, 3]);
});

test('a fit is laid bushes and slabs first, then stones, cups and the cave, then the strike marks', () => {
  const { bytes } = packed();
  const table = u32(bytes, 76);
  const at = u32(bytes, table);
  const feat_n = bytes[table + 4];
  assert.equal(feat_n, 8);
  assert.deepEqual([bytes[table + 5], bytes[table + 6], bytes[table + 7]], [2, 1, 0]);
  const col = (a) => Array.from(bytes.subarray(at + a * feat_n, at + (a + 1) * feat_n));
  assert.deepEqual(col(0), [FEAT_SLAB, FEAT_BUSH, FEAT_SLAB, FEAT_STONE, FEAT_CUP, FEAT_BURROW, FEAT_CUP, FEAT_MARK]);
  assert.deepEqual(col(1), [0, 3, 1, 0, 0, 0, 1, 1], 'the id is the number of b3');
  assert.deepEqual(col(2), [8, 13, 2, 14, 5, 1, 6, 7]);
  assert.deepEqual(col(4), [UNDER_POD, 0, UNDER_MAT, 0, 0, 0, 0, 0]);
  assert.deepEqual(col(5), [0, 0, 0, 3, 0, 0, 0, 0]);
  assert.deepEqual(col(6), [0, 0, 0, 0, 1, 0, 0, 0]);
  assert.deepEqual(col(8), [0, 0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(col(9), [0, 0, 0, 0, 0, 0, 0, 2]);
  const finds = at + 10 * feat_n;
  assert.deepEqual(Array.from(bytes.subarray(finds, finds + 6)), [13, 4, 10, 5, 0, 1], 'x, y, and 1 where the first kind is a pearl');
  const pods = finds + 6;
  assert.deepEqual(Array.from(bytes.subarray(pods, pods + 2)), [21, 4]);
  const second = u32(bytes, table + 8);
  assert.equal(second, pods + 2, 'the second fit follows the first');
  assert.deepEqual([bytes[table + 12], bytes[table + 13], bytes[table + 14]], [1, 0, 0]);
});

test('a ground name that is not one of the five is meadow, as store/level.mjs reads it today', () => {
  const p = placepack_new();
  for (const name of ['', 'meadow', 'Reed Bank']) {
    const { place, grid } = place_make();
    grid.name = name;
    assert.equal(place_pack(p, place, grid, 0, 1), PLACE_PACK_OK);
    assert.equal(p.out[20], GROUND_MEADOW, name);
  }
});

test('a record packs place after place: a smaller one after a larger one is the bytes it has alone, padding and all', () => {
  const used = placepack_new();
  const first = place_make();
  place_pack(used, first.place, first.grid, 1, 1);
  const second = place_make();
  second.place.decals = [];
  second.grid.feats = [];
  place_pack(used, second.place, second.grid, 2, 3);
  const alone = placepack_new();
  place_pack(alone, second.place, second.grid, 2, 3);
  assert.deepEqual(used.out.subarray(0, used.size), alone.out.subarray(0, alone.size));
});

test('a refused place leaves the record fit for the next', () => {
  const p = placepack_new();
  const bad = place_make();
  bad.grid.feats[3].tree = 'hollow';
  assert.equal(place_pack(p, bad.place, bad.grid, 1, 1), PLACE_PACK_ERR_KEY);
  const good = place_make();
  assert.equal(place_pack(p, good.place, good.grid, 1, 1), PLACE_PACK_OK);
  assert.equal(p.field, '');
});

// What the writer refuses: each case changes one thing of a good place and names the code and the field.
function refuses(change, code, field) {
  const p = placepack_new();
  const { place, grid } = place_make();
  change(place, grid);
  assert.equal(place_pack(p, place, grid, 3, 9), code, field);
  assert.equal(p.field, field);
  assert.equal(p.size, 0);
}

test('it refuses a shape that is not 24 x 28 with the apron of 1', () => {
  refuses((pl, g) => { g.w = 25; }, PLACE_PACK_ERR_SHAPE, 'grid.w');
  refuses((pl, g) => { g.h = 27; }, PLACE_PACK_ERR_SHAPE, 'grid.h');
  refuses((pl) => { pl.w = 24; }, PLACE_PACK_ERR_SHAPE, 'place.w');
  refuses((pl) => { pl.h = 32; }, PLACE_PACK_ERR_SHAPE, 'place.h');
  refuses((pl, g) => { g.reach = g.reach.slice(1); }, PLACE_PACK_ERR_SHAPE, 'grid.reach');
  refuses((pl) => { pl.ground[1].tiles.pop(); }, PLACE_PACK_ERR_SHAPE, 'place.ground[1].tiles');
  refuses((pl, g) => { delete g.fits; }, PLACE_PACK_ERR_SHAPE, 'grid.fits');
  refuses((pl, g) => { delete g.spawns; }, PLACE_PACK_ERR_SHAPE, 'grid.spawns');
  refuses((pl, g) => { g.fits.by.pop(); }, PLACE_PACK_ERR_SHAPE, 'grid.fits.by');
});

test('it refuses a count that does not fit its field, or a fit of more than FEAT_MAX pieces', () => {
  refuses((pl) => { pl.decals = Array.from({ length: 65536 }, () => ({ kind: 1, x: 0, y: 0 })); }, PLACE_PACK_ERR_COUNT, 'place.decals');
  refuses((pl) => { pl.ground = Array.from({ length: 256 }, () => ({ tiles: [] })); }, PLACE_PACK_ERR_COUNT, 'place.ground');
  refuses((pl, g) => { g.openings = Array.from({ length: 256 }, () => ({ side: 'N', from: 0, to: 0 })); }, PLACE_PACK_ERR_COUNT, 'grid.openings');
  refuses((pl, g) => { g.spawns = Array.from({ length: 5 }, () => ({ x: 0, y: 0, w: 4, h: 3, species: ['loika'] })); }, PLACE_PACK_ERR_COUNT, 'grid.spawns');
  refuses((pl, g) => { g.fits.list = Array.from({ length: 16 }, () => g.fits.list[0]); }, PLACE_PACK_ERR_COUNT, 'grid.fits.list');
  refuses((pl, g) => { g.findSlots = Array.from({ length: 256 }, () => ({ x: 0, y: 0, kinds: [] })); }, PLACE_PACK_ERR_COUNT, 'fit 0 findSlots');
  refuses((pl, g) => { g.feats = Array.from({ length: FEAT_MAX }, (_, i) => ({ id: 'b' + i, kind: 'b', x: 0, y: 0 })); }, PLACE_PACK_ERR_COUNT, 'fit 0 feats');
});

test('it refuses a number that does not fit its width, and never clips it', () => {
  refuses((pl, g) => { g.tiles[5] = 256; }, PLACE_PACK_ERR_RANGE, 'grid.tiles[5]');
  refuses((pl) => { pl.ground[0].tiles[7] = 65536; }, PLACE_PACK_ERR_RANGE, 'place.ground[0].tiles[7]');
  refuses((pl) => { pl.decals[1].kind = 256; }, PLACE_PACK_ERR_RANGE, 'place.decals[1].kind');
  refuses((pl) => { pl.props[2].x = 32768; }, PLACE_PACK_ERR_RANGE, 'place.props[2].x');
  refuses((pl) => { pl.props[0].sortY = -32769; }, PLACE_PACK_ERR_RANGE, 'place.props[0].sortY');
  refuses((pl) => { pl.canopy[0].y = 1.5; }, PLACE_PACK_ERR_RANGE, 'place.canopy[0].y');
  refuses((pl, g) => { g.feats[0].x = 256; }, PLACE_PACK_ERR_RANGE, 'fit 0 feats[0].x');
  refuses((pl, g) => { g.feats[3].id = 'b300'; }, PLACE_PACK_ERR_RANGE, 'fit 0 feats[3].id');
  refuses((pl, g) => { g.strikes[0].age = 256; }, PLACE_PACK_ERR_RANGE, 'fit 0 strikes[0].age');
  refuses((pl, g) => { g.openings[1].to = 300; }, PLACE_PACK_ERR_RANGE, 'grid.openings[1].to');
  refuses((pl, g) => { g.spawnPt.x = -1; }, PLACE_PACK_ERR_RANGE, 'grid.spawnPt.x');
  refuses((pl, g) => { g.fits.by[2] = 2; }, PLACE_PACK_ERR_RANGE, 'grid.fits.by[2]');
  refuses((pl, g) => { g.spawns[1].w = 256; }, PLACE_PACK_ERR_RANGE, 'grid.spawns[1].w');
  refuses((pl, g) => { g.spawns[0].x = -1; }, PLACE_PACK_ERR_RANGE, 'grid.spawns[0].x');
  refuses((pl, g) => { g.podSlots[0].y = 256; }, PLACE_PACK_ERR_RANGE, 'fit 0 podSlots[0].y');
  const p = placepack_new();
  const { place, grid } = place_make();
  assert.equal(place_pack(p, place, grid, 320 + 65536, 1), PLACE_PACK_ERR_RANGE);
  assert.equal(p.field, 'cell');
  assert.equal(place_pack(p, place, grid, 3, 2 ** 32), PLACE_PACK_ERR_RANGE);
  assert.equal(p.field, 'seed');
});

test('it refuses a kind letter, an under or a side that has no code', () => {
  refuses((pl, g) => { g.feats[0].kind = 'x'; }, PLACE_PACK_ERR_WORD, 'fit 0 feats[0].kind');
  refuses((pl, g) => { g.feats[2].under = 'gold'; }, PLACE_PACK_ERR_WORD, 'fit 0 feats[2].under');
  refuses((pl, g) => { g.openings[2].side = 'Q'; }, PLACE_PACK_ERR_WORD, 'grid.openings[2].side');
  refuses((pl, g) => { g.fits.list[0].feats[0].id = 7; }, PLACE_PACK_ERR_WORD, 'fit 1 feats[0].id');
  refuses((pl, g) => { g.spawns[1].species = ['dragon']; }, PLACE_PACK_ERR_WORD, 'grid.spawns[1].species');
  refuses((pl, g) => { g.spawns[0].species = ['loika', 'tuikis']; }, PLACE_PACK_ERR_WORD, 'grid.spawns[0].species');
});

test('it refuses a piece with a key the format has no field for, a hollow trunk\'s tree among them', () => {
  refuses((pl, g) => { g.feats[3].tree = 'hollow'; }, PLACE_PACK_ERR_KEY, 'fit 0 feats[3].tree');
  refuses((pl, g) => { g.fits.list[0].feats[0].ch = 1; }, PLACE_PACK_ERR_KEY, 'fit 1 feats[0].ch');
  refuses((pl, g) => { g.strikes[0].kind = 'q'; g.strikes[0].extra = 1; }, PLACE_PACK_ERR_KEY, 'fit 0 strikes[0].extra');
});

test('a tile is bare where the picture terrain one tile in is sand, path or earth: tile i is bit i & 7 of byte i >> 3', () => {
  const { bytes, place } = packed();
  const at = u32(bytes, 76) - 84;
  let bare = 0;
  for (let tile = 0; tile < N; tile++) {
    const terrain = place.terrain[(Math.floor(tile / 24) + 1) * 26 + (tile % 24) + 1];
    const want = terrain === 3 || terrain === 5 || terrain === 7 ? 1 : 0;
    assert.equal((bytes[at + (tile >> 3)] >> (tile & 7)) & 1, want, 'tile ' + tile);
    bare += want;
  }
  assert.ok(bare > 0 && bare < N);
});

test('a place with no terrain of the picture\'s size is refused as a shape', () => {
  const p = placepack_new();
  const { place, grid } = place_make();
  place.terrain = place.terrain.slice(1);
  assert.equal(place_pack(p, place, grid, 1, 1), PLACE_PACK_ERR_SHAPE);
  assert.equal(p.field, 'place.terrain');
});

test('the four side codes are the order N S W E', () => {
  assert.deepEqual([PLACE_SIDE_N, PLACE_SIDE_S, PLACE_SIDE_W, PLACE_SIDE_E], [0, 1, 2, 3]);
});
