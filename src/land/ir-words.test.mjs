import test from 'node:test';
import assert from 'node:assert/strict';
import { env, made_ir } from './ir-fixture.test.mjs';
import { land_ir_words } from './ir-words.mjs';

const KEYS = ['origin', 'seed', 'id', 'w', 'h', 'type', 'names', 'tileset', 'mirror', 'mood', 'terrain', 'props', 'decals', 'canopy',
  'hearts', 'clues', 'finds', 'landmarks', 'openings', 'spawns', 'wayups', 'reedbanks', 'tone', 'inner', 'ground', 'signs', 'traces',
  'strikes', 'pieces', 'shelter', 'stamps', 'soft', 'falls', 'land'];

test('a land cell is the reference object: its keys, words for kinds and families, whole-cell arrays', () => {
  const E = env();
  const ir = land_ir_words(made_ir(E.land[0], E.land[1]));
  for (const k of KEYS) assert.ok(k in ir, 'key ' + k);
  assert.equal(ir.id, `g7-${E.land[0]}-${E.land[1]}`);
  assert.equal(ir.seed, 1);
  assert.equal(ir.type, 'meadow');
  assert.equal(ir.tileset, 'ninja-test');
  assert.equal(ir.terrain.constructor, Uint8Array);
  assert.equal(ir.terrain.length, ir.w * ir.h);
  assert.equal(ir.tone.length, ir.w * ir.h);
  assert.equal(ir.land.raised.length, (ir.land.w) * (ir.land.h));
  assert.equal(typeof ir.props[0].kind, 'string');
  assert.equal(typeof ir.props[0].fam, 'string');
  assert.equal(ir.props[0].sortY, ir.props[0].y);
  assert.equal(ir.props[0].cx, Math.floor(ir.props[0].x / 48));
  assert.deepEqual(ir.canopy, []);
});

test('the object is a copy: a change to it leaves the record alone', () => {
  const E = env();
  const O = made_ir(E.land[0], E.land[1]);
  const ir = land_ir_words(O);
  const was = O.terrain[0];
  ir.terrain[0] = was + 1;
  ir.props.length = 0;
  assert.equal(O.terrain[0], was);
  assert.ok(O.props.n > 0);
});

test('a wide-water cell has the keys of the reference seaIR: no top, land or banks, an empty hold, a null soft ground', () => {
  const E = env();
  const ir = land_ir_words(made_ir(E.sea[0], E.sea[1]));
  for (const k of ['top', 'land', 'banks']) assert.ok(!(k in ir), 'no ' + k);
  const lists = [ir.props, ir.decals, ir.finds, ir.openings, ir.spawns, ir.wayups, ir.reedbanks, ir.falls];
  assert.deepEqual(lists, [[], [], [], [], [], [], [], []]);
  assert.equal(ir.soft, null);
  assert.equal(ir.inner, null);
  assert.equal(ir.ground, null);
  assert.ok(ir.tone.every((v) => v === 0));
});

test('a cell holds no content of the cell before it: a water cell after a land cell has no set pieces', () => {
  const E = env();
  made_ir(E.land[0], E.land[1]);
  if (E.water === null) return;
  const ir = land_ir_words(made_ir(E.water[0], E.water[1]));
  assert.ok(ir.props.every((p) => p.cluster !== -5));
  assert.deepEqual([ir.names, ir.finds, ir.stamps, ir.pieces, ir.signs], [[], [], [], [], []]);
  assert.deepEqual(ir.inner, { x: 1, y: 1, w: 24, h: 28 });
});
