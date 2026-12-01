// The core test for the baked place and its tiles: node --test src/store/baked.test.mjs   (from the repo root, or give the full path)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { BAKED_OK, BAKED_ERR_FORMAT, BAKED_ERR_SIZE, BAKED_ERR_ATLAS, baked_place_load, baked_walk_load, baked_tiles_load, baked_tile_blocked } from './baked.mjs';

const D = new URL('../../baked/', import.meta.url);
const text = (p) => JSON.parse(readFileSync(new URL(p, D), 'utf8'));
const raw = (p) => new Uint8Array(readFileSync(new URL(p, D)));
const sha = (b) => createHash('sha256').update(b).digest('hex');

const PLACE = 'places/g7-36-52.json';

test('the baked place loads, with every grid the size its width and height give', () => {
  const r = baked_place_load(text(PLACE));
  assert.equal(r.err, BAKED_OK);
  const p = r.place, g = p.grid;
  assert.equal(p.id, 'g7-36-52');
  assert.equal(p.seed, 1);
  assert.equal(p.cell, 196);
  assert.equal(g.w * g.h, 672);
  assert.equal(g.tiles.length, 672);
  assert.equal(g.reach.length, 672);
  assert.equal(p.terrain.length, p.w * p.h);
  assert.equal(p.ground.length, 3);
  assert.equal(p.ground[0].length, (p.w + 1) * (p.h + 1));
});

test('the pawn starts on a tile that can be reached and does not block', () => {
  const p = baked_place_load(text(PLACE)).place, g = p.grid;
  const walk = baked_walk_load(text('walk.json'));
  assert.equal(walk.err, BAKED_OK);
  assert.equal(g.reach[g.spawn_y * g.w + g.spawn_x], 1);
  assert.equal(baked_tile_blocked(g, walk.blocked, g.spawn_x, g.spawn_y), 0);
  assert.equal(baked_tile_blocked(g, walk.blocked, -1, 0), 1);
  assert.equal(baked_tile_blocked(g, walk.blocked, g.w, 0), 1);
});

test('every tile kind of the place has a row in the blocked table', () => {
  const g = baked_place_load(text(PLACE)).place.grid, walk = baked_walk_load(text('walk.json'));
  let top = 0;
  for (let i = 0; i < g.tiles.length; i++) if (g.tiles[i] > top) top = g.tiles[i];
  assert.ok(top < walk.blocked.length);
});

test('the tile set loads, and its atlases are the bytes the file names by hash', () => {
  const meta = text('tiles/ninja-test.json'), atlas = raw('tiles/ninja-test.atlas48.bin'), sprites = raw('tiles/ninja-test.sprites48.bin');
  const r = baked_tiles_load(meta, atlas, sprites);
  assert.equal(r.err, BAKED_OK);
  assert.equal(r.set.tile, 48);
  assert.equal(sha(r.set.atlas), meta.atlas48Sha256);
  assert.equal(sha(r.set.sprite_atlas), meta.spriteAtlas48Sha256);
  assert.equal(r.set.atlas.length % (48 * 48), 0);
  assert.ok(r.set.palette.length <= 256);
});

test('the place only names tiles the set has', () => {
  const p = baked_place_load(text(PLACE)).place, set = baked_tiles_load(text('tiles/ninja-test.json'), raw('tiles/ninja-test.atlas48.bin'), raw('tiles/ninja-test.sprites48.bin')).set;
  const EMPTY = 65535;   // an empty cell of a ground layer
  for (let l = 0; l < p.ground.length; l++) for (let i = 0; i < p.ground[l].length; i++) assert.ok(p.ground[l][i] === EMPTY || p.ground[l][i] < set.tiles.length, 'layer ' + l + ' tile ' + i);
  for (let i = 0; i < p.decals.length; i++) assert.ok(p.decals[i].kind < set.tiles.length);
  for (let i = 0; i < p.props.length; i++) assert.ok(p.props[i].kind < set.sprites.length);
});

test('a file of another format, a short grid or a short atlas is refused with its code', () => {
  assert.equal(baked_place_load({ format: 2 }).err, BAKED_ERR_FORMAT);
  const rec = text(PLACE);
  rec.grid.tiles = rec.grid.tiles.slice(1);
  assert.equal(baked_place_load(rec).err, BAKED_ERR_SIZE);
  const meta = text('tiles/ninja-test.json');
  assert.equal(baked_tiles_load(meta, raw('tiles/ninja-test.atlas48.bin').slice(1), raw('tiles/ninja-test.sprites48.bin')).err, BAKED_ERR_ATLAS);
});
