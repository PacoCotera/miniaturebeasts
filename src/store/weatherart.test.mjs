// The weather's baked pictures: node --test src/store/weatherart.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { weatherart_load, WEATHERART_OK, WEATHERART_ERR_FORMAT, WEATHERART_ERR_PIC, WEATHERART_ERR_PUFF, PUFF_N } from './weatherart.mjs';

const FILE = new URL('../../baked/weather-art.json', import.meta.url);

test('the file is the one the baker wrote (hash)', () => {
  const sha = createHash('sha256').update(readFileSync(FILE)).digest('hex');
  assert.equal(sha, '11fabfbb616d070c1afac0def96f3be1ba32967055b9d30dbf649cd5243483c9');
});

test('the pictures and the six puffs load with the sizes the page draws them at', () => {
  const a = weatherart_load(JSON.parse(readFileSync(FILE, 'utf8')));
  assert.equal(a.err, WEATHERART_OK);
  assert.deepEqual([a.rain.w, a.rain.h], [4, 11]);
  assert.equal(a.rain.pixels.filter((v) => v).length, 10);
  assert.deepEqual([a.bolt_yellow.w, a.bolt_yellow.h], [12, 16]);
  assert.deepEqual([a.fog_mark.w, a.fog_mark.h], [12, 12]);
  assert.equal(a.puffs.length, PUFF_N);
  for (let i = 0; i < PUFF_N; i++) {
    const p = a.puffs[i];
    assert.equal(p.share.length, p.w * p.h);
    assert.ok(p.share.every((v) => v <= 12));
    assert.ok(p.share.some((v) => v > 0));
  }
});

test('a bad file comes back as a code', () => {
  assert.equal(weatherart_load(null).err, WEATHERART_ERR_FORMAT);
  const rec = JSON.parse(readFileSync(FILE, 'utf8'));
  rec.puffs.pop();
  assert.equal(weatherart_load(rec).err, WEATHERART_ERR_PUFF);
  rec.rain.pixels.pop();
  assert.equal(weatherart_load(rec).err, WEATHERART_ERR_PIC);
});
