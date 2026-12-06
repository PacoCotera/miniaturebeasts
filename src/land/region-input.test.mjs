import test from 'node:test';
import assert from 'node:assert/strict';
import { stairs_attach, feature_input, road_input, probe_edge, probe_bank, bridge_rivers, inputs_new,
STAIRS_CAP } from './region-input.mjs';
import { seed_world, RULE } from './region-fixture.test.mjs';
import { port_offset } from './region-hash.mjs';
import { RW, RH } from './realm-k.mjs';

const south_ramps = (W) => {
  let n = 0;
  for (const G of W.regions) for (let i = 0; i < G.ncross; i++) if (G.cross_side[i] === 1) n++;
  return n;
};

test('every south stair of every region is listed by the cell it stands on and its port', () => {
  const W = seed_world();
  assert.equal(W.X.nstairs, south_ramps(W));
  assert.ok(W.X.nstairs > 0 && W.X.nstairs < STAIRS_CAP);
  const G = W.regions[0];
  const first = G.cross_side.findIndex((s, i) => i < G.ncross && s === 1);
  const st = W.X.stairs[0];
  assert.equal(st.X, G.cross_c[first] % 16);
  assert.equal(st.Y, (G.cross_c[first] / 16) | 0);
  assert.equal(st.port, port_offset(W.realm.seed, 0, 0, 2 * G.cross_c[first] + 1));
});

test('stairs past the cap are not listed: they are counted in over, and nothing is written past the table', () => {
  const X = inputs_new(RULE);
  const regions = [];
  for (let i = 0; i < 25; i++) {
    regions.push({ ax: i % 5, ay: (i / 5) | 0, ncross: 320, cross_side: new Uint8Array(320).fill(1), cross_c: Int32Array.from({ length: 320 }, (_, c) => c) });
  }
  stairs_attach(X, regions, 7);
  assert.equal(X.nstairs, STAIRS_CAP);
  assert.equal(X.over, 25 * 320 - STAIRS_CAP);
  assert.equal(X.stairs.length, STAIRS_CAP);
  stairs_attach(X, regions.map((G, i) => (i === 0 ? G : { ...G, ncross: 0 })), 7);
  assert.equal(X.over, 0);
  assert.equal(X.nstairs, 320);
});

test('stairs attach again to the same list', () => {
  const W = seed_world();
  const X = inputs_new(RULE);
  stairs_attach(X, W.regions, W.realm.seed);
  assert.equal(X.nstairs, W.X.nstairs);
  assert.deepEqual(X.stairs[X.nstairs - 1], W.X.stairs[W.X.nstairs - 1]);
});

test('the feature input: the coast ring is not walkable; a stair is marked where the level falls to the south', () => {
  const W = seed_world();
  const J = feature_input(W.X, W.realm, W.regions);
  for (let c = 0; c < RW * RH; c++) {
    if (W.realm.coast[c] === 1) assert.equal(J.walk[c], 0);
  }
  let marks = 0;
  for (let c = 0; c < RW * RH; c++) marks += J.stair[c];
  assert.ok(marks > 0 && marks <= south_ramps(W));
  assert.equal(J.E[100], Math.round(W.realm.E[100] * 1000));
  assert.equal(J.acc[100], Math.round(W.realm.raw.acc[100]));
  assert.equal(J.cuts, W.realm.cuts);
});

test('the road input: heights as 16-bit whole numbers (they wrap), the regions\' coast', () => {
  const W = seed_world();
  const I = road_input(W.X, W.realm, W.regions, W.F);
  assert.ok(I.e instanceof Int16Array);
  assert.equal(I.e[300], (Math.round(W.realm.E[300] * 1000) << 16) >> 16);
  assert.equal(I.coast[0], 1);
  assert.equal(I.seed, W.realm.seed);
  assert.equal(I.F, W.F);
});

test('the probes answer the same twice, and a pond place asks for more rows', () => {
  const W = seed_world();
  const rec = W.X.edge_rec;
  for (let c = 1000; c < 1010; c++) {
    assert.equal(probe_edge(c, c + 1, rec), probe_edge(c, c + 1, rec));
    assert.equal(probe_bank(c, c + 1, W.X.bank_rec), probe_bank(c, c + 1, W.X.bank_rec));
  }
  assert.equal(typeof probe_edge(4000, 4001, rec), 'boolean');
});

test('each bridge names the water body of its first cell', () => {
  const W = seed_world();
  const out = new Int32Array(16);
  bridge_rivers(W.R, W.F, out);
  for (let b = 0; b < W.R.nbridges; b++) {
    assert.ok(out[b] >= 0 && out[b] < W.F.w.nbodies);
    assert.equal(out[b], W.br_river[b]);
  }
});
