import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { tileset_made, MIXED_LICENCE } from './tileset-source.mjs';

const KIT = 'ninja-adventure/files/Ninja Adventure - Asset Pack/Backgrounds/Tilesets/TilesetRelief.png';
const terrains = [{ id: 'grass', value: 6 }, { id: 'cliff', value: 8 }];
const desk = {
  'fill-cliff.png': { from: KIT + ' (cut and recoloured)' }, 'fill-grass.png': { from: 'art-jobs/x/grass.png' },
  'cliff-cap-w.png': { from: KIT + ' (an end column)' }, 'tree-broad.png': { from: 'art-jobs/x/tree.png' },
};
const sprite = (kind, group = 'prop') => ({ kind, group, w48: 4, h48: 5, anchor48: [2, 4], footprint: [], frames48: [10], canopy: -1 });
const ts = {
  id: 'set', tile: 48, palette: [1, 2], licence: { spdx: 'CC0-1.0' }, atlas48: Uint8Array.of(1, 2), spriteAtlas48: Uint8Array.of(3),
  lightTables: [{ name: 'dark', map: [0, 1] }],
  tiles: [{ frames: [0] }, { frames: [1, 2] }, { frames: [3] }],
  pairs: [
    { lower: 6, upper: 6, mode: 'opaque', tiles: [], fullVariants: [0], emptyVariants: [] },
    { lower: 8, upper: 6, mode: 'edge', tiles: [1], fullVariants: [], emptyVariants: [65535] },
    { lower: 8, upper: 8, mode: 'opaque', tiles: [], fullVariants: [2], emptyVariants: [] },
  ],
  sprites: [sprite('tree-broad'), sprite('cliff-cap-w'), sprite('rock-a', 'decal'), sprite('rock-a', 'prop')],
};
const world = { T: { GRASS: 0, WATER: 1 }, T_BLOCK: [0, 1] };

function made() {
  return tileset_made({ ts, world, mbtiles: Buffer.from('binary'), desk, terrains, reference: 'f901589' });
}

test('the sources: the two atlases as they are, the metadata, the table of the kinds that block', () => {
  const [atlas, sprites, meta, blocks] = made();
  const files = [atlas.file, sprites.file, meta.file, blocks.file];
  assert.deepEqual(files, ['atlas48.bin', 'sprite-atlas48.bin', 'tileset.json', 'blocks.json']);
  assert.deepEqual(Array.from(atlas.bytes), [1, 2]);
  assert.equal(atlas.row.path_sha256, meta.row.path_sha256);
  assert.equal(atlas.row.licence, MIXED_LICENCE);
  assert.equal(atlas.row.sign, 'pending');
  assert.deepEqual(JSON.parse(blocks.text).tables['tiles/table_blocked'], [0, 1]);
});

test('a tile of a pair with a terrain whose picture is cut from the kit is CC0 and names the kit file; the others are ours', () => {
  const tiles = JSON.parse(made()[2].text).tiles;
  assert.deepEqual(tiles.map((tile) => tile.licence), ['ours', 'CC0-1.0', 'CC0-1.0']);
  assert.equal(tiles[1].kit, 'Backgrounds/Tilesets/TilesetRelief.png');
  assert.equal(tiles[0].kit, undefined);
});

test('a sprite is the kit\'s where its own file of the desk\'s folder is cut from it; two of a kind differ by group', () => {
  const sprites = JSON.parse(made()[2].text).sprites;
  assert.deepEqual(sprites.map((one) => one.name), ['tree-broad', 'cliff-cap-w', 'rock-a-decal', 'rock-a-prop']);
  assert.deepEqual(sprites.map((one) => one.licence), ['ours', 'CC0-1.0', 'ours', 'ours']);
  assert.equal(sprites[1].kit, 'Backgrounds/Tilesets/TilesetRelief.png');
});

test('the tile set in git: every tile and sprite has a unique name and a licence, and a kit piece says its file', () => {
  const set = JSON.parse(readFileSync(new URL('../assets/tiles/tileset.json', import.meta.url), 'utf8'));
  for (const list of [set.tiles, set.sprites]) {
    assert.equal(new Set(list.map((one) => one.name)).size, list.length);
    for (const one of list) {
      assert.ok(['ours', 'CC0-1.0'].includes(one.licence), one.name);
      assert.equal(one.licence === 'CC0-1.0', typeof one.kit === 'string', one.name);
    }
  }
  assert.equal(set.tiles.length, 335);
  assert.equal(set.sprites.length, 192);
});
