// Unit tests of rules/idle-lead.mjs on its own: the Call's lead, the way the check button points on after a Call when nothing to take lies in sight here. The replay cases play the presses of the replays
// parity/replays/{expedition-s1-c196-map,acts-s1-c196-random-a..d}.json (recorded on the reference f901589) through the expedition and compare the lead with the reference's "Turn <way>" word; the other
// cases are made-up places in a made-up realm, for the edges the module's code shows. Run: node --test src/rules/idle-lead.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { idle_lead } from './idle-lead.mjs';
import { expedition_start, expedition_press } from './expedition.mjs';
import { keys_action, KEY_UP, KEY_DOWN, KEY_LEFT, KEY_RIGHT, KEY_CALL, KEY_CONFIRM } from '../input/keys.mjs';
import {
  game_new, game_set_cursor, game_set_out, game_set_cell, game_set_phase, game_map_been, game_place, game_count_call, game_set_pos,
} from '../state/game.mjs';
import { podw_put } from '../state/hold.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { realm_start_index } from '../state/realm.mjs';
import { map_reveal_square } from './map.mjs';
import { place_hand, place_hand_open } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { PLACE_SIDE_N, PLACE_SIDE_S, PLACE_SIDE_W, PLACE_SIDE_E } from '../data/place-file.mjs';
import { json, start_world, start_game } from '../../parity/start.mjs';
import { MAP_CELLS, MAP_W, PHASE_PLACE, REACH_MAX } from '../data/expedition.mjs';
import { HOW_SLAB } from '../data/hold.mjs';
import { PART_FROM } from '../data/day.mjs';
import { WAY_N, WAY_E, WAY_S, WAY_W } from '../data/walk.mjs';
import { game_set_lead } from '../state/lead.mjs';
import { named_fill_start } from '../state/named.mjs';

const REPLAYS = ['expedition-s1-c196-map', 'acts-s1-c196-random-a', 'acts-s1-c196-random-b', 'acts-s1-c196-random-c', 'acts-s1-c196-random-d'];
const KEYS = { up: KEY_UP, down: KEY_DOWN, left: KEY_LEFT, right: KEY_RIGHT, call: KEY_CALL, confirm: KEY_CONFIRM };
const WORD_WAY = { north: WAY_N, east: WAY_E, south: WAY_S, west: WAY_W };
const PIN = PART_FROM[1] + 1;
// Presses (1 based) of the map replay where the reference's lead is made by a warm stone, which the rewrite does not hold (as in parity/check-core-3.mjs).
const WARM_STONE = { 'expedition-s1-c196-map': [5] };

// Plays a replay on the rewrite's core; `at(i, s, g, w)` is called after each press that ends in a place.
function play(name, at) {
  const doc = json(new URL('../../parity/replays/' + name + '.json', import.meta.url).pathname);
  const w = start_world(doc.chain);
  const g = start_game(doc);
  expedition_start(g, w);
  game_set_cursor(g, doc.start);
  g.spent = PIN;
  if (realm_start_index(w.realm, doc.start) >= 0) expedition_press(g, w, keys_action(KEY_CONFIRM));
  else { game_set_out(g, doc.start, 3); game_set_cell(g, doc.start, g.slot); game_set_phase(g, 1); map_reveal_square(g, doc.start, 1); game_map_been(g, doc.start); }
  doc.steps.forEach((s, i) => {
    g.spent = s.pre === undefined ? PIN : s.pre;
    for (const p of s.inject || []) podw_put(game_place(g, p.cell).pod, p.x, p.y, w.lv[p.cell].ground, HOW_SLAB);
    expedition_press(g, w, keys_action(KEYS[s.key]));
    if (g.phase === PHASE_PLACE) at(i, s, g, w);
  });
  return doc;
}

test('replay: after each Call the lead is the way of the reference\'s "Turn <way>" word, in the map replay and the four acts replays', () => {
  let said = 0;
  for (const name of REPLAYS) {
    play(name, (i, s, g, w) => {
      const m = /^Turn (north|east|south|west)$/.exec(s.ok || '');
      if (m === null || (WARM_STONE[name] || []).includes(i + 1)) return;
      assert.equal(idle_lead(g, w, w.lv[g.slot]), WORD_WAY[m[1]], `${name} press ${i + 1}: ${s.ok}`);
      said += 1;
    });
  }
  assert.ok(said >= 100, 'the replays say a Turn word at least a hundred times, said ' + said);
});

test('replay: where the reference says nothing is to be turned toward ("Keep still", "Way back"), the lead of a place never asked for is still the one the Call made, or none', () => {
  play('expedition-s1-c196-map', (i, s, g, w) => {
    if (i === 3) assert.equal(idle_lead(g, w, w.lv[g.slot]), 0, 'before any Call here the lead is none, the way back is the reference\'s word');
  });
});

test('replay: the lead is kept for the place and the Call while he walks (the reference\'s "Turn north" holds from the Call at 196 to the edge)', () => {
  const seen = [];
  play('expedition-s1-c196-map', (i, s, g, w) => {
    if (i >= 6 && i <= 29) seen.push(idle_lead(g, w, w.lv[g.slot]));
  });
  assert.equal(seen.length, 24);
  assert.ok(seen.every((v) => v === WAY_N), 'the lead stays north across presses 7 to 30');
});

// ---- made-up places

const blocked = Uint8Array.from([0, 1]);
function place_of(w, h, openings) {
  const p = place_hand(w, h);
  p.clear.fill(1);
  p.comp.fill(1);
  p.comp_side.fill(1);
  for (const o of openings || []) place_hand_open(p, o.side, o.from, o.to);
  return p;
}
const place = (w, h, openings) => level_make(place_of(w, h, openings), blocked);

// A realm set out from cell 100 with a reach of the cells 99..101 and 100 +- MAP_W.
function realm_made(reach) {
  const r = {
    land: new Uint8Array(MAP_CELLS), pass: new Uint8Array(MAP_CELLS).fill(1), island: new Uint8Array(MAP_CELLS), water: new Uint8Array(MAP_CELLS), blocks: new Uint8Array(MAP_CELLS * 16), fade: new Uint8Array(48),
    range: 3, start_n: 1, start_cell: Int16Array.from([100, -1, -1, -1, -1, -1, -1, -1]), reach: new Int16Array(8 * REACH_MAX).fill(-1), reach_n: new Uint8Array(8), named: new Int16Array(64).fill(-1), named_n: new Uint8Array(8),
  };
  reach.forEach((c, k) => { r.reach[k] = c; });
  r.reach_n[0] = reach.length;
  return r;
}

// The game in the place of cell `cell` after `calls` Calls, set out from 100, having been in the cells of `been`.
function game_in(cell, calls, been, w) {
  const g = game_new();
  game_set_out(g, 100, 3);
  named_fill_start(g, w.realm);
  game_set_cell(g, cell, cell);
  game_set_phase(g, PHASE_PLACE);
  for (const c of been) game_map_been(g, c);
  for (let i = 0; i < calls; i++) game_count_call(g);
  return g;
}

const OPEN_N = { side: PLACE_SIDE_N, from: 4, to: 8 };
const OPEN_E = { side: PLACE_SIDE_E, from: 4, to: 8 };
const OPEN_W = { side: PLACE_SIDE_W, from: 2, to: 6 };
const OPEN_S = { side: PLACE_SIDE_S, from: 4, to: 8 };

test('no places to walk to (w null), no start, or no Call yet in the place: no lead', () => {
  const w = world_new(realm_made([100, 101]));
  world_add(w, 100, place(12, 12, [OPEN_E]));
  world_add(w, 101, place(12, 12, []));
  const g = game_in(100, 1, [100], w);
  assert.equal(idle_lead(g, null, w.lv[100]), 0);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_E);              // the control: one opening east, to a cell of the reach not walked yet
  assert.equal(idle_lead(game_in(100, 0, [100], w), w, w.lv[100]), 0);   // no Call here
  const nostart = game_in(100, 1, [100], w);
  nostart.start_cell = -1;
  assert.equal(idle_lead(nostart, w, w.lv[100]), 0);
});

test('an expedition from a start the realm does not list leads to a place of the spread of its reach not walked yet', () => {
  const r = realm_made([]);
  r.start_n = 0;
  const w = world_new(r);
  world_add(w, 100, place(12, 12, [OPEN_E]));
  world_add(w, 101, place(12, 12, []));
  const g = game_in(100, 1, [100], w);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_E);
});

test('the lead toward the nearest side that leads on to a cell of the reach not walked yet; a side that leads off the reach or to a cell walked already is not one', () => {
  const w = world_new(realm_made([100, 101, 100 + MAP_W]));
  world_add(w, 100, place(12, 12, [OPEN_N, OPEN_E, OPEN_S]));
  world_add(w, 101, place(12, 12, []));
  const g = game_in(100, 1, [100], w);
  game_set_pos(g, 10, 6);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_E);              // north leads off the reach (cell 100 - MAP_W is not in it), south and east do: east is nearer from 10,6
  const h = game_in(100, 1, [100, 101], w);
  game_set_pos(h, 10, 6);
  assert.equal(idle_lead(h, w, w.lv[100]), WAY_S);              // east's cell has been walked: only south is left
  const k = game_in(100, 1, [100, 101, 100 + MAP_W], w);
  assert.equal(idle_lead(k, w, w.lv[100]), 0);                  // every cell of the reach walked: nothing to lead to
});

test('an opening on the map\'s edge, off the map, leads nowhere', () => {
  const w = world_new(realm_made([0, 1]));
  w.realm.start_cell[0] = 0;
  world_add(w, 0, place(12, 12, [OPEN_N, OPEN_W]));
  const g = game_in(0, 1, [0], w);
  game_set_out(g, 0, 3);
  assert.equal(idle_lead(g, w, w.lv[0]), 0);
});

test('the nearest opening wins by how far along its side his tile is plus twice how far he is from it; the first of the nearest wins a tie', () => {
  const w = world_new(realm_made([100, 99, 101]));
  world_add(w, 100, place(12, 12, [OPEN_W, OPEN_E]));
  const g = game_in(100, 1, [100], w);
  game_set_pos(g, 6, 4);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_W);              // x 6 is nearer the west (6) than the east (12 - 6): equal, the first (west) wins the tie
  const h = game_in(100, 1, [100], w);
  game_set_pos(h, 8, 4);
  assert.equal(idle_lead(h, w, w.lv[100]), WAY_E);
  const k = game_in(100, 1, [100], w);
  game_set_pos(k, 3, 4);
  assert.equal(idle_lead(k, w, w.lv[100]), WAY_W);
});

test('a thing to take in a place of the reach already walked in leads toward it, over a way out', () => {
  const w = world_new(realm_made([100, 101, 99]));
  world_add(w, 100, place(12, 12, [OPEN_W]));
  const there = place(12, 12, []);
  there.veilable.fill(0);
  world_add(w, 101, there);
  const g = game_in(100, 1, [100, 101], w);
  podw_put(game_place(g, 101).pod, 5, 5, 0, HOW_SLAB);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_E);              // the pod next door east; the way out is west
});

test('a thing to take under the veil, or with no ground to reach it, in a walked place leads nowhere', () => {
  const w = world_new(realm_made([100, 101, 99]));
  world_add(w, 100, place(12, 12, [OPEN_W]));
  const there = place(12, 12, []);
  there.veilable.fill(1);                                       // under the veil
  world_add(w, 101, there);
  const g = game_in(100, 1, [100, 101], w);
  podw_put(game_place(g, 101).pod, 5, 5, 0, HOW_SLAB);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_W);              // the way out, not the hidden pod
  there.veilable.fill(0);
  there.grid.reach.fill(0);                                     // no ground to reach it
  const h = game_in(100, 1, [100, 101], w);
  podw_put(game_place(h, 101).pod, 5, 5, 0, HOW_SLAB);
  assert.equal(idle_lead(h, w, w.lv[100]), WAY_W);
});

test('a thing to take in a place not walked in this reach is no lead; the nearest of two leads, the first of the reach\'s order on a tie', () => {
  const w = world_new(realm_made([100, 101, 99, 100 + MAP_W]));
  world_add(w, 100, place(12, 12, []));
  for (const c of [101, 99, 100 + MAP_W]) {
    const p = place(12, 12, []);
    p.veilable.fill(0);
    world_add(w, c, p);
  }
  const g = game_in(100, 1, [100, 101], w);                        // 99 and 100 + MAP_W not walked in
  podw_put(game_place(g, 99).pod, 5, 5, 0, HOW_SLAB);
  podw_put(game_place(g, 100 + MAP_W).pod, 5, 5, 0, HOW_SLAB);
  assert.equal(idle_lead(g, w, w.lv[100]), 0);                  // none walked in has one
  game_map_been(g, 99);
  game_map_been(g, 100 + MAP_W);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_W);              // 99 comes before 100 + MAP_W in the reach's order and is as near: the first wins
});

test('a thing to take in sight in this very place leaves no lead: the check button has it to act on', () => {
  const w = world_new(realm_made([100, 101]));
  const here = place(12, 12, [OPEN_E]);
  here.veilable.fill(0);
  world_add(w, 100, here);
  world_add(w, 101, place(12, 12, []));
  const g = game_in(100, 1, [100], w);
  assert.equal(idle_lead(g, w, here), WAY_E);
  podw_put(game_place(g, 100).pod, 3, 3, 0, HOW_SLAB);
  assert.equal(idle_lead(g, w, here), 0);
});

test('the lead is kept for the place, the Call and the pods lying and carried: it points where it did when it was made', () => {
  const w = world_new(realm_made([100, 101, 99]));
  world_add(w, 100, place(12, 12, [OPEN_W, OPEN_E]));
  const g = game_in(100, 1, [100], w);
  game_set_pos(g, 2, 4);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_W);
  game_set_pos(g, 10, 4);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_W);              // kept: nearer east now, still west
  game_count_call(g);                                           // another Call: made again from where he stands
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_E);
  game_set_pos(g, 2, 4);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_E);
  g.hold.pod_n = 1;                                             // a pod taken into the case: made again
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_W);
});

test('the lead is made again when the cell he stands in is not the one it was kept for', () => {
  const w = world_new(realm_made([100, 101, 99]));
  world_add(w, 100, place(12, 12, [OPEN_W]));
  world_add(w, 101, place(12, 12, [OPEN_N]));
  const g = game_in(100, 1, [100], w);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_W);
  game_set_lead(g, { cell: 101, calls: g.calls, pods: 0, held: 0, way: WAY_S });                  // a lead kept for another cell
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_W);
  assert.equal(g.lead_cell, 100);
});

test('a lead of none is never kept: asked again after a place with a way out is entered it is made afresh', () => {
  const w = world_new(realm_made([100, 101]));
  const p = place_of(12, 12, []);
  world_add(w, 100, level_make(p, blocked));
  const g = game_in(100, 1, [100], w);
  assert.equal(idle_lead(g, w, w.lv[100]), 0);
  place_hand_open(p, OPEN_E.side, OPEN_E.from, OPEN_E.to);
  w.lv[100] = level_make(p, blocked);
  assert.equal(idle_lead(g, w, w.lv[100]), WAY_E);
});
