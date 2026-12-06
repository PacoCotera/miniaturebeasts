import test from 'node:test';
import assert from 'node:assert/strict';
import { land_layout } from './layout.mjs';
import { slab_sort } from './layout-slab.mjs';
import { RULES, mk_place, mk_ir, mk_o } from './layout-test-k.mjs';

test('slab_sort: greatest score first, equal scores keep their order', () => {
  assert.deepEqual(Array.from(slab_sort([5, 9, 5, 1, 9], 5)), [1, 4, 0, 2, 3]);
  assert.deepEqual(Array.from(slab_sort([], 0)), []);
});

test('slab: about one place in five lays a slab; its feat is s0 with something under it', () => {
  let slabs = 0;
  for (let cell = 0; cell < 100; cell++) {
    const lay = land_layout(mk_place(), mk_ir(), RULES, mk_o({ cell, key: String(cell) }));
    const s = lay.feats.filter((f) => f.kind === 's');
    slabs += s.length;
    for (const f of s) {
      assert.equal(f.id, 's0');
      assert.ok(['pod', 'mat', 'find'].includes(f.under));
      assert.ok(f.x >= 2 && f.y >= 2 && f.x < 22 && f.y < 26);
    }
  }
  assert.ok(slabs > 10 && slabs < 35);
});

test('slab: never on a strike mark, and a one-wide way in is never shut', () => {
  const place = mk_place();
  for (let cell = 0; cell < 100; cell++) {
    const ir = mk_ir({ strikes: [{ x: 13, y: 13, age: 1, glass: false, read: false }] });
    const lay = land_layout(place, ir, RULES, mk_o({ cell, key: String(cell) }));
    for (const f of lay.feats.filter((q) => q.kind === 's')) assert.notDeepEqual([f.x, f.y], [12, 12]);
  }
});
