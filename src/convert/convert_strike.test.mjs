// Tests of the converter's strikes (rewrite-weather-strikes-2): the stray, the map's warned strike, the pass's flag, the last hit, the
// hits, a place's warned strike and the stones struck of an old save.
// Synthetic saves only. Run: node --test src/convert/convert_strike.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_afoot } from './fixtures.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { SCOPE_PLACE, SCOPE_MAP, HIT_NEVER } from '../data/strike.mjs';

const conv = (o) => save_convert(o, Date.UTC(2026, 11, 1));
const unlisted = (out) => out.dropped.filter((d) => !d.listed).map((d) => d.field);

function with_strikes(extra) {
  const s = fix_v10_afoot();
  s.exp.stray = { at: 41, scope: 'patch', cell: 196, x: 7, y: 3 };
  s.exp.mstrike = { c: 88, at: 40 };
  s.exp.passWarned = 1;
  s.exp.hitAt = 30;
  s.exp.stats = { hits: 2, maxLvl: 3, stormActs: 9 };
  s.exp.live = s.exp.live || {};
  s.exp.live['196'] = { ...(s.exp.live['196'] || {}), strike: { x: 6, y: 6, at: 42, peak: true }, struck: { k3: 1, k0: 1 } };
  if (extra) extra(s);
  return s;
}

test('the stray, the warned strikes, the pass, the last hit, the hits and the struck stones are carried', () => {
  const out = conv(with_strikes());
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.deepEqual([r.sk_stray_on, r.sk_stray_at, r.sk_stray_scope], [1, 41, SCOPE_PLACE]);
  assert.deepEqual([r.sk_stray_cell, r.sk_stray_x, r.sk_stray_y], [196, 7, 3]);
  assert.deepEqual([r.sk_ms_on, r.sk_ms_cell, r.sk_ms_at], [1, 88, 40]);
  assert.deepEqual([r.sk_ps_on, r.sk_ps_cell, r.sk_ps_x, r.sk_ps_y, r.sk_ps_at, r.sk_ps_peak], [1, 196, 6, 6, 42, 1]);
  assert.deepEqual([r.sk_pass, r.sk_hit_at, r.sk_hits], [1, 30, 2]);
  assert.equal(r.ss_count, 2);
  assert.deepEqual([r.ss_cell[0], r.ss_n[0], r.ss_cell[1], r.ss_n[1]], [196, 3, 196, 0]);
  assert.deepEqual(unlisted(out), []);
  const carried = ['exp.stray', 'exp.mstrike', 'exp.passWarned', 'exp.hitAt', 'exp.live{}.strike', 'exp.live{}.struck'];
  for (const f of carried) assert.equal(out.dropped.some((d) => d.field === f), false, f);
  assert.equal(out.dropped.find((d) => d.field === 'exp.stats (all but hits)').count, 2);
});

test('a stray aimed at the map reads as the map\'s scope', () => {
  const out = conv(with_strikes((s) => { s.exp.stray = { at: 5, scope: 'map', cell: 99, x: 0, y: 0 }; }));
  assert.equal(out.err, SAVE_OK);
  assert.deepEqual([out.record.sk_stray_scope, out.record.sk_stray_cell], [SCOPE_MAP, 99]);
});

test('an expedition with no strike leaves the record at its start values, the last hit at -99', () => {
  const s = fix_v10_afoot();
  s.exp.hitAt = -99;
  s.exp.stats = { hits: 0 };
  const out = conv(s);
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.equal(r.sk_stray_on + r.sk_ms_on + r.sk_ps_on + r.sk_pass + r.sk_hits + r.ss_count, 0);
  assert.equal(r.sk_hit_at, HIT_NEVER);
  assert.deepEqual(unlisted(out), []);
});

test('the place he stands in keeps its warned strike; another place\'s is listed as left out', () => {
  const out = conv(with_strikes((s) => {
    s.exp.live['5'] = { strike: { x: 1, y: 1, at: 9, peak: false } };
    s.exp.patch = { ...s.exp.patch, key: '196' };
  }));
  assert.equal(out.err, SAVE_OK);
  assert.equal(out.record.sk_ps_cell, 196);
  assert.equal(out.dropped.find((d) => d.field === 'exp.live{}.strike (a second place\'s)').count, 1);
  assert.deepEqual(unlisted(out), []);
});

test('a stray of a scope the reference does not have is an error', () => {
  assert.notEqual(conv(with_strikes((s) => { s.exp.stray.scope = 'sky'; })).err, SAVE_OK);
});
