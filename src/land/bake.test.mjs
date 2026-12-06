import test from 'node:test';
import assert from 'node:assert/strict';
import { rules_read } from '../../tools/land/rules-read.mjs';
import { land_bake, land_bake_words, FORMAT_VERSION } from './bake.mjs';
import { GROUP_PROP, GROUP_DECAL, GROUP_CANOPY, sprite_for } from './bake-steps.mjs';
import { EMPTY } from './dualgrid.mjs';

const rules = rules_read();
const W = 12, H = 12, GRASS = rules.grass, CLIFF = rules.cliffV, WATER = 2;
const at = (x, y) => y * W + x;

// the first prop sprite with a footprint, and the first decal sprite that is no cliff piece
const PROP = rules.sprites.find((s) => s.group === GROUP_PROP && s.footprint.length >= 2);
const DECAL = rules.sprites.find((s) => s.group === GROUP_DECAL && !/^(cliff|wayup)/.test(s.kind));
const CANOPY = rules.sprites.find((s) => s.group === GROUP_CANOPY);

// Grass with a pond (water at (1, 1)), a raised block x 4..8 y 2..4, and one of each thing a cell holds.
function cell_ir() {
  const terrain = new Uint8Array(W * H).fill(GRASS);
  terrain[at(1, 1)] = WATER;
  for (let y = 2; y <= 4; y++) for (let x = 4; x <= 8; x++) terrain[at(x, y)] = CLIFF;
  return {
    id: 'g7-2-3', w: W, h: H, type: 'meadow', names: ['meadow'], tileset: 'ninja-test', terrain,
    props: [{ kind: PROP.kind, x: 100, y: 400, sortY: 400, cx: 9, cy: 9 }], decals: [{ kind: DECAL.kind, x: 50, y: 60, sortY: 60 }],
    canopy: [{ kind: CANOPY.kind, x: 7, y: 8, sortY: 9 }],
    finds: [{ x: 2, y: 3, kinds: ['pod', 'material'], chance: 0.5, what: 'ignored' }],
    landmarks: [{ prop: PROP.kind, x: 6, y: 7, label: 'a stone' }, { prop: '', x: 1, y: 1, label: 'no sprite' }, { prop: 'no-such-sprite', x: 1, y: 2, label: 'x' }],
    openings: [{ side: 'N', from: 2, to: 5, extra: 1 }], spawns: [{ x: 1, y: 2, w: 3, h: 4, species: ['loika'], count: 2, extra: 1 }],
  };
}

test('the place has every key of the reference\'s bakeCell', () => {
  const p = land_bake(cell_ir(), rules);
  const keys = ['id', 'formatVersion', 'set', 'w', 'h', 'type', 'names', 'mirrorOf', 'terrain', 'ground', 'decals', 'props', 'canopy', 'heart', 'clues', 'finds',
    'landmarks', 'openings', 'spawns', 'blockMask', 'rimSteps', 'top'];
  for (const k of keys) assert.equal(k in p, true, k);
  assert.equal(p.formatVersion, FORMAT_VERSION);
  assert.equal(p.set, 'ninja-test');
  assert.equal(p.mirrorOf, '');
  assert.deepEqual(p.heart, { x: 0, y: 0, kinds: [], species: [], revealLine: '', reachBy: 'none' });
  assert.deepEqual(p.clues, []);
  assert.equal(p.top.length, 0);
  assert.equal(p.dgErrors, 0);
});

test('ground is packed by depth; a window of grass, pond and cliff needs more than one layer', () => {
  const p = land_bake(cell_ir(), rules);
  assert.equal(p.ground.length >= 2, true);
  for (const g of p.ground) assert.equal(g.tiles.length, (W + 1) * (H + 1));
  assert.equal(p.ground[0].tiles.every((t) => t !== EMPTY), true);   // the first layer covers every tile
});

test('props, decals and canopy are sprite indexes; the cliff\'s decals come first', () => {
  const p = land_bake(cell_ir(), rules), K = rules.pk;
  assert.deepEqual(p.props, [{ kind: sprite_for(rules, GROUP_PROP, PROP.kind), x: 100, y: 400, sortY: 400 }]);
  assert.deepEqual(p.canopy, [{ kind: sprite_for(rules, GROUP_CANOPY, CANOPY.kind), x: 7, y: 8, sortY: 9 }]);
  assert.equal(p.decals.length, 11);   // five shades, five faces, then the level's own
  assert.deepEqual(p.decals[10], { kind: sprite_for(rules, GROUP_DECAL, DECAL.kind), x: 50, y: 60, sortY: 60 });
  assert.equal(p.decals[0].kind, rules.pieceSprite[K.shadowW]);
  assert.equal(p.decals[0].sortY, p.decals[0].y);
});

test('finds carry their kinds as FIND_KINDS indexes; landmarks keep only those with a sprite; openings and spawns are copied whole', () => {
  const p = land_bake(cell_ir(), rules);
  assert.deepEqual(p.finds, [{ x: 2, y: 3, kinds: [0, 4], chance: 0.5 }]);
  assert.deepEqual(p.landmarks, [{ prop: sprite_for(rules, GROUP_PROP, PROP.kind), x: 6, y: 7, label: 'a stone' }]);
  assert.deepEqual(p.openings, [{ side: 'N', from: 2, to: 5 }]);
  assert.deepEqual(p.spawns, [{ x: 1, y: 2, w: 3, h: 4, species: ['loika'], count: 2 }]);
});

test('the block mask: blocking terrain, the cliff\'s face and flank cells, the footprints; not the top, the ring or the foot', () => {
  const p = land_bake(cell_ir(), rules), bit = (x, y) => (p.blockMask[at(x, y) >> 3] >> (at(x, y) & 7)) & 1;
  assert.equal(p.blockMask.length, (W * H + 7) >> 3);
  assert.equal(bit(1, 1), 1);   // water
  assert.equal(bit(6, 6), 1);   // the face
  assert.equal(bit(6, 3), 0);   // the top
  assert.equal(bit(6, 2), 0);   // a ring cell is drawn as top grass and walks: only the rim step across it is refused
  assert.equal(bit(6, 8), 0);   // the foot row
  assert.equal(bit(0, 11), 0);
  const fp = PROP.footprint;
  assert.equal(bit(9 + fp[0], 9 + fp[1]), 1);   // the prop's own footprint
});

test('rim steps are the cliff\'s', () => {
  const p = land_bake(cell_ir(), rules);
  assert.equal(p.rimSteps[at(6, 2)] & 1, 1);   // the lip's top row may not step up
  assert.equal(p.rimSteps[at(6, 1)] & 2, 2);   // and the cell above may not step down
  assert.equal(p.rimSteps[at(0, 0)], 0);
});

test('a terrain value the table lacks is counted and the ground is empty', () => {
  const ir = cell_ir();
  ir.terrain[at(0, 0)] = 99;
  const p = land_bake(ir, rules);
  assert.equal(p.dgErrors, 1);
  assert.equal(p.dgCode, 1);
  assert.deepEqual(p.ground, []);
});

test('the words written out give the IR\'s own back', () => {
  const ir = cell_ir(), w = land_bake_words(land_bake(ir, rules), rules);
  assert.deepEqual(w.props.map((p) => p.kind), [PROP.kind]);
  assert.deepEqual(w.canopy.map((p) => p.kind), [CANOPY.kind]);
  assert.equal(w.decals[10].kind, DECAL.kind);
  assert.equal(w.decals[0].kind, 'cliff-shadow-w');
  assert.deepEqual(w.finds[0].kinds, ['pod', 'material']);
  assert.equal(w.landmarks[0].prop, PROP.kind);
});

test('the same IR bakes the same place twice', () => {
  const a = land_bake(cell_ir(), rules), b = land_bake(cell_ir(), rules);
  assert.deepEqual(a, b);
});
