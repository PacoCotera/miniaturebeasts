// The goal band's minis made from the real creature pack (main-faces.mjs mini_images): one image for each kind that has a mini and null
// for one that has none, the rows' mini numbers being 1 + the place among the minis. Run: node --test src/main-faces.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creatureart_load } from './store/creatureart.mjs';
import { mini_images } from './main-faces.mjs';
import { CREATURE_KINDS, CREATURE_MINI_SIZE, CREATURE_ROW_N, CREATURE_ROW_MINI } from './data/creatures.mjs';

const pack = Uint8Array.from(readFileSync(new URL('../baked/pack/creature.pack', import.meta.url)));

// A module that keeps the pictures it is given: the image is its place in the list.
function fake_module() {
  const made = [];
  return {
    made,
    HEAPU8: new Uint8Array(CREATURE_MINI_SIZE * CREATURE_MINI_SIZE * 4),
    _malloc: () => 0,
    _plat_image_make: (width, height) => made.push({ width, height }) - 1,
  };
}

test('every kind with a mini has an image of its size, and a kind with none has null', () => {
  const palette = new Uint8Array(768);
  const art = creatureart_load(pack, palette).art;
  const module = fake_module();
  const images = mini_images(module, { palette, creature_rows: art.rows, creature_minis: art.minis });
  assert.equal(images.length, CREATURE_KINDS);
  for (let kind = 0; kind < CREATURE_KINDS; kind++) {
    const at = art.rows[kind * CREATURE_ROW_N + CREATURE_ROW_MINI];
    if (at === 0) assert.equal(images[kind], null);
    else assert.equal(module.made[images[kind].dsc].width, CREATURE_MINI_SIZE);
  }
  assert.ok(images.some((image) => image !== null), 'at least one kind has a mini');
});
