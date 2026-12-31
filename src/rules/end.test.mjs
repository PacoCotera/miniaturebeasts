// Unit tests of the end of an expedition: where it may be ended, what it does with the hold, the tally's count-up, the way back said, and the crate sealed into the Bay. Run: node --test src/rules/end.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { end_far, end_run } from './end.mjs';
import { dock_set_probe, dock_set_out, dock_set_exp_shield } from '../state/dock.mjs';
import { strike_dark_set } from '../state/strike.mjs';
import { game_new, game_set_out, game_set_cell, game_set_phase, game_set_entered, game_set_exp_in } from '../state/game.mjs';
import { hold_set_mat, hold_pod_put_her, hold_sample_put } from '../state/hold.mjs';
import { bay_seal } from '../state/bay.mjs';
import { cassette_take, cassette_home, cassette_dock_rows } from '../state/cassette.mjs';
import { CASSETTE_CARRIED, CASSETTE_SEALED, CASSETTE_HOME } from '../data/cassette.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { PHASE_MAP, PHASE_PLACE, MAP_W, MAP_CELLS } from '../data/expedition.mjs';
import { ITEM_TUFT, GROUND_ROCK, HOW_SLAB } from '../data/hold.mjs';
import { her_seen_put, her_fruit_put } from '../state/her.mjs';
import {
  PHASE_SEALED, END_NOTHING, END_EMPTY, END_FULL, END_NIGHT, END_SEAL, END_BREAK, REP_WAITED, REP_SEALED, REP_KEPT, REP_EMPTY, REP_BREAK, REP_BREAK_WAITED,
} from '../data/end.mjs';
import { WAY_N, WAY_E, WAY_S, WAY_W, WAY_NW, WAY_SE } from '../data/walk.mjs';
import { MSG_END_FAR } from '../data/codes.mjs';
import { place_hand } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { end_can_send, end_branch, end_seals, end_tally, end_tally_shown } from '../state/hold.mjs';
import { NO_LOIKA, HOW_NIGHT } from '../data/night.mjs';

// A world of one place standing in realm cell 100, and a game set out from cell 100.
function started() {
  const p = place_hand(2, 2);
  p.ground = GROUND_ROCK;
  const land = { pass: new Uint8Array(MAP_CELLS), water: new Uint8Array(MAP_CELLS), island: new Uint8Array(MAP_CELLS) };
  const w = world_new({ ...land, start_n: 0, start_cell: new Int16Array(8), reach: new Int16Array(200), reach_n: new Uint8Array(8) });
  world_add(w, 100, level_make(p, Uint8Array.from([0, 1])));
  const g = game_new();
  game_set_out(g, 100, 2);
  game_set_cell(g, 100, 100);
  game_set_phase(g, PHASE_PLACE);
  return { g, w };
}

test('End works only where the expedition was set out from', () => {
  const { g } = started();
  assert.equal(end_can_send(g), 1);
  game_set_cell(g, 101, -1);
  assert.equal(end_can_send(g), 0);
  game_set_cell(g, 100, 100);
  game_set_phase(g, PHASE_MAP);
  assert.equal(end_can_send(g), 1);
});

test('an End that does not break leaves the Station the plates the expedition has now', () => {
  const a = started();
  dock_set_out(a.g.dock, 4, 4);
  dock_set_exp_shield(a.g.dock, 2);
  end_run(a.g, a.w);
  assert.equal(a.g.dock.shield, 2);
  assert.equal(a.g.dock.broken, 0);
});

test('an End lets go of the bush the fruit line was held to', () => {
  const a = started();
  her_fruit_put(a.g.her, 5 * MAP_W + 5, 2);
  end_run(a.g, a.w);
  assert.deepEqual([a.g.her.fruit_cell, a.g.her.fruit_bush], [-1, -1]);
});

test('the branch follows what was explored, what is held and how full the Bay is', () => {
  const { g } = started();
  assert.equal(end_branch(g), END_NOTHING);
  game_set_exp_in(g, 100);
  assert.equal(end_branch(g), END_EMPTY);
  hold_set_mat(g.hold, 0, 1);
  assert.equal(end_branch(g), END_SEAL);
  hold_pod_put_her(g.hold, 0, { ground: GROUND_ROCK, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  g.hold.pod_loika[0] = 5;
  assert.equal(end_branch(g), END_NIGHT);
  for (let i = 0; i < 3; i++) bay_seal(g.bay, g.hold, g.trip, { num: i + 1, day_end: 0, explored: 0, of: 0 });
  assert.equal(end_branch(g), END_FULL);
});

test('the tally counts pods, finds and pages, each in its own stretch of the two seconds', () => {
  const { g } = started();
  hold_pod_put_her(g.hold, 0, { ground: GROUND_ROCK, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  hold_sample_put(g.hold, ITEM_TUFT, 0, 0);
  hold_sample_put(g.hold, ITEM_TUFT, 0, 0);
  const tot = new Int16Array(3);
  end_tally(g, tot);
  assert.deepEqual(Array.from(tot), [1, 2, 0]);
  const shown = new Int16Array(3);
  end_tally_shown(tot, 0, shown);
  assert.deepEqual(Array.from(shown), [0, 0, 0]);
  end_tally_shown(tot, 300, shown);
  assert.deepEqual(Array.from(shown), [1, 0, 0]);
  end_tally_shown(tot, 900, shown);
  assert.deepEqual(Array.from(shown), [1, 1, 0]);
  end_tally_shown(tot, 2000, shown);
  assert.deepEqual(Array.from(shown), [1, 2, 0]);
});

test('away from the start the message says the way, by the reference\'s dirWord, and on the map the cells', () => {
  const { g } = started();
  const way = (cell) => { game_set_cell(g, cell, -1); end_far(g); return g.msg_kind === MSG_END_FAR ? g.msg_a : -1; };
  assert.equal(way(100 + MAP_W), WAY_N);       // the start lies north of a cell below it
  assert.equal(way(100 - MAP_W), WAY_S);
  assert.equal(way(101), WAY_W);
  assert.equal(way(99), WAY_E);
  assert.equal(way(100 + MAP_W + 1), WAY_NW);
  assert.equal(way(100 - MAP_W - 1), WAY_SE);
  game_set_phase(g, PHASE_MAP);
  game_set_cell(g, 100 + 2 * MAP_W + 1, -1);
  end_far(g);
  assert.deepEqual([g.msg_a, g.msg_b], [0, 3]);
});


test('End seals the hold into a crate and empties it; nothing explored seals nothing; a full Bay keeps the finds', () => {
  const { g, w } = started();
  hold_set_mat(g.hold, 1, 4);
  assert.equal(end_run(g, w), END_NOTHING);
  assert.equal(g.phase, PHASE_SEALED);
  assert.equal(g.report.kind, REP_WAITED);
  assert.equal(g.bay.count, 0);
  assert.equal(g.hold.mat[1], 4);
  assert.equal(g.exp_n, 1);

  const b = started();
  game_set_exp_in(b.g, 100);
  assert.equal(end_run(b.g, b.w), END_EMPTY);
  assert.equal(b.g.report.kind, REP_EMPTY);
  assert.equal(b.g.report.pods, 0);
  assert.equal(b.g.exp_n, 2);

  const c = started();
  game_set_exp_in(c.g, 100);
  hold_set_mat(c.g.hold, 1, 4);
  hold_pod_put_her(c.g.hold, 0, { ground: GROUND_ROCK, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  end_run(c.g, c.w);
  assert.equal(c.g.report.kind, REP_SEALED);
  assert.equal(c.g.report.sealed, 0);
  assert.equal(c.g.report.pods, 1);
  assert.equal(c.g.bay.count, 1);
  assert.equal(c.g.bay.mat[1], 4);
  assert.equal(c.g.report.data, c.g.bay.mat[1]);   // the card's '+N Data' is the Data the crate carries
  assert.equal(c.g.bay.pod_n[0], 1);
  assert.equal(c.g.hold.pod_n, 0);
  assert.equal(c.g.hold.mat[1], 0);

  const d = started();
  game_set_exp_in(d.g, 100);
  for (let i = 0; i < 3; i++) bay_seal(d.g.bay, d.g.hold, d.g.trip, { num: i + 1, day_end: 0, explored: 0, of: 0 });
  hold_set_mat(d.g.hold, 0, 2);
  end_run(d.g, d.w);
  assert.equal(d.g.report.kind, REP_KEPT);
  assert.equal(d.g.bay.count, 3);
  assert.equal(d.g.hold.mat[0], 2);
});

test('a sleeper\'s pod that goes home in the crate takes her last sighting with it; one that stays does not', () => {
  const { g, w } = started();
  game_set_exp_in(g, 100);
  hold_pod_put_her(g.hold, 0, { ground: GROUND_ROCK, how: HOW_NIGHT, day: 1, loika: 6, bx: 0, by: 0 });
  her_seen_put(g.her, 6, 100, 3, 0);
  her_seen_put(g.her, 7, 100, 3, 0);
  end_run(g, w);
  assert.equal(g.night.home[6], g.exp_n - 1);   // the expedition she went home in (the end has counted it up)
  assert.deepEqual([g.her.seen_cell[6], g.her.seen_turn[6]], [-1, 0]);
  assert.deepEqual([g.her.seen_cell[7], g.her.seen_turn[7]], [100, 3]);
});

test('the places of the end are this expedition\'s; the end keeps them as the last expedition\'s, a waited end does not (the reference\'s ex.entered, S.lastEntered :3919)', () => {
  const a = started();
  game_set_entered(a.g, 100);   // entered on an earlier expedition, not on this one
  a.g.place[100].last_in = 1;   // and that one's end left it as its last place
  assert.equal(end_run(a.g, a.w), END_NOTHING);
  assert.equal(a.g.report.places, 0);
  assert.equal(a.g.report.tier, 0, 'the tier is of this expedition\'s places');
  assert.equal(a.g.place[100].last_in, 1, 'a waited end leaves the last expedition as it was');

  const b = started();
  game_set_entered(b.g, 100);
  game_set_exp_in(b.g, 100);
  end_run(b.g, b.w);
  assert.equal(b.g.report.places, 1);
  assert.ok(b.g.report.tier > 0, 'the control: a rock place is above tier 0');
  assert.equal(b.g.place[100].last_in, 1);
});

test('a dark Probe\'s End is the break: nothing sealed, the hold emptied (samples too), the plates 0, the card kind by what was explored', () => {
  const a = started();
  game_set_exp_in(a.g, 100);
  hold_sample_put(a.g.hold, ITEM_TUFT, 0, 0);
  dock_set_probe(a.g.dock, 0, 1, 3);
  strike_dark_set(a.g.strike, 1);
  assert.equal(end_branch(a.g), END_BREAK);
  assert.equal(end_seals(a.g), 0);
  end_run(a.g, a.w);
  assert.equal(a.g.report.kind, REP_BREAK);
  assert.equal(a.g.bay.count, 0);
  assert.equal(a.g.hold.sample_n, 0);
  assert.equal(a.g.dock.shield, 0);
  assert.equal(a.g.dock.broken, 1);
  assert.equal(a.g.phase, PHASE_SEALED);
  const b = started();   // nothing explored: the same card, the world does not turn
  strike_dark_set(b.g.strike, 1);
  hold_set_mat(b.g.hold, 0, 2);
  end_run(b.g, b.w);
  assert.equal(b.g.report.kind, REP_BREAK_WAITED);
  assert.equal(b.g.hold.mat[0], 0);
});

test('an expedition counts its days from the day it set out on, and an End at once is waited on every expedition', () => {
  const a = started();
  a.g.days = 3;                                   // three nights since the game began; this expedition sets out on the fourth day
  game_set_out(a.g, 100, 2);
  game_set_exp_in(a.g, 100);
  a.g.days += 1;                                  // one night out
  end_run(a.g, a.w);
  assert.equal(a.g.report.days, 2);

  const b = started();
  b.g.days = 5;
  game_set_out(b.g, 100, 2);
  hold_set_mat(b.g.hold, 1, 4);
  end_run(b.g, b.w);                              // no place walked, no night passed: waited, no number used
  assert.equal(b.g.report.kind, REP_WAITED);
  assert.equal(b.g.report.days, 1);
  assert.equal(b.g.exp_n, 1);
});

test('an expedition whose set-out day is not known says so, and waits on the day it was loaded', () => {
  const a = started();
  a.g.days = 4;
  a.g.out_day = -1;
  a.g.load_day = 4;
  hold_set_mat(a.g.hold, 1, 4);
  end_run(a.g, a.w);
  assert.equal(a.g.report.kind, REP_WAITED);

  const b = started();
  b.g.days = 5;
  b.g.out_day = -1;
  b.g.load_day = 4;                               // a night passed since the load
  game_set_exp_in(b.g, 100);
  end_run(b.g, b.w);
  assert.equal(b.g.report.days, 0);
});

test('two expeditions of one night each send home the same days in their trip records', () => {
  const { g, w } = started();
  for (let n = 0; n < 2; n++) {
    game_set_out(g, 100, 2);
    game_set_cell(g, 100, 100);
    game_set_phase(g, PHASE_PLACE);
    game_set_exp_in(g, 100);
    g.days += 1;
    end_run(g, w);
  }
  assert.deepEqual([g.dock.trip_n, g.dock.trip_days[0], g.dock.trip_days[1]], [2, 2, 2]);
});

test('a walk that brings only a cassette home seals a crate with it: the card is not an empty crate, the satchel is empty, the dock takes it home', () => {
  const { g, w } = started();
  game_set_exp_in(g, 100);
  g.cassette.count = 8;
  cassette_take(g.cassette, 1);
  cassette_take(g.cassette, 6);
  assert.equal(end_branch(g), END_SEAL);
  assert.equal(end_run(g, w), END_SEAL);
  assert.equal(g.report.kind, REP_SEALED);
  assert.deepEqual([g.report.sealed, g.report.pods, g.report.cass, g.bay.count, g.bay.cass_n[0]], [0, 0, 2, 1, 2]);
  assert.deepEqual([g.bay.cass[0], g.bay.cass[1]], [1, 6]);
  assert.equal(g.cassette.state[1], CASSETTE_SEALED);   // out of the satchel
  assert.equal(cassette_dock_rows(g.cassette, 7).length, 2);   // the Station is still told of them
  cassette_home(g.cassette);
  assert.deepEqual([g.cassette.state[1], g.cassette.state[6]], [CASSETTE_HOME, CASSETTE_HOME]);
});

test('a walk with nothing in the hold and no cassette is still an empty crate; a break leaves the cassette in the satchel', () => {
  const a = started();
  game_set_exp_in(a.g, 100);
  assert.equal(end_run(a.g, a.w), END_EMPTY);
  assert.equal(a.g.report.cass, 0);
  const b = started();
  game_set_exp_in(b.g, 100);
  b.g.cassette.count = 2;
  cassette_take(b.g.cassette, 0);
  strike_dark_set(b.g.strike, 1);
  assert.equal(end_run(b.g, b.w), END_BREAK);
  assert.equal(b.g.bay.count, 0);
  assert.equal(b.g.cassette.state[0], CASSETTE_CARRIED);
});
