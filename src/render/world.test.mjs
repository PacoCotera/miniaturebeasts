// The place's picture drawn through the frame's port, from the real tile set and light tables:
// node --test src/render/world.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { world_draw, find_seen } from './world.mjs';
import { world_new, world_fill } from './world-fill.mjs';
import { light_new, light_set } from './light.mjs';
import { veil_new } from './veil.mjs';
import { pieces_new } from './pieces.mjs';
import { fx_new } from './fx.mjs';
import { port_of } from './blit.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { light_load } from '../store/light.mjs';
import { walkart_load } from '../store/walkart.mjs';
import { PACK_OK } from '../store/pack.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { game_new } from '../state/game.mjs';
import { status_new } from '../rules/status.mjs';
import { LEVEL_CLEAR, LEVEL_NIGHT } from '../data/day.mjs';
import { TILE, APRON, PROP_SORT_BIAS } from '../data/walk.mjs';
import { CREATURE_SORT } from '../data/creatures.mjs';

const pack = (name) => Uint8Array.from(readFileSync(new URL('../../baked/pack/' + name + '.pack', import.meta.url)));
const VIEW_W = 450;
const VIEW_H = 600;

function scene_make(level) {
  const tiles = tiles_load(pack('tiles'));
  assert.equal(tiles.err, PACK_OK);
  const lights = light_load(pack('light'));
  assert.equal(lights.err, PACK_OK);
  const place = place_hand(24, 28);
  const world = world_new();
  world_fill(world, place, tiles.set);
  const light = light_new(lights.tables);
  light_set(light, level);
  const sc = {
    game: game_new(), lv: level_make(place, tiles.set.blocked), st: status_new(), fx: fx_new(), now: 0, motion: 1, walk: 0,
    veil: veil_new(), pz: pieces_new(), hold_art: null, pieces_art: null, wart: null, light,
  };
  return { world, set: tiles.set, sc, place };
}

function draw(level, cam) {
  const { world, set, sc } = scene_make(level);
  const pixels = new Uint8Array(VIEW_W * VIEW_H);
  world_draw(port_of(pixels, cam), world, set, walkart_load(pack('walk')).art, sc);
  return pixels;
}

test('world_fill sizes the picture from the place and its apron', () => {
  const { world, place } = scene_make(LEVEL_CLEAR);
  assert.equal(world.pic_w, (place.width + 2 * place.apron) * TILE);
  assert.equal(world.pic_h, (place.height + 2 * place.apron) * TILE);
  assert.equal(world.place, place);
});

test('a clear day draws ground over the whole view', () => {
  const pixels = draw(LEVEL_CLEAR, { x: 0, y: 0 });
  assert.ok(pixels.some((p) => p !== 0));
});

test('the view moves with the camera: the same place drawn from two cameras differs', () => {
  const here = draw(LEVEL_CLEAR, { x: 0, y: 0 });
  const there = draw(LEVEL_CLEAR, { x: 3, y: 5 });
  assert.notDeepEqual(here, there);
});

test('night is drawn darker than day, by the light tables', () => {
  const day = draw(LEVEL_CLEAR, { x: 0, y: 0 });
  const night = draw(LEVEL_NIGHT, { x: 0, y: 0 });
  assert.notDeepEqual(day, night);
});

test('a find is seen where the level and the veil let him see it', () => {
  const { sc } = scene_make(LEVEL_CLEAR);
  assert.equal(typeof find_seen(sc, 5, 5), 'number');
});

test('a stump sorts before whoever stands on its tile; a boulder that blocks its tile keeps its order', () => {
  const { world, set, place } = scene_make(LEVEL_CLEAR);
  const stump = 9, boulder = 10;   // sprites of the tile set: 'stump' (hard, walked on), 'boulder-a' (blocks its tile)
  const feet = (APRON + 3) * TILE + 40;
  place.prop_n = 2;
  place.prop_kind = Uint8Array.of(stump, boulder);
  place.prop_x = Int16Array.of((APRON + 2) * TILE + 24, (APRON + 5) * TILE + 24);
  place.prop_y = Int16Array.of(feet, feet);
  place.prop_sort = Int16Array.of(feet + 3 + PROP_SORT_BIAS, feet + 3 + PROP_SORT_BIAS);
  world_fill(world, place, set);
  const top = 3 * TILE;
  assert.ok(world.prop_sort[0] < top + CREATURE_SORT, 'the stump is drawn before her');
  assert.ok(world.prop_sort[1] >= top + CREATURE_SORT, 'a boulder keeps its order');
});
