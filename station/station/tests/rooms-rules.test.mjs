// The rooms' rules (rooms-rules.json, read by state.mjs): the ladder, the ceiling of ten, and the themed find as save state, with the find requirement (rooms.needFind) off and on.
//   node --test prototypes/station/tests/rooms-rules.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import RULES from "../../ui/specs/station/rooms-rules.json" with { type: "json" };
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const on = { ...S.DEFAULT_SETTINGS, economy: "decided", roomRules: { needFind: true } }, off = { ...S.DEFAULT_SETTINGS, economy: "decided" };
const world = (turn = 5, e = 99) => { const st = S.freshSt("w1", turn, 1000); S.normalize(st); st.e = e; st.firstMibi = false; return st; };

test("the rules are data: ten rooms at most, the ladder 0, 4, 8, 12 then 4 more each, four themes with their finds, the find requirement off on this branch", () => {
  assert.deepEqual([RULES.max, RULES.ladder.first, RULES.ladder.step, RULES.needFind], [10, [0, 4, 8, 12], 4, false]);
  assert.deepEqual(RULES.themes.map((t) => t.id), ["roots", "reeds", "boulders", "ferns"]); assert.deepEqual(RULES.themes.slice(1).map((t) => t.find.name), ["reed bundle", "moss stone", "fern crown"]);
  assert.equal(S.ROOMS_MAX, 10); assert.equal(S.roomRules(off).needFind, false, "off by default"); assert.equal(S.roomRules(on).needFind, true, "a rules override turns it on");
});

test("the ladder: 0, 4, 8, 12, then 4 more each room, to ten rooms", () => {
  assert.deepEqual(Array.from({ length: 10 }, (_, k) => S.ladderPrice(k + 1)), [0, 4, 8, 12, 16, 20, 24, 28, 32, 36]);
});

test("a room added takes mibis at once: no settling, the log line ends after the price, a saved settleUntil is ignored", () => {
  const st = world(5); const r1 = S.addRoom(st, off); assert.deepEqual([r1.ok, r1.room, r1.theme], [true, 1, "reeds"]);
  assert.deepEqual(st.roomMeta[1], { theme: "reeds" }); const r2 = S.addRoom(st, off); assert.deepEqual([r2.room, r2.theme], [2, "boulders"]);
  assert.match(st.log.find((l) => /Reeds/.test(l)), /Added the Reeds room · [^·]*$/); assert.ok(!st.log.some((l) => /settle/.test(l)));
  st.roomMeta[1].settleUntil = 99; assert.equal(S.freeSlot(st, 1), 0, "a saved settleUntil is ignored");
});

test("a new room takes a mibi at once: a free place in it, a move, a bring back, a placed young", () => {
  const st = world(5); S.seedAdults(st, "S01", 5, 8, { ...off, rooms: 1 }); S.addRoom(st, off);
  assert.equal(S.roomCount(st, off), 2, "the room is on the rail at once");
  assert.deepEqual(S.freePlace(st, off), { room: 1, slot: 0 }, "the full house has a place in the new room"); assert.equal(S.placeBlock(st, off), null);
  const m = st.mibis[0]; assert.equal(S.moveBlock(st, m, 1, off), null); assert.equal(S.moveMibi(st, m, 1, off).ok, true); assert.equal(m.room, 1);
  const t = st.mibis[1]; st.tuckSeq = 1; t.tucked = { turn: 5, seq: 1, from: 0 }; t.room = t.slot = t.bay = null;
  assert.equal(S.bringOutBlock(st, { carried: [] }, t, 1, off), null, "bring back into the new room is allowed");
});

test("ten rooms at most: at ten the Add a room row is gone; with every themed room built it is gone too; the ladder holds to ten", () => {
  const st = world(); assert.deepEqual([S.canAddRoom(st, off), S.roomPrice(st, off)], [true, 0], "the first room added is free");
  for (let n = 1; n <= 3; n++) { assert.equal(S.addRoom(st, off).ok, true); st.turn += 3; }
  assert.deepEqual([st.rooms, S.canAddRoom(st, off), S.roomPrice(st, off), S.addRoomBlock(st, off)], [4, false, null, { key: "all" }], "four themes, four rooms: the row is gone");
  assert.deepEqual([0, 1, 2, 3].map((i) => S.roomName(st, i)), ["Roots", "Reeds", "Boulders", "Ferns"]);
  const rules = { ...off, roomRules: { themes: [...RULES.themes, ...["a", "b", "c", "d", "e", "f"].map((id) => ({ id, name: id, lifeSupport: false, find: { id: "find-" + id, name: id } }))] } };
  const ten = world(); ten.rooms = 9; assert.deepEqual([S.canAddRoom(ten, rules), S.roomPrice(ten, rules)], [true, 32], "nine rooms and themes left: the tenth costs 32");
  ten.rooms = 10; assert.deepEqual([S.canAddRoom(ten, rules), S.roomPrice(ten, rules), S.addRoomBlock(ten, rules)], [false, null, { key: "all" }], "at ten rooms the row is gone, themes or not");
  assert.deepEqual([4, 5, 6, 7, 8, 9].map((i) => S.roomName(ten, i)), ["Glade", "Mist", "Dell", "Brook", "Cairn", "Hollow"], "past the painted rooms a fixture's rooms carry stand-in names");
  assert.equal(S.roomCount(ten, off), 10);
});

test("the find off: a room needs its price only (the first unbuilt theme, no find asked, none spent)", () => {
  const st = world(); st.finds = ["ferns"];
  assert.equal(S.addRoomBlock(st, off), null, "no find at home asked"); const r = S.addRoom(st, off); assert.deepEqual([r.ok, r.theme], [true, "reeds"]);
  assert.deepEqual(st.finds, ["ferns"], "a find held at home is not spent while the flag is off");
});

test("the find on: the row needs a find at home; a find is held per theme, one each, only for a theme not built; building the room consumes it", () => {
  const st = world(5, 99); assert.deepEqual([S.findsHome(st, on), S.addRoomBlock(st, on)], [[], { key: "find" }], "needs a find"); assert.deepEqual(S.addRoom(st, on), { ok: false, key: "find" });
  assert.equal(st.rooms, 1); assert.equal(st.e, 99, "nothing spent");
  assert.equal(S.addFind(st, "reeds", on), true); assert.equal(S.addFind(st, "reeds", on), false, "one find a theme"); assert.equal(S.addFind(st, "roots", on), false, "the first room's theme is built: no find for it"); assert.equal(S.addFind(st, "nope", on), false);
  assert.deepEqual(S.findsHome(st, on), ["reeds"]); assert.equal(S.addRoomBlock(st, on), null);
  st.e = 0; assert.equal(S.addRoomBlock(st, on), null, "found, and the first room is free"); st.e = 99;
  const r = S.addRoom(st, on); assert.deepEqual([r.ok, r.theme, r.room], [true, "reeds", 1]); assert.deepEqual(S.findsHome(st, on), [], "the find was consumed with the room"); assert.deepEqual(st.finds, []);
  assert.deepEqual([st.roomMeta[1].theme, S.roomName(st, 1)], ["reeds", "Reeds"]);
});

test("the find on, several finds: the room built is the one asked (or the first found); the order of finds decides the house; the rail keeps the bought order", () => {
  const st = world(5, 99); S.addFind(st, "ferns", on); S.addFind(st, "boulders", on);
  assert.deepEqual(S.findsHome(st, on), ["ferns", "boulders"]); assert.equal(S.nextTheme(st, on), "ferns"); assert.equal(S.nextTheme(st, on, "boulders"), "boulders"); assert.equal(S.nextTheme(st, on, "reeds"), "ferns", "a theme with no find is not chosen");
  const r = S.addRoom(st, on, "boulders"); assert.deepEqual([r.room, r.theme, S.roomName(st, 1), S.themeIndex(st, 1)], [1, "boulders", "Boulders", 2], "the painting follows the theme, not the place in the order");
  assert.deepEqual(S.findsHome(st, on), ["ferns"], "only the used find is spent"); st.turn += 3;
  const r2 = S.addRoom(st, on); assert.deepEqual([r2.room, r2.theme, S.roomName(st, 2), S.themeIndex(st, 2)], [2, "ferns", "Ferns", 3]);
  assert.equal(S.canAddRoom(st, on), true, "Reeds is unbuilt; with no find the row stays and is held"); assert.equal(S.addRoomBlock(st, on).key, "find");
});

test("the rooms and the finds survive the save", () => {
  const st = world(5); S.addFind(st, "ferns", on); S.addRoom(st, off); const back = S.normalize(JSON.parse(JSON.stringify(st)));
  assert.deepEqual([back.roomMeta, back.finds], [st.roomMeta, st.finds]); assert.deepEqual([back.roomMeta[1].theme, S.roomName(back, 1)], ["reeds", "Reeds"]);
  const old = S.normalize({ ...JSON.parse(JSON.stringify(world(5))), roomMeta: undefined, finds: undefined, rooms: 3 }); assert.deepEqual([old.roomMeta, old.finds], [[], []]);
  assert.deepEqual([0, 1, 2].map((i) => S.roomName(old, i)), ["Roots", "Reeds", "Boulders"], "a save of before: the i-th theme");
});
