import test from 'node:test';
import assert from 'node:assert/strict';
import { land_layout } from './layout.mjs';
import { CLIFF_BUSH_MAX } from './layout-cliff-bushes.mjs';
import { RULES, mk_place, mk_ir, mk_o, find } from './layout-test-k.mjs';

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
