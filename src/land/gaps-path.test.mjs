// Unit tests of the gap for one part (gaps-path.mjs) on windows made by hand. Run: node --test src/land/gaps-path.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { land_cut_gap, gap_cuttable } from './gaps-path.mjs';
import { land_parts_make, land_parts_order } from './gaps-parts.mjs';
import { TV_GRASS, TV_THICKET, TV_WATER } from './terrain-k.mjs';
import { GAP_MAX } from './gates-k.mjs';
import { GW, GGX0, GGY0, NO_WAYUPS, gap_kit, pocket_window, grass_joined } from './gates-fixture.test.mjs';

// The kit with the parts of the window made; the pocket is part 1 (the land round the ring is found first in the scan).
function kit_of(t) {
  const kit = gap_kit();
  kit.K.t = t;
  land_parts_make(kit.K, NO_WAYUPS);
  land_parts_order(kit.K);
  return kit;
}

test('a tile may be cut if it is thicket outside the coast band; an index outside the window is none', () => {
  const { K } = kit_of(pocket_window(3));
  assert.equal(gap_cuttable(K, 18 * GW + 18), true);
  assert.equal(gap_cuttable(K, 22 * GW + 22), false);
  assert.equal(gap_cuttable(K, -1), false);
  assert.equal(gap_cuttable(K, GW * GW), false);
  K.gx0 = 0;   // the tile is west of the realm's border line: the coast band
  assert.equal(gap_cuttable(K, 18 * GW + 18), false);
  K.gx0 = GGX0;
  assert.equal(GGY0, K.gy0);
});

test('the gap goes through the thinnest stretch: a pocket nearer one side is joined on that side', () => {
  const t = pocket_window(3);
  for (let y = 14; y < 32; y++) for (let x = 14; x < 17; x++) t[y * GW + x] = TV_THICKET;   // the ring thicker on the west
  const { C, K } = kit_of(t);
  assert.equal(land_cut_gap(C, K, 1), 1);
  let west = 0;
  let east = 0;
  for (let i = 0; i < K.gaps.length; i++) {
    if (K.gaps[i] === 0) continue;
    if (i % GW < 20) west++;
    else if (i % GW > 25) east++;
  }
  assert.ok(east > west, 'the gap runs east (' + east + ' tiles) rather than west (' + west + ')');
  assert.ok(grass_joined(t, 22, 22, 55, 55));
});

test('the deer path is at most GAP_MAX + 6 tiles and flared into a mouth at each end', () => {
  const { C, K } = kit_of(pocket_window(3));
  land_cut_gap(C, K, 1);
  assert.ok(K.g_npath >= 1 && K.g_npath <= GAP_MAX + 6);
  const first = K.g_path[0];
  const last = K.g_path[K.g_npath - 1];
  assert.equal(K.gaps[first], 1);
  assert.equal(K.gaps[last], 1);
});

test('where the thicket is thicker than GAP_MAX no gap is cut and the window is not changed', () => {
  const t = pocket_window(GAP_MAX + 3);
  const before = t.slice();
  const { C, K } = kit_of(t);
  assert.equal(land_cut_gap(C, K, 1), 0);
  assert.deepEqual(t, before);
  assert.ok(K.gaps.every((v) => v === 0));
});

test('the same pocket gives the same gap on every call (the scratch is cleared between parts)', () => {
  const a = pocket_window(3);
  const b = pocket_window(3);
  const ka = kit_of(a);
  const kb = kit_of(b);
  land_cut_gap(ka.C, ka.K, 1);
  kb.K.g_best.fill(7);
  kb.K.g_from.fill(5);
  land_cut_gap(kb.C, kb.K, 1);
  assert.deepEqual(a, b);
});

test('a pocket closed by water has no thicket to cross', () => {
  const t = pocket_window(3);
  for (let i = 0; i < t.length; i++) if (t[i] === TV_THICKET) t[i] = TV_WATER;
  const { C, K } = kit_of(t);
  assert.equal(land_cut_gap(C, K, 1), 0);
  assert.equal(t[22 * GW + 17], TV_WATER);
  assert.equal(t[2 * GW + 2], TV_GRASS);
});
