// Unit tests of the expedition: the set-out, the way into a place, a step across a place's edge and back, the sides two places share, and the Call's reach next door, on made-up places in a made-up realm.
// Run: node --test src/rules/expedition.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { expedition_start, expedition_next, expedition_lifted, expedition_press, expedition_status, expedition_edge_crosses } from './expedition.mjs';
import { dock_seat, dock_lift } from './dock.mjs';
import { end_run } from './end.mjs';
import { goal_fill } from './status.mjs';
import { target_toggle } from './target.mjs';
import { weather_set_anchor } from '../state/weather.mjs';
import { dock_break, dock_set_probe } from '../state/dock.mjs';
import { DOCK_SAY_BROKEN } from '../data/dock.mjs';
import { report_set, report_set_sealed } from '../state/bay.mjs';
import { PHASE_SEALED, REP_SEALED } from '../data/end.mjs';
import { edge_side_open, edge_landing, edge_refusal_message } from '../state/edge.mjs';
import { realm_in_range } from '../state/realm.mjs';
import { game_new, game_seen_at, game_here, game_set_bare, game_light_spend, game_set_phase, game_set_msg, game_set_cell, game_count_call } from '../state/game.mjs';
import { place_hand, place_hand_piece } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { world_new, world_add, world_slot } from '../state/world.mjs';
import { game_cr_add, game_cr_made } from '../state/creature.mjs';
import { cr_spec } from '../state/creature-fixture.mjs';
import { camera_new, camera_follow, camera_arrive, camera_draw } from './camera.mjs';
import { feed_name_sight } from './feed.mjs';
import { names_order } from './loika-names.mjs';
import { LOIKA_NAME_COUNT } from '../data/loika-names.mjs';
import { SP_N } from '../data/species.mjs';
import { ID_MAX } from '../data/night.mjs';
import { night_met_add } from '../state/night.mjs';
import { fruit_add } from '../state/fruit.mjs';
import { dug_add, dug_count } from '../state/dug.mjs';
import { DUG_WAY, DUG_DONE } from '../data/dug.mjs';
import { status_new } from './status.mjs';
import { lines_middle, lines_message } from '../ui/lines.mjs';
import { DIR_RIGHT, DIR_LEFT, WHY_EDGE, T_WATER, T_SCREE, FEAT_BUSH, WAY_W, TILE, APRON } from '../data/walk.mjs';
import {
  ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, ACT_CALL, ACT_CONFIRM, EV_SET_OUT, EV_CROSSED, MSG_BLOCK_WATER, MSG_RANGE, MSG_NOT_ABOARD,
  MSG_CROSS_STEEP, MSG_BLOCK_SCREE, CHECK_NEEDS_TULIKO, CHECK_PICK, MSG_NO_WAY_BACK, MSG_SHORE,
  MSG_PLACE_NAMED, MSG_NEXT_DOOR, MSG_NEW_DAY, MSG_TURN_FRUIT, MSG_DOCKED, MSG_SET_OUT_DAWN, MSG_NONE, MSG_TEACH_GO, MSG_TEACH_END, GOAL_TARGET,
  MSG_FIND_PICKED,
} from '../data/codes.mjs';
import { MAP_CELLS, MAP_W, PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { COST_MAP_STEP, DAY_LIGHT } from '../data/day.mjs';
import { once_met } from '../data/once-met.mjs';
import { TILE_FLAG } from '../data/probe-tiles.mjs';
import { once_has } from '../state/once.mjs';
import { WORD_RANGE, WORD_RANGE_FITTED } from '../data/words.mjs';
import { weather_band_preview } from './weather.mjs';
import { BAND_W, BAND_SPEED, GAP_IN, GAP_BEHIND, GAP_NONE } from '../data/weather.mjs';

const blocked = Uint8Array.from([0, 1, 0, 0, 0, T_WATER === 5 ? 1 : 0]);   // kind 1 blocks, kind 5 (water) blocks

// An open w x h place; walls: tiles of kind 1; water: tiles of kind 5; rim: [x, y, bit] rim steps; feats: the baked features ({ kind: FEAT_BUSH, id: 1, x, y } for a bush).
function place(w, h, walls, water, rim, feats) {
  const p = place_hand(w, h);
  for (const [x, y] of walls || []) p.tiles[y * w + x] = 1;
  for (const [x, y] of water || []) p.tiles[y * w + x] = T_WATER;
  for (const [x, y, dir] of rim || []) p.rim[y * w + x] |= 1 << dir;
  p.clear.fill(1);
  p.comp.fill(1);
  p.comp_side.fill(1);
  for (const f of feats || []) place_hand_piece(p, 0, f.kind, f.id, f.x, f.y);
  return level_make(p, blocked);
}

// A realm of the real size where every cell can be stood in, set out from cell 5 (x 5, y 0), range 2; cells 5, 6 and 7 are held (a row), 8 is not.
function realm_make() {
  const named = new Int16Array(64).fill(-1);
  for (let k = 0; k < 6; k++) named[k] = 4 + k;
  return {
    land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), island: new Uint8Array(MAP_CELLS), water: new Uint8Array(MAP_CELLS), blocks: new Uint8Array(MAP_CELLS * 16), fade: new Uint8Array(48),
    range: 2, start_n: 1, start_cell: Int16Array.from([5, -1, -1, -1, -1, -1, -1, -1]), reach: new Int16Array(8 * 25).fill(-1), reach_n: new Uint8Array(8), named, named_n: Uint8Array.from([6, 0, 0, 0, 0, 0, 0, 0]),
    col_ink: 1, col_night: 2, col_void: 0, col_sea: 21, col_slate: 3, col_bone: 7, col_orange: 39, col_amber: 40, col_cream: 43, col_white: 8, col_stone: 4,
  };
}

function world_made(places) {
  const w = world_new(realm_make());
  for (let i = 0; i < places.length; i++) world_add(w, places[i][0], places[i][1]);
  return w;
}

// Sets out from cell 5 and goes in; the explorer stands where the way in puts him.
function started(w) {
  const g = game_new();
  expedition_start(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  expedition_press(g, w, ACT_CONFIRM);
  return g;
}

test('the paid pick line on the start map: the first check only closes it, the next sets out', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = game_new();
  expedition_start(g, w);
  game_set_msg(g, MSG_FIND_PICKED, 1, 0);
  expedition_press(g, w, ACT_CONFIRM);
  assert.deepEqual([g.phase, g.msg_kind, g.cursor], [PHASE_START, MSG_NONE, 5]);
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.phase, PHASE_MAP);
});

test('the game starts on the start map, its cursor on a place the game holds; the check button sets out', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = game_new();
  expedition_start(g, w);
  assert.equal(g.phase, PHASE_START);
  assert.equal(g.cursor, 5);
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.phase, PHASE_MAP);
  assert.equal(g.cell, 5);
  assert.equal(g.start_cell, 5);
  assert.equal(g.ev_kind[0], EV_SET_OUT);
  // the map shows the square of one round the start (cells 4 to 6 of its row, and the rows below)
  assert.equal(g.rev[4] + g.rev[5] + g.rev[6] + g.rev[MAP_W + 4] + g.rev[MAP_W + 5] + g.rev[MAP_W + 6], 6);
  assert.equal(g.rev[3], 0);
});

test('on the first walk the reach view says how to go in, or with a pod in the Case at the start, to end (the "End here" form)', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = game_new();
  expedition_start(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  const out = status_new();
  expedition_status(out, g, w);
  assert.equal(out.msg_kind, MSG_TEACH_GO);
  g.hold.pod_n = 1;
  expedition_status(out, g, w);
  assert.equal(out.msg_kind, MSG_TEACH_END);
  assert.equal(lines_message(out, 'meadow'), '← End · your finds go in a crate');
  game_set_cell(g, 6, 0);
  expedition_status(out, g, w);
  assert.equal(out.msg_kind, MSG_TEACH_GO);
});

test('the Calls made in a place are the expedition\'s: a second set-out starts every place at none (the reference\'s callsAt lives on S.exp)', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = game_new();
  expedition_start(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  g.cell = 5;
  game_set_cell(g, 5, 5);
  game_count_call(g);
  game_count_call(g);
  assert.equal(g.place[5].calls, 2);
  g.place[MAP_CELLS - 1].calls = 3;   // the last place of the map too
  g.phase = PHASE_START;
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.place[5].calls, 0);
  assert.equal(g.place[6].calls, 0);
  assert.equal(g.place[MAP_CELLS - 1].calls, 0);
});

test('a start whose place the game does not hold says so and stays on the start map', () => {
  const w = world_made([[6, place(12, 10)]]);
  const g = game_new();
  expedition_start(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.phase, PHASE_START);
  assert.equal(g.msg_kind, MSG_NOT_ABOARD);
  assert.equal(g.once.count, 0);   // nothing was met: no flag
});

test('a second start map offers a revealed place that is not on the first start\'s list: the arrows reach it and the check button sets out from it', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = game_new();
  g.rev[6] = 1;
  expedition_start(g, w);
  expedition_press(g, w, ACT_RIGHT);
  assert.equal(g.cursor, 6);
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.phase, PHASE_MAP);
  assert.equal(g.start_cell, 6);
});

test('a revealed place the realm cannot be stood in is not offered: the arrows stay on the list', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  w.realm.pass[6] = 0;
  const g = game_new();
  g.rev[6] = 1;
  expedition_start(g, w);
  expedition_press(g, w, ACT_RIGHT);
  assert.equal(g.cursor, 5);
});

test('setting out meets the flag (met:flag, once): the second set-out adds nothing', () => {
  const w = world_made([[5, place(12, 10)]]);
  const g = game_new();
  expedition_start(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(once_has(g.once, once_met(TILE_FLAG)), 1);
  assert.equal(g.once.count, 1);
  g.phase = PHASE_START;
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.once.count, 1);
});

test('a set-out clears the crossing flag the last expedition left (the kind is not moved on a first ✓ that crossed nothing)', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = game_new();
  expedition_start(g, w);
  g.cross.landed = 1;   // as map_cross_finish leaves it
  expedition_press(g, w, ACT_CONFIRM);   // set out
  assert.equal(g.cross.landed, 0);
});

test('a second expedition: the places entered start over at the set-out, the ever flag and the last expedition\'s places stay, and the place is named again (firstIn :2435)', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  assert.deepEqual([g.place[5].entered, g.place[5].exp_in, g.place[5].last_in], [1, 1, 0]);
  g.place[5].last_in = 1;   // as the first expedition's end leaves it (rules/end.mjs)
  g.phase = PHASE_START;
  g.msg_kind = MSG_NONE;
  expedition_press(g, w, ACT_CONFIRM);   // set out again
  assert.deepEqual([g.place[5].entered, g.place[5].exp_in, g.place[5].last_in], [1, 0, 1]);
  expedition_press(g, w, ACT_CONFIRM);   // go in again
  assert.deepEqual([g.place[5].entered, g.place[5].exp_in, g.place[5].last_in], [1, 1, 1]);
  assert.equal(g.msg_kind, MSG_PLACE_NAMED);
});

test('going in puts him on the way in: the foot of the place on a first walk, the side he came by after a step on the map', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  assert.equal(g.phase, PHASE_PLACE);
  assert.deepEqual([g.x, g.y], [6, 7]);   // the middle of the foot: h - 3
  assert.equal(g.msg_kind, MSG_PLACE_NAMED);
  assert.equal(lines_message({ ...status_new(), msg_kind: g.msg_kind }, 'meadow'), 'Meadow');
});

test('a step on the reach view goes to the next place for the map step\'s light and lifts the square round it; a step toward land the game does not hold is refused', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = game_new();
  expedition_start(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  g.spent = 100;
  expedition_press(g, w, ACT_RIGHT);
  assert.equal(g.cell, 6);
  assert.equal(g.spent - 100, COST_MAP_STEP);
  assert.equal(g.rev[8], 1);   // the 5 x 5 square round cell 6 reaches cell 8
  assert.equal(g.been[6], 1);
  g.spent = 100;
  expedition_press(g, w, ACT_RIGHT);   // cell 7 is within range but not held
  assert.equal(g.cell, 6);
  assert.equal(g.msg_kind, MSG_NOT_ABOARD);
  assert.equal(g.spent, 100);
});

// Cell 6 has a wall down its middle (no walk from its east part to the flag's place); cell 7 steps into that east part only.
function cut_off_world(water) {
  const wall = [];
  for (let y = 0; y < 10; y++) wall.push([5, y]);
  const w = world_made([[5, place(12, 10)], [6, place(12, 10, wall)], [7, place(12, 10)]]);
  if (water) w.realm.water[7] = 1;
  return w;
}

test('Go in on a place with no walk back to the flag is refused with its line, he stays on the reach view; water has its own; a joined one is entered', () => {
  const w = cut_off_world(0);
  const g = game_new();
  g.world = w;   // the land the flag stands on (the page sets it)
  expedition_start(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  expedition_press(g, w, ACT_RIGHT);
  expedition_press(g, w, ACT_RIGHT);
  assert.equal(g.cell, 7);
  expedition_press(g, w, ACT_CONFIRM);
  assert.deepEqual([g.phase, g.cell, g.msg_kind], [PHASE_MAP, 7, MSG_NO_WAY_BACK]);
  expedition_press(g, w, ACT_LEFT);
  expedition_press(g, w, ACT_CONFIRM);
  assert.deepEqual([g.phase, g.cell], [PHASE_PLACE, 6]);
  const sea = cut_off_world(1);
  const s = game_new();
  s.world = sea;
  expedition_start(s, sea);
  expedition_press(s, sea, ACT_CONFIRM);
  expedition_press(s, sea, ACT_RIGHT);
  expedition_press(s, sea, ACT_RIGHT);
  expedition_press(s, sea, ACT_CONFIRM);
  assert.deepEqual([s.phase, s.cell, s.msg_kind], [PHASE_MAP, 7, MSG_SHORE]);
});

test('the first-walk box says to go in only on a place Go in would let him into: none on a refused place, water too', () => {
  for (const water of [0, 1]) {
    const w = cut_off_world(water);
    const g = game_new();
    g.world = w;   // the land the flag stands on (the page sets it)
    expedition_start(g, w);
    expedition_press(g, w, ACT_CONFIRM);
    expedition_press(g, w, ACT_RIGHT);
    const out = status_new();
    expedition_status(out, g, w);
    assert.equal(out.msg_kind, MSG_TEACH_GO);   // cell 6 lets him in
    expedition_press(g, w, ACT_RIGHT);
    expedition_status(out, g, w);
    assert.equal(out.msg_kind, MSG_NONE);   // cell 7 refuses: no box
    expedition_press(g, w, ACT_CONFIRM);
    expedition_status(out, g, w);
    assert.equal(out.msg_kind, water === 1 ? MSG_SHORE : MSG_NO_WAY_BACK);   // the press brings the refusal line, as before
    expedition_press(g, w, ACT_LEFT);
    expedition_status(out, g, w);
    assert.equal(out.msg_kind, MSG_TEACH_GO);
  }
});

test('a step on the reach view past the Probe\'s range is refused with the range line and costs nothing', () => {
  const places = [];
  for (let c = 5; c <= 8; c++) places.push([c, place(12, 10)]);
  const w = world_made(places);
  const g = game_new();
  g.world = w;   // the land the flag stands on (the page sets it)
  expedition_start(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  expedition_press(g, w, ACT_RIGHT);
  expedition_press(g, w, ACT_RIGHT);
  assert.equal(g.cell, 7);
  g.spent = 0;
  expedition_press(g, w, ACT_RIGHT);   // cell 8 is three from the start
  assert.equal(g.cell, 7);
  assert.equal(g.msg_kind, MSG_RANGE);
  assert.equal(g.spent, 0);
  assert.equal(realm_in_range(g, 8), 0);
  assert.equal(lines_message({ ...status_new(), msg_kind: g.msg_kind }, 'meadow'), WORD_RANGE);   // review 1, item 1: the box said "A Loika is there"
  const fitted = { ...status_new(), msg_kind: MSG_RANGE, msg_a: 1 };   // the upgrade is fitted: the edge names nothing further
  assert.equal(lines_message(fitted, 'meadow'), WORD_RANGE_FITTED);
});

test('a step off the place\'s edge crosses into the next place on the same row for the map step\'s light, and back', () => {
  const w = world_made([[5, place(8, 8)], [6, place(8, 8)]]);
  const g = started(w);
  // walk to the right edge of place 5 along its foot row
  g.spent = 0;
  let guard = 0;
  while (g.x < 7 && guard++ < 20) expedition_press(g, w, ACT_RIGHT);
  assert.equal(g.x, 7);
  const row = g.y;
  const walked = g.spent;
  assert.equal(expedition_edge_crosses(g, w), 1);
  expedition_press(g, w, ACT_RIGHT);
  assert.equal(g.cell, 6);
  assert.deepEqual([g.x, g.y], [0, row]);
  assert.equal(g.spent - walked, COST_MAP_STEP);
  assert.equal(g.last_why, WHY_EDGE);
  assert.equal(g.crossings, 1);
  assert.equal(g.phase, PHASE_PLACE);
  assert.equal(g.msg_kind, MSG_PLACE_NAMED);
  assert.ok(Array.from(g.ev_kind.subarray(0, g.ev_count)).includes(EV_CROSSED));
  assert.equal(world_slot(w, g.cell), g.slot);
  // and back, into the start's place: no name, the box that says he ends it here (msg_a 1)
  expedition_press(g, w, ACT_LEFT);
  assert.equal(g.cell, 5);
  assert.deepEqual([g.x, g.y], [7, row]);
  assert.equal(g.crossings, 2);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_PLACE_NAMED, 1]);
});

test('each place keeps its own veil: what was lifted in the place he left is still lifted when he comes back', () => {
  const w = world_made([[5, place(8, 8)], [6, place(8, 8)]]);
  const g = started(w);
  while (g.x < 7) expedition_press(g, w, ACT_RIGHT);
  const here = Array.from(game_here(g).seen);
  assert.ok(here.some((r) => r !== 0));
  expedition_press(g, w, ACT_RIGHT);
  assert.equal(game_seen_at(g, 7, g.y), 0);   // place 6 has only the lift of the way in round (0, y)
  assert.equal(game_seen_at(g, 0, g.y), 1);
  expedition_press(g, w, ACT_LEFT);
  for (let y = 0; y < 8; y++) assert.equal((game_here(g).seen[y] & here[y]) >>> 0, here[y] >>> 0);   // everything lifted before still is
});

test('a step off the edge toward a cell the game does not hold, or past the range, is refused with its words and costs nothing', () => {
  const w = world_made([[5, place(8, 8)]]);
  const g = started(w);
  g.spent = 0;
  while (g.x < 7) expedition_press(g, w, ACT_RIGHT);
  const before = g.spent;
  expedition_press(g, w, ACT_RIGHT);
  assert.equal(g.cell, 5);
  assert.equal(g.spent, before);
  assert.equal(g.msg_kind, MSG_NOT_ABOARD);
  assert.equal(g.last_why, WHY_EDGE);
  assert.equal(expedition_edge_crosses(g, w), 0);
});

test('a step across the edge onto a tile that does not walk is refused with that tile\'s words; a rim line across the side refuses it too', () => {
  const a = place(8, 8);
  const b = place(8, 8, [], [[0, 4]]);   // water at the first column of place 6, row 4
  assert.equal(edge_landing(a, b, DIR_RIGHT, 4 * 256 + 7), -1);
  assert.equal(edge_refusal_message(b, DIR_RIGHT, 7, 4), MSG_BLOCK_WATER);
  assert.equal(edge_landing(a, b, DIR_RIGHT, 3 * 256 + 7), 3 * 256);
  const c = place(8, 8, [], [], [[7, 2, DIR_RIGHT]]);   // a rim line leaving place c's right edge on row 2
  assert.equal(edge_landing(c, a, DIR_RIGHT, 2 * 256 + 7), -1);
  assert.equal(edge_refusal_message(a, DIR_RIGHT, 7, 2), MSG_CROSS_STEEP);   // the tile across is open ground: the cliff's words
  const d = place(8, 8, [[0, 5]]);
  assert.equal(edge_landing(a, d, DIR_RIGHT, 5 * 256 + 7), -1);
});

test('a side opens only where two or more neighbouring pairs of tiles walk on both sides', () => {
  const a = place(8, 8);
  const lone = place(8, 8, [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6]]);   // only row 7 of its first column walks: one pair
  assert.equal(edge_side_open(a, lone, DIR_RIGHT), 0);
  const two = place(8, 8, [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5]]);   // rows 6 and 7 walk: a run of two
  assert.equal(edge_side_open(a, two, DIR_RIGHT), 1);
  assert.equal(edge_side_open(two, a, DIR_LEFT), 1);   // the same answer from the other place
  const wall_a = place(8, 8, [[7, 0], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6], [7, 7]]);
  assert.equal(edge_side_open(wall_a, a, DIR_RIGHT), 0);
});

test('facing the edge, the bottom line says what the next step costs, and only where it would cross', () => {
  const w = world_made([[5, place(8, 8)], [6, place(8, 8)]]);
  const g = started(w);
  const st = status_new();
  while (g.x < 7) expedition_press(g, w, ACT_RIGHT);
  expedition_status(st, g, w);
  assert.equal(st.edge, 1);
  assert.deepEqual(lines_middle(st, 'meadow'), ['10 light to the next place']);
  expedition_press(g, w, ACT_LEFT);
  expedition_status(st, g, w);
  assert.equal(st.edge, 0);
});

test('the Call at the edge lifts the veil of the cell next door and says so; a Call away from the edge does not reach it', () => {
  const w = world_made([[5, place(14, 14)], [6, place(14, 14)]]);
  const g = started(w);
  while (g.x < 13) expedition_press(g, w, ACT_RIGHT);
  const before = Array.from(g.place[6].seen.subarray(0, 14));
  assert.ok(before.every((r) => r === 0));
  expedition_press(g, w, ACT_CALL);
  assert.equal(g.msg_kind, MSG_NEXT_DOOR);
  const lifted = Array.from(g.place[6].seen.subarray(0, 14));
  assert.ok(lifted.some((r) => r !== 0));
  assert.equal((lifted[g.y] & 1) !== 0, true);   // the tile across the edge, on his row
  assert.equal(g.rev[6], 1);
  const g2 = started(world_made([[5, place(30, 14)], [6, place(30, 14)]]));
  expedition_press(g2, world_made([[5, place(30, 14)], [6, place(30, 14)]]), ACT_CALL);
  assert.notEqual(g2.msg_kind, MSG_NEXT_DOOR);
});

test('pressing an arrow in a place that is not at its edge walks as the place does; the check and the Call are the place\'s own', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  const x = g.x;
  const y = g.y;
  expedition_press(g, w, ACT_UP);
  assert.deepEqual([g.x, g.y], [x, y - 1]);
  expedition_press(g, w, ACT_CALL);
  assert.equal(g.calls, 1);
  assert.equal(g.phase, PHASE_PLACE);
});

// Two places side by side, a bush low in the first one (a tile off the row he walks along).
function bush_world() {
  const bush = [{ kind: FEAT_BUSH, id: 1, x: 6, y: 12 }];
  return world_made([[5, place(14, 14, [], [], [], bush)], [6, place(14, 14)]]);
}

// He walks along his row to the edge and across it (one press more), into the next place.
function cross_over(g, w, act) {
  const cell = g.cell;
  for (let i = 0; i < 40 && g.cell === cell; i++) expedition_press(g, w, act);
}

test('a bush picked in one place bears again when a night passes while he is in another: the place is turned when he comes back', () => {
  const w = bush_world();
  const g = started(w);
  assert.equal(g.cell, 5);
  game_set_bare(g, g.slot, 0, 1);                        // the bush of the first place is picked
  cross_over(g, w, ACT_RIGHT);
  assert.equal(g.cell, 6);
  game_light_spend(g, DAY_LIGHT - 1 - g.spent);
  expedition_press(g, w, ACT_UP);                        // the night passes here, in the second place
  assert.equal(g.days, 1);
  assert.equal(g.msg_kind, MSG_NEW_DAY);
  assert.equal(g.place[5].bare[0], 1);                   // the first place waits, as he left it
  expedition_press(g, w, ACT_UP);
  assert.equal(g.msg_kind, MSG_TURN_FRUIT);              // the turn's line counts the bush that bears again
  assert.equal(g.msg_a, 1);
  cross_over(g, w, ACT_LEFT);
  assert.equal(g.cell, 5);
  assert.equal(g.place[5].bare[0], 0);
  assert.equal(g.place[5].turned, 1);
});

test('a bush picked in one place stays bare when he crosses and comes back the same day, and a place turned once is not turned again', () => {
  const w = bush_world();
  const g = started(w);
  game_set_bare(g, g.slot, 0, 1);
  cross_over(g, w, ACT_RIGHT);
  cross_over(g, w, ACT_LEFT);
  assert.equal(g.cell, 5);
  assert.equal(g.place[5].bare[0], 1);                   // no night has passed: nothing bears
  game_light_spend(g, DAY_LIGHT - 1 - g.spent);
  expedition_press(g, w, ACT_UP);                        // the night passes in the first place itself
  assert.equal(g.place[5].bare[0], 0);
  game_set_bare(g, g.slot, 0, 1);                        // picked again on the new day
  cross_over(g, w, ACT_RIGHT);
  cross_over(g, w, ACT_LEFT);
  assert.equal(g.place[5].bare[0], 1);                   // crossing back the same day does not turn it again
});

test('the check button on the sealed screen is "Next expedition": the start map again on the cell he set out from, and the next set-out is refused while docked', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  assert.equal(expedition_next(g, w), 0);                // not on the sealed screen: nothing
  game_set_phase(g, PHASE_SEALED);
  dock_seat(g);
  assert.equal(expedition_next(g, w), 1);
  assert.equal(g.phase, PHASE_START);
  assert.equal(g.cursor, 5);
  expedition_press(g, w, ACT_CONFIRM);                   // seated: the set-out is refused, its line says why
  assert.equal(g.phase, PHASE_START);
  assert.equal(g.msg_kind, MSG_DOCKED);
  dock_lift(g);
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.phase, PHASE_MAP);
});

test('the next expedition\'s cursor stands on the cell the last one ended on, not the one it set out from', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  weather_set_anchor(g.weather, 6);
  game_set_phase(g, PHASE_SEALED);
  assert.equal(expedition_next(g, w), 1);
  assert.equal(g.cursor, 6);
});

test('lifted after the Station took the sealed cargo: the start map, even after the message line is gone; lifted before it: the tally stays', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  game_set_phase(g, PHASE_SEALED);
  report_set(g.report, { kind: REP_SEALED, number: 1, days: 1, places: 1, tier: 0, data: 0, acts: 0 }, { sealed: 0, pods: 2 });
  dock_seat(g);
  dock_lift(g);
  assert.equal(expedition_lifted(g, w), 0);
  assert.equal(g.phase, PHASE_SEALED);
  dock_seat(g);
  report_set_sealed(g.report, -1);   // the Station took the crate
  game_set_msg(g, MSG_DOCKED, 0, 0); // the menu was opened and shut while docked: the message line is no longer "The Station has them"
  dock_lift(g);
  assert.equal(expedition_lifted(g, w), 1);
  assert.equal(g.phase, PHASE_START);
  assert.equal(g.cursor, 5);
});

test('a broken Probe sets out no more: the sealed screen stays and says so, until the cradle mends it', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  game_set_phase(g, PHASE_SEALED);
  dock_break(g.dock);
  assert.equal(expedition_next(g, w), 0);
  assert.equal(g.phase, PHASE_SEALED);
  assert.equal(g.msg_kind, MSG_DOCKED);
  assert.equal(g.msg_a, DOCK_SAY_BROKEN);
  dock_set_probe(g.dock, 1, 1, 3);
  assert.equal(g.dock.broken, 0);
  assert.equal(expedition_next(g, w), 1);
});

test('a set-out in the night\'s light after an end of the day lets the night pass first and starts at dawn', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  game_light_spend(g, 1680);
  g.trip.camps = 1;
  game_set_phase(g, PHASE_SEALED);
  expedition_next(g, w);
  const days = g.days;
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.spent, 0);
  assert.equal(g.days, days + 1);
  assert.equal(g.msg_kind, MSG_SET_OUT_DAWN);
  assert.equal(g.phase, PHASE_MAP);
});

test('a way dug yesterday is not marked as dug today when the night passes at set-out', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  dug_add(g.dug, DUG_WAY, 5, 3, 4);
  game_light_spend(g, 1680);
  g.trip.camps = 1;
  game_set_phase(g, PHASE_SEALED);
  expedition_next(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.msg_kind, MSG_SET_OUT_DAWN);
  assert.equal(dug_count(g.dug, DUG_DONE, -1), 0, 'a new day: she may dig it');
  assert.equal(dug_count(g.dug, DUG_WAY, -1), 0);
});

test('a way dug today stays shut to her at a set-out by day', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  dug_add(g.dug, DUG_WAY, 5, 3, 4);
  game_light_spend(g, 900);
  g.trip.camps = 1;
  game_set_phase(g, PHASE_SEALED);
  expedition_next(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(dug_count(g.dug, DUG_DONE, -1), 1);
});

test('a set-out by day, or with no end of the day before it, keeps the clock', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = started(w);
  game_light_spend(g, 900);
  g.trip.camps = 1;
  game_set_phase(g, PHASE_SEALED);
  expedition_next(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.spent, 900);
  assert.notEqual(g.msg_kind, MSG_SET_OUT_DAWN);
});

test('the map keeps what the walk shows it: the trodden line, tracks read on coming in and leaving, a set-out clears the line', () => {
  const w = world_made([[5, place(8, 8)], [6, place(8, 8)]]);
  const g = game_new();
  g.roster.count = 3;
  for (let i = 0; i < 3; i++) { g.roster.sp[i] = i + 1; g.roster.cell[i] = 5; }
  expedition_start(g, w);
  expedition_press(g, w, ACT_CONFIRM);
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.cell, 5);
  assert.equal(g.place[5].trod[g.y] & (1 << g.x), 1 << g.x, 'the way in is trodden');
  assert.equal(g.place[5].tracks, 0b1110, 'read on coming in');
  g.roster.cell[0] = 9;
  while (g.x < 7) expedition_press(g, w, ACT_RIGHT);
  expedition_press(g, w, ACT_RIGHT);   // across the edge into 6
  assert.equal(g.cell, 6);
  assert.equal(g.place[5].tracks, 0, 'read again on leaving: two creatures are left');
  assert.equal(g.place[6].trod[g.y] & 1, 1, 'and the place across is trodden at his way in');
  g.phase = PHASE_START;
  expedition_press(g, w, ACT_CONFIRM);   // set out again
  assert.equal(g.place[5].trod.every((row) => row === 0) && g.place[6].trod.every((row) => row === 0), true);
});

test('a target that is set when he sets out stays set on the reach view, and the end of the expedition clears it', () => {
  const w = world_made([[5, place(12, 10)], [6, place(12, 10)]]);
  const g = game_new();
  expedition_start(g, w);
  target_toggle(g, 6);   // set at home on the Station: the Companion comes with it
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.phase, PHASE_MAP);
  assert.equal(g.target, 6);
  const band = status_new();
  goal_fill(band, g);
  assert.equal(band.goal, GOAL_TARGET);
  end_run(g, w);
  assert.equal(g.target, -1);
  assert.equal(g.last_start, 5, 'the last start is what the end leaves at home');
});

test('the fruit line over an edge, through the press: the crossing tile is kept, the word keeps its side, he goes back; a third place lets go', () => {
  for (const inward of [0, 1, 3]) {
    const bush = [{ kind: FEAT_BUSH, id: 1, x: 6, y: 12 }];
    const w = world_made([[5, place(14, 14, [], [], [], bush)], [6, place(14, 14)], [7, place(14, 14)]]);
    const g = started(w);
    night_met_add(g.night, 8, 2);
    expedition_press(g, w, ACT_RIGHT);                   // the first press in the bush's place: the line is on and the bush held
    assert.equal(g.her.fruit_cell, 5);
    cross_over(g, w, ACT_RIGHT);
    assert.equal(g.cell, 6);
    assert.deepEqual([g.her.fruit_in_cell, g.her.fruit_in_x, g.her.fruit_in_y], [6, g.x, g.y], 'the tile he crossed on, at the crossing');
    const cx = g.x;
    for (let i = 0; i < inward; i++) expedition_press(g, w, ACT_RIGHT);
    assert.equal(g.x, cx + inward);
    const out = status_new();
    for (let i = 0; i < 12 && g.cell === 6; i++) {
      expedition_status(out, g, w);
      assert.equal(out.goal_way, WAY_W, `the word at ${g.x},${g.y} is the same side`);
      assert.equal(g.her.fruit_in_x, cx);
      expedition_press(g, w, ACT_LEFT);
    }
    assert.equal(g.cell, 5, `back over the edge (walked on ${inward})`);
  }
  const bush = [{ kind: FEAT_BUSH, id: 1, x: 6, y: 12 }];
  const w = world_made([[5, place(14, 14, [], [], [], bush)], [6, place(14, 14)], [7, place(14, 14)]]);
  const g = started(w);
  night_met_add(g.night, 8, 2);
  expedition_press(g, w, ACT_RIGHT);
  cross_over(g, w, ACT_RIGHT);
  cross_over(g, w, ACT_RIGHT);
  assert.equal(g.cell, 7);
  assert.notEqual(g.her.fruit_cell, 5, 'a third place lets go');
});

// Seed 7 starts on its fifth offered place (data/first-start.mjs): the storm words of the start map are counted from the band the map draws,
// which stands on that first place, not on the list's first.
test('the start map says the storm from the same first place as the band drawn, for a seed whose first place is not the list\'s first', () => {
  const w = world_made([[60, place(12, 10)]]);
  w.realm.seed = 7;
  w.realm.start_n = 5;
  w.realm.start_cell.set([5, 20, 40, 7, 60]);
  const g = game_new();
  expedition_start(g, w);
  assert.equal(g.cursor, 60);
  const band = { on: 0, west: 0, dir: 0, heading: 0 };
  weather_band_preview(g, 6, 60, band);
  assert.equal(band.on, 1);
  const out = status_new();
  const said = [];
  for (let col = 0; col < MAP_W; col++) {
    g.cursor = col;
    expedition_status(out, g, w);
    let want;
    if (col >= band.west && col < band.west + BAND_W) want = GAP_IN;
    else if (band.dir === 1 ? col < band.west : col >= band.west + BAND_W) want = GAP_BEHIND;
    else want = Math.max(1, Math.ceil((band.dir === 1 ? col - (band.west + BAND_W) : band.west - (col + 1)) / BAND_SPEED - 1e-9));
    assert.equal(out.storm, want, 'column ' + col);
    said.push(out.storm);
  }
  assert.ok(said.some(x => x > 0) && !said.includes(GAP_NONE));
});

test('arriving: the naming rule asks the new place\'s picture, not the one he left; a Tuikis off it waits for the draw', () => {
  const w = world_made([[5, place(8, 8)], [6, place(8, 40)]]);
  Object.assign(w.realm, { loika_rank: new Int16Array(ID_MAX), name_order: new Uint8Array(SP_N * LOIKA_NAME_COUNT) });
  names_order(1, w.realm.name_order);
  const g = started(w);
  g.cam = camera_new();   // the camera of the place he leaves, a small one: it shows rows the new place's picture does not
  g.cam.w = 10 * 48;
  g.cam.h = 10 * 48;
  g.spent = 0;
  let guard = 0;
  while (g.x < 7 && guard++ < 20) expedition_press(g, w, ACT_RIGHT);
  const there = world_slot(w, 6);
  const home = g.slot;
  g.slot = there;
  game_cr_add(g, cr_spec({ id: 8, sp: 1, x: 3, y: g.y + 6, drive: 100 }));   // six rows below: in sight, not in the picture
  g.place[there].seen.fill(0xffffffff);
  game_cr_made(g, there);
  g.slot = home;
  expedition_press(g, w, ACT_RIGHT);
  assert.equal(g.cell, 6);
  assert.equal(g.night.named[8], 0, 'not named at the arriving press');
  g.y += 6;   // the press that draws her: the page's camera follows him
  camera_follow(g.cam, g.cam.w, g.cam.h, g.x + 1, g.y + 1);
  feed_name_sight(g, w.realm);
  assert.equal(g.night.named[8], 1, 'named once the picture shows her');
});

test('arriving again by the same edge after a walk along it: the page draws the rule\'s camera, a first look', () => {
  const w = world_made([[5, place(24, 28)], [6, place(24, 28)]]);
  const g = started(w);
  const first_look = (x, y) => {   // what the page draws on a first arrival: a fresh camera followed to where he stands
    const cam = camera_new();
    camera_follow(cam, (24 + 2 * APRON) * TILE, (28 + 2 * APRON) * TILE, x + APRON, y + APRON);
    return [cam.x, cam.y];
  };
  const cross = act => {
    let guard = 0;
    const cell = g.cell;
    while (g.cell === cell && guard++ < 60) expedition_press(g, w, act);
  };
  cross(ACT_RIGHT);
  assert.equal(g.cell, 6);
  assert.deepEqual([g.cam.x, g.cam.y], first_look(g.x, g.y));
  const page = g.cam;   // the page draws this very camera and follows him with it
  for (let i = 0; i < 7; i++) expedition_press(g, w, ACT_DOWN);
  camera_follow(page, page.w, page.h, g.x + APRON, g.y + APRON);
  cross(ACT_LEFT);
  assert.equal(g.cell, 5);
  while (g.y > 0) expedition_press(g, w, ACT_UP);
  cross(ACT_RIGHT);
  assert.equal(g.cell, 6);
  assert.deepEqual([g.cam.x, g.cam.y], first_look(g.x, g.y), 'a return visit opens on the first look, not where it was left');
  assert.notEqual(g.cam, page);
  assert.deepEqual([g.cam.x, g.cam.y], [camera_arrive(g, w.lv[g.slot]).x, camera_arrive(g, w.lv[g.slot]).y]);
});

test('after a load the game has no camera: the page makes the first look at its first draw, as an arrival does', () => {
  const w = world_made([[5, place(24, 28)]]);
  const g = started(w);
  g.y = 20;   // in the middle of a place
  g.cam = null;   // a loaded game: the camera is run-time only
  const cam = camera_draw(g, (24 + 2 * APRON) * TILE, (28 + 2 * APRON) * TILE);   // the page's first draw
  const arrive = camera_arrive(g, w.lv[g.slot]);
  assert.deepEqual([cam.x, cam.y], [arrive.x, arrive.y]);
});

// The check button at an edge with scree across and no Tuliko: "Needs a Tuliko" only where it would be empty; a fruit under his feet keeps "Pick up".
test('at a scree edge the check button says Needs a Tuliko only where it would be empty; fruit under his feet keeps Pick up', () => {
  const soft = Uint8Array.from({ length: 21 }, (_, k) => (k === 1 || k === T_WATER || k === T_SCREE ? 1 : 0));
  const across = place_hand(14, 14);
  across.tiles.fill(0);
  for (let y = 0; y < 14; y++) across.tiles[y * 14] = T_SCREE;
  across.clear.fill(1);
  across.comp.fill(1);
  across.comp_side.fill(1);
  const w = world_made([[5, place(14, 14)], [6, level_make(across, soft)]]);
  const g = started(w);
  while (g.x < 13) expedition_press(g, w, ACT_RIGHT);
  const out = status_new();
  expedition_status(out, g, w);
  assert.equal(out.check, CHECK_NEEDS_TULIKO, 'an empty tile at the edge');
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.msg_kind, MSG_BLOCK_SCREE);
  fruit_add(game_here(g).fruit, g.x, g.y, 1);
  expedition_status(out, g, w);
  assert.equal(out.check, CHECK_PICK, 'fruit under his feet');
  expedition_press(g, w, ACT_CONFIRM);
  assert.equal(g.carry, 1, 'the press picked it up');
});
