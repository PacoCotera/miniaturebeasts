import test from 'node:test';
import assert from 'node:assert/strict';
import { land_layout, land_decal_near } from './layout.mjs';
import { CLIFF_BUSH_MAX } from './layout-spots.mjs';
import { RULES, mk_place, mk_ir, mk_o, find } from './layout-test-k.mjs';

test('finds: a pod is a slot, the rest are features numbered by kind', () => {
  const ir = mk_ir({ finds: [find(5, 5, 'fruit'), find(8, 5, 'fruit'), find(11, 5, 'pod'), find(14, 5, 'dew')] });
  const lay = land_layout(mk_place(), ir, RULES, mk_o());
  assert.deepEqual(lay.feats.map((f) => f.id), ['b0', 'b1', 'u0']);
  assert.equal(lay.feats[2].full, true);
  assert.equal(lay.podSlots.length, 1);
  assert.deepEqual(lay.findSlots.map((f) => f.kinds[0]), ['fruit', 'fruit', 'pod', 'dew']);
});

test('finds: a stone keeps its roll, a find outside the cell is dropped', () => {
  const ir = mk_ir({ finds: [find(5, 5, 'stone'), { x: 40, y: 40, kinds: ['stone'], chance: 1, what: 'pearl' }] });
  const lay = land_layout(mk_place(), ir, RULES, mk_o());
  assert.equal(lay.feats.length, 1);
  assert.ok(lay.feats[0].ch === 0 || lay.feats[0].ch === 2);
});

test('finds: the ring along a shut side takes the tiles two deep; a find moves out of it', () => {
  const ir = mk_ir({ finds: [find(11, 1, 'stone')] });
  const open = land_layout(mk_place(), ir, RULES, mk_o());
  const shut = land_layout(mk_place(), ir, RULES, mk_o({ shut: 1 }));
  assert.deepEqual([open.feats[0].x, open.feats[0].y], [11, 1]);
  assert.ok(shut.feats[0].y >= 2);
  assert.ok(Math.abs(shut.feats[0].x - 11) + Math.abs(shut.feats[0].y - 1) <= 3);
});

test('first bush: a spawn place with no bush near the start gets one; the burrow and the deep stone are put far from the way in', () => {
  const lay = land_layout(mk_place(), mk_ir(), RULES, mk_o({ spawns: [5], gate: 5, deep: 5, cell: 6, key: '6' }));
  assert.equal(lay.feats.some((f) => f.kind === 'b'), false);
  const spawn = land_layout(mk_place(), mk_ir(), RULES, mk_o({ spawns: [6], gate: 6, deep: 6, cell: 6, key: '6' }));
  assert.deepEqual(spawn.feats.filter((f) => f.kind !== 's').map((f) => f.kind).sort(), ['b', 'd', 'g']);
  const far = spawn.feats.filter((f) => f.kind === 'g' || f.kind === 'd');
  for (const f of far) assert.ok(Math.abs(f.x - spawn.spawnPt.x) + Math.abs(f.y - spawn.spawnPt.y) >= 6);
});

test('cups: a cup shut in by four stones moves to the nearest tile the walk comes to', () => {
  const ir = mk_ir({ finds: [find(10, 10, 'stone'), find(12, 10, 'stone'), find(11, 9, 'stone'), find(11, 11, 'stone'), find(11, 10, 'dew')] });
  const lay = land_layout(mk_place(), ir, RULES, mk_o({ cell: 6, key: '6' }));
  const cup = lay.feats.find((f) => f.kind === 'u');
  assert.deepEqual([cup.x, cup.y], [10, 9]);
  assert.deepEqual([lay.findSlots[4].x, lay.findSlots[4].y], [10, 9]);
});

test('strikes: a mark settles on a tile no find holds; decals near a find are dropped', () => {
  const ir = mk_ir({ finds: [find(8, 8, 'stone')], strikes: [{ x: 9, y: 9, age: 3, glass: false, read: false }] });
  const place = mk_place({ decals: [{ kind: 0, x: 9 * 48 + 20, y: 9 * 48 + 20 }, { kind: 0, x: 400, y: 1200 }] });
  const lay = land_layout(place, ir, RULES, mk_o({ cell: 6, key: '6' }));
  assert.equal(lay.strikes.length, 1);
  assert.equal(lay.strikes[0].id, 'm0');
  assert.notDeepEqual([lay.strikes[0].x, lay.strikes[0].y], [8, 8]);
  assert.equal(lay.decals.length, 1);
  assert.equal(land_decal_near(lay, 8, 8), false);
  assert.equal(land_decal_near(lay, 7, 24), true);
});

const lay_of = (cell, over = {}, ir = mk_ir()) => land_layout(mk_place(), ir, RULES, mk_o({ cell, key: String(cell), ...over }));
const bushes = (lay) => lay.feats.filter((f) => f.kind === 'b');

test('cliff bushes: a place that is not the Cliffs gets none, byte for byte as before', () => {
  for (let cell = 0; cell < 40; cell++) assert.deepEqual(lay_of(cell), lay_of(cell, { cliffs: false }));
  for (let cell = 0; cell < 40; cell++) assert.equal(bushes(lay_of(cell)).length, 0);
});

test('cliff bushes: about half the Cliffs places get one to three, numbered on from none, off the ways in', () => {
  let places = 0;
  for (let cell = 0; cell < 100; cell++) {
    const list = bushes(lay_of(cell, { cliffs: true }));
    if (list.length) places++;
    assert.ok(list.length <= CLIFF_BUSH_MAX);
    list.forEach((f, k) => {
      assert.equal(f.id, 'b' + k);
      assert.ok(f.y >= 3 || f.x < 7 || f.x > 16, 'off the way in at the top');
    });
  }
  assert.ok(places > 35 && places < 65);
});

test('cliff bushes: a place that has a bush keeps its bushes, and what stood is as it was', () => {
  const ir = mk_ir({ finds: [find(8, 10, 'fruit')] });
  for (let cell = 0; cell < 40; cell++) {
    const was = lay_of(cell, {}, ir), now = lay_of(cell, { cliffs: true }, ir);
    assert.ok(bushes(was).length > 0);
    assert.deepEqual(now.feats, was.feats);
    assert.deepEqual(now.findSlots, was.findSlots);
  }
});

test('cliff bushes: a place with none keeps every other piece where it stood, the new bushes come last', () => {
  for (let cell = 0; cell < 100; cell++) {
    const was = lay_of(cell), now = lay_of(cell, { cliffs: true });
    assert.deepEqual(now.feats.slice(0, was.feats.length), was.feats);
    assert.deepEqual(now.strikes, was.strikes);
    assert.deepEqual(now.podSlots, was.podSlots);
    for (const f of now.feats.slice(was.feats.length)) assert.equal(f.kind, 'b');
  }
});
