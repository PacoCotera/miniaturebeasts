import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapart_load, MAPART_OK, MAPART_ERR_FORMAT, MAPART_ERR_PIECE } from './mapart.mjs';
import { MAPMARK_FLAG, MAPMARK_CLEAR } from '../data/map.mjs';

const baked = JSON.parse(readFileSync(new URL('../../baked/map-art.json', import.meta.url), 'utf8'));

test('the flag is a 20 x 20 piece of palette numbers', () => {
  const art = mapart_load(baked);
  assert.equal(art.err, MAPART_OK);
  assert.equal(art.w[MAPMARK_FLAG], 20);
  assert.equal(art.h[MAPMARK_FLAG], 20);
  assert.equal(art.pixels[MAPMARK_FLAG].length, 400);
  assert.ok(art.pixels[MAPMARK_FLAG].every((v) => v < 256 || v === MAPMARK_CLEAR));
});

test('a source is named by its hash, the desk\'s own for the flag', () => {
  assert.equal(baked.sources['reuse_flag_20.png'].slice(0, 12), 'dbc3277981f0');
});

test('a wrong format and a broken piece are refused with their codes', () => {
  assert.equal(mapart_load(null).err, MAPART_ERR_FORMAT);
  assert.equal(mapart_load({ format: 2, pieces: {} }).err, MAPART_ERR_FORMAT);
  assert.equal(mapart_load({ format: 1, pieces: {} }).err, MAPART_ERR_PIECE);
  assert.equal(mapart_load({ format: 1, pieces: { flag_20: { w: 2, h: 2, pixels: [1, 2, 3] } } }).err, MAPART_ERR_PIECE);
  assert.equal(mapart_load({ format: 1, pieces: { flag_20: { w: 1, h: 1, pixels: [300] } } }).err, MAPART_ERR_PIECE);
});
