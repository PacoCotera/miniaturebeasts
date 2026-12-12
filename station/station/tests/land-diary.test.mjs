// Her diary (land-diary-1): the record kept on each mibi, its lines in the picture's words, and the panel beside her on your land.
//   node --test station/station/tests/land-diary.test.mjs
import "./fixtures/rooms.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import * as S from "../src/state.mjs";
import * as U from "../src/cassette-use.mjs";
import { makeCassette } from "../../species/framework/cassette.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { diaryRows, wrap, diaryWindow, diaryMaxFirst } from "../src/views/diary-lines.mjs";
import { landPicture } from "../src/land-picture.mjs";
import { setLandPatch, setLandCreatures, landPatch } from "../src/land-files.mjs";
import { LAND_PATCHES } from "../src/land.mjs";
import { openLand, landIntent, followTick, seeHer } from "../src/intents/land.mjs";
import { carryPlan, cuesOf } from "../src/carry.mjs";
import { decodePNG } from "../../ui/png.mjs";
import { walkart_load } from "../../../src/store/walkart.mjs";
import { creatureart_load } from "../../../src/store/creatureart.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), ui = path.resolve(here, "../../ui"), root = path.resolve(here, "../../..");
setFrames(withSeals(readdirSync(path.join(ui, "../species/frames/language")).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(ui, "../species/frames/language", f), "utf8")))));
const specs = path.join(ui, "specs/station"), json = (name) => JSON.parse(readFileSync(path.join(specs, name), "utf8"));
const spec = json("pods.json"), habitat = json("habitat.json"), hatchcard = json("hatchcard.json"), D = spec.strings.nursery.land.diary;
const words = { watchHabits: habitat.strings.watchHabits, hatch: hatchcard.strings };
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const walk = walkart_load(new Uint8Array(readFileSync(path.join(root, "baked/pack/walk.pack"))));
const wild = creatureart_load(new Uint8Array(readFileSync(path.join(root, "baked/pack/creature.pack"))), walk.art.palette);
setLandCreatures({ palette: walk.art.palette, frames: wild.art.frames, rows: wild.art.rows });
for (const id of LAND_PATCHES) {
  const png = decodePNG(readFileSync(path.join(ui, `assets/land/land-${id}.png`)));
  setLandPatch(id, { ...JSON.parse(readFileSync(path.join(ui, `assets/land/land-${id}.json`), "utf8")), w: png.width, h: png.height, rgba: png.data });
}
const sv = { carried: [], bay: [], trips: [], mibis: [] }, DAY = 86400000, T0 = Date.UTC(2026, 9, 29), kinds = (m) => (m.diary ?? []).map((e) => e.k);

// a Station with two adults at home (a and b), room for a young, the clock set
function world() {
  const st = S.freshSt("w1", 5, 1000); S.normalize(st); st.rooms = 3; st.firstMibi = false; st.s = 99; st.e = 99; st.d = 99;
  const made = S.seedAdults(st, "S01", 7, 3, settings); assert.ok(made.ok);
  const [a, b, c] = made.mibis; a.since = T0 - 400 * DAY; b.since = T0 - 300 * DAY; c.since = T0 - 100 * DAY;
  return { st, a, b, c };
}
test("her diary is kept on the mibi as she goes: tucked away and brought back, a move between rooms is not a line", () => {
  const { st, c } = world();
  assert.deepEqual(kinds(c), [], "a mibi from before has no entries");
  assert.ok(S.tuckAway(st, sv, c, T0).ok);
  assert.ok(S.bringOut(st, sv, c, 1, settings).ok);
  assert.deepEqual(kinds(c), ["tucked", "back"]);
  assert.equal(c.diary[1].room, 1);
  const [x] = st.mibis.filter((m) => m.id !== c.id && m.room != null), room = x.room, other = (room + 1) % 3;
  S.moveMibi?.(st, sv, x, other, settings);
  assert.deepEqual(kinds(x), [], "a move between rooms is not a line");
});

test("a name and a rename are lines; keeping her name is not", () => {
  const { st, c } = world();
  assert.equal(S.renameMibi(st, c, c.name).kept, true); assert.deepEqual(kinds(c), []);
  assert.ok(S.renameMibi(st, c, "Tita").ok); assert.ok(S.renameMibi(st, c, "Pip").ok);
  assert.deepEqual(c.diary.map((e) => [e.k, !!e.again]), [["named", false], ["named", true]]);
  const rows = diaryRows(st, c, D, words, T0);
  assert.deepEqual(rows.slice(1).map((r) => r.text), ["You named her Tita.", "You renamed her Pip."]);
});

test("a habit first seen is a line; seen again it is not", () => {
  const { st, c } = world(), fr = S.frameFor(c), habit = fr.habits[0];
  assert.ok(S.recordHabit(st, c, habit).ok); assert.equal(S.recordHabit(st, c, habit).ok, false);
  assert.deepEqual(kinds(c), ["habit"]);
  assert.equal(diaryRows(st, c, D, words, T0).at(-1).text, "Took up " + habit.replace(/.*/, words.watchHabits[habit] ?? habit) + ".");
});

test("a chapter filled is a line: a body chapter at its first look, a doing chapter when every trait is pinned down", () => {
  const { st, c } = world(), fr = S.frameFor(c);
  const body = fr.chapters.find((ch) => !S.isDoingChapter(ch)), doing = fr.chapters.filter((ch) => S.isDoingChapter(ch));
  S.pageOf(c).looked = []; S.pageOf(c).sights = {};
  assert.ok(S.pageLook(st, c, body.id).ok);
  assert.equal(S.pageLook(st, c, body.id).ok, false, "a second look is no line");
  for (let i = 0; i < S.PAGE_SIGHTS - 1; i++) S.pageSight(st, c);
  assert.deepEqual(kinds(c), ["filled"], "not yet filled after three sightings");
  S.pageSight(st, c); S.pageSight(st, c);
  assert.deepEqual(c.diary.map((e) => e.c), [body.id, ...doing.map((ch) => ch.id)], "each filled once, when its last trait is pinned down");
  assert.equal(diaryRows(st, c, D, words, T0).at(-1).text, `Her ${doing.at(-1).name} filled.`);
});

test("her first line is made from her own record, for a mibi from before as well", () => {
  const { st, a, c } = world();
  a.from = { n: 0, g: "meadow", how: "calm", podId: null };
  assert.equal(diaryRows(st, a, D, words, T0)[0].text, "Found as a pod in the meadow.");
  a.from = { n: 0, g: "", how: "ground", podId: null };
  assert.equal(diaryRows(st, a, D, words, T0)[0].text, "Found as a pod.");
  c.from = { n: 0, g: "meadow", how: "cross", podId: null, of: ["Kenya", "Pip"] };
  assert.equal(diaryRows(st, c, D, words, T0)[0].text, "Hatched from a pod of Kenya and Pip.");
  assert.equal(diaryRows(st, c, D, words, T0).length, 1, "a mibi from before has her first line and nothing made up");
});

test("a line carries its date the way her foot line counts: day and month this year, month and year before; no clock, the turn", () => {
  const { st, c } = world();
  c.since = Date.UTC(2025, 8, 3, 12); S.tuckAway(st, sv, c, Date.UTC(2026, 9, 14, 12));
  const rows = diaryRows(st, c, D, words, Date.UTC(2026, 10, 20, 12));
  assert.deepEqual(rows.map((r) => r.date), ["Sep 2025", "14 Oct"]);
  const bare = world(); S.tuckAway(bare.st, sv, bare.c, 0); bare.c.since = undefined; bare.c.born = 3;
  assert.deepEqual(diaryRows(bare.st, bare.c, D, words, 0).map((r) => r.date), ["Turn 4", "Turn " + (bare.st.turn + 1)]);
});

// a and b pair, the pod grows and opens: the young in her capsule (the second one when `again`)
function hatchOne(st, a, b, now, put) {
  const made = S.pairPod(st, sv, a, b, settings, now); assert.ok(made.ok, JSON.stringify(made));
  if (put) assert.ok(put(made.pod));
  const grown = U.growPod(st, made.pod, settings, now); assert.ok(grown.ok, grown.why); S.skipBud(st, settings);
  const o = S.openBud(st, sv, settings, now + 60 * 60000); assert.ok(o.ok, JSON.stringify(o)); return o.mibi;
}

test("the young: counted when she hatches, in each parent's diary, first and then second; she is hatched in a room, named, and her cassette's line follows", () => {
  const { st, a, b } = world();
  for (const m of [a, b]) m.born = st.turn - 40;
  st.cassettes = [{ key: "7:0", seed: 7, no: 0, owner: 3, name: "Hazel", words: ["patches"], cassette: makeCassette(frameOf("S01"), { "appearance.marking-layout": "patches" }).cassette }];
  const first = hatchOne(st, a, b, T0, (pod) => U.putIn(st, pod, "7:0").ok);
  for (const m of [a, b]) assert.deepEqual(m.diary.map((e) => [e.k, e.y]), [["young", first.id]], "each parent keeps it");
  assert.deepEqual(a.diary[0].wn, b.name); assert.deepEqual(b.diary[0].wn, a.name);
  assert.deepEqual(kinds(first), ["cassette"], "her own diary holds the cassette from her hatch");
  const placed = S.placeYoung(st, first.id, 1, settings, T0 + DAY); assert.ok(placed.ok);
  assert.ok(S.renameMibi(st, first, "Nina").ok);
  assert.deepEqual(kinds(first), ["cassette", "hatched", "named"]);
  const rows = diaryRows(st, first, D, words, T0 + 2 * DAY).map((r) => r.text);
  assert.equal(rows[1], "Hatched in " + S.roomName(st, 1) + ".", "hatched first");
  assert.match(rows[2], /^From Hazel's cassette: one copy of markings: patches$/, "the hatch card's wording, right after she hatched");
  assert.equal(rows[3], "You named her Nina.");
  const second = hatchOne(st, a, b, T0 + 3 * DAY);
  const lines = diaryRows(st, a, D, words, T0 + 4 * DAY).map((r) => r.text);
  assert.deepEqual(lines.slice(1), [`Had her first young, Nina, with ${S.cap(b.name)}.`, `Had her second young, ${S.cap(second.name)}, with ${S.cap(b.name)}.`]);
  assert.equal(diaryRows(st, b, D, words, T0).at(-1).text, `Had her second young, ${S.cap(second.name)}, with ${S.cap(a.name)}.`, "the other parent too, with her partner");
});

test("a young sent straight to your land: hatched on your land, and no line for being tucked away", () => {
  const { st, a, b } = world();
  for (const m of [a, b]) m.born = st.turn - 40;
  const young = hatchOne(st, a, b, T0);
  assert.ok(S.youngToLand(st, sv, young.id, settings, T0).ok);
  assert.deepEqual(kinds(young), ["hatched"]); assert.equal(diaryRows(st, young, D, words, T0).at(-1).text, "Hatched on your land.");
});

// the panel
function landWorld(n = 3) {
  const st = S.freshSt("w1", 5, 1000); S.normalize(st); st.rooms = 8; st.firstMibi = false;
  S.seedAdults(st, "S01", 7, n + 1, settings);
  st.mibis.slice(0, n).forEach((m, i) => { m.since = T0 - (i + 1) * 90 * DAY; m.born = 1; S.tuckAway(st, sv, m, T0 - (i + 1) * 30 * DAY); });
  return st;
}
const host = (st) => {
  const pods = { view: "land", page: null, follow: null, landRing: null }, went = [];
  return { st, specs: { pods: spec, frame: { strings: {} } }, ui: { pods, viv: {}, screen: "pods" }, goto: (s) => went.push(s), play: () => {}, went, pods, settings };
};
const shot = (st, pods, now = T0) => { const v = podsBuild({ st, ui: pods, settings, focus: null, now, diaryWords: words }, spec); return { v, r: v.requests.find((q) => q.kind === "landview") }; };
const long = (st, m) => { for (let i = 0; i < 30; i++) m.diary.push({ k: "habit", h: S.frameFor(m).habits[i % S.frameFor(m).habits.length], t: 1, at: T0 - (60 - i) * DAY }); };

test("✓ in the close view opens her diary beside her; ✓ or ← closes it; the head, the count and the first line are hers", () => {
  const st = landWorld(), h = host(st), { pods } = h;
  landIntent(h, "rail.0", "confirm"); assert.ok(pods.follow); assert.ok(!pods.diary);
  let { v, r } = shot(st, pods); assert.equal(v.line.ok, "Her diary"); assert.equal(r.panel, undefined);
  landIntent(h, null, "confirm"); assert.ok(pods.diary, "✓ opens her diary");
  ({ v, r } = shot(st, pods));
  const texts = v.page.scale.texts.map((t) => t.text), her = S.tuckedAway(st).find((m) => m.id === pods.follow.id);
  assert.equal(texts[texts.length - 1] === "", false);
  assert.ok(texts.includes(`${S.cap(her.name)}'s diary`)); assert.ok(texts.some((t) => /^with you \d+ (days|months)/.test(t)), texts.join("|"));
  assert.ok(texts.some((t) => /^Found as a pod/.test(t))); assert.ok(texts.includes("Tucked away on your land."));
  assert.equal(v.line.ok, "Close her diary"); assert.equal(v.line.back, S.cap(her.name)); assert.match(v.line.subject, /^\S+ \S+ to \S+ \S+$|^\S+/);
  assert.equal(r.plate, null, "her one line along the foot gives way to the panel"); assert.ok(r.panel.length >= 2);
  landIntent(h, null, "confirm"); assert.ok(!pods.diary, "✓ again closes it");
  landIntent(h, null, "confirm"); assert.ok(pods.diary); landIntent(h, null, "back"); assert.ok(!pods.diary, "← closes it too");
  assert.ok(pods.follow, "and she is still followed"); landIntent(h, null, "back"); assert.equal(pods.follow, null);
});

test("the scene stays and she keeps walking in the part left of the panel: the camera holds her inside it", () => {
  const st = landWorld(5), h = host(st), { pods } = h, zone = spec.regions.page.land, [, high] = zone.close.diary.keep, panel = zone.close.diary.panel.rect[0];
  landIntent(h, "rail.0", "confirm"); landIntent(h, null, "confirm");
  let moved = 0;
  for (let i = 0; i < 1500; i++) {
    followTick(h, 100);
    const { v, r } = shot(st, pods), her = r.figures.find((f) => f.mibi === pods.follow.id);
    assert.ok(her.x < panel, `she is left of the panel (${her.x}), cam ${pods.follow.cam}`); assert.ok(her.x >= 0);
    assert.ok(pods.follow.cam >= 0 && pods.follow.cam <= zone.close.diary.cam.max);
    if (pods.follow.cam > 0) moved++;
    assert.equal(r.cam, pods.follow.cam);
    for (const a of v.areas) if (a.id.startsWith("mibi.")) assert.ok(a.rect[0] < panel, "no finger area under the panel");
  }
  assert.ok(high > 0 && moved >= 0);
  landIntent(h, null, "confirm"); assert.equal(pods.follow.cam, 0, "closed: the whole stage again");
});

test("the picture with a camera: the place is carried left by cam, and the panel's plates stand over its right part", () => {
  const st = landWorld(), h = host(st), { pods } = h; landIntent(h, "rail.0", "confirm"); landIntent(h, null, "confirm");
  const { r } = shot(st, pods), art = { palette: walk.art.palette, frames: wild.art.frames };
  const place = { w: 1024, h: 512, rgba: new Uint8ClampedArray(1024 * 512 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i >> 2) % 1024 % 251)) };   // each column its own shade
  const draw = (request) => landPicture({ ...request, figures: [], ring: null, label: null, grade: null, plate: null }, landPatch(r.patch), art, { placeOf: () => place, pixelsOf: () => null }).rgba();
  const at = (px, col, row) => px[(row * 1024 + col) * 4], plain = draw({ ...r, cam: 0, panel: [] }), moved = draw({ ...r, cam: 300, panel: [] });
  assert.equal(at(moved, 10, 100), at(plain, 310, 100), "carried 300 px left"); assert.equal(at(moved, 599, 300), at(plain, 899, 300));
  const withPanel = draw({ ...r, cam: 300 });
  assert.equal(at(withPanel, 10, 100), at(moved, 10, 100), "the part left of the panel is the scene"); assert.notEqual(at(withPanel, 700, 300), at(moved, 700, 300), "the panel is over the right part");
  assert.deepEqual(r.panel[0].rect, [600, 40, 424, 512]);
});

test("the list: rows in the picture's order, wrapped in the right column, the pad's up and down and a finger's drag move it, the last row in view is dimmer when more follow", () => {
  const st = landWorld(), h = host(st), { pods } = h; landIntent(h, "rail.0", "confirm");
  const her = S.tuckedAway(st).find((m) => m.id === pods.follow.id); long(st, her);
  landIntent(h, null, "confirm");
  const first = () => shot(st, pods), L = spec.regions.page.land.close.diary.list;
  let { v } = first();
  pods.diary.max = v.diaryMax;
  assert.ok(pods.diary.max > 0);
  const dim = v.page.scale.texts.filter((t) => t.role === L.fadeRole && t.base > L.top);
  assert.ok(dim.length >= 1, "the last row in view fades");
  for (const t of v.page.scale.texts) if (t.x >= L.dateX) assert.ok(t.base <= L.bottom + L.lineH, "no text below the panel: " + t.text + " " + t.base);
  landIntent(h, null, "step:down"); assert.equal(pods.diary.first, 1); landIntent(h, null, "step:up"); assert.equal(pods.diary.first, 0);
  landIntent(h, null, "step:up"); assert.equal(pods.diary.first, 0, "not before the first");
  landIntent(h, null, "scroll:7:-90"); assert.equal(pods.diary.first, 2, "a finger's drag moves the rows");
  landIntent(h, null, "scroll:7:-4000"); assert.equal(pods.diary.first, pods.diary.max, "not past the last row that fills the panel");
  landIntent(h, null, "scroll:8:60"); assert.equal(pods.diary.first, Math.max(0, pods.diary.max - 1));
  landIntent(h, null, "scroll:9:-4000");
  ({ v } = first()); assert.equal(v.page.scale.texts.some((t) => /^Found as a pod/.test(t.text)), false, "the first line has scrolled out");
  assert.ok(!v.page.scale.texts.some((t) => t.role === L.fadeRole), "the end of the list: nothing fades");
});

test("a mibi from before: her diary shows her first line only", () => {
  const st = landWorld(), h = host(st), { pods } = h; landIntent(h, "rail.0", "confirm");
  const her = S.tuckedAway(st).find((m) => m.id === pods.follow.id); her.diary = [];
  landIntent(h, null, "confirm");
  const { v } = shot(st, pods), lines = v.page.scale.texts.filter((t) => t.x === spec.regions.page.land.close.diary.list.textX);
  assert.equal(lines.length >= 1 && lines.every((t) => /^Found as a pod/.test(t.text)), true, JSON.stringify(lines));
  assert.equal(v.line.subject.includes(" to "), false);
});

test("the next mibi: her diary stays open, from its top", () => {
  const st = landWorld(4), h = host(st), { pods } = h; landIntent(h, "rail.0", "confirm"); landIntent(h, null, "confirm");
  pods.diary.first = 1; const was = pods.follow.id;
  landIntent(h, null, "step:right"); if (pods.follow.id === was) landIntent(h, null, "step:left");
  assert.ok(pods.diary); assert.equal(pods.diary.first, 0);
});

test("the green key opens her card with Bring back: carryPlan says See <Name>, seeHer opens the Vivarium's card", () => {
  const st = landWorld(), h = host(st), { pods } = h; landIntent(h, "rail.0", "confirm");
  const her = S.tuckedAway(st).find((m) => m.id === pods.follow.id), m = { st, sv, settings, ui: h.ui, specs: { pods: spec, frame: {} } };
  const plan = carryPlan(m, "habitat"); assert.deepEqual([plan.act, plan.word, plan.mibi], ["landcard", "See " + S.cap(her.name), her.id]);
  assert.equal(carryPlan(m, "library"), null); assert.equal(carryPlan(m, "research"), null);
  assert.deepEqual(cuesOf(m).map((c) => [c.key, c.word]), [["habitat", "See " + S.cap(her.name)]]);
  pods.follow = null; assert.equal(carryPlan(m, "habitat"), null, "only in the close view");
});
