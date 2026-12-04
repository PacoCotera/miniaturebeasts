// Tests of the realm's reader: the baked realm loads whole, a realm of another format or size is refused, and the neighbours and distances
// between cells are the reference's.
// Run: node --test src/store/realm.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { realm_load, REALM_OK, REALM_ERR_FORMAT, REALM_ERR_SIZE } from './realm.mjs';
import { realm_bytes } from './seed-hand.test.mjs';
import { realm_neighbour, realm_cheb, realm_start_index } from '../state/realm.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT } from '../data/walk.mjs';
import { REALM_T_LAND } from '../data/seed-file.mjs';
import { PACK_HEADER, PACK_ENTRY, PACK_E_N } from '../data/pack-file.mjs';

const bytes = realm_bytes(JSON.parse(readFileSync(new URL('../../baked/realm.json', import.meta.url), 'utf8')));

test('the baked realm loads whole, with the first start\'s places and the cells each reaches', () => {
  const r = realm_load(bytes);
  assert.equal(r.err, REALM_OK);
  assert.equal(r.realm.start_n, 5);
  assert.deepEqual(Array.from(r.realm.start_cell.subarray(0, 5)), [29, 196, 72, 31, 316]);
  const at = realm_start_index(r.realm, 196);
  assert.equal(at, 1);
  assert.equal(r.realm.reach_n[at], 15);
  assert.equal(r.realm.reach[at * 25], 196);
});

test('a file that is not whole, or has a table of another length, is refused with a code', () => {
  assert.equal(realm_load(bytes.subarray(0, bytes.length - 4)).err, REALM_ERR_FORMAT);
  const short = Uint8Array.from(bytes);
  new Uint32Array(short.buffer, PACK_HEADER + PACK_ENTRY * REALM_T_LAND + PACK_E_N, 1)[0] -= 1;   // the land table one number short
  assert.equal(realm_load(short).err, REALM_ERR_SIZE);
});

test('the neighbours and the distance between cells are the reference\'s stepCell and cheb', () => {
  const r = realm_load(bytes).realm;
  assert.equal(realm_neighbour(r, 196, DIR_RIGHT), 197);
  assert.equal(realm_neighbour(r, 196, DIR_LEFT), 195);
  assert.equal(realm_neighbour(r, 196, DIR_UP), 180);
  assert.equal(realm_neighbour(r, 196, DIR_DOWN), 212);
  assert.equal(realm_neighbour(r, 0, DIR_LEFT), -1);
  assert.equal(realm_neighbour(r, 15, DIR_RIGHT), -1);
  assert.equal(realm_neighbour(r, 3, DIR_UP), -1);
  assert.equal(realm_cheb(196, 198), 2);
  assert.equal(realm_cheb(196, 148), 3);
});
