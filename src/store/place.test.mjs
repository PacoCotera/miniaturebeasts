import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { placepack_new, place_pack, PLACE_PACK_OK } from '../land/place-pack.mjs';
import { place_json_bytes } from '../../tools/place-pack.mjs';
import { place_new, place_view, PLACE_VIEW_OK, PLACE_VIEW_ERR_FORMAT, PLACE_VIEW_ERR_SIZE, PLACE_VIEW_ERR_ALIGN } from './place.mjs';
import {
  PLACE_AT_FORMAT, PLACE_AT_BYTES, PLACE_AT_W, PLACE_AT_FIT_BY, PLACE_START_PROP, PLACE_START_FIT, PLACE_AT_AREA_N, PLACE_AT_OPEN_N, PLACE_SIDE_S, PLACE_SIDE_E, PLACE_FIT_ENTRY,
} from '../data/place-file.mjs';
import { place_hand, place_hand_piece, place_hand_find, place_hand_pod, place_hand_open, place_hand_fit } from './place-hand.test.mjs';
import { FEAT_BUSH, FEAT_MAX } from '../data/walk.mjs';
import { FEAT_SLAB, UNDER_POD, GROUND_WOOD } from '../data/hold.mjs';
import { FEAT_STONE, FEAT_CUP, FEAT_MARK, FEAT_BURROW, FEAT_CRACK, FEAT_HOLE, feat_is_cave } from '../data/pieces.mjs';

const N = 24 * 28;
const M = 27 * 31;

// A place made by hand, as the baker's records hold it. The bytes are made with the writer, as store/mapfile.test.mjs does with its own.
function place_make() {
  const layer = (k) => Array.from({ length: N }, (_, i) => (i * (k + 3) + k) % 7);
  const grid = {
    w: 24, h: 28, name: 'wood', mainComp: 2, compOfSide: { N: 1, S: 3 }, spawnPt: { x: 5, y: 9 },
    tiles: layer(0), reach: layer(1), clear: layer(2), shelter: layer(3), press: layer(4), steep: layer(5), rimSteps: layer(6), compId: layer(7), raised: layer(8),
    openings: [{ side: 'S', from: 1, to: 24 }, { side: 'E', from: 3, to: 7 }],
    feats: [
      { id: 'k0', kind: 'k', x: 14, y: 9, ch: 3 }, { id: 'u0', kind: 'u', x: 5, y: 2, full: true }, { id: 's0', kind: 's', x: 8, y: 25, under: 'pod' },
      { id: 'b3', kind: 'b', x: 13, y: 15 },
    ],
    strikes: [{ id: 'm1', x: 7, y: 21, age: 2, glass: true }],
    findSlots: [{ x: 13, y: 10, kinds: ['pod'], chance: 1 }, { x: 4, y: 5, kinds: ['pearl'], chance: 1 }],
    podSlots: [{ x: 21, y: 4, on: true, forced: false, herd: 1 }],
    spawns: [{ x: 11, y: 9, w: 4, h: 3, species: ['loika'], count: 0 }, { x: 0, y: 7, w: 6, h: 4, species: ['untuva'], count: 1 }],
    fits: { by: [0, 1, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1], list: [{ feats: [{ id: 'b0', kind: 'b', x: 1, y: 2 }], strikes: [], findSlots: [], podSlots: [] }] },
  };
  const place = {
    w: 26, h: 30, terrain: Array.from({ length: 26 * 30 }, (_, i) => i % 9),
    ground: [0, 1, 2].map((l) => ({ tiles: Array.from({ length: M }, (_, i) => (i % 5 === 0 ? 65535 : (i + l) % 300)) })),
    decals: [{ kind: 145, x: -96, y: 5, sortY: 5 }, { kind: 7, x: 1163, y: -3, sortY: -3 }],
    props: [{ kind: 37, x: 1326, y: 3, sortY: 3 }, { kind: 2, x: -96, y: 1583, sortY: 1583 }],
    canopy: [{ kind: 3, x: 40, y: -20 }],
  };
  return { place, grid };
}

// The place's bytes in a buffer of their own, which starts where a fetched file does.
function bytes_make(change) {
  const p = placepack_new();
  const { place, grid } = place_make();
  if (change) change(place, grid);
  assert.equal(place_pack(p, place, grid, 217, 4000000001), PLACE_PACK_OK);
  return { bytes: Uint8Array.from(p.out.subarray(0, p.size)), place, grid };
}

const list = (a) => Array.from(a);

test('the burrow, the crack and the hole of the cave are three kinds that round-trip, and all three are cave pieces', () => {
  const { bytes } = bytes_make((pl, g) => {
    g.feats.push({ id: 'n0', kind: 'n', x: 3, y: 4 }, { id: 'g', kind: 'g', x: 11, y: 1 }, { id: 'd', kind: 'd', x: 15, y: 13 });
  });
  const out = place_new();
  assert.equal(place_view(bytes, out), PLACE_VIEW_OK);
  const f = out.fit[0];
  assert.deepEqual(list(f.feat_kind).slice(4, 7), [FEAT_HOLE, FEAT_BURROW, FEAT_CRACK]);
  assert.deepEqual([list(f.feat_x).slice(4, 7), list(f.feat_y).slice(4, 7)], [[3, 11, 15], [4, 1, 13]]);
  assert.deepEqual(list(f.feat_kind).map(feat_is_cave), [0, 0, 0, 0, 1, 1, 1, 0].map(Boolean));
  assert.equal(feat_is_cave(FEAT_STONE), false);
});

test('a place packed and viewed is equal in every field', () => {
  const { bytes, place, grid } = bytes_make();
  const out = place_new();
  assert.equal(place_view(bytes, out), PLACE_VIEW_OK);
  assert.equal(out.ok, 1);
  assert.deepEqual([out.cell, out.seed, out.bytes, out.width, out.height, out.apron], [217, 4000000001, bytes.length, 24, 28, 1]);
  assert.deepEqual([out.layer_n, out.ground, out.spawn_x, out.spawn_y, out.fit_n], [3, GROUND_WOOD, 5, 9, 2]);
  assert.deepEqual(list(out.comp_side), [1, 3, 2, 2]);
  assert.deepEqual(list(out.fit_by), grid.fits.by);
  const layers = { tiles: 'tiles', reach: 'reach', clear: 'clear', shelter: 'shelter', press: 'press', steep: 'steep', rim: 'rimSteps', comp: 'compId', raised: 'raised' };
  for (const k in layers) assert.deepEqual(list(out[k]), grid[layers[k]], k);
  for (let l = 0; l < 3; l++) assert.deepEqual(list(out.layer.subarray(l * M, (l + 1) * M)), place.ground[l].tiles, 'ground layer ' + l);
  assert.equal(out.layer.length, 3 * M);
  assert.deepEqual([out.decal_n, out.prop_n, out.crown_n, out.open_n], [2, 2, 1, 2]);
  assert.deepEqual(list(out.decal_x), [-96, 1163]);
  assert.deepEqual(list(out.decal_y), [5, -3]);
  assert.deepEqual(list(out.decal_kind), [145, 7]);
  assert.deepEqual(list(out.prop_x), [1326, -96]);
  assert.deepEqual(list(out.prop_y), [3, 1583]);
  assert.deepEqual(list(out.prop_sort), [3, 1583]);
  assert.deepEqual(list(out.prop_kind), [37, 2]);
  assert.deepEqual([list(out.crown_x), list(out.crown_y), list(out.crown_kind)], [[40], [-20], [3]]);
  assert.deepEqual([list(out.open_side), list(out.open_from), list(out.open_to)], [[PLACE_SIDE_S, PLACE_SIDE_E], [1, 3], [24, 7]]);
});

// The areas of a place made with `spawns`, viewed: the count and the five arrays.
function areas_of(spawns) {
  const { bytes } = bytes_make((pl, g) => { g.spawns = spawns; });
  const out = place_new();
  assert.equal(place_view(bytes, out), PLACE_VIEW_OK);
  return out;
}

test('a place with 0, 1 and 4 spawn areas is viewed equal to what was packed, the kind a species number', () => {
  const none = areas_of([]);
  assert.deepEqual([none.area_n, none.area_x.length, none.area_kind.length], [0, 0, 0]);
  const one = areas_of([{ x: 3, y: 0, w: 4, h: 3, species: ['tuikis'], count: 0 }]);
  assert.deepEqual([one.area_n, list(one.area_x), list(one.area_y), list(one.area_w), list(one.area_h), list(one.area_kind)], [1, [3], [0], [4], [3], [1]]);
  const names = ['loika', 'tuikis', 'untuva', 'hiljan'];
  const four = areas_of(names.map((s, i) => ({ x: 20 - i, y: 5 * i, w: 6, h: 4, species: [s], count: 0 })));
  assert.deepEqual([four.area_n, list(four.area_x), list(four.area_y), list(four.area_w), list(four.area_h), list(four.area_kind)],
    [4, [20, 19, 18, 17], [0, 5, 10, 15], [6, 6, 6, 6], [4, 4, 4, 4], [0, 1, 2, 3]]);
  assert.deepEqual([four.fit[0].feat_n, four.fit[1].feat_n, four.open_n], [5, 1, 2], 'the sections after the areas are where they were');
});

test('the areas look into the bytes, and the player start keeps its own names', () => {
  const { bytes } = bytes_make();
  const out = place_new();
  place_view(bytes, out);
  assert.deepEqual([out.area_n, list(out.area_x), list(out.area_y), list(out.area_w), list(out.area_h), list(out.area_kind)], [2, [11, 0], [9, 7], [4, 6], [3, 4], [0, 2]]);
  for (const k of ['area_x', 'area_y', 'area_w', 'area_h', 'area_kind']) assert.equal(out[k].buffer, bytes.buffer, k);
  assert.deepEqual([out.spawn_x, out.spawn_y], [5, 9]);
});

test('a section that does not meet its count is refused as a size, and a count over four as a format', () => {
  refuses((b) => { b[PLACE_AT_AREA_N] = 4; return b; }, PLACE_VIEW_ERR_SIZE);
  refuses((b) => { b[PLACE_AT_AREA_N] = 0; return b; }, PLACE_VIEW_ERR_SIZE);
  refuses((b) => { b[PLACE_AT_AREA_N] = 5; return b; }, PLACE_VIEW_ERR_FORMAT);
  refuses((b) => { b[PLACE_AT_OPEN_N] = 5; return b; }, PLACE_VIEW_ERR_SIZE);
});

test('the bare tiles are a view of the record\'s own 84 bytes after the spawn areas', () => {
  const { bytes } = bytes_make();
  const out = place_new();
  place_view(bytes, out);
  assert.equal(out.bare.length, 84);
  assert.equal(out.bare.buffer, bytes.buffer);
  for (let i = 0; i < 672; i++) {
    const terrain = (Math.floor(i / 24) + 1) * 26 + (i % 24) + 1;
    assert.equal((out.bare[i >> 3] >> (i & 7)) & 1, [3, 5, 7].includes(terrain % 9) ? 1 : 0, 'tile ' + i);
  }
});

test('a fit is its fifteen arrays, the pieces in the level\'s order', () => {
  const { bytes } = bytes_make();
  const out = place_new();
  place_view(bytes, out);
  const f = out.fit[0];
  assert.deepEqual([f.feat_n, f.find_n, f.pod_n], [5, 2, 1]);
  assert.deepEqual(list(f.feat_kind), [FEAT_SLAB, FEAT_BUSH, FEAT_STONE, FEAT_CUP, FEAT_MARK]);
  assert.deepEqual(list(f.feat_id), [0, 3, 0, 0, 1]);
  assert.deepEqual(list(f.feat_x), [8, 13, 14, 5, 7]);
  assert.deepEqual(list(f.feat_y), [25, 15, 9, 2, 21]);
  assert.deepEqual(list(f.feat_under), [UNDER_POD, 0, 0, 0, 0]);
  assert.deepEqual(list(f.feat_ch), [0, 0, 3, 0, 0]);
  assert.deepEqual(list(f.feat_full), [0, 0, 0, 1, 0]);
  assert.deepEqual(list(f.feat_hollow), [0, 0, 0, 0, 0]);
  assert.deepEqual(list(f.feat_glass), [0, 0, 0, 0, 1]);
  assert.deepEqual(list(f.feat_age), [0, 0, 0, 0, 2]);
  assert.deepEqual([list(f.find_x), list(f.find_y), list(f.find_pearl)], [[13, 4], [10, 5], [0, 1]]);
  assert.deepEqual([list(f.pod_x), list(f.pod_y)], [[21], [4]]);
  const g = out.fit[1];
  assert.deepEqual([g.feat_n, g.find_n, g.pod_n], [1, 0, 0]);
  assert.deepEqual([list(g.feat_kind), list(g.feat_x), list(g.feat_y)], [[FEAT_BUSH], [1], [2]]);
  assert.equal(g.find_x.length, 0);
});

test('nothing is copied: every array looks into the bytes, and a byte changed there is changed in the view', () => {
  const { bytes } = bytes_make();
  const out = place_new();
  place_view(bytes, out);
  for (const k of ['tiles', 'rim', 'layer', 'decal_x', 'prop_sort', 'open_to', 'comp_side', 'fit_by']) assert.equal(out[k].buffer, bytes.buffer, k);
  assert.equal(out.fit[0].feat_x.buffer, bytes.buffer);
  bytes[out.tiles.byteOffset - bytes.byteOffset + 7] = 99;
  assert.equal(out.tiles[7], 99);
});

test('the record is filled again by the next place', () => {
  const out = place_new();
  place_view(bytes_make().bytes, out);
  const other = bytes_make((pl, g) => { pl.decals = []; pl.canopy = []; g.fits.list = []; g.fits.by.fill(0); });
  assert.equal(place_view(other.bytes, out), PLACE_VIEW_OK);
  assert.deepEqual([out.decal_n, out.crown_n, out.fit_n, out.decal_x.length], [0, 0, 1, 0]);
});

// What the reader refuses: each case changes the bytes of a good place, and out holds no place.
function refuses(change, code) {
  const { bytes } = bytes_make();
  const out = place_new();
  const given = change(bytes);
  assert.equal(place_view(given, out), code);
  assert.equal(out.ok, 0);
}

test('a wrong magic, format 1 or another shape is not a place of this format', () => {
  refuses((b) => { b[0] = 0x4a; return b; }, PLACE_VIEW_ERR_FORMAT);
  refuses((b) => { b[PLACE_AT_FORMAT] = 1; return b; }, PLACE_VIEW_ERR_FORMAT);
  refuses((b) => { b[PLACE_AT_FORMAT] = 2; return b; }, PLACE_VIEW_ERR_FORMAT);   // a baked place of format 2 (one kind for the cave) is not read
  refuses((b) => { b[PLACE_AT_FORMAT] = 0; b[PLACE_AT_FORMAT + 1] = 2; return b; }, PLACE_VIEW_ERR_FORMAT);
  refuses((b) => { b[PLACE_AT_W] = 26; return b; }, PLACE_VIEW_ERR_FORMAT);
  refuses((b) => { b[PLACE_AT_FIT_BY + 3] = 2; return b; }, PLACE_VIEW_ERR_FORMAT);
  refuses((b) => { b[23] = 17; return b; }, PLACE_VIEW_ERR_FORMAT);
  refuses((b) => { b[20] = 5; return b; }, PLACE_VIEW_ERR_FORMAT);
  refuses((b) => new TextEncoder().encode('{"format":1,"id":"g7-32-40","seed":1,"cell":0,"origin":{"x":1,"y":2},"place":{},"grid":{}}'), PLACE_VIEW_ERR_FORMAT);   // a JSON place of format 1
});

test('a short file, a wrong length or a section that runs past the end is refused as a size', () => {
  refuses(() => null, PLACE_VIEW_ERR_SIZE);
  refuses((b) => b.subarray(0, 40), PLACE_VIEW_ERR_SIZE);
  refuses((b) => Uint8Array.from(b.subarray(0, b.length - 4)), PLACE_VIEW_ERR_SIZE);
  refuses((b) => { b[PLACE_AT_BYTES] += 4; return b; }, PLACE_VIEW_ERR_SIZE);
  refuses((b) => { b[PLACE_START_PROP + 2] = 0xff; return b; }, PLACE_VIEW_ERR_SIZE);
  refuses((b) => { b[PLACE_START_PROP] += 2; return b; }, PLACE_VIEW_ERR_SIZE);
  refuses((b) => { b[PLACE_START_FIT + 1] = 0xff; return b; }, PLACE_VIEW_ERR_SIZE);
});

test('a fit whose lists run past the end, or back into the table, is refused as a size', () => {
  const fit_at = (b) => b[PLACE_START_FIT] + b[PLACE_START_FIT + 1] * 256;
  refuses((b) => { b[fit_at(b) + PLACE_FIT_ENTRY + 3] = 0x7f; return b; }, PLACE_VIEW_ERR_SIZE);
  refuses((b) => { b[fit_at(b)] = 4; return b; }, PLACE_VIEW_ERR_SIZE);
  refuses((b) => { b[fit_at(b) + 4] = 255; return b; }, PLACE_VIEW_ERR_SIZE);
});

test('bytes that start off a multiple of 4 in their buffer are refused', () => {
  const { bytes } = bytes_make();
  const buffer = new ArrayBuffer(bytes.length + 8);
  for (const start of [1, 2, 3, 6]) {
    const shifted = new Uint8Array(buffer, start, bytes.length);
    shifted.set(bytes);
    const out = place_new();
    assert.equal(place_view(shifted, out), PLACE_VIEW_ERR_ALIGN, 'start ' + start);
    assert.equal(out.ok, 0);
  }
  const aligned = new Uint8Array(buffer, 4, bytes.length);
  aligned.set(bytes);
  assert.equal(place_view(aligned, place_new()), PLACE_VIEW_OK, 'a start that is a multiple of 4 inside a larger buffer');
});

test('the format number is read through a 2-byte array, so a record of another byte order is refused', () => {
  const { bytes } = bytes_make();
  const swapped = Uint8Array.from(bytes);
  swapped[PLACE_AT_FORMAT] = 0;
  swapped[PLACE_AT_FORMAT + 1] = 2;
  assert.equal(place_view(swapped, place_new()), PLACE_VIEW_ERR_FORMAT);
});

test('a hand place has every field place_new() names and no other, and so has each of its fits', () => {
  const p = place_hand(5, 4);
  const made = place_new();
  assert.deepEqual(Object.keys(p).sort(), Object.keys(made).sort());
  assert.deepEqual(Object.keys(p.fit[0]).sort(), Object.keys(made.fit[0]).sort());
  assert.equal(p.fit.length, made.fit.length);
  for (const name of ['tiles', 'reach', 'clear', 'shelter', 'press', 'steep', 'rim', 'comp', 'raised']) assert.equal(p[name].length, 20, name);
  assert.equal(p.reach.every((v) => v === 1), true);
  assert.equal(p.fit_n, 1);
});

test('a piece, a find slot, a pod slot, an opening and a fit added are where the record says, with the counts moved', () => {
  const p = place_hand(5, 4);
  assert.equal(place_hand_piece(p, 0, FEAT_BUSH, 0, 1, 2), 0);
  assert.equal(place_hand_piece(p, 0, FEAT_SLAB, 3, 4, 3), 1);
  assert.deepEqual([p.fit[0].feat_n, p.fit[0].feat_kind[1], p.fit[0].feat_id[1], p.fit[0].feat_x[1], p.fit[0].feat_y[1]], [2, FEAT_SLAB, 3, 4, 3]);
  assert.equal(place_hand_find(p, 0, 2, 2, 1), 0);
  assert.deepEqual([p.fit[0].find_n, p.fit[0].find_x[0], p.fit[0].find_y[0], p.fit[0].find_pearl[0]], [1, 2, 2, 1]);
  assert.equal(place_hand_pod(p, 0, 3, 1), 0);
  assert.deepEqual([p.fit[0].pod_n, p.fit[0].pod_x[0], p.fit[0].pod_y[0]], [1, 3, 1]);
  assert.equal(place_hand_open(p, PLACE_SIDE_E, 1, 2), 0);
  assert.deepEqual([p.open_n, p.open_side[0], p.open_from[0], p.open_to[0]], [1, PLACE_SIDE_E, 1, 2]);
  assert.equal(place_hand_fit(p), 1);
  assert.equal(p.fit_n, 2);
  assert.equal(place_hand_piece(p, 1, FEAT_STONE, 0, 2, 1), 0);
  assert.equal(p.fit[0].feat_n, 2);
  assert.equal(p.fit[1].feat_n, 1);
});

test('a full list refuses the next piece with -1 and is left as it was', () => {
  const p = place_hand(5, 4);
  for (let i = 0; i < FEAT_MAX; i++) assert.equal(place_hand_piece(p, 0, FEAT_BUSH, i, 0, 0), i);
  assert.equal(place_hand_piece(p, 0, FEAT_STONE, 99, 4, 3), -1);
  assert.equal(p.fit[0].feat_n, FEAT_MAX);
  assert.equal(p.fit[0].feat_id[FEAT_MAX - 1], FEAT_MAX - 1);
  assert.equal(p.fit[0].feat_kind[FEAT_MAX - 1], FEAT_BUSH);
});

test('the pawn of a place kept in git starts on a tile that can be reached', () => {
  const rec = JSON.parse(readFileSync(new URL('../../baked/places/g7-36-52.json', import.meta.url), 'utf8'));
  const p = place_new();
  assert.equal(place_view(place_json_bytes(rec), p), PLACE_VIEW_OK);
  assert.equal(p.reach[p.spawn_y * p.width + p.spawn_x], 1);
});
