// Unit tests of the readers of the world's tiles and the land record (world-read.mjs, world-read-near.mjs) on seed 1, with the reference's
// answers (worldTiles, worldGround, landOf) read once. tools/land/check-terrain-3.mjs compares 50,000 tiles a seed on the 48 seeds. Run:
// node --test src/land/world-read.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { land_mask } from './plan.mjs';
import { land_world_t, land_world_top, land_world_g, land_of_new, land_of } from './world-read.mjs';
import { TV_THICKET, TV_CLIFF, TV_GRASS } from './terrain-k.mjs';
import { kit } from './window-fixture.test.mjs';

const { C } = kit();
const words = Object.keys(JSON.parse(readFileSync(new URL('../../baked/land-rules/map-rules.json', import.meta.url), 'utf8')).biomes);

test('the terrain and the ground of a tile are the reference\'s, and beyond the world they are thicket', () => {
  const tiles = [[700, 1130, 14, 14], [1, 2700, 1, 1], [30, 2660, 6, 6], [1511, 600, 2, 2], [-3, 5, 9, 9], [1920, 10, 9, 9]];
  for (const [gx, gy, t, g] of tiles) {
    assert.equal(land_world_t(C, gx, gy), t, `terrain at ${gx},${gy}`);
    assert.equal(land_world_g(C, gx, gy), g, `ground at ${gx},${gy}`);
  }
  assert.equal(land_world_t(C, -1, 0), TV_THICKET);
  assert.equal(land_world_t(C, 0, 2800), TV_THICKET);
  assert.equal(land_world_top(C, -5, -5), 0);
});

test('the ground of a raised tile is its top, or grass where it holds none', () => {
  let raised = 0;
  for (let gx = 72; gx < 96; gx++) {
    for (let gy = 812; gy < 840; gy++) {
      if (land_world_t(C, gx, gy) !== TV_CLIFF) continue;
      raised++;
      assert.equal(land_world_g(C, gx, gy), land_world_top(C, gx, gy) || TV_GRASS);
    }
  }
  assert.ok(raised > 0, 'the cell (3, 29) has raised land');
});

test('the land record: its slots, its biome numbers and its readers', () => {
  const L = land_of_new(words);
  land_of(C, L);
  assert.equal(L.nslots, 25);
  assert.equal(L.w, 1920);
  assert.equal(L.h, 2800);
  assert.equal(L.rec, L);
  assert.equal(L.sx0[1], 384);
  assert.equal(L.sx1[1], 767);
  assert.equal(L.sy1[0], 559);
  assert.equal(L.biome(L.rec, 0, 0), words.indexOf('mixed'));
  assert.equal(L.biome(L.rec, 1000, 1000), words.indexOf('downs'));   // the Hills' slot since lands-open-two (the Marsh before)
  assert.equal(L.biome(L.rec, 1919, 2239), words.indexOf('mixed'));
  assert.equal(L.t(L.rec, 700, 1130), 14);
  assert.equal(L.g(L.rec, 700, 1130), 14);
  assert.equal(L.mask, land_mask);
});
