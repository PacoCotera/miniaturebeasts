// Format 16: an old save's once-flags (`found`), the Calls made in each place (`exp.callsAt`), the places entered on this expedition
// (`exp.entered`) and on the last (`regions[0].map.lastEntered`) are carried into the record, and what is dropped says why.
// Run: node --test src/convert/convert_visits.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { DROPPED } from './dropped.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_ERR_SIZE, FOUND_MAX } from '../data/save-limits.mjs';
import { ONCE_KEY, ONCE_TEACH_EATS } from '../data/once.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_FLAG } from '../data/probe-tiles.mjs';

const NOW = Date.UTC(2026, 11, 1);
const conv = (old) => save_convert(old, NOW);
const dropped_of = (out, field) => out.dropped.find((d) => d.field === field);

test('found: each key is its code, in the order spent; a key with no code is counted under its own row and never refuses the save', () => {
  const old = fix_v10_afoot();
  old.found = ['met:flag', 'teach:eats', 'a key no build wrote', 'shield'];
  const out = conv(old);
  assert.equal(out.err, SAVE_OK);
  assert.equal(out.record.found_count, 3);
  assert.deepEqual(Array.from(out.record.found.slice(0, 4)), [once_met(TILE_FLAG), ONCE_TEACH_EATS, ONCE_KEY.indexOf('shield'), 0]);
  const row = dropped_of(out, 'found[] (a key with no code)');
  assert.deepEqual([row.count, row.listed], [1, 1]);
});

test('found: a key that is not text, or a list over its room, is refused', () => {
  const field = fix_v10_afoot();
  field.found = [5];
  assert.equal(conv(field).err, SAVE_ERR_FIELD);
  const size = fix_v10_afoot();
  size.found = new Array(FOUND_MAX + 1).fill('shield');
  assert.equal(conv(size).err, SAVE_ERR_SIZE);
});

test('exp.callsAt: the Calls of each place go to the cell; a count stops at 255 and a key that is not a cell is counted dropped', () => {
  const old = fix_v10_afoot();
  old.exp.callsAt = { 100: 3, 101: 52, 99: 300, nothere: 2 };
  const out = conv(old);
  assert.equal(out.err, SAVE_OK);
  assert.deepEqual([out.record.pl_calls[100], out.record.pl_calls[101], out.record.pl_calls[99], out.record.pl_calls[98]], [3, 52, 255, 0]);
  const row = dropped_of(out, 'exp.callsAt{} (a key that is not a place cell)');
  assert.deepEqual([row.count, row.listed], [1, 1]);
  assert.equal(dropped_of(out, 'exp.callsAt'), undefined, 'the callsAt row is carried now');
});

test('exp.entered and the map\'s lastEntered go to the two flags of the places', () => {
  const old = fix_v10_afoot();
  old.exp.entered = [100, 101];
  old.regions[0].map.lastEntered = [99, 101];
  const out = conv(old);
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.deepEqual([r.pl_exp_in[99], r.pl_exp_in[100], r.pl_exp_in[101]], [0, 1, 1]);
  assert.deepEqual([r.pl_last_in[99], r.pl_last_in[100], r.pl_last_in[101]], [1, 0, 1]);
  assert.equal(dropped_of(out, 'regions[].map.lastEntered'), undefined, 'the lastEntered row is carried now');
});

test('a cell off the map in entered or lastEntered is refused', () => {
  const a = fix_v10_afoot();
  a.exp.entered = [400];
  assert.equal(conv(a).err, SAVE_ERR_FIELD);
  const b = fix_v10_afoot();
  b.regions[0].map.lastEntered = [-1];
  assert.equal(conv(b).err, SAVE_ERR_FIELD);
});

test('the rows of what is not carried: lastTrail is on purpose, exp.trail and day.pend.trail are carried (format 29), seenAt is carried but for her kind', () => {
  const row = (field) => DROPPED.find((r) => r[0] === field);
  assert.equal(row('regions[].map.lastTrail')[1], 0);
  assert.match(row('regions[].map.lastTrail')[2], /reads it nowhere/);
  assert.equal(row('exp.trail'), undefined);
  assert.equal(row('day.pend.trail'), undefined);
  assert.equal(row('seenAt'), undefined);
  assert.equal(row('seenAt{}.x'), undefined);
  assert.equal(row('exp.callsAt'), undefined);
  assert.equal(row('regions[].map.lastEntered'), undefined);
});
