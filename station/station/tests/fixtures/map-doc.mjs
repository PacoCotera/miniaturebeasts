// The docked save the Map room's tests stand on: a real land (seed 10) with one expedition made, and the shared file as the dock writes it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { map_pane_open, map_pane_game } = await import("../../src/map-pane.mjs");
const { station_open, station_offer } = await import("../../../../src/platform/station-old.mjs");
const { dock_out_new } = await import("../../../../src/state/dock.mjs");
const { record_new } = await import("../../../../src/main-seed.mjs");
const { restore_write } = await import("../../../../src/state/restore.mjs");
const { codec_write, codec_read } = await import("../../../../src/store/save/codec.mjs");

export const SEED = 10;
const baked = new URL("../../../../baked/", import.meta.url);
const read = async (name) => new Uint8Array(readFileSync(new URL(name, baked)));
export const files = await map_pane_open(read);   // the page's files, read from the disk; the room's own asks find them already open

// A save with one expedition made: the places the realm's first start offers are in, and a block of the first of them is seen. `more`
// widens what is seen, as a later expedition does. `exp_n` is the expedition's number the save has (a later trip's unless told).
export async function save_made(blocks, exp_n = 3) {
  const rec = record_new(SEED);
  rec.exp_n = exp_n;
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

// The save text with the target and the marks the walk set already in it ({ cell, x, y, shape } each): the Companion's own record of them.
export function with_walk(text, target, marks = []) {
  const record = codec_read(text).record;
  record.target_cell[0] = target;
  record.mark_count = marks.length;
  marks.forEach((mark, at) => {
    record.mark_cell[at] = mark.cell;
    record.mark_x[at] = mark.x;
    record.mark_y[at] = mark.y;
    record.mark_shape[at] = mark.shape;
  });
  return codec_write(record);
}

// The shared file as the dock writes it, parsed as the Station reads it: the save in it, the Station's part of this dock.
export function dock_doc(text) {
  const map = new Map();
  const store = { getItem: (key) => (map.has(key) ? map.get(key) : null), setItem: (key, value) => { map.set(key, String(value)); } };
  const ad = station_open(store, "mbrw-", () => 1790000000000, () => 0.5);
  const out = dock_out_new();
  out.seed = SEED;
  assert.equal(station_offer(ad, out, text), 0);
  const doc = JSON.parse(store.getItem(ad.keys.save(ad.id)));
  doc.st = { wid: doc.wid, dockN: 1, dock: { docked: true }, mapSeen: null };
  return doc;
}

