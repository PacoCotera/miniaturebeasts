// Unit tests of the step of format 46 to 47 (migrate.mjs): where her partner stands in each place and whether she stays there (pl_pt_* of
// record.mjs) round-trip, and a format 46 text reads with her on no tile and not staying.
// Run: node --test src/store/save/migrate-47.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { game_new } from '../../state/game.mjs';
import { write_place, load_place } from '../../state/restore-place.mjs';
import { SAVE_OK, SAVE_FORMAT } from '../../data/save-limits.mjs';

test('her partner\'s tile and stay flag round-trip', () => {
  const rec = save_new();
  rec.pl_pt_x[137] = 6;
  rec.pl_pt_y[137] = 3;
  rec.pl_pt_stay[137] = 1;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.equal(back.record.format, SAVE_FORMAT);
  assert.deepEqual([back.record.pl_pt_x[137], back.record.pl_pt_y[137], back.record.pl_pt_stay[137]], [6, 3, 1]);
});

test('a format 46 text reads with her on no tile and not staying: at his heel', () => {
  const doc = JSON.parse(codec_write(save_new()));
  delete doc.pl_pt_x;
  delete doc.pl_pt_y;
  delete doc.pl_pt_stay;
  doc.format = 46;
  const old = codec_read(JSON.stringify(doc));
  assert.equal(old.err, SAVE_OK);
  assert.equal(old.record.format, SAVE_FORMAT);
  assert.deepEqual([old.record.pl_pt_x[137], old.record.pl_pt_y[137], old.record.pl_pt_stay[137]], [-1, -1, 0]);
});

test('a place writes her tile into the record and takes it back', () => {
  const game = game_new();
  const place = game.place[137];
  [place.pt_x, place.pt_y, place.pt_stay] = [4, 2, 1];
  const rec = save_new();
  write_place(rec, game, 137);
  assert.deepEqual([rec.pl_pt_x[137], rec.pl_pt_y[137], rec.pl_pt_stay[137]], [4, 2, 1]);
  const next = game_new();
  load_place(rec, next, 137);
  assert.deepEqual([next.place[137].pt_x, next.place[137].pt_y, next.place[137].pt_stay], [4, 2, 1]);
});
