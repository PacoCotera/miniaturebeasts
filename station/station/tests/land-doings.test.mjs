// Watching her on your land counts as watching her in a room (land-doings-1): one clock, the room's rule, the day's
// one paid watch across both.
//   node --test station/station/tests/land-doings.test.mjs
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
import { setLandPatch, setLandCreatures, landPatch, landCreatureArt, landCreatures } from "../src/land-files.mjs";
import { landMibis } from "../src/views/yourland-props.mjs";
import { SP_LOIKA } from "../../../src/data/species.mjs";
import { LAND_PATCHES, dryNear } from "../src/land.mjs";
import { landIntent, followTick, asleepOnLand } from "../src/intents/land.mjs";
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
const spec = json("pods.json"), habitat = json("habitat.json"), hatchcard = json("hatchcard.json"), diary = spec.strings.nursery.land.diary;
const words = { watchHabits: habitat.strings.watchHabits, hatch: hatchcard.strings };
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const walk = walkart_load(new Uint8Array(readFileSync(path.join(root, "baked/pack/walk.pack"))));
const wild = creatureart_load(new Uint8Array(readFileSync(path.join(root, "baked/pack/creature.pack"))), walk.art.palette);
setLandCreatures(landCreatureArt(walk.art.palette, wild.art));
for (const id of LAND_PATCHES) {
  const png = decodePNG(readFileSync(path.join(ui, `assets/land/land-${id}.png`)));
  const data = JSON.parse(readFileSync(path.join(ui, `assets/land/land-${id}.json`), "utf8"));
  const patch = { ...data, rgba: png.data };
  patch.w = png.width; patch.h = png.height;
  setLandPatch(id, patch);
}
const sv = { carried: [], bay: [], trips: [], mibis: [] }, DAY = 86400000, T0 = Date.UTC(2026, 9, 29);
const kinds = (mibi) => (mibi.diary ?? []).map((entry) => entry.kind);


const rules = json("vivarium.json").rules;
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
const makeHost = (st, hour = 12) => {
  const pods = { view: "land", page: null, follow: null, landRing: null }, went = [], clock = { at: T0, hour };
  const ui = { pods, viv: {}, screen: "pods" };
  const specs = { pods: spec, habitat, vivarium: { rules }, frame: { strings: {} } };
  const save = () => { clock.saves = (clock.saves | 0) + 1; };
  return { st, sv, specs, ui, goto: (screen) => went.push(screen), play: () => {}, went, pods, settings, clock, save, now: () => clock.at, time: () => clock.hour * 3600 };
};
const watchFor = (host, ms) => { for (let at = 0; at < ms; at += 100) { host.clock.at += 100; followTick(host, 100); } };
// the room's watch, a frame at a time
const inRoom = (st, mibi, ms) => { for (let at = 0; at < ms; at += 250) S.benchWatch(st, sv, mibi, 250, settings); };
const said = (host) => host.pods.follow.said?.text ?? null;
const follow = (host) => { landIntent(host, "rail.0", "confirm"); return S.mibiById(host.st, host.pods.follow.id); };

test("sixty seconds of watching her on your land: her first habit, the plate in her line's place, +1 Data, her diary", () => {
  const st = landWorld(), host = makeHost(st), her = follow(host), d0 = st.d;
  watchFor(host, 59000); assert.equal(said(host), null); assert.equal(S.habitsOf(her).length, 0);
  watchFor(host, 2000);
  const first = S.frameFor(her).habits[0];
  assert.deepEqual(S.habitsOf(her), [first]); assert.equal(st.d, d0 + S.HABIT_DATA);
  assert.equal(said(host), `${her.name} is seen ${habitat.strings.watchHabits[first]}`);
  assert.equal(her.diary.at(-1).kind, "habit"); assert.ok(host.clock.saves >= 1);
  const model = () => ({ st, ui: host.pods, settings, focus: null, now: host.clock.at, diaryWords: words });
  const texts = () => podsBuild(model(), spec).page.scale.texts.map((one) => one.text).filter(Boolean);
  assert.ok(texts().includes(said(host)), "the plate stands where her line is");
  host.clock.at += 4100;
  const after = texts(); assert.ok(!after.includes(said(host)), "then her line returns");
  assert.ok(after.some((text) => /Loika/.test(text)), after.join("|"));
});

test("the clock is one for the room and the land: half in her room, the rest on the land", () => {
  const st = landWorld(), host = makeHost(st), her = S.mibiById(st, S.tuckedAway(st)[0].id);
  // her clock in a room (a mibi at home keeps the same clock: state.benchWatch)
  const home = S.mibiById(st, st.mibis.find((one) => !S.tuckedAway(st).includes(one)).id);
  assert.equal(S.benchWatch(st, sv, her, 0, settings).ok, true);
  inRoom(st, her, 30000);
  follow(host); assert.equal(host.pods.follow.id, her.id);
  watchFor(host, 29000); assert.equal(said(host), null, "29 s on the land is 59 s in all");
  watchFor(host, 2000); assert.ok(said(host), "the rest on the land finishes it"); assert.ok(home);
});

test("the day's one paid watch is one across the room and the land; a second mibi still has her first habit", () => {
  const st = landWorld(), host = makeHost(st), first = S.tuckedAway(st)[0], second = S.tuckedAway(st)[1];
  // nothing a watch on the land can still give
  S.recordHabit(st, first, "shake-dry"); S.recordHabit(st, first, "sleep-curled"); first.habits.push("calm");
  const d0 = st.d;
  const rim = follow(host); assert.equal(rim.id, first.id);
  watchFor(host, 61000); assert.equal(st.d, d0 + 1, "no habit left: the day's one pays"); assert.match(said(host), /^\+1 Data · watched /);
  watchFor(host, 61000); assert.equal(st.d, d0 + 1, "a second watch the same day pays nothing");
  inRoom(st, second, 61000);   // the room's watch, same day
  assert.equal(st.d, d0 + 2, "her first habit pays its own (the room's rule), the day's one stays paid");
});

test("a habit that needs a room's bed is not given on the land", () => {
  const st = landWorld(), host = makeHost(st), her = S.tuckedAway(st)[0];
  S.recordHabit(st, her, "shake-dry"); her.habits.push("calm");
  follow(host); watchFor(host, 61000);
  assert.ok(!S.habitsOf(her).includes("sleep-curled"), "sleep-curled stays unseen"); assert.deepEqual(S.ROOM_ONLY_HABITS, ["sleep-curled"]);
  inRoom(st, her, 61000);
  assert.ok(S.habitsOf(her).includes("sleep-curled"), "a room still gives it");
});

test("nothing asleep is watched: at night the clock does not run for a sleeper", () => {
  const st = landWorld(), host = makeHost(st, 3), her = follow(host);
  watchFor(host, 70000); assert.equal(S.habitsOf(her).length, 0); assert.equal(said(host), null);
  host.clock.hour = 12; watchFor(host, 61000); assert.equal(S.habitsOf(her).length, 1);
});

// land-doings-2: each full minute followed awake is one sighting (S.pageSight), as one Greet in her room is.
const emptyPage = (mibi) => { mibi.page = { looked: [], sights: {}, carried: {} }; };
const filledChapters = (mibi) => (mibi.diary ?? []).filter((entry) => entry.kind === "filled").map((entry) => entry.chapter);
test("a minute followed is a sighting: the one that completes her doing chapter fills it, said in her line's place after the habit", () => {
  const st = landWorld(), host = makeHost(st), her = S.tuckedAway(st)[0];
  emptyPage(her);   // one sighting short of every doing trait: the first minute gives her habit and fills the chapter together
  for (const ch of S.frameFor(her).chapters) for (const t of ch.traits) if (t.nature === "doing") her.page.sights[t.id] = S.PAGE_SIGHTS - 1;
  follow(host); watchFor(host, 61000);
  const filled = filledChapters(her); assert.ok(filled.length, "a chapter filled at minute " + S.PAGE_SIGHTS);
  const line = diary.filled.replace("{chapter}", S.frameFor(her).chapters.find((ch) => ch.id === filled[0]).name);
  assert.match(said(host), /is seen /, "the habit plate first");
  host.clock.at += 4100; watchFor(host, 100);
  assert.equal(said(host), line, "then the chapter, in the diary's own words");
  assert.equal(host.pods.follow.then.length, filled.length - 1, "every chapter that filled waits its turn, none lost");
});

test("no habit left: the chapter's line stands alone; a sleeper followed gains no sighting", () => {
  const st = landWorld(), host = makeHost(st), her = S.tuckedAway(st)[0];
  emptyPage(her); for (const name of S.frameFor(her).habits) if (!S.habitsOf(her).includes(name)) S.recordHabit(st, her, name);
  follow(host); for (let minute = 0; minute < S.PAGE_SIGHTS; minute++) watchFor(host, 61000);
  assert.ok(filledChapters(her).length); assert.match(said(host), /^Her .* filled\.$/);
  const st2 = landWorld(), host2 = makeHost(st2, 3), sleeper = S.tuckedAway(st2)[0]; emptyPage(sleeper);
  follow(host2); watchFor(host2, 70000);
  assert.deepEqual(sleeper.page.sights, {}, "asleep: nothing");
});

test("asleep on your land (land-asleep-1): she does not walk, lies down out of the shallows, her line says asleep, then she wakes and walks", () => {
  const st = landWorld(1), host = makeHost(st), her = S.tuckedAway(st)[0];
  let night = null;
  for (let time = 0; time < 86400 && night == null; time += 600) { host.clock.hour = time / 3600; if (asleepOnLand(host, her)) night = time; }
  assert.ok(night != null, "she sleeps at some hour");
  host.clock.hour = 12; follow(host); const f = host.pods.follow;
  watchFor(host, 8000); assert.ok(f.moving || f.path.length || f.count > 0, "awake by day she walks");
  f.cls = "s"; f.x = Math.round(f.x); f.y = Math.round(f.y);
  host.clock.hour = night / 3600;
  const model = () => ({ st, ui: host.pods, settings, focus: null, now: host.clock.at, time: night, restRules: rules.rest, diaryWords: words });
  const texts = () => podsBuild(model(), spec).page.scale.texts.map((one) => one.text).filter(Boolean);
  watchFor(host, 300); const at = [f.x, f.y]; watchFor(host, 20000);
  assert.deepEqual([f.x, f.y], at, "asleep she stays where she lay"); assert.equal(f.moving, false);
  assert.ok(texts().some((text) => /, asleep$/.test(text)), texts().join("|"));
  host.clock.hour = 12; watchFor(host, 20000); assert.ok(f.x !== at[0] || f.y !== at[1], "awake again she walks");
});

test("the whole view's foot names the ringed mibi: where she stands by day, asleep at night (a missing name fails here)", () => {
  const st = landWorld(1), host = makeHost(st), her = S.tuckedAway(st)[0], name = S.cap(her.name);
  let night = null;
  for (let time = 0; time < 86400 && night == null; time += 600) { host.clock.hour = time / 3600; if (asleepOnLand(host, her)) night = time; }
  assert.ok(night != null, "she sleeps at some hour");
  const foot = (time) => podsBuild({ st, ui: host.pods, settings, focus: null, now: host.clock.at, time, restRules: rules.rest, diaryWords: words }, spec).line.subject;
  host.clock.hour = 12; assert.match(foot(12 * 3600), new RegExp(`^${name} · (?!asleep)\\S`));
  assert.equal(foot(night), `${name} · asleep`);
});

test("the whole view draws a sleeper curled, her kind's curled frame, and awake as she stands (land-asleep-wide-1)", () => {
  const st = landWorld(1), zone = spec.regions.page.land, her = S.tuckedAway(st)[0], art = landCreatures();
  const [day] = landMibis(st, zone), [night] = landMibis(st, zone, { [String(her.id)]: true });
  assert.ok(art.curlAt[SP_LOIKA] >= wild.art.frames.length, "the curled frames follow the standing ones");
  assert.ok(day.frame < wild.art.frames.length, "awake she is a standing frame");
  assert.equal(night.frame, art.curlAt[SP_LOIKA], "asleep she is the curled frame");
  assert.ok(art.frames[night.frame].some((number) => number), "the curled frame has a picture");
  assert.deepEqual([night.x, night.y, night.flip], [day.x, day.y, day.flip], "dry ground: her feet line as it was");
});

test("asleep on shallow water in the whole view she lies on the nearest dry tile, as the close view lays her (land-asleep-wide-1)", () => {
  const st = landWorld(1), zone = spec.regions.page.land, her = S.tuckedAway(st)[0], asleep = { [String(her.id)]: true };
  const home = landMibis(st, zone)[0].patch, patch = landPatch(home);
  // her likes (reeds, shallows, shore, grass) all shallow water: she stands in it by day
  const wet = patch.classes.map((row) => row.replace(/[ehg]/g, "s"));
  setLandPatch(home, { ...patch, classes: wet });
  try {
    const [wake] = landMibis(st, zone), [night] = landMibis(st, zone, asleep);
    assert.equal(wake.where, "s", "awake she stands in the water");
    assert.notEqual(night.where, "s", "asleep she is on dry ground");
    assert.notEqual(night.tile, wake.tile, "on another tile");
    assert.ok(Math.hypot(night.x - wake.x, night.y - wake.y) <= patch.tile * 12, "the nearest dry one");
    const at = wake.tile.split(",").map(Number), here = { ...patch, classes: wet };
    const other = dryNear(here, "S01", at, new Set([night.tile]));
    assert.ok(other.join() !== night.tile && wet[other[1]][other[0]] !== "s", "somebody lies there: the next dry one");
  } finally { setLandPatch(home, patch); }
});

test("on dry ground a tight dark shadow lies under her body's middle, mirrored with her; wading none (land-feet-shadow-1)", () => {
  const zone = spec.regions.page.land, tag = zone.close, W = 40, H = 40, rgba = new Uint8Array(W * H * 4);
  // wings across the top, a body (columns 22 to 33) below: her ink box is [0, 12, 40, 28], the lowest third holds the body only
  for (let y = 12; y < H; y++) for (let x = 0; x < W; x++) if (y < 20 || (x >= 22 && x < 34)) rgba.set([90, 120, 80, 255], (y * W + x) * 4);
  const white = new Uint8Array(1024 * 512 * 4).fill(255);
  const hands = { placeOf: () => ({ w: 1024, h: 512, rgba: white }), pixelsOf: () => ({ w: W, h: H, rgba: () => rgba }) };
  const draw = (flip, wade) => landPicture({
    size: zone.rect.slice(2), at: zone.at, ground: zone.ground, place: "g", ripple: { ...tag.ripple, alpha: 0 }, shadow: tag.shadow,
    figures: [{ id: "t", box: [0, 12, 40, 28], x: 500, y: zone.at[1] + 300, height: 28, flip, wade }],
  }, null, null, hands).rgba();
  const at = (px, x) => px[((zone.at[1] + 300) * zone.rect[2] + x) * 4];
  const stand = draw(false, false), wade = draw(false, true), mirrored = draw(true, false);
  assert.ok(at(stand, 508) < at(wade, 508) - 40, "dark under the middle of her body (column 28 of the box)");
  assert.equal(at(stand, 498), at(wade, 498), "nothing of it under the wing side");
  assert.ok(at(mirrored, 492) < at(wade, 492) - 40, "mirrored with her");
  assert.equal(at(stand, 508 + 12), at(wade, 508 + 12), "its rim is soft and ends");
});

test("a sleeper is given a dry tile with no water straight north of it when one is as near (land-feet-shadow-1)", () => {
  const rows = Array.from({ length: 9 }, () => "ggggggggg").map((row, y) => (y === 4 ? "ggggsgggg" : row));
  const patch = { classes: rows }, got = dryNear(patch, "S01", [4, 4]);
  assert.notDeepEqual(got, [4, 5], "not the tile just south of the water");
  assert.equal(rows[got[1] - 1][got[0]], "g", "nothing wet north of her");
  const narrow = rows.map((row, y) => (y === 4 ? "sssssssss" : y === 3 ? "sssssssss" : row));
  assert.equal(dryNear({ classes: narrow }, "S01", [4, 4]).join(), "4,5", "when no other is as near, the one south of the water");
});
