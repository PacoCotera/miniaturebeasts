import test from 'node:test';
import assert from 'node:assert/strict';
import { rules_read } from '../../tools/land/rules-read.mjs';
import { EMPTY, FILL_CODE, ALT_CODE, KIND_STRIDE, FULL_BASE } from './dualgrid.mjs';
import { FIND_KINDS, GROUP_PROP, GROUP_DECAL, find_kind_index, sprite_for, footprint_cells, layers_to_tile_ids } from './bake-steps.mjs';

const rules = rules_read();

test('find kinds are numbers by their place in the list', () => {
  assert.deepEqual(FIND_KINDS, ['pod', 'fruit', 'dew', 'stone', 'material']);
  assert.equal(find_kind_index('dew'), 2);
  assert.equal(find_kind_index('nothing'), -1);
});

test('a sprite is its index in the tile set\'s table, by group and kind', () => {
  const i = sprite_for(rules, GROUP_DECAL, 'cliff-face-1');
  assert.equal(rules.sprites[i].kind, 'cliff-face-1');
  assert.equal(rules.sprites[i].group, GROUP_DECAL);
  assert.equal(sprite_for(rules, GROUP_PROP, 'cliff-face-1'), -1);   // the group counts
  assert.equal(sprite_for(rules, GROUP_DECAL, 'no-such-sprite'), -1);
});

test('footprints mark the cells a prop covers, inside the place only', () => {
  const s = rules.sprites.findIndex((x) => x.group === GROUP_PROP && x.footprint.length >= 2);
  const kind = rules.sprites[s].kind, fp = rules.sprites[s].footprint;
  const bits = new Uint8Array(10 * 10);
  footprint_cells({ w: 10, h: 10, props: [{ kind, cx: 4, cy: 5 }, { kind: 'no-such-sprite', cx: 1, cy: 1 }] }, rules, bits);
  assert.equal(bits[(5 + fp[1]) * 10 + 4 + fp[0]], 1);
  assert.equal(bits.reduce((a, b) => a + b, 0) <= fp.length / 2, true);
  const out = new Uint8Array(100);
  footprint_cells({ w: 10, h: 10, props: [{ kind, cx: -50, cy: -50 }] }, rules, out);
  assert.equal(out.reduce((a, b) => a + b, 0), 0);
});

test('tile codes become tile ids: the fill, a slot, an all-upper variant, a variant row, nothing', () => {
  const GRASS = rules.grass, lay = rules.lay[GRASS];
  const tiles = Uint16Array.from([FILL_CODE, KIND_STRIDE * 0 + 5, ALT_CODE + 16 * lay.kinds[0].over + 3, EMPTY]);
  const [out] = layers_to_tile_ids({ layers: [{ terrain: GRASS, tone: 0, tiles }] }, rules);
  assert.equal(out.tiles[0], rules.pairs[lay.fillRow].full[0]);
  assert.equal(out.tiles[1], rules.pairs[lay.kinds[0].over].tiles[5]);
  assert.equal(out.tiles[2], rules.pairs[lay.kinds[0].over].tiles[3]);
  assert.equal(out.tiles[3], 0xFFFF);
  assert.equal(FULL_BASE, 16);
});

test('the tone layer maps its corner mask through the tone row, and a variant code through its own row', () => {
  const t = rules.tone, tiles = Uint16Array.from([9, ALT_CODE + 16 * t.rowRaised + 2, EMPTY]);
  const [out] = layers_to_tile_ids({ layers: [{ terrain: -1, tone: 1, tiles }] }, rules);
  assert.equal(out.tiles[0], rules.pairs[t.row].tiles[9]);
  assert.equal(out.tiles[1], rules.pairs[t.rowRaised].tiles[2]);
  assert.equal(out.tiles[2], 0xFFFF);
});
