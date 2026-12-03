// Unit tests of a pod's id and genome seed, a sample's id and the crate's day and species (step 9a): the ids are spelled as the reference spells them, the seeds are the reference's own hash of them (checked against
// the pinned reference's world.mjs when it is unpacked: bash parity/ref-unpack.sh), a take fixes the seed once, and what a record taken up lacks is filled. Run: node --test src/rules/pods.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { pods_gs, pods_take, pods_settle } from './pods.mjs';
import { hold_sample_id, hold_sample_add } from './hold.mjs';
import { finds_confirm } from './finds.mjs';
import { end_run } from './end.mjs';
import { walk_arrive } from './walk.mjs';
import { pod_id_text } from '../data/pod-id.mjs';
import { IDK_SLAB, IDK_NIGHT, IDK_GROUND, IDK_LAID, IDK_RETURNED, SP_LOIKA, GS_NONE, ITEM_WHISKER, ITEM_CLAW, HOW_SLAB, NO_CELL } from '../data/hold.mjs';
import { loika_name_of } from '../data/loika-names.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { DIR_UP } from '../data/walk.mjs';
import { game_new, game_set_pos, game_set_facing, game_set_cell, game_set_phase, game_set_entered, game_here } from '../state/game.mjs';
import { podw_put, podw_set_id, hold_pod_put_her, hold_pod_set_id, hold_sample_put } from '../state/hold.mjs';
import { trip_set_seed, trip_met_add, trip_day_turn } from '../state/bay.mjs';
import { world_new, world_add } from '../state/world.mjs';
import { level_make } from '../store/level.mjs';
import { NO_LOIKA } from '../data/night.mjs';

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
    assert.equal(pods_gs(seed, turn, SP_LOIKA, idk, ida, idb), pin.hash(seed, 'gs', text, SP_LOIKA, turn) >>> 0, text);
  }
});

test('a sample\'s id is the reference\'s hash(seed, "sample", her id, habit)', { skip }, () => {
  assert.equal(hold_sample_id(1, 94, ITEM_WHISKER), pin.hash(1, 'sample', 94, 'calm') >>> 0);
  assert.equal(hold_sample_id(20, 8, ITEM_CLAW), pin.hash(20, 'sample', 8, 'sleep') >>> 0);
});

// A field of 8 x 8 with one slab that hides a pod, in the realm cell 211, and the game standing below it facing up.
function slab_world() {
  const tiles = new Uint8Array(64);
  const grid = { w: 8, h: 8, tiles, rimSteps: new Uint8Array(64), reach: new Uint8Array(64).fill(1), steep: new Uint8Array(64), press: new Uint8Array(64), name: 'meadow',
    feats: [{ id: 's0', kind: 's', x: 4, y: 4, under: 'pod' }] };
  const lv = level_make(grid, Uint8Array.from([0, 1]));
  const w = world_new({ seed: 1 });
  world_add(w, 211, lv, 'meadow');
  const g = game_new();
  trip_set_seed(g.trip, 1);
  game_set_cell(g, 211, 211);
  game_set_phase(g, PHASE_PLACE);
  game_set_entered(g, 211);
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
  assert.deepEqual([p.n, p.sp[0], p.idk[0], p.ida[0], p.idb[0], p.gs[0]], [1, SP_LOIKA, IDK_SLAB, 211, 0, GS_NONE]);
  assert.equal(pods_take(g, 0), 1);
  const h = g.hold;
  assert.deepEqual([h.pod_n, h.pod_how[0], h.pod_idk[0], h.pod_ida[0], h.pod_idb[0], h.pod_cell[0], h.pod_day[0], h.pod_sp[0]], [1, HOW_SLAB, IDK_SLAB, 211, 0, 211, 2, SP_LOIKA]);
  assert.equal(h.pod_gs[0], pods_gs(1, 3, SP_LOIKA, IDK_SLAB, 211, 0));
  assert.notEqual(h.pod_gs[0], GS_NONE);
});

test('taking a pod keeps the part of day it was taken in and the ground of its place', () => {
  const { g, lv } = slab_world();
  g.spent = 360;   // the afternoon
  finds_confirm(g, lv);
  assert.equal(pods_take(g, 0), 1);
  assert.deepEqual([g.hold.pod_part[0], g.hold.pod_land[0]], [3, lv.ground]);
});

test('a pod that has its genome seed keeps it through a take', () => {
  const { g } = slab_world();
  const p = game_here(g).pod;
  podw_put(p, 2, 2, 0, HOW_SLAB);
  podw_set_id(p, 0, SP_LOIKA, IDK_LAID, 0, 9, 0, 777);
  g.trip.turn = 50; g.trip.camps = 0;
  pods_take(g, 0);
  assert.equal(g.hold.pod_gs[0], 777);
  assert.deepEqual([g.hold.pod_idk[0], g.hold.pod_idb[0]], [IDK_LAID, 9]);
});

test('a sample added at a find has the id of her and her habit; the walk meets the Loika kind once', () => {
  const { g } = slab_world();
  hold_sample_add(g, ITEM_WHISKER, 94);
  hold_sample_add(g, ITEM_WHISKER, 93);
  assert.equal(g.hold.sample_id[0], hold_sample_id(1, 94, ITEM_WHISKER));
  assert.equal(g.hold.sample_id[1], hold_sample_id(1, 93, ITEM_WHISKER));
  assert.equal(trip_met_add(g.trip, SP_LOIKA), 1);
  assert.equal(trip_met_add(g.trip, SP_LOIKA), 0);
  assert.equal(g.trip.met_n, 1);
});

test('the crate says which end of the day it was, the world turn, the species met and the pods\' identity', () => {
  const { g, w } = slab_world();
  hold_pod_put_her(g.hold, 0, 0, HOW_SLAB, 1, NO_LOIKA, 0, 0);
  hold_pod_set_id(g.hold, 0, SP_LOIKA, IDK_NIGHT, 94, 0, 211, 34, 4242);   // 34: Mallow's number in the table of names
  hold_sample_put(g.hold, ITEM_WHISKER, 94, 5151);
  g.trip.turn = 4; g.trip.camps = 0;
  trip_met_add(g.trip, SP_LOIKA);
  end_run(g, w);
  const b = g.bay;
  assert.deepEqual([b.n, b.trip[0], b.turn[0], b.met_n[0], b.met[0], b.ev_n[0]], [1, 0, 4, 1, SP_LOIKA, 0]);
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
  hold_pod_put_her(g.hold, 0, 0, HOW_SLAB, 1, NO_LOIKA, 0, 0);
  hold_pod_set_id(g.hold, 0, SP_LOIKA, IDK_LAID, 0, 7, NO_CELL, 0, GS_NONE);
  hold_sample_put(g.hold, ITEM_CLAW, 8, 0);
  pods_settle(g);
  assert.equal(g.hold.pod_gs[0], pods_gs(1, 6, SP_LOIKA, IDK_LAID, 0, 7));
  assert.equal(g.hold.sample_id[0], hold_sample_id(1, 8, ITEM_CLAW));
  const had = g.hold.pod_gs[0];
  g.trip.turn = 9; g.trip.camps = 0;
  pods_settle(g);
  assert.equal(g.hold.pod_gs[0], had, 'a seed once fixed is never changed');
});
