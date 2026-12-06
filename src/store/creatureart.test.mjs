// The core test for the wild creatures' art: node --test src/store/creatureart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creatureart_load } from './creatureart.mjs';
import { PACK_OK, PACK_ERR_PICTURE } from './pack.mjs';
import { undrawn_slots } from '../../parity/palette-free.mjs';
import { CREATURE_FRAMES, CREATURE_KINDS, CREATURE_ROW_N, CREATURE_SIZE, CREATURE_MINI_SIZE } from '../data/creatures.mjs';

const D = new URL('../../baked/', import.meta.url);
const tables = JSON.parse(readFileSync(new URL('../../assets/creature/tables.json', import.meta.url), 'utf8')).tables;
// the numbers the kinds' colours take and the colours, as the source holds them
const extras = tables['creature/palette-extra_at'].map((index, i) => ({ index, colour: tables['creature/palette-extra_colour'][i] }));
const pack = Uint8Array.from(readFileSync(new URL('pack/creature.pack', D)));
const TABLES = ['night', 'dusk', 'dusk_lit', 'lit_near', 'dark', 'dark2'];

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
  const tables_of_light = JSON.parse(readFileSync(new URL('../../assets/light/tables.json', import.meta.url), 'utf8')).tables;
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

test('the rows: the Loika and the Tuikis step and hop, the Untuva has the idle alone, and the frames follow in order', () => {
  const rows = Array.from(creatureart_load(pack, new Uint8Array(768)).art.rows);
  assert.equal(rows.length, CREATURE_KINDS * CREATURE_ROW_N);
  // first frame, frames, 1 + the mini's place, hop
  assert.deepEqual(rows, [0, 2, 1, 1, 2, 2, 2, 1, 4, 1, 3, 0]);
});

test('a row that does not meet the frames of the file is refused', () => {
  const bad = Uint8Array.from(pack);
  const rows_at = bad[16] | (bad[17] << 8) | (bad[18] << 16);   // the directory's first entry: where the rows table starts
  bad[rows_at + 1] = 3;                                         // the Loika's frames: 3 of at most 2
  assert.equal(creatureart_load(bad, new Uint8Array(768)).err, PACK_ERR_PICTURE);
});
