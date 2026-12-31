// Pods' props: the view the face takes, views/pods-props.mjs, in Node: the nursery, what the pods hold, the pairing screen and her page. Plain JSON that names what and never where: it validates against pods.props.json in every state, holds no rectangle, no measure and no colour, and fits the
// 32 KiB props budget with the frame beside it. Then what her page says.
//   node --test station/station/tests/pods-props.test.mjs
// PRE-LANGUAGE FIXTURE (release 21a): these rules are frame-independent, but their cases are the S01, S02 and S03 chapters of the form frames (versions 2 to 6, kept on disk beside the language frames), with their sealed chapters; the game itself loads the version 8 frames (frames-twenty.test.mjs).
import { lineCased } from "./fixtures/line-case.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, podGenome } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { foundWords, foundWord } from "../src/views/rail-words.mjs";
import * as T from "../src/sitting.mjs";
import { portrait } from "../src/intents/page-acts.mjs";
import { restingNow } from "../src/views/habitat-props.mjs";
import { podsProps as podsPropsUnchecked } from "../src/views/pods-props.mjs";
S.useNameList("en-short-1");
const podsProps = lineCased(podsPropsUnchecked, "pods");

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8"))).filter((f) => !f.species.draft));
const J2 = (f) => JSON.parse(readFileSync(f, "utf8"));
const J = (f) => JSON.parse(readFileSync(path.join(specs, f), "utf8")), spec = J("pods.json"), frameSpec = J("frame.json"), schema = J("pods.props.json");
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided" };
const SPECIES = readdirSync(framesDir).filter((f) => f.startsWith("species-") && !JSON.parse(readFileSync(path.join(framesDir, f), "utf8")).species.draft).map((f) => f.slice(8, 11));   // a draft species is not loaded


function validate(v, sc, at = "$", out = []) {
  if (sc.$ref) return validate(v, schema.$defs[sc.$ref], at, out);
  if (sc.oneOf) { const tries = sc.oneOf.map((o) => validate(v, o, at, [])); if (tries.filter((t) => !t.length).length !== 1) out.push(`${at}: matches ${tries.filter((t) => !t.length).length} of the ${sc.oneOf.length} forms (${tries.map((t) => t[0]).join("; ")})`); return out; }
  if (sc.enum && !sc.enum.includes(v)) { out.push(`${at}: ${JSON.stringify(v)} is not one of ${JSON.stringify(sc.enum)}`); return out; }
  if (sc.type) {
    const ts = [].concat(sc.type), ty = v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v;
    if (!ts.includes(ty) && !(ty === "integer" && ts.includes("number"))) { out.push(`${at}: a ${ty}, wanted ${ts.join(" or ")}`); return out; }
  }
  if (Array.isArray(v) && sc.items) v.forEach((x, i) => validate(x, sc.items, `${at}[${i}]`, out));
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const k of sc.required ?? []) if (!(k in v)) out.push(`${at}: ${k} is required`);
    for (const [k, x] of Object.entries(v)) { const p = sc.properties?.[k]; if (p) validate(x, p, `${at}.${k}`, out); else if (sc.additionalProperties === false) out.push(`${at}: ${k} is not a prop`); else if (sc.additionalProperties) validate(x, sc.additionalProperties, `${at}.${k}`, out); }
  }
  return out;
}

// ---- the worlds ----
const home = (n, species = "S01", gs = 3) => { const st = S.freshSt("w1", 1, 1000); S.normalize(st); for (let i = 0; i < n; i++) S.seedPodFromGenome(st, podGenome(frameOf(species), gs + i), settings, 1000); st.d = 40; st.e = 20; st.s = 20; st.readEver = true; return st; };
const ui = (over = {}) => ({ view: "nursery", focus: { cur: null }, ...over });
const metrics = J2(path.resolve(here, "../../../tools/station-face/metrics.json"));
const model = (st, over = {}, focus = null) => ({ st, settings, docked: true, crates: 0, now: 5000, ui: ui(over), focus, metrics, frameSpec });
const body = (m) => podsProps(m, spec, frameSpec);

function scenes() {
  const out = [];
  for (const id of SPECIES) {
    const sp = home(0); S.seedAdults(sp, id, 5, 1, settings); const m = sp.mibis[0], last = Math.max(0, frameOf(id).chapters.length - 1);
    out.push([`${id}: her page`, model(sp, { view: "room", page: m.id, lane: 0 }, "rail")], [`${id}: her page, the last chapter`, model(sp, { view: "room", page: m.id, lane: last }, "rail")]);
  }
  return out;
}
const SCENES = scenes();

test("the view validates against pods.props.json in every state of every species", () => {
  for (const [name, m] of SCENES) assert.deepEqual(validate(body(m).props, schema), [], name);
});
test("props name what and never where: no rectangle, position, measure or colour anywhere in the body", () => {
  const WHERE = /^(rect|rects|x|y|w|h|at|pos|centre|center|pitch|lift|colour|colours|fill|edge|ground|px|weight|ctx|R)$/;
  const walk = (v, at, name) => { if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${at}[${i}]`, name)); else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { assert.ok(!WHERE.test(k), `${name}: ${at}.${k} is a where`); walk(x, `${at}.${k}`, name); } };
  for (const [name, m] of SCENES) { const v = body(m); walk(v.props, "props", name); assert.ok(!JSON.stringify(v.props).match(/\[\d+,\d+,\d+,\d+\]/), name + ": a 4-number rectangle"); }
});
test("the props and the frame beside them fit the 32 KiB budget in every scene", () => {
  let worst = 0, at = "";
  for (const [name, m] of SCENES) { const n = JSON.stringify({ t: "props", seq: 1, screen: "pods", ...body(m).props, frame: { top: { screen: "pods", title: "Pods", turn: 99, materials: { e: 1, d: 2, s: 3 } }, line: body(m).line, plate: { text: "", timed: true } } }).length; if (n > worst) { worst = n; at = name; } }
  assert.ok(worst < 32768, `${worst} bytes in "${at}"`);
});
test("every focus target the props list is a target of the state's graph, and every selector names a target or the ring itself", () => {
  for (const [name, m] of SCENES) {
    const p = body(m).props, graph = spec.focus[p.state] ?? {}, ids = new Set(p.focus.targets.map((t) => t.id));
    for (const t of p.focus.targets) assert.ok(graph[t.group], `${name}: ${t.id}'s group ${t.group} is in focus.${p.state}`);
    for (const [k, v] of Object.entries(p.focus.resolve)) if (v != null) assert.ok(ids.has(v) || v === p.focus.cur, `${name}: ${k} → ${v} is not a target`);
  }
});

test("her page: the chapter rows of every kind start under what she can spend and end, with the two buttons, above the foot", () => {
  const Wd = spec.regions.page.wide;
  for (const id of SPECIES) {
    const st = home(0); S.seedAdults(st, id, 5, 1, settings); const m = st.mibis[0], n = frameOf(id).chapters.length;
    const v = body(model(st, { view: "room", page: m.id, lane: 0 }, "rail")), stage = v.requests.find((r) => r.kind === "pagestage");
    const cells = stage.rows.cells, last = cells[n - 1], btn = stage.buttons[0];
    assert.equal(cells[0].y, Wd.rows.top, id + ": the first row stands under her supplies, not over her name");
    assert.ok(last.y + stage.rows.h <= btn.y, id + ": the rows end above the buttons");
    assert.ok(btn.y + btn.h <= Wd.rect[3] - 11, id + ": the buttons end above the foot");
    assert.ok(stage.rows.h >= 40 || n > 7, id + ": a row of a live kind (seven chapters at most) is not squeezed below 40");
  }
});
test("her page (station-match-3 slice 1a): her own state, not the pod reading screen: name, origin, the tag, ONE stage picture with the chips on her body and the ring on the chapter in hand, the rows' words, the foot line", () => {
  const st = home(0); S.seedAdults(st, "S01", 5, 1, settings); const m = st.mibis[0], fr = frameOf("S01"); m.page = { looked: [], sights: {} }; const v = body(model(st, { view: "room", page: m.id, lane: 0 }, "rail")), R = v.props.regions;
  assert.deepEqual(R.page.hand.items.map((one) => one.glyph), [false, false, false, true], "care kind: three counters, then her samples");
  { const st2 = home(0); S.seedAdults(st2, "S05", 5, 1, settings);
    const w = body(model(st2, { view: "room", page: st2.mibis[0].id, lane: 0 }, "rail")).props.regions.page.hand;
    assert.equal(w.items.length, 3, "a kind with none: the three counters alone"); }
  assert.equal(v.props.state, "page"); assert.deepEqual(Object.keys(R), ["page"], "only her page's region: no read, no chamber, no two frames");
  assert.equal(R.page.name, S.cap(m.name)); assert.ok(R.page.origin.startsWith(S.cap(S.spName(m)))); assert.equal(R.page.tag, spec.strings.read.board); assert.equal(R.page.wide, true, "her page is the wide form"); assert.deepEqual(v.line, { ok: spec.strings.read.pageHintLook, back: frameSpec.strings.answer.rooms.habitat, subject: "", need: "" }, "the foot line: ✓'s word, the pad's, the way back");
  assert.deepEqual(R.page.rail.cells.map((c) => c.id), fr.chapters.map((c) => c.id), "every chapter is a cell, the same size"); assert.deepEqual(R.page.rail.cells.map((c) => c.hand), fr.chapters.map((_, i) => i === 0), "the frame is on the chapter in hand");
  assert.deepEqual(R.page.rail.cells.map((c) => c.sub), fr.chapters.map((c) => (c.traits.every((t) => t.nature === "doing") ? spec.strings.read.railWatch : spec.strings.read.railToSee)), "nothing seen yet: 'to see' for her body's chapters, 'watch her' for what she does");
  assert.deepEqual(v.props.focus.targets.map((t) => t.id), ["pic", ...fr.chapters.map((_, i) => "rail." + i), "btn.portrait", "btn.rename"], "her picture, a target a cell, the two buttons"); assert.equal(v.cur, "rail.0", "the ring is the chapter in hand");
  assert.equal(body(model(st, { view: "room", page: m.id, lane: 3 }, "rail")).cur, "rail.3");
  m.page.looked = [fr.chapters[0].id]; const seen = body(model(st, { view: "room", page: m.id, lane: 0 }, "rail.0")).props.regions.page.rail.cells[0]; assert.ok(seen.sub && seen.sub !== spec.strings.read.railToSee && !/\d/.test(seen.sub), "a chapter looked at says what was found, or 'seen', never a number"); m.page.looked = [];
  assert.ok(R.page.origin === S.cap(S.spName(m)) || R.page.origin.includes("· found "), "her kind, and where she is from when her record has it"); const was = m.from; m.from = { n: 0, g: "rock", how: "" }; { const full = S.cap(S.spName(m)) + " · found by the rocks", got = body(model(st, { view: "room", page: m.id, lane: 0 }, "rail.0")).props.regions.page.origin;
    const cut = got.endsWith("\u2026") && full.startsWith(got.slice(0, -1));
    assert.ok(got === full || got === S.cap(S.spName(m)) || cut, "the whole line, or her kind alone when the line does not fit: " + got); } m.from = was;
  const stage = v.requests.filter((r) => r.kind === "pagestage"); assert.equal(stage.length, 1, "the stage is one picture"); assert.equal(stage[0].id, R.page.stage); assert.deepEqual(stage[0].size, spec.regions.page.wide.rect.slice(2)); assert.ok(v.touch.areas.every((a) => a.rect[3] >= 48), "every row and the pill are 48 tall or more"); { const ids = v.touch.areas.map((area) => area.id), count = fr.chapters.length; assert.deepEqual(ids.slice(0, 1 + count), ["pic", ...fr.chapters.map((_, at) => "rail." + at)], "a finger on her picture or a row"); assert.deepEqual(ids.slice(-3), ["btn.portrait", "btn.rename", "tag"], "a button or the pill"); assert.ok(ids.slice(1 + count, -3).every((id) => /^rail\.\d+$/.test(id)), "a chapter's ring on her picture is its row"); }
  assert.equal(stage[0].hand, fr.chapters[0].id); const ring = stage[0].spots.filter((s) => s.ring); assert.equal(ring.length, 1, "the ring stands on the chapter in hand only"); assert.equal(ring[0].chapter, fr.chapters[0].id); assert.equal(ring[0].ring.split(",").length, fr.chapters[0].traits.length, "a petal a trait");
  assert.equal(v.requests.filter((r) => r.kind === "readchamber").length, 0, "no chamber picture on her page");
  const v2 = body(model(st, { view: "room", page: m.id, lane: 3 }, "rail")); assert.notEqual(v2.props.regions.page.stage, R.page.stage, "the picture is another when the chapter in hand is another");
  assert.deepEqual(body(model(st, { view: "room", page: m.id, lane: 0 }, "rail")).props.regions.page, R.page, "the same state gives the same props");
});

test("a row's found words: the brow tassels read 'tassels' when on and leave the row when off", () => {
  const chapter = { traits: [{ id: "brow-tassels", name: "Brow tassels" }] };
  const row = (look) => foundWords(chapter, () => ({ looks: [{ look, shows: true }] }), foundWord("S01"));
  assert.equal(row("on"), "tassels"); assert.equal(row("off"), "");
});
test("her page (ui-watch-minute-1): the foot counts the minute of watching her down; her Portrait row says what to do", () => {
  const st = home(0); S.seedAdults(st, "S01", 5, 2, settings); const m = st.mibis[0], words = J("habitat.json").strings;
  const sv = { v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], carried: [], tier: 1, shield: 3 };
  const foot = (ring, extra = {}) => {
    const view = model(st, { view: "room", page: m.id, lane: 0, ring }, ring);
    return body({ ...view, sv, ...extra }).line.subject;
  };
  const watchFor = (ms) => { for (let at = 0; at < ms; at += 250) S.benchWatch(st, sv, m, 250, settings); };
  m.page = { looked: [], sights: {} };
  assert.equal(foot("pic"), "", "before the first frame of the watch");
  watchFor(15000);
  assert.equal(foot("pic"), "Watching her · 45 s", "15 s in: 45 s left");
  assert.equal(foot("rail"), "", "the ring left her picture: the normal line");
  watchFor(40000);
  assert.equal(foot("pic"), "Watching her · 5 s", "55 s in");
  assert.equal(S.watchLeftMs(st, m, settings), 5000);
  T.devGrantSitting(st, 5000); m.habits = []; m.walked = [];
  assert.equal(foot("btn.portrait"), "Watching her · 5 s", "the minute counts with the ring on Portrait too");
  watchFor(5000); m.habits = [];
  assert.equal(foot("btn.portrait"), "No pose seen yet · watch her for a minute", "no pose seen yet, awake");
  st.upTrip = S.lastTripNum(st);   // nobody is kept up for the evening
  const rest = J("vivarium.json").rules.rest, times = Array.from({ length: 144 }, (_, at) => at * 600);
  const asleepAt = times.find((time) => restingNow(st, sv, settings, time, rest, m));
  assert.notEqual(asleepAt, undefined, "she sleeps at some time of the day");
  assert.equal(foot("btn.portrait", { time: asleepAt, restRules: rest }), words.noPoseAsleep);
  const said = [], host = { st, sv, settings, now: () => 0, time: () => asleepAt, say: (text) => said.push(text), specs: { habitat: J("habitat.json"), sitting: J("sitting.json"), vivarium: J("vivarium.json") } };
  portrait(host, m);
  assert.deepEqual(said, [words.noPoseAsleep], "pressing the row while she sleeps says the same as the row");
});
test("her page (ui-page-foot-out-1): with an expedition out her portrait line comes before 'The expedition is still out'", () => {
  const st = home(0); S.seedAdults(st, "S01", 5, 2, settings); const mibi = st.mibis[0], now = 5000, hours = 3600000;
  const sv = { v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], carried: [], tier: 1, shield: 3, expOut: 1 };
  mibi.page = { looked: [], sights: {} }; mibi.habits = []; mibi.name = "Loika";
  const page = (ring) => model(st, { view: "room", page: mibi.id, lane: 0, ring }, ring);
  const foot = (ring, over = {}) => body({ ...page(ring), now, sv, ...over }).line.subject;
  assert.equal(foot("pic"), "", "no portrait: nothing of hers to say, the middle is left to the expedition line");
  st.sittingCrates.push({ id: "sit1", mibiId: mibi.id, start: now, painted: false, opened: false });
  mibi.portrait = { state: "painting", crate: "sit1" };
  for (const ring of ["pic", "btn.rename", "btn.portrait", "rail"]) {
    assert.equal(foot(ring), "Loika's portrait is on its way · 15 min", "the wait, ring on " + ring);
  }
  assert.equal(foot("pic", { sv: { ...sv, expOut: 0 } }), "", "no expedition out: the foot is as it was");
  assert.equal(foot("pic", { docked: false }), "", "away: the expedition line is not the foot's, nothing is added");
  assert.equal(foot("pic", { now: now + hours }), "Loika's portrait has come", "the portrait has come");
});
test("her page (ui-watch-noted-1): when a watch notes a habit the foot says so, named as her Data row names it", () => {
  const st = home(0); S.seedAdults(st, "S01", 5, 2, settings); const mibi = st.mibis[0], words = J("habitat.json").strings;
  const sv = { v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], carried: [], tier: 1, shield: 3 };
  mibi.page = { looked: [], sights: {} }; mibi.habits = [];
  let result = null;
  for (let at = 0; at < 60000; at += 250) result = S.benchWatch(st, sv, mibi, 250, settings);
  assert.ok(result.habit, "the minute noted a habit");
  const noted = { id: mibi.id, text: words.watchNoted.replace("{habit}", words.watchHabits[result.habit]) };
  const view = model(st, { view: "room", page: mibi.id, lane: 0, ring: "pic" }, "pic");
  assert.equal(body({ ...view, sv, noted }).line.subject, "Noted · " + words.watchHabits[result.habit]);
  assert.equal(body({ ...view, sv, noted: null }).line.subject, "", "after the few seconds the foot is as it was");
});
