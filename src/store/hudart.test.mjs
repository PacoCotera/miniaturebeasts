// The core test for the HUD pieces and the walk art: node --test src/store/hudart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HUDART_OK, HUDART_ERR_FORMAT, HUDART_ERR_PIECE, hudart_load } from './hudart.mjs';
import { walkart_load, WALKART_OK } from './walkart.mjs';
import { HUD_PIECES, HUD_ZERO, HUD_LEAVE, HUD_CHECK, HUD_GRID } from '../data/hud.mjs';
import { PAWN_FRAMES, PAWN_SIZE } from '../data/walk.mjs';

const D = new URL('../../baked/', import.meta.url);
const text = (p) => JSON.parse(readFileSync(new URL(p, D), 'utf8'));

test('the HUD file gives every piece as blue, green, red, opaque bytes the size its width and height say', () => {
  const r = hudart_load(text('hud-art.json'));
  assert.equal(r.err, HUDART_OK);
  assert.equal(r.bgra.length, HUD_PIECES);
  for (let i = 0; i < HUD_PIECES; i++) {
    assert.equal(r.bgra[i].length, r.w[i] * r.h[i] * 4);
    for (let k = 3; k < r.bgra[i].length; k += 4) assert.equal(r.bgra[i][k], 255);
  }
  assert.deepEqual([r.w[HUD_GRID], r.h[HUD_GRID]], [23, 23]);
  assert.deepEqual([r.w[HUD_CHECK], r.h[HUD_CHECK]], [14, 12]);
  assert.deepEqual([r.w[HUD_LEAVE], r.h[HUD_LEAVE]], [60, 14]);
});

test('a piece is on the bar ink where nothing is drawn: the zero starts with the ink 1a1725 as blue, green, red', () => {
  const r = hudart_load(text('hud-art.json'));
  assert.deepEqual(Array.from(r.bgra[HUD_ZERO].subarray(0, 4)), [0x25, 0x17, 0x1a, 255]);
});

test('a file of another format, or with a piece short of pixels, is refused with a code', () => {
  assert.equal(hudart_load({ format: 2, pieces: {} }).err, HUDART_ERR_FORMAT);
  const rec = text('hud-art.json');
  rec.pieces.grid.px.pop();
  assert.equal(hudart_load(rec).err, HUDART_ERR_PIECE);
});

test('the walk art holds the nine pawn frames, and every pawn colour sits on the palette exactly', () => {
  const rec = text('walk-art.json');
  const r = walkart_load(rec);
  assert.equal(r.err, WALKART_OK);
  assert.equal(r.art.pawn.length, PAWN_FRAMES);
  for (const f of r.art.pawn) {
    assert.equal(f.length, PAWN_SIZE * PAWN_SIZE);
    for (const v of f) assert.ok(v === 0 || rec.palette[v] !== 0);
  }
  // the pawn's skin colours of the signed files (f6e6bc, ecd2a4, e9d9b3, d4bd9e, d6a46f) have a number each
  for (const k of [0xf6e6bc, 0xecd2a4, 0xe9d9b3, 0xd4bd9e, 0xd6a46f]) assert.ok(rec.palette.includes(k));
});
