import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapart_load } from './mapart.mjs';
import { PACK_OK } from './pack.mjs';
import { MAPPIECE_FLAG_20, MAPMARK_CLEAR } from '../data/map.mjs';

const manifest = JSON.parse(readFileSync(new URL('../../assets/mapmarks/manifest.json', import.meta.url), 'utf8'));

test('the flag is a 20 x 20 piece of palette numbers', () => {
  const art = mapart_load(Uint8Array.from(readFileSync(new URL('../../baked/pack/mapmarks.pack', import.meta.url))));
  assert.equal(art.err, PACK_OK);
  assert.equal(art.widths[MAPPIECE_FLAG_20], 20);
  assert.equal(art.heights[MAPPIECE_FLAG_20], 20);
  assert.equal(art.pixels[MAPPIECE_FLAG_20].length, 400);
  assert.ok(art.pixels[MAPPIECE_FLAG_20].every((v) => v < 256 || v === MAPMARK_CLEAR));
});

test('a source is named by its hash, the desk\'s own for the flag', () => {
  const flag = manifest.sources.find((row) => row.name === 'mapmarks/flag_20px');
  assert.equal(flag.sha256.slice(0, 12), 'e6976852f024');
});
