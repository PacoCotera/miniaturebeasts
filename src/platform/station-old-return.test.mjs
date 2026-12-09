// The replay of step 9g, against the pin's own Station rules: a pod is taken to the Station and let go there (the Station's returnPod), the Companion docks, the pod is in its place's ground on the next expedition, and
// is found (a Call lifts it) and taken in; a released mibi's pod keeps its line (the adapter's side table) through the case and a crate back to the Station. Run: node --test src/platform/station-old-return.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { pin, PIN_SKIP as T, NOW, store_new, station_acts } from '../../tools/rigs/station-pin.mjs';
const SAVE = '{"format":0}';   // the save the dock carries: codec text, which the adapter does not read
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
  const game = game_new();
  expedition_start(game, world);
  const cell = game.cursor;
  hold_pod_put_her(game.hold, 0, { ground: GROUND_POND, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  hold_pod_set_id(game.hold, 0, { sp: LOIKA_KIND, idk: IDK_SLAB, ida: cell, idb: SLAB_NO, cell, name: 0, gs: GS });
  bay_seal(game.bay, game.hold, game.trip, { num: 1, day_end: 0, explored: 1, of: 1 });
  game.hold.pod_n = 0;
  const store = store_new({ 'mb-save-v8': 'LIVE' });
  const ad = station_open(store, 'mbrw-', () => NOW, () => 0.5);
  const key = ad.keys.save(ad.id);
  const out = dock_out_new();
  const inn = dock_in_new();
  dock_seat(game);
  dock_offer(game, out);
  assert.equal(station_offer(ad, out, SAVE), 0);
  station_acts(store, key, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  station_acts(store, key, (st, doc) => pin.openBay(st, doc, undefined, NOW));
  assert.equal(station_poll(ad, inn), 1);
  dock_take(game, inn);
  return { world, g: game, cell, store, ad, key, out, inn };
}

// What the Station says is read, applied, and the Companion's document written again, as main does.
function read_station(setup) {
  const fresh = station_poll(setup.ad, setup.inn);
  if (fresh === 1) dock_take(setup.g, setup.inn);
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  return fresh;
}

// Lifted, set out from the start cell and gone in: he stands in its place.
function into_place(setup) {
  dock_lift(setup.g);
  expedition_press(setup.g, setup.world, ACT_CONFIRM);
  expedition_press(setup.g, setup.world, ACT_CONFIRM);
  assert.equal(setup.g.phase, PHASE_PLACE);
  assert.equal(setup.g.cell, setup.cell);
}

test('a pod let go at the Station is in its cell on the next expedition, found by a Call and taken in', T, () => {
  const setup = at_the_station();
  const wid = JSON.parse(setup.store.getItem(setup.key)).wid;
  const pod_id = 'x' + wid + '-1:s:' + setup.cell + ':s' + SLAB_NO;
  const let_go = station_acts(setup.store, setup.key, (st) => pin.returnPod(st, st.tray.find((pod) => pod.id === pod_id)));
  assert.equal(let_go.ok, true);
  assert.equal(station_poll(setup.ad, setup.inn), 1);
  assert.equal(setup.inn.ret_n, 1);
  assert.deepEqual([setup.inn.ret_seq[0], setup.inn.ret_cell[0], setup.inn.ret_ground[0], setup.inn.ret_gs[0], setup.inn.ret_shed[0]], [1, setup.cell, GROUND_POND, GS, 0]);
  dock_take(setup.g, setup.inn);
  assert.equal(setup.g.dock.pend_n, 1);
  assert.equal(setup.g.ev_kind[setup.g.ev_count - 1], EV_POD_RETURNED);
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  assert.equal(station_poll(setup.ad, setup.inn), 1, 'the document says it was taken in; the same Station part reads without the pod now');
  assert.equal(setup.inn.ret_n, 0);
  assert.equal(JSON.parse(setup.store.getItem(setup.key)).retSeen.length, 1);
  assert.equal(setup.g.dock.pend_n, 1, 'one reading does not bury it twice or lose it');
  into_place(setup);
  const pods = game_here(setup.g).pod;
  assert.equal(pods.count, 1, 'the pod lies in its cell');
  assert.deepEqual([pods.idk[0], pods.gs[0], pods.ground[0]], [IDK_RETURNED, GS, GROUND_POND]);
  assert.equal(setup.g.dock.pend_n, 0);
  const lv = setup.world.lv[setup.g.slot];
  const at = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => lv.grid.reach[(pods.y[0] + dy) * lv.grid.width + pods.x[0] + dx]);
  game_set_pos(setup.g, pods.x[0] + at[0], pods.y[0] + at[1]);
  expedition_press(setup.g, setup.world, ACT_CALL);
  assert.equal(pods.out[0], 1, 'a Call beside it lifts it');
  assert.equal(pods_at(setup.g, pods.x[0], pods.y[0]), 0);
  assert.equal(pods_take(setup.g, 0), 1);
  const hold = setup.g.hold;
  assert.deepEqual([hold.pod_n, hold.pod_idk[0], hold.pod_gs[0], hold.pod_cell[0]], [1, IDK_RETURNED, GS, setup.cell]);
});

test('a released mibi\'s pod keeps its line: its name and genome are the adapter\'s, and come back on the pod in the next crate', T, () => {
  const setup = at_the_station();
  const genome = structuredClone(JSON.parse(setup.store.getItem(setup.key)).st.tray[0].genome);   // a whole genome record the core never sees: a valid one, from a pod the Station has made
  station_acts(setup.store, setup.key, (st) => { st.returned.push({ id: 'p77', sp: 0, g: 'rock', gs: 5150, k: String(setup.cell), shed: 31, of: 'Mallow', genome }); });
  assert.equal(station_poll(setup.ad, setup.inn), 1);
  assert.equal(setup.inn.ret_shed[0], 31);
  dock_take(setup.g, setup.inn);
  read_station(setup);
  into_place(setup);
  const pods = game_here(setup.g).pod;
  assert.deepEqual([pods.idk[0], pods.ida[0]], [IDK_RETURNED, 31]);
  assert.equal(pods_take(setup.g, 0), 1);
  bay_seal(setup.g.bay, setup.g.hold, setup.g.trip, { num: 2, day_end: 0, explored: 1, of: 1 });
  setup.g.hold.pod_n = 0;
  dock_seat(setup.g);
  read_station(setup);
  const doc = JSON.parse(setup.store.getItem(setup.key));
  const row = doc.bay[0].pods[0];
  assert.deepEqual([row.id, row.shed, row.of, row.gs, row.g], ['r1', 31, 'Mallow', 5150, 'rock']);
  assert.deepEqual(row.genome, genome);
  station_acts(setup.store, setup.key, (st, dock) => pin.dockKey(st, dock, undefined, NOW + 5000));   // the Station's cradle lifts, then takes the Companion again
  station_acts(setup.store, setup.key, (st, dock) => pin.dockKey(st, dock, undefined, NOW + 6000));
  station_acts(setup.store, setup.key, (st, dock) => pin.openBay(st, dock, undefined, NOW + 6000));
  const tray = JSON.parse(setup.store.getItem(setup.key)).st.tray.find((pod) => pod.shed === 31);
  assert.ok(tray, 'the pod came to the Station\'s tray as its line');
  assert.deepEqual([tray.of, tray.gs, tray.genome], ['Mallow', 5150, genome]);
});
