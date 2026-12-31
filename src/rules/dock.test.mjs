// Unit tests of the dock's rules (step 9b): the freeze, what is said at a dock, and what the Station's words do, each applied once by its number. They need no Station: dock_in is made by hand, the way the adapter
// will make it. Run: node --test src/rules/dock.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dock_on_exp, dock_frozen, dock_refuses, dock_seat, dock_lift, dock_expedition_out, dock_offer, dock_carries, dock_trip_note, dock_take,
} from './dock.mjs';
import { dock_trip_names, dock_trip_kinds } from './signs-marks.mjs';
import { press_action } from './press.mjs';
import { expedition_press } from './expedition.mjs';
import { game_new, game_set_phase, game_set_msg } from '../state/game.mjs';
import { dock_out_new, dock_in_new, dock_set_probe, dock_mibi_add, dock_mibi_set, dock_carry_add, dock_set_lead, dock_trips_handed } from '../state/dock.mjs';
import { bay_seal, trip_habit_add, trip_lm_add, trip_walk_clear } from '../state/bay.mjs';
import { hold_pod_put_her, hold_pod_set_id, hold_set_mat } from '../state/hold.mjs';
import { once_has } from '../state/once.mjs';
import { ONCE_BEYOND } from '../data/once.mjs';
import { PHASE_START, PHASE_MAP, PHASE_PLACE } from '../data/expedition.mjs';
import { PHASE_SEALED } from '../data/end.mjs';
import {
  ACT_UP, ACT_CALL, ACT_CONFIRM, ACT_WAIT, ACT_CASE, EV_DOCKED, EV_LIFTED, EV_CRATES_TAKEN, EV_PROBE_MENDED, EV_TIER_UP, EV_MIBI_HOME, EV_CARRY_TOOK, EV_CARRY_LEFT,
  EV_CARRY_REFUSED, MSG_DOCKED, MSG_NONE,
  MSG_CALL_FRUIT } from '../data/codes.mjs';
import { REQ_ADD, REQ_HOME, REFUSE_FULL, REFUSE_CARRIED, REFUSE_RELEASED, REFUSE_UNKNOWN, TRIP_MAX, NAME_MAX, DOCK_SAY_FIRST, DOCK_SAY_AGAIN, DOCK_SAY_START, TIER_SHIELD } from '../data/dock.mjs';
import { IDK_SLAB, HOW_SLAB, MAT_E } from '../data/hold.mjs';
import { NO_LOIKA } from '../data/night.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

const ROW = NAME_MAX + 1;

function events(g) {
  const out = [];
  for (let i = 0; i < g.ev_count; i++) out.push([g.ev_kind[i], g.ev_a[i], g.ev_b[i]]);
  return out;
}

// A game with `n` crates sealed: crate k is expedition k + 1, with k + 1 pods and some Energy.
function with_crates(n) {
  const g = game_new();
  for (let k = 0; k < n; k++) {
    for (let p = 0; p <= k; p++) {
      hold_pod_put_her(g.hold, g.hold.pod_n, { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
      hold_pod_set_id(g.hold, g.hold.pod_n - 1, {
        sp: LOIKA_KIND, idk: IDK_SLAB, ida: 40 + k, idb: p, cell: 40 + k, name: 0, gs: 1000 + k * 10 + p,
      });
    }
    hold_set_mat(g.hold, MAT_E, 3 + k);
    bay_seal(g.bay, g.hold, g.trip, { num: k + 1, day_end: 0, explored: 2, of: 5 });
    g.hold.pod_n = 0;
    hold_set_mat(g.hold, MAT_E, 0);
  }
  return g;
}

function put_name(inn, at, text) {
  for (let k = 0; k < text.length; k++) inn.mibi_name[at * ROW + k] = text.charCodeAt(k);
}

// One mibi row of the Station's words.
function mibi_row(inn, id, name, released, bonded) {
  const at = inn.mibi_n;
  inn.mibi_id[at] = id;
  inn.mibi_sp[at] = 0;
  inn.mibi_born[at] = 5;
  inn.mibi_grow_at[at] = 7000;
  inn.mibi_since[at] = 6000;
  inn.mibi_vigour[at] = 0;
  inn.mibi_released[at] = released;
  inn.mibi_bonded[at] = bonded;
  inn.mibi_from[at] = 3;
  put_name(inn, at, name);
  inn.mibi_n += 1;
}

function req(inn, seq, op, id) {
  inn.req_seq[inn.req_n] = seq;
  inn.req_op[inn.req_n] = op;
  inn.req_id[inn.req_n] = id;
  inn.req_n += 1;
}

function name_of(d, at) {
  let s = '';
  for (let k = 0; k < NAME_MAX && d.mibi_name[at * ROW + k] !== 0; k++) s += String.fromCharCode(d.mibi_name[at * ROW + k]);
  return s;
}

// A game with mibis 1 to `n` at home.
function with_mibis(n) {
  const g = game_new();
  const inn = dock_in_new();
  for (let i = 1; i <= n; i++) mibi_row(inn, i, 'M' + i, 0, 0);
  inn.docked = 1;
  inn.dock_n = 1;
  dock_take(g, inn);
  return g;
}

test('docked in the middle of an expedition the field is frozen: a field press says why, spends nothing, and the second says it short', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_msg(g, MSG_CALL_FRUIT, 2, 0);
  assert.equal(dock_seat(g), 1);
  assert.deepEqual(events(g), [[EV_DOCKED, 1, 0]]);
  assert.equal(dock_frozen(g), 1);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_CALL_FRUIT, 2], 'the Dock press leaves the box as it was');
  assert.equal(dock_seat(g), 0);
  press_action(g, null, ACT_UP);
  assert.equal(g.presses, 0);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_DOCKED, DOCK_SAY_FIRST], 'the first field press after it says why');
  press_action(g, null, ACT_UP);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_DOCKED, DOCK_SAY_AGAIN], 'the second is the short line');
  press_action(g, null, ACT_CALL);
  press_action(g, null, ACT_WAIT);
  assert.equal(g.presses, 0, "the menu's Wait row is refused as the field is");
  assert.deepEqual([g.msg_kind, g.msg_a, g.presses], [MSG_DOCKED, DOCK_SAY_AGAIN, 0]);
  assert.equal(dock_lift(g), 1);
  assert.deepEqual(events(g), [[EV_LIFTED, 0, 0]]);
  assert.equal(g.msg_kind, MSG_NONE, 'the dock box goes at the lift');
  assert.equal(dock_frozen(g), 0);
  assert.equal(dock_lift(g), 0);
  dock_seat(g);
  press_action(g, null, ACT_UP);
  assert.equal(g.msg_a, DOCK_SAY_FIRST, 'a lift starts the first line again');
});

test('docked and lifted at once, the box says what it said before docking', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  game_set_msg(g, MSG_CALL_FRUIT, 2, 0);
  dock_seat(g);
  dock_lift(g);
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_CALL_FRUIT, 2]);
});

test('docked mid-expedition and lifted again, the field is as it was: same place, nothing spent, no box, the clock not touched', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  const before = [g.cell, g.x, g.y, g.phase, g.presses, g.days, g.spent, g.msg_kind];
  dock_seat(g);
  assert.equal(dock_frozen(g), 1);
  dock_lift(g);
  assert.deepEqual([g.cell, g.x, g.y, g.phase, g.presses, g.days, g.spent, g.msg_kind], before);
  assert.equal(dock_frozen(g), 0);
});

test('docked with no expedition out, the Dock press says nothing; the offer tells the Station whether one is out', () => {
  const g = game_new();
  game_set_phase(g, PHASE_START);
  dock_seat(g);
  assert.equal(g.msg_kind, MSG_NONE);
  const out = dock_out_new();
  dock_offer(g, out);
  assert.equal(out.exp_out, 0);
  game_set_phase(g, PHASE_PLACE);
  dock_offer(g, out);
  assert.equal(out.exp_out, 1);
  assert.equal(dock_carries(g), 0);
  g.hold.sample_n = 1;   // a keepsake alone in the hold stays in it (the plate says the finds stay)
  dock_offer(g, out);
  assert.equal(out.hold_keepsakes, 1);
  assert.equal(dock_carries(g), 1);
});

test('the reach view is frozen too, a view is not, and nothing is frozen on the start map or the sealed screen', () => {
  const g = game_new();
  game_set_phase(g, PHASE_MAP);
  dock_seat(g);
  assert.equal(dock_refuses(g, ACT_CONFIRM), 1);
  expedition_press(g, null, ACT_UP);
  assert.equal(g.presses, 0);
  assert.equal(g.msg_kind, MSG_DOCKED);
  assert.equal(dock_refuses(g, ACT_CASE), 0, 'the Case still opens');
  game_set_phase(g, PHASE_SEALED);
  assert.equal(dock_frozen(g), 0);
  assert.equal(dock_refuses(g, ACT_CONFIRM), 0);
  game_set_phase(g, PHASE_START);
  assert.equal(dock_on_exp(g), 0);
  assert.equal(dock_refuses(g, ACT_UP), 0, 'the cursor of the start map moves');
  assert.equal(dock_refuses(g, ACT_CONFIRM), 1, 'but an expedition does not set out docked');
  assert.deepEqual([g.msg_kind, g.msg_a], [MSG_DOCKED, DOCK_SAY_START]);
});

test('an undocked game is never refused', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  for (const a of [ACT_UP, ACT_CALL, ACT_CONFIRM]) assert.equal(dock_refuses(g, a), 0);
  assert.equal(g.msg_kind, MSG_NONE);
});

test('the crates the Station took leave the Bay once; a record applied twice changes nothing the second time', () => {
  const g = with_crates(3);
  assert.equal(g.bay.count, 3);
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 1;
  inn.taken_n = 2;
  inn.taken_num.set([1, 3]);
  dock_take(g, inn);
  assert.equal(g.bay.count, 1);
  assert.equal(g.bay.num[0], 2, 'the crate that stayed is the second');
  assert.equal(g.bay.pod_n[0], 2);
  assert.equal(g.bay.pod_gs[0], 1010);
  assert.equal(g.bay.pod_n[1], 0, 'the vacated places are empty again');
  assert.deepEqual(events(g), [[EV_CRATES_TAKEN, 2, 1 + 3]]);
  assert.equal(once_has(g.once, ONCE_BEYOND), 1, 'the first pod to reach the Station is kept');
  dock_take(g, inn);
  assert.equal(g.bay.count, 1);
  assert.deepEqual(events(g), []);
});

test('a crate is told by its number and its end of the day: the second end of a day is another crate', () => {
  const g = with_crates(1);
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 1;
  inn.taken_n = 1;
  inn.taken_num[0] = 1;
  inn.taken_trip[0] = 1;
  dock_take(g, inn);
  assert.equal(g.bay.count, 1, 'expedition 1, second end, is not the crate in the Bay');
  inn.taken_trip[0] = 0;
  dock_take(g, inn);
  assert.equal(g.bay.count, 0);
});

test('the report keeps naming the crate it sealed: its place moves up when one before it left, and is none when it left', () => {
  const g = with_crates(3);
  g.report.sealed = 2;
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 1;
  inn.taken_n = 1;
  inn.taken_num[0] = 1;
  dock_take(g, inn);
  assert.equal(g.report.sealed, 1);
  inn.taken_num[0] = 3;
  dock_take(g, inn);
  assert.equal(g.report.sealed, -1);
});

test('the card keeps the pods of the crate the Station took: the dock does not change what it says', () => {
  const g = with_crates(2);
  g.report.sealed = 1;
  g.report.pods = g.bay.pod_n[1];
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 1;
  inn.taken_n = 1;
  inn.taken_num[0] = 2;
  dock_take(g, inn);
  assert.equal(g.report.sealed, -1);
  assert.equal(g.report.pods, 2);
});

test('a record older than the dock the Companion has taken, and not docked, changes only the crates', () => {
  const g = with_crates(2);
  g.dock.dock_seen = 5;
  const inn = dock_in_new();
  inn.dock_n = 4;
  inn.docked = 0;
  inn.taken_n = 1;
  inn.taken_num[0] = 1;
  mibi_row(inn, 9, 'Late', 0, 0);
  inn.known_n = 1;
  inn.known[0] = 3;
  inn.probe_seq = 1;
  inn.probe_tier = 2;
  inn.probe_shield = 4;
  req(inn, 1, REQ_ADD, 9);
  dock_take(g, inn);
  assert.equal(g.bay.count, 1);
  assert.deepEqual([g.dock.mibi_n, g.dock.known_n, g.dock.tier, g.dock.probe_seen, g.dock.carry_seen, g.dock.dock_seen], [0, 0, 1, 0, 0, 5]);
  inn.dock_n = 6;
  dock_take(g, inn);
  assert.deepEqual([g.dock.mibi_n, g.dock.known_n, g.dock.tier, g.dock.dock_seen], [1, 1, 2, 6]);
});

test('a mibi comes home once, takes its name and its bond, and one released before it was known is never made', () => {
  const g = game_new();
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 1;
  mibi_row(inn, 7, 'Pip', 0, 0);
  mibi_row(inn, 8, 'Gone', 1, 0);
  dock_take(g, inn);
  const d = g.dock;
  assert.equal(d.mibi_n, 1);
  assert.deepEqual([d.mibi_id[0], d.mibi_born[0], d.mibi_grow_at[0], d.mibi_since[0], d.mibi_from[0]], [7, 5, 7000, 6000, 3]);
  assert.equal(name_of(d, 0), 'Pip');
  assert.deepEqual(events(g), [[EV_MIBI_HOME, 7, 1]]);
  inn.mibi_bonded[0] = 1;
  put_name(inn, 0, 'Pipa');
  dock_take(g, inn);
  assert.equal(name_of(d, 0), 'Pipa');
  assert.equal(d.mibi_bonded[0], 1);
  assert.deepEqual(events(g), [], 'it came home once');
  inn.mibi_bonded[0] = 0;
  dock_take(g, inn);
  assert.equal(d.mibi_bonded[0], 1, 'a bond is for good');
});

test('the kinds the Station has identified are added once, in order', () => {
  const g = game_new();
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 1;
  inn.known_n = 2;
  inn.known.set([4, 1]);
  dock_take(g, inn);
  dock_take(g, inn);
  assert.deepEqual([g.dock.known_n, g.dock.known[0], g.dock.known[1]], [2, 4, 1]);
});

test('the Probe as the Station mended it, once by its number: tier and plates between expeditions', () => {
  const g = game_new();
  dock_expedition_out(g);
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 1;
  inn.probe_seq = 1;
  inn.probe_tier = 2;
  inn.probe_shield = 4;
  dock_take(g, inn);
  assert.deepEqual([g.dock.tier, g.dock.shield, g.dock.probe_seen], [2, 4, 1]);
  assert.deepEqual(events(g), [[EV_PROBE_MENDED, 4, 0], [EV_TIER_UP, 2, 0]]);
  dock_take(g, inn);
  assert.deepEqual(events(g), []);
  inn.probe_seq = 2;
  inn.probe_tier = 0;
  inn.probe_shield = 2;
  dock_take(g, inn);
  assert.deepEqual([g.dock.tier, g.dock.shield], [2, 2], 'no tier named keeps the tier; the plates are the Station\'s');
});

test('docked mid-expedition the Shield only rises, up to this expedition\'s own most, and a new tier waits for the next set-out', () => {
  const g = game_new();
  dock_expedition_out(g);   // tier 1: 3 plates
  g.dock.exp_shield = 1;
  game_set_phase(g, PHASE_PLACE);
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 1;
  inn.probe_seq = 1;
  inn.probe_tier = 2;
  inn.probe_shield = 4;
  dock_take(g, inn);
  assert.deepEqual([g.dock.exp_shield, g.dock.exp_smax, g.dock.shield, g.dock.tier], [3, 3, 3, 2]);
  assert.deepEqual(events(g), [[EV_PROBE_MENDED, 3, 0], [EV_TIER_UP, 2, 1]]);
  inn.probe_seq = 2;
  inn.probe_shield = 1;
  dock_take(g, inn);
  assert.equal(g.dock.exp_shield, 3, 'it never falls');
  game_set_phase(g, PHASE_START);
  dock_expedition_out(g);
  assert.deepEqual([g.dock.exp_smax, g.dock.exp_shield], [TIER_SHIELD[2], 3], 'the next expedition has the new tier\'s plates and the mended ones');
});

test('a set-out takes the Probe\'s plates: whole when the Station never said, else the ones it left, never past the tier\'s', () => {
  const g = game_new();
  dock_expedition_out(g);
  assert.deepEqual([g.dock.exp_shield, g.dock.exp_smax], [3, 3]);
  dock_set_probe(g.dock, 1, 1, 2);
  dock_expedition_out(g);
  assert.equal(g.dock.exp_shield, 2);
  dock_set_probe(g.dock, 2, 1, 9);
  dock_expedition_out(g);
  assert.equal(g.dock.exp_shield, 3);
});

test('the Station\'s carry requests: each once, in the order of their numbers, an add refused for its reason, a refusal kept', () => {
  const g = with_mibis(5);
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 2;
  mibi_row(inn, 1, 'M1', 0, 0);
  mibi_row(inn, 2, 'M2', 0, 0);
  mibi_row(inn, 3, 'M3', 0, 0);
  mibi_row(inn, 4, 'M4', 0, 0);
  mibi_row(inn, 5, 'M5', 1, 0);
  req(inn, 3, REQ_ADD, 3);
  req(inn, 1, REQ_ADD, 1);
  req(inn, 2, REQ_ADD, 2);
  req(inn, 4, REQ_ADD, 1);
  req(inn, 5, REQ_ADD, 4);
  req(inn, 6, REQ_ADD, 5);
  req(inn, 7, REQ_ADD, 99);
  dock_take(g, inn);
  const d = g.dock;
  assert.deepEqual(Array.from(d.carried.subarray(0, d.carried_n)), [1, 2, 3], 'taken in the order of the numbers, three at most');
  assert.equal(d.carry_seen, 7);
  assert.deepEqual(events(g).slice(0, 3), [[EV_CARRY_TOOK, 1, 0], [EV_CARRY_TOOK, 2, 0], [EV_CARRY_TOOK, 3, 0]]);
  assert.deepEqual(events(g).slice(3), [[EV_CARRY_REFUSED, 1, REFUSE_CARRIED], [EV_CARRY_REFUSED, 4, REFUSE_FULL], [EV_CARRY_REFUSED, 5, REFUSE_RELEASED], [EV_CARRY_REFUSED, 99, REFUSE_UNKNOWN]]);
  assert.equal(d.refused_n, 3, 'the last three refusals are kept');
  assert.deepEqual([d.refused_seq[0], d.refused_why[0], d.refused_seq[2], d.refused_why[2]], [5, REFUSE_FULL, 7, REFUSE_UNKNOWN]);
  dock_take(g, inn);
  assert.deepEqual(events(g), [], 'each request is answered once');
});

test('a mibi at home again: the request leaves it at home, lead cleared, and a request for one not carried does nothing', () => {
  const g = with_mibis(2);
  dock_carry_add(g.dock, 1);
  dock_carry_add(g.dock, 2);
  dock_set_lead(g.dock, 2);
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 2;
  req(inn, 1, REQ_HOME, 2);
  req(inn, 2, REQ_HOME, 2);
  dock_take(g, inn);
  assert.deepEqual(Array.from(g.dock.carried.subarray(0, g.dock.carried_n)), [1]);
  assert.equal(g.dock.lead, -1);
  assert.deepEqual(events(g), [[EV_CARRY_LEFT, 2, 0]]);
});

test('a Companion the Station holds as lost puts everyone home at its dock, even in the middle of a walk', () => {
  const g = with_mibis(2);
  dock_carry_add(g.dock, 1);
  dock_carry_add(g.dock, 2);
  dock_set_lead(g.dock, 2);
  game_set_phase(g, PHASE_PLACE);
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 2;
  inn.lost = 1;
  dock_take(g, inn);
  assert.deepEqual([g.dock.carried_n, g.dock.lead], [0, -1]);
  assert.deepEqual(events(g), [[EV_CARRY_LEFT, 2, 0], [EV_CARRY_LEFT, 1, 0]]);
});

test('a mibi asked along while the Station holds the Companion as lost goes at its next read; the carried go home only at the dock', () => {
  const g = with_mibis(3);
  dock_carry_add(g.dock, 1);
  dock_carry_add(g.dock, 2);
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 2;
  inn.lost = 1;
  dock_take(g, inn);
  assert.equal(g.dock.carried_n, 0, 'at the dock the two are home');
  req(inn, 1, REQ_ADD, 3);
  dock_take(g, inn);
  assert.deepEqual(Array.from(g.dock.carried.subarray(0, g.dock.carried_n)), [3], 'the one asked along since is not sent home again');
});

test('mid-expedition the requests and the released wait; they are answered at the next dock between expeditions', () => {
  const g = with_mibis(2);
  dock_carry_add(g.dock, 1);
  dock_set_lead(g.dock, 1);
  game_set_phase(g, PHASE_PLACE);
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 2;
  mibi_row(inn, 1, 'M1', 1, 0);
  mibi_row(inn, 2, 'M2', 0, 0);
  req(inn, 1, REQ_ADD, 2);
  dock_take(g, inn);
  assert.deepEqual([g.dock.carried_n, g.dock.carry_seen, g.dock.lead, g.dock.mibi_released[0]], [1, 0, 1, 0]);
  game_set_phase(g, PHASE_SEALED);
  dock_take(g, inn);
  assert.deepEqual([g.dock.carried_n, g.dock.carried[0], g.dock.carry_seen, g.dock.lead, g.dock.mibi_released[0]], [1, 2, 1, -1, 1], 'released leaves the carried set, then 2 is taken');
});

test('a name is the Station\'s own text, bounded: a long one is cut at NAME_MAX and always ends', () => {
  const g = game_new();
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 1;
  mibi_row(inn, 1, 'x', 0, 0);
  inn.mibi_name.fill(65, 0, NAME_MAX + 1);
  dock_take(g, inn);
  assert.equal(name_of(g.dock, 0).length, NAME_MAX);
  assert.equal(g.dock.mibi_name[NAME_MAX], 0);
});

test('what the Companion says at a dock: its numbers, its crates as they stand, its mibis\' care, who is with him, the refusals and the trips', () => {
  const g = with_crates(2);
  g.trip.seed = 777;
  g.trip.turn = 9;
  g.exp_n = 4;
  const d = g.dock;
  dock_mibi_add(d, 12, 0, 3);
  dock_mibi_set(d, 0, { born: 5, grow_at: 7000, since: 6000, vigour: 0, bonded: 1, name: new Uint8Array(ROW), name_at: 0 });
  dock_carry_add(d, 12);
  d.refused_n = 1;
  d.refused_seq[0] = 2;
  d.refused_id[0] = 8;
  d.refused_why[0] = REFUSE_FULL;
  dock_set_probe(d, 3, 2, 4);
  d.carry_seen = 6;
  d.dock_seen = 2;
  const before = JSON.stringify([Array.from(g.bay.num), g.dock.carried_n, g.exp_n]);
  const out = dock_out_new();
  dock_offer(g, out);
  assert.deepEqual([out.seed, out.turn, out.exp_n, out.dock_seen, out.probe_seen, out.carry_seen, out.tier, out.shield, out.smax], [777, 9, 4, 2, 3, 6, 2, 4, 4]);
  assert.equal(out.bay.count, 2);
  assert.deepEqual(Array.from(out.bay.num.subarray(0, 2)), [1, 2]);
  assert.deepEqual(Array.from(out.bay.pod_gs.subarray(3, 5)), Array.from(g.bay.pod_gs.subarray(3, 5)));
  assert.deepEqual([out.care_n, out.care_id[0], out.care_bonded[0], out.care_outings[0], out.care_grown[0], out.care_mem[0]], [1, 12, 1, 0, -1, 255]);
  assert.deepEqual([out.carried_n, out.carried[0], out.lead, out.refused_n, out.refused_why[0], out.refused_id[0]], [1, 12, -1, 1, REFUSE_FULL, 8]);
  assert.equal(before, JSON.stringify([Array.from(g.bay.num), g.dock.carried_n, g.exp_n]), 'the offer reads and changes nothing');
});

test('docked mid-expedition the Companion offers the expedition\'s own plates', () => {
  const g = game_new();
  dock_expedition_out(g);
  g.dock.exp_shield = 1;
  game_set_phase(g, PHASE_MAP);
  const out = dock_out_new();
  dock_offer(g, out);
  assert.deepEqual([out.shield, out.smax], [1, 3]);
});

test('an expedition that explored is a trip: its number, the grounds entered as bits, who was with him; handed over, none waits', () => {
  const g = game_new();
  g.place[5].exp_in = 1;
  g.place[7].exp_in = 1;
  g.place[9].exp_in = 1;
  g.place[11].entered = 1;   // a place of an earlier expedition: not a ground of this trip (tripPlace is the expedition's own)
  const w = { lv: Array.from({ length: 320 }, (_, i) => ({ ground: i === 7 ? 3 : i === 11 ? 2 : 0 })) };
  dock_carry_add(g.dock, 12);
  dock_trip_note(g, w, 4, 2, 3);
  const d = g.dock;
  assert.deepEqual([d.trip_n, d.trip_num[0], d.trip_places[0], d.trip_storm[0], d.trip_partner[0], d.trip_carried_n[0], d.trip_carried[0], d.trip_days[0], d.trip_walked[0]], [1, 4, 1 | 8, 0, -1, 1, 12, 2, 3]);
  const out = dock_out_new();
  dock_offer(g, out);
  assert.deepEqual([out.trip_n, out.trip_num[0], out.trip_places[0], out.trip_days[0], out.trip_walked[0]], [1, 4, 9, 2, 3]);
  dock_trips_handed(g.dock);
  assert.equal(d.trip_n, 0);
  for (let n = 1; n <= TRIP_MAX + 2; n++) dock_trip_note(g, w, n, 1, 0);
  assert.equal(d.trip_n, TRIP_MAX);
  assert.deepEqual([d.trip_num[0], d.trip_num[TRIP_MAX - 1]], [3, TRIP_MAX + 2], 'the oldest go when the list is full');
});

test('a trip carries the habits noted and the landmarks found on the walk, and a walk with none reads as none', () => {
  const g = game_new();
  const w = { lv: Array.from({ length: 320 }, () => ({ ground: 0 })) };
  trip_habit_add(g.trip, 2);
  trip_habit_add(g.trip, 6);
  trip_habit_add(g.trip, 6);
  trip_lm_add(g.trip, 0, 9);
  trip_lm_add(g.trip, 0, 0);
  trip_lm_add(g.trip, 0, 9);
  trip_lm_add(g.trip, 1, 9);
  dock_trip_note(g, w, 1, 2, 3);
  trip_walk_clear(g.trip);
  dock_trip_note(g, w, 2, 1, 0);
  const d = g.dock;
  assert.deepEqual([d.trip_habits[0], d.trip_lm[0], d.trip_lm[1], d.trip_lm[2]], [1 << 2 | 1 << 6, 10, 1, 321 + 10], 'once each, in order, with the land');
  assert.deepEqual([d.trip_habits[1], d.trip_lm[4], d.trip_lm[5]], [0, 0, 0], 'a walk that noted and found nothing: none');
  const names = new Uint8Array(40);
  names.set(Array.from('Hollow Tree', (c) => c.charCodeAt(0)), 0);
  names.set(Array.from('Split Stone', (c) => c.charCodeAt(0)), 11);
  const name_at = new Uint16Array(322);
  name_at.fill(22, 10);
  name_at[9] = 0; name_at[10] = 11; name_at[0] = 11; name_at[1] = 22;
  const lm_kind = new Uint8Array(320); lm_kind[9] = 1; lm_kind[0] = 1;
  const map = { ok: 1, lm_kind, names, name_at };
  const lands = (slot) => (slot === 0 ? map : null);
  assert.deepEqual(dock_trip_names(g, lands), [['Hollow Tree', 'Split Stone'], []], 'a land whose map is not in hand names none');
  assert.deepEqual(dock_trip_names(g, () => map), [['Hollow Tree', 'Split Stone', 'Hollow Tree'], []], 'the land\'s own map names it');
  assert.deepEqual(dock_trip_kinds(g, () => map), [[0, 0, 0], []], 'and kinds it: the kind of each landmark, for the Station\'s picture');
  const out = dock_out_new();
  dock_offer(g, out);
  assert.deepEqual([out.trip_habits[0], out.trip_habits[1]], [1 << 2 | 1 << 6, 0]);
});
