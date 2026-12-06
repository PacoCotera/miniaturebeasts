// Unit tests of the grass tone (tone.mjs) on the reference's areas of seed 1, with the rule switched on (the map rules lay none): a
// checksum (FNV-1a over the bytes) of toneField's answer for the cells' areas, made by the reference itself. tools/land/check-terrain-3.mjs compares
// every byte on the 48 seeds. Run: node --test src/land/tone.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_tone_new, land_tone } from './tone.mjs';
import { land_cell } from './cell.mjs';
import { kit, fnv } from './window-fixture.test.mjs';

const { C } = kit();
const tone = JSON.parse(readFileSync(new URL('../../baked/land-rules/map-rules.json', import.meta.url), 'utf8')).tone;

// [X, Y, checksum, tiles with tone] of the cell's area
const AREAS = [[28, 40, 2570049286, 9], [1, 95, 2043322275, 6], [63, 21, 1391017653, 0]];

function area_of(Tn, X, Y) {
  const c = land_cell(C, X, Y);
  Tn.x0 = c.x0;
  Tn.y0 = c.y0;
  Tn.w = c.w;
  Tn.h = c.h;
  land_tone(C, Tn);
  return Tn.out.subarray(0, c.w * c.h);
}

test('the tone of an area is the reference\'s, patch by patch', () => {
  const Tn = land_tone_new({ ...tone, enabled: true }, 26 * 30);
  for (const [X, Y, sum, ones] of AREAS) {
    const out = area_of(Tn, X, Y);
    assert.equal(fnv(out), sum, `area of ${X},${Y}`);
    assert.equal(out.reduce((a, v) => a + v, 0), ones);
  }
});

test('with the rule off the tone is zero everywhere', () => {
  const Tn = land_tone_new(tone, 26 * 30);
  assert.equal(tone.enabled, false, 'the map rules of the pin lay no tone');
  const out = area_of(Tn, 28, 40);
  assert.equal(out.reduce((a, v) => a + v, 0), 0);
});

test('the record holds the rule\'s numbers and a queue for the largest patch', () => {
  const Tn = land_tone_new({ ...tone, enabled: true }, 780);
  assert.equal(Tn.at, tone.noise.threshold);
  assert.equal(Tn.clear, tone.clear);
  assert.equal(Tn.patch_max, tone.patchMax);
  assert.ok(Tn.qx.length > tone.patchMax && Tn.qy.length === Tn.qx.length);
});
