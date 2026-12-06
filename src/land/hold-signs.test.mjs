import test from 'node:test';
import assert from 'node:assert/strict';
import { env, held } from './hold-fixture.test.mjs';
import { place_tracks } from './hold-signs.mjs';
import { hold_out_new } from './hold-out.mjs';
import { CW, CH } from './levels-k.mjs';
import { SIGN_TRACKS, PATH_CAP } from './hold-k.mjs';

test('a track runs over the ground from a way in: each sign has at least two points, all on the cell, and a bed on it', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const F = hold_out_new();
  place_tracks(S, F);
  assert.ok(F.npath <= PATH_CAP);
  for (let i = 0; i < F.nsign; i++) {
    assert.equal(F.sg_kind[i], SIGN_TRACKS);
    assert.ok(F.sg_pn[i] >= 2);
    assert.ok(F.sg_tx[i] >= 1 && F.sg_tx[i] <= CW && F.sg_ty[i] >= 1 && F.sg_ty[i] <= CH);
    for (let k = F.sg_p0[i]; k < F.sg_p0[i] + F.sg_pn[i]; k++) assert.ok(F.path_x[k] >= 1 && F.path_x[k] <= CW);
  }
});

test('the same cell gives the same tracks again', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const a = hold_out_new();
  const b = hold_out_new();
  place_tracks(S, a);
  place_tracks(S, b);
  assert.equal(a.nsign, b.nsign);
  assert.deepEqual(Array.from(a.path_x.subarray(0, a.npath)), Array.from(b.path_x.subarray(0, b.npath)));
});
