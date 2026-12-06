// Unit tests of the plant a Loika's idle beat goes to (rules/beat-target.mjs): which sprites are plants, which plants are hers (within
// three tiles), the tile she stands on beside it, and that the choice is a pure draw. Run: node --test src/rules/beat-target.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { beat_target, plant_class } from './beat-target.mjs';
import { scene_of, wild } from './wild-scene.test.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { PLANT_FLOWERS, PLANT_TUFTS, PLANT_CLUMP, PLANT_SHRUB, PLANT_BUSH } from '../data/beat.mjs';
import { TILE, APRON } from '../data/walk.mjs';
import { SP_LOIKA } from '../data/species.mjs';

const FLOWERS_SPRITE = 98;

// A Loika three tiles right of him, with a flower decal on each of the tiles `plants` ([x, y] each): { s, i, out }.
function scene_with(plants) {
  const place = place_hand(20, 11);
  place.decal_n = plants.length;
  place.decal_x = Int16Array.from(plants, ([x]) => (x + APRON) * TILE + TILE / 2);
  place.decal_y = Int16Array.from(plants, ([, y]) => (y + APRON) * TILE + TILE / 2);
  place.decal_kind = Uint8Array.from(plants, () => FLOWERS_SPRITE);
  const s = scene_of(place);
  const i = wild(s, { id: 40, sp: SP_LOIKA, x: s.g.x + 3, y: s.g.y });
  return { s, i, out: { plant: -1, plant_x: 0, plant_y: 0, stand_x: 0, stand_y: 0, walk: 0 } };
}

test('the first sprite of each plant run, and the one before and after it, are classed as the reference\'s decal names are', () => {
  assert.deepEqual([97, 98, 121, 122, 139, 140, 151, 152, 175, 176, 181, 182].map(plant_class),
    [-1, PLANT_FLOWERS, PLANT_FLOWERS, PLANT_TUFTS, PLANT_TUFTS, PLANT_CLUMP, PLANT_CLUMP, PLANT_SHRUB, PLANT_SHRUB, PLANT_BUSH,
      PLANT_BUSH, -1]);
});

test('no plant, no target', () => {
  const c = scene_with([]);
  assert.equal(beat_target(c.s.g, c.s.lv, c.i, c.out), 0);
});

test('a plant two tiles off is her target and she stands beside it, in his sight', () => {
  const c = scene_with([]);
  const plant_x = c.s.g.x + 3;
  const plant_y = c.s.g.y - 2;
  const d = scene_with([[plant_x, plant_y]]);
  assert.equal(beat_target(d.s.g, d.s.lv, d.i, d.out), 1);
  assert.deepEqual([d.out.plant, d.out.plant_x, d.out.plant_y], [PLANT_FLOWERS, plant_x, plant_y]);
  assert.equal(Math.abs(d.out.stand_x - plant_x) + Math.abs(d.out.stand_y - plant_y), 1, 'beside it');
  assert.ok(d.out.walk <= 3);
});

test('a plant four tiles from her is not hers, and the pick is the same each time', () => {
  const far = scene_with([[scene_with([]).s.g.x + 3 + 4, 5]]);
  assert.equal(beat_target(far.s.g, far.s.lv, far.i, far.out), 0);
  const c = scene_with([[5, 5], [6, 6]]);
  assert.equal(beat_target(c.s.g, c.s.lv, c.i, c.out), 1);
  const first = JSON.stringify(c.out);
  assert.equal(beat_target(c.s.g, c.s.lv, c.i, c.out), 1);
  assert.equal(JSON.stringify(c.out), first);
});
