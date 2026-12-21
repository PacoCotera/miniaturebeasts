// Sharpening her young's bars with Data: the price, the two a day across the day's turn, the refusals (which take nothing), a square
// sharpened and later watched (the bar narrows once), and a save of before reading.
// Run: node --test src/rules/sharpen.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { SET_SEEDS } from '../data/sets.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { MAT_D } from '../data/hold.mjs';
import { HAB_SLEEP, HAB_CALM, HAB_SHAKE, GOT_COAT, GOT_FACE, REC_NOTED, REC_SHARP_COAT, REC_SHARP_FACE } from '../data/habit.mjs';
import { SHARPEN_PRICE, SHARPEN_PER_DAY, SHARP_DONE, SHARP_NOTHING, SHARP_TWICE, SHARP_SHORT } from '../data/her.mjs';
import { game_new } from '../state/game.mjs';
import { night_rec_set, night_rec } from '../state/night.mjs';
import { her_record_new, her_fill } from './her.mjs';
import { young_width, YOUNG_TINT, YOUNG_EYES } from './young.mjs';
import { sharpen_bar, sharpen_left } from './sharpen.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { load_pages, write_pages } from '../state/restore-pages.mjs';

const realm = { land: new Uint8Array(MAP_CELLS).fill(1), seed: SET_SEEDS[3] };
const ID = 40;

function game_with(data, habits) {
  const g = game_new();
  g.hold.mat[MAT_D] = data;
  g.night.named[ID] = 1;   // a page is a named one's
  g.night.name_no[ID] = 1;
  for (const hab of habits) night_rec_set(g.night, ID, hab, REC_NOTED);
  return g;
}

function page(g) {
  const rec = her_record_new();
  her_fill(rec, g, realm, ID);
  return rec;
}

test('one sharpening costs the price in Data, fills the next empty coat square and narrows the tint bar one step', () => {
  const g = game_with(5, [HAB_SHAKE, HAB_SLEEP]);
  assert.deepEqual([page(g).tint_n, page(g).eyes_n], [7, 7]);
  assert.equal(sharpen_bar(g, ID, YOUNG_TINT), SHARP_DONE);
  assert.equal(g.hold.mat[MAT_D], 5 - SHARPEN_PRICE);
  assert.equal(night_rec(g.night, ID, HAB_SHAKE) & REC_SHARP_COAT, REC_SHARP_COAT, 'the page\'s first habit, shake');
  assert.equal(night_rec(g.night, ID, HAB_SLEEP) & REC_SHARP_COAT, 0);
  assert.equal(night_rec(g.night, ID, HAB_SHAKE) & GOT_COAT, 0, 'not watched');
  assert.deepEqual([page(g).tint_n, page(g).eyes_n], [young_width(1), 7]);
  assert.equal(sharpen_bar(g, ID, YOUNG_EYES), SHARP_DONE);
  assert.equal(night_rec(g.night, ID, HAB_SHAKE) & REC_SHARP_FACE, REC_SHARP_FACE);
  assert.deepEqual([page(g).tint_n, page(g).eyes_n], [young_width(1), young_width(1)]);
});

test('two a day, counted on the game\'s day: the third is refused and takes nothing; the next day gives two again', () => {
  const g = game_with(9, [HAB_SHAKE, HAB_CALM, HAB_SLEEP]);
  g.days = 3;
  assert.equal(page(g).sharp_left, SHARPEN_PER_DAY);
  assert.equal(sharpen_bar(g, ID, YOUNG_TINT), SHARP_DONE);
  assert.equal(page(g).sharp_left, 1);
  assert.equal(sharpen_bar(g, ID, YOUNG_TINT), SHARP_DONE);
  assert.equal(page(g).sharp_left, 0);
  const before = [g.hold.mat[MAT_D], night_rec(g.night, ID, HAB_SLEEP)];
  assert.equal(sharpen_bar(g, ID, YOUNG_EYES), SHARP_TWICE);
  assert.deepEqual([g.hold.mat[MAT_D], night_rec(g.night, ID, HAB_SLEEP)], before);
  g.days = 4;
  assert.equal(sharpen_left(g), SHARPEN_PER_DAY);
  assert.equal(sharpen_bar(g, ID, YOUNG_EYES), SHARP_DONE);
  assert.equal(sharpen_left(g), 1);
});

test('refusals take nothing: no noted habit, no empty square left, no Data', () => {
  const none = game_with(3, []);
  assert.equal(sharpen_bar(none, ID, YOUNG_TINT), SHARP_NOTHING);
  const full = game_with(3, [HAB_SLEEP]);
  night_rec_set(full.night, ID, HAB_SLEEP, GOT_COAT);
  assert.equal(sharpen_bar(full, ID, YOUNG_TINT), SHARP_NOTHING, 'her coat is already watched');
  assert.equal(sharpen_bar(full, ID, YOUNG_EYES), SHARP_DONE, 'her face is not');
  assert.equal(sharpen_bar(full, ID, YOUNG_EYES), SHARP_NOTHING, 'and now it is filled');
  const poor = game_with(0, [HAB_SLEEP]);
  assert.equal(sharpen_bar(poor, ID, YOUNG_TINT), SHARP_SHORT);
  assert.equal(night_rec(poor.night, ID, HAB_SLEEP), REC_NOTED);
  assert.equal(sharpen_left(poor), SHARPEN_PER_DAY);
  assert.equal(none.hold.mat[MAT_D], 3);
});

test('a refusal for nothing to sharpen comes before the day\'s count and the Data', () => {
  const g = game_with(0, []);
  g.her.sharp_day = g.days;
  g.her.sharp_n = SHARPEN_PER_DAY;
  assert.equal(sharpen_bar(g, ID, YOUNG_TINT), SHARP_NOTHING);
});

test('a square sharpened and later watched counts once: the bar does not narrow twice, and the square is the watched one', () => {
  const g = game_with(5, [HAB_SLEEP, HAB_CALM]);
  assert.equal(sharpen_bar(g, ID, YOUNG_TINT), SHARP_DONE);   // calm's coat (the page's order: shake, calm, sleep)
  const narrowed = page(g).tint_n;
  assert.equal(narrowed, young_width(1));
  night_rec_set(g.night, ID, HAB_CALM, GOT_COAT | REC_NOTED);   // the note itself, as note_take writes it
  const rec = page(g);
  assert.equal(rec.tint_n, narrowed, 'one square, one step');
  assert.equal(rec.habit[HAB_CALM] & GOT_COAT, GOT_COAT);
  assert.equal(sharpen_bar(g, ID, YOUNG_TINT), SHARP_DONE, 'the next sharpening takes the next habit\'s square');
  assert.equal(night_rec(g.night, ID, HAB_SLEEP) & REC_SHARP_COAT, REC_SHARP_COAT);
  assert.equal(page(g).tint_n, young_width(2));
});

test('a bar never goes under two steps: all three squares filled leave nothing to sharpen', () => {
  const g = game_with(9, [HAB_SHAKE, HAB_CALM, HAB_SLEEP]);
  g.days = 1;
  assert.equal(sharpen_bar(g, ID, YOUNG_TINT), SHARP_DONE);
  assert.equal(sharpen_bar(g, ID, YOUNG_TINT), SHARP_DONE);
  g.days = 2;
  assert.equal(sharpen_bar(g, ID, YOUNG_TINT), SHARP_DONE);
  assert.equal(page(g).tint_n, 2);
  g.days = 3;
  assert.equal(sharpen_bar(g, ID, YOUNG_TINT), SHARP_NOTHING);
  assert.equal(page(g).tint_n, 2);
});

test('the day\'s count and the sharpened bits are kept in a save, and a save of before reads with none sharpened', () => {
  const g = game_with(5, [HAB_SLEEP]);
  g.days = 6;
  sharpen_bar(g, ID, YOUNG_TINT);
  const rec = save_new();
  write_pages(rec, g);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, 0);
  assert.deepEqual([...back.record.her_sharp], [6, 1]);
  const old = JSON.parse(codec_write(save_new()));
  delete old.her_sharp;
  old.format = 44;
  const read = codec_read(JSON.stringify(old));
  assert.equal(read.err, 0);
  assert.deepEqual([...read.record.her_sharp], [0, 0]);
  const g2 = game_new();
  load_pages(read.record, g2);
  assert.equal(sharpen_left(g2), SHARPEN_PER_DAY);
  // the habit byte with the two new bits is inside the save's bound
  const rec2 = save_new();
  rec2.night_hab_rec[ID * 4 + HAB_SLEEP] = REC_NOTED | REC_SHARP_COAT | REC_SHARP_FACE;
  assert.equal(codec_read(codec_write(rec2)).err, 0);
});
