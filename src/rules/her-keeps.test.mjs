// Unit tests of where she keeps (rules/her.mjs): her page's rows by haunt, the parts of day noted there, her bed under its own word. Run:
// node --test src/rules/her-keeps.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { her_record_new, her_fill } from './her.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { HINT_REED, HINT_BED } from '../data/diet.mjs';
import { game_new } from '../state/game.mjs';
import { her_keep_put, her_bed_seen_put } from '../state/her.mjs';

const PARTS = her_record_new().keep_haunt.length;   // the parts of day, and the most rows
const realm = { land: new Uint8Array(MAP_CELLS).fill(1) };

test('a Loika with no haunt noted has no rows', () => {
  const out = her_record_new();
  her_fill(out, game_new(), realm, 4);
  assert.equal(out.keep_n, 0);
});

test('parts of the same haunt share a row, in the order of the day, and her bed is a row of its own', () => {
  const g = game_new();
  her_keep_put(g.her, 4, 3, 12 * 256 + 10, HINT_REED);
  her_keep_put(g.her, 4, 1, 12 * 256 + 11, HINT_REED);
  her_keep_put(g.her, 4, 5, 9 * 256 + 9, HINT_BED);
  const out = her_record_new();
  her_fill(out, g, realm, 4);
  assert.equal(out.keep_n, 2);
  assert.equal(out.keep_haunt[0], HINT_REED);
  assert.equal(out.keep_parts[0], (1 << 1) | (1 << 3));
  assert.equal(out.keep_haunt[1], HINT_BED);
  assert.equal(out.keep_parts[1], 1 << 5);
  her_fill(out, g, realm, 5);
  assert.equal(out.keep_n, 0);
});

test('her bed seen is a row of "her bed" with no part, after the rows of the parts (herKeeps :6820)', () => {
  const g = game_new();
  her_keep_put(g.her, 4, 3, 12 * 256 + 10, HINT_REED);
  her_bed_seen_put(g.her, 4);
  const out = her_record_new();
  her_fill(out, g, realm, 4);
  assert.deepEqual([out.keep_n, out.keep_haunt[0], out.keep_haunt[1], out.keep_parts[1]], [2, HINT_REED, HINT_BED, 0]);
});

test('her bed seen and kept at a part is one row, with the part', () => {
  const g = game_new();
  her_keep_put(g.her, 4, 5, 9 * 256 + 9, HINT_BED);
  her_bed_seen_put(g.her, 4);
  const out = her_record_new();
  her_fill(out, g, realm, 4);
  assert.deepEqual([out.keep_n, out.keep_haunt[0], out.keep_parts[0]], [1, HINT_BED, 1 << 5]);
});

test('five haunts over the six parts and her bed seen: six rows, one for each kind and the most her page holds', () => {
  const g = game_new();
  for (let part = 0; part < PARTS; part++) her_keep_put(g.her, 4, part, 9 * 256 + part, HINT_REED + (part % 5));
  her_bed_seen_put(g.her, 4);
  const out = her_record_new();
  her_fill(out, g, realm, 4);
  assert.equal(out.keep_n, PARTS);
  assert.equal(out.keep_haunt[out.keep_n - 1], HINT_BED);
});
