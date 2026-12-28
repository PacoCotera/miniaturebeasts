// Unit tests of what the Probe's sweep reads in a cell (rules/sweep.mjs): tracks, a slow beat, a charged stone.
// Run: node --test src/rules/sweep.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { tracks_kinds, sweep_read, sweep_show } from './sweep.mjs';
import { game_new, game_set_world, game_place } from '../state/game.mjs';
import { world_new } from '../state/world.mjs';
import { podw_put, podw_set_buried } from '../state/hold.mjs';
import { dock_pend_put } from '../state/dock.mjs';
import { far_ch_set } from '../state/far.mjs';
import { piece_set_ch, piece_warm_add } from '../state/pieces.mjs';
import { stones_load } from '../store/stones.mjs';
import { stones_bytes } from '../store/seed-hand.test.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { FEAT_STONE } from '../data/pieces.mjs';
import { MAP_CELLS } from '../data/expedition.mjs';
import { SWEEP_BEAT, SWEEP_BOLT, SWEEP_WARM, SWEEP_READ } from '../data/map.mjs';

// The realm's list: kind, cell and cave of each creature.
function roster_of(list) {
  const g = game_new();
  g.roster.count = list.length;
  list.forEach(([sp, cell, cv], i) => { g.roster.sp[i] = sp; g.roster.cell[i] = cell; g.roster.cv[i] = cv; });
  return g;
}

// A realm of passable land, two places with stones: cell 5 with two (numbers 0 and 1), cell 9 with one, a lake at cell 12.
function stoned_game() {
  const realm = {
    land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), water: new Uint8Array(MAP_CELLS),
    island: new Uint8Array(MAP_CELLS), edge: new Uint8Array(MAP_CELLS * 4),
  };
  realm.water[12] = 1;
  realm.pass[12] = 0;
  const world = world_new(realm);
  stones_load(world.stones, stones_bytes({ seed: 1, cells: [
    { cell: 5, w: 28, h: 32, sides: [0, 0, 0, 0], by: [], fits: [[[0, 3, 3, 0], [1, 4, 4, 0]]] },
    { cell: 9, w: 28, h: 32, sides: [0, 0, 0, 0], by: [], fits: [[[0, 3, 3, 0]]] },
  ] }));
  const g = game_new();
  game_set_world(g, world);
  return g;
}

test('three creatures in a cell leave the tracks of each of their kinds, two leave none', () => {
  const g = roster_of([[1, 40, 0], [1, 40, 0], [4, 40, 0], [2, 41, 0], [2, 41, 0]]);
  assert.equal(tracks_kinds(g.roster, 40), (1 << 1) | (1 << 4));
  assert.equal(tracks_kinds(g.roster, 41), 0, 'two are not enough');
  assert.equal(tracks_kinds(g.roster, 42), 0, 'none');
});

test('a creature in the cave of a cell does not count', () => {
  const g = roster_of([[1, 40, 0], [2, 40, 0], [3, 40, 1]]);
  assert.equal(tracks_kinds(g.roster, 40), 0);
});

test('the reading is kept with the world turn, and an empty reading clears it', () => {
  const g = roster_of([[1, 40, 0], [2, 40, 0], [3, 40, 0]]);
  g.days = 6;
  sweep_read(g, 40);
  assert.deepEqual([g.place[40].tracks, g.place[40].sweep_turn], [0b1110, 6]);
  g.roster.cell[2] = 41;
  g.days = 7;
  sweep_read(g, 40);
  assert.deepEqual([g.place[40].tracks, g.place[40].sweep_turn], [0, 7], 'two left: the cell reads empty, and is read');
});

test('the sweep that shows a cell shows it and reads it, and says whether it was new', () => {
  const g = roster_of([[1, 40, 0], [2, 40, 0], [3, 40, 0]]);
  assert.equal(sweep_show(g, 40), 1);
  assert.equal(g.rev[40], 1);
  assert.equal(g.place[40].tracks, 0b1110);
  g.roster.cell[0] = 5;
  assert.equal(sweep_show(g, 40), 0, 'shown before');
  assert.equal(g.place[40].tracks, 0, 'but read again');
});

test('a pod that lies hidden, or waits for its first visit, is a slow beat; a pod in sight is none', () => {
  const g = game_new();
  g.days = 4;
  podw_put(game_place(g, 7).pod, 3, 3, 0, 0);
  sweep_read(g, 7);
  assert.deepEqual([g.place[7].signs, g.place[7].sweep_turn], [SWEEP_READ, 4], 'a pod in sight gives no beat');
  podw_set_buried(game_place(g, 7).pod, 0, 1, 1);
  sweep_read(g, 7);
  assert.deepEqual([g.place[7].signs, g.place[7].sweep_turn], [SWEEP_READ | SWEEP_BEAT, 4]);
  dock_pend_put(g.dock, { ret: 1, sp: 0, ground: 0, gs: 0, cell: 8, shed: 0 });
  sweep_read(g, 8);
  assert.equal(g.place[8].signs, SWEEP_READ | SWEEP_BEAT, 'a returned pod waiting to be buried there');
  sweep_read(g, 9);
  assert.equal((g.place[9].signs & ~SWEEP_READ), 0);
});

test('a place not held gives a bolt for a stone made charged or charged by the storm; an uncharged one gives none', () => {
  const g = stoned_game();
  g.days = 3;
  sweep_read(g, 5);
  assert.equal((g.place[5].signs & ~SWEEP_READ), 0, 'no stone holds a charge');
  g.world.stones.ch[1] = 2;
  sweep_read(g, 5);
  assert.deepEqual([(g.place[5].signs & ~SWEEP_READ), g.place[5].sweep_turn], [SWEEP_BOLT, 3], 'the stone made with a charge');
  g.world.stones.ch[1] = 0;
  far_ch_set(g.far, 5, 0, 3);
  sweep_read(g, 5);
  assert.equal((g.place[5].signs & ~SWEEP_READ), SWEEP_BOLT, 'the charge the far-place record kept');
  far_ch_set(g.far, 5, 0, 0);
  sweep_read(g, 5);
  assert.equal((g.place[5].signs & ~SWEEP_READ), 0, 'a stone spent to nothing gives no sign');
  sweep_read(g, 12);
  assert.equal((g.place[12].signs & ~SWEEP_READ), 0, 'a lake has no place');
});

test('a warm stone the sun listed is the hollow bolt; a charged stone in the place makes it the bolt alone', () => {
  const g = stoned_game();
  g.days = 3;
  piece_warm_add(game_place(g, 5).piece, 0);
  sweep_read(g, 5);
  assert.deepEqual([(g.place[5].signs & ~SWEEP_READ), g.place[5].sweep_turn], [SWEEP_WARM, 3], 'one warm stone, none charged');
  g.world.stones.ch[1] = 2;
  sweep_read(g, 5);
  assert.equal((g.place[5].signs & ~SWEEP_READ), SWEEP_BOLT, 'a place with both shows the bolt');
  sweep_read(g, 9);
  assert.equal((g.place[9].signs & ~SWEEP_READ), 0, 'a place with no warm stone gives none');
});

test('a held place gives a bolt by what its stone keeps, and the far record is not asked', () => {
  const g = stoned_game();
  const hand = place_hand(9, 9);
  place_hand_piece(hand, 0, FEAT_STONE, 0, 3, 3);
  g.world.lv[5] = level_make(hand, Uint8Array.from([0, 1]));
  far_ch_set(g.far, 5, 0, 3);
  sweep_read(g, 5);
  assert.equal((g.place[5].signs & ~SWEEP_READ), 0, 'the held stone keeps no charge');
  piece_set_ch(game_place(g, 5).piece, 0, 2);
  sweep_read(g, 5);
  assert.equal((g.place[5].signs & ~SWEEP_READ), SWEEP_BOLT);
});

test('a sweep with no world reads no stone', () => {
  const g = game_new();
  sweep_read(g, 5);
  assert.equal((g.place[5].signs & ~SWEEP_READ), 0);
});
