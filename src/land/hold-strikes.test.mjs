import test from 'node:test';
import assert from 'node:assert/strict';
import { env, held } from './hold-fixture.test.mjs';
import { place_traces, place_strikes } from './hold-strikes.mjs';
import { hold_out_new } from './hold-out.mjs';
import { CW, CH } from './levels-k.mjs';
import { STRIKE_CAP, TRACE_CAP, STRIKE_APART } from './hold-k.mjs';

test('the marks lie on tiles of the cell, apart from each other, and no more than the cap', () => {
  const E = env();
  for (let k = 0; k < 2; k++) {
    const S = held(E.cells[k][0], E.cells[k][1], 3);
    const F = hold_out_new();
    S.F.nfind = 0;
    place_strikes(S, F);
    assert.ok(F.nstrike <= STRIKE_CAP);
    for (let i = 0; i < F.nstrike; i++) {
      assert.ok(F.st_x[i] >= 1 && F.st_x[i] <= CW && F.st_y[i] >= 1 && F.st_y[i] <= CH);
      for (let j = 0; j < i; j++) {
        assert.ok(Math.abs(F.st_x[i] - F.st_x[j]) + Math.abs(F.st_y[i] - F.st_y[j]) >= STRIKE_APART);
      }
    }
  }
});

test('traces are one of each kind the place marks, on a free tile', () => {
  const E = env();
  const S = held(E.cells[0][0], E.cells[0][1], 3);
  const F = hold_out_new();
  place_traces(S, F);
  assert.ok(F.ntrace <= TRACE_CAP);
  assert.ok(F.ntrace <= (S.G.dp_mark[S.c] === 1 ? 1 : 0) + (S.G.bc_mark[S.c] === 1 ? 1 : 0));
  for (let i = 0; i < F.ntrace; i++) assert.ok(F.tr_x[i] >= 1 && F.tr_x[i] <= CW && F.tr_y[i] >= 1 && F.tr_y[i] <= CH);
});
