// While you were away (away.mjs; Idle's line): what the game already records, after the last touch, newest first, one at a time.
//   node --test station/station/tests/away.test.mjs
import "./fixtures/rooms.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { awayNews, roundLine } from "../src/away.mjs";
import { idleLine } from "../src/views/idle-props.mjs";
import { wake } from "../src/intents/frame.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), specs = path.resolve(here, "../../ui/specs/station");
const framesDir = path.resolve(here, "../../species/frames/language");
const frameFiles = readdirSync(framesDir).filter((file) => file.startsWith("species-"));
setFrames(frameFiles.map((file) => JSON.parse(readFileSync(path.join(framesDir, file), "utf8"))));
const frame = JSON.parse(readFileSync(path.join(specs, "frame.json"), "utf8")), away = frame.idle.strings.away;
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 2 }, T0 = Date.UTC(2026, 11, 1), MIN = 60000;
const world = () => {
  const st = S.freshSt("w1", 3, T0); S.normalize(st); st.firstMibi = false; st.dock = { docked: true, at: T0 };
  S.seedAdults(st, "S01", 5, 3, settings);
  for (const m of st.mibis) m.page = { looked: [], sights: {}, carried: {} };
  st.touchedAt = T0; return st;
};
const sv0 = () => ({ v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], carried: [], tier: 1, shield: 3 });
const crate = { id: "c1", n: 1, turn: 0, at: T0, e: 3, d: 3, s: 4, pods: [], met: [], explored: 0, of: 0, lines: [] };

test("every kind of news, newest first, in the spec's words (and the land's name once it is named)", () => {
  const st = world(), [a, b, c] = st.mibis; a.name = "Wren"; b.name = "Charlie"; c.name = "Kenya";
  b.growAt = T0 + 1 * MIN; a.elder = { turn: 1, at: T0 + 2 * MIN, through: b.id, throughName: "Charlie" };
  st.features = [{ room: 0, spot: 0, kind: "pool", start: T0, minutes: 3 }];   // done at T0 + 3 min
  a.diary = [{ kind: "filled", chapter: S.frameFor(a).chapters[0].id, at: T0 + 4 * MIN }];
  c.diary = [{ kind: "spot", ground: "h", at: T0 + 5 * MIN }, { kind: "spot", ground: "s", at: T0 + 6 * MIN }];
  const lines = (now) => awayNews(st, away, now).map((one) => one.line);
  assert.deepEqual(lines(T0 + 10 * MIN), ["Your land: Kenya took up wading", "Your land: Kenya found the shore",
    "Wren's page has a new line", "The wading pool is ready", "Wren is an elder now", "Charlie grew up"]);
  st.landName = "Hollow"; assert.equal(lines(T0 + 10 * MIN)[0], "Hollow: Kenya took up wading");
  assert.deepEqual(lines(T0 + 2.5 * MIN), ["Wren is an elder now", "Charlie grew up"], "only what has happened by now");
});
test("today's lines first, then the news newest first, each for a while, then round again", () => {
  const st = world();
  st.bayHeld = [crate];
  st.mibis[0].name = "Wren";
  st.mibis[1].name = "Charlie";
  st.mibis[1].growAt = T0 + MIN;
  st.mibis[0].elder = { turn: 1, at: T0 + 2 * MIN };
  const sv = { ...sv0(), bay: [crate] };
  const mk = (at) => ({ st, sv, settings, docked: true, idleAt: T0 + 5 * MIN, now: T0 + 5 * MIN + at });
  const round = away.roundMs, seen = [0, 1, 2, 3].map((k) => idleLine(mk(k * round + 1), frame.idle));
  st.touchedAt = T0;
  for (const k of [0, 1, 2]) assert.equal(seen[k], ["A crate waits at the dock", "Wren is an elder now", "Charlie grew up"][k]);
  assert.equal(seen[3], "A crate waits at the dock", "round again");
  assert.equal(idleLine(mk(round - 1), frame.idle), "A crate waits at the dock", "a line stays till its time is up");
  {
    const bare = world(); bare.mibis[0].elder = { at: T0 + MIN };
    const at = (now) => ({ st: bare, sv: sv0(), settings, docked: true, idleAt: T0, now });
    assert.equal(idleLine(at(T0 + 5 * MIN), frame.idle), "An expedition to another place brings Energy", "the rest line is today's line, first");
    assert.equal(idleLine(at(T0 + 5 * MIN + away.roundMs), frame.idle), `${S.cap(bare.mibis[0].name)} is an elder now`, "then the news");
  }
  {
    const quiet = world(), at = { st: quiet, sv: sv0(), settings, docked: true, idleAt: T0, now: T0 + MIN };
    assert.equal(idleLine(at, frame.idle), "An expedition to another place brings Energy", "nothing at all: the rest line, never empty");
  }
});
test("at most the eight newest", () => {
  const st = world();
  st.features = [];
  for (let i = 0; i < 12; i++) st.features.push({ room: 0, spot: i, kind: "turf", start: T0 + i * MIN, minutes: 1 });
  const news = awayNews(st, away, T0 + 60 * MIN);
  assert.equal(news.length, 8);
  assert.equal(news[0].at, T0 + 12 * MIN);
  assert.equal(news[7].at, T0 + 5 * MIN);
});
test("a touch or any key wakes the Station and clears the list; nothing counts what you missed", () => {
  const st = world();
  st.mibis[0].elder = { at: T0 + MIN };
  const now = Date.now();
  st.touchedAt = now - 10 * MIN;
  st.mibis[0].elder.at = now - MIN;
  assert.equal(awayNews(st, away, now).length, 1);
  let saved = null;
  wake({ st, ui: { idle: true }, goto() {}, save() { saved = JSON.stringify(st); } }, "home");
  assert.ok(saved, "the wake saves");
  assert.ok(st.touchedAt >= now); assert.deepEqual(awayNews(st, away, st.touchedAt + MIN), []);
  assert.deepEqual(awayNews(st, away, st.touchedAt), [], "not even a moment before it");
});
test("every line is six words or fewer; a line that long names would run over is left out, never cut", () => {
  const st = world();
  const [a, b] = st.mibis;
  a.name = "Mara Lee";
  b.name = "Wren";
  a.growAt = T0 + MIN;
  b.growAt = T0 + MIN;
  a.diary = [{ kind: "spot", ground: "h", at: T0 + MIN }];
  b.diary = [{ kind: "spot", ground: "h", at: T0 + MIN }];
  const lines = awayNews(st, away, T0 + 5 * MIN).map((one) => one.line);
  assert.ok(lines.includes("Wren grew up") && lines.includes("Mara Lee grew up"));
  assert.ok(lines.includes("Your land: Wren found the shore"));
  assert.ok(lines.includes("Your land: Mara Lee found the shore"), "a name counts as one word, however many it has");
  for (const one of awayNews(st, away, T0 + 5 * MIN)) { assert.ok(one.words <= 6, one.line); assert.ok(!/\d/.test(one.line), one.line); }
  st.mibis[2].name = "Bartholomew Maximilian the Third of Hollow";
  st.mibis[2].growAt = T0 + MIN;
  assert.ok(awayNews(st, away, T0 + 5 * MIN).some((one) => /Bartholomew/.test(one.line)), "a long name is one word");
  const wide = (text) => text.length * 20;   // 992 px holds 49 letters
  const fit = awayNews(st, away, T0 + 5 * MIN, wide, 992);
  assert.ok(!fit.some((one) => /Bartholomew/.test(one.line)), "wider than the foot line: left out, not cut");
  assert.ok(fit.some((one) => one.line === "Wren grew up"));
  const turf = world(); turf.features = [{ room: 0, spot: 0, kind: "reeds", start: T0, minutes: 1 }];
  for (const line of awayNews(turf, away, T0 + 5 * MIN).map((one) => one.line)) assert.ok(!/\bold path\b/.test(line));
  turf.mibis[0].name = "Kenya"; turf.mibis[0].diary = [{ kind: "spot", ground: "p", at: T0 + MIN }];
  assert.ok(awayNews(turf, away, T0 + 5 * MIN).some((one) => one.line === "Your land: Kenya found the path"));
});
test("wake, save, reload, rest: the cleared news does not come back", () => {
  const st = world(); st.mibis[0].elder = { at: T0 + 2 * MIN }; st.touchedAt = T0;
  assert.equal(awayNews(st, away, T0 + 5 * MIN).length, 1);
  let bytes = null;
  const h = { st, ui: { idle: true, touchWall: T0 + 4 * MIN }, goto() {} };
  h.save = () => { st.touchedAt = h.ui.touchWall; bytes = JSON.stringify(st); };
  wake(h, "home");
  const back = JSON.parse(bytes); S.normalize(back);
  assert.deepEqual(awayNews(back, away, T0 + 9 * MIN), [], "after a reload the list is empty");
});
test("an old save loads: no touchedAt, nothing counts, and the line is today's alone", () => {
  const st = world(); delete st.touchedAt; st.mibis[0].elder = { at: T0 + MIN }; st.mibis[1].growAt = T0 + MIN;
  st.bayHeld = [crate]; const old = JSON.parse(JSON.stringify(st)); S.normalize(old); assert.equal(old.touchedAt, undefined);
  assert.deepEqual(awayNews(old, away, T0 + 9 * MIN), []);
  const at = { st: old, sv: { ...sv0(), bay: [crate] }, settings, docked: true, idleAt: T0, now: T0 + 99 * MIN };
  assert.equal(idleLine(at, frame.idle), "A crate waits at the dock");
  assert.equal(roundLine("", [], away, T0, T0), "");
});
