// The replay of step 9g, against the pin's own Station rules: a pod is taken to the Station and let go there (the Station's returnPod), the Companion docks, the pod is in its place's ground on the next expedition, and
// is found (a Call lifts it) and taken in; a released mibi's pod keeps its line (the adapter's side table) through the case and a crate back to the Station. Run: node --test src/platform/station-old-return.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pin, PIN_SKIP as T, NOW, store_new, station_acts } from '../../tools/rigs/station-pin.mjs';
import { station_open, station_offer, station_poll } from './station-old.mjs';
import { dock_offer, dock_take, dock_seat, dock_lift } from '../rules/dock.mjs';
import { expedition_start, expedition_press } from '../rules/expedition.mjs';
import { pods_take, pods_at } from '../rules/pods.mjs';
import { game_new, game_set_pos, game_here } from '../state/game.mjs';
import { dock_out_new, dock_in_new } from '../state/dock.mjs';
import { bay_seal } from '../state/bay.mjs';
import { hold_pod_put_her, hold_pod_set_id } from '../state/hold.mjs';
import { ACT_CONFIRM, ACT_CALL, EV_POD_RETURNED } from '../data/codes.mjs';
import { PHASE_PLACE } from '../data/expedition.mjs';
import { IDK_SLAB, IDK_RETURNED, HOW_SLAB, GROUND_POND } from '../data/hold.mjs';
import { set_build } from '../store/set.mjs';
import { set_files } from '../../parity/set-files.mjs';
import { NO_LOIKA } from '../data/night.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

const SLAB_NO = 4;
const GS = 960277674;

// A new game on the new-game set, with a slab pod of its start cell sealed in the first crate and the Companion docked once, so the Station has the pod in its tray.
function at_the_station() {
  const world = set_build(set_files(1)).world;
  const g = game_new();
  expedition_start(g, world);
  const cell = g.cursor;
  hold_pod_put_her(g.hold, 0, GROUND_POND, HOW_SLAB, 1, NO_LOIKA, 0, 0);
  hold_pod_set_id(g.hold, 0, LOIKA_KIND, IDK_SLAB, cell, SLAB_NO, cell, 0, GS);
  bay_seal(g.bay, g.hold, g.trip, 1, 0, 1, 1);
  g.hold.pod_n = 0;
  const store = store_new({ 'mb-save-v8': 'LIVE' });
  const ad = station_open(store, 'mbrw-', () => NOW, () => 0.5);
  const key = ad.keys.save(ad.id);
  const out = dock_out_new();
  const inn = dock_in_new();
  dock_seat(g);
  dock_offer(g, out);
  assert.equal(station_offer(ad, out), 0);
  station_acts(store, key, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  station_acts(store, key, (st, doc) => pin.openBay(st, doc, undefined, NOW));
  assert.equal(station_poll(ad, inn), 1);
  dock_take(g, inn);
  return { world, g, cell, store, ad, key, out, inn };
}

// What the Station says is read, applied, and the Companion's document written again, as main does.
function read_station(r) {
  const fresh = station_poll(r.ad, r.inn);
  if (fresh === 1) dock_take(r.g, r.inn);
  dock_offer(r.g, r.out);
  station_offer(r.ad, r.out);
  return fresh;
}

// Lifted, set out from the start cell and gone in: he stands in its place.
function into_place(r) {
  dock_lift(r.g);
  expedition_press(r.g, r.world, ACT_CONFIRM);
  expedition_press(r.g, r.world, ACT_CONFIRM);
  assert.equal(r.g.phase, PHASE_PLACE);
  assert.equal(r.g.cell, r.cell);
}

test('a pod let go at the Station is in its cell on the next expedition, found by a Call and taken in', T, () => {
  const r = at_the_station();
  const wid = JSON.parse(r.store.getItem(r.key)).wid;
  const pod_id = 'x' + wid + '-1:s:' + r.cell + ':s' + SLAB_NO;
  const let_go = station_acts(r.store, r.key, (st) => pin.returnPod(st, st.tray.find((p) => p.id === pod_id)));
  assert.equal(let_go.ok, true);
  assert.equal(station_poll(r.ad, r.inn), 1);
  assert.equal(r.inn.ret_n, 1);
  assert.deepEqual([r.inn.ret_seq[0], r.inn.ret_cell[0], r.inn.ret_ground[0], r.inn.ret_gs[0], r.inn.ret_shed[0]], [1, r.cell, GROUND_POND, GS, 0]);
  dock_take(r.g, r.inn);
  assert.equal(r.g.dock.pend_n, 1);
  assert.equal(r.g.ev_kind[r.g.ev_count - 1], EV_POD_RETURNED);
  dock_offer(r.g, r.out);
  station_offer(r.ad, r.out);
  assert.equal(station_poll(r.ad, r.inn), 1, 'the document says it was taken in; the same Station part reads without the pod now');
  assert.equal(r.inn.ret_n, 0);
  assert.equal(JSON.parse(r.store.getItem(r.key)).retSeen.length, 1);
  assert.equal(r.g.dock.pend_n, 1, 'one reading does not bury it twice or lose it');
  into_place(r);
  const pods = game_here(r.g).pod;
  assert.equal(pods.n, 1, 'the pod lies in its cell');
  assert.deepEqual([pods.idk[0], pods.gs[0], pods.ground[0]], [IDK_RETURNED, GS, GROUND_POND]);
  assert.equal(r.g.dock.pend_n, 0);
  const lv = r.world.lv[r.g.slot];
  const at = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => lv.grid.reach[(pods.y[0] + dy) * lv.grid.w + pods.x[0] + dx]);
  game_set_pos(r.g, pods.x[0] + at[0], pods.y[0] + at[1]);
  expedition_press(r.g, r.world, ACT_CALL);
  assert.equal(pods.out[0], 1, 'a Call beside it lifts it');
  assert.equal(pods_at(r.g, pods.x[0], pods.y[0]), 0);
  assert.equal(pods_take(r.g, 0), 1);
  assert.deepEqual([r.g.hold.pod_n, r.g.hold.pod_idk[0], r.g.hold.pod_gs[0], r.g.hold.pod_cell[0]], [1, IDK_RETURNED, GS, r.cell]);
});

test('a released mibi\'s pod keeps its line: its name and genome are the adapter\'s, and come back on the pod in the next crate', T, () => {
  const r = at_the_station();
  const genome = structuredClone(JSON.parse(r.store.getItem(r.key)).st.tray[0].genome);   // a whole genome record the core never sees: a valid one, from a pod the Station has made
  station_acts(r.store, r.key, (st) => { st.returned.push({ id: 'p77', sp: 0, g: 'rock', gs: 5150, k: String(r.cell), shed: 31, of: 'Mallow', genome }); });
  assert.equal(station_poll(r.ad, r.inn), 1);
  assert.equal(r.inn.ret_shed[0], 31);
  dock_take(r.g, r.inn);
  read_station(r);
  into_place(r);
  const pods = game_here(r.g).pod;
  assert.deepEqual([pods.idk[0], pods.ida[0]], [IDK_RETURNED, 31]);
  assert.equal(pods_take(r.g, 0), 1);
  bay_seal(r.g.bay, r.g.hold, r.g.trip, 2, 0, 1, 1);
  r.g.hold.pod_n = 0;
  dock_seat(r.g);
  read_station(r);
  const doc = JSON.parse(r.store.getItem(r.key));
  const row = doc.bay[0].pods[0];
  assert.deepEqual([row.id, row.shed, row.of, row.gs, row.g], ['r1', 31, 'Mallow', 5150, 'rock']);
  assert.deepEqual(row.genome, genome);
  station_acts(r.store, r.key, (st, d) => pin.dockKey(st, d, undefined, NOW + 5000));   // the Station's cradle lifts, then takes the Companion again
  station_acts(r.store, r.key, (st, d) => pin.dockKey(st, d, undefined, NOW + 6000));
  station_acts(r.store, r.key, (st, d) => pin.openBay(st, d, undefined, NOW + 6000));
  const tray = JSON.parse(r.store.getItem(r.key)).st.tray.find((p) => p.shed === 31);
  assert.ok(tray, 'the pod came to the Station\'s tray as its line');
  assert.deepEqual([tray.of, tray.gs, tray.genome], ['Mallow', 5150, genome]);
});
