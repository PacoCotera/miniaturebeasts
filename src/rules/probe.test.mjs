// Unit tests of what the Probe screen says (step 11a): the reach grid with where he stands and what he explored, the Shield and tier of an expedition under way, the hold and Energy, the signs met and the field
// guide. The realm is a small made one (one start, range 2, the 25 cells round it). Run: node --test src/rules/probe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { probe_new, probe_fill } from './probe.mjs';
import { DOT_HERE, DOT_EXPLORED, DOT_SHOWN } from '../data/probe.mjs';
import { TILE_FLAG, TILE_STORM, TILE_FRUIT } from '../data/probe-tiles.mjs';
import { ONCE_MET, ONCE_FRUIT, ONCE_TEACH_EATS } from '../data/once.mjs';
import { once_spend } from '../state/once.mjs';
import { MAP_W, REACH_MAX, PHASE_MAP } from '../data/expedition.mjs';
import { MAT_E } from '../data/hold.mjs';
import { game_new, game_set_out } from '../state/game.mjs';

const START = 5 * MAP_W + 5;

function realm_made() {
  const r = { range: 2, start_n: 1, start_cell: [START], reach_n: [25], reach: new Int16Array(REACH_MAX) };
  let k = 0;
  for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) r.reach[k++] = (3 + j) * MAP_W + 3 + i;
  return r;
}

test('between expeditions the whole square is hollow and the Station\'s tier is shown', () => {
  const g = game_new();
  const out = probe_new();
  probe_fill(out, g, realm_made());
  assert.equal(out.ex, 0);
  assert.equal(out.side, 5);
  assert.equal(out.total, 25);
  assert.equal(out.filled, 0);
  assert.ok(out.dot.subarray(0, 25).every((d) => d === DOT_SHOWN));
  assert.equal(out.sign_n, 0);
});

test('on the map the cell he stands on is framed and a cell he walked a place in is filled', () => {
  const g = game_new();
  g.phase = PHASE_MAP;
  game_set_out(g, START, 2);
  g.cell = START + 1;
  g.been[START] = 1;
  g.place[START].walked = 1;
  g.been[START + 1] = 1;   // been there, no place walked: not explored
  const out = probe_new();
  probe_fill(out, g, realm_made());
  assert.equal(out.ex, 1);
  assert.equal(out.total, 25);
  assert.equal(out.filled, 1);
  assert.equal(out.dot[2 * 5 + 2], DOT_SHOWN | DOT_EXPLORED);
  assert.equal(out.dot[2 * 5 + 3], DOT_SHOWN | DOT_HERE);
  assert.equal(out.dot[0], DOT_SHOWN);
});

function signs_of(g) {
  const out = probe_new();
  probe_fill(out, g, realm_made());
  return Array.from(out.sign.subarray(0, out.sign_n));
}

test('with nothing spent no sign is met, whether or not a start is set', () => {
  const g = game_new();
  g.start_cell = START;
  assert.deepEqual(signs_of(g), []);
});

test('the signs are the tiles of the flags spent, in the order they were spent', () => {
  const g = game_new();
  once_spend(g.once, ONCE_MET + TILE_FLAG);
  once_spend(g.once, ONCE_MET + TILE_STORM);
  once_spend(g.once, ONCE_FRUIT);
  assert.deepEqual(signs_of(g), [TILE_FLAG, TILE_STORM, TILE_FRUIT]);
});

test('a tile is listed once, where its first flag was spent: the fruit sign and the met:fruit flag are one tile', () => {
  const g = game_new();
  once_spend(g.once, ONCE_FRUIT);
  once_spend(g.once, ONCE_MET + TILE_FLAG);
  once_spend(g.once, ONCE_MET + TILE_FRUIT);
  assert.deepEqual(signs_of(g), [TILE_FRUIT, TILE_FLAG]);
});

test('a flag that opens no tile adds none', () => {
  const g = game_new();
  once_spend(g.once, ONCE_TEACH_EATS);
  once_spend(g.once, ONCE_MET + TILE_FLAG);
  assert.deepEqual(signs_of(g), [TILE_FLAG]);
});

test('a start the realm does not list leaves the grid empty', () => {
  const g = game_new();
  g.phase = PHASE_MAP;
  g.start_cell = 0;
  const out = probe_new();
  probe_fill(out, g, realm_made());
  assert.equal(out.total, 0);
  assert.equal(out.filled, 0);
});

test('the hold\'s pods and the Energy are the game\'s', () => {
  const g = game_new();
  g.hold.mat[MAT_E] = 7;
  const out = probe_new();
  probe_fill(out, g, realm_made());
  assert.equal(out.energy, 7);
  assert.equal(out.pod_n, g.hold.pod_n);
});
