// Unit tests of the land's own kind meeting him (rules/spawn-meets.mjs) on the baked place g7-45-41 (seed 1, cell 29).
// Run: node --test src/rules/spawn-meets.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANDK_TALLWOOD } from '../data/map.mjs';
import { spawn_meets } from './spawn-meets.mjs';
import { sites_walkable } from './sites.mjs';
import { cheb } from './cheb.mjs';
import { game_new, game_set_pos, game_set_cell, game_here } from '../state/game.mjs';
import { game_cr_add } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { walk_stands } from '../state/edge.mjs';
import { place_new, place_view, PLACE_VIEW_OK } from '../store/place.mjs';
import { place_json_bytes } from '../../tools/place-pack.mjs';
import { tiles_load } from '../store/tiles.mjs';
import { creatures_load, CREATURES_OK } from '../store/creatures.mjs';
import { manifest_record } from '../store/seed-hand.test.mjs';
import { level_make } from '../store/level.mjs';

const here = (rel) => new URL(rel, import.meta.url).pathname;
const json = (rel) => JSON.parse(readFileSync(here(rel), 'utf8'));
const TULIKO = 19;
const NEAR = 12;
const FROM = 3;

function place_world() {
  const place = place_new();
  assert.equal(place_view(place_json_bytes(json('../../baked/places/g7-45-41.json')), place), PLACE_VIEW_OK);
  const tiles = tiles_load(new Uint8Array(readFileSync(here('../../baked/pack/tiles.pack'))));
  const made = creatures_load(place, tiles.set, manifest_record(json('../../baked/creatures.json')));
  assert.equal(made.err, CREATURES_OK);
  const lv = level_make(place, tiles.set.blocked);
  lv.cw = made.cw;
  sites_walkable(lv.cw, lv);
  return lv;
}

// A game in the place with him on the first tile that walks, and the standable tiles of the place by their distance from him.
function stand(lv) {
  const game = game_new();
  game_set_cell(game, 29, 29);
  const tiles = [];
  for (let y = 0; y < lv.grid.height; y++) for (let x = 0; x < lv.grid.width; x++) if (walk_stands(lv, x, y)) tiles.push([x, y]);
  game_set_pos(game, tiles[0][0], tiles[0][1]);
  return { game, tiles };
}

test('the nearest of the kind is put near him when none stands on his ground within 12 tiles', () => {
  const lv = place_world();
  const { game, tiles } = stand(lv);
  const far = tiles.find(([x, y]) => cheb(x, y, game.x, game.y) > NEAR);
  game_cr_add(game, cr_spec({ id: 90, sp: TULIKO, x: far[0], y: far[1] }));
  spawn_meets(game, lv, LANDK_TALLWOOD);
  const place = game_here(game);
  const away = cheb(place.cr_x[0], place.cr_y[0], game.x, game.y);
  assert.ok(away >= FROM && away <= NEAR, 'she stands ' + away + ' tiles from him');
  assert.ok(walk_stands(lv, place.cr_x[0], place.cr_y[0]), 'on ground that walks');
});

test('one that stands on his ground within 12 tiles stays where she is, and a place with none of the kind changes nothing', () => {
  const lv = place_world();
  const { game, tiles } = stand(lv);
  const near = tiles.find(([x, y]) => cheb(x, y, game.x, game.y) === 5);
  game_cr_add(game, cr_spec({ id: 90, sp: TULIKO, x: near[0], y: near[1] }));
  spawn_meets(game, lv, LANDK_TALLWOOD);
  assert.deepEqual([game_here(game).cr_x[0], game_here(game).cr_y[0]], near);
  const other = stand(lv);
  game_cr_add(other.game, cr_spec({ id: 91, sp: 0, x: other.tiles.at(-1)[0], y: other.tiles.at(-1)[1] }));
  spawn_meets(other.game, lv, LANDK_TALLWOOD);
  assert.deepEqual([game_here(other.game).cr_x[0], game_here(other.game).cr_y[0]], other.tiles.at(-1));
});
