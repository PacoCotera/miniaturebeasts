// The Map room on the Station's face: the cursor's and the window's numbers (map-room.mjs), the screen's keys (intents/map.mjs: the door on
// the bench only while docked, the pad's steps, Call's whole land, ← to the bench), the props the view gives the face (views/map-props.mjs,
// map.props.json: the pane's picture and the Companion's own card, the trip's count before the cursor moves) and the trip count itself.
//   node --test station/station/tests/map-room.test.mjs
import { lineCased } from "./fixtures/line-case.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as S from "../src/state.mjs";
import { dispatch } from "../src/intents/index.mjs";
import { call } from "../src/intents/frame.mjs";
import { map_pane_now, map_pane_card, map_pane_title, map_pane_trip } from "../src/map-pane.mjs";
import { mapBuild as mapBuildUnchecked } from "../src/views/map-props.mjs";
import { window_around, window_follow, window_middle, cursor_step } from "../src/map-room.mjs";
import { own_marks_put } from "../../../src/state/own-marks.mjs";
import { files, save_made, dock_doc } from "./fixtures/map-doc.mjs";
import { MAPPANE_COLS, MAPPANE_ROWS, MAPPANE_LEVEL_WHOLE } from "../../../src/render/mappane.mjs";
import { MAPFILE_CELLS_W, MAPFILE_CELLS_H } from "../../../src/data/mapfile.mjs";
import { mappane_seen_new, mappane_seen_take, mappane_trip } from "../../../src/render/mappane.mjs";
const mapBuild = lineCased(mapBuildUnchecked, "map");

const here = path.dirname(fileURLToPath(import.meta.url)), specs = path.resolve(here, "../../ui/specs/station");
const J = (f) => JSON.parse(readFileSync(path.join(specs, f), "utf8")), spec = J("map.json"), schema = J("map.props.json");
const cell = (col, row) => row * MAPFILE_CELLS_W + col;

function validate(v, sc, at = "$", out = []) {
  if ("const" in sc && v !== sc.const) out.push(`${at}: ${JSON.stringify(v)} is not ${JSON.stringify(sc.const)}`);
  if (sc.type) {
    const ty = Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v;
    if (ty !== sc.type && !(ty === "integer" && sc.type === "number")) { out.push(`${at}: a ${ty}, wanted ${sc.type}`); return out; }
  }
  if (typeof v === "string" && sc.minLength !== undefined && v.length < sc.minLength) out.push(`${at}: shorter than ${sc.minLength}`);
  if (Array.isArray(v) && sc.maxItems !== undefined && v.length > sc.maxItems) out.push(`${at}: more than ${sc.maxItems}`);
  if (Array.isArray(v) && sc.minItems !== undefined && v.length < sc.minItems) out.push(`${at}: fewer than ${sc.minItems}`);
  if (Array.isArray(v) && sc.items) v.forEach((x, i) => validate(x, sc.items, `${at}[${i}]`, out));
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const k of sc.required ?? []) if (!(k in v)) out.push(`${at}: ${k} is required`);
    for (const [k, x] of Object.entries(v)) { const p = sc.properties?.[k]; if (p) validate(x, p, `${at}.${k}`, out); else if (sc.additionalProperties === false) out.push(`${at}: ${k} is not a prop`); }
  }
  return out;
}

// The screens' host as the intents see it: the room's state, the bench's, a world docked or lifted.
function host({ docked = true } = {}) {
  const st = S.freshSt("w1", 3, 1_000_000);
  S.normalize(st);
  st.dock.docked = docked;
  const ui = { screen: "bench", answer: false, bench: { f: "switch", install: false }, home: { f: "room" }, map: { cursor: -1, whole: false, col: -1, row: -1, asked: "", pane: null, pick: null } };
  const h = { st, sv: { v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], with: null, tier: 1, shield: 3 }, settings: { ...S.DEFAULT_SETTINGS }, ui, specs: { bench: J("bench.json") }, now: () => 0 };
  Object.assign(h, { say: () => {}, goto: (s) => { ui.screen = s; }, play: () => {}, at: () => {}, save: () => {}, motion: () => false });
  return h;
}

test("the window is the 14 x 9 places round a place, held inside the land; no place is the land's middle", () => {
  assert.deepEqual(window_around(cell(8, 10)), { col: 1, row: 6 });
  assert.deepEqual(window_around(cell(0, 0)), { col: 0, row: 0 }, "the top corner");
  assert.deepEqual(window_around(cell(15, 19)), { col: MAPFILE_CELLS_W - MAPPANE_COLS, row: MAPFILE_CELLS_H - MAPPANE_ROWS }, "the foot corner");
  assert.deepEqual(window_around(-1), { col: 1, row: 6 });
  assert.equal(window_middle({ col: 1, row: 6 }), cell(8, 10));
});

test("the window moves the fewest places that keep the cursor in it", () => {
  const w = { col: 1, row: 6 };
  assert.deepEqual(window_follow(w, cell(8, 10)), w, "inside: it stays");
  assert.deepEqual(window_follow(w, cell(0, 10)), { col: 0, row: 6 }, "one place left of it");
  assert.deepEqual(window_follow(w, cell(15, 10)), { col: 2, row: 6 }, "the last column: the window's right edge");
  assert.deepEqual(window_follow(w, cell(8, 15)), { col: 1, row: 7 }, "the sixteenth row: the window's foot");
  assert.deepEqual(window_follow(w, cell(8, 2)), { col: 1, row: 2 }, "above it");
});

test("the pad's step is one place, and no further than the land", () => {
  assert.equal(cursor_step(cell(5, 5), "right"), cell(6, 5));
  assert.equal(cursor_step(cell(5, 5), "up"), cell(5, 4));
  assert.equal(cursor_step(cell(0, 0), "left"), cell(0, 0), "the land's west edge");
  assert.equal(cursor_step(cell(0, 0), "up"), cell(0, 0), "its north edge");
  assert.equal(cursor_step(cell(15, 19), "right"), cell(15, 19));
  assert.equal(cursor_step(cell(15, 19), "down"), cell(15, 19));
});

test("the door on the bench opens the room only while the Companion is docked", () => {
  const away = host({ docked: false });
  dispatch(away, { screen: "bench", target: "door", verb: "confirm" });
  assert.equal(away.ui.screen, "bench", "lifted: the door does nothing");
  const h = host();
  dispatch(h, { screen: "bench", target: "door", verb: "confirm" });
  assert.equal(h.ui.screen, "map");
  assert.deepEqual(h.ui.map, { cursor: -1, whole: false, col: -1, row: -1, asked: "", pane: null, pick: null }, "a fresh look: no cursor, no window yet");
});

test("← returns to the bench with the ring on the door", () => {
  const h = host();
  dispatch(h, { screen: "bench", target: "door", verb: "confirm" });
  dispatch(h, { screen: "map", target: "pane", verb: "back" });
  assert.equal(h.ui.screen, "bench");
  assert.equal(h.ui.bench.f, "door");
});

test("the pad: the first press shows the cursor in the middle of the window, the next moves it, the window follows; nothing before the window is placed", () => {
  const h = host();
  dispatch(h, { screen: "bench", target: "door", verb: "confirm" });
  dispatch(h, { screen: "map", target: "pane", verb: "step:right" });
  assert.equal(h.ui.map.cursor, -1, "the first picture is still on its way");
  Object.assign(h.ui.map, { col: 1, row: 6 });
  dispatch(h, { screen: "map", target: "pane", verb: "step:left" });
  assert.equal(h.ui.map.cursor, cell(8, 10), "shown, not moved");
  dispatch(h, { screen: "map", target: "pane", verb: "step:right" });
  assert.equal(h.ui.map.cursor, cell(9, 10));
  for (let i = 0; i < 6; i++) dispatch(h, { screen: "map", target: "pane", verb: "step:right" });
  assert.equal(h.ui.map.cursor, cell(15, 10), "the land's last column");
  assert.deepEqual([h.ui.map.col, h.ui.map.row], [2, 6], "the window scrolled to keep it");
  dispatch(h, { screen: "map", target: "pane", verb: "confirm" });
  assert.equal(h.ui.map.pick, null, "✓ before the pane is drawn has no place to set anything on");
});

test("Call on the room shows the whole land and back, and the key tags stay away; on every other screen Call is as it was", () => {
  const h = host();
  dispatch(h, { screen: "bench", target: "door", verb: "confirm" });
  assert.equal(call(h, 10), true);
  assert.equal(h.ui.map.whole, true);
  assert.equal(h.ui.answer, false, "no key tags on this screen");
  call(h, 20);
  assert.equal(h.ui.map.whole, false, "Call again returns to the pane");
  h.ui.screen = "bench";
  call(h, 30);
  assert.equal(h.ui.answer, true, "the bench: Call answers as everywhere");
});

// The room's pane as it is asked for, until it has come.
async function paneCame(ui, doc) {
  map_pane_now(ui, doc);
  for (let i = 0; i < 400 && !ui.pane; i++) await new Promise((r) => setTimeout(r, 25));
  assert.ok(ui.pane, "the pane came");
}

test("the first ask places the window round the last set-out and the view gives the trip's count; after the cursor moves, the Companion's card", async () => {
  const { text, cells } = await save_made((c) => [[c[0], 4, 4, 9, 9]]);
  const doc = dock_doc(text);
  const ui = { cursor: -1, whole: false, col: -1, row: -1, asked: "", pane: null, pick: null };
  await paneCame(ui, doc);
  assert.deepEqual([ui.col, ui.row], [window_around(cells[0]).col, window_around(cells[0]).row], "round the last set-out");
  const first = mapBuild({ ui, pane: ui.pane }, spec);
  assert.deepEqual(validate(first.props, schema), [], "the props are the schema's");
  assert.equal(first.props.regions.pane.picture, ui.pane.id);
  assert.equal(first.requests.length, 1);
  assert.equal(first.props.regions.card.kicker, spec.strings.tripKicker, "before the cursor moves: the trip");
  assert.match(first.props.regions.card.lines[0], /places walked$/, "no record kept at a lift: the walked count alone");
  assert.equal(first.line.ok, null, "no ✓ word");
  assert.equal(first.line.subject, `${spec.strings.padMoves} · ${spec.strings.move}`, "before a place is under the cursor the line says what the pad does");

  ui.cursor = cells[0];
  const asked = ui.asked;
  map_pane_now(ui, doc);
  assert.notEqual(ui.asked, asked, "a new cursor is a new ask");
  const before = ui.pane.id;
  for (let i = 0; i < 400 && ui.pane.id === before; i++) await new Promise((r) => setTimeout(r, 25));
  const second = mapBuild({ ui, pane: ui.pane }, spec);
  assert.deepEqual(validate(second.props, schema), []);
  assert.equal(second.props.regions.card.kicker, spec.strings.placeKicker);
  const card = map_pane_card(files, ui.pane.input.made, cells[0], 10);
  const title = second.props.regions.card.title;
  assert.equal(title, map_pane_title(files, ui.pane.input.made, cells[0]), "the place's name is the title");
  assert.notEqual(title, "");
  assert.equal(card[0].startsWith(title), true, "the Companion's first line names the place too");
  assert.equal(second.props.regions.card.lines.length, card.length, "its state under the name, then the rest of the lines");
  assert.deepEqual(second.props.regions.card.lines.slice(1), card.slice(1));
  assert.ok(card.length <= 10);
});

test("a place that carries one of his marks names the mark on its card", async () => {
  const { text, cells } = await save_made((c) => [[c[0], 4, 4, 9, 9]]);
  const doc = dock_doc(text), ui = { cursor: cells[0], whole: false, col: -1, row: -1, asked: "", pane: null, pick: null };
  await paneCame(ui, doc);
  const marks = ui.pane.input.made.game.own_marks;
  assert.equal(mapBuild({ ui, pane: ui.pane }, spec).props.regions.card.lines.some((line) => line.startsWith(spec.strings.markHere.split("{")[0])), false, "no mark there: no line");
  own_marks_put(marks, cells[0], 3, 4, 1);
  const lines = mapBuild({ ui, pane: ui.pane }, spec).props.regions.card.lines;
  assert.ok(lines.includes("Your mark here · Square"), lines.join(" | "));
});

test("the whole land is its own picture and the bottom line says Call comes closer", async () => {
  const { text } = await save_made((c) => [[c[0], 4, 4, 9, 9]]);
  const doc = dock_doc(text);
  const ui = { cursor: -1, whole: false, col: -1, row: -1, asked: "", pane: null, pick: null };
  await paneCame(ui, doc);
  const home = ui.pane.id;
  ui.whole = true;
  map_pane_now(ui, doc);
  for (let i = 0; i < 400 && ui.pane.id === home; i++) await new Promise((r) => setTimeout(r, 25));
  assert.equal(ui.pane.input.room.level, MAPPANE_LEVEL_WHOLE);
  const body = mapBuild({ ui, pane: ui.pane }, spec);
  assert.equal(body.line.subject, `${spec.strings.padMoves} · ${spec.strings.moveWhole}`);
});

test("a room whose picture has not come has no picture and no card lines, and still validates", () => {
  const body = mapBuild({ ui: { whole: false, cursor: -1, pick: null }, pane: null }, spec);
  assert.deepEqual(validate(body.props, schema), []);
  assert.equal(body.props.regions.pane.picture, "");
  assert.deepEqual(body.requests, []);
});

test("the trip: the places with a trodden line, and how many of them he had not been in at the last dock", async () => {
  const { text, cells } = await save_made((c) => [[c[0], 4, 4, 9, 9]]);
  const { game } = await (await import("../src/map-pane.mjs")).map_pane_game(files, dock_doc(text));
  assert.deepEqual(mappane_trip(game, null), { walked: 0, fresh: -1 }, "no line, no record");
  game.place[cells[0]].trod[3] = 0b101;
  game.place[cells[1]].trod[5] = 0b1;
  assert.deepEqual(mappane_trip(game, null), { walked: 2, fresh: -1 }, "no record kept: the walked places alone");
  const seen = mappane_seen_new();
  game.place[cells[0]].entered = 1;
  game.place[cells[1]].entered = 1;
  mappane_seen_take(game, seen);
  assert.deepEqual(mappane_trip(game, seen), { walked: 2, fresh: 0 }, "both were entered at the record's dock (entered places are seen whole)");
  game.place[cells[0]].entered = 0;
  game.place[cells[0]].seen.fill(0b1);
  mappane_seen_take(game, seen);
  assert.deepEqual(mappane_trip(game, seen), { walked: 2, fresh: 1 }, "a place he had only seen part of is new");
  assert.deepEqual(map_pane_trip({ game }, { st: { mapSeen: null } }), { walked: 2, fresh: -1 });
});
