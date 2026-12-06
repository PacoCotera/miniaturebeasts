import test from 'node:test';
import assert from 'node:assert/strict';
import { hold_out_new, hold_out_clear } from './hold-out.mjs';
import { FIND_CAP, SPAWN_CAP, SIGN_CAP, SIGN_FIND_CAP, PATH_CAP, STRIKE_CAP, TRACE_CAP } from './hold-k.mjs';

test('the record is sized by the caps of hold-k.mjs', () => {
  const F = hold_out_new();
  assert.equal(F.find_x.length, FIND_CAP);
  assert.equal(F.sp_x.length, SPAWN_CAP);
  assert.equal(F.sg_kind.length, SIGN_CAP);
  assert.equal(F.sg_f.length, SIGN_CAP * SIGN_FIND_CAP);
  assert.equal(F.path_x.length, PATH_CAP);
  assert.equal(F.st_x.length, STRIKE_CAP);
  assert.equal(F.tr_x.length, TRACE_CAP);
});

test('clear empties every count and the ground', () => {
  const F = hold_out_new();
  F.nfind = F.nspawn = F.nlm = F.nsign = F.npath = F.ntrace = F.nstrike = 3;
  F.has_ground = 1;
  F.grounds = 2;
  hold_out_clear(F);
  assert.deepEqual([F.nfind, F.nspawn, F.nlm, F.nsign, F.npath, F.ntrace, F.nstrike, F.has_ground, F.grounds], [0, 0, 0, 0, 0, 0, 0, 0, 0]);
});
