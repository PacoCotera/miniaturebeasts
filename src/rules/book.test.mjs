// Unit tests of the Log's rows: where a cell lies from the flag, a Loika met and named writes one row with the day, turn, part and place, the days kept, the full book. Run: node --test src/rules/book.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { book_met } from './book.mjs';
import { book_new, book_add, book_from } from '../state/book.mjs';
import { game_new } from '../state/game.mjs';
import { MAP_W, MAP_CELLS } from '../data/expedition.mjs';
import { BOOK_MET, BOOK_MAX, BOOK_DAYS, FROM_FLAG, FROM_NORTH, FROM_EAST, FROM_SOUTH, FROM_WEST } from '../data/log.mjs';
import { PART_AFTERNOON } from '../data/day.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { LAND_BESIDE, LAND_BESIDE_KIND } from '../data/land-beside.mjs';
import { LAND_BAKED, LANDK_HILLS, LANDK_TALLWOOD } from '../data/map.mjs';
import { LAND_OPEN, LAND_WOOD, LAND_HEATH } from '../data/turn.mjs';
import { LAND_MEADOWS } from '../data/hold.mjs';
import { her_met } from './her.mjs';
import { word_of_land } from '../data/words.mjs';

const at = (x, y) => y * MAP_W + x;
const realm = { land: new Uint8Array(MAP_CELLS).fill(2) };

test('from the flag: at it, else the way of the longer distance (east or west on a tie)', () => {
  const flag = at(5, 5);
  assert.equal(book_from(flag, flag), FROM_FLAG);
  assert.equal(book_from(flag, at(5, 3)), FROM_NORTH);
  assert.equal(book_from(flag, at(5, 8)), FROM_SOUTH);
  assert.equal(book_from(flag, at(8, 5)), FROM_EAST);
  assert.equal(book_from(flag, at(2, 5)), FROM_WEST);
  assert.equal(book_from(flag, at(7, 3)), FROM_EAST);   // a tie of two and two
  assert.equal(book_from(flag, at(3, 7)), FROM_WEST);
  assert.equal(book_from(flag, at(6, 9)), FROM_SOUTH);
});

test('a Loika met and named writes one row: the expedition, the turn, the part of day, the land, where from the flag, who', () => {
  const g = game_new();
  g.exp_n = 2;
  g.days = 3;
  g.spent = 1200;
  g.start_cell = at(4, 4);
  g.cell = at(4, 3);
  book_met(g, realm, 94);
  const b = g.book;
  assert.equal(b.count, 1);
  assert.deepEqual([b.kind[0], b.day[0], b.turn[0], b.part[0], b.land[0], b.from[0], b.who[0]], [BOOK_MET, 2, 4, PART_AFTERNOON, 2, FROM_NORTH, 94]);
});

test('days older than the last BOOK_DAYS are dropped as a row is added', () => {
  const b = book_new();
  for (let d = 1; d <= BOOK_DAYS + 1; d++) book_add(b, { kind: BOOK_MET, day: d, turn: 1, part: 0, land: 0, from: FROM_FLAG, who: d });
  assert.equal(b.count, BOOK_DAYS);
  assert.equal(b.day[0], 2);
  assert.equal(b.day[BOOK_DAYS - 1], BOOK_DAYS + 1);
});

test('a full book drops its oldest row, whatever the day', () => {
  const b = book_new();
  for (let i = 0; i < BOOK_MAX + 3; i++) book_add(b, { kind: BOOK_MET, day: 1, turn: 1, part: 0, land: 0, from: FROM_FLAG, who: i });
  assert.equal(b.count, BOOK_MAX);
  assert.equal(b.who[0], 3);
  assert.equal(b.who[BOOK_MAX - 1], BOOK_MAX + 2);
});

// A land of the given kind that lies beside a Meadows of the set: { realm, slot }.
function world_of_kind(want) {
  for (let at = 0; at < SET_SEEDS.length; at++) {
    for (let side = 0; side < 4; side++) {
      const beside = LAND_BESIDE[at * 4 + side];
      const kind = LAND_BESIDE_KIND[at * 4 + side];
      if (kind === want && beside >= LAND_BAKED) return { realm: { seed: SET_SEEDS[at] }, slot: beside - LAND_BAKED };
    }
  }
  throw new Error('no land of that kind beside a Meadows of the set');
}

test('open ground is written as the heath where it happened in the Hills, the meadow in the Meadows: a row keeps its own word', () => {
  const g = game_new();
  g.world = world_of_kind(LANDK_HILLS);
  g.cell = at(4, 4);
  const open = { land: new Uint8Array(MAP_CELLS).fill(LAND_OPEN) };
  book_met(g, open, 94);
  her_met(g, open, 94);
  assert.equal(g.book.land[0], LAND_HEATH);
  assert.equal(g.her.land[94], LAND_HEATH);
  g.world = { realm: g.world.realm, slot: LAND_MEADOWS };   // read in the Meadows
  book_met(g, open, 95);
  assert.equal(g.book.land[1], LAND_OPEN);
  assert.equal(word_of_land(g.book.land[0], 0), 'heath');
  assert.equal(word_of_land(g.book.land[1], 0), 'meadow');
  g.world = world_of_kind(LANDK_HILLS);   // and a row of the Hills read in the Hills, a rock field there is still a rock field
  book_met(g, realm, 96);
  assert.equal(g.book.land[2], 2);
  g.world = world_of_kind(LANDK_TALLWOOD);   // the Tallwood's open ground is the wood, as the map card says it
  book_met(g, open, 97);
  assert.equal(g.book.land[3], LAND_WOOD);
  assert.equal(word_of_land(g.book.land[3]), 'wood');
});
