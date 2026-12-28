// Unit tests of the pods the Station returns to the wild (step 9g): taken in once by their number between expeditions, waiting in the dock's list, buried near where he first comes in, kept in the save.
// They need no Station: dock_in is made by hand, the way the adapter makes it. Run: node --test src/rules/dock-return.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { dock_take, dock_on_exp } from './dock.mjs';
import { dock_pods_place } from './dock-return.mjs';
import { game_new, game_set_cell, game_set_pos, game_set_phase, game_here } from '../state/game.mjs';
import { dock_in_new } from '../state/dock.mjs';
import { podw_put } from '../state/hold.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_write, codec_read } from '../store/save/codec.mjs';
import { write_dock, load_dock } from '../state/restore-dock.mjs';
import { place_hand, place_hand_pod } from '../store/place-hand.test.mjs';
import { level_make } from '../store/level.mjs';
import { PHASE_START, PHASE_PLACE, MAP_CELLS } from '../data/expedition.mjs';
import { EV_POD_RETURNED } from '../data/codes.mjs';
import { RET_MAX, PEND_MAX } from '../data/dock.mjs';
import { HOW_GROUND, IDK_RETURNED, WORLD_POD_MAX, GROUND_POND } from '../data/hold.mjs';
import { pod_id_text } from '../data/pod-id.mjs';
import { cheb } from './cheb.mjs';

const blocked = Uint8Array.from([0, 1]);   // kind 1 blocks

// An open w x h place with the tiles of `walls` (kind 1, blocked) and the baked pod slots `slots`.
function place(w, h, walls, slots) {
  const p = place_hand(w, h);
  for (const [x, y] of walls || []) p.tiles[y * w + x] = 1;
  p.clear.fill(1);
  p.comp.fill(1);
  p.comp_side.fill(1);
  for (const s of slots || []) place_hand_pod(p, 0, s.x, s.y);
  return level_make(p, blocked);
}

// The Station's words: one returned pod each of `rows` ([number, cell, shed]).
function words(rows) {
  const inn = dock_in_new();
  inn.docked = 1;
  inn.dock_n = 1;
  for (const [seq, cell, shed] of rows) {
    const at = inn.ret_n;
    inn.ret_seq[at] = seq;
    inn.ret_sp[at] = 0;
    inn.ret_ground[at] = GROUND_POND;
    inn.ret_gs[at] = 77000 + seq;
    inn.ret_dv[at] = 2;
    inn.ret_cell[at] = cell;
    inn.ret_shed[at] = shed;
    inn.ret_n += 1;
  }
  return inn;
}

// He has just come into cell 5 at (6, 7) of a 12 x 10 place.
function arrived(lv, rows) {
  const g = game_new();
  dock_take(g, words(rows));
  game_set_cell(g, 5, 5);
  game_set_phase(g, PHASE_PLACE);
  game_set_pos(g, 6, 7);
  assert.ok(lv);
  return g;
}


test('a pod the Station returns is taken in once by its number and waits for its place', () => {
  const g = game_new();
  dock_take(g, words([[1, 5, 0]]));
  assert.equal(g.dock.pend_n, 1);
  assert.equal(g.dock.ret_seen, 1);
  assert.deepEqual([g.dock.pend_cell[0], g.dock.pend_ret[0], g.dock.pend_gs[0], g.dock.pend_ground[0], g.dock.pend_shed[0]], [5, 1, 77001, GROUND_POND, 0]);
  assert.deepEqual([g.ev_kind[0], g.ev_a[0]], [EV_POD_RETURNED, 5]);
  const before = JSON.stringify(g.dock);
  dock_take(g, words([[1, 5, 0]]));
  assert.equal(JSON.stringify(g.dock), before, 'the same words applied twice change nothing');
  dock_take(g, words([[1, 5, 0], [2, 9, 12]]));
  assert.equal(g.dock.pend_n, 2);
  assert.deepEqual([g.dock.pend_cell[1], g.dock.pend_shed[1], g.dock.ret_seen], [9, 12, 2]);
});

test('in the middle of an expedition the Station\'s returned pods wait, and are taken in at the next dock between expeditions', () => {
  const g = game_new();
  game_set_phase(g, PHASE_PLACE);
  assert.equal(dock_on_exp(g), 1);
  dock_take(g, words([[1, 5, 0]]));
  assert.equal(g.dock.pend_n, 0);
  assert.equal(g.dock.ret_seen, 0, 'its number stays unmarked');
  game_set_phase(g, PHASE_START);
  dock_take(g, words([[1, 5, 0]]));
  assert.equal(g.dock.pend_n, 1);
});

test('a pod for no place is taken in and forgotten; a full waiting list leaves the rest for the next dock', () => {
  const g = game_new();
  dock_take(g, words([[1, -1, 0], [2, MAP_CELLS, 0]]));
  assert.equal(g.dock.pend_n, 0);
  assert.equal(g.dock.ret_seen, 2);
  let next = 3;
  for (let reading = 0; reading < PEND_MAX / RET_MAX; reading++) {
    const rows = [];
    for (let k = 0; k < RET_MAX; k++) rows.push([next++, 5, 0]);
    dock_take(g, words(rows));
  }
  assert.equal(g.dock.pend_n, PEND_MAX);
  assert.equal(g.dock.ret_seen, 2 + PEND_MAX);
  dock_take(g, words([[next, 5, 0]]));
  assert.equal(g.dock.pend_n, PEND_MAX, 'no room: it waits, unmarked');
  assert.equal(g.dock.ret_seen, 2 + PEND_MAX);
});

test('the pod is buried when he first comes into its place: three to six tiles from where he came in, on ground he can reach, as the pod of that number', () => {
  const lv = place(12, 10, [[6, 3], [7, 3]]);
  const g = arrived(lv, [[4, 5, 0], [5, 8, 0]]);
  assert.equal(dock_pods_place(g, lv, 6, 7), 1);
  const p = game_here(g).pod;
  assert.equal(p.count, 1);
  const d = cheb(p.x[0], p.y[0], 6, 7);
  assert.ok(d >= 3 && d <= 6, 'it lies 3 to 6 from the way in: ' + d);
  assert.equal(lv.blocked[lv.grid.tiles[p.y[0] * 12 + p.x[0]]], 0);
  assert.deepEqual([p.how[0], p.ground[0], p.idk[0], p.idb[0], p.gs[0], p.loika[0]], [HOW_GROUND, GROUND_POND, IDK_RETURNED, 4, 77004, -1]);
  assert.equal(pod_id_text(p.idk[0], p.ida[0], p.idb[0]), 'r4');
  assert.equal(g.dock.pend_n, 1, 'the pod of another place still waits');
  assert.equal(g.dock.pend_cell[0], 8);
  assert.equal(dock_pods_place(g, lv, 6, 7), 0, 'each pod is buried once');
  assert.equal(p.count, 1);
});

test('a baked pod slot nearest the way in is where it lies', () => {
  const lv = place(12, 10, [], [{ x: 1, y: 1 }, { x: 9, y: 4 }, { x: 10, y: 8 }]);
  const g = arrived(lv, [[1, 5, 0]]);
  dock_pods_place(g, lv, 6, 7);
  const p = game_here(g).pod;
  assert.deepEqual([p.x[0], p.y[0]], [10, 8]);
});

test('a pod keeps its line: the mibi\'s number is the first number of its id', () => {
  const lv = place(12, 10);
  const g = arrived(lv, [[2, 5, 31]]);
  dock_pods_place(g, lv, 6, 7);
  const p = game_here(g).pod;
  assert.deepEqual([p.idk[0], p.ida[0], p.idb[0]], [IDK_RETURNED, 31, 2]);
});

test('no room in the place: the pod is dropped, the reference\'s "had no room"', () => {
  const lv = place(12, 10);
  const g = arrived(lv, [[1, 5, 0]]);
  const p = game_here(g).pod;
  for (let k = 0; k < WORLD_POD_MAX; k++) podw_put(p, k, 0, 0, HOW_GROUND);
  assert.equal(dock_pods_place(g, lv, 6, 7), 0);
  assert.equal(p.count, WORLD_POD_MAX);
  assert.equal(g.dock.pend_n, 0);
});

test('the waiting pods and the number taken in survive the save, and a text written before them reads as none', () => {
  const g = game_new();
  dock_take(g, words([[1, 5, 0], [2, 9, 12]]));
  const rec = save_new();
  write_dock(rec, g);
  const back = codec_read(codec_write(rec));
  assert.equal(back.err, 0);
  const h = game_new();
  load_dock(back.record, h);
  assert.equal(h.dock.ret_seen, 2);
  assert.equal(h.dock.pend_n, 2);
  assert.deepEqual([h.dock.pend_cell[1], h.dock.pend_shed[1], h.dock.pend_gs[1], h.dock.pend_ret[1]], [9, 12, 77002, 2]);
  const old = JSON.parse(codec_write(save_new()));
  for (const key of Object.keys(old)) if (key === 'ret_seen' || key.startsWith('pend_')) delete old[key];
  const read = codec_read(JSON.stringify(old));
  assert.equal(read.err, 0);
  assert.equal(read.record.ret_seen, 0);
  assert.equal(read.record.pend_count, 0);
});

test('the Hills\' buried pod: about 4 places in 10 hold one on a pod slot, hidden and buried, the same answer each time', async () => {
  const { hills_pod_place } = await import('./hills-pods.mjs');
  const lv = place(12, 10, [], [{ x: 3, y: 2 }, { x: 9, y: 6 }]);
  let held = 0;
  for (let cell = 0; cell < 200; cell++) {
    const g = arrived(lv, []);
    game_set_cell(g, cell, 5);
    const laid = hills_pod_place(g, lv);
    held += laid;
    const pods = game_here(g).pod;
    assert.equal(pods.count, laid);
    if (laid === 0) continue;
    assert.deepEqual([pods.hid[0], pods.bur[0]], [1, 1]);
    assert.ok((pods.x[0] === 3 && pods.y[0] === 2) || (pods.x[0] === 9 && pods.y[0] === 6), 'on the place\'s own pod slot');
    const again = arrived(lv, []);
    game_set_cell(again, cell, 5);
    hills_pod_place(again, lv);
    assert.deepEqual([game_here(again).pod.x[0], game_here(again).pod.y[0]], [pods.x[0], pods.y[0]], 'the same place, the same slot');
  }
  assert.ok(held > 60 && held < 100, `${held} of 200 places`);
  const none = place(12, 10, [], []);
  const g = arrived(none, []);
  assert.equal(hills_pod_place(g, none), 0, 'a place with no pod slot holds none');
});
