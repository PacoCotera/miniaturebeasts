// The core test for the wild creatures' art: node --test src/store/creatureart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creatureart_load } from './creatureart.mjs';
import { walkart_load } from './walkart.mjs';
import { png_decode } from '../../tools/png.mjs';
import { PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { SP_WICKLE, SP_TULIKO } from '../data/species.mjs';
import { undrawn_slots } from '../../parity/palette-free.mjs';
import {
  CREATURE_FRAMES, CREATURE_ROWS, CREATURE_MINIS, CREATURE_ROW_N, CREATURE_ROW_FIRST, CREATURE_ROW_FRAMES, CREATURE_ROW_MINI,
  CREATURE_GAME_KINDS, creature_row_get, CREATURE_SIZE, CREATURE_MINI_SIZE, CREATURE_BEATS, CREATURE_BEAT_LOOK_SADDLED,
  CREATURE_BEAT_GROOM_PLAIN, CREATURE_BEAT_GROOM_SADDLED, CREATURE_CURL_FRAMES, CREATURE_IDLE_FRAMES, CREATURE_WALK_FRAMES,
} from '../data/creatures.mjs';

const D = new URL('../../baked/', import.meta.url);
const tables = JSON.parse(readFileSync(new URL('../../assets/creature/tables.json', import.meta.url), 'utf8')).tables;
// the numbers the kinds' colours take and the colours, as the source holds them
const extras = tables['creature/palette-extra_at'].map((index, i) => ({ index, colour: tables['creature/palette-extra_colour'][i] }));
const pack = Uint8Array.from(readFileSync(new URL('pack/creature.pack', D)));
const TABLES = ['night', 'dusk', 'crown', 'lit_near', 'dark'];

test('the pack loads, with their colours put on the palette at the numbers it names', () => {
  const palette = new Uint8Array(768);
  const r = creatureart_load(pack, palette);
  assert.equal(r.err, PACK_OK);
  assert.equal(r.art.frames.length, CREATURE_FRAMES);
  assert.equal(r.art.minis.length, CREATURE_MINIS);
  assert.equal(r.art.frames[0].length, CREATURE_SIZE * CREATURE_SIZE);
  assert.equal(r.art.minis[0].length, CREATURE_MINI_SIZE * CREATURE_MINI_SIZE);
  assert.equal(r.art.loika_top, tables['creature/top_loika'][0]);
  for (const e of extras) {
    assert.deepEqual(Array.from(palette.subarray(e.index * 3, e.index * 3 + 3)), [(e.colour >> 16) & 255, (e.colour >> 8) & 255, e.colour & 255]);
  }
});

test('no number that holds one of her colours is a number a light table sends another colour to: the night land past the lamp stays dark', () => {
  const read_light = (file) => JSON.parse(readFileSync(new URL('../../assets/light/' + file, import.meta.url), 'utf8')).tables;
  const tables_of_light = { ...read_light('tables.json'), ...read_light('day.json') };
  const light = Object.fromEntries(TABLES.map((name) => [name, tables_of_light['light/table_' + name.replace('_', '-')]]));
  const extra = new Set(extras.map((e) => e.index));
  const undrawn = new Set(undrawn_slots());   // a number nothing can put on the view: what a table sends it to is never seen
  for (let c = 1; c < 256; c++) {
    if (extra.has(c) || undrawn.has(c)) continue;
    for (const name of TABLES) assert.equal(extra.has(light[name][c]), false, `${name} sends ${c} to ${light[name][c]}`);
    assert.equal(extra.has(light.dark[light.night[c]]), false, `the night veil sends ${c} to one of her numbers`);
    assert.equal(extra.has(light.dark[light.dusk[c]]), false, `the dusk veil sends ${c} to one of her numbers`);
  }
});

test('the saddled Loika has her idle, her step and her two curled frames, each a picture of its own beside the plain ones', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  assert.equal(art.saddled.length, 2);
  assert.equal(art.saddled_curl.length, 2);
  const plain = [art.frames[0], art.frames[1], art.curl[0], art.curl[1]];
  [...art.saddled, ...art.saddled_curl].forEach((pic, i) => {
    assert.equal(pic.length, CREATURE_SIZE * CREATURE_SIZE);
    assert.notDeepEqual(Array.from(pic), Array.from(plain[i]), 'saddled frame ' + i + ' is not the plain one');
  });
});

// The slots of art.beats by the name of the signed file each holds (data/creatures.mjs CREATURE_BEAT_*).
const BEAT_SLOTS = [
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => 'beat_look_plain_' + n + '_32'),
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => 'beat_look_saddled_' + n + '_32'),
  'beat_groom_plain_1_32', 'beat_groom_plain_2_32', 'beat_groom_saddled_1_32',
];

test('every beat slot is the pixels of its own signed file: the file as it is, through the palette the game loads it on', () => {
  const walk = walkart_load(Uint8Array.from(readFileSync(new URL('pack/walk.pack', D))));
  const palette = walk.art.palette;
  const art = creatureart_load(pack, palette).art;
  assert.equal(art.beats.length, CREATURE_BEATS);
  assert.equal(BEAT_SLOTS.length, CREATURE_BEATS);
  assert.equal(BEAT_SLOTS[CREATURE_BEAT_LOOK_SADDLED], 'beat_look_saddled_1_32');
  assert.equal(BEAT_SLOTS[CREATURE_BEAT_GROOM_PLAIN], 'beat_groom_plain_1_32');
  assert.equal(BEAT_SLOTS[CREATURE_BEAT_GROOM_SADDLED], 'beat_groom_saddled_1_32');
  BEAT_SLOTS.forEach((name, slot) => {
    const file = png_decode(readFileSync(new URL('../../assets/creature/' + name + '.png', import.meta.url)));
    const shown = art.beats[slot];
    assert.equal(shown.length, CREATURE_SIZE * CREATURE_SIZE);
    for (let i = 0; i < shown.length; i++) {
      const pixel = Array.from(file.data.subarray(i * 4, i * 4 + 4));
      if (pixel[3] === 0) assert.equal(shown[i], 0, name + ' pixel ' + i + ' is clear');
      else assert.deepEqual(Array.from(palette.subarray(shown[i] * 3, shown[i] * 3 + 3)), pixel.slice(0, 3), name + ' pixel ' + i);
    }
  });
});

test('the 17 beats are 17 different pictures', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  const seen = new Set(art.beats.map((pic) => Array.from(pic).join()));
  assert.equal(seen.size, CREATURE_BEATS);
});

test('the rows: the Loika, the Tuikis, the Untuva, the Azkon, the Rupar and the Peplos and the Tuliko have ten game frames, the Wickle six; kinds 3 to 5 none', () => {
  const rows = Array.from(creatureart_load(pack, new Uint8Array(768)).art.rows);
  assert.equal(rows.length, CREATURE_ROWS * CREATURE_ROW_N);
  // first frame, frames, 1 + the mini's place (0: none), hop, by kind number
  assert.deepEqual(rows, [0, 10, 1, 1, 10, 10, 2, 1, 20, 10, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 30, 10, 4, 0, 40, 10, 5, 0,
    0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 50, 10, 6, 0, ...new Array(16).fill(0), 60, 6, 7, 0, 0, 0, 0, 0, 0, 0, 0, 0, 66, 10, 8, 0]);
});

test('a kind\'s row is found by its number: kinds 0, 1, 2, 6, 7, 11 and 19 have their frames, kinds 3 to 5 and past the table none', () => {
  const rows = creatureart_load(pack, new Uint8Array(768)).art.rows;
  const frames = [0, 1, 2, 6, 7, 11, 19].map((kind) => creature_row_get(rows, kind, CREATURE_ROW_FRAMES));
  assert.deepEqual(frames, [10, 10, 10, 10, 10, 10, 10]);
  assert.deepEqual([0, 1, 2, 6, 7, 11, 19].map((kind) => creature_row_get(rows, kind, CREATURE_ROW_FIRST)), [0, 10, 20, 30, 40, 50, 66]);
  assert.deepEqual([0, 1, 2, 6, 7, 11, 19].map((kind) => creature_row_get(rows, kind, CREATURE_ROW_MINI)), [1, 2, 3, 4, 5, 6, 8]);
  for (const kind of [3, 4, 5, 8, 18]) assert.equal(creature_row_get(rows, kind, CREATURE_ROW_FRAMES), 0, 'kind ' + kind);
});

test('the kinds drawn from game frames are the kinds whose row holds idle four and walk six (the Wickle: walk two, her two feet)', () => {
  const rows = creatureart_load(pack, new Uint8Array(768)).art.rows;
  for (let kind = 0; kind < CREATURE_ROWS; kind++) {
    const walk = kind === SP_WICKLE ? 2 : CREATURE_WALK_FRAMES;
    const whole = creature_row_get(rows, kind, CREATURE_ROW_FRAMES) === CREATURE_IDLE_FRAMES + walk;
    assert.equal(((CREATURE_GAME_KINDS >> kind) & 1) === 1, whole, 'kind ' + kind);
  }
});

test('the Untuva has four idle and six walk frames of her own (the idle a breath loop of two pictures)', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  const key = (pic) => Array.from(pic).join();
  const mine = art.frames.slice(20, 30);
  assert.equal(new Set(mine.slice(0, CREATURE_IDLE_FRAMES).map(key)).size, 2);
  assert.equal(key(mine[0]), key(mine[3]));
  assert.equal(key(mine[1]), key(mine[2]));
  assert.equal(new Set(mine.slice(CREATURE_IDLE_FRAMES).map(key)).size, CREATURE_WALK_FRAMES);
});

test('the Tuikis has four idle and six walk frames of her own (the idle a breath loop of two pictures)', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  const key = (pic) => Array.from(pic).join();
  const mine = art.frames.slice(10, 20);
  assert.equal(new Set(mine.slice(0, CREATURE_IDLE_FRAMES).map(key)).size, 2);
  assert.equal(key(mine[0]), key(mine[3]));
  assert.equal(key(mine[1]), key(mine[2]));
  assert.equal(new Set(mine.slice(CREATURE_IDLE_FRAMES).map(key)).size, CREATURE_WALK_FRAMES);
});

test('the Rupar has four idle and six walk frames of her own (the idle a breath loop of two pictures), and the fifth mini', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  const key = (pic) => Array.from(pic).join();
  const mine = art.frames.slice(40, 50);
  assert.equal(new Set(mine.slice(0, CREATURE_IDLE_FRAMES).map(key)).size, 2);
  assert.equal(key(mine[0]), key(mine[3]));
  assert.equal(key(mine[1]), key(mine[2]));
  assert.equal(new Set(mine.slice(CREATURE_IDLE_FRAMES).map(key)).size, CREATURE_WALK_FRAMES);
  assert.equal(creature_row_get(art.rows, 7, CREATURE_ROW_MINI), 5);
  assert.equal(art.minis.length, 8);
  assert.ok(art.minis[4].some((number) => number !== 0));
  assert.equal(new Set(art.minis.map(key)).size, 8);
});

test('the Rupar eats in four frames (idle, eat, eat, eat) and sleeps in four (a loop of two), her own pictures', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  const key = (pic) => Array.from(pic).join();
  assert.equal(art.rupar_eat.length, 4);
  assert.equal(art.rupar_curl.length, 4);
  assert.equal(key(art.rupar_eat[0]), key(art.frames[40]));
  assert.equal(key(art.rupar_eat[1]), key(art.rupar_eat[3]));
  assert.equal(new Set(art.rupar_eat.map(key)).size, 3);
  assert.equal(key(art.rupar_curl[0]), key(art.rupar_curl[3]));
  assert.equal(key(art.rupar_curl[1]), key(art.rupar_curl[2]));
  assert.equal(new Set(art.rupar_curl.map(key)).size, 2);
  for (const pic of [...art.rupar_eat, ...art.rupar_curl]) assert.ok(pic.some((number) => number !== 0));
});

test('the Azkon has four idle and six walk frames of her own, none the Loika\'s', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  const key = (pic) => Array.from(pic).join();
  const hers = art.frames.slice(30, 40).map(key);
  assert.equal(new Set(hers).size, 10);
  const loikas = new Set(art.frames.slice(0, 10).map(key));
  assert.ok(hers.every((frame) => !loikas.has(frame)));
});

test('the Loika has four idle, six walk and four sleep frames of her own, all different where a beat moves her', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  assert.equal(art.curl.length, CREATURE_CURL_FRAMES);
  const key = (pic) => Array.from(pic).join();
  assert.equal(new Set(art.frames.slice(0, CREATURE_IDLE_FRAMES).map(key)).size, CREATURE_IDLE_FRAMES);
  const walk = art.frames.slice(CREATURE_IDLE_FRAMES, CREATURE_IDLE_FRAMES + CREATURE_WALK_FRAMES);
  assert.equal(new Set(walk.map(key)).size, CREATURE_WALK_FRAMES);
  assert.equal(new Set(art.curl.map(key)).size, 3);   // her breath comes back to the second frame
});

test('a row that does not meet the frames of the file is refused', () => {
  const bad = Uint8Array.from(pack);
  const rows_at = bad[16] | (bad[17] << 8) | (bad[18] << 16);   // the directory's first entry: where the rows table starts
  bad[rows_at + 1] = 11;                                        // the Loika's frames: 11 of at most 10
  assert.equal(creatureart_load(bad, new Uint8Array(768)).err, PACK_ERR_PICTURE);
});

test('the Azkon mini is the fourth of eight minis, a picture of her own that the rows table reaches', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  assert.equal(art.minis.length, 8);
  assert.equal(creature_row_get(art.rows, 6, CREATURE_ROW_MINI), 4);
  const key = (pic) => Array.from(pic).join();
  assert.equal(new Set(art.minis.map(key)).size, 8);
  assert.ok(art.minis[3].some((number) => number !== 0));
});

test('the Wickle has four idle frames and her two feet, a mini, a gaze, a drink and an asleep of her own', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  const key = (pic) => Array.from(pic).join();
  const mine = art.frames.slice(60, 66);
  assert.equal(creature_row_get(art.rows, SP_WICKLE, CREATURE_ROW_MINI), 7);
  assert.equal(new Set(mine.map(key)).size, 6);   // four idle beats and two feet, all different pictures
  assert.ok(art.minis[6].some((number) => number !== 0));
  assert.equal(art.wickle_drink.length, 3);
  assert.equal(art.wickle_gaze.length, 3);
  assert.equal(new Set([...mine, ...art.wickle_gaze, ...art.wickle_drink, ...art.wickle_curl].map(key)).size, 6 + 3 + 3 + 2);
  assert.equal(key(art.wickle_curl[0]), key(art.wickle_curl[3]));   // asleep 0, 1, 1, 0: two pictures
  assert.equal(key(art.wickle_curl[1]), key(art.wickle_curl[2]));
  assert.notEqual(key(art.wickle_curl[0]), key(art.wickle_curl[1]));
});

test('the Tuliko has four idle and six walk frames, a mini, an eat, a hop, an air and an asleep of her own', () => {
  const art = creatureart_load(pack, new Uint8Array(768)).art;
  const key = (pic) => Array.from(pic).join();
  const mine = art.frames.slice(66, 76);
  assert.equal(creature_row_get(art.rows, SP_TULIKO, CREATURE_ROW_MINI), 8);
  assert.equal(new Set(mine.map(key)).size, 10);
  assert.ok(art.minis[7].some((number) => number !== 0));
  assert.deepEqual([art.tuliko_eat.length, art.tuliko_hop.length, art.tuliko_air.length, art.tuliko_curl.length], [4, 3, 3, 4]);
  const eat = art.tuliko_eat.slice(0, 3), curl = art.tuliko_curl.slice(0, 2);
  const own = [...mine, ...art.tuliko_hop, ...art.tuliko_air, ...eat, ...curl];
  assert.equal(new Set(own.map(key)).size, 10 + 3 + 3 + 3 + 2);
  assert.equal(key(art.tuliko_eat[0]), key(art.tuliko_eat[3]));   // eat 0, 1, 2, 0: down, bite, bite, up
  assert.equal(key(art.tuliko_curl[0]), key(art.tuliko_curl[3]));   // asleep 0, 1, 1, 0
  assert.equal(key(art.tuliko_curl[1]), key(art.tuliko_curl[2]));
  assert.equal(art.rows.length, CREATURE_ROWS * CREATURE_ROW_N);
});

test('the Tuliko\'s nine colours go to the dusk and night colours art signed for her, through the palette the game loads', () => {
  const palette = walkart_load(Uint8Array.from(readFileSync(new URL('pack/walk.pack', D)))).art.palette;
  const art = creatureart_load(pack, palette).art;
  const hex = (n) => Array.from(palette.subarray(n * 3, n * 3 + 3)).map((v) => v.toString(16).padStart(2, '0')).join('');
  const rows = [  // day, dusk, night
    ['343840', '36252c', '1d2531'], ['5e6e60', '584b46', '2b333f'], ['667b59', '54603e', '333b47'], ['8a937e', '8a7e72', '3e444e'],
    ['adb5a6', 'b3957f', '4a5f78'], ['d0c9ba', 'c9b090', '627289'], ['dfd387', 'c3a56a', '878045'], ['c3b86e', 'a88a58', '555c64'],
    ['242626', '36252c', '1a1725'],
  ];
  const used = new Set(art.frames.slice(66, 76).flatMap((pic) => Array.from(pic)).filter((n) => n !== 0));
  const found = [...used].map((n) => [hex(n), hex(art.dusk[n]), hex(art.night[n])]);
  for (const row of rows) assert.ok(found.some((one) => one.join() === row.join()), row.join());
});
