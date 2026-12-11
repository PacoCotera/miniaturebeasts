// The goal band's minis made from the real creature pack (main-faces.mjs mini_images): one image for each kind that has a mini and null
// for one that has none, the rows' mini numbers being 1 + the place among the minis. Run: node --test src/main-faces.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creatureart_load } from './store/creatureart.mjs';
import { mini_images, guide_images } from './main-faces.mjs';
import { CREATURE_ROWS, CREATURE_MINI_SIZE, CREATURE_SIZE, CREATURE_ROW_MINI, creature_row_get } from './data/creatures.mjs';

const pack = Uint8Array.from(readFileSync(new URL('../baked/pack/creature.pack', import.meta.url)));

// A module that keeps the pictures it is given: the image is its place in the list.
function fake_module() {
  const made = [];
  return {
    made,
    HEAPU8: new Uint8Array(CREATURE_SIZE * CREATURE_SIZE * 4),
    _malloc: () => 0,
    _plat_image_make: (width, height) => made.push({ width, height }) - 1,
  };
}

test('every kind with a mini has an image of its size, and a kind with none has null', () => {
  const palette = new Uint8Array(768);
  const art = creatureart_load(pack, palette).art;
  const module = fake_module();
  const images = mini_images(module, { palette, creature_rows: art.rows, creature_minis: art.minis });
  assert.equal(images.length, CREATURE_ROWS);
  for (let kind = 0; kind < CREATURE_ROWS; kind++) {
    const at = creature_row_get(art.rows, kind, CREATURE_ROW_MINI);
    if (at === 0) assert.equal(images[kind], null);
    else assert.equal(module.made[images[kind].dsc].width, CREATURE_MINI_SIZE);
  }
  assert.ok(images.some((image) => image !== null), 'at least one kind has a mini');
});

test('kinds 0, 1, 2 and 6 have a guide picture, kinds 0, 1 and 2 a mini, kinds 3 to 5 neither', () => {
  const palette = new Uint8Array(768);
  const art = creatureart_load(pack, palette).art;
  const module = fake_module();
  const loaded = { palette, creature_rows: art.rows, creature_minis: art.minis, creature_frames: art.frames };
  const minis = mini_images(module, loaded);
  const guide = guide_images(module, loaded);
  for (const kind of [0, 1, 2, 6]) assert.equal(module.made[guide[kind].dsc].width, CREATURE_SIZE, 'guide of kind ' + kind);
  for (const kind of [0, 1, 2]) assert.equal(module.made[minis[kind].dsc].width, CREATURE_MINI_SIZE, 'mini of kind ' + kind);
  assert.equal(minis[6], null, 'the Azkon\'s mini waits for her sign');
  for (const kind of [3, 4, 5]) assert.deepEqual([minis[kind], guide[kind]], [null, null], 'kind ' + kind);
});
