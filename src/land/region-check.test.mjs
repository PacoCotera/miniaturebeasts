import test from 'node:test';
import assert from 'node:assert/strict';
import { region_border, region_stranded, region_check } from './region-check.mjs';
import { region_cliffs, region_edges } from './region-edges.mjs';
import { region_bodies } from './region-land.mjs';
import { hand_region, MW } from './region-fixture.test.mjs';
import { FAIL_WORDS, BK_CLIFF, BK_OPEN, BK_MAPEND } from './region-k.mjs';
import { L_WATER } from './realm-level-k.mjs';

const words = (G) => Array.from(G.fails.subarray(0, G.nfails), (f) => FAIL_WORDS[f]);
const realm = () => ({ land: new Uint8Array(8000), ford: new Uint8Array(8000), level: new Uint8Array(8000) });

test('the border: the map end has no neighbour; a neighbour at another level is a cliff, at the same level open', () => {
  const G = hand_region();
  const r = realm();
  for (let y = 0; y < 100; y++) for (let x = 16; x < 32; x++) r.level[y * 80 + x] = y < 5 ? 1 : 0;
  region_border(G, r, 0, 0);
  assert.equal(G.bd_has[0], 0);
  assert.equal(G.bd_kind[0], BK_MAPEND);
  assert.equal(G.bd_has[1 * 20 + 0], 1);
  assert.equal(G.bd_kind[1 * 20 + 3], BK_CLIFF);
  assert.equal(G.bd_kind[1 * 20 + 15], BK_OPEN);
  assert.equal(G.bd_level[1 * 20 + 3], 0);
  assert.equal(G.bd_olevel[1 * 20 + 3], 1);
});

test('a region with no gate, no starts and no stair fails them', () => {
  const G = hand_region();
  region_cliffs(G);
  region_stranded(G);
  region_check(G);
  const w = words(G);
  for (const f of ['gate', 'spawns', 'comp', 'ramps']) assert.ok(w.includes(f), f);
});

test('steps of two levels, raised water, saddles and corners of three ranks fail', () => {
  const G = hand_region();
  G.level[5 * MW + 5] = 3;
  region_check(G);
  assert.ok(words(G).includes('step'));
  const H = hand_region();
  H.land[3 * MW + 3] = L_WATER;
  region_check(H);
  assert.ok(words(H).includes('ring'));
  const S = hand_region();
  S.level.fill(0);
  S.level[5 * MW + 5] = 1;
  S.level[6 * MW + 6] = 1;
  region_check(S);
  assert.ok(words(S).includes('saddle'));
});

test('a fail is named once whatever the count of cells that bring it', () => {
  const G = hand_region();
  for (let c = 0; c < 320; c += 3) G.level[c] = 2;
  region_check(G);
  assert.equal(words(G).filter((f) => f === 'step').length, 1);
});

test('the coast\'s ring counts as the land it was in the shares', () => {
  const G = hand_region();
  region_bodies(G);
  region_edges(G, realm(), 0, 0, 5);
  region_check(G);
  assert.equal(G.lost, 0);
  const H = hand_region();
  for (let x = 0; x < 16; x++) {
    H.land[x] = L_WATER;
    H.coast[x] = 1;
  }
  region_check(H);
  assert.equal(H.lost, 16);
});

test('stranded: nothing when every zone is reached by a stair', () => {
  const G = hand_region();
  region_bodies(G);
  region_edges(G, realm(), 0, 0, 5);
  region_stranded(G);
  assert.equal(G.stranded, 0);
});
