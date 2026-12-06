// Unit tests of the tracks the Probe reads (rules/tracks.mjs). Run: node --test src/rules/tracks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { tracks_kinds, tracks_read, tracks_show } from './tracks.mjs';
import { game_new } from '../state/game.mjs';

// The realm's list: kind, cell and cave of each creature.
function roster_of(list) {
  const g = game_new();
  g.roster.count = list.length;
  list.forEach(([sp, cell, cv], i) => { g.roster.sp[i] = sp; g.roster.cell[i] = cell; g.roster.cv[i] = cv; });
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
  tracks_read(g, 40);
  assert.deepEqual([g.place[40].tracks, g.place[40].tracks_turn], [0b1110, 6]);
  g.roster.cell[2] = 41;
  g.days = 7;
  tracks_read(g, 40);
  assert.deepEqual([g.place[40].tracks, g.place[40].tracks_turn], [0, 0], 'two left: the cell reads empty');
});

test('the sweep that shows a cell shows it and reads it, and says whether it was new', () => {
  const g = roster_of([[1, 40, 0], [2, 40, 0], [3, 40, 0]]);
  assert.equal(tracks_show(g, 40), 1);
  assert.equal(g.rev[40], 1);
  assert.equal(g.place[40].tracks, 0b1110);
  g.roster.cell[0] = 5;
  assert.equal(tracks_show(g, 40), 0, 'shown before');
  assert.equal(g.place[40].tracks, 0, 'but read again');
});
