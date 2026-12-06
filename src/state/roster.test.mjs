// Unit tests of state/roster.mjs and store/roam.mjs: the realm's creature list in and out of the save's record, and a seed's baked roam file read. Run: node --test src/state/roster.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { roster_new, roster_set, roster_write, roster_move, roster_cave, roster_from_realm, roster_add, roster_young } from './roster.mjs';
import { roam_new, roam_load, ROAM_OK, ROAM_ERR_FORMAT, ROAM_ERR_SIZE } from '../store/roam.mjs';
import { roam_bytes } from '../store/seed-hand.test.mjs';
import { save_new } from '../store/save/record.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { CR_MAX } from '../data/save-limits.mjs';
import { ROAM_T_CREATURES, ROAM_FIELDS } from '../data/seed-file.mjs';
import { PACK_HEADER, PACK_ENTRY, PACK_E_N } from '../data/pack-file.mjs';

test('the list goes out to the record and comes back, field by field', () => {
  const r = roster_new();
  r.count = 3;
  for (let i = 0; i < 3; i++) {
    r.id[i] = 10 + i; r.sp[i] = i; r.cell[i] = 100 + i; r.cv[i] = i % 2; r.bold[i] = 40 + i; r.shed_exp[i] = 3 - i; r.young[i] = 1;
  }
  const rec = save_new();
  roster_write(rec, r);
  assert.equal(rec.cr_count, 3);
  const back = roster_new();
  roster_set(back, rec);
  assert.equal(back.count, 3);
  for (let i = 0; i < 3; i++) assert.deepEqual([back.id[i], back.sp[i], back.cell[i], back.cv[i], back.bold[i], back.shed_exp[i], back.young[i]], [10 + i, i, 100 + i, i % 2, 40 + i, 3 - i, 1]);
});

test('the writers move one creature and go into or out of a cave', () => {
  const r = roster_new();
  r.count = 2;
  roster_move(r, 1, 77);
  roster_cave(r, 1, 1);
  assert.deepEqual([r.cell[0], r.cell[1], r.cv[0], r.cv[1]], [0, 77, 0, 1]);
});

test('a creature that arrives goes last in the list, out of the cave; a full list takes none', () => {
  const r = roster_new();
  assert.equal(roster_add(r, 700, 4, 120, 55), 0);
  roster_young(r, 0);
  assert.deepEqual([r.count, r.id[0], r.sp[0], r.cell[0], r.cv[0], r.bold[0], r.shed_exp[0], r.young[0]], [1, 700, 4, 120, 0, 55, 0, 1]);
  assert.equal(roster_add(r, 701, 4, 120, 9), 1);
  assert.equal(r.young[1], 0);
  r.count = CR_MAX;
  assert.equal(roster_add(r, 702, 4, 120, 9), -1);
  assert.equal(r.count, CR_MAX);
});

test('a roam file puts edges, the gate and the new game\'s list in the realm; none leaves every edge shut', () => {
  const realm = { pass: new Uint8Array(MAP_CELLS).fill(1) };
  roam_new(realm);
  assert.equal(roam_load(realm, null), ROAM_OK);
  assert.equal(realm.edge[5], 255);
  assert.equal(realm.comp.every((cell) => cell === 0), true);
  const bytes = roam_bytes({ seed: 9, gate: 184, edge: new Array(2 * MAP_CELLS).fill(0), cr: [[1, 0, 16, 0, 80, 0, 0], [2, 1, 18, 1, 47, 3, 1]] });
  assert.equal(roam_load(realm, bytes), ROAM_OK);
  assert.equal(realm.gate, 184);
  assert.equal(realm.edge[5], 0);
  assert.equal(realm.comp.every((cell) => cell === 1), true);
  const r = roster_new();
  roster_from_realm(r, realm);
  assert.deepEqual([r.count, r.id[1], r.sp[1], r.cell[1], r.cv[1], r.bold[1], r.shed_exp[1], r.young[1]], [2, 2, 1, 18, 1, 47, 3, 1]);
  assert.equal(roam_load(realm, bytes.subarray(0, bytes.length - 4)), ROAM_ERR_FORMAT);
  assert.equal(roam_load(realm, new Uint8Array(64)), ROAM_ERR_FORMAT);
});

test('a roam file whose creature table is not whole rows is refused', () => {
  const bytes = roam_bytes({ seed: 9, gate: 184, edge: new Array(2 * MAP_CELLS).fill(0), cr: [[1, 0, 16, 0, 80, 0, 0]] });
  new Uint32Array(bytes.buffer, PACK_HEADER + PACK_ENTRY * ROAM_T_CREATURES + PACK_E_N, 1)[0] = ROAM_FIELDS - 1;
  assert.equal(roam_load({}, bytes), ROAM_ERR_SIZE);
});
