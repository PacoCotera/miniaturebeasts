// The Station's map pane (map-pane.mjs), on the real land of one seed: the dock carries the Companion's save through the shared file, the
// Station decodes it with the Companion's codec and applies this dock's plan to its copy without writing it back, keeps what the save
// showed at the lift, and registers the pane's picture by id, dropping the one before. The draw time is printed.
//   node --test station/station/tests/map-pane.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const pane = await import("../src/map-pane.mjs");
const { map_pane_files, map_pane_game, map_pane_keep, map_pane_seen_read } = pane;
const { map_pane_request, map_pane_picture } = pane;
const P = await import("../src/pictures.mjs");
const { asset } = await import("../../ui/assets.mjs");
const { station_open, station_offer } = await import("../../../src/platform/station-old.mjs");
const { station_plan_mark, station_plan_target } = await import("../../../src/platform/station-old-plan.mjs");
const { dock_out_new } = await import("../../../src/state/dock.mjs");
const { record_new } = await import("../../../src/main-seed.mjs");
const { restore_write } = await import("../../../src/state/restore.mjs");
const { codec_write } = await import("../../../src/store/save/codec.mjs");
const { MAPPANE_LEVEL, MAPPANE_LEVEL_WHOLE, MAPPANE_W, MAPPANE_H } = await import("../../../src/render/mappane.mjs");
const { MARK_DISC } = await import("../../../src/data/map.mjs");
const { MAPFILE_CELLS_W } = await import("../../../src/data/mapfile.mjs");

const SEED = 10;
const baked = new URL("../../../baked/", import.meta.url);
const read = async (name) => new Uint8Array(readFileSync(new URL(name, baked)));
const files = await map_pane_files(read);

// A save with one expedition made: the places the realm's first start offers are in, and a block of the first of them is seen. `more`
// widens what is seen, as a later expedition does.
async function save_made(blocks) {
  const rec = record_new(SEED);
  const first = await map_pane_game(files, { save: codec_write(rec) });
  const cells = [];
  for (let i = 0; i < first.land.world.realm.start_n; i++) cells.push(first.land.world.realm.start_cell[i]);
  for (const cell of cells) { rec.been[cell] = 1; }
  const made = await map_pane_game(files, { save: codec_write(rec) });
  const game = made.game;
  for (const [cell, x0, y0, x1, y1] of blocks(cells)) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) game.place[cell].seen[y] |= 1 << x;
  }
  game.last_start = cells[0];
  restore_write(rec, game, made.land.world);
  return { text: codec_write(rec), cells };
}

// The shared file as the dock writes it, parsed as the Station reads it: the save in it, the Station's part of this dock.
function dock_doc(text, plan) {
  const map = new Map();
  const store = { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => { map.set(key, String(value)); } };
  const ad = station_open(store, "mbrw-", () => 1790000000000, () => 0.5);
  const out = dock_out_new();
  out.seed = SEED;
  assert.equal(station_offer(ad, out, text), 0);
  const doc = JSON.parse(store.getItem(ad.keys.save(ad.id)));
  doc.st = { wid: doc.wid, dockN: 1, dock: { docked: true }, mapSeen: null };
  if (plan) doc.st.plan = plan;
  return doc;
}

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
  const seen = map_pane_seen_read(kept);
  assert.equal(seen.byteLength, 40960);
  assert.equal(seen[cells[0] * 32 + 2] & 0b1111, 0b1111, "row 2 of the first place: four tiles seen");
  assert.equal(seen[cells[0] * 32 + 4], 0, "row 4: none");
  assert.equal(map_pane_seen_read(null), null);
  assert.equal(map_pane_seen_read("not a record"), null);
  assert.equal(map_pane_seen_read(btoa("short")), null);
});

test("the picture is registered by id, outlines the land new since the lift, and the old id is dropped", async () => {
  const lifted = await save_made((c) => [[c[0], 0, 0, 3, 3]]);
  const kept = await map_pane_keep(files, dock_doc(lifted.text));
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
  assert.deepEqual(P.droppedPictures(), [ask.id], "the old one goes");
  const plain = map_pane_picture(files, ask.input.made, { ...ask.input.room, before: null });
  const outlined = map_pane_picture(files, ask.input.made, ask.input.room);
  console.log(`# map pane ${ask.id}: rendered in ${outlined.ms.toFixed(1)} ms`);
  assert.equal(outlined.rgba().length, MAPPANE_W * MAPPANE_H * 4);
  assert.notDeepEqual(outlined.rgba(), plain.rgba(), "the new land has its outline");
});
