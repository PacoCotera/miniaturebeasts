// Unit tests of the step of format 15 to 16 (migrate.mjs): the once-flags as codes with the fruit sign folded in, the places entered as flags, the Calls and the last expedition's places
// at 0, exp_no as exp_own_n, and what the codec refuses of the lifted fields. Run: node --test src/store/save/migrate-16.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_new } from './record.mjs';
import { codec_write, codec_read } from './codec.mjs';
import { SAVE_OK, SAVE_ERR_FIELD, SAVE_ERR_SIZE, SAVE_FORMAT, FOUND_MAX } from '../../data/save-limits.mjs';
import { ONCE_KEY, ONCE_FRUIT, ONCE_TEACH_EATS } from '../../data/once.mjs';
import { once_met } from '../../data/once-met.mjs';
import { TILE_FLAG, TILE_FRUIT } from '../../data/probe-tiles.mjs';

const code_of = (key) => ONCE_KEY.indexOf(key);

// The text of a game of format 15: `found` as the reference's keys, the fruit sign as play_told_fruit, the places entered as a list, exp_no, the fields the record has dropped since,
// and none of the fields that format 16 added.
function text_15(old) {
  const doc = JSON.parse(codec_write(save_new()));
  for (const k of ['pl_calls', 'pl_exp_in', 'pl_last_in', 'found', 'found_count', 'exp_own_n']) delete doc[k];
  doc.format = 15;
  doc.found = old.found;
  doc.found_count = old.found.length;
  doc.entered = old.entered || [];
  doc.entered_count = doc.entered.length;
  doc.play_told_fruit = old.told || 0;
  doc.exp_no = old.exp_no === undefined ? 1 : old.exp_no;
  doc.play_habits = 0; doc.rep_habits = 0; doc.sk_lost_i = -1; doc.sk_lost_press = 0;
  return JSON.stringify(doc);
}

test('a format 15 text reads back with its keys as codes in the order spent, the fruit sign folded in and an unknown key dropped', () => {
  const back = codec_read(text_15({ found: ['teach:eats', 'sign:t', 'no such key', 'met:flag'], told: 1, entered: [5, 9], exp_no: 4 }));
  assert.equal(back.err, SAVE_OK);
  const r = back.record;
  assert.equal(r.format, SAVE_FORMAT);
  assert.equal(r.found_count, 5);
  assert.deepEqual(Array.from(r.found.slice(0, 6)), [ONCE_TEACH_EATS, code_of('sign:t'), once_met(TILE_FLAG), ONCE_FRUIT, once_met(TILE_FRUIT), 0]);
  assert.deepEqual([r.pl_exp_in[5], r.pl_exp_in[9], r.pl_exp_in[6]], [1, 1, 0]);
  assert.equal(r.exp_own_n, 4);
  assert.equal(r.pl_calls.some((v) => v !== 0), false, 'a format 15 record never held the Calls made');
  assert.equal(r.pl_last_in.some((v) => v !== 0), false, 'nor the places of the last expedition');
});

test('the fruit sign is not spent twice, and not spent at all when the text says it was not told', () => {
  const had = codec_read(text_15({ found: ['fruithelp', 'met:fruit'], told: 1 })).record;
  assert.deepEqual([had.found_count, had.found[0], had.found[1]], [2, ONCE_FRUIT, once_met(TILE_FRUIT)]);
  const not = codec_read(text_15({ found: ['tuft'], told: 0 })).record;
  assert.deepEqual([not.found_count, not.found[0]], [1, code_of('tuft')]);
});

test('a format 15 text with no flags reads back with none, and an empty key is no flag', () => {
  const r = codec_read(text_15({ found: [] })).record;
  assert.equal(r.found_count, 0);
  assert.equal(r.exp_own_n, 1);
  const blank = codec_read(text_15({ found: ['', 'tuft'] })).record;
  assert.deepEqual([blank.found_count, blank.found[0]], [1, code_of('tuft')]);
});

test('the lifted fields are refused as the old codec refused them: a key that is not text, a cell off the map, a list too long', () => {
  assert.equal(codec_read(text_15({ found: [7] })).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_15({ found: ['tuft'], entered: [400] })).err, SAVE_ERR_FIELD);
  assert.equal(codec_read(text_15({ found: new Array(FOUND_MAX + 1).fill('tuft') })).err, SAVE_ERR_SIZE);
  assert.equal(codec_read(text_15({ found: ['tuft'], exp_no: 1.5 })).err, SAVE_ERR_FIELD);
});

test('a text of format 16 holds `found` as codes and reads as it is written', () => {
  const rec = save_new();
  rec.found_count = 2;
  rec.found[0] = ONCE_TEACH_EATS;
  rec.found[1] = ONCE_FRUIT;
  rec.pl_calls[3] = 200;
  rec.pl_exp_in[4] = 1;
  rec.pl_last_in[5] = 1;
  rec.exp_own_n = 6;
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, SAVE_OK);
  assert.deepEqual([back.record.found_count, back.record.found[0], back.record.found[1]], [2, ONCE_TEACH_EATS, ONCE_FRUIT]);
  assert.deepEqual([back.record.pl_calls[3], back.record.pl_exp_in[4], back.record.pl_last_in[5], back.record.exp_own_n], [200, 1, 1, 6]);
});
