import test from 'node:test';
import assert from 'node:assert/strict';
import { ir_kinds_new, ir_lists_new, ir_prop_add, ir_sort, ir_decor_place } from './ir-decor.mjs';
import { env } from './ir-fixture.test.mjs';
import { CK_WORDS } from './content-k.mjs';

const WORDS = { words: ['pear', 'apple', 'fig'] };

test('a kind ranks by the place of its word in the alphabet, the IR own kinds after the rules words', () => {
  const K = ir_kinds_new(WORDS);
  assert.equal(K.n, 3);
  assert.equal(K.words.length, 3 + CK_WORDS.length);
  assert.ok(K.rank[1] < K.rank[2] && K.rank[2] < K.rank[0]);
  assert.equal(K.words[3], CK_WORDS[0]);
});

test('every pair of the real decor kinds ranks as the words compare', () => {
  const E = env();
  const K = ir_kinds_new(E.R);
  for (let a = 0; a < K.words.length; a++) {
    for (let b = 0; b < K.words.length; b++) {
      assert.equal(Math.sign(K.rank[a] - K.rank[b]), K.words[a] < K.words[b] ? -1 : K.words[a] > K.words[b] ? 1 : 0);
    }
  }
});

function add(I, kind, x, y) {
  I.at.tx = 0;
  I.at.ty = 0;
  I.at.fam = 0;
  I.at.cluster = 0;
  ir_prop_add(I, kind, x, y);
}

test('props sort by the foot row, the column, then the word; equal ones keep their order', () => {
  const I = ir_lists_new();
  const K = ir_kinds_new(WORDS);
  add(I, 0, 100, 5);
  add(I, 1, 100, 5);
  add(I, 2, 50, 5);
  add(I, 0, 10, 9);
  add(I, 1, 100, 5);
  I.pre.cluster[4] = 7;
  ir_sort(I, K);
  assert.deepEqual(Array.from(I.props.kind.subarray(0, 5)), [2, 1, 1, 0, 0]);
  assert.deepEqual(Array.from(I.props.x.subarray(0, 5)), [50, 100, 100, 100, 10]);
  assert.equal(I.props.cluster[2], 7);
  assert.equal(I.props.n, 5);
});

test('a prop is placed at the tile middle, 47 pixels down, from the rectangle corner; the lists hold no more than their caps', () => {
  const E = env();
  const I = ir_lists_new();
  const x0 = E.land[0] * 24 - 1;
  const y0 = E.land[1] * 28 - 1;
  ir_decor_place(E.D, I, { x0, y0, w: 26, h: 30, mouth: new Uint8Array(780), dry: new Uint8Array(780), terrain: new Uint8Array(780) });
  assert.ok(I.pre.n > 0 && I.dpre.n > 0);
  assert.equal(I.pre.lost + I.dpre.lost, 0);
  for (let i = 0; i < I.pre.n; i++) {
    if (I.pre.fam[i] === 8) continue;
    assert.equal(I.pre.x[i], (I.pre.tx[i] - x0) * 48 + 24);
    assert.equal(I.pre.y[i], (I.pre.ty[i] - y0) * 48 + 47);
  }
});
