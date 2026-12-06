import test from 'node:test';
import assert from 'node:assert/strict';
import { land_layout, land_layout_rules, land_grid, land_fit_lists } from './layout.mjs';
import { RULES, SPRITES, TERRAINS, mk_place, mk_ir, mk_o } from './layout-test-k.mjs';
import { T_GRASS, T_WATER, T_DARK, T_SAND, L_WOOD, L_ROCK } from './layout-k.mjs';

test('rules: a terrain byte with no table entry is grass; the cliff is named by its id', () => {
  assert.equal(RULES.tile_of[0], T_GRASS);
  assert.equal(RULES.tile_of[1], T_WATER);
  assert.equal(RULES.tile_of[200], T_GRASS);
  assert.equal(RULES.cliff, 2);
  assert.equal(land_layout_rules(SPRITES, [{ value: 4, id: 'x', T: 'NOPE' }]).cliff, -1);
});

test('grid: the keys of the place file, plain data', () => {
  const g = land_grid(land_layout(mk_place(), mk_ir(), RULES, mk_o()));
  assert.deepEqual(Object.keys(g).sort(), ['cave', 'clear', 'compId', 'compOfSide', 'feats', 'findSlots', 'h', 'mainComp', 'name', 'openings', 'podSlots', 'press', 'reach', 'rimSteps', 'shade',
    'shelter', 'signs', 'spawnPt', 'spawns', 'stamps', 'steep', 'strikes', 'terr', 'tiles', 'traces', 'w']);
  assert.equal(g.tiles.length, 24 * 28);
  assert.equal(g.w, 24);
  assert.equal(g.name, 'meadow');
  assert.deepEqual(g.openings, [{ side: 'N', from: 10, to: 15 }]);
});

test('layout: the landmark names the place, the cell shifts the IR into its own tiles, the land sets the base', () => {
  const ir = mk_ir({ landmarks: [{ kind: 'stone', name: 'Old Stone', label: 'Old Stone', slot: 1, x: 9, y: 9 }], spawns: [{ x: 5, y: 6, w: 2, h: 2, species: ['loika'], count: 1 }], traces: [{ kind: 'paw', x: 3, y: 3 }] });
  const lay = land_layout(mk_place(), ir, RULES, mk_o({ land: L_WOOD }));
  assert.equal(lay.name, 'Old Stone');
  assert.deepEqual(lay.landmark, { kind: 'stone', name: 'Old Stone', slot: 1, x: 8, y: 8 });
  assert.deepEqual(lay.spawns[0], { x: 4, y: 5, w: 2, h: 2, species: ['loika'], count: 1 });
  assert.deepEqual(lay.traces, [{ kind: 'paw', x: 2, y: 2 }]);
  assert.equal(lay.base, T_DARK);
  assert.equal(land_layout(mk_place(), ir, RULES, mk_o({ land: L_ROCK })).base, T_SAND);
  assert.equal(land_layout(mk_place(), ir, RULES, mk_o()).base, T_GRASS);
});

test('layout: banks are cut to the cell and take an id above every cell edge', () => {
  const ir = mk_ir({ origin: { x: 100, y: 200 }, banks: [{ x: 3, y: 4, w: 2, h: 1 }, { x: 99, y: 4, w: 2, h: 1 }] });
  const lay = land_layout(mk_place(), ir, RULES, mk_o());
  assert.equal(lay.banks.length, 1);
  assert.deepEqual(lay.banks[0], { x: 2, y: 3, w: 2, h: 4, ei: (1 << 20) + (200 + 4) * 4096 + 100 + 3 });
});

test('layout: the input place is never changed', () => {
  const place = mk_place({ decals: [{ kind: 0, x: 100, y: 100 }] });
  const before = JSON.stringify(place.decals);
  land_layout(place, mk_ir({ finds: [{ x: 3, y: 3, kinds: ['stone'], chance: 1, what: 'stone' }] }), RULES, mk_o());
  assert.equal(JSON.stringify(place.decals), before);
});

test('fit lists: plain copies of the four lists', () => {
  const lay = land_layout(mk_place(), mk_ir({ finds: [{ x: 3, y: 3, kinds: ['pod'], chance: 1, what: 'pod', herd: 1 }] }), RULES, mk_o());
  const l = land_fit_lists(lay);
  assert.deepEqual(l.podSlots, [{ x: 2, y: 2, on: true, forced: false, herd: 1 }]);
  assert.deepEqual(Object.keys(l).sort(), ['feats', 'findSlots', 'podSlots', 'strikes']);
  assert.notEqual(l.podSlots[0], lay.podSlots[0]);
  void TERRAINS;
});
