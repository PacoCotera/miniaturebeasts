// The adapter against the pin's own rules (step 9c2): the rewrite's dock_out goes into the shared save, the Station's own `dockKey`, `openCrates` and `mergeCare` (the pin, commit f901589, unpacked read-only by
// parity/ref-unpack.sh) run on that save, and what they leave in the Station's part comes back as dock_in and is applied. No browser. The test is skipped with a plain line when the pin is not unpacked.
// Run: node --test src/platform/station-old.test.mjs     (MB_PIN=<folder of prototypes/> if the pin is elsewhere than .scratch/refx)
import test from 'node:test';
import { TUIKIS_NAMES } from '../data/loika-names.mjs';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  station_open, station_offer, station_poll, station_keys, OLD_WROTE, OLD_HELD_NEWER, OLD_HELD_BROKEN, OLD_FAILED,
  OLD_BAD_OUT, OLD_OTHER_REALM
} from './station-old.mjs';
import { station_doc_make, station_other_realm } from './station-old-out.mjs';
import { dock_offer, dock_take, dock_seat, dock_lift } from '../rules/dock.mjs';
import { game_new, game_set_target } from '../state/game.mjs';
import { own_marks_put } from '../state/own-marks.mjs';
import { dock_out_new, dock_in_new } from '../state/dock.mjs';
import { bay_seal, trip_set_seed, trip_met_add } from '../state/bay.mjs';
import {
  hold_pod_put_her, hold_pod_set_id, hold_pod_set_got, hold_set_mat, hold_sample_put,
  hold_sample_set_whose } from '../state/hold.mjs';
import { EV_CRATES_TAKEN, EV_MIBI_HOME, EV_CARRY_TOOK, EV_CARRY_REFUSED } from '../data/codes.mjs';
import { IDK_SLAB, IDK_NIGHT, HOW_SLAB, MAT_E, MAT_D, MAT_S, ITEM_WHISKER, ITEM_CLAW } from '../data/hold.mjs';
import { WEV_FRUIT, WEV_QUIET, WEV_MAX } from '../data/cargo.mjs';
import { REFUSE_FULL, NAME_MAX, MIBI_ELDER_BIT } from '../data/dock.mjs';
import { NO_LOIKA } from '../data/night.mjs';
const TUIKIS_KIND = 1;
const TUIKIS_NAME = 256 + 3;   // a night pod of a named Tuikis: her name number holds her kind (the Tuikis table's third name)
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

const HERE = new URL('../../.scratch/refx/prototypes/station/src/state.mjs', import.meta.url).pathname;
const FALLBACK = '/home/mb/mb/miniaturebeasts-rewrite/.scratch/refx/prototypes/station/src/state.mjs';
const PIN = process.env.MB_PIN ? process.env.MB_PIN + '/station/src/state.mjs' : existsSync(HERE) ? HERE : FALLBACK;
const pin = existsSync(PIN) ? await import(PIN) : null;
if (pin) {   // the species frames, as the Station's own tests load them (the page fetches them)
  const root = dirname(dirname(dirname(PIN)));
  const dir = join(root, 'species/frames/language');
  const genome = await import(join(root, 'station/src/genome.mjs'));
  const files = readdirSync(dir).filter((file) => file.startsWith('species-'));
  genome.setFrames(files.map((file) => JSON.parse(readFileSync(join(dir, file), 'utf8'))));
}
const PIN_OPTIONS = { skip: pin ? false : 'the pin is not unpacked (parity/ref-unpack.sh): the Station\'s own rules are not here' };
const SEED = 4242;
const NOW = 1790000000000;
const SAVE = '{"format":0}';   // the Companion's save as the dock carries it: its codec text, which the adapter does not read
const ROW = NAME_MAX + 1;

// A store that remembers every key it was asked for. It has no remove: an adapter that deleted a key would have nothing to call.
function store_new(start) {
  const map = new Map(Object.entries(start || {}));
  const asked = [];
  return { map, asked, getItem(k) { asked.push(k); return map.has(k) ? map.get(k) : null; }, setItem(k, value) { asked.push(k); map.set(k, String(value)); } };
}

// A rewrite state with two crates sealed: a slab pod, a night pod of hers with a sample, supplies, species met and the world's events.
function game_with_crates() {
  const game = game_new();
  trip_set_seed(game.trip, SEED);
  game.trip.turn = 7; game.trip.camps = 0;
  hold_set_mat(game.hold, MAT_E, 3);
  hold_set_mat(game.hold, MAT_D, 5);
  hold_set_mat(game.hold, MAT_S, 2);
  hold_pod_put_her(game.hold, 0, { ground: 1, how: HOW_SLAB, day: 1, loika: NO_LOIKA, bx: 0, by: 0 });
  hold_pod_set_id(game.hold, 0, { sp: LOIKA_KIND, idk: IDK_SLAB, ida: 211, idb: 4, cell: 211, name: 0, gs: 960277674 });
  hold_pod_set_got(game.hold, 0, 3, 1);   // taken in the afternoon, in a place of pond ground
  hold_pod_put_her(game.hold, 1, { ground: 3, how: 2, day: 1, loika: 94, bx: 5, by: 6 });
  hold_pod_set_id(game.hold, 1, { sp: LOIKA_KIND, idk: IDK_NIGHT, ida: 94, idb: 0, cell: 196, name: 34, gs: 4000000001 });
  hold_pod_put_her(game.hold, 2, { ground: 3, how: 2, day: 1, loika: 95, bx: 7, by: 6 });
  hold_pod_set_id(game.hold, 2, { sp: TUIKIS_KIND, idk: IDK_NIGHT, ida: 95, idb: 0, cell: 196, name: TUIKIS_NAME, gs: 4000000002 });
  game.hold.pod_n = 3;
  hold_sample_set_whose(game.hold, hold_sample_put(game.hold, ITEM_WHISKER, 94, 123456789), TUIKIS_NAME, TUIKIS_KIND);
  hold_sample_set_whose(game.hold, hold_sample_put(game.hold, ITEM_CLAW, 95, 223456789), TUIKIS_NAME, TUIKIS_KIND);   // her shed scale
  trip_met_add(game.trip, LOIKA_KIND);
  const at = bay_seal(game.bay, game.hold, game.trip, { num: 1, day_end: 0, explored: 2, of: 3 });
  // The crate carries the events a converted save gives it: no rule seals any.
  game.bay.ev_n[at] = 2;
  game.bay.ev_kind.set([WEV_FRUIT, WEV_QUIET], at * WEV_MAX);
  game.bay.ev_place.set([2, 0], at * WEV_MAX);
  game.bay.ev_who.set([-1, -1], at * WEV_MAX);
  game.bay.ev_amt.set([3, 0], at * WEV_MAX);
  game.hold.pod_n = 0;
  game.hold.sample_n = 0;
  hold_set_mat(game.hold, MAT_E, 4);
  hold_pod_put_her(game.hold, 0, { ground: 0, how: HOW_SLAB, day: 2, loika: NO_LOIKA, bx: 0, by: 0 });
  hold_set_mat(game.hold, MAT_D, 0);
  hold_set_mat(game.hold, MAT_S, 0);
  hold_pod_set_id(game.hold, 0, { sp: LOIKA_KIND, idk: IDK_SLAB, ida: 17, idb: 1, cell: 17, name: 0, gs: 55 });
  bay_seal(game.bay, game.hold, game.trip, { num: 2, day_end: 1, explored: 1, of: 3 });
  game.exp_n = 3;
  return game;
}

function ready() {
  const game = game_with_crates();
  const store = store_new({ 'mb-save-v8': 'LIVE', 'mb-station-companions': 'LIVE', 'mb-options': 'LIVE' });
  const ad = station_open(store, 'mbrw-', () => NOW, () => 0.5);
  const out = dock_out_new();
  const inn = dock_in_new();
  return { g: game, store, ad, out, inn, key: ad.keys.save(ad.id) };
}

// The Station's own part of the save, as the pin makes and keeps it: read the stored document, run `fn(st, sv)` on its part (fresh at the first read, as `adopt` does), write it back with the Companion's fields as stored.
function station_acts(setup, fn) {
  const sv = JSON.parse(setup.store.getItem(setup.key));
  if (!sv.st || sv.st.wid !== sv.wid) sv.st = pin.freshSt(sv.wid, sv.turn || 0, NOW);
  sv.st = pin.normalize(pin.migrate(sv.st, NOW, sv), NOW);
  const result = fn(sv.st, sv);
  setup.store.setItem(setup.key, JSON.stringify(sv));
  return result;
}

test('the document has the fields of the reference Companion and a Station that docks on it opens the crates whole', PIN_OPTIONS, () => {
  const setup = ready();
  dock_seat(setup.g);
  dock_offer(setup.g, setup.out);
  assert.equal(station_offer(setup.ad, setup.out, SAVE), OLD_WROTE);
  const sv = JSON.parse(setup.store.getItem(setup.key));
  assert.equal(sv.v, 10);
  assert.equal(sv.wid, 'w' + SEED.toString(36));
  assert.match(sv.companionId, /^c[0-9a-z]{12}$/);
  assert.deepEqual(sv.bay.map((crate) => crate.id), ['x' + sv.wid + '-1', 'x' + sv.wid + '-2c1']);
  assert.deepEqual(sv.bay[0].pods[0].got, { d: 1, part: 'afternoon', place: 'pond edge' }, 'the crate carries the part of day and the place a pod was taken in');
  assert.deepEqual(sv.bay[0].pods[1].got, { d: 1 }, 'a pod with no part or place kept says only its expedition');
  assert.deepEqual([sv.bay[0].samples[0].name, sv.bay[0].samples[0].sp], [TUIKIS_NAMES[2], TUIKIS_KIND]);
  assert.equal(pin.hasWorld(sv), true);
  const docked = station_acts(setup, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  assert.equal(docked.ok, true);
  assert.equal(docked.crossed, 2);
  const opened = station_acts(setup, (st, doc) => pin.openBay(st, doc, undefined, NOW));
  assert.equal(opened.ok, true);
  const st = JSON.parse(setup.store.getItem(setup.key)).st;
  assert.equal(st.accepted.length, 2);
  assert.deepEqual([st.e, st.d, st.s].map((count, i) => count - [pin.START.e, pin.START.d, pin.START.s][i]), [3 + 4, 5, 2]);
  const slab = st.tray.find((piece) => piece.id === 'x' + sv.wid + '-1:s:211:s4');
  assert.ok(slab, 'the slab pod came to the tray under its reference id: ' + st.tray.map((piece) => piece.id).join(' '));
  assert.deepEqual([slab.gs, slab.how, slab.g, slab.k], [960277674, 'slab', 'pond', '211']);
  const night = st.tray.find((piece) => piece.id === 'x' + sv.wid + '-1:n94');
  assert.deepEqual([night.gs, night.how, night.nm], [4000000001, 'night', 'Mallow']);
  const tuikis = st.tray.find((piece) => piece.id === 'x' + sv.wid + '-1:n95');
  assert.deepEqual([tuikis.gs, tuikis.how, tuikis.nm, tuikis.sp], [4000000002, 'night', TUIKIS_NAMES[2], 1],
    'her pod opens as a Tuikis with her name');
  assert.equal(st.samples.length, 2);
  assert.deepEqual([st.samples[0].item, st.samples[0].habit, st.samples[0].chapter, st.samples[0].lo, st.samples[0].id], ['whisker', 'calm', 'face', 94, 'x' + sv.wid + '-1:s' + (123456789).toString(36)]);
  const scale = st.samples[1];
  assert.deepEqual([scale.item, scale.habit, scale.chapter, scale.lo], ['scale', 'dig', 'legs-tail', 95],
    'a Tuikis\'s claw-coded keepsake is her shed scale');
  assert.deepEqual(st.metIds, ['S01']);
  assert.equal(st.turn, 7);
});

test('the crates leave the Bay once, and a record read twice or applied twice changes nothing', PIN_OPTIONS, () => {
  const setup = ready();
  dock_seat(setup.g);
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  assert.equal(station_poll(setup.ad, setup.inn), 0, 'no Station part yet');
  station_acts(setup, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  assert.equal(station_poll(setup.ad, setup.inn), 1);
  assert.deepEqual([setup.inn.dock_n, setup.inn.docked, setup.inn.taken_n, setup.inn.taken_num[0], setup.inn.taken_trip[0], setup.inn.taken_num[1], setup.inn.taken_trip[1]], [1, 1, 2, 1, 0, 2, 1]);
  assert.equal(setup.inn.probe_seq, 1);
  assert.equal(station_poll(setup.ad, setup.inn), 0, 'the same words are dropped');
  dock_take(setup.g, setup.inn);
  assert.equal(setup.g.bay.count, 0);
  assert.equal(setup.g.dock.dock_seen, 1);
  assert.equal(setup.g.ev_kind[0], EV_CRATES_TAKEN);
  assert.deepEqual([setup.g.ev_a[0], setup.g.ev_b[0]], [2, 4]);
  const before = JSON.stringify([setup.g.dock, setup.g.bay.count]);
  dock_take(setup.g, setup.inn);
  assert.equal(JSON.stringify([setup.g.dock, setup.g.bay.count]), before);
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  assert.equal(JSON.parse(setup.store.getItem(setup.key)).bay.length, 0);
  assert.equal(JSON.parse(setup.store.getItem(setup.key)).dockSeen, 1);
});

test('a plan an old Station left in the file is not read: the lift keeps the target and the marks the walk set', PIN_OPTIONS, () => {
  const setup = ready();
  game_set_target(setup.g, 33);
  own_marks_put(setup.g.own_marks, 5, 2, 3, 1);
  dock_seat(setup.g);
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  station_acts(setup, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  station_poll(setup.ad, setup.inn);
  dock_take(setup.g, setup.inn);
  dock_lift(setup.g);
  station_acts(setup, (st, doc) => {
    pin.dockKey(st, doc, undefined, NOW + 1000);
    st.plan = { dockN: st.dockN, target: -1, marks: [] };
  });
  assert.equal(station_poll(setup.ad, setup.inn), 1);
  dock_take(setup.g, setup.inn);
  assert.equal(setup.g.target, 33, 'the target set on the walk stays');
  assert.equal(setup.g.own_marks.count, 1, 'and his mark');
});

test('an old dock count changes nothing but the crates the Station took', PIN_OPTIONS, () => {
  const setup = ready();
  dock_seat(setup.g);
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  station_acts(setup, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  station_poll(setup.ad, setup.inn);
  dock_take(setup.g, setup.inn);
  dock_lift(setup.g);
  station_acts(setup, (st, doc) => pin.dockKey(st, doc, undefined, NOW + 1000));
  assert.equal(station_poll(setup.ad, setup.inn), 1);
  assert.equal(setup.inn.docked, 0, 'the Station says lifted');
  assert.equal(setup.inn.dock_n, 1);
  dock_take(setup.g, setup.inn);
  assert.equal(setup.g.dock.seated, 0);
  assert.equal(setup.g.dock.dock_seen, 1);
  assert.equal(setup.g.dock.probe_seen, 1);
});

test('a mibi hatched at the Station comes home with its name, and a request to take her along is answered and refused by the Companion\'s own rules', PIN_OPTIONS, () => {
  const setup = ready();
  dock_seat(setup.g);
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  station_acts(setup, (st, doc) => {
    pin.dockKey(st, doc, undefined, NOW);
    for (const id of [1, 2, 3, 4]) st.mibis.push({ id, name: id === 1 ? 'Pippin' : 'Mibi' + id, sp: 0, species: 'S01', gs: 9, born: 7, since: NOW, roomSince: NOW, growAt: NOW + 7200000, from: { n: 1, g: 'pond', how: 'slab' }, mem: null, outings: 0, notches: 0, bonded: false, released: false });
    st.carryReqs.push({ seq: 1, op: 'add', id: 1 });
    st.carryReqs.push({ seq: 2, op: 'add', id: 2 });
    st.carryReqs.push({ seq: 3, op: 'add', id: 3 });
    st.carryReqs.push({ seq: 4, op: 'add', id: 4 });
    st.carrySeq = 4;
    st.mibis[1].vigour = 60;   // the Station's vigour in percent; the second is an elder
    st.mibis[1].elder = { turn: 5, through: null, throughName: null };
  });
  assert.equal(station_poll(setup.ad, setup.inn), 1);
  assert.equal(setup.inn.mibi_n, 4);
  const bytes = setup.inn.mibi_vigour;
  assert.deepEqual([bytes[0], bytes[1]], [0, 60 | MIBI_ELDER_BIT], 'a mibi with none counts as full (0); an elder has the bit');
  assert.equal(setup.inn.req_n, 4);
  assert.equal(setup.inn.mibi_grow_at[0], Math.floor((NOW + 7200000) / 1000));
  dock_take(setup.g, setup.inn);
  assert.equal(setup.g.dock.mibi_n, 4);
  const kept = setup.g.dock;
  assert.deepEqual([kept.mibi_vigour[1], kept.mibi_vigour[0]], [60 | MIBI_ELDER_BIT, 0], 'the Companion keeps them with her');
  assert.equal(String.fromCharCode(...setup.g.dock.mibi_name.slice(0, 6)), 'Pippin');
  assert.equal(setup.g.dock.mibi_name[6], 0);
  assert.deepEqual(Array.from(setup.g.dock.carried.slice(0, 3)), [1, 2, 3]);
  assert.equal(setup.g.dock.carried_n, 3);
  assert.equal(setup.g.dock.carry_seen, 4);
  assert.deepEqual([setup.g.dock.refused_n, setup.g.dock.refused_id[0], setup.g.dock.refused_why[0]], [1, 4, REFUSE_FULL]);
  const kinds = [];
  for (let i = 0; i < setup.g.ev_count; i++) kinds.push(setup.g.ev_kind[i]);
  assert.ok(kinds.includes(EV_MIBI_HOME) && kinds.includes(EV_CARRY_TOOK) && kinds.includes(EV_CARRY_REFUSED));
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  const sv = JSON.parse(setup.store.getItem(setup.key));
  assert.deepEqual(sv.carried, [1, 2, 3]);
  assert.equal(sv.carrySeen, 4);
  assert.deepEqual(sv.carryRefused, [{ seq: 4, id: 4, why: 'full' }]);
  assert.deepEqual(pin.carriedIds(sv.st, sv), [1, 2, 3], 'the Station reads the same carried set');
  assert.equal(pin.carryRefusal(sv.st, sv).name, 'Mibi4');
  assert.equal(pin.pendingCarry(sv.st, sv).length, 0, 'every request is answered');
  assert.equal(sv.mibis.find((mibi) => mibi.id === 1).name, 'Pippin', 'a mibi row keeps the Station\'s name');
});

test('the care a mibi earned is merged by the Station once and never goes back', PIN_OPTIONS, () => {
  const setup = ready();
  dock_seat(setup.g);
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  station_acts(setup, (st, doc) => {
    pin.dockKey(st, doc, undefined, NOW);
    st.mibis.push({ id: 1, name: 'Pip', sp: 0, species: 'S01', gs: 9, born: 7, since: NOW, from: { n: 1, g: 'pond', how: 'slab' }, mem: null, outings: 0, notches: 0, bonded: false, released: false });
  });
  station_poll(setup.ad, setup.inn);
  dock_take(setup.g, setup.inn);
  dock_offer(setup.g, setup.out);
  setup.out.care_outings[0] = 2;
  setup.out.care_notches[0] = 1;
  setup.out.care_plays[0] = 3;
  setup.out.care_grown[0] = 9;
  setup.out.care_bonded[0] = 1;
  setup.out.care_habits[0] = 1;
  setup.out.care_mem[0] = 3;
  station_offer(setup.ad, setup.out, SAVE);
  station_acts(setup, (st, doc) => pin.dockKey(st, doc, undefined, NOW));   // lift
  station_acts(setup, (st, doc) => pin.dockKey(st, doc, undefined, NOW));   // dock again: the care is taken in
  const mibi = JSON.parse(setup.store.getItem(setup.key)).st.mibis[0];
  assert.deepEqual([mibi.outings, mibi.notches, mibi.plays, mibi.grownTurn, mibi.bonded, mibi.mem], [2, 1, 3, 9, true, 'wood']);
  assert.deepEqual(pin.habitsOf(mibi), ['calm'], 'the habits of a care row are recorded at the dock');
  setup.out.care_outings[0] = 0;
  station_offer(setup.ad, setup.out, SAVE);
  station_acts(setup, (st, doc) => pin.mergeCare(st, doc));
  assert.equal(JSON.parse(setup.store.getItem(setup.key)).st.mibis[0].outings, 2, 'a smaller number never takes one back');
});

test('the Station\'s part is kept exactly as stored, and the world\'s trips are kept without doubles', PIN_OPTIONS, () => {
  const setup = ready();
  dock_seat(setup.g);
  dock_offer(setup.g, setup.out);
  setup.out.trip_n = 1;
  setup.out.trip_num[0] = 2;
  setup.out.trip_places[0] = 0b10101;
  setup.out.trip_days[0] = 3;
  setup.out.trip_walked[0] = 7;
  setup.out.trip_habits[0] = 1 << 2 | 1 << 6;   // the habit rows noted: a Loika's calm and a Tuikis's glow
  setup.out.trip_carried_n[0] = 0;
  const names = [['Hollow Tree', 'Split Stone']], kinds = [[0, 2]];
  station_offer(setup.ad, setup.out, SAVE, [], { names, kinds });
  station_acts(setup, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  const stored = JSON.parse(setup.store.getItem(setup.key));
  const part = JSON.stringify(stored.st);
  station_offer(setup.ad, setup.out, SAVE, [], { names, kinds });
  const again = JSON.parse(setup.store.getItem(setup.key));
  assert.equal(JSON.stringify(again.st), part, 'the part is the bytes the Station wrote');
  assert.deepEqual(again.trips,
    [{ v: 1, n: 2, partner: null, places: ['meadow', 'rock', 'cave'], storm: false, days: 3, walked: 7,
      habits: [2, 6], landmarks: ['Hollow Tree', 'Split Stone'], landmark_kinds: [0, 2], carried: [] }]);
  assert.deepEqual(Object.keys(again).filter((k) => k !== 'st'), Object.keys(stored).filter((k) => k !== 'st'));
  const other = station_doc_make(setup.out, { st: { wid: 'w-other' }, trips: [] }, { id: setup.ad.id, at: NOW }, SAVE);
  assert.equal(other.st, undefined, 'a part of another world is left out, as the reference does');
});

test('the adapter reads and writes two keys of the staged prefix and nothing else: no mb- key, no removal', PIN_OPTIONS, () => {
  const setup = ready();
  dock_seat(setup.g);
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  station_acts(setup, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  setup.store.asked.length = 0;
  station_poll(setup.ad, setup.inn);
  station_offer(setup.ad, setup.out, SAVE);
  const keys = station_keys('mbrw-');
  const allowed = new Set([keys.id, setup.key]);
  for (const k of setup.store.asked) assert.ok(allowed.has(k), 'asked for ' + k);
  assert.ok(setup.store.asked.length > 0);
  assert.equal(setup.store.map.get('mb-save-v8'), 'LIVE');
  assert.equal(setup.store.map.get('mb-station-companions'), 'LIVE');
  assert.equal(setup.store.map.get('mb-options'), 'LIVE');
  assert.deepEqual([...setup.store.map.keys()].filter((k) => k.startsWith('mb-')).sort(), ['mb-options', 'mb-save-v8', 'mb-station-companions']);
  assert.equal(typeof setup.store.removeItem, 'undefined');
  assert.match(setup.key, /^mbrw-save-v8@c[0-9a-z]{12}$/);
  assert.equal(setup.store.getItem(keys.id), setup.ad.id, 'the Companion\'s id is made once and kept');
  const again = station_open(setup.store, 'mbrw-', () => NOW, () => 0.1);
  assert.equal(again.id, setup.ad.id);
});

test('a save the adapter cannot build on is kept as it is', PIN_OPTIONS, () => {
  const setup = ready();
  dock_offer(setup.g, setup.out);
  setup.store.map.set(setup.key, JSON.stringify({ v: 11, from: 'a newer build' }));
  assert.equal(station_offer(setup.ad, setup.out, SAVE), OLD_HELD_NEWER);
  assert.equal(setup.store.map.get(setup.key), JSON.stringify({ v: 11, from: 'a newer build' }));
  for (const bad of ['not json', '[1]', JSON.stringify({ wid: 'w1' })]) {
    setup.store.map.set(setup.key, bad);
    assert.equal(station_offer(setup.ad, setup.out, SAVE), OLD_HELD_BROKEN);
    assert.equal(setup.store.map.get(setup.key), bad);
    assert.equal(station_poll(setup.ad, setup.inn), 0);
  }
  setup.store.map.delete(setup.key);
  setup.out.ver = 9;
  assert.equal(station_offer(setup.ad, setup.out, SAVE), OLD_BAD_OUT);
  assert.equal(setup.store.map.has(setup.key), false);
  setup.out.ver = 1;
  const full = { getItem: () => null, setItem() { throw new Error('full'); } };
  assert.equal(station_offer(station_open(full, 'mbrw-', () => NOW, () => 0.5), setup.out), OLD_FAILED);
});

test('a name longer than the record is cut at its letters', PIN_OPTIONS, () => {
  const setup = ready();
  dock_seat(setup.g);
  dock_offer(setup.g, setup.out);
  station_offer(setup.ad, setup.out, SAVE);
  station_acts(setup, (st, doc) => {
    pin.dockKey(st, doc, undefined, NOW);
    st.mibis.push({ id: 1, name: 'A'.repeat(40), sp: 0, born: 1, from: { n: 0 }, bonded: false, released: false });
  });
  station_poll(setup.ad, setup.inn);
  assert.equal(setup.inn.mibi_name[NAME_MAX - 1], 65);
  assert.equal(setup.inn.mibi_name[NAME_MAX], 0);
  assert.equal(setup.inn.mibi_name[ROW], 0);
});

test('the document tells the Station whether an expedition is still out', () => {
  const out = dock_out_new();
  assert.equal(station_doc_make(out, null, { id: 'c000000000000', at: NOW }, 'S').expOut, false);
  out.exp_out = 1;
  assert.equal(station_doc_make(out, null, { id: 'c000000000000', at: NOW }, 'S').expOut, true);
});

test('the document tells the Station what stays aboard mid-expedition', () => {
  const out = dock_out_new();
  out.exp_out = 1;
  out.hold_pods = 2;
  out.hold_keepsakes = 3;
  out.hold_supplies = 1;
  const doc = station_doc_make(out, null, { id: 'c000000000000', at: NOW }, 'S');
  assert.equal(doc.aboardPods, 2);
  assert.equal(doc.aboardKeepsakes, 3);
  assert.equal(doc.aboardSupplies, true);
});

// household-kept-1: a stored document that holds a household of another world is never written over, and nothing is read from it.
test('a Companion with another world reads nothing from a household of the Station and writes nothing over it', () => {
  const out = dock_out_new();
  out.seed = 777;
  const st = { wid: 'wold', mibis: [{ id: '1' }], dock: { docked: true } };
  const doc = { v: 10, wid: 'wold', seed: 5, companionId: 'cabcdefghijkl', st };
  const keys = station_keys('mbrw-');
  const store = store_new({ [keys.id]: 'cabcdefghijkl', [keys.save('cabcdefghijkl')]: JSON.stringify(doc) });
  const ad = station_open(store, 'mbrw-', () => NOW, () => 0.5);
  const before = store.map.get(keys.save(ad.id));
  assert.equal(station_offer(ad, out, SAVE), OLD_OTHER_REALM);
  assert.equal(store.map.get(keys.save(ad.id)), before, 'nothing was written');
  assert.equal(station_poll(ad, dock_in_new(), 'w' + (777).toString(36)), 0, 'nothing is read from it');
  assert.equal(station_poll(ad, dock_in_new(), 'wold'), 1, 'its own world reads as before');
});

// There are 48 lands: a Companion that was emptied can come upon the household's own land. When its realm began tells the two apart.
test('a Companion emptied onto the same land reads nothing from the household and writes nothing over its last dock', () => {
  const out = dock_out_new();
  out.seed = 777;
  const wid = 'w' + (777).toString(36);
  const kept = '{"began":500}';
  const st = { wid, mibis: [{ id: '1' }], dock: { docked: true } };
  const doc = { v: 10, wid, seed: 777, companionId: 'cabcdefghijkl', save: kept, st };
  const keys = station_keys('mbrw-');
  const store = store_new({ [keys.id]: 'cabcdefghijkl', [keys.save('cabcdefghijkl')]: JSON.stringify(doc) });
  const emptied = station_open(store, 'mbrw-', () => NOW, () => 0.5, () => 900);
  assert.equal(station_offer(emptied, out, SAVE), OLD_OTHER_REALM);
  assert.equal(station_poll(emptied, dock_in_new(), wid), 0);
  assert.equal(JSON.parse(store.map.get(keys.save('cabcdefghijkl'))).save, kept, 'the last dock is still there');
  const same = station_open(store, 'mbrw-', () => NOW, () => 0.5, () => 500);
  assert.equal(station_poll(same, dock_in_new(), wid), 1);
  assert.equal(station_offer(same, out, SAVE), OLD_WROTE, 'the one it is for goes on');
});

// household-kept-2: a household is not only mibis. A Station part of a realm with pods, a growing pod, rooms or changed Energy is kept;
// a brand-new one, and one with no world yet, is taken by the first Companion.
test('which Station parts a Companion with another world leaves alone', () => {
  const fresh = { wid: 'wold', mibis: [], tray: [], waiting: [], caps: [null, null, null], rooms: 1, e: 4, d: 6, s: 6 };
  const other = (st) => station_other_realm({ v: 10, wid: 'wold', st }, 'wnew');
  assert.equal(other(fresh), false, 'brand new: taken by the first Companion');
  assert.equal(other({ ...fresh, wid: null, mibis: [{ id: '1' }] }), false, 'no world yet: claimed by the first Companion');
  assert.equal(other({ ...fresh, tray: [{ id: 'p' }] }), true, 'pods only');
  assert.equal(other({ ...fresh, caps: [{ bud: 1 }, null, null] }), true, 'a growing pod');
  assert.equal(other({ ...fresh, rooms: 2 }), true, 'a room built');
  assert.equal(other({ ...fresh, e: 9 }), true, 'Energy');
  assert.equal(station_other_realm({ v: 10, wid: 'wold', st: { ...fresh, tray: [{ id: 'p' }] } }, 'wold'), false, 'its own world');
});
