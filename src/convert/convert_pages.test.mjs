// Unit tests of the converter's part for the Log, her met rows and her last sightings (convert_pages.mjs): the codes of the words, the
// Log's own met row for a page with none, what is dropped and counted, and
// what is refused. Run: node --test src/convert/convert_pages.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK, SAVE_ERR_FIELD } from '../data/save-limits.mjs';
import { BOOK_PRINTS, BOOK_MET, BOOK_FED, BOOK_MAX, FROM_EAST, FROM_FLAG } from '../data/log.mjs';
import { HINT_REED, HINT_BED } from '../data/diet.mjs';
import { LOOKS_UNKNOWN, LOOKS_PLAIN, LOOKS_SADDLE } from '../data/her.mjs';

const NOW = Date.UTC(2026, 11, 1);
const row = (kind, id, extra) => ({ d: 2, part: 'midday', place: 'pond edge', from: 'east of the flag', t: 5, id, who: 'Dunnock', kind, text: 'a sentence', at: 40, ...extra });
const old_with = (change) => { const o = fix_v10_afoot(); change(o); return save_convert(o, NOW); };
const dropped = (out, field) => (out.dropped.find((d) => d.field === field) || { count: 0 }).count;

test('a met row and a fed row become rows with the codes of their words; the sentence and the name are not kept', () => {
  const out = old_with((o) => { o.book = [row('met', 87), row('fed', 87, { place: 'meadow', from: 'at the flag', part: 'dawn', t: undefined })]; });
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.equal(r.book_n, 2);
  assert.deepEqual([r.book_kind[0], r.book_day[0], r.book_turn[0], r.book_part[0], r.book_land[0], r.book_from[0], r.book_who[0]], [BOOK_MET, 2, 5, 2, 1, FROM_EAST, 87]);
  assert.deepEqual([r.book_kind[1], r.book_turn[1], r.book_part[1], r.book_land[1], r.book_from[1]], [BOOK_FED, 0, 0, 0, FROM_FLAG]);
  assert.equal(dropped(out, 'book[].text'), 2);
  assert.equal(dropped(out, 'book[].who'), 2);
  assert.ok(out.dropped.every((d) => d.listed === 1), 'a field with no row in dropped.mjs');
});

test('a row of a kind with no words, or in a place or a part the game has no word for, is dropped and counted', () => {
  const out = old_with((o) => { o.book = [row('prints', 3), row('find', 3, { item: 'tuft' }), row('met', 4, { place: 'moon' }), row('met', 5, { part: 'teatime' }), row('met', 6)]; });
  assert.equal(out.record.book_n, 1);
  assert.equal(out.record.book_who[0], 6);
  assert.equal(dropped(out, 'book[] (a row the Log has no words for)'), 4);
  assert.equal(dropped(out, 'book[].item'), 1);
});

test('her met row is her page\'s, else the Log\'s own met row; a page with a met row no game word fits is dropped', () => {
  const out = old_with((o) => {
    o.book = [row('met', 10), row('met', 11)];
    o.pages = { 10: { met: { d: 1, part: 'dusk', place: 'wood', from: 'north of the flag', t: 3 }, bed: { x: 1, y: 2 } }, 12: { met: { d: 1, part: 'dusk', place: 'moon', from: 'at the flag' } } };
  });
  const r = out.record;
  assert.deepEqual([r.her_day[10], r.her_turn[10], r.her_part[10], r.her_land[10], r.her_from[10]], [1, 3, 4, 3, 1]);
  assert.deepEqual([r.her_day[11], r.her_turn[11], r.her_part[11], r.her_land[11], r.her_from[11]], [2, 5, 2, 1, FROM_EAST]);
  assert.equal(r.her_day[12], 0);
  assert.equal(dropped(out, 'pages{}.met (a part or place the game has no word for)'), 1);
  assert.equal(dropped(out, 'pages{}.bed'), 2);   // the keys it held: x and y
  assert.deepEqual([r.bed_seen[10], r.bed_seen[11], r.bed_seen[12]], [1, 0, 0], 'her bed seen is kept; the Loika with no bed key has none');
});

test('a last sighting keeps her cell, her tile and the turn; her kind is dropped and counted', () => {
  const out = old_with((o) => { o.seenAt = { 74: { k: '154', x: 14, y: 20, sp: 0, t: 1 }, 9999: { k: '3', x: 1, y: 1, sp: 0, t: 1 }, 75: { k: 'cave', x: 1, y: 1, sp: 0, t: 1 } }; });
  const r = out.record;
  assert.deepEqual([r.seen_cell[74], r.seen_turn[74]], [154, 1]);
  assert.equal(r.seen_cell.filter((c) => c >= 0).length, 1);
  assert.equal(r.seen_tile[74], 20 * 256 + 14);
  assert.equal(r.seen_tile.filter((t) => t >= 0).length, 1);
  assert.equal(dropped(out, 'seenAt{}.sp'), 1);
  assert.equal(dropped(out, 'seenAt{} (an id or a place the rewrite has no room for)'), 2);
});

test('a save with none of the three converts with none of the fields', () => {
  const r = old_with((o) => { delete o.book; delete o.pages; delete o.seenAt; }).record;
  assert.equal(r.book_n, 0);
  assert.ok(r.her_day.every((v) => v === 0) && r.seen_cell.every((c) => c === -1));
});

test('what is not a list or an object, a row that is not an object and more rows than the Log keeps are refused', () => {
  assert.equal(old_with((o) => { o.book = 'rows'; }).err, SAVE_ERR_FIELD);
  assert.equal(old_with((o) => { o.book = [7]; }).err, SAVE_ERR_FIELD);
  assert.equal(old_with((o) => { o.pages = []; }).err, SAVE_ERR_FIELD);
  assert.equal(old_with((o) => { o.seenAt = 3; }).err, SAVE_ERR_FIELD);
  assert.equal(old_with((o) => { o.seenAt = { 1: 4 }; }).err, SAVE_ERR_FIELD);
  assert.equal(old_with((o) => { o.book = [row('met', 1, { d: 1.5 })]; }).err, SAVE_ERR_FIELD);
});

test('a prints row keeps the time its sentence says, today\'s or yesterday\'s; a sentence of no time the game knows drops the row', () => {
  const said = (when) => 'Prints in the grass. Dunnock was here ' + when + '.';
  const out = old_with((o) => {
    o.book = ['this afternoon', 'yesterday morning', 'at teatime'].map((when) => row('prints', 9, { text: said(when) }));
  });
  const r = out.record;
  assert.equal(out.err, SAVE_OK);
  assert.equal(r.book_n, 2);
  assert.deepEqual([r.book_kind[0], r.book_when[0], r.book_kind[1], r.book_when[1]], [BOOK_PRINTS, 4, BOOK_PRINTS, 8]);
  assert.equal(dropped(out, 'book[] (a row the Log has no words for)'), 1);
  assert.ok(out.dropped.every((d) => d.listed === 1), 'a field with no row in dropped.mjs');
});

test('a Log longer than its room keeps its newest rows and counts the oldest as dropped', () => {
  const out = old_with((o) => { o.book = Array.from({ length: BOOK_MAX + 3 }, (_, i) => row('met', i)); });
  assert.equal(out.err, SAVE_OK);
  assert.equal(out.record.book_n, BOOK_MAX);
  assert.equal(out.record.book_who[0], 3);
  assert.equal(out.record.book_who[BOOK_MAX - 1], BOOK_MAX + 2);
  assert.equal(dropped(out, 'book[] (older than the Log keeps)'), 3);
});

test('her haunts lie where she was last seen: a Loika with a haunt and no sighting keeps none on the map', () => {
  const out = old_with((o) => {
    o.pages = { 10: { dawn: { x: 4, y: 7, k: 'reed', bed: 0 } }, 11: { dawn: { x: 5, y: 5, k: 'reed', bed: 0 } } };
    o.seenAt = { 10: { k: '154', x: 14, y: 20, sp: 0, t: 1 } };
  });
  assert.equal(out.err, SAVE_OK);
  assert.deepEqual([out.record.keep_cell[10], out.record.keep_cell[11], out.record.keep_cell[12]], [154, -1, -1]);
});

test('looks: a Loika the reference found plain or saddled keeps that answer, one it never asked stays unknown', () => {
  const out = old_with((o) => { o.looks = { 10: 1, 11: 0 }; });
  assert.equal(out.err, SAVE_OK);
  assert.deepEqual([out.record.looks[10], out.record.looks[11], out.record.looks[12]], [LOOKS_SADDLE, LOOKS_PLAIN, LOOKS_UNKNOWN]);
  assert.equal(dropped(out, 'looks'), 0);
});

test('where she keeps: the tile and kind of each haunt, her bed by its flag; a kind with no word is dropped and counted', () => {
  const out = old_with((o) => {
    const dawn = { x: 4, y: 7, k: 'reed', bed: 0 };
    const dusk = { x: 9, y: 2, k: 'grove', bed: 1 };
    o.pages = { 10: { dawn, dusk, midday: { x: 1, y: 1, k: 'land', bed: 0 }, night: { x: 3, y: 3 } } };
  });
  const r = out.record;
  assert.equal(out.err, SAVE_OK);
  assert.deepEqual([r.her_keep_k[10 * 6], r.her_keep_x[10 * 6], r.her_keep_y[10 * 6]], [HINT_REED, 4, 7]);
  assert.deepEqual([r.her_keep_k[10 * 6 + 4], r.her_keep_x[10 * 6 + 4], r.her_keep_y[10 * 6 + 4]], [HINT_BED, 9, 2]);
  assert.equal(r.her_keep_k.filter((k) => k !== 0).length, 2);
  assert.equal(dropped(out, 'pages{}.midday (a haunt kind with no word)'), 1);
  assert.equal(dropped(out, 'pages{}.night (a haunt kind with no word)'), 1);
  assert.ok(out.dropped.every((d) => d.listed === 1), 'a field with no row in dropped.mjs');
});
