// Unit tests of rules/fit.mjs and of the level's one writer of the lists in force: the set of shut sides of a cell, the fit that comes in force when he enters, at load and when a place is added,
// and what a place remembers of a bush or a slab following the piece by its id. Run: node --test src/rules/fit.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP_W, PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { FIT_N, FIT_S, FIT_W, FIT_E } from '../data/fit.mjs';
import { FEAT_BUSH } from '../data/walk.mjs';
import { FEAT_SLAB } from '../data/hold.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { game_new, game_set_out, game_set_phase, game_set_cell } from '../state/game.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { level_make } from '../store/level.mjs';
import { level_fit_put, level_fit_of, level_feat_at } from '../state/level.mjs';
import { fit_shut_sides, fit_enter, fit_added, fit_load } from './fit.mjs';

const W = 8;
const H = 8;
const CELL = 6 * MAP_W + 4;
const blocked = Uint8Array.from([0, 1]);

// The grid's own lists have bush b0 at 2,2, bush b1 at 5,5 and slab s0 at 3,6; the fit for the east side shut puts b0 at 1,4 and leaves no b1 (a find not placed): the ids after it move.
const OWN = [{ kind: 'b', id: 'b0', x: 2, y: 2 }, { kind: 'b', id: 'b1', x: 5, y: 5 }, { kind: 's', id: 's0', x: 3, y: 6, under: 'none' }, { kind: 'k', id: 'k0', ch: 0, x: 6, y: 1 }];
const EAST = { feats: [{ kind: 'b', id: 'b0', x: 1, y: 4 }, { kind: 's', id: 's0', x: 3, y: 6, under: 'none' }, { kind: 'k', id: 'k0', ch: 0, x: 6, y: 2 }], findSlots: [{ x: 4, y: 4, kinds: ['fruit'] }], podSlots: [{ x: 1, y: 1 }], strikes: [] };

function make_grid(with_fits) {
  const by = new Array(16).fill(0);
  for (let s = 0; s < 16; s++) if (s & FIT_E) by[s] = 1;
  return {
    w: W, h: H, tiles: new Uint8Array(W * H), reach: new Uint8Array(W * H).fill(1), steep: new Uint8Array(W * H), press: new Uint8Array(W * H),
    feats: OWN, findSlots: [], find_slots: [{ x: 7, y: 7, kinds: ['fruit'] }], pod_slots: [{ x: 0, y: 0 }], strikes: [], openings: [], name: 'meadow',
    fits: with_fits ? { by: Uint8Array.from(by), list: [EAST] } : null,
  };
}

// A world holding the place of CELL (and a neighbour cell for a second place), the game set out from `start` with `range`, the phase `phase`. `sides` are the manifest's codes N, S, W, E.
function make_world(with_fits, sides, start, range, phase) {
  const lv = level_make(make_grid(with_fits), blocked);
  lv.cw = { ways: new Uint8Array(0), sides: Uint8Array.from(sides) };
  const w = world_new({});
  world_add(w, CELL, lv, 'meadow');
  const g = game_new();
  game_set_out(g, start, range);
  game_set_cell(g, CELL, CELL);
  game_set_phase(g, phase);
  return { g: g, w: w, lv: lv };
}

test('with no expedition nothing is shut, whatever the manifest says', () => {
  const { g, w } = make_world(1, [3, 3, 3, 3], CELL, 2, PHASE_START);
  assert.equal(fit_shut_sides(g, w, CELL), 0);
});

test('a side is shut when the manifest calls it anything but open', () => {
  const { g, w } = make_world(1, [0, 7, 0, 9], CELL, 2, PHASE_MAP);
  assert.equal(fit_shut_sides(g, w, CELL), FIT_S | FIT_E);
});

test('a side is shut when the cell across is past the Probe\'s range of this expedition, and not one cell short of it', () => {
  const near = make_world(1, [0, 0, 0, 0], CELL - 2, 2, PHASE_MAP);   // start two cells west: the east cell across is 1 from the start, the west 3
  assert.equal(fit_shut_sides(near.g, near.w, CELL), FIT_E);   // the east cell across is 3 from the start, one past the range of 2
  const edge = make_world(1, [0, 0, 0, 0], CELL - 2, 1, PHASE_MAP);   // range 1: the cell here is 2 away already, so every cell across but the west is past it
  assert.equal(fit_shut_sides(edge.g, edge.w, CELL), FIT_N | FIT_S | FIT_E);
  const wide = make_world(1, [0, 0, 0, 0], CELL - 2, 4, PHASE_MAP);   // a second tier's range keeps all four open
  assert.equal(fit_shut_sides(wide.g, wide.w, CELL), 0);
});

test('a cell the game does not hold has no shut side', () => {
  const { g, w } = make_world(1, [3, 3, 3, 3], CELL, 2, PHASE_MAP);
  assert.equal(fit_shut_sides(g, w, CELL + 1), 0);
});

test('the fit of a set of shut sides: 0 is the grid\'s own, a place with no fits reads as one fit, a set past sixteen is the own', () => {
  const a = make_world(1, [0, 0, 0, 0], CELL, 2, PHASE_MAP);
  assert.equal(a.lv.fit_n, 2);
  assert.equal(level_fit_of(a.lv, 0), 0);
  assert.equal(level_fit_of(a.lv, FIT_E), 1);
  assert.equal(level_fit_of(a.lv, FIT_E | FIT_N), 1);
  assert.equal(level_fit_of(a.lv, FIT_N), 0);
  assert.equal(level_fit_of(a.lv, 16), 0);
  const b = make_world(0, [0, 0, 0, 0], CELL, 2, PHASE_MAP);
  assert.equal(b.lv.fit_n, 1);
  assert.equal(level_fit_of(b.lv, FIT_E), 0);
});

test('entering a place with its east side shut puts the east fit in force: the bush on its other tile, the lists swapped', () => {
  const { g, w, lv } = make_world(1, [0, 0, 0, 1], CELL, 2, PHASE_MAP);
  assert.equal(level_feat_at(lv, 2, 2), 0);   // the grid's own list is in force at first: b0 at 2,2
  assert.equal(lv.find_slots[0].x, 7);
  assert.equal(fit_enter(g, w, CELL), 1);
  assert.equal(lv.fit_now, 1);
  assert.equal(level_feat_at(lv, 2, 2), -1);
  assert.equal(level_feat_at(lv, 1, 4), 0);
  assert.equal(lv.feat_n, 3);   // b1 is not placed in this fit; the stone follows the bush and the slab
  assert.equal(lv.feat_kind[1], FEAT_SLAB);
  assert.equal(lv.feat_kind[2], FEAT_STONE);
  assert.equal(lv.find_slots[0].x, 4);
  assert.equal(lv.pod_slots[0].x, 1);
  assert.equal(lv.feat_y[2], 2);
});

test('a place with no side shut keeps the grid\'s own lists', () => {
  const { g, w, lv } = make_world(1, [0, 0, 0, 0], CELL, 2, PHASE_MAP);
  assert.equal(fit_enter(g, w, CELL), 0);
  assert.equal(lv.feat_n, 4);   // two bushes, a slab and a stone
  assert.equal(lv.find_slots[0].x, 7);
});

test('what a place remembers follows the piece by its id: a bare bush b0, a pushed slab', () => {
  const { g, w, lv } = make_world(1, [0, 0, 0, 1], CELL, 2, PHASE_MAP);
  const pl = g.place[CELL];
  pl.bare[0] = 1;   // b0
  pl.bare[1] = 1;   // b1
  pl.slab.moved[2] = 1;   // s0, third of the own list
  pl.slab.x[2] = 4;
  pl.slab.y[2] = 6;
  pl.slab.left[2] = 3;
  fit_enter(g, w, CELL);
  assert.equal(pl.bare[0], 1);   // b0 is first still
  assert.equal(pl.bare[1], 0);   // slot 1 is now s0, which is no bush
  assert.equal(pl.slab.moved[1], 1);   // s0 is second now
  assert.equal(pl.slab.x[1], 4);
  assert.equal(pl.slab.left[1], 3);
  assert.equal(pl.slab.moved[2], 0);
  assert.equal(lv.feat_id[1], 0);
  assert.equal(lv.feat_kind[0], FEAT_BUSH);
  lv.cw.sides[3] = 0;   // the east side open again (the set shut is then the sides that are not east): back to the own list, b0 first and s0 third
  game_set_out(g, CELL, 2);
  fit_enter(g, w, CELL);
  assert.equal(lv.fit_now, 0);
  assert.equal(pl.bare[0], 1);
  assert.equal(pl.slab.moved[2], 1);
  assert.equal(pl.slab.moved[1], 0);
});

test('a fit changes only when it is asked for: the shut sides alone move nothing', () => {
  const { g, w, lv } = make_world(1, [0, 0, 0, 1], CELL, 2, PHASE_PLACE);
  assert.equal(lv.fit_now, 0);
  assert.equal(fit_shut_sides(g, w, CELL), FIT_E);
  assert.equal(lv.fit_now, 0);
});

test('a place added during an expedition takes its fit; a place in a game not under way keeps the own', () => {
  const run = make_world(1, [0, 0, 0, 1], CELL, 2, PHASE_MAP);
  fit_added(run.g, run.w, [CELL, CELL + 5]);   // the second is not held
  assert.equal(run.lv.fit_now, 1);
  const idle = make_world(1, [0, 0, 0, 1], CELL, 2, PHASE_START);
  fit_added(idle.g, idle.w, [CELL]);
  assert.equal(idle.lv.fit_now, 0);
});

test('at load every place held takes its fit, the bushes by id and the slabs as the record kept them', () => {
  const { g, w, lv } = make_world(1, [0, 0, 0, 1], CELL, 2, PHASE_PLACE);
  const pl = g.place[CELL];
  pl.bare[0] = 1;   // b0, read by id into the grid's own list at load
  pl.slab.moved[1] = 1;   // the record was saved under the east fit: s0 is the second there
  pl.slab.x[1] = 4;
  fit_load(g, w);
  assert.equal(lv.fit_now, 1);
  assert.equal(pl.bare[0], 1);
  assert.equal(pl.slab.moved[1], 1);
  assert.equal(pl.slab.x[1], 4);
});

test('the writer leaves a fit already in force and a number it has no fit for', () => {
  const { lv } = make_world(1, [0, 0, 0, 0], CELL, 2, PHASE_MAP);
  level_fit_put(lv, null, 1, 0);
  const before = lv.feat_x[0];
  level_fit_put(lv, null, 1, 0);
  level_fit_put(lv, null, 5, 0);
  level_fit_put(lv, null, -1, 0);
  assert.equal(lv.fit_now, 1);
  assert.equal(lv.feat_x[0], before);
});
