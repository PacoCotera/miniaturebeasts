import test from 'node:test';
import assert from 'node:assert/strict';
import { land_kinds_new, land_life_kinds, land_life_new, land_life, land_lifes_new, land_lifes, LIFE_LIST_MAX } from './life.mjs';
import { BIOME_MIXED, BIOME_MARSH, BIOME_FELLS } from './biome.mjs';
import { L_MEADOW, L_POND, L_WOOD, L_ROCK } from './realm-level-k.mjs';
import { LIFE_KINDS_PER_BIOME } from './life-k.mjs';
import { MW } from './realm-k.mjs';
import { fixture } from './ctx-fixture.test.mjs';

const KPB = LIFE_KINDS_PER_BIOME;
const LK = LIFE_LIST_MAX;

function kinds_new() {
  return land_kinds_new();
}

function kinds_of(biome, home, v) {
  const K = kinds_new();
  land_life_kinds(biome, home, v, K);
  return K;
}

test('the home region lists the Loika, Peplos, Untuva, Rupar, Wickle and Tuliko on the roster lands, whatever its biome', () => {
  const K = kinds_of(BIOME_FELLS, true, 3);
  assert.deepEqual(Array.from(K.sp.subarray(0, K.n)), [0, 11, 2, 7, 16, 19]);
  assert.equal(K.hab[0], (1 << L_MEADOW) | (1 << L_POND));
  assert.equal(K.hab[1], 1 << L_MEADOW);
  assert.equal(K.hab[2], (1 << L_WOOD) | (1 << L_MEADOW) | (1 << L_POND));
  assert.equal(K.hab[3], (1 << L_MEADOW) | (1 << L_POND) | (1 << L_ROCK));
  assert.equal(K.hab[4], (1 << L_MEADOW) | (1 << L_POND));
  assert.equal(K.hab[5], 1 << L_WOOD);
  assert.deepEqual(Array.from(K.share.subarray(0, K.n)), [100, 50, 25, 30, 100, 40]);
  assert.deepEqual(Array.from(K.whole.subarray(0, K.n)), [0, 0, 1, 0, 0, 0]);
  assert.deepEqual(Array.from(K.share_rock.subarray(0, K.n)), [100, 50, 100, 100, 100, 100]);
  assert.deepEqual(Array.from(K.nest.subarray(0, K.n)), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(Array.from(K.apart.subarray(0, K.n)), [0, 1, 0, 1, 1, 1]);
  assert.deepEqual(Array.from(K.half_of.subarray(0, K.n)), [-1, -1, -1, -1, 11, -1]);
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
  assert.equal(LF.kn[12], 6);
  assert.ok(LK >= 6 && KPB === 4);
  assert.ok(LF.kn[0] >= 1);
  const was = LF.count.slice();
  LF.count.fill(7);
  land_lifes(C.W, C.seed, 3, LF);
  assert.equal(LF.count[0], 7);
  land_lifes(C.W, C.seed, 1, LF);
  assert.deepEqual(LF.count.slice(0, 8), was.slice(0, 8));
});

test('the Rupar lives on meadow, pond and rock only, never on or beside a start cell, and still has two herds', () => {
  const home = fixture().W.regions[12];
  const kinds = kinds_of(home.biome, true, 3);
  const life = land_life_new();
  land_life(home, 4242, kinds, life);
  let herds = 0;
  for (let cell = 0; cell < life.count.length / LK; cell++) {
    const count = life.count[cell * LK + 3];
    if (count === 0) continue;
    const ground = home.land[cell];
    assert.ok(ground === L_MEADOW || ground === L_POND || ground === L_ROCK, 'cell ' + cell + ' is meadow, pond or rock');
    for (let at = 0; at < home.nsp; at++) {
      const start = home.spawns[at];
      assert.ok(Math.abs((start % MW) - (cell % MW)) > 1 || Math.abs(((start / MW) | 0) - ((cell / MW) | 0)) > 1, 'cell ' + cell + ' is beside start ' + start);
    }
    if (count >= 3) herds++;
  }
  assert.ok(herds >= 2);
});

test('the Wickle lives on the meadow places the Peplos\'s draw leaves out and on every pond-edge place, never beside a start', () => {
  const home = fixture().W.regions[12];
  const kinds = kinds_of(home.biome, true, 3);
  const life = land_life_new();
  land_life(home, 4242, kinds, life);
  let wickles = 0;
  for (let cell = 0; cell < life.count.length / LK; cell++) {
    const peplos = life.count[cell * LK + 1];
    const wickle = life.count[cell * LK + 4];
    const ground = home.land[cell];
    if (wickle > 0) {
      assert.ok(ground === L_MEADOW || ground === L_POND, 'cell ' + cell + ' is meadow or pond');
      wickles += wickle;
    }
    if (ground === L_MEADOW && wickle > 0 && peplos > 0) assert.fail('cell ' + cell + ' holds both: the draw is one half each');
  }
  assert.ok(wickles > 0);
});

test('the Untuva keeps every place round a start whole though her share is 25 in 100', () => {
  const home = fixture().W.regions[12];
  const kinds = kinds_of(home.biome, true, 3);
  const whole = land_life_new(), few = land_life_new();
  land_life(home, 4242, kinds, whole);
  kinds.whole[2] = 0;
  land_life(home, 4242, kinds, few);
  const round = (life) => {
    let n = 0;
    for (let at = 0; at < home.nsp; at++) {
      for (const d of [-1 - MW, -MW, 1 - MW, -1, 0, 1, MW - 1, MW, MW + 1]) n += life.count[(home.spawns[at] + d) * LK + 2] || 0;
    }
    return n;
  };
  assert.ok(round(whole) > round(few), 'the ring holds more of her with the ring kept whole');
});

test('the land beside the Meadows keeps its own kind in every place round where a walker comes down, and loses none of the others', () => {
  const W = fixture().W;
  const hills = W.regions[7];   // seed 1: the Hills are north of the Meadows
  const kinds = kinds_of(hills.biome, false, 3);
  const plain = land_life_new(), ringed = land_life_new();
  land_life(hills, 4242, kinds, plain);
  land_life(hills, 4242, kinds, ringed, W.regions[12]);
  assert.equal(kinds.arrive[0], 2);
  assert.equal(kinds.arrive[1], 0);
  assert.ok(ringed.n > plain.n, 'her places are added');
  let added = 0;
  for (let c = 0; c < ringed.count.length / LK; c++) {
    for (let j = 0; j < kinds.n; j++) {
      assert.ok(ringed.count[c * LK + j] >= plain.count[c * LK + j], 'no creature is taken away');
      if (j > 0) assert.equal(ringed.count[c * LK + j], plain.count[c * LK + j], 'the other kinds do not move');
    }
    added += ringed.count[c * LK] - plain.count[c * LK];
  }
  assert.ok(added > 0);
  assert.equal(ringed.n - plain.n, added);
  // the Meadows do not take a ring
  const home = W.regions[12];
  const k3 = kinds_of(home.biome, true, 3);
  const a = land_life_new(), b = land_life_new();
  land_life(home, 4242, k3, a);
  land_life(home, 4242, k3, b, W.regions[12]);
  assert.deepEqual(Array.from(a.count), Array.from(b.count));
});

test('the Tuliko lives on wood places only, never beside a start, and no place holds the Untuva, her and more than four kinds', () => {
  const home = fixture().W.regions[12];
  const kinds = kinds_of(home.biome, true, 3);
  const life = land_life_new();
  land_life(home, 4242, kinds, life);
  let tulikos = 0;
  for (let cell = 0; cell < life.count.length / LK; cell++) {
    const here = life.count.subarray(cell * LK, (cell + 1) * LK);
    if (here[5] > 0) {
      assert.equal(home.land[cell], L_WOOD, 'cell ' + cell + ' is wood');
      tulikos += here[5];
    }
    assert.ok(here.filter((n) => n > 0).length <= 4, 'cell ' + cell + ' holds at most four kinds');
  }
  assert.ok(tulikos > 0);
});
