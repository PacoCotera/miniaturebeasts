// Unit tests of rules/map.mjs on its own: the square the map lifts, the Probe's range, the start map's cursor and the step from cell to cell on the reach view. The cases are the first presses of the replay
// parity/replays/expedition-s1-c196-map.json (recorded on the reference f901589) and the edges the module's code shows.
// Run: node --test src/rules/map.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { beyond_fill } from './beyond.mjs';
import { own_marks_put } from '../state/own-marks.mjs';
import { SET_SEEDS } from '../data/sets.mjs';
import { LANDK_CLIFFS, LANDK_HILLS, LANDK_TALLWOOD } from '../data/map.mjs';
import { map_reveal_square, map_sweep, map_cursor_move, map_step } from './map.mjs';
import { edge_side_open } from '../state/edge.mjs';
import { weather_bank_set } from '../state/weather.mjs';
import { realm_in_range } from '../state/realm.mjs';
import { game_new, game_set_cell, game_set_phase, game_set_out, game_map_been, game_set_cursor } from '../state/game.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { json, start_world, start_game } from '../../parity/start.mjs';
import { MAP_CELLS, MAP_W, MAP_H, PHASE_MAP } from '../data/expedition.mjs';
import { COST_MAP_STEP } from '../data/day.mjs';
import { DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT, WHY_LINE, WHY_BLOCKED } from '../data/walk.mjs';
import { EV_MAP_STEP, EV_REFUSED, MSG_RANGE, MSG_NOT_ABOARD, MSG_CROSS_STEEP } from '../data/codes.mjs';

const REPLAY = new URL('../../parity/replays/expedition-s1-c196-map.json', import.meta.url).pathname;
const KEY_DIR = { up: DIR_UP, down: DIR_DOWN, left: DIR_LEFT, right: DIR_RIGHT };

function cells_of(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) if (list[i]) out.push(i);
  return out;
}

// The reference's set-out on cell `cell`: the game on the map there, the 3 x 3 square lifted, the cell been.
function set_out(g, cell) {
  game_set_out(g, cell, 2);   // the first tier's range
  game_set_cell(g, cell, g.slot);
  game_set_phase(g, PHASE_MAP);
  map_reveal_square(g, cell, 1);
  game_map_been(g, cell);
}

const blocked = Uint8Array.from([0, 1]);
function open_place(w, h) {
  const p = place_hand(w, h);
  p.clear.fill(1);
  p.comp.fill(1);
  p.comp_side.fill(1);
  return level_make(p, blocked);
}

// A small realm of the real size: every cell can be stood in, set out from cell 100, range 2.
function realm_made() {
  return {
    land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), island: new Uint8Array(MAP_CELLS), water: new Uint8Array(MAP_CELLS), blocks: new Uint8Array(MAP_CELLS * 16), fade: new Uint8Array(48),
    range: 2, start_n: 3, start_cell: Int16Array.from([100, 101, 120, -1, -1, -1, -1, -1]), reach: new Int16Array(8 * 25).fill(-1), reach_n: new Uint8Array(8), named: new Int16Array(64).fill(-1), named_n: new Uint8Array(8),
  };
}

test('replay: the first press right from the start (cell 196) goes to 197 for the map step\'s light, lifts the 5 x 5 square round it and marks it been', () => {
  const doc = json(REPLAY);
  const w = start_world(doc.chain);
  const g = start_game(doc);
  set_out(g, doc.start);
  assert.deepEqual(cells_of(g.rev), doc.first.revCells);        // the set-out's square, as the reference lifted it
  const s = doc.steps[0];
  const spent = g.spent;
  map_step(g, w, KEY_DIR[s.key]);
  assert.equal(g.cell, s.pos);
  assert.equal(g.spent - spent, s.cost);
  assert.equal(s.cost, COST_MAP_STEP);
  assert.deepEqual(cells_of(g.rev), s.revCells);
  assert.deepEqual(cells_of(g.been), s.been);
  assert.equal(g.facing, DIR_RIGHT);
  assert.equal(g.last_dir, DIR_RIGHT);
  assert.equal(g.ev_kind[0], EV_MAP_STEP);
  assert.equal(g.ev_a[0], 196);
  assert.equal(g.ev_b[0], 197);
});

test('replay: right, left, left walks 196 to 197, back to 196 and on to 195, each for the same light, the squares and the been cells as the reference', () => {
  const doc = json(REPLAY);
  const w = start_world(doc.chain);
  const g = start_game(doc);
  set_out(g, doc.start);
  for (let i = 0; i < 3; i++) {
    const s = doc.steps[i];
    const spent = g.spent;
    map_step(g, w, KEY_DIR[s.key]);
    assert.equal(g.cell, s.pos, 'cell of press ' + (i + 1));
    assert.equal(g.spent - spent, s.cost, 'light of press ' + (i + 1));
    assert.deepEqual(cells_of(g.rev), s.revCells, 'square of press ' + (i + 1));
    assert.deepEqual(cells_of(g.been), s.been, 'been of press ' + (i + 1));
    assert.equal(g.msg_kind, 0, 'no words for press ' + (i + 1));
  }
});

test('replay: a step the day would not give light for still goes, and every press counts', () => {
  const doc = json(REPLAY);
  const w = start_world(doc.chain);
  const g = start_game(doc);
  set_out(g, doc.start);
  const presses = g.presses;
  map_step(g, w, DIR_LEFT);
  assert.equal(g.presses, presses + 1);
  assert.equal(g.cell, 195);
});

test('a reveal lifts the square of radius r round a cell and says how many cells were new', () => {
  const g = game_new();
  const cell = 5 * MAP_W + 5;
  assert.equal(map_reveal_square(g, cell, 1), 9);
  assert.equal(map_reveal_square(g, cell, 1), 0);        // nothing new the second time
  assert.equal(map_reveal_square(g, cell, 2), 16);       // the 5 x 5 square less the 3 x 3 already lifted
  assert.equal(map_reveal_square(g, cell, 0), 0);        // a radius of none lifts only the cell, already lifted
  assert.equal(cells_of(g.rev).length, 25);
});

test('a reveal at the map\'s corner and edges lifts only the cells the map has', () => {
  const g = game_new();
  assert.equal(map_reveal_square(g, 0, 2), 9);            // the top left corner: 3 x 3 of the 5 x 5
  assert.equal(g.rev[0], 1);
  assert.equal(g.rev[2 * MAP_W + 2], 1);
  assert.equal(g.rev[3], 0);
  const last = MAP_W * MAP_H - 1;
  assert.equal(map_reveal_square(g, last, 1), 4);         // the bottom right corner
  assert.equal(g.rev[last], 1);
  assert.equal(g.rev[last - MAP_W - 1], 1);
  const east = 10 * MAP_W + (MAP_W - 1);
  assert.equal(map_reveal_square(g, east, 1), 6);         // the east edge does not wrap onto the next row
  assert.equal(g.rev[10 * MAP_W], 0);
  assert.equal(g.rev[11 * MAP_W], 0);
});

test('a sweep is the 5 x 5 square round the cell', () => {
  const g = game_new();
  map_sweep(g, 8 * MAP_W + 8);
  assert.equal(cells_of(g.rev).length, 25);
  assert.equal(g.rev[6 * MAP_W + 6], 1);
  assert.equal(g.rev[10 * MAP_W + 10], 1);
  assert.equal(g.rev[5 * MAP_W + 8], 0);
  assert.equal(g.rev[8 * MAP_W + 11], 0);
});

test('a sweep onto a cell in the fog bank shows that cell only; a bank not yet started, or a cell outside it, sweeps as ever', () => {
  const g = game_new();
  weather_bank_set(g.weather, { x: 8.5, y: 8.5, dx: 0, dy: 0, at: 5 });
  g.acts = 4;
  map_sweep(g, 8 * MAP_W + 8);
  assert.equal(cells_of(g.rev).length, 25, 'the bank starts at action 5: not yet');
  g.rev.fill(0);
  g.acts = 5;
  map_sweep(g, 8 * MAP_W + 8);
  assert.deepEqual(cells_of(g.rev), [8 * MAP_W + 8]);
  g.rev.fill(0);
  map_sweep(g, 8 * MAP_W + 12);   // 3.5 columns from the centre: outside the radius 2.4
  assert.equal(cells_of(g.rev).length, 25);
});

test('in range: a cell within the range of the start, on the larger of the two distances, and not one cell past it', () => {
  const g = game_new();
  const realm = realm_made();
  game_set_out(g, 10 * MAP_W + 10, 2);
  assert.equal(realm_in_range(g, g.start_cell), 1);
  assert.equal(realm_in_range(g, 12 * MAP_W + 12), 1);   // the corner of the square of two
  assert.equal(realm_in_range(g, 8 * MAP_W + 9), 1);
  assert.equal(realm_in_range(g, 10 * MAP_W + 13), 0);   // three along the row
  assert.equal(realm_in_range(g, 13 * MAP_W + 10), 0);
  assert.equal(realm_in_range(g, 13 * MAP_W + 13), 0);
  g.range = 0;
  assert.equal(realm_in_range(g, g.start_cell), 1);
  assert.equal(realm_in_range(g, g.start_cell + 1), 0);
});

// A realm whose one first start is (x, y), and a game whose cursor rests on it; further places are revealed with at().
function cursor_world(x, y) {
  const realm = realm_made();
  realm.start_n = 1;
  realm.start_cell[0] = y * MAP_W + x;
  const g = game_new();
  game_set_cursor(g, y * MAP_W + x);
  return { g, realm };
}

function at(x, y) {
  return y * MAP_W + x;
}

test('the start map\'s cursor: an arrow goes to the place that lies that way, whatever the list order', () => {
  const { g, realm } = cursor_world(10, 10);
  for (const cell of [at(14, 10), at(10, 6), at(6, 10), at(10, 13)]) g.rev[cell] = 1;
  map_cursor_move(g, realm, DIR_RIGHT);
  assert.equal(g.cursor, at(14, 10));
  map_cursor_move(g, realm, DIR_LEFT);
  assert.equal(g.cursor, at(10, 10));                          // the first start lies left of the place at 14, and is the nearest that way
  map_cursor_move(g, realm, DIR_UP);
  assert.equal(g.cursor, at(10, 6));
  map_cursor_move(g, realm, DIR_DOWN);
  assert.equal(g.cursor, at(10, 10));
  map_cursor_move(g, realm, DIR_DOWN);
  assert.equal(g.cursor, at(10, 13));
});

test('the start map\'s cursor: the nearest place in the cone wins, by distance, and a place past the cone\'s edge is not that way', () => {
  const { g, realm } = cursor_world(10, 10);
  for (const cell of [at(15, 10), at(13, 12), at(13, 7), at(12, 14)]) g.rev[cell] = 1;
  map_cursor_move(g, realm, DIR_RIGHT);
  assert.equal(g.cursor, at(13, 12));                          // 3 along, 2 across (13) beats 5 along (25) and 3 along, 3 across (18)
  game_set_cursor(g, at(10, 10));
  map_cursor_move(g, realm, DIR_DOWN);
  assert.equal(g.cursor, at(12, 14));                          // (13, 12) is 2 along, 3 across: outside the cone, so not that way
});

test('the start map\'s cursor: two places as near as each other go to the lower cell number', () => {
  const { g, realm } = cursor_world(10, 10);
  g.rev[at(12, 9)] = 1;
  g.rev[at(12, 11)] = 1;
  map_cursor_move(g, realm, DIR_RIGHT);
  assert.equal(g.cursor, at(12, 9));
});

test('the start map\'s cursor stays when no place lies that way, and when the one place is its own', () => {
  const { g, realm } = cursor_world(10, 10);
  for (const dir of [DIR_UP, DIR_DOWN, DIR_LEFT, DIR_RIGHT]) {
    map_cursor_move(g, realm, dir);
    assert.equal(g.cursor, at(10, 10));
  }
  g.rev[at(14, 13)] = 1;                                       // 4 along, 3 across: right, not up or left
  map_cursor_move(g, realm, DIR_UP);
  assert.equal(g.cursor, at(10, 10));
  map_cursor_move(g, realm, DIR_RIGHT);
  assert.equal(g.cursor, at(14, 13));
});

test('the start map\'s cursor offers revealed places a walk can start in, never water, cliff or an island', () => {
  const { g, realm } = cursor_world(10, 10);
  realm.pass[at(12, 10)] = 0;
  realm.island[at(13, 10)] = 1;
  for (const cell of [at(12, 10), at(13, 10), at(14, 10)]) g.rev[cell] = 1;
  map_cursor_move(g, realm, DIR_RIGHT);
  assert.equal(g.cursor, at(14, 10));
});

// The one event a refused step made: EV_REFUSED with its reason and the direction, and no other.
function refused_once(g, why, dir) {
  assert.equal(g.ev_count, 1);
  assert.equal(g.ev_kind[0], EV_REFUSED);
  assert.equal(g.ev_a[0], why);
  assert.equal(g.ev_b[0], dir);
}

test('a step toward the map\'s edge costs nothing, says nothing, changes only the press count and facing, and is refused', () => {
  const w = world_new(realm_made());
  world_add(w, 0, open_place(12, 10));
  const g = game_new();
  g.start_cell = 0;
  set_out(g, 0);
  const spent = g.spent;
  const presses = g.presses;
  map_step(g, w, DIR_UP);
  assert.equal(g.cell, 0);
  assert.equal(g.spent, spent);
  assert.equal(g.presses, presses + 1);
  assert.equal(g.facing, DIR_UP);
  assert.equal(g.msg_kind, 0);
  refused_once(g, WHY_BLOCKED, DIR_UP);
  map_step(g, w, DIR_LEFT);
  assert.equal(g.cell, 0);
  refused_once(g, WHY_BLOCKED, DIR_LEFT);
});

test('a step past the Probe\'s range says the range line, costs nothing and lifts nothing', () => {
  const w = world_new(realm_made());
  for (const c of [100, 101, 102, 103]) world_add(w, c, open_place(12, 10));
  const g = game_new();
  g.start_cell = 100;
  set_out(g, 100);
  map_step(g, w, DIR_RIGHT);
  map_step(g, w, DIR_RIGHT);
  assert.equal(g.cell, 102);
  const spent = g.spent;
  const lifted = cells_of(g.rev).length;
  map_step(g, w, DIR_RIGHT);
  assert.equal(g.cell, 102);
  assert.equal(g.msg_kind, MSG_RANGE);
  refused_once(g, WHY_LINE, DIR_RIGHT);
  assert.equal(g.spent, spent);
  assert.equal(cells_of(g.rev).length, lifted);
});

test('a step onto land the game does not hold lifts that cell and says it is not aboard, for no light', () => {
  const w = world_new(realm_made());
  world_add(w, 100, open_place(12, 10));
  const g = game_new();
  g.start_cell = 100;
  set_out(g, 100);
  const spent = g.spent;
  assert.equal(g.rev[101], 1);                                // the set-out's square already holds it: take a cell the square does not
  map_step(g, w, DIR_DOWN);
  assert.equal(g.cell, 100);
  assert.equal(g.msg_kind, MSG_NOT_ABOARD);
  refused_once(g, WHY_BLOCKED, DIR_DOWN);
  assert.equal(g.rev[100 + MAP_W], 1);
  assert.equal(g.spent, spent);
  assert.equal(g.been[100 + MAP_W], 0);
});

test('a step across a side that does not open says the cross-steep line, lifts the cell next door and stays', () => {
  const w = world_new(realm_made());
  const closed = open_place(12, 10);
  closed.grid.tiles.fill(1);                                  // every tile of kind 1 blocks: no side opens
  world_add(w, 100, closed);
  world_add(w, 101, open_place(12, 10));
  const g = game_new();
  g.start_cell = 100;
  set_out(g, 100);
  assert.equal(edge_side_open(closed, w.lv[101], DIR_RIGHT), 0);
  const spent = g.spent;
  map_step(g, w, DIR_RIGHT);
  assert.equal(g.cell, 100);
  assert.equal(g.msg_kind, MSG_CROSS_STEEP);
  refused_once(g, WHY_LINE, DIR_RIGHT);
  assert.equal(g.spent, spent);
  assert.equal(g.rev[101], 1);
});

test('every step clears the last press\'s events and words first', () => {
  const w = world_new(realm_made());
  for (const c of [100, 101]) world_add(w, c, open_place(12, 10));
  const g = game_new();
  g.start_cell = 100;
  set_out(g, 100);
  map_step(g, w, DIR_DOWN);                                   // refused, words set
  assert.equal(g.msg_kind, MSG_NOT_ABOARD);
  map_step(g, w, DIR_RIGHT);                                  // goes: the words are gone
  assert.equal(g.msg_kind, 0);
  assert.equal(g.cell, 101);
  assert.equal(g.ev_count, 1, 'a step that goes makes no refused event');
  assert.equal(g.ev_kind[0], EV_MAP_STEP);
});

// The land beyond (rules/beyond.mjs): the start map names a baked land beyond a side once a pod is home, and no other side.
test('the start map tells of each baked land beyond the Meadows once his first pod is home, and of no other', () => {
  const game = game_new();
  const out = { start_beyond: [9, 9, 9, 9], start_clear: [] };
  const sides = () => out.start_beyond.map((kind) => kind > 0);
  const realm = (at) => ({ seed: SET_SEEDS[at], start_n: 1, start_cell: [7] });
  beyond_fill(out, game, realm(5));
  assert.deepEqual(out.start_beyond, [0, 0, 0, 0], 'no pod is home: the map is as it was');
  game.dock.mibi_n = 1;
  beyond_fill(out, game, realm(5));   // all four sides baked
  assert.ok(out.start_beyond.every((kind) => kind >= LANDK_CLIFFS && kind <= LANDK_TALLWOOD), 'a name for each of the four sides');
  assert.ok(new Set(out.start_beyond).size > 1, 'the lands differ by side');
  beyond_fill(out, game, realm(4));   // its east side is not baked yet
  assert.deepEqual(sides(), [true, true, true, false]);
  beyond_fill(out, game, realm(0));   // its south side is not baked yet
  assert.deepEqual(sides(), [true, false, true, true]);
  game.phase = PHASE_MAP;
  beyond_fill(out, game, realm(5));
  assert.deepEqual(out.start_beyond, [0, 0, 0, 0], 'only the start map tells');
});

test('the chips keep clear of the start places, the cursor, the flag and his own marks', () => {
  const game = game_new();
  game.dock.mibi_n = 1;
  game_set_cursor(game, 40);
  game.last_start = 41;
  own_marks_put(game.own_marks, 42, 3, 3, 0);
  const out = { start_beyond: [0, 0, 0, 0], start_clear: [] };
  beyond_fill(out, game, { seed: SET_SEEDS[5], start_n: 2, start_cell: [7, 9] });
  assert.deepEqual([...out.start_clear].sort((a, b) => a - b), [7, 9, 40, 41, 42]);
});
