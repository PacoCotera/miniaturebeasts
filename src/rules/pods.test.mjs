// Unit tests of a pod's id and genome seed, a sample's id and the crate's day and species (step 9a): the ids are spelled as the reference spells them, the seeds are the reference's own hash of them (checked against
// the pinned reference's world.mjs when it is unpacked: bash parity/ref-unpack.sh), a take fixes the seed once, and what a record taken up lacks is filled. Run: node --test src/rules/pods.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import {
  pods_gs, pods_take, pods_settle, pods_slab_kind, pods_put_check, pods_put_down, pods_hills_place,
} from './pods.mjs';
import { PUT_NONE, PUT_OK, PUT_NO_ROOM, PUT_BESIDE } from '../data/hold.mjs';
import { roster_new } from '../state/roster.mjs';
import { hold_sample_id } from './hold.mjs';
import { finds_confirm } from './finds.mjs';
import { end_run } from './end.mjs';
import { walk_arrive } from './walk.mjs';
import { pod_id_text } from '../data/pod-id.mjs';
import { IDK_SLAB, IDK_NIGHT, IDK_GROUND, IDK_LAID, IDK_RETURNED, GS_NONE, ITEM_WHISKER, ITEM_CLAW, HOW_SLAB, NO_CELL, FEAT_SLAB, UNDER_POD } from '../data/hold.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_UP, DIR_DOWN } from '../data/walk.mjs';
import { MSG_PUT_DOWN } from '../data/codes.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_cell, game_set_phase, game_set_entered, game_set_exp_in, game_here } from '../state/game.mjs';
import { podw_put, podw_put_her, podw_set_id, hold_pod_put_her, hold_pod_set_id, hold_pod_set_gs, hold_sample_put } from '../state/hold.mjs';
import { trip_set_seed, trip_met_add, trip_day_turn } from '../state/bay.mjs';
import { night_met_add } from '../state/night.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { place_hand, place_hand_piece, place_hand_pod } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { NO_LOIKA, EARNED_FOLLOWED } from '../data/night.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

const PIN = new URL('../../.scratch/refx/prototypes/exploration/src/logic/world.mjs', import.meta.url).pathname;
const pin = existsSync(PIN) ? await import(PIN) : null;
const skip = pin === null ? 'the pinned reference is not unpacked (bash parity/ref-unpack.sh)' : false;

test('a pod id is spelled as the reference spells it', () => {
  assert.equal(pod_id_text(IDK_SLAB, 211, 0), 's:211:s0');
  assert.equal(pod_id_text(IDK_SLAB, 5, 12), 's:5:s12');
  assert.equal(pod_id_text(IDK_NIGHT, 94, 0), 'n94');
  assert.equal(pod_id_text(IDK_GROUND, 0, 7), 'p7');
  assert.equal(pod_id_text(IDK_LAID, 0, 130), 'b130');
  assert.equal(pod_id_text(IDK_RETURNED, 0, 3), 'r3');
});

test('the genome seed is the reference\'s hash(seed, "gs", id, species, world turn)', { skip }, () => {
  for (const [seed, turn, idk, ida, idb, text] of [[1, 0, IDK_SLAB, 211, 0, 's:211:s0'], [1, 3, IDK_NIGHT, 94, 0, 'n94'], [20, 5, IDK_LAID, 0, 7, 'b7'], [6, 12, IDK_SLAB, 42, 3, 's:42:s3'], [24, 1, IDK_RETURNED, 0, 130, 'r130']]) {
    assert.equal(pods_gs(seed, turn, { sp: LOIKA_KIND, idk, ida, idb }, NO_LOIKA), pin.hash(seed, 'gs', text, LOIKA_KIND, turn) >>> 0, text);
  }
});

test('a sample\'s id is the reference\'s hash(seed, "sample", her id, habit)', { skip }, () => {
  assert.equal(hold_sample_id(1, 94, ITEM_WHISKER), pin.hash(1, 'sample', 94, 'calm') >>> 0);
  assert.equal(hold_sample_id(20, 8, ITEM_CLAW), pin.hash(20, 'sample', 8, 'sleep') >>> 0);
});

// A field of 8 x 8 with one slab that hides a pod, in the realm cell 211, and the game standing below it facing up.
function slab_world() {
  const p = place_hand(8, 8);
  p.fit[0].feat_under[place_hand_piece(p, 0, FEAT_SLAB, 0, 4, 4)] = UNDER_POD;
  const lv = level_make(p, Uint8Array.from([0, 1]));
  const w = world_new({ seed: 1 });
  world_add(w, 211, lv);
  const g = game_new();
  trip_set_seed(g.trip, 1);
  game_set_cell(g, 211, 211);
  game_set_phase(g, PHASE_PLACE);
  game_set_entered(g, 211);
  game_set_exp_in(g, 211);
  game_set_pos(g, 4, 5);
  game_set_facing(g, DIR_UP);
  walk_arrive(g, lv);
  return { g, lv, w };
}

test('a slab shows its pod with the id of its cell and feature; taking it fixes its genome seed, place and expedition', () => {
  const { g, lv } = slab_world();
  g.trip.turn = 3; g.trip.camps = 0;
  g.exp_n = 2;
  finds_confirm(g, lv);   // the push shows the pod
  const p = game_here(g).pod;
  assert.deepEqual([p.count, p.sp[0], p.idk[0], p.ida[0], p.idb[0], p.gs[0]], [1, LOIKA_KIND, IDK_SLAB, 211, 0, GS_NONE]);
  assert.equal(pods_take(g, 0), 1);
  const h = g.hold;
  assert.deepEqual([h.pod_n, h.pod_how[0], h.pod_idk[0], h.pod_ida[0], h.pod_idb[0], h.pod_cell[0], h.pod_day[0], h.pod_sp[0]], [1, HOW_SLAB, IDK_SLAB, 211, 0, 211, 2, LOIKA_KIND]);
  assert.equal(h.pod_gs[0], pods_gs(1, 3, { sp: LOIKA_KIND, idk: IDK_SLAB, ida: 211, idb: 0 }, NO_LOIKA));
  assert.notEqual(h.pod_gs[0], GS_NONE);
});

test('taking up her night pod is kept for good as followed; a slab pod that holds no one earns nothing', () => {
  const { g, lv } = slab_world();
  g.exp_n = 2;
  finds_confirm(g, lv);
  const taken = game_here(g).pod;
  taken.loika[0] = 5;
  assert.equal(pods_take(g, 0), 1);
  assert.equal(g.night.earned[5], EARNED_FOLLOWED);
  assert.ok(g.night.earned.every((bits, id) => id === 5 || bits === 0));
  const again = slab_world();
  again.g.exp_n = 2;
  finds_confirm(again.g, again.lv);
  assert.equal(pods_take(again.g, 0), 1);
  assert.ok(again.g.night.earned.every((bits) => bits === 0));
});

test('a pod of the case is put down in front as it was taken: every field back, and it can be taken up again', () => {
  const { g, lv } = slab_world();
  g.exp_n = 2;
  finds_confirm(g, lv);   // the push shows the pod
  const p = game_here(g).pod;
  const before = [p.sp[0], p.idk[0], p.ida[0], p.idb[0], p.how[0], p.ground[0], p.name[0]];
  assert.equal(pods_take(g, 0), 1);
  game_set_facing(g, DIR_DOWN);
  assert.equal(pods_put_check(g, lv), PUT_OK);
  g.dock.seated = 1;
  assert.equal(pods_put_check(g, lv), PUT_NONE);   // docked: the Station's field is frozen
  g.dock.seated = 0;
  assert.equal(pods_put_down(g, lv, 0), 1);
  assert.deepEqual([g.hold.pod_n, p.count, p.x[p.count - 1], p.y[p.count - 1], g.msg_kind, g.msg_a], [0, 1, 4, 6, MSG_PUT_DOWN, NO_LOIKA]);
  const at = p.count - 1;
  assert.deepEqual([p.sp[at], p.idk[at], p.ida[at], p.idb[at], p.how[at], p.ground[at], p.name[at]], before);
  assert.equal(pods_take(g, at), 1);   // taken up again
  assert.equal(g.hold.pod_n, 1);
});

test('with the front tile shut a pod of the case goes beside him; with no tile free near him it is refused', () => {
  const { g, lv } = slab_world();
  g.exp_n = 2;
  finds_confirm(g, lv);
  assert.equal(pods_take(g, 0), 1);
  game_set_facing(g, DIR_DOWN);
  const w = lv.grid.width;
  const front = (g.y + 1) * w + g.x;
  lv.grid.reach[front] = 0;
  assert.equal(pods_put_check(g, lv), PUT_BESIDE);
  assert.equal(pods_put_down(g, lv, 0), 1);
  const p = game_here(g).pod;
  assert.equal((p.x[0] - g.x) ** 2 + (p.y[0] - g.y) ** 2, 1);   // an orthogonal tile: the nearest
  assert.notEqual(p.y[0] * w + p.x[0], front);
  assert.equal(pods_take(g, 0), 1);
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) lv.grid.reach[(g.y + dy) * w + g.x + dx] = 0;
  assert.equal(pods_put_check(g, lv), PUT_NO_ROOM);   // nothing free in both rings
  assert.equal(pods_put_down(g, lv, 0), 0);
});

test('taking a pod keeps the part of day it was taken in and the ground of its place', () => {
  const { g, lv } = slab_world();
  g.spent = 1080;   // the afternoon
  finds_confirm(g, lv);
  assert.equal(pods_take(g, 0), 1);
  assert.deepEqual([g.hold.pod_part[0], g.hold.pod_land[0]], [3, lv.ground]);
});

test('a pod that has its genome seed keeps it through a take', () => {
  const { g } = slab_world();
  const p = game_here(g).pod;
  podw_put(p, 2, 2, 0, HOW_SLAB);
  podw_set_id(p, 0, { sp: LOIKA_KIND, idk: IDK_LAID, ida: 0, idb: 9, name: 0, gs: 777 });
  g.trip.turn = 50; g.trip.camps = 0;
  pods_take(g, 0);
  assert.equal(g.hold.pod_gs[0], 777);
  assert.deepEqual([g.hold.pod_idk[0], g.hold.pod_idb[0]], [IDK_LAID, 9]);
});

test('the walk meets the Loika kind once', () => {
  const { g } = slab_world();
  assert.equal(trip_met_add(g.trip, LOIKA_KIND), 1);
  assert.equal(trip_met_add(g.trip, LOIKA_KIND), 0);
  assert.equal(g.trip.met_n, 1);
});

test('the crate says which end of the day it was, the world turn, the species met and the pods\' identity', () => {
  const { g, w } = slab_world();
  hold_pod_put_her(g.hold, 0, { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  hold_pod_set_id(g.hold, 0, {
    sp: LOIKA_KIND, idk: IDK_NIGHT, ida: 94, idb: 0, cell: 211, name: 34, gs: 4242,
  });   // 34: Mallow's number in the table of names
  hold_sample_put(g.hold, ITEM_WHISKER, 94, 5151);
  g.trip.turn = 4; g.trip.camps = 0;
  trip_met_add(g.trip, LOIKA_KIND);
  end_run(g, w);
  const b = g.bay;
  assert.deepEqual([b.count, b.trip[0], b.turn[0], b.met_n[0], b.met[0], b.ev_n[0]], [1, 0, 4, 1, LOIKA_KIND, 0]);
  assert.deepEqual([b.pod_idk[0], b.pod_ida[0], b.pod_gs[0], b.pod_cell[0], b.pod_name[0], b.sample_id[0]], [IDK_NIGHT, 94, 4242, 211, 34, 5151]);
  assert.equal(loika_name_of(b.pod_name[0]), 'Mallow');
  assert.equal(g.trip.met_n, 0, 'the next walk meets its species afresh');
  assert.equal(g.trip.camps, 1);
  trip_day_turn(g.trip);
  assert.equal(g.trip.camps, 0);
  assert.equal(g.trip.turn, 5);
});

test('a second end in the same day is trip 1; a night that passes begins the day again at 0', () => {
  const { g, w } = slab_world();
  g.hold.mat[0] = 1;
  end_run(g, w);
  g.hold.mat[0] = 1;
  end_run(g, w);
  assert.deepEqual([g.bay.trip[0], g.bay.trip[1]], [0, 1]);
  trip_day_turn(g.trip);
  g.hold.mat[0] = 1;
  end_run(g, w);
  assert.equal(g.bay.trip[2], 0);
  assert.equal(g.bay.turn[2], 1);
});

test('what a record taken up lacks is filled: a pod in the case or a crate without a genome seed, a sample without an id', () => {
  const g = game_new();
  trip_set_seed(g.trip, 1);
  g.trip.turn = 6; g.trip.camps = 0;
  hold_pod_put_her(g.hold, 0, { ground: 0, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  hold_pod_set_id(g.hold, 0, { sp: LOIKA_KIND, idk: IDK_LAID, ida: 0, idb: 7, cell: NO_CELL, name: 0, gs: GS_NONE });
  hold_sample_put(g.hold, ITEM_CLAW, 8, 0);
  pods_settle(g);
  assert.equal(g.hold.pod_gs[0], pods_gs(1, 6, { sp: LOIKA_KIND, idk: IDK_LAID, ida: 0, idb: 7 }, NO_LOIKA));
  assert.equal(g.hold.sample_id[0], hold_sample_id(1, 8, ITEM_CLAW));
  const had = g.hold.pod_gs[0];
  g.trip.turn = 9; g.trip.camps = 0;
  pods_settle(g);
  assert.equal(g.hold.pod_gs[0], had, 'a seed once fixed is never changed');
});

test('a pod keeps the name she carries when the record is taken up: the land in play names only a pod that carries none', () => {
  const g = game_new();
  night_met_add(g.night, 8, 2);   // in this land the Loika of id 8 is the second name of the Loika table
  const own = 6 * 256 + 5;        // Drum's number: an Azkon's name, from another land, where id 8 is hers
  hold_pod_put_her(g.hold, 0, { ground: 0, how: HOW_SLAB, day: 1, loika: 8, bx: 0, by: 0 });
  hold_pod_set_id(g.hold, 0, { sp: 6, idk: IDK_NIGHT, ida: 8, idb: 0, cell: NO_CELL, name: own, gs: GS_NONE });
  hold_pod_put_her(g.hold, 1, { ground: 0, how: HOW_SLAB, day: 1, loika: 8, bx: 0, by: 0 });
  hold_pod_set_id(g.hold, 1, { sp: 0, idk: IDK_NIGHT, ida: 8, idb: 0, cell: NO_CELL, name: 0, gs: GS_NONE });
  pods_settle(g);
  assert.deepEqual([g.hold.pod_name[0], g.hold.pod_name[1]], [own, 2], 'her own name stays; a pod with none is named from the land in play');
});

test('a pod put down says who she is by the name she carries, not by her id in the land in play', () => {
  const { g, lv } = slab_world();
  g.exp_n = 2;
  finds_confirm(g, lv);
  assert.equal(pods_take(g, 0), 1);
  g.hold.pod_loika[0] = 8;
  g.hold.pod_sp[0] = 6;
  g.hold.pod_name[0] = 6 * 256 + 5;
  game_set_facing(g, DIR_DOWN);
  assert.equal(pods_put_down(g, lv, 0), 1);
  assert.equal(g.msg_b, 6 * 65536 + 6 * 256 + 5);
});

// The slab pod's kind (pushSlab, index.html :3030): the expected kinds were read from the reference's own hash(seed, 'slab', key,
// feature id) and hash(seed, 'slab', key), with the key the cell as text and the id the text s<n>.
const HOME_KINDS = [0, 11, 2];   // the home region's kinds the reference's three stand for (STARTERS), the Peplos in the Tuikis's place
function roster_of(rows) {
  const r = roster_new();
  rows.forEach(([cell, sp, cv], i) => { r.id[i] = i + 1; r.cell[i] = cell; r.sp[i] = sp; r.cv[i] = cv; });
  r.count = rows.length;
  return r;
}
// cell 211 holds, outside its cave, kinds 1, 2, 1, 0 in this order
const HERE_NONE = [[96, 0, 0], [96, 11, 0], [96, 2, 0]];
const HERE_211 = [[211, 1, 0], [96, 0, 0], [211, 2, 0], [211, 1, 1], [211, 1, 0], [211, 0, 0]];

test('a slab pod takes the kind the hash picks among the creatures of the cell, in the list\'s order, not those in the cave', () => {
  const r = roster_of(HERE_211);
  assert.equal(pods_slab_kind(r, 960277674, 211, 9), 1);
  assert.equal(pods_slab_kind(r, 12345, 211, 17), 2);
  assert.equal(pods_slab_kind(r, 1, 211, 4), 0);
});

test('a slab pod of a cell that holds none takes a kind of the home region, picked by hash(seed, \'slab\', key)', () => {
  const r = roster_of(HERE_NONE);   // the home kinds in the list's order: 0, 11, 2
  assert.equal(pods_slab_kind(r, 12345, 5, 17), 0);
  assert.equal(pods_slab_kind(r, 4000000001, 5, 12), 2);
  assert.equal(pods_slab_kind(r, 960277674, 5, 9), 11);
  assert.equal(pods_slab_kind(roster_new(), 4000000001, 5, 12), 0);   // no list at all: the first home kind
});

test('a slab pod of a cell that holds none is of a home kind the roster holds: an old save never finds a Peplos pod, a new one can', () => {
  const old = roster_of(HERE_211);   // kinds 0, 1, 2: the save of a game before the Peplos entered the Meadows (its Tuikis is no home kind)
  for (let seed = 1; seed <= 200; seed++) assert.ok([0, 2].includes(pods_slab_kind(old, seed, 5, 3)), 'seed ' + seed);
  const now = roster_of([...HERE_211, [96, 7, 0], [96, 11, 0]]);
  const found = new Set();
  for (let seed = 1; seed <= 200; seed++) found.add(pods_slab_kind(now, seed, 5, 3));
  assert.deepEqual([...found].sort((a, b) => a - b), [0, 2, 7, 11]);
});

test('the slab pod\'s pick is the reference\'s own hash of the same values', { skip }, () => {
  const kinds = [1, 2, 1, 0];
  const r = roster_of(HERE_211);
  for (const [seed, feat] of [[1, 4], [7, 3], [99, 0], [4000000001, 31], [2, 8]]) {
    assert.equal(pods_slab_kind(r, seed, 211, feat), kinds[pin.hash(seed, 'slab', '211', 's' + feat) % kinds.length], seed + ' ' + feat);
    const home = HOME_KINDS[pin.hash(seed, 'slab', '211') % HOME_KINDS.length];
    assert.equal(pods_slab_kind(roster_of(HERE_NONE), seed, 211, feat), home, seed + ' none');
  }
});

// A wild Loika's pod: its genome seed is hash(seed, 'gs', her id, her species), no turn.
function her_pod_world() {
  const { g } = slab_world();
  podw_put_her(game_here(g).pod, 2, 2, { ground: 0, how: HOW_SLAB, loika: 5, bx: 2, by: 2 });
  podw_set_id(game_here(g).pod, 0, { sp: LOIKA_KIND, idk: IDK_NIGHT, ida: 5, idb: 0, name: 0, gs: GS_NONE });
  return g;
}

test('a Loika\'s pod is the same taken on any day, met or not: its genome seed leaves out the turn', () => {
  const seeds = [4, 9, 31].map((turn) => {
    const g = her_pod_world();
    g.trip.turn = turn; g.trip.camps = 0;
    assert.equal(pods_take(g, 0), 1);
    return g.hold.pod_gs[0];
  });
  assert.equal(seeds[0], seeds[1]);
  assert.equal(seeds[1], seeds[2]);
  assert.equal(seeds[0], pods_gs(1, 0, { sp: LOIKA_KIND, idk: IDK_NIGHT, ida: 5, idb: 0 }, 5));
  const her = { sp: LOIKA_KIND, idk: IDK_NIGHT, ida: 5, idb: 0 };
  assert.equal(pods_gs(1, 2, her, 5), pods_gs(1, 40, her, 5));
  assert.notEqual(pods_gs(1, 2, her, NO_LOIKA), pods_gs(1, 40, her, NO_LOIKA));
});

test('a pod already in the case keeps the genome seed it was made with', () => {
  const g = her_pod_world();
  g.trip.turn = 9; g.trip.camps = 0;
  pods_take(g, 0);
  const before = g.hold.pod_gs[0];
  hold_pod_set_gs(g.hold, 0, (before ^ 1) >>> 0);
  g.trip.turn = 40;
  pods_settle(g);
  assert.equal(g.hold.pod_gs[0], (before ^ 1) >>> 0);
});

// An open w x h place with the baked pod slots `slots`, for the Hills' buried pods.
function hills_place(w, h, slots) {
  const p = place_hand(w, h);
  p.clear.fill(1);
  p.comp.fill(1);
  p.comp_side.fill(1);
  for (const s of slots) place_hand_pod(p, 0, s.x, s.y);
  return level_make(p, Uint8Array.from([0, 1]));
}

function hills_arrived(cell) {
  const g = game_new();
  game_set_cell(g, cell, 5);
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, 6, 7);
  return g;
}

test('the Hills\' buried pods: about 4 places in 10 hold one on a pod slot, hidden and buried, the same answer each time', () => {
  const lv = hills_place(12, 10, [{ x: 3, y: 2 }, { x: 9, y: 6 }]);
  let held = 0;
  for (let cell = 0; cell < 200; cell++) {
    const g = hills_arrived(cell);
    const laid = pods_hills_place(g, lv);
    held += laid;
    const pods = game_here(g).pod;
    assert.equal(pods.count, laid);
    if (laid === 0) continue;
    assert.deepEqual([pods.hid[0], pods.bur[0]], [1, 1]);
    assert.ok((pods.x[0] === 3 && pods.y[0] === 2) || (pods.x[0] === 9 && pods.y[0] === 6), 'on the place\'s own pod slot');
    const again = hills_arrived(cell);
    pods_hills_place(again, lv);
    assert.deepEqual([game_here(again).pod.x[0], game_here(again).pod.y[0]], [pods.x[0], pods.y[0]], 'the same place, the same slot');
  }
  assert.ok(held > 60 && held < 100, `${held} of 200 places`);
  assert.equal(pods_hills_place(hills_arrived(1), hills_place(12, 10, [])), 0, 'a place with no pod slot holds none');
});
