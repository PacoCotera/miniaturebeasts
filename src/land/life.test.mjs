import test from 'node:test';
import assert from 'node:assert/strict';
import { land_life_kinds, land_life_new, land_life, land_lifes_new, land_lifes } from './life.mjs';
import { BIOME_MIXED, BIOME_MARSH, BIOME_FELLS } from './biome.mjs';
import { L_MEADOW, L_POND, L_WOOD } from './realm-level-k.mjs';
import { LIFE_KINDS_PER_BIOME } from './life-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

const KPB = LIFE_KINDS_PER_BIOME;

function kinds_new() {
  return { n: 0, sp: new Int8Array(KPB), hab: new Uint8Array(KPB), nest: new Uint8Array(KPB) };
}

function kinds_of(biome, home, v) {
  const K = kinds_new();
  land_life_kinds(biome, home, v, K);
  return K;
}

test('the home region keeps the three starters on the roster lands, whatever its biome', () => {
  const K = kinds_of(BIOME_FELLS, true, 3);
  assert.deepEqual(Array.from(K.sp.subarray(0, K.n)), [0, 1, 2]);
  assert.equal(K.hab[0], (1 << L_MEADOW) | (1 << L_POND));
  assert.equal(K.hab[2], (1 << L_WOOD) | (1 << L_MEADOW) | (1 << L_POND));
  assert.deepEqual(Array.from(K.nest.subarray(0, K.n)), [0, 1, 0]);
});

test('from version 3 the Loika comes last in every land that has it, on the starter lands; before, the lists are the old ones', () => {
  const now = kinds_of(BIOME_MIXED, false, 3);
  assert.equal(now.n, 4);
  assert.equal(now.sp[3], 0);
  assert.equal(now.hab[3], (1 << L_MEADOW) | (1 << L_POND));
  assert.equal(kinds_of(BIOME_MIXED, false, 1).n, 3);
  assert.equal(kinds_of(BIOME_MARSH, false, 1).n, 1);
});

test('the creatures of a region are the cells counts, the cave ones apart, and the herd floor holds', () => {
  const C = fixture();
  const G = C.W.regions[12];
  const K = kinds_of(G.biome, true, 3);
  const L = land_life_new();
  land_life(G, 12345, K, L);
  assert.equal(L.over, 0);
  let caves = 0;
  let counted = 0;
  for (let i = 0; i < L.n; i++) caves += L.cv[i];
  for (let i = 0; i < L.count.length; i++) counted += L.count[i];
  assert.equal(counted + caves, L.n);
  assert.ok(L.n > 0);
});

test('a region asked twice gives the same creatures', () => {
  const C = fixture();
  const G = C.W.regions[7];
  const K = kinds_of(G.biome, false, 3);
  const a = land_life_new();
  const b = land_life_new();
  land_life(G, 99, K, a);
  land_life(G, 99, K, b);
  assert.equal(a.n, b.n);
  assert.deepEqual(a.c.subarray(0, a.n), b.c.subarray(0, b.n));
});

test('the realm table holds each region its kinds, and keeps the answer for the same seed and version', () => {
  const C = fixture();
  const LF = land_lifes_new();
  land_lifes(C.W, C.seed, 3, LF);
  assert.equal(LF.kn[12], 3);
  assert.ok(LF.kn[0] >= 1);
  const was = LF.count.slice();
  LF.count.fill(7);
  land_lifes(C.W, C.seed, 3, LF);
  assert.equal(LF.count[0], 7);
  land_lifes(C.W, C.seed, 1, LF);
  assert.deepEqual(LF.count.slice(0, 8), was.slice(0, 8));
});
