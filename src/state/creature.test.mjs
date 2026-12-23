// Unit tests of a creature's kind in the place's record (state/creature.mjs): set by the adders, kept by the remover's copy,
// written to the save's record and read back. Run: node --test src/state/creature.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new, game_here } from './game.mjs';
import { game_cr_add, game_cr_token, game_cr_remove_at, creature_new, creature_read, creature_write } from './creature.mjs';
import { cr_spec } from './creature-fixture.mjs';
import { save_new } from '../store/save/record.mjs';
import { CR_MAX, GO_BOLT, TILE_KEY } from '../data/creatures.mjs';

test('a creature added to the place has the kind it was given; the others keep theirs when one leaves', () => {
  const g = game_new();
  game_cr_add(g, cr_spec({ id: 7, sp: 4, x: 3, y: 3 }));
  game_cr_add(g, cr_spec({ id: 8, sp: 0, x: 5, y: 3 }));
  game_cr_add(g, cr_spec({ id: 9, sp: 11, x: 6, y: 3 }));
  const p = game_here(g);
  assert.deepEqual(Array.from(p.cr_sp.subarray(0, 3)), [4, 0, 11]);
  game_cr_remove_at(g, g.slot, 0);
  assert.deepEqual([p.cr_n, p.cr_id[0], p.cr_sp[0], p.cr_id[1], p.cr_sp[1]], [2, 8, 0, 9, 11]);
});

test('a creature of an old save\'s list joins a place with the kind the save has', () => {
  const g = game_new();
  const at = game_cr_token(g, 3, cr_spec({ id: 21, sp: 6, x: 4, y: 5, st: 1, timer: 2 }));
  assert.equal(at, 0);
  assert.deepEqual([g.place[3].cr_sp[0], g.place[3].cr_id[0], g.place[3].cr_st[0]], [6, 21, 1]);
});

test('a bolted creature of an old save\'s list walks to the target the save has; one at ease has none', () => {
  const g = game_new();
  game_cr_token(g, 3, cr_spec({ id: 21, sp: 0, x: 4, y: 5, gone: 1, gone_tile: 12 * TILE_KEY + 9 }));
  game_cr_token(g, 3, cr_spec({ id: 22, sp: 0, x: 6, y: 5, gone: 1 }));
  game_cr_token(g, 3, cr_spec({ id: 23, sp: 0, x: 7, y: 5, gone_tile: 14 }));
  const place = g.place[3];
  assert.deepEqual(Array.from(place.cr_go_part.slice(0, 3)), [GO_BOLT, GO_BOLT, -1]);
  assert.deepEqual(Array.from(place.cr_go_tile.slice(0, 3)), [12 * TILE_KEY + 9, -1, -1]);
});

test('a place keeps sixteen creatures and refuses the next', () => {
  const g = game_new();
  assert.equal(CR_MAX, 16);
  for (let k = 0; k < CR_MAX; k++) assert.equal(game_cr_add(g, cr_spec({ id: k + 1, sp: k, x: 2, y: 2 })), k);
  assert.equal(game_cr_add(g, cr_spec({ id: 99 })), -1);
});

test('a creature written to the save\'s record and read back keeps its kind, at its own cell and slot', () => {
  const g = game_new();
  game_cr_add(g, cr_spec({ id: 7, sp: 4, x: 3, y: 3 }));
  game_cr_add(g, cr_spec({ id: 8, sp: 13, x: 5, y: 3 }));
  const rec = save_new();
  const c = 5 * CR_MAX;
  const p = game_here(g);
  for (let i = 0; i < 2; i++) creature_write(p, i, rec, c);
  assert.deepEqual([rec.pl_cr_sp[c], rec.pl_cr_sp[c + 1], rec.pl_cr_sp[c + 2]], [4, 13, 0]);
  const back = creature_new();
  for (let i = 0; i < 2; i++) creature_read(back, i, rec, c);
  assert.deepEqual([back.cr_id[0], back.cr_sp[0], back.cr_id[1], back.cr_sp[1]], [7, 4, 8, 13]);
});

test('the action count of a Loika\'s next idle beat starts at none, is written, read back and goes with her', () => {
  const g = game_new();
  game_cr_add(g, cr_spec({ id: 7, sp: 0, x: 3, y: 3 }));
  game_cr_add(g, cr_spec({ id: 8, sp: 0, x: 5, y: 3 }));
  const p = game_here(g);
  assert.deepEqual([p.cr_bt[0], p.cr_bt[1]], [0, 0]);
  p.cr_bt[1] = 1234;
  const rec = save_new();
  creature_write(p, 1, rec, 0);
  assert.equal(rec.pl_cr_bt[1], 1234);
  const back = creature_new();
  creature_read(back, 1, rec, 0);
  assert.equal(back.cr_bt[1], 1234);
  game_cr_remove_at(g, g.slot, 0);
  assert.equal(p.cr_bt[0], 1234);
});

test('a creature that came in over the edge keeps its id of 1000000 and a realm id, whole', () => {
  const g = game_new();
  game_cr_add(g, cr_spec({ id: 1000565, sp: 2, x: 4, y: 5, edge_in: 1 }));
  assert.equal(game_here(g).cr_id[0], 1000565);
});

test('a visitor written to the save\'s record and read back has the same id; a realm id is not changed', () => {
  const g = game_new();
  game_cr_add(g, cr_spec({ id: 1000565, sp: 2, x: 4, y: 5, edge_in: 1 }));
  game_cr_add(g, cr_spec({ id: 1024, sp: 4, x: 3, y: 3 }));
  const rec = save_new();
  const p = game_here(g);
  for (let i = 0; i < 2; i++) creature_write(p, i, rec, 0);
  const back = creature_new();
  for (let i = 0; i < 2; i++) creature_read(back, i, rec, 0);
  assert.deepEqual([back.cr_id[0], back.cr_id[1]], [1000565, 1024]);
});
