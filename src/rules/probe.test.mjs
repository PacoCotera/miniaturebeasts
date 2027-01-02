// Unit tests of what the Probe screen says (step 11a): the reach grid with where he stands and what he explored, the Shield and tier of an expedition under way, the hold and Energy, the signs met and the field
// guide. The realm is a small made one (one start, range 2, the 25 cells round it). Run: node --test src/rules/probe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { probe_new, probe_fill, find_pick } from './probe.mjs';
import { MSG_FIND_PICKED } from '../data/codes.mjs';
import { DOT_HERE, DOT_EXPLORED, DOT_SHOWN, DOT_RING, MARK_TILES, MARK_N } from '../data/probe.mjs';
import { TILE_FLAG, TILE_STORM, TILE_FRUIT, TILE_TUFT, TILE_DEW, TILE_BOLT, TILE_LANDMARK, TILE_DOTS,
  TILE_HOLLOW, TILE_GATE, TILE_BEACON } from '../data/probe-tiles.mjs';
import { ONCE_FRUIT, ONCE_TEACH_EATS } from '../data/once.mjs';
import { once_met } from '../data/once-met.mjs';
import { once_spend } from '../state/once.mjs';
import { MAP_W, REACH_MAX, PHASE_MAP } from '../data/expedition.mjs';
import { MAT_E, MAT_D } from '../data/hold.mjs';
import { game_new, game_set_out } from '../state/game.mjs';
import { SP_TULIKO, SP_LOIKA, SP_TUIKIS } from '../data/species.mjs';
import { FIND_NONE, FIND_DONE, FIND_EMPTY, FIND_SHORT } from '../data/find.mjs';
import { find_kinds, find_out_new, find_in_cell, find_set } from '../state/find-kind.mjs';
import { roster_add } from '../state/roster.mjs';
import { dock_known_add } from '../state/dock.mjs';
import { ring_range } from '../state/ring.mjs';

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
  probe_fill(out, g, realm_ring());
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

test('every mark of the map has its tile in the list, which holds no once flag: a game with none spent still lists them all', () => {
  assert.equal(MARK_TILES.length, MARK_N);
  for (const tile of [TILE_BOLT, TILE_LANDMARK, TILE_DOTS, TILE_FLAG, TILE_STORM]) assert.ok(MARK_TILES.includes(tile), 'tile ' + tile);
  assert.equal(new Set(MARK_TILES).size, MARK_N);
});

test('the hollow bolt is a mark of the map; the gate and the beacon are in no list, though a converted save spent them', () => {
  assert.ok(MARK_TILES.includes(TILE_HOLLOW));
  const g = game_new();
  once_spend(g.once, once_met(TILE_GATE));
  once_spend(g.once, once_met(TILE_BEACON));
  assert.deepEqual(signs_of(g), []);
});

test('a mark whose first-time line was said is no sign met: its tile stands with the marks only', () => {
  const g = game_new();
  once_spend(g.once, once_met(TILE_FLAG));
  once_spend(g.once, once_met(TILE_STORM));
  assert.deepEqual(signs_of(g), []);
});

test('the signs are the tiles of the flags spent, in the order they were spent', () => {
  const g = game_new();
  once_spend(g.once, once_met(TILE_TUFT));
  once_spend(g.once, once_met(TILE_FLAG));
  once_spend(g.once, ONCE_FRUIT);
  once_spend(g.once, once_met(TILE_DEW));
  assert.deepEqual(signs_of(g), [TILE_TUFT, TILE_FRUIT, TILE_DEW]);
});

test('a tile is listed once, where its first flag was spent: the fruit sign and the met:fruit flag are one tile', () => {
  const g = game_new();
  once_spend(g.once, ONCE_FRUIT);
  once_spend(g.once, once_met(TILE_TUFT));
  once_spend(g.once, once_met(TILE_FRUIT));
  assert.deepEqual(signs_of(g), [TILE_FRUIT, TILE_TUFT]);
});

test('a flag that opens no tile adds none', () => {
  const g = game_new();
  once_spend(g.once, ONCE_TEACH_EATS);
  once_spend(g.once, once_met(TILE_TUFT));
  assert.deepEqual(signs_of(g), [TILE_TUFT]);
});

test('under way the first Probe\'s square shows every place that can be stood in, whether or not the baked reach lists it', () => {
  const g = game_new();
  g.phase = PHASE_MAP;
  game_set_out(g, START, 2);
  g.cell = START + MAP_W;   // just south of the flag: the baked list leaves it out
  const r = realm_ring();
  r.reach_n[0] = 1;
  r.pass[START + MAP_W + 1] = 0;
  const out = probe_new();
  probe_fill(out, g, r);
  assert.equal(out.total, 24);
  assert.equal(out.dot[3 * 5 + 2], DOT_SHOWN | DOT_HERE);
  assert.equal(out.dot[3 * 5 + 3], 0);
});

test('a start the realm does not offer still has its square (an outpost, or where the last expedition ended)', () => {
  const g = game_new();
  g.phase = PHASE_MAP;
  game_set_out(g, START + 1, 2);
  g.cell = START + 1;
  const out = probe_new();
  probe_fill(out, g, realm_ring());
  assert.equal(out.side, 5);
  assert.equal(out.total, 25);
  assert.equal(out.dot[2 * 5 + 2], DOT_SHOWN | DOT_HERE);
});

test('no dot on water or an island, and none behind them; the start place keeps its dot', () => {
  const g = game_new();
  g.phase = PHASE_MAP;
  game_set_out(g, START, 2);
  g.cell = START;
  const r = realm_ring();
  for (let j = -2; j <= 2; j++) {
    r.water[START + j * MAP_W + 1] = 1;   // a stream right across the square, east of him
    r.pass[START + j * MAP_W + 1] = 0;
    r.island[START + j * MAP_W - 1] = 1;   // and a ridge of islands on his west
  }
  const out = probe_new();
  probe_fill(out, g, r);
  assert.equal(out.dot[2 * 5 + 2], DOT_SHOWN | DOT_HERE);
  assert.equal(out.dot[2 * 5 + 1], 0);   // the island
  assert.equal(out.dot[2 * 5 + 0], 0);   // behind the islands
  assert.equal(out.dot[2 * 5 + 3], 0);   // the water
  assert.equal(out.dot[2 * 5 + 4], 0);   // across the water
  assert.equal(out.dot[1 * 5 + 2], DOT_SHOWN);
  assert.equal(out.total, 5);   // the column he stands in
});

test('the hold\'s pods and the Energy are the game\'s', () => {
  const g = game_new();
  g.hold.mat[MAT_E] = 7;
  const out = probe_new();
  probe_fill(out, g, realm_made());
  assert.equal(out.energy, 7);
  assert.equal(out.pod_n, g.hold.pod_n);
});

// The partner's ring (state/ring.mjs): a grown Tuliko along makes the square one place wider, its outer ring gold.
function with_tuliko(g) {
  g.dock.mibi_sp[0] = SP_TULIKO;
  g.partner = 0;
}

function realm_ring() {
  const r = realm_made();
  r.pass = new Uint8Array(MAP_W * 20).fill(1);
  r.island = new Uint8Array(MAP_W * 20);
  r.water = new Uint8Array(MAP_W * 20);
  return r;
}

test('with a Tuliko along the square is 7 wide and its outer ring is gold; without her it is 5', () => {
  const g = game_new();
  const out = probe_new();
  with_tuliko(g);
  probe_fill(out, g, realm_ring());
  assert.equal(out.side, 7);
  assert.equal(out.total, 49);
  assert.equal(out.dot[0], DOT_SHOWN | DOT_RING);
  assert.equal(out.dot[3 * 7 + 3], DOT_SHOWN);
  assert.equal(out.dot[1 * 7 + 1], DOT_SHOWN);
  g.partner = -1;
  probe_fill(out, g, realm_ring());
  assert.equal(out.side, 5);
  assert.equal(out.total, 25);
});

test('a Loika along gives no ring', () => {
  const g = game_new();
  g.dock.mibi_sp[0] = SP_LOIKA;
  g.partner = 0;
  assert.equal(ring_range(g, 1), 2);
  with_tuliko(g);
  assert.equal(ring_range(g, 1), 3);
  assert.equal(ring_range(g, 2), 5);
});

test('the second Probe\'s page draws its grid: 9 across alone, 11 with her and the outer ring gold', () => {
  const g = game_new();
  const out = probe_new();
  g.dock.tier = 2;
  probe_fill(out, g, realm_made());
  assert.equal(out.side, 9);
  assert.equal(out.total, 81);
  assert.equal(out.dot[0], DOT_SHOWN);
  with_tuliko(g);
  probe_fill(out, g, realm_made());
  assert.equal(out.side, 11);
  assert.equal(out.total, 121);
  assert.equal(out.dot[0], DOT_SHOWN | DOT_RING);
  assert.equal(out.dot[5 * 11 + 5], DOT_SHOWN);
});

test('under way with the ring the ring cells show, at the map\'s edge only those that are land, whether or not she stays', () => {
  const g = game_new();
  g.phase = PHASE_MAP;
  with_tuliko(g);
  game_set_out(g, START, ring_range(g, 1));
  g.partner = -1;   // she is told to stay or has gone: the range he set out with stands
  g.cell = START;
  const r = realm_ring();
  r.pass[(START - 3 * MAP_W - 3)] = 0;   // a corner of the ring is not land
  const out = probe_new();
  probe_fill(out, g, r);
  assert.equal(out.side, 7);
  assert.equal(out.total, 48);
  assert.equal(out.dot[0], 0);
  assert.equal(out.dot[6], DOT_SHOWN | DOT_RING);
  assert.equal(out.dot[3 * 7 + 3], DOT_SHOWN | DOT_HERE);
});

test('under way with the second Probe the grid has no hole: every place past the first square shows, he too, gold only on her rim', () => {
  const g = game_new();
  g.phase = PHASE_MAP;
  g.dock.tier = 2;
  game_set_out(g, START, ring_range(g, 2));
  g.cell = START + 3;   // three places east of the flag: past the first Probe's square
  const out = probe_new();
  probe_fill(out, g, realm_ring());
  assert.equal(out.side, 9);
  assert.equal(out.dot[4 * 9 + 7], DOT_SHOWN | DOT_HERE);
  assert.equal(out.dot[0], DOT_SHOWN);
  const h = game_new();
  h.phase = PHASE_MAP;
  h.dock.tier = 2;
  with_tuliko(h);
  game_set_out(h, START, ring_range(h, 2));
  h.cell = START + 3;
  probe_fill(out, h, realm_ring());
  assert.equal(out.side, 11);
  assert.equal(out.dot[0], DOT_SHOWN | DOT_RING);
  assert.equal(out.dot[1 * 11 + 1], DOT_SHOWN);
  assert.equal(out.dot[5 * 11 + 8], DOT_SHOWN | DOT_HERE);
});

test('Find a kind: the pick takes 3 Data; none here and too little take nothing; a night moves the marks; End clears the pick', () => {
  const g = game_new();
  dock_known_add(g.dock, SP_TULIKO);
  dock_known_add(g.dock, SP_TUIKIS);
  roster_add(g.roster, 1, SP_TULIKO, START, 0);
  roster_add(g.roster, 2, SP_TUIKIS, START + 1, 0);
  g.roster.cv[1] = 1;   // the Tuikis is in its cave: in no place
  const list = find_out_new();
  find_kinds(list, g);
  assert.deepEqual([list.count, list.kind[0], list.kind[1]], [2, SP_TULIKO, SP_TUIKIS]);
  g.hold.mat[MAT_D] = 2;
  assert.equal(find_pick(g, SP_TULIKO), FIND_SHORT);   // too little: nothing is taken, nothing picked
  assert.deepEqual([g.hold.mat[MAT_D], g.find_kind], [2, FIND_NONE]);
  g.hold.mat[MAT_D] = 7;
  assert.equal(find_pick(g, SP_TUIKIS), FIND_EMPTY);   // none in this land today: nothing is taken
  assert.deepEqual([g.hold.mat[MAT_D], g.find_kind], [7, FIND_NONE]);
  assert.equal(find_pick(g, SP_TULIKO), FIND_DONE);
  assert.deepEqual([g.hold.mat[MAT_D], g.find_kind, find_in_cell(g, SP_TULIKO, START)], [4, SP_TULIKO, 1]);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_FIND_PICKED, SP_TULIKO]);   // MSG_FIND_PICKED: the start map says the paid pick
  assert.equal(find_pick(g, SP_TULIKO), FIND_DONE);   // ✓ again on the kind already picked takes nothing (a double press)
  assert.deepEqual([g.hold.mat[MAT_D], g.find_kind], [4, SP_TULIKO]);
  roster_add(g.roster, 3, SP_LOIKA, START, 0);
  assert.equal(find_pick(g, SP_LOIKA), FIND_DONE);   // another kind replaces the first and takes 3 more
  assert.deepEqual([g.hold.mat[MAT_D], g.find_kind], [1, SP_LOIKA]);
  assert.equal(find_pick(g, SP_TULIKO), FIND_SHORT);   // too little for another change: the pick stays
  assert.deepEqual([g.hold.mat[MAT_D], g.find_kind], [1, SP_LOIKA]);
  find_set(g, SP_TULIKO);
  g.roster.cell[0] = START + 1;   // a night: the list is read live, so the mark moved
  assert.deepEqual([find_in_cell(g, SP_TULIKO, START), find_in_cell(g, SP_TULIKO, START + 1)], [0, 1]);
  find_set(g, FIND_NONE);
  assert.equal(g.find_kind, FIND_NONE);
});
