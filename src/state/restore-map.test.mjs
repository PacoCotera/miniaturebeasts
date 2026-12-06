// Unit tests of state/restore-map.mjs for the target (format 27) and the Loika he is finding (28): each goes into the record and comes
// back from it.
// Run: node --test src/state/restore-map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load_map, write_map } from './restore-map.mjs';
import { game_new, game_set_target, game_set_target_who } from './game.mjs';
import { save_new } from '../store/save/record.mjs';

test('the target is written to the record and read back, and none is kept as none', () => {
  const game = game_new();
  const rec = save_new();
  write_map(rec, game);
  assert.equal(rec.target_cell[0], -1);
  game_set_target(game, 211);
  write_map(rec, game);
  assert.equal(rec.target_cell[0], 211);
  const back = game_new();
  load_map(rec, back);
  assert.equal(back.target, 211);
  game_set_target(game, -1);
  write_map(rec, game);
  load_map(rec, back);
  assert.equal(back.target, -1);
});

test('the Loika he is finding is written to the record and read back, and none is kept as none', () => {
  const game = game_new();
  const rec = save_new();
  write_map(rec, game);
  assert.equal(rec.target_who[0], -1);
  game_set_target_who(game, 87);
  write_map(rec, game);
  assert.deepEqual([rec.target_cell[0], rec.target_who[0]], [-1, 87]);
  const back = game_new();
  load_map(rec, back);
  assert.deepEqual([back.target, back.target_who], [-1, 87]);
  game_set_target(game, 211);
  write_map(rec, game);
  load_map(rec, back);
  assert.deepEqual([back.target, back.target_who], [211, -1]);
});
