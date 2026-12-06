// Unit test of the fruit on the ground in the save: the list and each place's next id go through the codec and back; a record of format 7 reads with the places going on after their largest id; the converter
// carries the old save's list and its next id.
// Run: node --test src/state/restore-fruit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { game_new } from './game.mjs';
import { fruit_add, fruit_remove } from './fruit.mjs';
import { load_fruit, write_fruit } from './restore-fruit.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { save_convert } from '../convert/convert.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../data/save-limits.mjs';

test('the fruit on the ground goes through the codec and back: tiles, ids, put flags and the next id of each place', () => {
  const g = game_new();
  fruit_add(g.place[196].fruit, 3, 4, 1);
  fruit_add(g.place[196].fruit, 5, 6, 0);
  fruit_remove(g.place[196].fruit, 0);
  fruit_add(g.place[211].fruit, 7, 8, 1);
  const rec = save_new();
  write_fruit(rec, g);
  assert.equal(rec.fr_count, 2);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  const h = game_new();
  load_fruit(back.record, h);
  assert.deepEqual(h.place[196].fruit, g.place[196].fruit);
  assert.deepEqual(h.place[211].fruit, g.place[211].fruit);
  assert.equal(h.place[196].fruit.next, 2);
});

test('a record of format 7 has no next id: the place goes on after its largest fruit id', () => {
  const rec = save_new();
  rec.fr_count = 1;
  rec.fr_cell[0] = 196;
  rec.fr_id[0] = 9;
  rec.fr_x[0] = 2;
  rec.fr_y[0] = 3;
  const text = JSON.stringify({ ...JSON.parse(codec_write(rec)), format: 7 });
  const back = codec_read(text);
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  const g = game_new();
  load_fruit(back.record, g);
  assert.deepEqual([g.place[196].fruit.count, g.place[196].fruit.next], [1, 10]);
  assert.equal(g.place[195].fruit.count, 0);
});

test('the converter carries the old save\'s fruit and its next id, and no longer lists the id as dropped', () => {
  const old = fix_v10_afoot();
  old.exp.live['100'].fr = [{ id: 4, x: 3, y: 5, put: 1 }];
  old.exp.live['100'].fid = 6;
  const r = save_convert(old, Date.UTC(2026, 11, 1));
  assert.equal(r.err, SAVE_OK);
  assert.equal(r.record.fr_count, 1);
  assert.deepEqual([r.record.fr_cell[0], r.record.fr_id[0], r.record.fr_x[0], r.record.fr_y[0], r.record.fr_put[0], r.record.fr_next[100]], [100, 4, 3, 5, 1, 6]);
  assert.equal(r.dropped.some((d) => d.field === 'exp.live{}.fid'), false);
});
