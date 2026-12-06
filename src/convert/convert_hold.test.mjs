// Tests of the converter's hold half (rewrite-d1-pods-1): the pods lying, the pods and samples in the case, the Bay's crates and the trips of an old save, and the step a pod that lies in the way refuses.
// Synthetic saves only (fixtures.mjs). Run: node --test src/convert/convert_hold.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { save_convert } from './convert.mjs';
import { fix_v10_stock, fix_v10_idle, fix_v10_afoot } from '../../tools/rigs/convert-fixtures.mjs';
import { SAVE_OK, SAVE_ERR_SIZE, SAVE_ERR_FIELD } from '../data/save-limits.mjs';
import { IDK_NIGHT, IDK_GROUND, IDK_LAID, HOW_GROUND, GOT_NONE, WORLD_POD_MAX, POD_MAX } from '../data/hold.mjs';
import { NO_LOIKA, HOW_NIGHT } from '../data/night.mjs';
import { TRIP_MAX } from '../data/dock.mjs';
import { set_build, SET_OK } from '../store/set.mjs';
import { set_files } from '../../parity/set-files.mjs';
import { game_new } from '../state/game.mjs';
import { resume_open } from '../rules/resume.mjs';
import { expedition_press } from '../rules/expedition.mjs';
import { ACT_CONFIRM, ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT, MSG_BLOCK_POD } from '../data/codes.mjs';

const conv = (o) => save_convert(o, Date.UTC(2026, 11, 1));
const unlisted = (out) => out.dropped.filter((d) => !d.listed).map((d) => d.field);
const count = (out, field) => { const d = out.dropped.find((x) => x.field === field); return d ? d.count : 0; };

test('a night pod lying in a place is kept with her id, her bed, the night it closed in and whether a Call showed it; buried, hidden and cave pods are counted', () => {
  const out = conv(fix_v10_stock());
  assert.equal(out.err, SAVE_OK);
  const r = out.record, at = 100 * WORLD_POD_MAX;
  assert.equal(r.pl_pod_n[100], 1);
  assert.deepEqual([r.pl_pod_x[at], r.pl_pod_y[at], r.pl_pod_ground[at], r.pl_pod_how[at], r.pl_pod_loika[at], r.pl_pod_bx[at], r.pl_pod_by[at], r.pl_pod_out[at]], [7, 5, 0, HOW_NIGHT, 57, 7, 5, 0]);
  assert.deepEqual([r.pl_pod_idk[at], r.pl_pod_ida[at], r.pl_pod_sp[at], r.pl_pod_night[at]], [IDK_NIGHT, 57, 0, r.exp_nights]);
  const dug = 247 * WORLD_POD_MAX;
  assert.equal(r.pl_pod_n[247], 1);
  assert.deepEqual([r.pl_pod_x[dug], r.pl_pod_y[dug], r.pl_pod_ground[dug], r.pl_pod_how[dug], r.pl_pod_loika[dug], r.pl_pod_out[dug], r.pl_pod_sp[dug], r.pl_pod_idk[dug]], [4, 6, 2, HOW_GROUND, NO_LOIKA, 1, 1, IDK_LAID]);
  assert.equal(r.pl_pod_n[282], 0);   // x -1: no tile yet, it waits in the dock's list
  const hid = 105 * WORLD_POD_MAX;
  assert.equal(r.pl_pod_n[105], 1);   // hidden and buried, on its tile: kept so
  assert.deepEqual([r.pl_pod_x[hid], r.pl_pod_y[hid], r.pl_pod_hid[hid], r.pl_pod_bur[hid], r.pl_pod_out[hid]], [3, 3, 1, 1, 0]);
  assert.deepEqual([r.pl_pod_hid[at], r.pl_pod_bur[at], r.pl_pod_hid[dug], r.pl_pod_bur[dug]], [0, 0, 0, 1]);   // the dug one lies in sight and keeps its bur
  assert.deepEqual([r.pend_count, r.pend_cell[0], r.pend_ret[0] > 0, r.pend_shed[0]], [1, 282, true, 0]);
  assert.equal(count(out, 'regions[].map.pods (in a cave)'), 1);
});

test('more than eight pods waiting for a first visit are all kept, in the old save\'s order, with a returned one\'s shed number', () => {
  const old = fix_v10_stock();
  for (let i = 0; i < 28; i++) {
    const pod = { id: 'r' + (500 + i), k: String(100 + (i % 3)), x: -1, y: -1, sp: 2, h: 1, bur: 1, g: 'meadow', how: 'ground' };
    if (i === 5) pod.shed = 41;
    old.regions[0].map.pods.push(pod);
  }
  const out = conv(old);
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.equal(r.pend_count, 29);   // the stock save's own waiting pod, then the 28
  assert.deepEqual([r.pend_ret[1], r.pend_ret[28], r.pend_cell[1], r.pend_cell[3], r.pend_sp[1]], [500, 527, 100, 102, 2]);
  assert.equal(r.pend_shed[6], 41);
  assert.deepEqual(unlisted(out), []);
});

test('the pods and samples in the case are kept, with the place and the part of day each was taken in', () => {
  const r = conv(fix_v10_stock()).record;
  assert.equal(r.hold_pod_n, 2);
  assert.deepEqual([r.hold_pod_ground[0], r.hold_pod_how[0], r.hold_pod_day[0], r.hold_pod_loika[0], r.hold_pod_bx[0], r.hold_pod_by[0]], [0, HOW_NIGHT, 1, 16, 21, 9]);
  assert.deepEqual([r.hold_pod_idk[0], r.hold_pod_ida[0], r.hold_pod_gs[0], r.hold_pod_cell[0], r.hold_pod_part[0], r.hold_pod_land[0]], [IDK_NIGHT, 16, 2762527369, 12, 5, 0]);
  assert.deepEqual([r.hold_pod_sp[1], r.hold_pod_ground[1], r.hold_pod_how[1], r.hold_pod_loika[1], r.hold_pod_idk[1], r.hold_pod_idb[1], r.hold_pod_cell[1], r.hold_pod_part[1], r.hold_pod_day[1]], [2, 3, HOW_GROUND, NO_LOIKA, IDK_GROUND, 5, 164, GOT_NONE, 2]);
  assert.equal(r.hold_sample_n, 2);
  assert.deepEqual([r.hold_sample_item[0], r.hold_sample_from[0], r.hold_sample_id[0]], [2, 16, parseInt('af8s9i', 36)]);
  assert.deepEqual([r.hold_sample_item[1], r.hold_sample_from[1], r.hold_sample_id[1]], [1, 50, parseInt('8wgc84', 36)]);
});

test('the Bay\'s crate is kept whole: its end of the day, supplies, pod, sample, species met and the world\'s events', () => {
  const r = conv(fix_v10_stock()).record;
  assert.equal(r.bay_n, 1);
  assert.deepEqual([r.bay_num[0], r.bay_trip[0], r.bay_turn[0], r.bay_mat[0], r.bay_mat[1], r.bay_mat[2], r.bay_explored[0], r.bay_of[0]], [2, 1, 3, 4, 5, 6, 10, 19]);
  assert.deepEqual([r.bay_pod_n[0], r.bay_pod_ground[0], r.bay_pod_how[0], r.bay_pod_day[0], r.bay_pod_loika[0], r.bay_pod_idk[0], r.bay_pod_ida[0], r.bay_pod_part[0], r.bay_pod_land[0], r.bay_pod_cell[0]], [1, 2, HOW_NIGHT, 1, 96, IDK_NIGHT, 96, 4, 2, 190]);
  assert.deepEqual([r.bay_sample_n[0], r.bay_sample_item[0], r.bay_sample_from[0], r.bay_sample_id[0]], [1, 3, 85, parseInt('warbam', 36)]);
  assert.deepEqual([r.bay_met_n[0], r.bay_met[0], r.bay_met[1], r.bay_met[2]], [3, 1, 2, 0]);
  assert.deepEqual([r.bay_ev_n[0], r.bay_ev_kind[0], r.bay_ev_kind[1], r.bay_ev_kind[2]], [3, 5, 6, 8]);
  assert.deepEqual([r.bay_ev_place[0], r.bay_ev_place[1], r.bay_ev_place[2], r.bay_ev_who[0], r.bay_ev_who[1], r.bay_ev_amt[2]], [0, 6, 1, 2, -1, 2]);
});

test('the trips are the last ones the record waits with, the oldest counted as dropped', () => {
  const out = conv(fix_v10_stock());
  const r = out.record;
  assert.equal(r.trip_count, TRIP_MAX);
  assert.deepEqual([r.trip_num[0], r.trip_num[TRIP_MAX - 1], r.trip_partner[0], r.trip_places[0], r.trip_places[1], r.trip_storm[0], r.trip_storm[2]], [4, 11, -1, 8, 5, 0, 1]);
  assert.equal(count(out, 'trips (the oldest, past the ones the record waits with)'), 3);
});

test('everything the stock leaves is named in the table of what is dropped', () => {
  assert.deepEqual(unlisted(conv(fix_v10_stock())), []);
});

test('the hold between expeditions is the case when none is under way', () => {
  const s = fix_v10_idle();
  s.hold = { e: 1, d: 2, s: 3, pods: [{ id: 'p5', sp: 0, g: 'pond', how: 'ground', bur: 0, gs: 7, k: '12' }], samples: [{ id: 'saf8s9i', lo: 16, name: 'Clover', sp: 0, habit: 'calm', item: 'whisker', chapter: 'face', turn: 0 }] };
  const out = conv(s);
  assert.equal(out.err, SAVE_OK);
  const r = out.record;
  assert.deepEqual([r.cargo_e, r.cargo_d, r.cargo_s, r.hold_pod_n, r.hold_pod_ground[0], r.hold_sample_n, r.hold_sample_item[0]], [1, 2, 3, 1, 1, 1, 2]);
  assert.deepEqual(unlisted(out), []);
});

test('a pod row that is not a pod, too many pods in a place or too many crates are refused, never cut', () => {
  const bad = fix_v10_stock();
  bad.exp.cargo.pods[0].g = 'ice';
  assert.equal(conv(bad).err, SAVE_ERR_FIELD);
  const crowd = fix_v10_stock();
  for (let i = 0; i < WORLD_POD_MAX; i++) crowd.regions[0].map.pods.push({ id: 'p' + (20 + i), k: '100', x: i, y: 1, sp: 0, h: 0, g: 'meadow', how: 'ground' });
  assert.equal(conv(crowd).err, SAVE_ERR_SIZE);
  const heavy = fix_v10_stock();
  heavy.exp.cargo.pods = [0, 1, 2, 3].map((i) => ({ id: 'p' + i, sp: 0, g: 'meadow', how: 'ground', k: '1' }));
  assert.ok(POD_MAX < 4);
  assert.equal(conv(heavy).err, SAVE_ERR_SIZE);
  const full = fix_v10_stock();
  full.bay = [full.bay[0], full.bay[0], full.bay[0], full.bay[0]];
  assert.equal(conv(full).err, SAVE_ERR_SIZE);
});

const built = set_build(set_files(1));
assert.equal(built.err, SET_OK);

// The game of seed 1 on its first place, one step toward `dir` taken or not.
function first_place(dir) {
  const g = game_new();
  const rec = conv(fix_v10_idle()).record;
  rec.seed = 1;
  assert.equal(resume_open(rec, g, built.world), SAVE_OK);
  expedition_press(g, built.world, ACT_CONFIRM);
  expedition_press(g, built.world, ACT_CONFIRM);
  const at = [g.cell, g.x, g.y, g.facing];
  expedition_press(g, built.world, dir);
  return { at, to: [g.x, g.y], g };
}

test('a pod lying on the tile in front blocks the step: "A pod is there", nothing spent, he stays', () => {
  const dirs = [ACT_UP, ACT_DOWN, ACT_LEFT, ACT_RIGHT];
  let free = null;
  for (const d of dirs) { const t = first_place(d); if (t.to[0] !== t.at[1] || t.to[1] !== t.at[2]) { free = { d, t }; break; } }
  assert.ok(free, 'a free tile beside the first place\'s start');
  const old = fix_v10_afoot();
  old.seed = 1; old.regions[0].seed = 1;
  const [cell, x, y] = free.t.at;
  old.exp.pos = cell; old.exp.patch = { key: String(cell), x, y, dir: 'up' };
  old.regions[0].map.pods = [{ id: 'p3', k: String(cell), x: free.t.to[0], y: free.t.to[1], sp: 0, h: 0, g: 'meadow', how: 'ground' }];
  old.regions[0].map.cr = [];
  old.regions[0].map.seen.tile = { [String(cell)]: new Array(28).fill(4294967295) };   // the tile is in sight: a thing under the veil is not named
  const out = conv(old);
  assert.equal(out.err, SAVE_OK);
  const g = game_new();
  assert.equal(resume_open(out.record, g, built.world), SAVE_OK);
  const spent = g.spent;
  expedition_press(g, built.world, free.d);
  assert.deepEqual([g.x, g.y], [x, y]);
  assert.equal(g.msg_kind, MSG_BLOCK_POD);
  assert.equal(g.spent, spent);
});

test('the sleeper in a crate is home: the realm does not make her again', () => {
  const old = fix_v10_stock();
  old.exp = null; old.phase = 'map'; old.seed = 1; old.regions[0].seed = 1;
  const out = conv(old);
  assert.equal(out.err, SAVE_OK);
  const g = game_new();
  const rec = out.record;
  assert.equal(resume_open(rec, g, built.world), SAVE_OK);
  assert.equal(g.night.home[96], g.bay.num[0]);   // the expedition of the crate her pod is in
  assert.equal(g.night.home[57], 0);
});
