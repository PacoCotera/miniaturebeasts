// The core test for the wild Loika's art: node --test src/store/creatureart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creatureart_load, CREATUREART_OK } from './creatureart.mjs';
import { LOIKA_FRAMES } from '../data/creatures.mjs';

const D = new URL('../../baked/', import.meta.url);
const text = (p) => JSON.parse(readFileSync(new URL(p, D), 'utf8'));
const TABLES = ['night', 'dusk', 'dusk_lit', 'lit_near', 'dark', 'dark2'];

test('the file loads, with her colours put on the palette at the numbers it names', () => {
  const rec = text('creature-art.json');
  const palette = new Uint8Array(768);
  const r = creatureart_load(rec, palette);
  assert.equal(r.err, CREATUREART_OK);
  assert.equal(r.art.loika.length, LOIKA_FRAMES);
  for (const e of rec.palette_extra) {
    assert.deepEqual(Array.from(palette.subarray(e.index * 3, e.index * 3 + 3)), [(e.colour >> 16) & 255, (e.colour >> 8) & 255, e.colour & 255]);
  }
});

test('a file without her top row, or with one outside her picture, is refused', () => {
  const rec = text('creature-art.json');
  rec.loika.top = -1;
  assert.notEqual(creatureart_load(rec, new Uint8Array(768)).err, CREATUREART_OK);
  delete rec.loika.top;
  assert.notEqual(creatureart_load(rec, new Uint8Array(768)).err, CREATUREART_OK);
});

test('no number that holds one of her colours is a number a light table sends another colour to: the night land past the lamp stays dark', () => {
  const light = text('light.json');
  const extra = new Set(text('creature-art.json').palette_extra.map((e) => e.index));
  for (let c = 1; c < 256; c++) {
    if (extra.has(c)) continue;
    for (const name of TABLES) assert.equal(extra.has(light[name][c]), false, `${name} sends ${c} to ${light[name][c]}`);
    assert.equal(extra.has(light.dark[light.night[c]]), false, `the night veil sends ${c} to one of her numbers`);
    assert.equal(extra.has(light.dark[light.dusk[c]]), false, `the dusk veil sends ${c} to one of her numbers`);
  }
});
