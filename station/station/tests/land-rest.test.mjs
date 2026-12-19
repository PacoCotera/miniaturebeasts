// The Station resting on your land (land-rest-1): the choice in Settings, the rest as the close view with nothing on it,
// the drift from mibi to mibi, and nothing watched or written while it rests.
//   node --test station/station/tests/land-rest.test.mjs
import "./fixtures/rooms.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import * as S from "../src/state.mjs";
import { settingsBuild } from "../src/views/settings-props.mjs";
import { intent as settingsIntent } from "../src/intents/settings.mjs";
import { openRest, restTick } from "../src/intents/land-rest.mjs";
import { asleepOnLand } from "../src/intents/land.mjs";
import { enterIdle } from "../src/intents/frame.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { setLandPatch, setLandCreatures, landPatch } from "../src/land-files.mjs";
import { LAND_PATCHES } from "../src/land.mjs";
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
setLandCreatures({ palette: walk.art.palette, frames: wild.art.frames, rows: wild.art.rows });
for (const id of LAND_PATCHES) {
  const png = decodePNG(readFileSync(path.join(ui, `assets/land/land-${id}.png`)));
  const data = JSON.parse(readFileSync(path.join(ui, `assets/land/land-${id}.json`), "utf8"));
  const patch = { ...data, rgba: png.data };
  patch.w = png.width; patch.h = png.height;
  setLandPatch(id, patch);
}
const sv = { carried: [], bay: [], trips: [], mibis: [] }, DAY = 86400000, T0 = Date.UTC(2026, 9, 29);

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
const settingsSpec = json("settings.json"), vivarium = json("vivarium.json"), frameSpec = json("frame.json");
const DAY_S = 12 * 3600;
const dayHost = (st, choice, plays = []) => {
  const pods = { view: "land", page: null, follow: null, landRing: null };
  const ui = { pods, viv: {}, screen: "habitat", idle: true, landRest: null, hab: {}, panel: null };
  const set = { ...settings, restOn: choice };
  const specs = { pods: spec, habitat, vivarium, frame: frameSpec };
  return { st, specs, ui, goto: () => {}, play: (event) => plays.push(event), at: () => {}, motion: () => false, settings: set, now: () => T0,
    save: () => {}, time: () => DAY_S, plays };
};
const restView = (host) => podsBuild({ st: host.st, ui: host.ui.landRest.pods, settings, focus: null, now: T0, diaryWords: words }, spec);
const settingsOf = (st, restOn, focus = "rest", more = {}) => settingsBuild(
  { st, sv: {}, settings: { ...settings, restOn, ...more }, docked: false, companion: null, sleeping: [], ui: { f: focus } }, settingsSpec);

test("Settings: a row for where the Station rests, a room by default, your land when chosen; ✓ on the row changes and saves it", () => {
  const st = landWorld(2);
  assert.equal(S.DEFAULT_SETTINGS.restOn, "room");
  const room = settingsOf(st, "room").props, land = settingsOf(st, "land").props;
  assert.equal(room.regions.rest.sub, "A room"); assert.equal(land.regions.rest.sub, "Your land");
  const ids = (built) => built.props.focus.targets.map((target) => target.id);
  const six = ["realm", "copies", "move", "companion", "sleeping", "rest"];
  assert.deepEqual(ids({ props: room }), six, "six rows without the developer setting realmSleep");
  const dev = settingsOf(st, "room", "rest", { realmSleep: true });
  assert.deepEqual(ids(dev), ["realm", "copies", "move", "companion", "sleeping", "rest"], "seven with it, of which six fit");
  assert.deepEqual(dev.props.regions.window, { up: "", down: "more" }, "the window says more lie below");
  const last = settingsOf(st, "room", "sleep", { realmSleep: true });
  assert.deepEqual(ids(last), ["copies", "move", "companion", "sleeping", "rest", "sleep"], "the ring on the seventh moves the window");
  assert.equal(last.props.regions.row0, 1);
  assert.ok(dev.props.regions.sleeping && last.props.regions.sleep && room.regions.sleeping && !room.regions.sleep);
  assert.equal(settingsOf(st, "room", "sleep").props.focus.cur, "realm", "a hidden row is never the ring");
  assert.equal(room.regions.detail.foot, "Press ✓ to change it.");
  assert.equal(settingsOf(st, "room").line.ok, "Change it", "the foot carries the ✓ word on the row");
  assert.equal(settingsOf(st, "room", "realm").line.ok, null, "and on no other row");
  assert.equal(settingsOf(st, "room").line.need, "", "no frame notice on Settings");
  assert.equal(room.regions.detail.title, "The Station rests on");
  assert.match(land.regions.detail.blocks.at(-1).text, /^Now: your land\.$/);
  const none = S.freshSt("w2", 5, 1000); S.normalize(none);
  const said = settingsOf(none, "land").props.regions.detail.blocks.at(-1).text;
  assert.match(said, /rests on a room until someone does/, "with nobody there the choice still shows");
  const saved = [], host = { settings: { restOn: "room" }, ui: { settings: {} } };
  host.saveSettings = (patch) => { saved.push(patch); Object.assign(host.settings, patch); };
  settingsIntent(host, "rest", "confirm"); settingsIntent(host, "rest", "confirm"); settingsIntent(host, "sleep", "confirm");
  assert.deepEqual(saved, [{ restOn: "land" }, { restOn: "room" }], "✓ on the row toggles it and on no other row does nothing");
});

test("the rest opens on your land only when it is chosen and somebody lives there", () => {
  const st = landWorld(3);
  assert.equal(openRest(dayHost(st, "room")), null, "a room: today's rest");
  const empty = S.freshSt("w2", 5, 1000); S.normalize(empty);
  assert.equal(openRest(dayHost(empty, "land")), null, "nobody on the land: a room until someone lives there");
  const host = dayHost(st, "land"), rest = openRest(host);
  assert.ok(rest && rest.pods.follow && rest.pods.bare, "one is followed, nothing else is on the screen");
});

test("the rest shows the close view with nothing on it: no line, no ring, no name, no fingers", () => {
  const st = landWorld(3), host = dayHost(st, "land"); host.ui.landRest = openRest(host);
  const view = restView(host), still = view.requests.find((request) => request.kind === "landview");
  assert.ok(still.figures.length >= 1 && still.ground, "the land and its mibis");
  assert.ok(!still.plate && !still.ring && !still.label && !still.panel && !still.badges.length);
  assert.deepEqual(view.areas, []);
  assert.deepEqual(view.page.scale.texts, [], "no words");
});

test("the rest fills the screen: one scale over the scene, the sides cropped, her point inside by the margin", () => {
  const st = landWorld(3), host = dayHost(st, "land"); host.ui.landRest = openRest(host);
  const cover = spec.regions.page.land.rest.cover, [width, height] = cover.size, k = height / 512, across = Math.round(1024 * k) - width;
  for (let round = 0; round < 3; round++) {
    const still = restView(host).requests.find((request) => request.kind === "landview"), her = host.ui.landRest.pods.follow;
    assert.deepEqual(still.size, cover.size); assert.deepEqual(still.canvas, [1024, 552], "the scene's own size is kept");
    assert.deepEqual(still.cover.from, [0, 40, 1024, 512], "the painted place");
    const at = still.figures.find((figure) => figure.mibi === her.id).x * k - still.cover.cx;
    assert.ok(still.cover.cx >= 0 && still.cover.cx <= across, "never past the painting's edge: " + still.cover.cx);
    assert.ok(at >= cover.margin && at <= width - cover.margin, `she stands inside the cropped view: ${at}`);
    for (let ms = 0; ms < spec.regions.page.land.rest.stayMs; ms += 100) restTick(host, 100);
  }
});

test("the view stays on one mibi, then goes round the land: left to right, every one in turn, by the soft change", () => {
  const st = landWorld(4), host = dayHost(st, "land"); host.ui.landRest = openRest(host);
  const stay = spec.regions.page.land.rest.stayMs, seen = [host.ui.landRest.pods.follow.id];
  for (let ms = 0; ms < stay * 6; ms += 100) {
    restTick(host, 100);
    const id = host.ui.landRest.pods.follow.id; if (id !== seen.at(-1)) seen.push(id);
  }
  assert.ok(seen.length >= 5, "it keeps going: " + seen);
  assert.equal(new Set(seen.slice(0, 4)).size, 4, "all four in turn before one returns: " + seen);
  assert.equal(seen[4], seen[0], "and back to the first");
  assert.ok(host.plays.filter((play) => play.kind === "dither").length >= seen.length - 1, "each change is the game's soft change");
  assert.ok(Math.abs(seen.length - 1 - 6) <= 1, "about one change every stayMs");
});

test("asleep ones are passed over while any is awake; with all asleep it stays on sleepers", () => {
  const st = landWorld(4), host = dayHost(st, "land");
  const at = (time) => { host.time = () => time; return S.tuckedAway(st).filter((one) => !asleepOnLand(host, one)).map((one) => one.id); };
  let mixed = null;
  for (let time = 20 * 3600; time < 20.6 * 3600 && !mixed; time += 60) {
    const awake = at(time).length; if (awake > 0 && awake < 4) mixed = time;
  }
  assert.ok(mixed, "the settling window of the evening has some asleep and some awake");
  const awake = at(mixed); host.ui.landRest = openRest(host);
  const seen = new Set([host.ui.landRest.pods.follow.id]);
  for (let ms = 0; ms < spec.regions.page.land.rest.stayMs * 8; ms += 100) { restTick(host, 100); seen.add(host.ui.landRest.pods.follow.id); }
  assert.ok([...seen].every((id) => awake.includes(id)), `only the awake: ${[...seen]} of ${awake}`);
  assert.equal(at(3 * 3600).length, 0, "at night all are asleep");
  host.ui.landRest = openRest(host); const night = new Set([host.ui.landRest.pods.follow.id]);
  for (let ms = 0; ms < spec.regions.page.land.rest.stayMs * 8; ms += 100) { restTick(host, 100); night.add(host.ui.landRest.pods.follow.id); }
  assert.equal(night.size, 4, "all asleep: it goes round the sleepers");
});

test("resting writes nothing and watches nothing: ten minutes, the Station's state as it was, nothing grows", () => {
  const st = landWorld(4), host = dayHost(st, "land"); host.ui.landRest = openRest(host);
  const before = JSON.stringify(st), saves = []; host.save = () => saves.push(1);
  const sizes = [];
  for (let ms = 0; ms < 600000; ms += 50) {
    restTick(host, 50);
    const plain = (key, value) => (key === "focus" || key === "waiting" ? undefined : value);
    if (ms % 120000 === 0) sizes.push(JSON.stringify(host.ui.landRest.pods, plain).length);
  }
  assert.equal(JSON.stringify(st), before, "no watch clock, no sighting, no Data, no diary line: the state is the same");
  assert.deepEqual(saves, [], "nothing saved");
  assert.ok(Math.max(...sizes) < 2 * Math.min(...sizes) + 200, "what the rest holds does not grow: " + sizes);
  assert.deepEqual(Object.keys(host.ui.landRest).sort(), ["host", "left", "pods"]);
});

test("the choice on a room leaves today's rest alone: enterIdle sets no land rest", () => {
  const st = landWorld(3), host = dayHost(st, "room"); host.ui.idle = false;
  host.ui.hab = { namer: null, placer: null, hatchcard: null };
  enterIdle(host); assert.equal(host.ui.landRest, null); assert.equal(host.ui.idle, true);
  const on = dayHost(st, "land"); on.ui.idle = false; on.ui.hab = { namer: null, placer: null, hatchcard: null };
  enterIdle(on); assert.ok(on.ui.landRest && on.ui.idle, "chosen and somebody lives there: the land");
});
