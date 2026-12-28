// D9 (review rewrite-save-review-1): an old save's `retSeen` (the returned pods the Companion already took in), `dockSeen` and
// `carryRefused`, and each mibi's `since` and `released`, are carried into the record's dock fields, so the first dock after a
// conversion hands over no pod twice. Run: node --test src/convert/convert_dock.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_idle, fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { REFUSE_FULL, REFUSE_RELEASED } from '../data/dock.mjs';
import { dock_out_new, dock_in_new } from '../state/dock.mjs';
import { station_doc_make, station_wid } from '../platform/station-old-out.mjs';
import { station_in_read } from '../platform/station-old-in.mjs';

const NOW = Date.UTC(2026, 11, 1);
const ID = 'c1';
const SAVE = '{"format":0}';   // the save the dock carries: codec text, which the adapter does not read

// An old save whose Station has let three pods go; the Companion took the first two in.
function old_with_returns() {
  const old = fix_v10_idle();
  old.wid = station_wid(old.seed);
  old.companionId = ID;
  old.retSeen = ['p1', 'p2'];
  old.dockSeen = 4;
  old.carryRefused = [{ seq: 7, id: 3, why: 'full' }, { seq: 8, id: 5, why: 'released' }];
  old.mibis = [
    { id: 3, sp: 0, born: 0, name: 'A', since: 1790000500000, released: false },
    { id: 5, sp: 1, born: 0, name: 'B', released: true },
  ];
  const pod = (n) => ({ id: 'p' + n, sp: 0, g: 'meadow', k: '12', gs: 5, dv: 2 });
  old.st = { wid: old.wid, dockN: 4, turn: 3, mibis: [], returned: [pod(1), pod(2), pod(3)] };
  return old;
}

// What the Station reads as not yet taken in after the Companion's first dock, written from the converted record: the old document is
// what is stored, `out` is what the record says at that dock.
function handed_over(rec, old) {
  const out = dock_out_new();
  out.seed = rec.seed;
  out.ret_seen = rec.ret_seen;
  out.dock_seen = rec.dock_seen;
  const doc = station_doc_make(out, old, { id: ID, at: NOW }, SAVE);
  const inn = dock_in_new();
  assert.equal(station_in_read(doc, ID, inn), 1);
  return inn.ret_n;
}

test('D9: the pods the old save took in are not handed over again at the first dock', () => {
  const old = old_with_returns();
  const res = save_convert(JSON.parse(JSON.stringify(old)), NOW);
  assert.equal(res.err, SAVE_OK);
  assert.equal(handed_over(res.record, old), 1, 'only p3 is new to the Companion');
});

test('the dock count, the refusals, and a mibi\'s arrival and release are carried', () => {
  const res = save_convert(old_with_returns(), NOW);
  assert.equal(res.err, SAVE_OK);
  const r = res.record;
  assert.equal(r.dock_seen, 4);
  assert.equal(r.refused_count, 2);
  assert.deepEqual([r.refused_seq[0], r.refused_id[0], r.refused_why[0]], [7, 3, REFUSE_FULL]);
  assert.deepEqual([r.refused_seq[1], r.refused_id[1], r.refused_why[1]], [8, 5, REFUSE_RELEASED]);
  assert.deepEqual([r.mibi_since[0], r.mibi_released[0], r.mibi_since[1], r.mibi_released[1]], [1790000500, 0, 0, 1]);
  const gone = res.dropped.map((d) => d.field);
  for (const f of ['retSeen', 'dockSeen', 'carryRefused', 'mibis[].since', 'mibis[].released']) assert.ok(!gone.includes(f), f);
});

test('a retSeen that is not the first pods of the Station\'s list marks only the leading run', () => {
  const old = old_with_returns();
  old.retSeen = ['p2'];
  const res = save_convert(old, NOW);
  assert.equal(res.record.ret_seen, 0, 'p1 is not named, so nothing is marked: p2 is handed over again rather than p1 lost');
});

test('an old save with no Station part marks nothing and keeps exp.met', () => {
  const old = fix_v10_afoot();
  old.exp.met = [4, 2];
  const res = save_convert(old, NOW);
  assert.equal(res.err, SAVE_OK);
  assert.equal(res.record.ret_seen, 0);
  assert.deepEqual([res.record.exp_met_count, res.record.exp_met[0], res.record.exp_met[1]], [2, 4, 2]);
  assert.ok(!res.dropped.map((d) => d.field).includes('exp.met'));
});
