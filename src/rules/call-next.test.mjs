// Unit tests of the cells a reach names and of the Call's wave next door (parity D5: bug 01, 08, 43 stood at a later start whose reach the realm does not list). Run: node --test src/rules/call-next.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { named_fill, named_fill_start } from '../state/named.mjs';
import { reach_of } from '../state/reach.mjs';
import { call_next_door } from './call-next.mjs';
import { game_new, game_set_out, game_set_cell, game_set_pos, game_is_named, game_place, game_note_add } from '../state/game.mjs';
import { NOTE_PRI_DAY, NOTE_PRI_PLAIN } from '../data/day.mjs';
import { MAP_W, MAP_CELLS, REACH_MAX } from '../data/expedition.mjs';
import { MSG_NEXT_DOOR } from '../data/codes.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';

const at = (x, y) => y * MAP_W + x;
function realm() {
  return { water: new Uint8Array(MAP_CELLS), island: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), start_n: 0, start_cell: new Int16Array(4).fill(-1), reach: new Int16Array(4 * REACH_MAX).fill(-1), reach_n: new Uint8Array(4) };
}
function level(w, h) {
  return level_make(place_hand(w, h), Uint8Array.from([0, 1]));
}
const lifted = (g, cell) => { let n = 0; for (const row of game_place(g, cell).seen) for (let x = 0; x < 32; x++) n += (row >>> x) & 1; return n; };

test('the reach names its land and the water beside it inside the range, never an island or water past the range', () => {
  const r = realm();
  const start = at(5, 5);
  r.water[at(6, 5)] = 1;          // beside the reach, in range: named
  r.water[at(5, 4)] = 1; r.island[at(5, 4)] = 1;   // an island: not named
  r.water[at(5, 9)] = 1;          // beside a reach cell but 4 cells from the start, range 2: not named
  const g = game_new();
  game_set_out(g, start, 2);
  named_fill(g, r, [start, at(5, 6), at(5, 8)], 3);
  assert.equal(game_is_named(g, start), 1);
  assert.equal(game_is_named(g, at(6, 5)), 1);
  assert.equal(game_is_named(g, at(5, 4)), 0);
  assert.equal(game_is_named(g, at(5, 9)), 0);
  assert.equal(game_is_named(g, at(4, 5)), 0);
});

test('a start the realm lists takes its reach from the realm; one it does not list gets the spread inside its range', () => {
  const r = realm();
  r.start_n = 1; r.start_cell[0] = at(5, 5); r.reach[0] = at(5, 5); r.reach[1] = at(4, 5); r.reach_n[0] = 2;
  const g = game_new();
  game_set_out(g, at(5, 5), 1);
  named_fill_start(g, r);
  assert.equal(game_is_named(g, at(4, 5)), 1);
  const h = game_new();
  game_set_out(h, at(9, 9), 1);
  named_fill_start(h, r);
  assert.equal(reach_of(r, at(9, 9), 1), 9);   // its own place and the eight round it (range 1, every place crossable)
  assert.equal(game_is_named(h, at(9, 10)), 1);
  assert.equal(game_is_named(h, at(9, 11)), 0);
});

test('the Call lifts the neighbour the reach names from inside the place, and says so; a neighbour it does not name stays under the veil', () => {
  const r = realm();
  const start = at(5, 5);
  const g = game_new();
  game_set_out(g, start, 2);
  named_fill(g, r, [start, at(4, 5)], 2);   // the west neighbour is named, the east one is not
  game_set_cell(g, start, 0);
  game_set_pos(g, 3, 10);                   // three tiles from the west edge: not at the edge
  const w = { realm: r, lv: [level(24, 28)] };
  assert.equal(call_next_door(g, w, 7), 1);
  assert.ok(lifted(g, at(4, 5)) > 0, 'the named neighbour is lifted');
  assert.equal(lifted(g, at(6, 5)), 0, 'the east neighbour is not named');
  assert.equal(g.msg_kind, MSG_NEXT_DOOR);
  assert.equal(g.rev[at(4, 5)], 1, 'the map shows the cell');
});

test('standing at the edge lifts the strip next door even where the reach does not name it', () => {
  const r = realm();
  const start = at(5, 5);
  const g = game_new();
  game_set_out(g, start, 2);
  named_fill(g, r, [start], 1);
  game_set_cell(g, start, 0);
  game_set_pos(g, 23, 10);                  // the east edge
  const w = { realm: r, lv: [level(24, 28)] };
  assert.equal(call_next_door(g, w, 7), 1);
  assert.ok(lifted(g, at(6, 5)) > 0);
  assert.equal(lifted(g, at(4, 5)), 0);
});

// Cases added for rules/call-next.mjs itself (parity D5: parity/replays/call-s1-c196-random and slab-s1-c*-calls stand at an edge and Call): the tiles of the round, the corner, the map's edge, the water, the loud note.
const world = (r) => ({ realm: r, lv: [level(24, 28)] });
function stand_at(r, x, y, cell = at(5, 5)) {
  const g = game_new();
  game_set_out(g, cell, 2);
  named_fill(g, r, [cell], 1);
  game_set_cell(g, cell, 0);
  game_set_pos(g, x, y);
  return g;
}

test('the tiles lifted next door are those within r * r + r of the explorer in the place\'s own coordinates, and no others', () => {
  const r = realm();
  const g = stand_at(r, 23, 10);   // the east edge, row 10
  assert.equal(call_next_door(g, world(r), 7), 1);
  const rows = game_place(g, at(6, 5)).seen;
  for (let y = 0; y < 28; y++) {
    for (let x = 0; x < 24; x++) {
      const ddx = x + 24 - 23;
      const ddy = y - 10;
      const want = ddx * ddx + ddy * ddy <= 56 ? 1 : 0;
      assert.equal((rows[y] >>> x) & 1, want, 'tile ' + x + ',' + y);
    }
  }
});

test('a smaller reach (the night\'s) lifts fewer tiles next door', () => {
  const r = realm();
  const day = stand_at(r, 23, 10);
  const night = stand_at(r, 23, 10);
  call_next_door(day, world(r), 7);
  call_next_door(night, world(r), 3);
  assert.ok(lifted(night, at(6, 5)) < lifted(day, at(6, 5)));
  assert.ok(lifted(night, at(6, 5)) > 0);
});

test('at a corner the round lifts both sides and the diagonal neighbour', () => {
  const r = realm();
  const g = stand_at(r, 23, 27);   // the south-east corner
  assert.equal(call_next_door(g, world(r), 7), 1);
  assert.ok(lifted(g, at(6, 5)) > 0, 'east');
  assert.ok(lifted(g, at(5, 6)) > 0, 'south');
  assert.ok(lifted(g, at(6, 6)) > 0, 'south-east');
  assert.equal(lifted(g, at(4, 4)), 0);
});

test('a neighbour the reach does not name and he does not stand at the edge of stays whole (none is lifted, nothing is said, 0 returned)', () => {
  const r = realm();
  const g = stand_at(r, 10, 10);
  assert.equal(call_next_door(g, world(r), 7), 0);
  assert.equal(g.msg_kind, 0);
  for (const c of [at(4, 5), at(6, 5), at(5, 4), at(5, 6), at(4, 4), at(6, 6)]) assert.equal(lifted(g, c), 0);
});

test('a named neighbour the round is too short to reach lifts nothing and is not shown on the map', () => {
  const r = realm();
  const g = game_new();
  game_set_out(g, at(5, 5), 2);
  named_fill(g, r, [at(5, 5), at(4, 5)], 2);
  game_set_cell(g, at(5, 5), 0);
  game_set_pos(g, 12, 10);   // twelve tiles from the west edge; a round of 3 stops short of it
  assert.equal(call_next_door(g, world(r), 3), 0);
  assert.equal(lifted(g, at(4, 5)), 0);
  assert.equal(g.rev[at(4, 5)], 0);
});

test('on the edge of the map there is no neighbour beyond it', () => {
  const r = realm();
  const g = stand_at(r, 23, 27, at(0, 0));   // the map's north-west place, at its south-east corner
  assert.equal(call_next_door(g, world(r), 7), 1, 'east, south and south-east are reached');
  assert.ok(lifted(g, at(1, 0)) > 0 && lifted(g, at(0, 1)) > 0 && lifted(g, at(1, 1)) > 0);
  const h = stand_at(r, 0, 0, at(0, 0));   // at its north-west corner the neighbours are off the map, and the rest are not named
  assert.equal(call_next_door(h, world(r), 7), 0);
  const k = stand_at(r, 0, 0, at(MAP_W - 1, 0));   // the north-east place: west and south-west lie on the map
  assert.equal(call_next_door(k, world(r), 7), 1);
  assert.ok(lifted(k, at(MAP_W - 2, 0)) > 0);
});

test('water next door with no way across is lifted and shown on the map but does not count: 0 returned and nothing said', () => {
  const r = realm();
  r.water[at(6, 5)] = 1;
  r.pass[at(6, 5)] = 0;
  const g = stand_at(r, 23, 10);
  assert.equal(call_next_door(g, world(r), 7), 0);
  assert.ok(lifted(g, at(6, 5)) > 0);
  assert.equal(g.rev[at(6, 5)], 1);
  assert.equal(g.msg_kind, 0);
  r.pass[at(6, 5)] = 1;   // the water a partner crosses counts
  const h = stand_at(r, 23, 10);
  assert.equal(call_next_door(h, world(r), 7), 1);
  assert.equal(h.msg_kind, MSG_NEXT_DOOR);
});

test('a louder note of the day outranks the message, a plain one does not', () => {
  const r = realm();
  const loud = stand_at(r, 23, 10);
  game_note_add(loud, { kind: 1, first: 0, second: 0, pri: NOTE_PRI_DAY, age: 0 });
  assert.equal(call_next_door(loud, world(r), 7), 1, 'the round still reached next door');
  assert.equal(loud.msg_kind, 0, 'but the dusk line stands');
  const plain = stand_at(r, 23, 10);
  game_note_add(plain, { kind: 1, first: 0, second: 0, pri: NOTE_PRI_PLAIN, age: 0 });
  call_next_door(plain, world(r), 7);
  assert.equal(plain.msg_kind, MSG_NEXT_DOOR);
});

test('a second Call over what is lifted still reports the reach, and lifts nothing new', () => {
  const r = realm();
  const g = stand_at(r, 23, 10);
  call_next_door(g, world(r), 7);
  const before = lifted(g, at(6, 5));
  g.msg_kind = 0;
  assert.equal(call_next_door(g, world(r), 7), 1);
  assert.equal(lifted(g, at(6, 5)), before);
  assert.equal(g.msg_kind, MSG_NEXT_DOOR);
});
