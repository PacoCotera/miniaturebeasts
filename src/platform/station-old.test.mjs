// The adapter against the pin's own rules (step 9c2): the rewrite's dock_out goes into the shared save, the Station's own `dockKey`, `openCrates` and `mergeCare` (the pin, commit f901589, unpacked read-only by
// parity/ref-unpack.sh) run on that save, and what they leave in the Station's part comes back as dock_in and is applied. No browser. The test is skipped with a plain line when the pin is not unpacked.
// Run: node --test src/platform/station-old.test.mjs     (MB_PIN=<folder of prototypes/> if the pin is elsewhere than .scratch/refx)
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { station_open, station_offer, station_poll, station_keys, OLD_WROTE, OLD_HELD_NEWER, OLD_HELD_BROKEN, OLD_FAILED, OLD_BAD_OUT } from './station-old.mjs';
import { station_doc_make } from './station-old-out.mjs';
import { dock_offer, dock_take, dock_seat, dock_lift } from '../rules/dock.mjs';
import { game_new } from '../state/game.mjs';
import { dock_out_new, dock_in_new } from '../state/dock.mjs';
import { bay_seal, trip_set_seed, trip_met_add } from '../state/bay.mjs';
import { hold_pod_put_her, hold_pod_set_id, hold_pod_set_got, hold_set_mat, hold_sample_put } from '../state/hold.mjs';
import { EV_CRATES_TAKEN, EV_MIBI_HOME, EV_CARRY_TOOK, EV_CARRY_REFUSED } from '../data/codes.mjs';
import { IDK_SLAB, IDK_NIGHT, HOW_SLAB, MAT_E, MAT_D, MAT_S, ITEM_WHISKER } from '../data/hold.mjs';
import { WEV_FRUIT, WEV_QUIET, WEV_MAX } from '../data/cargo.mjs';
import { REFUSE_FULL, NAME_MAX } from '../data/dock.mjs';
import { NO_LOIKA } from '../data/night.mjs';
const LOIKA_KIND = 0;   // the Loika's number in data/species.mjs: this test names it itself

const HERE = new URL('../../.scratch/refx/prototypes/station/src/state.mjs', import.meta.url).pathname;
const FALLBACK = '/home/mb/mb/companion-lvgl/.scratch/refx/prototypes/station/src/state.mjs';
const PIN = process.env.MB_PIN ? process.env.MB_PIN + '/station/src/state.mjs' : existsSync(HERE) ? HERE : FALLBACK;
const pin = existsSync(PIN) ? await import(PIN) : null;
if (pin) {   // the species frames, as the Station's own tests load them (the page fetches them)
  const root = dirname(dirname(dirname(PIN)));
  const dir = join(root, 'species/frames/language');
  const genome = await import(join(root, 'station/src/genome.mjs'));
  genome.setFrames(readdirSync(dir).filter((f) => f.startsWith('species-')).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))));
}
const T = { skip: pin ? false : 'the pin is not unpacked (parity/ref-unpack.sh): the Station\'s own rules are not here' };
const SEED = 4242;
const NOW = 1790000000000;
const ROW = NAME_MAX + 1;

// A store that remembers every key it was asked for. It has no remove: an adapter that deleted a key would have nothing to call.
function store_new(start) {
  const map = new Map(Object.entries(start || {}));
  const asked = [];
  return { map, asked, getItem(k) { asked.push(k); return map.has(k) ? map.get(k) : null; }, setItem(k, v) { asked.push(k); map.set(k, String(v)); } };
}

// A rewrite state with two crates sealed: a slab pod, a night pod of hers with a sample, supplies, species met and the world's events.
function game_with_crates() {
  const g = game_new();
  trip_set_seed(g.trip, SEED);
  g.trip.turn = 7; g.trip.camps = 0;
  hold_set_mat(g.hold, MAT_E, 3);
  hold_set_mat(g.hold, MAT_D, 5);
  hold_set_mat(g.hold, MAT_S, 2);
  hold_pod_put_her(g.hold, 0, 1, HOW_SLAB, 1, NO_LOIKA, 0, 0);
  hold_pod_set_id(g.hold, 0, LOIKA_KIND, IDK_SLAB, 211, 4, 211, 0, 960277674);
  hold_pod_set_got(g.hold, 0, 3, 1);   // taken in the afternoon, in a place of pond ground
  hold_pod_put_her(g.hold, 1, 3, 2, 1, 94, 5, 6);
  hold_pod_set_id(g.hold, 1, LOIKA_KIND, IDK_NIGHT, 94, 0, 196, 34, 4000000001);
  g.hold.pod_n = 2;
  hold_sample_put(g.hold, ITEM_WHISKER, 94, 123456789);
  trip_met_add(g.trip, LOIKA_KIND);
  const at = bay_seal(g.bay, g.hold, g.trip, 1, 0, 2, 3);
  // The crate carries the events a converted save gives it: no rule seals any.
  g.bay.ev_n[at] = 2;
  g.bay.ev_kind.set([WEV_FRUIT, WEV_QUIET], at * WEV_MAX);
  g.bay.ev_place.set([2, 0], at * WEV_MAX);
  g.bay.ev_who.set([-1, -1], at * WEV_MAX);
  g.bay.ev_amt.set([3, 0], at * WEV_MAX);
  g.hold.pod_n = 0;
  g.hold.sample_n = 0;
  hold_set_mat(g.hold, MAT_E, 4);
  hold_pod_put_her(g.hold, 0, 0, HOW_SLAB, 2, NO_LOIKA, 0, 0);
  hold_set_mat(g.hold, MAT_D, 0);
  hold_set_mat(g.hold, MAT_S, 0);
  hold_pod_set_id(g.hold, 0, LOIKA_KIND, IDK_SLAB, 17, 1, 17, 0, 55);
  bay_seal(g.bay, g.hold, g.trip, 2, 1, 1, 3);
  g.exp_n = 3;
  return g;
}

function ready() {
  const g = game_with_crates();
  const store = store_new({ 'mb-save-v8': 'LIVE', 'mb-station-companions': 'LIVE', 'mb-options': 'LIVE' });
  const ad = station_open(store, 'mbrw-', () => NOW, () => 0.5);
  const out = dock_out_new();
  const inn = dock_in_new();
  return { g, store, ad, out, inn, key: ad.keys.save(ad.id) };
}

// The Station's own part of the save, as the pin makes and keeps it: read the stored document, run `fn(st, sv)` on its part (fresh at the first read, as `adopt` does), write it back with the Companion's fields as stored.
function station_acts(r, fn) {
  const sv = JSON.parse(r.store.getItem(r.key));
  if (!sv.st || sv.st.wid !== sv.wid) sv.st = pin.freshSt(sv.wid, sv.turn || 0, NOW);
  sv.st = pin.normalize(pin.migrate(sv.st, NOW, sv), NOW);
  const result = fn(sv.st, sv);
  r.store.setItem(r.key, JSON.stringify(sv));
  return result;
}

test('the document has the fields of the reference Companion and a Station that docks on it opens the crates whole', T, () => {
  const r = ready();
  dock_seat(r.g);
  dock_offer(r.g, r.out);
  assert.equal(station_offer(r.ad, r.out), OLD_WROTE);
  const sv = JSON.parse(r.store.getItem(r.key));
  assert.equal(sv.v, 10);
  assert.equal(sv.wid, 'w' + SEED.toString(36));
  assert.match(sv.companionId, /^c[0-9a-z]{12}$/);
  assert.deepEqual(sv.bay.map((c) => c.id), ['x' + sv.wid + '-1', 'x' + sv.wid + '-2c1']);
  assert.deepEqual(sv.bay[0].pods[0].got, { d: 1, part: 'afternoon', place: 'pond edge' }, 'the crate carries the part of day and the place a pod was taken in');
  assert.deepEqual(sv.bay[0].pods[1].got, { d: 1 }, 'a pod with no part or place kept says only its expedition');
  assert.equal(pin.hasWorld(sv), true);
  const docked = station_acts(r, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  assert.equal(docked.ok, true);
  assert.equal(docked.crossed, 2);
  const opened = station_acts(r, (st, doc) => pin.openBay(st, doc, undefined, NOW));
  assert.equal(opened.ok, true);
  const st = JSON.parse(r.store.getItem(r.key)).st;
  assert.equal(st.accepted.length, 2);
  assert.deepEqual([st.e, st.d, st.s].map((n, i) => n - [pin.START.e, pin.START.d, pin.START.s][i]), [3 + 4, 5, 2]);
  const slab = st.tray.find((p) => p.id === 'x' + sv.wid + '-1:s:211:s4');
  assert.ok(slab, 'the slab pod came to the tray under its reference id: ' + st.tray.map((p) => p.id).join(' '));
  assert.deepEqual([slab.gs, slab.how, slab.g, slab.k], [960277674, 'slab', 'pond', '211']);
  const night = st.tray.find((p) => p.id === 'x' + sv.wid + '-1:n94');
  assert.deepEqual([night.gs, night.how, night.nm], [4000000001, 'night', 'Mallow']);
  assert.equal(st.samples.length, 1);
  assert.deepEqual([st.samples[0].item, st.samples[0].habit, st.samples[0].chapter, st.samples[0].lo, st.samples[0].id], ['whisker', 'calm', 'face', 94, 'x' + sv.wid + '-1:s' + (123456789).toString(36)]);
  assert.deepEqual(st.metIds, ['S01']);
  assert.equal(st.turn, 7);
});

test('the crates leave the Bay once, and a record read twice or applied twice changes nothing', T, () => {
  const r = ready();
  dock_seat(r.g);
  dock_offer(r.g, r.out);
  station_offer(r.ad, r.out);
  assert.equal(station_poll(r.ad, r.inn), 0, 'no Station part yet');
  station_acts(r, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  assert.equal(station_poll(r.ad, r.inn), 1);
  assert.deepEqual([r.inn.dock_n, r.inn.docked, r.inn.taken_n, r.inn.taken_num[0], r.inn.taken_trip[0], r.inn.taken_num[1], r.inn.taken_trip[1]], [1, 1, 2, 1, 0, 2, 1]);
  assert.equal(r.inn.probe_seq, 1);
  assert.equal(station_poll(r.ad, r.inn), 0, 'the same words are dropped');
  dock_take(r.g, r.inn);
  assert.equal(r.g.bay.n, 0);
  assert.equal(r.g.dock.dock_seen, 1);
  assert.equal(r.g.ev_kind[0], EV_CRATES_TAKEN);
  assert.deepEqual([r.g.ev_a[0], r.g.ev_b[0]], [2, 3]);
  const before = JSON.stringify([r.g.dock, r.g.bay.n]);
  dock_take(r.g, r.inn);
  assert.equal(JSON.stringify([r.g.dock, r.g.bay.n]), before);
  dock_offer(r.g, r.out);
  station_offer(r.ad, r.out);
  assert.equal(JSON.parse(r.store.getItem(r.key)).bay.length, 0);
  assert.equal(JSON.parse(r.store.getItem(r.key)).dockSeen, 1);
});

test('an old dock count changes nothing but the crates the Station took', T, () => {
  const r = ready();
  dock_seat(r.g);
  dock_offer(r.g, r.out);
  station_offer(r.ad, r.out);
  station_acts(r, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  station_poll(r.ad, r.inn);
  dock_take(r.g, r.inn);
  dock_lift(r.g);
  station_acts(r, (st, doc) => pin.dockKey(st, doc, undefined, NOW + 1000));
  assert.equal(station_poll(r.ad, r.inn), 1);
  assert.equal(r.inn.docked, 0, 'the Station says lifted');
  assert.equal(r.inn.dock_n, 1);
  dock_take(r.g, r.inn);
  assert.equal(r.g.dock.seated, 0);
  assert.equal(r.g.dock.dock_seen, 1);
  assert.equal(r.g.dock.probe_seen, 1);
});

test('a mibi hatched at the Station comes home with its name, and a request to take her along is answered and refused by the Companion\'s own rules', T, () => {
  const r = ready();
  dock_seat(r.g);
  dock_offer(r.g, r.out);
  station_offer(r.ad, r.out);
  station_acts(r, (st, doc) => {
    pin.dockKey(st, doc, undefined, NOW);
    for (const id of [1, 2, 3, 4]) st.mibis.push({ id, name: id === 1 ? 'Pippin' : 'Mibi' + id, sp: 0, species: 'S01', gs: 9, born: 7, since: NOW, roomSince: NOW, growAt: NOW + 7200000, from: { n: 1, g: 'pond', how: 'slab' }, mem: null, outings: 0, notches: 0, bonded: false, released: false });
    st.carryReqs.push({ seq: 1, op: 'add', id: 1 });
    st.carryReqs.push({ seq: 2, op: 'add', id: 2 });
    st.carryReqs.push({ seq: 3, op: 'add', id: 3 });
    st.carryReqs.push({ seq: 4, op: 'add', id: 4 });
    st.carrySeq = 4;
  });
  assert.equal(station_poll(r.ad, r.inn), 1);
  assert.equal(r.inn.mibi_n, 4);
  assert.equal(r.inn.req_n, 4);
  assert.equal(r.inn.mibi_grow_at[0], Math.floor((NOW + 7200000) / 1000));
  dock_take(r.g, r.inn);
  assert.equal(r.g.dock.mibi_n, 4);
  assert.equal(String.fromCharCode(...r.g.dock.mibi_name.slice(0, 6)), 'Pippin');
  assert.equal(r.g.dock.mibi_name[6], 0);
  assert.deepEqual(Array.from(r.g.dock.carried.slice(0, 3)), [1, 2, 3]);
  assert.equal(r.g.dock.carried_n, 3);
  assert.equal(r.g.dock.carry_seen, 4);
  assert.deepEqual([r.g.dock.refused_n, r.g.dock.refused_id[0], r.g.dock.refused_why[0]], [1, 4, REFUSE_FULL]);
  const kinds = [];
  for (let i = 0; i < r.g.ev_count; i++) kinds.push(r.g.ev_kind[i]);
  assert.ok(kinds.includes(EV_MIBI_HOME) && kinds.includes(EV_CARRY_TOOK) && kinds.includes(EV_CARRY_REFUSED));
  dock_offer(r.g, r.out);
  station_offer(r.ad, r.out);
  const sv = JSON.parse(r.store.getItem(r.key));
  assert.deepEqual(sv.carried, [1, 2, 3]);
  assert.equal(sv.carrySeen, 4);
  assert.deepEqual(sv.carryRefused, [{ seq: 4, id: 4, why: 'full' }]);
  assert.deepEqual(pin.carriedIds(sv.st, sv), [1, 2, 3], 'the Station reads the same carried set');
  assert.equal(pin.carryRefusal(sv.st, sv).name, 'Mibi4');
  assert.equal(pin.pendingCarry(sv.st, sv).length, 0, 'every request is answered');
  assert.equal(sv.mibis.find((m) => m.id === 1).name, 'Pippin', 'a mibi row keeps the Station\'s name');
});

test('the care a mibi earned is merged by the Station once and never goes back', T, () => {
  const r = ready();
  dock_seat(r.g);
  dock_offer(r.g, r.out);
  station_offer(r.ad, r.out);
  station_acts(r, (st, doc) => {
    pin.dockKey(st, doc, undefined, NOW);
    st.mibis.push({ id: 1, name: 'Pip', sp: 0, species: 'S01', gs: 9, born: 7, since: NOW, from: { n: 1, g: 'pond', how: 'slab' }, mem: null, outings: 0, notches: 0, bonded: false, released: false });
  });
  station_poll(r.ad, r.inn);
  dock_take(r.g, r.inn);
  dock_offer(r.g, r.out);
  r.out.care_outings[0] = 2;
  r.out.care_notches[0] = 1;
  r.out.care_plays[0] = 3;
  r.out.care_grown[0] = 9;
  r.out.care_bonded[0] = 1;
  r.out.care_habits[0] = 1;
  r.out.care_mem[0] = 3;
  station_offer(r.ad, r.out);
  station_acts(r, (st, doc) => pin.dockKey(st, doc, undefined, NOW));   // lift
  station_acts(r, (st, doc) => pin.dockKey(st, doc, undefined, NOW));   // dock again: the care is taken in
  const q = JSON.parse(r.store.getItem(r.key)).st.mibis[0];
  assert.deepEqual([q.outings, q.notches, q.plays, q.grownTurn, q.bonded, q.mem], [2, 1, 3, 9, true, 'wood']);
  assert.deepEqual(pin.habitsOf(q), ['calm'], 'the habits of a care row are recorded at the dock');
  r.out.care_outings[0] = 0;
  station_offer(r.ad, r.out);
  station_acts(r, (st, doc) => pin.mergeCare(st, doc));
  assert.equal(JSON.parse(r.store.getItem(r.key)).st.mibis[0].outings, 2, 'a smaller number never takes one back');
});

test('the Station\'s part is kept exactly as stored, and the world\'s trips are kept without doubles', T, () => {
  const r = ready();
  dock_seat(r.g);
  dock_offer(r.g, r.out);
  r.out.trip_n = 1;
  r.out.trip_num[0] = 2;
  r.out.trip_places[0] = 0b10101;
  r.out.trip_carried_n[0] = 0;
  station_offer(r.ad, r.out);
  station_acts(r, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  const stored = JSON.parse(r.store.getItem(r.key));
  const part = JSON.stringify(stored.st);
  station_offer(r.ad, r.out);
  const again = JSON.parse(r.store.getItem(r.key));
  assert.equal(JSON.stringify(again.st), part, 'the part is the bytes the Station wrote');
  assert.deepEqual(again.trips, [{ v: 1, n: 2, partner: null, places: ['meadow', 'rock', 'cave'], storm: false, carried: [] }]);
  assert.deepEqual(Object.keys(again).filter((k) => k !== 'st'), Object.keys(stored).filter((k) => k !== 'st'));
  const other = station_doc_make(r.out, { st: { wid: 'w-other' }, trips: [] }, r.ad.id, NOW);
  assert.equal(other.st, undefined, 'a part of another world is left out, as the reference does');
});

test('the adapter reads and writes two keys of the staged prefix and nothing else: no mb- key, no removal', T, () => {
  const r = ready();
  dock_seat(r.g);
  dock_offer(r.g, r.out);
  station_offer(r.ad, r.out);
  station_acts(r, (st, doc) => pin.dockKey(st, doc, undefined, NOW));
  r.store.asked.length = 0;
  station_poll(r.ad, r.inn);
  station_offer(r.ad, r.out);
  const keys = station_keys('mbrw-');
  const allowed = new Set([keys.id, r.key]);
  for (const k of r.store.asked) assert.ok(allowed.has(k), 'asked for ' + k);
  assert.ok(r.store.asked.length > 0);
  assert.equal(r.store.map.get('mb-save-v8'), 'LIVE');
  assert.equal(r.store.map.get('mb-station-companions'), 'LIVE');
  assert.equal(r.store.map.get('mb-options'), 'LIVE');
  assert.deepEqual([...r.store.map.keys()].filter((k) => k.startsWith('mb-')).sort(), ['mb-options', 'mb-save-v8', 'mb-station-companions']);
  assert.equal(typeof r.store.removeItem, 'undefined');
  assert.match(r.key, /^mbrw-save-v8@c[0-9a-z]{12}$/);
  assert.equal(r.store.getItem(keys.id), r.ad.id, 'the Companion\'s id is made once and kept');
  const again = station_open(r.store, 'mbrw-', () => NOW, () => 0.1);
  assert.equal(again.id, r.ad.id);
});

test('a save the adapter cannot build on is kept as it is', T, () => {
  const r = ready();
  dock_offer(r.g, r.out);
  r.store.map.set(r.key, JSON.stringify({ v: 11, from: 'a newer build' }));
  assert.equal(station_offer(r.ad, r.out), OLD_HELD_NEWER);
  assert.equal(r.store.map.get(r.key), JSON.stringify({ v: 11, from: 'a newer build' }));
  for (const bad of ['not json', '[1]', JSON.stringify({ wid: 'w1' })]) {
    r.store.map.set(r.key, bad);
    assert.equal(station_offer(r.ad, r.out), OLD_HELD_BROKEN);
    assert.equal(r.store.map.get(r.key), bad);
    assert.equal(station_poll(r.ad, r.inn), 0);
  }
  r.store.map.delete(r.key);
  r.out.ver = 9;
  assert.equal(station_offer(r.ad, r.out), OLD_BAD_OUT);
  assert.equal(r.store.map.has(r.key), false);
  r.out.ver = 1;
  const full = { getItem: () => null, setItem() { throw new Error('full'); } };
  assert.equal(station_offer(station_open(full, 'mbrw-', () => NOW, () => 0.5), r.out), OLD_FAILED);
});

test('a name longer than the record is cut at its letters', T, () => {
  const r = ready();
  dock_seat(r.g);
  dock_offer(r.g, r.out);
  station_offer(r.ad, r.out);
  station_acts(r, (st, doc) => {
    pin.dockKey(st, doc, undefined, NOW);
    st.mibis.push({ id: 1, name: 'A'.repeat(40), sp: 0, born: 1, from: { n: 0 }, bonded: false, released: false });
  });
  station_poll(r.ad, r.inn);
  assert.equal(r.inn.mibi_name[NAME_MAX - 1], 65);
  assert.equal(r.inn.mibi_name[NAME_MAX], 0);
  assert.equal(r.inn.mibi_name[ROW], 0);
});
