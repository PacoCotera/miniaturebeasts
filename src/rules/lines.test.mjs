// Unit tests of a closed way in's line (rules/lines.mjs), what reads it (the walk, the veil, the edge) and the move at load (rules/resume.mjs resume_land).
// Run: node --test src/rules/lines.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { lines_apply } from './lines.mjs';
import { resume_land } from './resume.mjs';
import { seen_walk_lift, seen_is_seen } from './seen.mjs';
import { walk_check, edge_side_open, edge_landing } from '../state/edge.mjs';
import { game_new, game_set_out, game_set_cell, game_set_pos, game_set_phase, game_set_facing, game_place } from '../state/game.mjs';
import { place_hand, place_hand_open, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { PLACE_SIDE_W } from '../data/place-file.mjs';
import { level_walks, level_feat_at, level_kind } from '../state/level.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { game_cr_made } from '../state/creature.mjs';
import { DIR_LEFT, DIR_RIGHT, WHY_OPEN, WHY_BLOCKED, T_ROCK, FEAT_BUSH } from '../data/walk.mjs';
import { FEAT_SLAB, UNDER_MAT } from '../data/hold.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';

const W = 8;
const H = 8;
const CELL = 5 * 16 + 5;    // inside the map, not on its ring
const EDGE = 5 * 16;        // x 0: its west side is off the map
const blocked = Uint8Array.from([0, 1]);

// An 8 x 8 place of open ground with one way in on its west side (rows 1 to 8, one based), `ways` 0 or 1 for it, and `feats` set pieces.
function make_world(cell, ways, feats, range) {
  const p = place_hand(W, H);
  place_hand_open(p, PLACE_SIDE_W, 1, 8);
  for (const f of feats || []) {
    const s = place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
    if (f.under !== undefined) p.fit[0].feat_under[s] = f.under;
  }
  const lv = level_make(p, blocked);
  lv.cw = { ways: Uint8Array.from([ways]), sites: { count: 1 } };   // a place already made: resume_land makes no creatures here
  const w = world_new({});
  world_add(w, cell, lv);
  const g = game_new();
  game_set_out(g, cell, range);
  game_set_cell(g, cell, cell);
  game_cr_made(g, g.slot);
  return { g: g, w: w, lv: lv };
}

test('a closed way in blocks its tiles two deep across its gap, and the grid is not written', () => {
  const { g, w, lv } = make_world(CELL, 0, [], 1);
  lines_apply(g, w, g.slot);
  for (let y = 0; y < H; y++) {
    assert.equal(level_walks(lv, y * W), 0);
    assert.equal(level_walks(lv, y * W + 1), 0);
    assert.equal(level_walks(lv, y * W + 2), 1);
  }
  assert.equal(lv.grid.tiles[0], 0);
  assert.equal(level_kind(lv, 0), T_ROCK);
  assert.equal(walk_check(lv, 2, 3, DIR_LEFT), WHY_BLOCKED);
  assert.equal(walk_check(lv, 3, 3, DIR_LEFT), WHY_OPEN);
});

test('a way the bake calls open blocks nothing', () => {
  const { g, w, lv } = make_world(CELL, 1, [], 1);
  lines_apply(g, w, g.slot);
  assert.equal(lv.line.reduce((a, b) => a + b, 0), 0);
});

test('a range side blocks nothing: the cell across is past the Probe\'s range', () => {
  const { g, w, lv } = make_world(CELL, 0, [], 0);   // range 0: the cell across is one off
  lines_apply(g, w, g.slot);
  assert.equal(lv.line.reduce((a, b) => a + b, 0), 0);
});

test('a side off the map is closed whatever the range, unless a region lies beyond it', () => {
  const { g, w, lv } = make_world(EDGE, 0, [], 0);
  lines_apply(g, w, g.slot);
  assert.equal(level_walks(lv, 0), 0);
  w.realm.seed = SET_SEEDS[0];   // a seed of the set has a land beside every side; the place has no stones, so no row in their table
  lines_apply(g, w, g.slot);
  assert.equal(lv.line.reduce((a, b) => a + b, 0), 0);
});

test('a side toward a cell on the map\'s border ring is the range\'s to decide, never a coast', () => {
  const { g, w, lv } = make_world(1 * 16 + 1, 0, [], 0);   // x 1: its west cell (x 0) is past range 0
  lines_apply(g, w, g.slot);
  assert.equal(lv.line.reduce((a, b) => a + b, 0), 0);
});

test('a bush or slab under a line is held out of the lists and comes back when the line draws back', () => {
  const feats = [{ kind: FEAT_BUSH, id: 0, x: 1, y: 3 }, { kind: FEAT_BUSH, id: 1, x: 4, y: 3 }, { kind: FEAT_SLAB, id: 0, x: 0, y: 5, under: UNDER_MAT }];
  const { g, w, lv } = make_world(CELL, 0, feats, 1);
  lines_apply(g, w, g.slot);
  assert.equal(level_feat_at(lv, 1, 3), -1);
  assert.equal(level_feat_at(lv, 4, 3), 1);
  assert.deepEqual([lv.feat_kind[0], lv.feat_kind[1], lv.feat_kind[2]], [0, 1, 0]);
  lv.cw.ways[0] = 1;   // the way is open the next time he enters
  lines_apply(g, w, g.slot);
  assert.equal(level_feat_at(lv, 1, 3), 0);
  assert.deepEqual([lv.feat_kind[0], lv.feat_kind[2]], [1, 2]);
});

test('the walking flood lifts a line tile and goes no further', () => {
  const { g, w, lv } = make_world(CELL, 0, [], 1);
  lines_apply(g, w, g.slot);
  game_set_pos(g, 2, 3);
  seen_walk_lift(g, lv, 2, 3);
  assert.equal(seen_is_seen(g, lv, 1, 3), 1);
  assert.equal(seen_is_seen(g, lv, 0, 3), 0);
});

test('two places open across a side only where both walk: a line shuts it', () => {
  const a = make_world(CELL, 0, [], 1);
  const b = make_world(CELL + 1, 1, [], 1);   // b lies east of a
  assert.equal(edge_side_open(b.lv, a.lv, DIR_LEFT), 1);
  lines_apply(a.g, a.w, a.g.slot);
  assert.equal(edge_side_open(a.lv, b.lv, DIR_RIGHT), 1);   // a's west line does not touch its east side
  lines_apply(b.g, b.w, b.g.slot);
  b.lv.cw.ways[0] = 0;
  lines_apply(b.g, b.w, b.g.slot);
  assert.equal(edge_side_open(b.lv, a.lv, DIR_LEFT), 0);
  assert.equal(edge_landing(b.lv, a.lv, DIR_LEFT, 3 * 256 + 0), -1);
});

// The move at load.
function stand(g, lv, x, y) {
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, x, y);
}

test('at load a pawn on a line tile goes to the nearest tile that walks, facing kept', () => {
  const { g, w } = make_world(CELL, 0, [], 1);
  stand(g, w.lv[g.slot], 0, 3);
  game_set_facing(g, DIR_LEFT);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y, g.facing], [2, 3, DIR_LEFT]);
});

test('at load a pawn on a tile that walks stays', () => {
  const { g, w } = make_world(CELL, 0, [], 1);
  stand(g, w.lv[g.slot], 4, 4);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [4, 4]);
});

test('at load a pawn on a tile that is not reached goes to a reached one; a tie goes to the first found', () => {
  const { g, w } = make_world(CELL, 1, [], 1);
  const lv = w.lv[g.slot];
  lv.grid.reach.fill(0);
  lv.grid.reach[2 * W + 5] = 1;
  lv.grid.reach[4 * W + 5] = 1;
  stand(g, lv, 3, 3);   // (5,2) and (5,4) are both 5 away: the upper one is found first
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [5, 2]);
});

test('at load the tile moved to holds nothing: a bush there is passed over', () => {
  const { g, w } = make_world(CELL, 0, [{ kind: FEAT_BUSH, id: 0, x: 2, y: 3 }], 1);
  stand(g, w.lv[g.slot], 0, 3);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [2, 2]);
});

test('at load nothing moves when the game is not in a place', () => {
  const { g, w } = make_world(CELL, 0, [], 1);
  game_set_pos(g, 0, 3);
  resume_land(g, w);
  assert.deepEqual([g.x, g.y], [0, 3]);
  assert.equal(game_place(g, g.slot) !== null, true);
});
