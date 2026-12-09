// What he sets at home (map step 7, part 2): marks and a target written on the Station's side are in the game the Companion opens at lift.
// No pin is needed: the Station's part of the file is made by hand, the way the pin's Station keeps it (a world id, its dock count).
// Run: node --test src/platform/station-old-plan.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { station_open, station_offer, station_poll } from './station-old.mjs';
import { station_plan_mark, station_plan_target } from './station-old-plan.mjs';
import { dock_seat, dock_lift, dock_offer, dock_take, dock_plan_take } from '../rules/dock.mjs';
import { game_new, game_set_target, game_set_target_who } from '../state/game.mjs';
import { dock_out_new, dock_in_new } from '../state/dock.mjs';
import { own_marks_new, own_marks_put } from '../state/own-marks.mjs';
import { save_new } from '../store/save/record.mjs';
import { codec_read, codec_write } from '../store/save/codec.mjs';
import { restore_write } from '../state/restore.mjs';
import { MARKS_MAX, MARK_DISC, MARK_SQUARE, MARK_TRIANGLE, MARK_CROSS } from '../data/map.mjs';

const NOW = 1790000000000;

function store_new() {
  const map = new Map();
  return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => { map.set(k, String(v)); } };
}

// The game as the codec's text, as the page hands it to the dock.
function save_of(game) {
  const rec = save_new();
  restore_write(rec, game, { count: 0 });
  return codec_write(rec);
}

// A Companion with `marks` (cell, x, y, shape) and a target place, docked once, and the document the Station reads.
function at_home(marks, target) {
  const game = game_new();
  for (const m of marks) own_marks_put(game.own_marks, m[0], m[1], m[2], m[3]);
  if (target >= 0) game_set_target(game, target);
  const store = store_new();
  const ad = station_open(store, 'mbrw-', () => NOW, () => 0.5);
  const key = ad.keys.save(ad.id);
  const out = dock_out_new();
  const inn = dock_in_new();
  dock_seat(game);
  dock_offer(game, out);
  assert.equal(station_offer(ad, out, save_of(game)), 0);
  return { game, store, ad, key, out, inn };
}

// His marks as the Station's room has them: a working copy made from the save the dock carried, as the game's own record.
function marks_copy(doc) {
  const rec = codec_read(doc.save).record;
  const marks = own_marks_new();
  for (let i = 0; i < rec.mark_count; i++) own_marks_put(marks, rec.mark_cell[i], rec.mark_x[i], rec.mark_y[i], rec.mark_shape[i]);
  return marks;
}
const mark_of = (cell, x, y, shape) => ({ cell, x, y, shape });

// The Station's turn on the document: its part is of this world and holds its dock count; `fn(doc)` is what the room does.
function station_turn(h, dock_n, docked, fn) {
  const doc = JSON.parse(h.store.getItem(h.key));
  if (!doc.st || doc.st.wid !== doc.wid) doc.st = { wid: doc.wid, dockN: dock_n, dock: { docked } };
  doc.st.dockN = dock_n;
  doc.st.dock.docked = docked;
  if (fn) fn(doc);
  h.store.setItem(h.key, JSON.stringify(doc));
  return doc;
}

function marks_of(game) {
  const rows = [];
  for (let i = 0; i < game.own_marks.count; i++) {
    rows.push([game.own_marks.cell[i], game.own_marks.tile_x[i], game.own_marks.tile_y[i], game.own_marks.shape[i]]);
  }
  return rows;
}

// The Companion lifts, as the page does: it reads the file, lifts and takes the plan.
function lift(h) {
  station_poll(h.ad, h.inn);
  assert.equal(dock_lift(h.game), 1);
  dock_plan_take(h.game, h.inn);
}

test('the dock carries the save, with his marks and his target in it', () => {
  const h = at_home([[10, 3, 4, MARK_DISC], [11, 5, 6, MARK_CROSS]], 40);
  const doc = JSON.parse(h.store.getItem(h.key));
  const rec = codec_read(doc.save).record;
  assert.equal(rec.mark_count, 2);
  assert.deepEqual(Array.from(rec.mark_cell.subarray(0, 2)), [10, 11]);
  assert.equal(rec.target_cell[0], 40);
  assert.equal(doc.marks, undefined, 'no second copy of them beside the save');
  assert.equal(doc.target, undefined);
});

test('marks and a target set at home are on the Companion at lift', () => {
  const h = at_home([[10, 3, 4, MARK_DISC]], -1);
  station_turn(h, 1, true, (doc) => {
    const marks = marks_copy(doc);
    assert.equal(station_plan_mark(doc, marks, mark_of(20, 7, 8, MARK_TRIANGLE)), 1);
    assert.equal(station_plan_mark(doc, marks, mark_of(21, 1, 2, MARK_SQUARE)), 1);
    assert.equal(station_plan_target(doc, 33), 1);
  });
  lift(h);
  assert.deepEqual(marks_of(h.game), [[10, 3, 4, MARK_DISC], [20, 7, 8, MARK_TRIANGLE], [21, 1, 2, MARK_SQUARE]]);
  assert.equal(h.game.target, 33);
});

test('the cap of eight holds across the two devices: the ninth, wherever set, takes the place of the oldest', () => {
  const six = [];
  for (let i = 0; i < 6; i++) six.push([i, i, i, MARK_DISC]);
  const h = at_home(six, -1);
  station_turn(h, 1, true, (doc) => {
    const marks = marks_copy(doc);
    for (let i = 0; i < 4; i++) station_plan_mark(doc, marks, mark_of(100 + i, 1, 1, MARK_CROSS));
  });
  lift(h);
  const rows = marks_of(h.game);
  assert.equal(rows.length, MARKS_MAX);
  assert.deepEqual(rows[0], [2, 2, 2, MARK_DISC]);
  assert.deepEqual(rows[7], [103, 1, 1, MARK_CROSS]);
});

test('a mark set on a tile that holds one replaces it', () => {
  const h = at_home([[10, 3, 4, MARK_DISC]], -1);
  station_turn(h, 1, true, (doc) => station_plan_mark(doc, marks_copy(doc), mark_of(10, 3, 4, MARK_CROSS)));
  lift(h);
  assert.deepEqual(marks_of(h.game), [[10, 3, 4, MARK_CROSS]]);
});

test('clearing the target at home clears it on the Companion, a Loika target too', () => {
  const h = at_home([], 40);
  station_turn(h, 1, true, (doc) => station_plan_target(doc, -1));
  lift(h);
  assert.equal(h.game.target, -1);
  const who = at_home([], -1);
  game_set_target_who(who.game, 5);
  station_turn(who, 1, true, (doc) => station_plan_target(doc, -1));
  lift(who);
  assert.equal(who.game.target_who, -1);
});

test('only what was set is changed: marks alone leave the target, a target alone leaves the marks', () => {
  const h = at_home([[10, 3, 4, MARK_DISC]], 40);
  station_turn(h, 1, true, (doc) => station_plan_mark(doc, marks_copy(doc), mark_of(20, 7, 8, MARK_SQUARE)));
  lift(h);
  assert.equal(h.game.target, 40);
  assert.equal(marks_of(h.game).length, 2);
  const t = at_home([[10, 3, 4, MARK_DISC]], 40);
  station_turn(t, 1, true, (doc) => station_plan_target(doc, 41));
  lift(t);
  assert.deepEqual(marks_of(t.game), [[10, 3, 4, MARK_DISC]]);
  assert.equal(t.game.target, 41);
});

test('a save from before this change docks and lifts unchanged', () => {
  const h = at_home([[10, 3, 4, MARK_DISC]], 40);
  station_turn(h, 1, true, null);
  lift(h);
  assert.deepEqual(marks_of(h.game), [[10, 3, 4, MARK_DISC]]);
  assert.equal(h.game.target, 40);
});

test('a plan of an earlier dock is not taken', () => {
  const h = at_home([[10, 3, 4, MARK_DISC]], 40);
  station_turn(h, 1, true, (doc) => { station_plan_target(doc, 50); station_plan_mark(doc, marks_copy(doc), mark_of(20, 1, 1, MARK_CROSS)); });
  lift(h);
  h.game.own_marks.count = 0;   // he walks and marks something else
  game_set_target(h.game, 60);
  dock_seat(h.game);
  dock_offer(h.game, h.out);
  station_offer(h.ad, h.out, save_of(h.game));
  station_turn(h, 2, true, null);
  lift(h);
  assert.equal(h.game.target, 60);
  assert.equal(h.game.own_marks.count, 0);
});

test('a plan that is no plan of the land is not taken', () => {
  const h = at_home([], -1);
  station_turn(h, 1, true, (doc) => {
    const marks = [{ c: 9999, x: 1, y: 1, s: 0 }, { c: 4, x: 1, y: 1, s: 9 }, { c: 5, x: 2, y: 2, s: 1 }];
    doc.st.plan = { dockN: 1, marks, target: 9999 };
    assert.equal(station_plan_target(doc, 9999), 0);
    assert.equal(station_plan_mark(doc, marks_copy(doc), mark_of(1, 99, 1, 0)), 0);
  });
  game_set_target(h.game, 7);
  lift(h);
  assert.deepEqual(marks_of(h.game), [[5, 2, 2, 1]]);
  assert.equal(h.game.target, 7);
});

test('when the Station lifts it, dock_take takes the plan once', () => {
  const h = at_home([], -1);
  station_turn(h, 1, true, (doc) => station_plan_target(doc, 33));
  station_turn(h, 1, false, null);
  assert.equal(station_poll(h.ad, h.inn), 1);
  dock_take(h.game, h.inn);
  assert.equal(h.game.target, 33);
  game_set_target(h.game, 12);   // set out and changed it on the walk; the same words read again change nothing
  dock_take(h.game, h.inn);
  assert.equal(h.game.target, 12);
});

test('nothing but the marks and the target crosses', () => {
  const h = at_home([], -1);
  station_turn(h, 1, true, (doc) => { station_plan_target(doc, 33); doc.st.plan.start = 9; doc.st.plan.board = [1]; });
  const before = JSON.stringify([h.game.start_cell, h.game.last_start, h.game.dock.carried_n, h.game.dock.lead]);
  lift(h);
  assert.equal(JSON.stringify([h.game.start_cell, h.game.last_start, h.game.dock.carried_n, h.game.dock.lead]), before);
});
