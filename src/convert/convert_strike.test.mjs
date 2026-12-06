// Tests of the converter's strikes (rewrite-weather-strikes-2): the stray, the map's warned strike, the pass's flag, the last hit, the
// hits, a place's warned strike and the stones struck of an old save.
// Synthetic saves only. Run: node --test src/convert/convert_strike.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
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
  assert.deepEqual([r.sk_ps_count, r.sk_ps_cell[0], r.sk_ps_x[0], r.sk_ps_y[0], r.sk_ps_at[0], r.sk_ps_peak[0]], [1, 196, 6, 6, 42, 1]);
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
  assert.equal(r.sk_stray_on + r.sk_ms_on + r.sk_ps_count + r.sk_pass + r.sk_hits + r.ss_count, 0);
  assert.equal(r.sk_hit_at, HIT_NEVER);
  assert.deepEqual(unlisted(out), []);
});

test('every place keeps its own warned strike, in the order of the cells', () => {
  const out = conv(with_strikes((s) => { s.exp.live['5'] = { strike: { x: 1, y: 1, at: 9, peak: false } }; }));
  assert.equal(out.err, SAVE_OK);
  assert.equal(out.record.sk_ps_count, 2);
  assert.deepEqual([out.record.sk_ps_cell[0], out.record.sk_ps_at[0], out.record.sk_ps_cell[1], out.record.sk_ps_at[1]], [5, 9, 196, 42]);
  assert.deepEqual(unlisted(out), []);
});

test('the dark Probe, what it cost and the skulls are carried; a skull under a cave stays left out', () => {
  const s = with_strikes((x) => {
    x.exp.dark = 1;
    x.exp.darkRep = { dropped: 2, lost: [{ k: 'e', text: '3 Energy' }, { k: 's', text: '2 Essence' }] };
    x.regions[0].map.skulls = { 196: 1, 88: '88', 12: 'c:12' };
  });
  const out = conv(s);
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.deepEqual([r.sk_dark, r.sk_dark_pods, r.sk_dark_e, r.sk_dark_d, r.sk_dark_s], [1, 2, 3, 0, 2]);
  assert.deepEqual([r.sk_skull[196], r.sk_skull[88], r.sk_skull[12]], [1, 1, 0]);
  assert.deepEqual(unlisted(out), []);
  for (const f of ['exp.dark', 'exp.darkRep', 'regions[].map.skulls']) assert.equal(out.dropped.some((d) => d.field === f), false, f);
  assert.equal(out.dropped.some((d) => d.field === 'regions[].map.skulls (a skull under a cave)'), true);
});

test('a stray of a scope the reference does not have is an error', () => {
  assert.notEqual(conv(with_strikes((s) => { s.exp.stray.scope = 'sky'; })).err, SAVE_OK);
});
