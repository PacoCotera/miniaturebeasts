import test from 'node:test';
import assert from 'node:assert/strict';
import { env, made_ir } from './ir-fixture.test.mjs';
import { ir_hold_words } from './ir-words-hold.mjs';
import { land_ir_words } from './ir-words.mjs';

const HOLD_KEYS = ['inner', 'names', 'openings', 'finds', 'spawns', 'landmarks', 'signs', 'traces', 'strikes', 'pieces', 'shelter', 'stamps',
  'soft', 'ground'];

test('the hold of a land cell has every key, a name in words, ways in as sides, finds as kinds', () => {
  const E = env();
  made_ir(E.land[0], E.land[1]);
  const h = ir_hold_words(E.S);
  assert.deepEqual(Object.keys(h).sort(), HOLD_KEYS.slice().sort());
  assert.equal(h.names.length, 1);
  assert.equal(typeof h.names[0], 'string');
  assert.deepEqual(h.inner, { x: 1, y: 1, w: 24, h: 28 });
  for (const o of h.openings) assert.ok('NESW'.includes(o.side));
  for (const f of h.finds) assert.ok(['pod', 'fruit', 'dew', 'stone', 'material'].includes(f.kinds[0]));
  assert.ok(h.soft.wade.every((p) => p.length === 2));
});

test('the hold words are the ones the IR object carries', () => {
  const E = env();
  const O = made_ir(E.land[0], E.land[1]);
  const h = ir_hold_words(E.S);
  const ir = land_ir_words(O);
  for (const k of HOLD_KEYS) assert.deepEqual(ir[k], h[k]);
});

test('a landmark carries its prop and its slot word beside its kind and name', () => {
  const E = env();
  let found = null;
  for (let c = 0; c < 320 && found === null; c++) {
    made_ir(32 + (c % 16), 40 + Math.floor(c / 16));
    if (E.S.has_content === 1 && E.S.F.nlm === 1) found = ir_hold_words(E.S).landmarks[0];
  }
  if (found === null) return;
  assert.equal(found.label, found.name);
  assert.ok(found.slot.startsWith('landmark-'));
  assert.ok(found.prop === null || found.prop === 'tree-hollow');
});
