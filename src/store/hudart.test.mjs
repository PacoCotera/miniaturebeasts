// The core test for the HUD pieces and the walk art: node --test src/store/hudart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hudart_load } from './hudart.mjs';
import { walkart_load } from './walkart.mjs';
import { PACK_OK } from './pack.mjs';
import { HUD_PIECES, HUD_CASSETTE, HUD_ZERO, HUD_LEAVE, HUD_CHECK, HUD_GRID, HUD_DIR_FIRST, HUD_DIR_SIZE, HUD_SIGN_FIRST, HUD_SIGN_SIZE, HUD_CASSETTE_CARD } from '../data/hud.mjs';
import { PAWN_FRAMES, PAWN_SIZE } from '../data/walk.mjs';

const D = new URL('../../baked/', import.meta.url);
const pack = (name) => Uint8Array.from(readFileSync(new URL('pack/' + name + '.pack', D)));

test('the HUD pack gives every piece as blue, green, red, alpha bytes the size its width and height say, opaque but for the band arrows', () => {
  const r = hudart_load(pack('hud'));
  assert.equal(r.err, PACK_OK);
  assert.equal(r.bgra.length, HUD_PIECES);
  for (let i = 0; i < HUD_PIECES; i++) {
    assert.equal(r.bgra[i].length, r.widths[i] * r.heights[i] * 4);
    for (let k = 3; k < r.bgra[i].length; k += 4) {
      if (i < HUD_DIR_FIRST) assert.equal(r.bgra[i][k], 255); else assert.ok(r.bgra[i][k] === 0 || r.bgra[i][k] === 255);   // an arrow is clear round its outline
    }
  }
  for (let i = HUD_DIR_FIRST; i < HUD_SIGN_FIRST; i++) assert.deepEqual([r.widths[i], r.heights[i]], [HUD_DIR_SIZE, HUD_DIR_SIZE]);
  for (let i = HUD_SIGN_FIRST; i < HUD_CASSETTE; i++) assert.deepEqual([r.widths[i], r.heights[i]], [HUD_SIGN_SIZE, HUD_SIGN_SIZE]);
  assert.deepEqual([r.widths[HUD_CASSETTE], r.heights[HUD_CASSETTE]], [9, 12]);
  assert.deepEqual([r.widths[HUD_CASSETTE_CARD], r.heights[HUD_CASSETTE_CARD]], [18, 24]);
  assert.deepEqual([r.widths[HUD_GRID], r.heights[HUD_GRID]], [23, 23]);
  assert.deepEqual([r.widths[HUD_CHECK], r.heights[HUD_CHECK]], [14, 12]);
  assert.deepEqual([r.widths[HUD_LEAVE], r.heights[HUD_LEAVE]], [60, 14]);
});

test('a piece is on the bar ink where nothing is drawn: the zero starts with the ink 1a1725 as blue, green, red', () => {
  const r = hudart_load(pack('hud'));
  assert.deepEqual(Array.from(r.bgra[HUD_ZERO].subarray(0, 4)), [0x25, 0x17, 0x1a, 255]);
});

test('the walk art holds the nine pawn frames, and every pawn colour sits on the palette exactly', () => {
  const palette = JSON.parse(readFileSync(new URL('../../assets/walk/palette.json', import.meta.url), 'utf8')).tables['walk/palette'];
  const r = walkart_load(pack('walk'));
  assert.equal(r.err, PACK_OK);
  assert.equal(r.art.pawn.length, PAWN_FRAMES);
  for (const f of r.art.pawn) {
    assert.equal(f.length, PAWN_SIZE * PAWN_SIZE);
    for (const v of f) assert.ok(v === 0 || palette[v] !== 0);
  }
  // the pawn's skin colours of the signed files (f6e6bc, ecd2a4, e9d9b3, d4bd9e, d6a46f) have a number each
  for (const k of [0xf6e6bc, 0xecd2a4, 0xe9d9b3, 0xd4bd9e, 0xd6a46f]) assert.ok(palette.includes(k));
});
