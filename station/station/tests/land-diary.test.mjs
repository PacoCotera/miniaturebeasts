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
import { LAND_PATCHES, LANDMARKS, spotWhere } from "../src/land.mjs";
import { landIntent, followTick, seeHer } from "../src/intents/land.mjs";
import { MasterPending } from "../../ui/assets.mjs";
import { carryPlan, cuesOf } from "../src/carry.mjs";
import { decodePNG } from "../../ui/png.mjs";
import { walkart_load } from "../../../src/store/walkart.mjs";
import { creatureart_load } from "../../../src/store/creatureart.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), ui = path.resolve(here, "../../ui"), root = path.resolve(here, "../../..");
const framesDir = path.join(ui, "../species/frames/language");
const frames = readdirSync(framesDir).filter((file) => file.startsWith("species-"));
setFrames(withSeals(frames.map((file) => JSON.parse(readFileSync(path.join(framesDir, file), "utf8")))));
const specs = path.join(ui, "specs/station"), json = (name) => JSON.parse(readFileSync(path.join(specs, name), "utf8"));
const frame = json("frame.json"), spec = json("pods.json");
const habitat = json("habitat.json"), hatchcard = json("hatchcard.json"), diary = spec.strings.nursery.land.diary;
const words = { watchHabits: habitat.strings.watchHabits, hatch: hatchcard.strings };
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const walk = walkart_load(new Uint8Array(readFileSync(path.join(root, "baked/pack/walk.pack"))));
const wild = creatureart_load(new Uint8Array(readFileSync(path.join(root, "baked/pack/creature.pack"))), walk.art.palette);
setLandCreatures({ palette: walk.art.palette, frames: wild.art.frames, rows: wild.art.rows });
for (const id of LAND_PATCHES) {
  const png = decodePNG(readFileSync(path.join(ui, `assets/land/land-${id}.png`)));
  const data = JSON.parse(readFileSync(path.join(ui, `assets/land/land-${id}.json`), "utf8"));
  const patch = { ...data, rgba: png.data };
  patch.w = png.width; patch.h = png.height;
  setLandPatch(id, patch);
}
const sv = { carried: [], bay: [], trips: [], mibis: [] }, DAY = 86400000, T0 = Date.UTC(2026, 9, 29);
const kinds = (mibi) => (mibi.diary ?? []).map((entry) => entry.kind);

// a Station with two adults at home (a and b), room for a young, the clock set
function world() {
  const st = S.freshSt("w1", 5, 1000);
  S.normalize(st); Object.assign(st, { rooms: 3, firstMibi: false });
  st.s = 99; st.e = 99; st.d = 99;
  const made = S.seedAdults(st, "S01", 7, 3, settings); assert.ok(made.ok);
  const [mum, dad, third] = made.mibis;
  mum.since = T0 - 400 * DAY; dad.since = T0 - 300 * DAY; third.since = T0 - 100 * DAY;
  return { st, mum, dad, third };
}
test("her diary is kept on the mibi as she goes: tucked away and brought back, a move between rooms is not a line", () => {
  const { st, third } = world();
  assert.deepEqual(kinds(third), [], "a mibi from before has no entries");
  assert.ok(S.tuckAway(st, sv, third, T0).ok);
  assert.ok(S.bringOut(st, sv, third, 1, settings).ok);
  assert.deepEqual(kinds(third), ["tucked", "back"]);
  assert.equal(third.diary[1].room, 1);
  const [mover] = st.mibis.filter((one) => one.id !== third.id && one.room != null);
  assert.ok(S.moveMibi(st, mover, (mover.room + 1) % 3, settings).ok);
  assert.deepEqual(kinds(mover), [], "a move between rooms is not a line");
});

test("a name and a rename are lines; keeping her name is not", () => {
  const { st, third } = world();
  assert.equal(S.renameMibi(st, third, third.name).kept, true); assert.deepEqual(kinds(third), []);
  assert.ok(S.renameMibi(st, third, "Tita").ok); assert.ok(S.renameMibi(st, third, "Pip").ok);
  assert.deepEqual(third.diary.map((entry) => [entry.kind, !!entry.again]), [["named", false], ["named", true]]);
  const rows = diaryRows(st, third, diary, words, T0);
  assert.deepEqual(rows.slice(1).map((row) => row.text), ["You named her Tita.", "You renamed her Pip."]);
});

test("a habit first seen is a line; seen again it is not", () => {
  const { st, third } = world(), fr = S.frameFor(third), habit = fr.habits[0];
  assert.ok(S.recordHabit(st, third, habit).ok); assert.equal(S.recordHabit(st, third, habit).ok, false);
  assert.deepEqual(kinds(third), ["habit"]);
  assert.equal(diaryRows(st, third, diary, words, T0).at(-1).text, "First seen " + words.watchHabits[habit].replace(/\bitself\b/g, "herself").replace(/\bits\b/g, "her") + ".");
});

test("a chapter filled is a line: a body chapter at its first look, a doing chapter when every trait is pinned down", () => {
  const { st, third } = world(), fr = S.frameFor(third);
  const body = fr.chapters.find((ch) => !S.isDoingChapter(ch)), doing = fr.chapters.filter((ch) => S.isDoingChapter(ch));
  S.pageOf(third).looked = []; S.pageOf(third).sights = {};
  assert.ok(S.pageLook(st, third, body.id).ok);
  assert.equal(S.pageLook(st, third, body.id).ok, false, "a second look is no line");
  for (let i = 0; i < S.PAGE_SIGHTS - 1; i++) S.pageSight(st, third);
  assert.deepEqual(kinds(third), ["filled"], "not yet filled after three sightings");
  S.pageSight(st, third); S.pageSight(st, third);
  const filled = third.diary.map((entry) => entry.chapter);
  assert.deepEqual(filled, [body.id, ...doing.map((chapter) => chapter.id)], "each filled once, at its last trait");
  assert.equal(diaryRows(st, third, diary, words, T0).at(-1).text, `Her ${doing.at(-1).name} filled.`);
});

test("her first line is made from her own record, for a mibi from before as well", () => {
  const { st, mum, third } = world();
  mum.from.g = "meadow"; mum.from.how = "calm";
  assert.equal(diaryRows(st, mum, diary, words, T0)[0].text, "Found as a pod in the meadow.");
  mum.from.g = ""; mum.from.how = "ground";
  assert.equal(diaryRows(st, mum, diary, words, T0)[0].text, "Found as a pod.");
  third.from.g = "meadow"; third.from.how = "cross"; third.from.of = ["Kenya", "Pip"];
  assert.equal(diaryRows(st, third, diary, words, T0)[0].text, "Hatched from a pod of Kenya and Pip.");
  assert.equal(diaryRows(st, third, diary, words, T0).length, 1, "a mibi from before has her first line and nothing made up");
});

test("a line carries its date as her foot line counts: day and month this year, month and year before; no clock, the turn", () => {
  const { st, third } = world();
  third.since = Date.UTC(2025, 8, 3, 12); S.tuckAway(st, sv, third, Date.UTC(2026, 9, 14, 12));
  const rows = diaryRows(st, third, diary, words, Date.UTC(2026, 10, 20, 12));
  assert.deepEqual(rows.map((row) => row.date), ["Sep 2025", "14 Oct"]);
  assert.deepEqual(rows.map((row) => row.month), ["Sep 2025", "Oct 2026"]);
  const bare = world(); S.tuckAway(bare.st, sv, bare.third, 0); bare.third.since = undefined; bare.third.born = 3;
  const dates = diaryRows(bare.st, bare.third, diary, words, 0).map((row) => row.date);
  assert.deepEqual(dates, ["Turn 4", "Turn " + (bare.st.turn + 1)]);
});

// a and b pair, the pod grows and opens: the young in her capsule
function hatchOne(st, mum, dad, now, put) {
  mum.rests = dad.rests = false;   // the diary is not about rest
  const made = S.pairPod(st, sv, mum, dad, settings, now); assert.ok(made.ok, JSON.stringify(made));
  if (put) assert.ok(put(made.pod));
  const grown = U.growPod(st, made.pod, settings, now); assert.ok(grown.ok, grown.why); S.skipBud(st, settings);
  const opened = S.openBud(st, sv, settings, now + 60 * 60000); assert.ok(opened.ok, JSON.stringify(opened)); return opened.mibi;
}

test("the young: counted at the hatch in each parent's diary; hatched in a room, named, the cassette's line follows", () => {
  const { st, mum, dad } = world();
  for (const one of [mum, dad]) one.born = st.turn - 40;
  const cassette = makeCassette(frameOf("S01"), { "appearance.marking-layout": "patches" }).cassette;
  st.cassettes = [{ key: "7:0", seed: 7, no: 0, owner: 3, name: "Hazel", words: ["patches"], cassette }];
  const first = hatchOne(st, mum, dad, T0, (pod) => U.putIn(st, pod, "7:0").ok);
  for (const parent of [mum, dad]) {
    assert.deepEqual(parent.diary.map((entry) => [entry.kind, entry.young]), [["young", first.id]], "each parent keeps it");
  }
  assert.deepEqual(mum.diary[0].partnerName, dad.name); assert.deepEqual(dad.diary[0].partnerName, mum.name);
  assert.deepEqual(kinds(first), ["cassette"], "her own diary holds the cassette from her hatch");
  const placed = S.placeYoung(st, first.id, 1, settings, T0 + DAY); assert.ok(placed.ok);
  assert.ok(S.renameMibi(st, first, "Nina").ok);
  assert.deepEqual(kinds(first), ["cassette", "hatched", "named"]);
  const rows = diaryRows(st, first, diary, words, T0 + 2 * DAY).map((row) => row.text);
  assert.equal(rows[1], "Hatched in " + S.roomName(st, 1) + ".", "hatched first");
  assert.equal(rows[2], "From Hazel's cassette: one copy of markings: patches", "the hatch card's wording, right after she hatched");
  assert.equal(rows[3], "You named her Nina.");
  const second = hatchOne(st, mum, dad, T0 + 3 * DAY);
  const lines = diaryRows(st, mum, diary, words, T0 + 4 * DAY).map((row) => row.text), [mate, other] = [S.cap(dad.name), S.cap(mum.name)];
  assert.deepEqual(lines.slice(1), [`Had her first young, Nina, with ${mate}.`,
    `Had her second young, ${S.cap(second.name)}, with ${mate}.`]);
  const kept = diaryRows(st, dad, diary, words, T0).at(-1).text;
  assert.equal(kept, `Had her second young, ${S.cap(second.name)}, with ${other}.`, "the other parent too, with her partner");
});

test("a young sent straight to your land: hatched on your land, and no line for being tucked away", () => {
  const { st, mum, dad } = world();
  for (const one of [mum, dad]) one.born = st.turn - 40;
  const young = hatchOne(st, mum, dad, T0);
  assert.ok(S.youngToLand(st, sv, young.id, settings, T0).ok);
  assert.deepEqual(kinds(young), ["hatched"]);
  assert.equal(diaryRows(st, young, diary, words, T0).at(-1).text, "Hatched on your land.");
});

// the panel
function landWorld(count = 3) {
  const st = S.freshSt("w1", 5, 1000);
  S.normalize(st); Object.assign(st, { rooms: 8, firstMibi: false });
  S.seedAdults(st, "S01", 7, count + 1, settings);
  st.mibis.slice(0, count).forEach((mibi, at) => {
    mibi.since = T0 - (at + 1) * 90 * DAY; mibi.born = 1;
    S.tuckAway(st, sv, mibi, T0 - (at + 1) * 30 * DAY);
  });
  return st;
}
const makeHost = (st) => {
  const pods = { view: "land", page: null, follow: null, landRing: null }, went = [];
  const ui = { pods, viv: {}, screen: "pods" };
  const specs = { pods: spec, habitat, frame: { strings: {} } };   // habitat: her watch's words (land-doings-1)
  return { st, specs, ui, goto: (screen) => went.push(screen), play: () => {}, went, pods, settings, now: () => T0, save: () => {} };
};
const shot = (st, pods, now = T0) => {
  const view = podsBuild({ st, ui: pods, settings, focus: null, now, diaryWords: words }, spec);
  return { view, still: view.requests.find((request) => request.kind === "landview") };
};
// a long diary: thirty more lines
const long = (mibi) => {
  const habits = S.frameFor(mibi).habits;
  for (let at = 0; at < 30; at++) mibi.diary.push({ kind: "habit", habit: habits[at % habits.length], turn: 1, at: T0 - (60 - at) * DAY });
};

test("✓ in the close view opens her diary beside her; ✓ or ← closes it; the head, the count and the first line are hers", () => {
  const st = landWorld(), land = makeHost(st), { pods } = land;
  landIntent(land, "rail.0", "confirm"); assert.ok(pods.follow); assert.ok(!pods.diary);
  let { view, still } = shot(st, pods); assert.equal(view.line.ok, "Her diary"); assert.equal(still.panel, undefined);
  landIntent(land, null, "confirm"); assert.ok(pods.diary, "✓ opens her diary");
  ({ view, still } = shot(st, pods));
  const texts = view.page.scale.texts.map((text) => text.text), her = S.tuckedAway(st).find((one) => one.id === pods.follow.id);
  assert.ok(texts.includes(`${S.cap(her.name)}'s diary`));
  assert.ok(texts.some((text) => /^with you \d+ (days|months)/.test(text)), texts.join("|"));
  assert.ok(texts.some((text) => /^Found as a pod/.test(text))); assert.ok(texts.includes("Tucked away on your land."));
  assert.equal(view.line.ok, "Close her diary"); assert.equal(view.line.back, "Back");
  assert.match(view.line.subject, /^\w{3} \d{4} to \w{3} \d{4}$/, "the first and the last month, as in the picture");
  assert.ok(!still.plate, "her one line along the foot gives way to the panel"); assert.ok(still.panel.length >= 2);
  landIntent(land, null, "confirm"); assert.ok(!pods.diary, "✓ again closes it");
  landIntent(land, null, "confirm"); assert.ok(pods.diary); landIntent(land, null, "back"); assert.ok(!pods.diary, "← closes it too");
  assert.ok(pods.follow, "and she is still followed"); landIntent(land, null, "back"); assert.equal(pods.follow, null);
});

test("the scene stays and she keeps walking in the part left of the panel: the camera holds her inside it", () => {
  const st = landWorld(5), land = makeHost(st), { pods } = land, zone = spec.regions.page.land;
  const tag = zone.close.diary, panel = tag.panel.rect[0];
  landIntent(land, "rail.0", "confirm"); landIntent(land, null, "confirm");
  let moved = 0;
  for (let i = 0; i < 1500; i++) {
    followTick(land, 100);
    const { view, still } = shot(st, pods), her = still.figures.find((file) => file.mibi === pods.follow.id);
    assert.ok(her.x < panel && her.x >= 0, `she is left of the panel (${her.x}), cam ${pods.follow.cam}`);
    assert.ok(pods.follow.cam >= 0 && pods.follow.cam <= tag.cam.max);
    if (pods.follow.cam > 0) moved++;
    assert.equal(still.cam, pods.follow.cam);
    for (const area of view.areas) if (area.id.startsWith("mibi.")) assert.ok(area.rect[0] < panel, "no finger area under the panel");
  }
  assert.ok(moved > 0, "the camera moved to hold her");
  landIntent(land, null, "confirm"); assert.equal(pods.follow.cam, 0, "closed: the whole stage again");
});

test("the picture with a camera: the place is carried left by cam, and the panel's plates stand over its right part", () => {
  const st = landWorld(), land = makeHost(st), { pods } = land; landIntent(land, "rail.0", "confirm"); landIntent(land, null, "confirm");
  const { still } = shot(st, pods), art = { palette: walk.art.palette, frames: wild.art.frames };
  const shade = (_, at) => (at % 4 === 3 ? 255 : (at >> 2) % 1024 % 251);   // each column its own shade
  const place = { rgba: new Uint8ClampedArray(1024 * 512 * 4).map(shade) }; place.w = 1024; place.h = 512;
  const bare = { figures: [], ring: null, label: null, grade: null, plate: null }, rooms = { placeOf: () => place, pixelsOf: () => null };
  const draw = (request) => landPicture({ ...request, ...bare }, landPatch(still.patch), art, rooms).rgba();
  const at = (pixels, col, row) => pixels[(row * 1024 + col) * 4];
  const plain = draw({ ...still, cam: 0, panel: [] }), moved = draw({ ...still, cam: 300, panel: [] });
  const withPanel = draw({ ...still, cam: 300 });
  assert.equal(at(moved, 10, 100), at(plain, 310, 100), "carried 300 px left"); assert.equal(at(moved, 599, 300), at(plain, 899, 300));
  assert.equal(at(withPanel, 10, 100), at(moved, 10, 100), "the part left of the panel is the scene");
  assert.notEqual(at(withPanel, 700, 300), at(moved, 700, 300), "the panel is over the right part");
  assert.deepEqual(still.panel[0].rect, [600, 40, 424, 512]);
});

test("the list: the pad's up and down and a finger's drag move it; the last row in view is dimmer when more follow", () => {
  const st = landWorld(), land = makeHost(st), { pods } = land; landIntent(land, "rail.0", "confirm");
  long(S.tuckedAway(st).find((one) => one.id === pods.follow.id));
  landIntent(land, null, "confirm");
  const first = () => shot(st, pods), list = spec.regions.page.land.close.diary.list;
  let { view } = first();
  pods.diary.max = view.diaryMax;   // the host keeps what the props say (host.mjs podsBody)
  assert.ok(pods.diary.max > 0);
  assert.ok(view.page.scale.texts.some((text) => text.role === list.fadeRole && text.base > list.top), "the last row in view fades");
  for (const text of view.page.scale.texts) {
    if (text.x >= list.dateX) assert.ok(text.base <= list.bottom + list.lineH, "no text below the panel: " + text.text + " " + text.base);
  }
  landIntent(land, null, "step:down"); assert.equal(pods.diary.first, 1);
  landIntent(land, null, "step:up"); assert.equal(pods.diary.first, 0);
  landIntent(land, null, "step:up"); assert.equal(pods.diary.first, 0, "not before the first");
  landIntent(land, null, "scroll:7:-90"); assert.equal(pods.diary.first, 2, "a finger's drag moves the rows");
  landIntent(land, null, "scroll:7:-4000"); assert.equal(pods.diary.first, pods.diary.max, "not past the last row that fills the panel");
  landIntent(land, null, "scroll:8:60"); assert.equal(pods.diary.first, Math.max(0, pods.diary.max - 1));
  landIntent(land, null, "scroll:9:-4000");
  ({ view } = first());
  assert.ok(!view.page.scale.texts.some((text) => /^Found as a pod/.test(text.text)), "the first line has scrolled out");
  assert.ok(!view.page.scale.texts.some((text) => text.role === list.fadeRole), "the end of the list: nothing fades");
});

test("a mibi from before: her diary shows her first line only", () => {
  const st = landWorld(), land = makeHost(st), { pods } = land; landIntent(land, "rail.0", "confirm");
  const her = S.tuckedAway(st).find((one) => one.id === pods.follow.id); her.diary = [];
  landIntent(land, null, "confirm");
  const { view } = shot(st, pods), lines = view.page.scale.texts.filter((text) => text.x === spec.regions.page.land.close.diary.list.textX);
  assert.equal(lines.length >= 1 && lines.every((text) => /^Found as a pod/.test(text.text)), true, JSON.stringify(lines));
  assert.equal(view.line.subject.includes(" to "), false);
});

test("the next mibi: her diary stays open, from its top", () => {
  const st = landWorld(4), land = makeHost(st), { pods } = land; landIntent(land, "rail.0", "confirm"); landIntent(land, null, "confirm");
  pods.diary.first = 1; const was = pods.follow.id;
  landIntent(land, null, "step:right"); if (pods.follow.id === was) landIntent(land, null, "step:left");
  assert.ok(pods.diary); assert.equal(pods.diary.first, 0);
});

test("the green key in the close view carries her card: See <Name>, with no other key and no other screen", () => {
  const st = landWorld(), land = makeHost(st), { pods } = land; landIntent(land, "rail.0", "confirm");
  const her = S.tuckedAway(st).find((one) => one.id === pods.follow.id);
  const model = { st, sv, settings, ui: land.ui, specs: { pods: spec, frame: {} } }, plan = carryPlan(model, "habitat");
  assert.deepEqual([plan.act, plan.word, plan.mibi], ["landcard", "See " + S.cap(her.name), her.id]);
  assert.equal(carryPlan(model, "library"), null); assert.equal(carryPlan(model, "research"), null);
  assert.deepEqual(cuesOf(model).map((cue) => [cue.key, cue.word]), [["habitat", "See " + S.cap(her.name)]]);
  pods.view = "land"; pods.follow = null; const whole = carryPlan(model, "habitat");
  assert.deepEqual([whole.act, whole.word], ["landname", "Name it"], "her card only in the close view; the whole view names the land");
  assert.equal(carryPlan(model, "library"), null);
});

test("the green key when her card's picture is not in yet: the close view stays as it was, so the key again opens her card", () => {
  const st = landWorld(), land = makeHost(st), { pods } = land; landIntent(land, "rail.0", "confirm");
  const her = pods.follow.id, back = { f: "x" }; pods.landBack = back; let asked = 0;
  Object.assign(land.ui.viv, { view: "nursery", filter: "all", row0: 0, f: null, pick: null, last: null, landReturn: null });
  land.vivBuild = () => { if (asked++ === 0) throw new MasterPending("her.card"); return {
    nav: {
      order: [], cols: 1, rail: [], lit: [], sort: "room", card: her, hasBand: false, pair: null,
      plates: [{ id: "plate.0", act: "bringOut", held: false }],
    },
  }; };
  assert.throws(() => seeHer(land), MasterPending);
  assert.deepEqual([pods.view, pods.follow?.id, pods.landBack, land.went], ["land", her, back, []],
    "nothing changed by the key that was held");
  assert.notEqual(land.ui.viv.landReturn, back); assert.notEqual(land.ui.viv.filter, "tucked");
  seeHer(land);   // the file is in: the same key again
  const viv = land.ui.viv;
  assert.deepEqual([pods.view, pods.follow, land.went, viv.landReturn, viv.filter, viv.last],
    ["nursery", null, ["vivarium"], back, "tucked", her]);
});

// the land's own two lines (land-diary-own-1)
test("her favourite ground: written once, when one ground first reaches three followed minutes", () => {
  const { st, mum } = world(), kindsOf = () => kinds(mum).filter((kind) => kind === "spot");
  for (const ground of ["g", "p", "g", "p"]) assert.equal(S.landOwn(st, mum, { ground }, [], T0), false);
  assert.equal(kindsOf().length, 0, "two minutes on each ground is not yet a favourite");
  assert.equal(S.landOwn(st, mum, { ground: "p" }, [], T0), true);
  assert.equal(diaryRows(st, mum, diary, words, T0).at(-1).text, "Likes the old path best.");
  for (let at = 0; at < 6; at++) S.landOwn(st, mum, { ground: "g" }, [], T0);
  assert.equal(kindsOf().length, 1, "once per mibi");
  for (const [letter, line] of Object.entries(diary.spot)) {
    const one = { diary: [{ kind: "spot", ground: letter }], since: T0 };
    assert.match(diaryRows(st, one, diary, words, T0).at(-1).text, /^Likes the .+ best\.$/, letter + line);
  }
});

test("her favourite spot names where she is: a home ground, a landmark; the meadow and old entries keep their words", () => {
  const { st, mum } = world();
  const line = (entry) => diaryRows(st, { diary: [{ kind: "spot", ...entry }], since: T0 }, diary, words, T0).at(-1).text;
  const homes = { "3-190": "rock field", "2-11": "fells", "4-7": "riverbank" };
  for (const [patch, name] of Object.entries(homes)) {
    assert.equal(line({ ground: "g", patch, home: true }), `Likes the ${name} best.`, patch);
  }
  const marks = Object.values(LANDMARKS).flat().map((one) => one.id);
  assert.equal(new Set(marks).size, Object.keys(diary.spotMark).length, "one string for each landmark");
  for (const id of marks) {
    const text = line({ ground: "g", patch: "7-26", mark: id });
    assert.match(text, /^Likes the [a-z ]+ best\.$/, id);
    assert.ok(text.split(" ").length <= 6, text);
    const own = spec.strings.nursery.land.landmark.names[id].replace(/^An? /, "").toLowerCase();
    assert.equal(text.replace(/^Likes the | best\.$/g, ""), own, "the landmark's own name");
  }
  assert.equal(line({ ground: "g", patch: "7-26" }), "Likes the meadow best.", "a meadow patch, not at a landmark");
  assert.equal(line({ ground: "g" }), "Likes the meadow best.", "an entry from before has no patch");
  assert.equal(line({ ground: "g", patch: "3-190" }), "Likes the grass best.", "a line written by the last build stays");
  assert.equal(line({ ground: "r", patch: "3-190" }), "Likes the rock field best.");
  // written: the home ground, the landmark when she stands at it (near the picked one), neither on a meadow away from it
  const place = { patch: "4-7", home: true };
  st.patches = [{ id: "4-7", kind: "S02", landmark: "willow" }];
  assert.deepEqual(spotWhere(st, "4-7", 22.5, 12.5), { ...place, mark: "willow" }, "two tiles from the willow");
  assert.deepEqual(spotWhere(st, "4-7", 3.5, 3.5), { ...place, mark: null }, "far from it");
  for (let n = 0; n < 3; n++) S.landOwn(st, mum, { ground: "g", ...spotWhere(st, "4-7", 22.5, 12.5) }, [], T0);
  const written = mum.diary.find((entry) => entry.kind === "spot");
  assert.deepEqual(written, { kind: "spot", turn: st.turn | 0, at: T0, ground: "g", patch: "4-7", home: true, mark: "willow" });
  assert.equal(line(mum.diary[0]), "Likes the willow best.");
});

test("the away line names the same places: a home ground, a landmark, the meadow", () => {
  const away = frame.idle.strings.away, count = (doing) => 2 + doing.split(" ").length;   // the land and the name count one each
  for (const [patch, name] of [["3-190", "rock field"], ["2-11", "fells"], ["4-7", "riverbank"]]) {
    assert.equal(away.spotHome[patch], `found the ${name}`);
  }
  for (const id of Object.keys(away.spotMark)) assert.ok(count(away.spotMark[id]) <= away.words, id);
  assert.deepEqual(Object.keys(away.spotMark), Object.keys(diary.spotMark));
});

test("who she ranges with: one count for the pair, a line in both diaries, her first companion only", () => {
  const { st, mum, dad, third } = world();
  S.landOwn(st, mum, { ground: "g" }, [dad.id], T0);
  S.landOwn(st, dad, { ground: "g" }, [mum.id], T0);   // either one followed: the same pair
  assert.ok(!kinds(mum).includes("ranges"));
  assert.equal(S.landOwn(st, mum, { ground: "g" }, [dad.id, third.id], T0), true);
  assert.equal(diaryRows(st, mum, diary, words, T0).at(-1).text, `Ranges with ${S.cap(dad.name)}.`);
  assert.equal(diaryRows(st, dad, diary, words, T0).at(-1).text, `Ranges with ${S.cap(mum.name)}.`);
  for (let at = 0; at < 5; at++) S.landOwn(st, mum, { ground: "g" }, [dad.id, third.id], T0);
  assert.equal(kinds(mum).filter((kind) => kind === "ranges").length, 1);
  for (let at = 0; at < 5; at++) S.landOwn(st, third, { ground: "g" }, [dad.id], T0);
  assert.equal(kinds(third).filter((kind) => kind === "ranges").length, 1, "she has her first");
  assert.equal(kinds(dad).filter((kind) => kind === "ranges").length, 1, "and he keeps his first");
});

test("following her on your land counts the minutes: the favourite ground comes by play", () => {
  const st = landWorld(5), land = makeHost(st), { pods } = land; let saves = 0; land.save = () => { saves++; };
  landIntent(land, "rail.0", "confirm");
  const her = S.tuckedAway(st).find((one) => one.id === pods.follow.id);
  for (let at = 0; at < 6000 && !(kinds(her).includes("spot")); at++) followTick(land, 100);
  assert.ok(kinds(her).includes("spot"), "a favourite ground by walking");
  assert.equal(kinds(her).filter((kind) => kind === "spot").length, 1);
  assert.ok(saves > 0);
  const text = diaryRows(st, her, diary, words, T0).find((row) => /^Likes the/.test(row.text));
  assert.ok(text, "it is in her diary");
});

test("following her on your land: who shares her close view is counted, and the line comes in both diaries", () => {
  const st = landWorld(5), land = makeHost(st), { pods } = land;
  landIntent(land, "rail.0", "confirm");
  const her = S.tuckedAway(st).find((one) => one.id === pods.follow.id);
  for (let at = 0; at < 20000 && !kinds(her).includes("ranges"); at++) followTick(land, 100);
  assert.ok(kinds(her).includes("ranges"), "a companion by walking");
  const row = diaryRows(st, her, diary, words, T0).find((one) => /^Ranges with/.test(one.text));
  const other = S.tuckedAway(st).find((one) => row.text === `Ranges with ${S.cap(one.name)}.`);
  assert.ok(other, row.text);
  assert.equal(diaryRows(st, other, diary, words, T0).filter((one) => one.text === `Ranges with ${S.cap(her.name)}.`).length, 1);
});
