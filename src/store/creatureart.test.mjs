// The core test for the wild creatures' art: node --test src/store/creatureart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creatureart_load } from './creatureart.mjs';
import { walkart_load } from './walkart.mjs';
import { png_decode } from '../../tools/png.mjs';
import { PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { undrawn_slots } from '../../parity/palette-free.mjs';
import {
  CREATURE_FRAMES, CREATURE_KINDS, CREATURE_ROW_N, CREATURE_SIZE, CREATURE_MINI_SIZE, CREATURE_BEATS, CREATURE_BEAT_LOOK_SADDLED,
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
  assert.equal(r.art.minis.length, CREATURE_KINDS);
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

test('the rows: the Loika has her ten game frames, the Tuikis step and hop, the Untuva the idle alone; frames follow in order', () => {
  const rows = Array.from(creatureart_load(pack, new Uint8Array(768)).art.rows);
  assert.equal(rows.length, CREATURE_KINDS * CREATURE_ROW_N);
  // first frame, frames, 1 + the mini's place, hop
  assert.deepEqual(rows, [0, 10, 1, 1, 10, 2, 2, 1, 12, 1, 3, 0]);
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
