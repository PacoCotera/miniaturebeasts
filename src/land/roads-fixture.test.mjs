// A hand-made realm of 16 x 20 cells for the tests of the trail modules (not a module of the layer: its one test checks the builder): two
// regions of 8 x 20 side by side, the rim on the coast,
// a river two cells wide down columns 7 and 8 (the bridge's water), a raised block of 3 x 5 cells at (2, 4) with one stair at its south
// face, and three destinations.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DK_SPRING, DK_STREAM_MOUTH, DK_FORD, FK_STREAM, KIND_RIVER, HEART_HERD, HEART_BED } from './features-k.mjs';
import { roads_make } from './roads-ctx.mjs';
import { land_roads } from './roads.mjs';

export const RW = 16;
export const RH = 20;
export const NR = RW * RH;
export const MW = 8;
export const MH = 20;

export function at(x, y) {
  return y * RW + x;
}

function river_cells() {
  const out = [];
  for (let y = 1; y < RH - 1; y++) out.push(at(7, y), at(8, y));
  return out;
}

// The features' record as far as the trails read it: three destinations (a spring, a stream mouth, a ford), one river body, no stream and
// no escarpment.
export function fake_features() {
  const cells = Int32Array.from(river_cells());
  return {
    ndest: 3, ds_kind: Uint8Array.from([DK_SPRING, DK_STREAM_MOUTH, DK_FORD]), ds_feat: Int32Array.from([0, 1, 2]),
    ds_c: Int32Array.from([at(5, 12), at(12, 6), at(13, 14)]),
    ds_index: Int32Array.from([0, 1, 2]), ds_heart: Uint8Array.from([HEART_BED, HEART_HERD, HEART_HERD]), ds_foot: new Uint8Array(3),
    ls_kind: Uint8Array.from([FK_STREAM, FK_STREAM, KIND_RIVER]), ls_n: Int32Array.from([0, 1, 0]), rid: new Int32Array(NR).fill(-1),
    w: {
      nbodies: 1, body_kind: Uint8Array.from([KIND_RIVER]), body_start: Int32Array.from([0]), body_count: Int32Array.from([cells.length]),
      body_cells: cells, nstreams: 0, st_start: new Int32Array(1), st_count: new Int32Array(1), st_cells: new Int32Array(1),
    },
    nesc: 0, es_south: new Int32Array(1), es_face_start: new Int32Array(1), es_faces: new Int32Array(1),
  };
}

// The realm's arrays: walkable meadow inside the rim, the rim and the river water, a raised block with a stair.
export function fixture() {
  const I = {
    seed: 7, rw: RW, rh: RH, mw: MW, mh: MH, walk: new Uint8Array(NR), ford: new Uint8Array(NR), land: new Uint8Array(NR),
    level: new Uint8Array(NR), comp: new Uint8Array(NR), e: new Int16Array(NR), stair: new Uint8Array(NR),
    coast: new Uint8Array(NR), F: fake_features(),
  };
  for (let c = 0; c < NR; c++) {
    const x = c % RW;
    const y = (c / RW) | 0;
    const rim = x === 0 || y === 0 || x === RW - 1 || y === RH - 1;
    const river = x === 7 || x === 8;
    I.coast[c] = rim ? 1 : 0;
    I.land[c] = rim || river ? 4 : 0;
    I.walk[c] = rim || river ? 0 : 1;
    I.comp[c] = rim || river ? 0 : 1;
  }
  for (let y = 4; y <= 8; y++) for (let x = 2; x <= 4; x++) I.level[at(x, y)] = 1;
  I.stair[at(3, 8)] = 1;
  return I;
}

// The probes: none, or one that refuses what pred says (a named function with its record, as the maker asks).
export function probe_pred(a, b, rec) {
  rec.asked++;
  return rec.pred(a, b);
}

export function no_probes() {
  return { edge_fn: null, edge_rec: null, bank_fn: null, bank_rec: null };
}

export function run(I = fixture(), probes = no_probes()) {
  return land_roads(I, probes);
}

export function record(I = fixture(), probes = no_probes()) {
  return roads_make(I, probes);
}

test('the builder makes a 16 x 20 realm with a river, a block and three destinations', () => {
  const I = fixture();
  assert.equal(I.walk.length, NR);
  assert.equal(I.walk[at(6, 5)], 1);
  assert.equal(I.walk[at(7, 5)], 0);
  assert.equal(I.land[at(8, 5)], 4);
  assert.equal(I.level[at(3, 6)], 1);
  assert.equal(I.F.ndest, 3);
  assert.equal(I.F.w.body_count[0], 36);
});
