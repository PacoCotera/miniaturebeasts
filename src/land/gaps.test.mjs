// Unit tests of the thicket gaps (gaps.mjs) on windows made by hand. Run: node --test src/land/gaps.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_cut_gaps } from './gaps.mjs';
import { land_gates_window } from './gates.mjs';
import { TV_GRASS, TV_THICKET, TV_CLIFF, TV_WATER } from './terrain-k.mjs';
import { GW, GGX0, GGY0, NO_WAYUPS, gap_kit, pocket_window, grass_joined } from './gates-fixture.test.mjs';

function run(t, wayups = NO_WAYUPS) {
  const kit = gap_kit();
  land_gates_window(kit.K, t, GGX0, GGY0, null);
  kit.cuts = land_cut_gaps(kit.C, kit.K, wayups);
  return kit;
}

function count(a, v) {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] === v) n++;
  return n;
}

test('thicket that closes a pocket gets a gap to the land beyond: one gap, every cut tile marked', () => {
  const t = pocket_window(3);
  assert.ok(!grass_joined(t, 22, 22, 2, 2));
  const { K, cuts } = run(t);
  assert.equal(cuts, 1);
  assert.ok(grass_joined(t, 22, 22, 2, 2));
  assert.ok(count(K.gaps, 1) >= 6, 'a gap 2 or 3 tiles wide through a ring of 3');
  for (let i = 0; i < t.length; i++) {
    assert.equal(K.gaps[i], K.gate[i], 'a gap tile is a gate tile');
    if (K.gaps[i] === 1) assert.equal(t[i], TV_GRASS);
  }
});

test('only thicket is cut: the gap leaves the rest of the ring as it was', () => {
  const t = pocket_window(3);
  const before = t.slice();
  const { K } = run(t);
  for (let i = 0; i < t.length; i++) {
    if (t[i] !== before[i]) {
      assert.equal(before[i], TV_THICKET);
      assert.equal(K.gaps[i], 1);
    }
  }
});

test('a pocket the thicket is too thick to cross (more than GAP_MAX rings) gets no gap', () => {
  const t = pocket_window(14);
  const before = t.slice();
  const { K, cuts } = run(t);
  assert.equal(cuts, 0);
  assert.deepEqual(t, before);
  assert.equal(count(K.gaps, 1), 0);
});

test('water in the way is no thicket: a pocket closed by water gets no gap', () => {
  const t = pocket_window(3);
  for (let i = 0; i < t.length; i++) if (t[i] === TV_THICKET) t[i] = TV_WATER;
  const before = t.slice();
  const { cuts } = run(t);
  assert.equal(cuts, 0);
  assert.deepEqual(t, before);
});

test('a part that reaches the window rim is no pocket: it goes on beyond the window', () => {
  const t = pocket_window(3);
  for (let y = 0; y < 20; y++) {   // a corridor of grass from the pocket to the rim
    for (let x = 17; x < 29; x++) t[y * GW + x] = x >= 20 && x < 26 ? TV_GRASS : TV_THICKET;
  }
  const { cuts } = run(t);
  assert.equal(cuts, 0);
});

test('a cliff beside the pocket, with and without a way up in its face: the gap is cut either way', () => {
  const plain = pocket_window(3);
  for (let y = 30; y < 34; y++) for (let x = 20; x < 30; x++) plain[y * GW + x] = TV_CLIFF;
  const noWay = plain.slice();
  const withWay = plain.slice();
  const a = run(noWay);
  const way = { n: 1, x: Int32Array.of(GGX0 + 21), y: Int32Array.of(GGY0 + 33), w: Int32Array.of(2), h: Int32Array.of(5) };
  const b = run(withWay, way);
  assert.equal(a.cuts, 1);
  assert.equal(b.cuts, 1);
  assert.ok(grass_joined(noWay, 22, 22, 2, 2));
  assert.ok(grass_joined(withWay, 22, 22, 2, 2));
});

test('the record is reusable: a second call on a clean window gives the same gap', () => {
  const kit = gap_kit();
  const t1 = pocket_window(3);
  const t2 = pocket_window(3);
  land_gates_window(kit.K, t1, GGX0, GGY0, null);
  land_cut_gaps(kit.C, kit.K, NO_WAYUPS);
  const first = kit.K.gaps.slice();
  kit.K.gate.fill(0);
  kit.K.gaps.fill(0);
  land_gates_window(kit.K, t2, GGX0, GGY0, null);
  land_cut_gaps(kit.C, kit.K, NO_WAYUPS);
  assert.deepEqual(t1, t2);
  assert.deepEqual(kit.K.gaps, first);
  assert.equal(kit.K.heap_over, 0);
  assert.equal(kit.K.nwu_over, 0);
});
