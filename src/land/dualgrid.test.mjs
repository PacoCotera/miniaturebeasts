import test from 'node:test';
import assert from 'node:assert/strict';
import { rules_read } from '../../tools/land/rules-read.mjs';
import { EMPTY, FILL_CODE, KIND_STRIDE, FULL_BASE, ALT_CODE, ERR_TERRAIN_VALUE, NE, NW, TAG_FORD_BANK, TAG_NONE } from './dualgrid.mjs';
import { hash32, vhash, cell, corners, splitCode, terrainLayers, packDepth } from './dualgrid.mjs';

const rules = rules_read();
const GRASS = rules.grass, WATER = 2, SAND = 3, DEEP = 1;

test('the hash of a place id and a tile is the reference\'s (FNV-1a)', () => {
  assert.equal(hash32('g7-36-52', 3, 4), 260727630);
  assert.equal(hash32('', 863, 1455), 611548599);
  assert.equal(hash32('1/south', 0, -5), 3362232198);
  assert.equal(hash32('a', -1, 70000), 3852309514);
  assert.equal(vhash('x', { x: 863, y: 1455 }, 0, 0), 611548599);   // an origin hashes by world position
  assert.equal(vhash('g7-36-52', null, 3, 4), 260727630);
});

test('a cell outside the place reads as the nearest edge cell; four corners of a tile', () => {
  const t = Uint8Array.from([1, 2, 3, 4, 5, 6]);   // 3 x 2
  assert.equal(cell(t, 3, 2, -5, -5), 1);
  assert.equal(cell(t, 3, 2, 9, 9), 6);
  assert.deepEqual(Array.from(corners(t, 3, 2, 1, 1, new Int32Array(4))), [1, 2, 4, 5]);
  assert.deepEqual(Array.from(corners(t, 3, 2, 0, 0, new Int32Array(4))), [1, 1, 1, 1]);
});

test('a tile code splits into a fill, an all-upper variant or a slot of a kind', () => {
  assert.deepEqual(splitCode(FILL_CODE + 3), { fill: 3, kind: -1, full: -1, slot: -1 });
  assert.deepEqual(splitCode(KIND_STRIDE * 2 + 9), { fill: -1, kind: 2, full: -1, slot: 9 });
  assert.deepEqual(splitCode(KIND_STRIDE + FULL_BASE + 2), { fill: -1, kind: 1, full: 2, slot: -1 });
  assert.equal(splitCode(EMPTY).fill, -1);
});

test('a window of grass is one layer of fills', () => {
  const dg = terrainLayers({ id: 'p', w: 3, h: 2, terrain: new Uint8Array(6).fill(GRASS) }, rules);
  assert.equal(dg.errors, 0);
  assert.equal(dg.w1, 4);
  assert.equal(dg.layers.filter((l) => !l.tone).length, 1);
  assert.equal(dg.layers[0].terrain, GRASS);
  for (const c of dg.layers[0].tiles) assert.ok(c >= FILL_CODE && c < FILL_CODE + rules.lay[GRASS].fillCount);
});

test('grass beside water puts the water under it and the edge over it', () => {
  const t = new Uint8Array(4 * 4).fill(WATER);
  for (let y = 0; y < 4; y++) for (let x = 2; x < 4; x++) t[y * 4 + x] = GRASS;
  const dg = terrainLayers({ id: 'p', w: 4, h: 4, terrain: t }, rules);
  assert.equal(dg.errors, 0);
  assert.deepEqual(dg.layers.filter((l) => !l.tone).map((l) => l.terrain), [WATER, GRASS]);
  const over = dg.layers[1].tiles[1 * 5 + 2];   // dual tile (2, 1): its west corners are water, its east corners grass
  assert.equal(over % KIND_STRIDE, NE | 1);
  assert.equal(splitCode(over).kind >= 0, true);
});

test('the layers come lowest z first, a tone layer last, and a tone corner beside the tile is a fault', () => {
  const t = new Uint8Array(9).fill(GRASS);
  t[0] = SAND;
  const tone = new Uint8Array(9);
  tone[8] = 1;
  const dg = terrainLayers({ id: 'p', w: 3, h: 3, terrain: t, tone }, rules);
  assert.equal(dg.errors, 0);
  assert.equal(dg.layers[dg.layers.length - 1].tone, 1);
  assert.equal(dg.layers[dg.layers.length - 1].tiles[3 * 4 + 3], NW | NE | 2 | 1);   // the corner cell's tile reads the cell four times (clamp)
  assert.equal(dg.layers[dg.layers.length - 1].tiles[0], EMPTY);
  const bad = new Uint8Array(9);
  bad[0] = 1;   // tone on the sand cell: its tile is not wholly grass
  const f = terrainLayers({ id: 'p', w: 3, h: 3, terrain: t, tone: bad }, rules);
  assert.equal(f.errors, 1);
  assert.equal(f.code, 4);
});

test('a terrain value the table lacks is counted, with its code', () => {
  const t = new Uint8Array(4).fill(GRASS);
  t[1] = 99;
  t[2] = 98;
  const dg = terrainLayers({ id: 'p', w: 2, h: 2, terrain: t }, rules);
  assert.equal(dg.errors, 2);
  assert.equal(dg.code, ERR_TERRAIN_VALUE);
  assert.equal(dg.layers.filter((l) => !l.tone).length, 0);
});

test('a lower terrain that no kind of the upper lists is a fault, not a silent tile', () => {
  const lay = rules.lay.slice();
  lay[GRASS] = { ...rules.lay[GRASS], kinds: [] };
  const t = new Uint8Array(9).fill(GRASS);
  t[4] = DEEP;
  const dg = terrainLayers({ id: 'p', w: 3, h: 3, terrain: t }, { ...rules, lay });
  assert.equal(dg.errors > 0, true);
  assert.equal(dg.code, 2);
});

test('pack by depth: the k-th drawn entry of every tile goes to layer k', () => {
  const a = Uint16Array.from([5, EMPTY, 7, EMPTY]), b = Uint16Array.from([6, 8, EMPTY, EMPTY]);
  const p = packDepth([{ tiles: a }, { tiles: b }], 2, 2);
  assert.equal(p.length, 2);
  assert.deepEqual(Array.from(p[0]), [5, 8, 7, EMPTY]);
  assert.deepEqual(Array.from(p[1]), [6, EMPTY, EMPTY, EMPTY]);
  assert.deepEqual(packDepth([], 2, 2), []);
  assert.equal(ALT_CODE < FILL_CODE, true);
});

test('no kind number times the stride reaches ALT_CODE (a clash drew deep-water blocks on raised paths)', () => {
  for (const L of rules.lay) if (L && L.kinds) assert.equal(KIND_STRIDE * L.kinds.length + KIND_STRIDE <= ALT_CODE, true);
});

test('the path\'s bank over water takes the plain sheet beside a crossing, and the lit-rim sheet elsewhere', () => {
  const PATH = 5, FORD = 20, kinds = rules.lay[PATH].kinds;
  const kind_at = (ground) => {
    const terrain = Uint8Array.from([PATH, PATH, WATER, WATER, PATH, ground, WATER, WATER]);
    const dg = terrainLayers({ id: 'p', w: 4, h: 2, terrain }, rules);
    assert.equal(dg.errors, 0);
    return kinds[splitCode(dg.layers.find((layer) => layer.terrain === PATH).tiles[1 * dg.w1 + 2]).kind].tag;
  };
  assert.equal(kind_at(FORD), TAG_FORD_BANK);
  assert.equal(kind_at(PATH), TAG_NONE);
});
