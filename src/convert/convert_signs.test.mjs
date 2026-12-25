// Unit tests of the converter's part for a place's signs (convert_map.mjs map_signs): the kinds of tracks and the turn of the reading are
// carried (format 22), with a slow beat and a charged stone (format 38); the rest of a sign is counted, an empty reading keeps nothing.
// Run: node --test src/convert/convert_signs.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK } from '../data/save-limits.mjs';
import { SWEEP_BEAT, SWEEP_BOLT } from '../data/map.mjs';

const NOW = Date.UTC(2026, 11, 1);
const old_with = (signs) => { const o = fix_v10_afoot(); o.regions[0].map.signs = signs; return save_convert(o, NOW); };
const dropped = (out, field) => (out.dropped.find((d) => d.field === field) || { count: 0 }).count;

test('a sign\'s tracks are one bit a kind and its turn; a sign with none keeps no reading', () => {
  const out = old_with({
    154: { t: 9, tr: [0, 2, 2], b: 0, k: 0, d: 0, g: 0, pd: 0 },
    155: { t: 8, tr: [], b: 0, k: 0, d: 1, g: 0, pd: 0 },
  });
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.deepEqual([r.pl_tracks[154], r.pl_tracks_turn[154]], [0b101, 9]);
  assert.deepEqual([r.pl_tracks[155], r.pl_signs[155], r.pl_tracks_turn[155]], [0, 0, 0]);
  assert.equal(dropped(out, 'regions[].map.signs'), 1, 'the deep read of 155 is not carried');
  assert.ok(out.dropped.every((d) => d.listed === 1), 'a field with no row in dropped.mjs');
});

test('a sign\'s slow beat and charged stone are carried with the turn of the sweep, with or without tracks', () => {
  const out = old_with({
    154: { t: 9, tr: [], b: 1, k: 0, d: 0, g: 0, pd: 0 },
    155: { t: 8, tr: [1], b: 1, k: 1, d: 0, g: 0, pd: 0 },
    156: { t: 7, tr: [], b: 0, k: 1, d: 0, g: 0, pd: 1 },
  });
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.deepEqual([r.pl_signs[154], r.pl_tracks[154], r.pl_tracks_turn[154]], [SWEEP_BEAT, 0, 9]);
  assert.deepEqual([r.pl_signs[155], r.pl_tracks[155], r.pl_tracks_turn[155]], [SWEEP_BEAT | SWEEP_BOLT, 0b10, 8]);
  assert.deepEqual([r.pl_signs[156], r.pl_tracks_turn[156]], [SWEEP_BOLT, 7]);
  assert.equal(dropped(out, 'regions[].map.signs'), 1, 'only the pod of 156 is counted');
  assert.ok(out.dropped.every((d) => d.listed === 1), 'a field with no row in dropped.mjs');
});

test('a kind past the rewrite\'s and a key that is no place are counted', () => {
  const out = old_with({ 154: { t: 9, tr: [3, 99], b: 0, k: 0, d: 0, g: 0, pd: 0 }, 9999: { t: 1, tr: [1] }, cave: { t: 1, tr: [1] } });
  assert.equal(out.err, SAVE_OK);
  assert.equal(out.record.pl_tracks[154], 0b1000);
  assert.equal(dropped(out, 'regions[].map.signs{}.tr (a kind the rewrite has no number for)'), 1);
  assert.equal(dropped(out, 'regions[].map.signs{} (a key that is not a place cell)'), 2);
  assert.ok(out.dropped.every((d) => d.listed === 1), 'a field with no row in dropped.mjs');
});
