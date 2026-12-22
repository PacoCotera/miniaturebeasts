// The Station's map pane (map-pane.mjs), on the real land of one seed: the dock carries the Companion's save through the shared file, the
// Station decodes it with the Companion's codec and applies this dock's plan to its copy without writing it back, keeps what the save
// showed at the lift, and registers the pane's picture by id, dropping the one before. The draw time is printed.
//   node --test station/station/tests/map-pane.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const pane = await import("../src/map-pane.mjs");
const { map_pane_game, map_pane_keep, map_pane_seen_read, map_pane_before } = pane;
const { map_pane_request, map_pane_picture } = pane;
const P = await import("../src/pictures.mjs");
const { asset } = await import("../../ui/assets.mjs");
const { files, save_made, dock_doc } = await import("./fixtures/map-doc.mjs");
const { station_plan_mark, station_plan_target } = await import("../../../src/platform/station-old-plan.mjs");
const { MAPPANE_LEVEL, MAPPANE_LEVEL_WHOLE, MAPPANE_W, MAPPANE_H } = await import("../../../src/render/mappane.mjs");
const { MARK_DISC } = await import("../../../src/data/map.mjs");
const { MAPFILE_CELLS_W } = await import("../../../src/data/mapfile.mjs");

test("the dock carries the save: the Station decodes the same game from the shared file", async () => {
  const { text, cells } = await save_made((c) => [[c[0], 4, 4, 9, 9]]);
  const doc = dock_doc(text);
  assert.equal(doc.save, text, "the codec text, whole");
  const { game } = await map_pane_game(files, doc);
  const rows = game.place[cells[0]].seen;
  for (let y = 4; y <= 9; y++) assert.equal(rows[y] & 0b1111110000, 0b1111110000, "the seen rows come through: row " + y);
  assert.equal(game.last_start, cells[0]);
  assert.equal(game.start_cell, cells[0], "the copy stands at the last set-out for the reach square");
});

test("the plan is applied to the Station's copy, and the copy is never written back", async () => {
  const { text, cells } = await save_made((c) => [[c[0], 4, 4, 9, 9]]);
  const doc = dock_doc(text);
  const base = await map_pane_game(files, doc);
  assert.equal(base.game.own_marks.count, 0);
  const marks = base.game.own_marks;
  assert.equal(station_plan_mark(doc, marks, { cell: cells[0], x: 5, y: 6, shape: MARK_DISC }), 1);
  assert.equal(station_plan_target(doc, cells[0] + 1), 1);
  const before = JSON.stringify(doc);
  const planned = await map_pane_game(files, doc);
  assert.equal(planned.game.own_marks.count, 1, "his mark is on the copy");
  assert.equal(planned.game.own_marks.cell[0], cells[0]);
  assert.equal(planned.game.target, cells[0] + 1, "and his target");
  assert.equal(JSON.stringify(doc), before, "the shared file is as it was: the Companion takes the plan at lift");
  assert.equal(doc.save, text, "the save in it is not touched");
});

test("the seen record kept at lift is what the docked save showed, and a bad record is none", async () => {
  const { text, cells } = await save_made((c) => [[c[0], 0, 0, 3, 3]]);
  const kept = await map_pane_keep(files, dock_doc(text));
  assert.equal(kept.exp, 3, "kept for the trip the save is in");
  const seen = map_pane_seen_read(kept.text);
  assert.equal(seen.byteLength, 40960);
  assert.equal(seen[cells[0] * 32 + 2] & 0b1111, 0b1111, "row 2 of the first place: four tiles seen");
  assert.equal(seen[cells[0] * 32 + 4], 0, "row 4: none");
  assert.equal(map_pane_seen_read(null), null);
  assert.equal(map_pane_seen_read("not a record"), null);
  assert.equal(map_pane_seen_read(btoa("short")), null);
});

test("a dock in the middle of a trip keeps the land as it was before the trip; the first trip's land before it is none", async () => {
  const later = await save_made((c) => [[c[0], 0, 0, 3, 3]], 3);
  const doc = dock_doc(later.text);
  const kept = await map_pane_keep(files, doc);
  doc.st.mapSeen = kept.text;
  doc.st.mapSeenExp = kept.exp;
  assert.equal(await map_pane_keep(files, doc), null, "a second lift in the same trip keeps the record it has");
  doc.st.mapSeenExp = 2;
  assert.equal((await map_pane_keep(files, doc)).exp, 3, "a record of an earlier trip is replaced");
  const first = await save_made((c) => [[c[0], 0, 0, 3, 3]], 1);
  const firstDoc = dock_doc(first.text);
  assert.equal(await map_pane_keep(files, firstDoc), null, "the first trip keeps none: its land before it is none");
  const { game } = await map_pane_game(files, firstDoc);
  const before = map_pane_before(firstDoc, game);
  assert.notEqual(before, null, "with no record the first trip is told against no land");
  assert.equal(before.every((row) => row === 0), true);
  game.exp_n = 2;
  assert.notEqual(map_pane_before(firstDoc, game), null, "the first trip docked at its end as well");
  game.exp_n = 3;
  assert.equal(map_pane_before(firstDoc, game), null, "a later trip with no record has nothing to tell by");
});

test("the picture is registered by id, outlines the land new since the lift, and the old id is dropped", async () => {
  const lifted = await save_made((c) => [[c[0], 0, 0, 3, 3]]);
  const kept = (await map_pane_keep(files, dock_doc(lifted.text))).text;
  const trip = await save_made((c) => [[c[0], 0, 0, 3, 3], [c[0], 10, 10, 13, 13]]);
  const doc = dock_doc(trip.text);
  doc.st.mapSeen = kept;
  const start = trip.cells[0];
  const room = { level: MAPPANE_LEVEL, col: start % MAPFILE_CELLS_W - 6, row: ((start / MAPFILE_CELLS_W) | 0) - 4, cursor: -1 };
  const ask = await map_pane_request(files, doc, room);
  assert.deepEqual(ask.size, [MAPPANE_W, MAPPANE_H]);
  assert.notEqual(ask.input.room.before, null, "the record kept at the lift is in the draw");
  P.droppedPictures();
  P.registerPictures([ask], {});
  assert.deepEqual(P.droppedPictures(), []);
  assert.equal(asset(ask.id).rgba().length, MAPPANE_W * MAPPANE_H * 4, "the face's table builds it from the registered entry");
  P.registerPictures([ask], {});
  assert.deepEqual(P.droppedPictures(), [], "the same ask twice drops nothing");
  const other = await map_pane_request(files, doc, { ...room, level: MAPPANE_LEVEL_WHOLE });
  assert.notEqual(other.id, ask.id, "the whole land is another picture");
  P.registerPictures([other], {});
  assert.deepEqual(P.droppedPictures(), [], "the one shown before stays a scene longer: the face repaints only when the slot under a picture changes");
  const third = await map_pane_request(files, doc, { ...room, cursor: start });
  P.registerPictures([third], {});
  assert.deepEqual(P.droppedPictures(), [ask.id], "and the one before that goes");
  P.registerPictures([other], {});
  assert.deepEqual(P.droppedPictures(), [], "a picture asked for again is the latest, and the one shown stays");
  const plain = map_pane_picture(files, ask.input.made, { ...ask.input.room, before: null });
  const outlined = map_pane_picture(files, ask.input.made, ask.input.room);
  console.log(`# map pane ${ask.id}: rendered in ${outlined.ms.toFixed(1)} ms`);
  assert.equal(outlined.rgba().length, MAPPANE_W * MAPPANE_H * 4);
  assert.notDeepEqual(outlined.rgba(), plain.rgba(), "the new land has its outline");
});

// The room's way to a target on a place he has only surveyed (never been in): the record does not name that place, but the Companion
// holds every place it peeked at, so the pane reads it too and finds the way and its price the Companion shows after lift.
test("a target on a surveyed place the dock has not been in has a way from the last start", async () => {
  const { realm_neighbour } = await import("../../../src/state/realm.mjs");
  const { map_way_crossings } = await import("../../../src/state/map-way.mjs");
  const first = await map_pane_game(files, dock_doc((await save_made(() => [])).text));
  const start = first.game.last_start;
  const sides = [0, 1, 2, 3].map((side) => realm_neighbour(start, side)).filter((cell) => cell >= 0 && first.land.has[cell] === 1);
  let reached = 0;
  for (const near of sides) {
    const { text } = await save_made((c) => [[near, 4, 4, 9, 9]]);
    const doc = dock_doc(text);
    const held = await map_pane_game(files, doc);
    assert.equal(held.game.been[near], 0, "he has not been in the surveyed place");
    station_plan_target(doc, near);
    const made = await map_pane_game(files, doc);
    assert.notEqual(made.land.world.lv[near], null, "its level is read for the way");
    if (map_way_crossings(made.game, made.game.last_start, near) === 1) reached++;
  }
  assert.ok(reached > 0, "a surveyed place beside the start, over an open side, has a way of one crossing");
});

// The room's way and price to a target are the Companion's own after the lift, from the place the walk goes on from: where the trip is
// open (docked in the middle of it) the place he stands in, where it was ended the last start. For a target on walked land and one on
// surveyed land.
const SPAN = 0xffffff;
async function docked_save(phase, standing, walked_to, seen_to) {
  const { codec_read } = await import("../../../src/store/save/codec.mjs");
  const { codec_write } = await import("../../../src/store/save/codec.mjs");
  const { restore_write } = await import("../../../src/state/restore.mjs");
  const { game_set_out } = await import("../../../src/state/game.mjs");
  const { text, cells } = await save_made(() => []);
  const first = await map_pane_game(files, dock_doc(text));
  const game = first.game;
  for (let cell = 0; cell < first.land.has.length; cell++) {
    if (first.land.has[cell] === 1) for (let y = 0; y < 32; y++) game.place[cell].seen[y] = SPAN;
  }
  for (const cell of walked_to) game.been[cell] = 1;
  game_set_out(game, cells[0], 2);
  game.phase = phase;
  game.cell = standing(game, cells[0], first.land);
  const rec = codec_read(text).record;
  restore_write(rec, game, first.land.world);
  return { text: codec_write(rec), start: cells[0], seen_to };
}

test("the room's way and price to a target are the Companion's own, docked mid-trip and with the trip ended", async () => {
  const { PHASE_MAP } = await import("../../../src/data/expedition.mjs");
  const { PHASE_SEALED } = await import("../../../src/data/end.mjs");
  const { map_way_places, map_way_crossings } = await import("../../../src/state/map-way.mjs");
  const { game_new, game_set_out } = await import("../../../src/state/game.mjs");
  const { restore_load } = await import("../../../src/state/restore.mjs");
  const { codec_read } = await import("../../../src/store/save/codec.mjs");
  const { map_pane_from } = pane;
  const { realm_cheb } = await import("../../../src/state/realm.mjs");
  const probe = await map_pane_game(files, dock_doc((await save_made(() => [])).text));
  const start = probe.game.last_start;
  const MAP_CELLS = probe.land.has.length;
  // the places two and three crossings from the start over the land all seen
  const seenAll = await docked_save(PHASE_MAP, (g, s) => s, [], []);
  const wide = await map_pane_game(files, dock_doc(seenAll.text));
  const at = (n) => {
    const out = [];
    for (let c = 0; c < MAP_CELLS; c++) {
      if (wide.land.has[c] === 1 && realm_cheb(c, start) <= 3 && map_way_crossings(wide.game, start, c) === n) out.push(c);
    }
    return out;
  };
  const twos = at(2);
  const threes = at(3);
  assert.ok(twos.length > 0 && threes.length > 0, "the land has places two and three crossings from the start");
  const mid = twos[0];
  const far = threes.find((c) => map_way_crossings(wide.game, mid, c) === 1) ?? threes[0];
  let checked = 0;
  for (const [phase, standing, target, walked] of [
    [PHASE_MAP, () => mid, far, [mid]],
    [PHASE_MAP, () => mid, far, []],
    [PHASE_SEALED, (g, s) => s, mid, [mid]],
    [PHASE_SEALED, (g, s) => s, mid, []],
  ]) {
    const saved = await docked_save(phase, standing, walked, []);
    const doc = dock_doc(saved.text);
    station_plan_target(doc, target);
    const made = await map_pane_game(files, doc);
    // the Companion's own: the same record read as it reads it, set out again from the last start where the trip was ended
    const own = game_new();
    assert.equal(restore_load(codec_read(saved.text).record, own, made.land.world), 0);
    if (phase === PHASE_SEALED) { game_set_out(own, own.last_start, own.range); own.cell = own.last_start; }
    station_plan_target(doc, target);
    const ours = new Int16Array(MAP_CELLS);
    const theirs = new Int16Array(MAP_CELLS);
    own.target = target;
    const n_own = map_way_places(own, own.cell, target, theirs, null);
    const n_room = map_way_places(made.game, map_pane_from(made.game), target, ours, null);
    assert.ok(n_own > 1, "the Companion has a way");
    assert.equal(n_room, n_own);
    assert.deepEqual(ours.slice(0, n_room), theirs.slice(0, n_own));
    assert.equal(map_way_crossings(made.game, made.game.cell, target), map_way_crossings(own, own.cell, target), "the card's price");
    checked++;
  }
  assert.equal(checked, 4);
});

test("a save that stands in the Cliffs shows the Cliffs: the pane reads the land the record is in, not the seed's Meadows", async () => {
  const { record_new } = await import("../../../src/main-seed.mjs");
  const { codec_write, codec_pack } = await import("../../../src/store/save/codec.mjs");
  const { SAVE_LAND } = await import("../../../src/data/save-lands.mjs");
  const rec = record_new(7);
  rec.land_n = 2;
  rec.land_slot[1] = 11;
  rec.land_away[0] = codec_pack(rec, SAVE_LAND);   // the Meadows are put away
  rec.land_now = 1;
  const { game, land } = await map_pane_game(files, { save: codec_write(rec) });
  assert.equal(land.world.slot, 11, "the Cliffs' land");
  assert.ok(land.dir.endsWith("/7/lands/1-2/"), "from the Cliffs' own folder: " + land.dir);
  assert.equal(game.trip.atlas, 11);
  const home = await map_pane_game(files, { save: codec_write(record_new(7)) });
  assert.equal(home.land.world.slot, 12, "a save in the Meadows reads the seed's folder as before");
});
