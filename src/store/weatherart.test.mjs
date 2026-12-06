// The weather's baked pictures: node --test src/store/weatherart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { weatherart_load } from './weatherart.mjs';
import { PACK_OK } from './pack.mjs';
import { PUFF_N } from '../data/weather.mjs';

test('the pictures and the six puffs load with the sizes the page draws them at', () => {
  const a = weatherart_load(Uint8Array.from(readFileSync(new URL('../../baked/pack/weather.pack', import.meta.url))));
  assert.equal(a.err, PACK_OK);
  assert.deepEqual([a.rain.width, a.rain.height], [4, 11]);
  assert.equal(a.rain.pixels.filter((v) => v).length, 10);
  assert.deepEqual([a.bolt_yellow.width, a.bolt_yellow.height], [12, 16]);
  assert.deepEqual([a.fog_mark.width, a.fog_mark.height], [12, 12]);
  assert.equal(a.puffs.length, PUFF_N);
  for (let i = 0; i < PUFF_N; i++) {
    const p = a.puffs[i];
    assert.equal(p.share.length, p.width * p.height);
    assert.ok(p.share.every((v) => v <= 12));
    assert.ok(p.share.some((v) => v > 0));
  }
});
