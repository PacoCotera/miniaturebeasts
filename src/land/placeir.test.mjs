import test from 'node:test';
import assert from 'node:assert/strict';
import { land_ir_read } from './placeir.mjs';

// a generator IR and its baked place, small and hand-made: the keys the bytes drop, the shapes they change
const IR = {
  origin: { x: 5, y: 5 }, seed: 7, id: 'g7-2-3', w: 26, h: 30, type: 'meadow', names: ['meadow'], tileset: 'ninja-test', terrain: new Uint8Array(4), tone: new Uint8Array(4),
  openings: [{ side: 'N', from: 1, to: 11, at: 1 }, { side: 'S', from: 2, to: 5, at: 28 }],
  spawns: [{ x: 3, y: 4, w: 2, h: 2, species: ['loika'], count: 3 }],
  finds: [{ x: 4, y: 5, kinds: ['pod'], chance: 1, herd: 0 }, { x: 6, y: 7, kinds: ['stone'], chance: 1, forced: true, spot: 'bed' }, { x: 8, y: 9, kinds: ['dew'], chance: 1, hollow: 2, what: 'pearl' }],
  landmarks: [{ kind: 'stone', name: 'Old Stone', slot: 1, x: 9, y: 9, extra: 1 }], ground: { x: 6, y: 1, extra: 2 },
  signs: [{ kind: 'reedline', banks: [{ x: 1, y: 2, w: 3, h: 3, z: 9 }], pearl: false }, { kind: 'moss-hollow', x: 1, y: 2, r: 3, finds: [0, 1] }, { kind: 'trail', species: 'loika', path: [[1, 2], [3, 4]], to: [5, 6] }],
  traces: [{ kind: 'paw', x: 2, y: 2, extra: 1 }], strikes: [{ x: 16, y: 17, age: 2, glass: false, read: false }],
  pieces: [{ piece: 'heart-slab', x: 12, y: 17, w: 2, spot: 'bed' }, { piece: 'x', x: 1, y: 1 }], shelter: [[3, 3, 'x']],
  stamps: [{ id: 'bed', kind: 'k', role: 'heart', x: 1, y: 2, w: 5, h: 3, tier: 3, entryDist: 10, spineDist: 3, seenFrom: [6, 28], cells: [[1, 2, 'm']], extra: 1 }, { id: 'b2', kind: 'k', role: 'r', x: 1, y: 2, w: 1, h: 1, entryDist: 1, spineDist: 1, cells: [] }],
  soft: { wade: [[3, 4]], scree: [{ side: 'S', s: 3, ei: 9, extra: 1 }] }, falls: [], reedbanks: [], banks: [],
};
const PLACE = {
  id: 'g7-2-3', names: ['meadow'], openings: IR.openings, spawns: IR.spawns,
  finds: [{ x: 4, y: 5, kinds: [0], chance: 1 }, { x: 6, y: 7, kinds: [3], chance: 1 }, { x: 8, y: 9, kinds: [2], chance: 1 }],
};

test('the IR as read back keeps the keys readBaked returns, and nothing else', () => {
  const r = land_ir_read(IR, PLACE);
  assert.deepEqual(Object.keys(r).sort(), ['finds', 'ground', 'landmarks', 'names', 'openings', 'origin', 'pieces', 'seed', 'shelter', 'signs', 'soft', 'spawns', 'stamps', 'strikes', 'traces']);
});

test('the origin comes from the place id, openings lose their line', () => {
  const r = land_ir_read(IR, PLACE);
  assert.deepEqual(r.origin, { x: 2 * 24 - 1, y: 3 * 28 - 1 });
  assert.deepEqual(r.openings[1], { side: 'S', from: 2, to: 5 });
  assert.deepEqual(land_ir_read(IR, { ...PLACE, id: 'cave' }).origin, { x: 0, y: 0 });
});

test('finds: kinds as words, only what is named or 0 and over is kept', () => {
  const r = land_ir_read(IR, PLACE);
  assert.deepEqual(r.finds[0], { x: 4, y: 5, kinds: ['pod'], chance: 1, herd: 0 });
  assert.deepEqual(r.finds[1], { x: 6, y: 7, kinds: ['stone'], chance: 1, forced: true, spot: 'bed' });
  assert.deepEqual(r.finds[2], { x: 8, y: 9, kinds: ['dew'], chance: 1, what: 'pearl', hollow: 2 });
});

test('landmark, ground, traces, soft ground, pieces and stamps are cut to the keys of the bytes', () => {
  const r = land_ir_read(IR, PLACE);
  assert.deepEqual(r.landmarks, [{ kind: 'stone', name: 'Old Stone', label: 'Old Stone', slot: 1, x: 9, y: 9 }]);
  assert.deepEqual(r.ground, { x: 6, y: 1 });
  assert.deepEqual(r.traces, [{ kind: 'paw', x: 2, y: 2 }]);
  assert.deepEqual(r.soft, { wade: [[3, 4]], scree: [{ side: 'S', s: 3, ei: 9 }] });
  assert.deepEqual(r.pieces[1], { piece: 'x', x: 1, y: 1, w: 0, spot: '' });
  assert.deepEqual(r.shelter, [[3, 3]]);
  assert.equal(r.stamps[0].tier, 3);
  assert.equal(r.stamps[0].extra, undefined);
  assert.equal(r.stamps[1].seenFrom, null);
  assert.equal('tier' in r.stamps[1], false);
});

test('signs keep the keys of their kind; banks only when there are some', () => {
  const r = land_ir_read(IR, PLACE);
  assert.deepEqual(r.signs[0], { kind: 'reedline', banks: [{ x: 1, y: 2, w: 3, h: 3 }], pearl: false });
  assert.deepEqual(r.signs[1], { kind: 'moss-hollow', x: 1, y: 2, r: 3, finds: [0, 1] });
  assert.deepEqual(r.signs[2], { kind: 'trail', species: 'loika', path: [[1, 2], [3, 4]], to: [5, 6] });
  assert.equal('banks' in r, false);
  assert.deepEqual(land_ir_read({ ...IR, banks: [{ x: 1, y: 2, w: 3, h: 1, q: 1 }] }, PLACE).banks, [{ x: 1, y: 2, w: 3, h: 1 }]);
  assert.equal(land_ir_read({ ...IR, ground: null }, PLACE).ground, null);
});
