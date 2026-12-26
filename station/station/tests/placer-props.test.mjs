// The placer as an overlay (placer.json), in Node: the view's props (views/placer-props.mjs) validate against placer.props.json in every state (a free room, a full room, the land, the Make room pick), name no
// rectangle; the intents (intents/placer.mjs) place her, make room and send her to the land by the rules and leave her in her capsule on ←, closing the placer in every case that writes.
//   node --test station/station/tests/
import "./fixtures/rooms.mjs";
import { lineCased } from "./fixtures/line-case.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, podGenome } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { knownPod } from "./fixtures/known-pod.mjs";
import { placerBuild as placerBuildUnchecked } from "../src/views/placer-props.mjs";
const placerBuild = lineCased(placerBuildUnchecked, "placer");
import { INTENTS } from "../src/intents/index.mjs";
import { openPlacer } from "../src/intents/placer.mjs";
import { validate } from "./habitat-props.test.mjs";
import { loadStandSizesFs } from "../tools/stand-layers-fs.mjs";
import { setLandPatch, setLandCreatures } from "../src/land-files.mjs";
import { LAND_PATCHES } from "../src/land.mjs";
import { walkart_load } from "../../../src/store/walkart.mjs";
import { creatureart_load } from "../../../src/store/creatureart.mjs";
loadStandSizesFs();   // the factor views (stand-sizes.json) are loaded, as on the page

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8"))));
const J = (f) => JSON.parse(readFileSync(path.join(specs, f), "utf8")), spec = J("placer.json"), schema = J("placer.props.json");
{ // the land is loaded, as the page holds it before the placer shows it
  const root = path.resolve(here, "../../..");
  const walk = walkart_load(new Uint8Array(readFileSync(path.join(root, "baked/pack/walk.pack"))));
  const wild = creatureart_load(new Uint8Array(readFileSync(path.join(root, "baked/pack/creature.pack"))), walk.art.palette);
  setLandCreatures({ palette: walk.art.palette, frames: wild.art.frames, rows: wild.art.rows });
  const landDir = path.resolve(here, "../../ui/assets/land");
  for (const id of LAND_PATCHES) setLandPatch(id, JSON.parse(readFileSync(path.join(landDir, `land-${id}.json`), "utf8")));
}
const T0 = 1_000_000, settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 2 };

// A world with `n` adults at home (room 0 first) and one young hatched into her capsule.
function world(n) {
  const st = S.freshSt("w1", 3, T0); S.normalize(st); st.e = st.d = st.s = 99; st.firstMibi = false; S.seedAdults(st, "S01", 5, n, settings);
  S.seedPodFromGenome(st, podGenome(frameOf("S01"), 7), settings, T0); const pod = st.tray[0]; knownPod(S, st, pod); assert.ok(S.growPod(st, pod, settings, T0).ok); S.skipBud(st, settings);
  const o = S.openBud(st, null, settings, T0 + 60 * 60000); assert.ok(o.ok); return { st, young: o.mibi };
}
function host(st, young) {
  const h = { st, sv: { v: 8, carried: [], carryReqs: [] }, settings, ui: { hab: { id: young.id, f: "resident", namer: null, placer: null, prev: null }, viv: {}, pods: {}, screen: "habitat" }, specs: { placer: spec }, said: [], saved: 0, now: () => T0 + 61 * 60000 };
  Object.assign(h, { say: (t) => h.said.push(t), goto: (screen) => { h.went = screen; h.ui.screen = screen; }, showRoom: (room) => { h.shown = room; }, save: () => { h.saved++; } });
  openPlacer(h, young); return h;
}
const press = (h, target, verb = "confirm") => INTENTS.placer.intent(h, target, verb);
const view = (h) => placerBuild({ st: h.st, settings, mibi: S.mibiById(h.st, h.ui.hab.placer.id), light: "day", ui: h.ui.hab.placer }, spec);

test("the props validate against placer.props.json in every state and name no rectangle", () => {
  const { st, young } = world(8), h = host(st, young);
  for (const [f, pick] of [["room.0", false], ["room.1", false], ["room.land", false]]) {
    Object.assign(h.ui.hab.placer, { ring: f, pick }); const v = view(h), bad = validate(v.overlay, schema, schema);
    assert.deepEqual(bad, [], `${f}: ${bad.slice(0, 3).join("; ")}`); assert.ok(!/"(x|y|w|h|rect|at|size|box|pitch)"\s*:/.test(JSON.stringify(v.overlay)), "props name what, never where");
    assert.deepEqual(v.overlay.focus.targets.map((t) => t.id), ["room.0", "room.1", "room.land"]);
  }
  Object.assign(h.ui.hab.placer, { ring: "res." + S.inRoom(st, 0)[0].id, pick: true, room: 0 }); const v = view(h);
  assert.deepEqual(validate(v.overlay, schema, schema), []); assert.equal(v.overlay.state, "pick"); assert.equal(v.overlay.focus.targets.length, 8);
});

test("the land shows the painted place she would take there (the close view's rule); its card carries the same picture", () => {
  const { st, young } = world(3), h = host(st, young); Object.assign(h.ui.hab.placer, { ring: "room.land" });
  const mibi = S.mibiById(st, h.ui.hab.placer.id), v = placerBuild({ st, settings, mibi, light: "day", ui: h.ui.hab.placer }, spec);
  const room = v.overlay.regions.room, card = v.overlay.regions.rail.cards.at(-1), asked = v.requests.find((r) => r.id === room.picture);
  assert.equal(room.land, true); assert.equal(card.kind, "land"); assert.equal(card.picture, room.picture);
  assert.equal(asked.kind, "landview"); assert.deepEqual([asked.size, asked.figures], [[1024, 512], []]);
  assert.match(asked.place, /^[gprseh]$/);
  assert.equal(JSON.stringify(v.overlay).includes("art to come"), false);
});

test("the ring opens on the shown room with a free place; the room shows her at her place, a full room shows no place for her", () => {
  const { st, young } = world(3), h = host(st, young); assert.equal(h.ui.hab.placer.ring, "room.0");
  const v = view(h), room = v.overlay.regions.room; assert.deepEqual([room.places.length, room.her.slot, room.land], [3, 3, false]);
  assert.equal(v.line.ok, "She lives here"); assert.equal(v.line.back, "Not yet");
  const cards = v.overlay.regions.rail.cards; assert.deepEqual([cards[0].count, cards[0].dots, cards[0].line, cards[2].name], ["3 of 8", 3, "A place is free", "Your land"]);
});

test("✓ on a room with a free place places her, closes the placer and frees her capsule", () => {
  const { st, young } = world(3), h = host(st, young); press(h, "room.0");
  assert.equal(h.went, "vivarium", "she lives here: the room"); assert.equal(h.ui.viv.view, "room"); assert.equal(h.ui.viv.f, "resident." + young.id, "the ring on her"); assert.equal(h.shown, young.room);
  assert.equal(h.ui.hab.placer, null); assert.equal(S.inCapsule(st, young), false); assert.deepEqual([young.room, young.slot], [0, 3]); assert.equal(h.saved, 1); assert.match(h.said.at(-1), /lives in the .+ room/);
});

test("← leaves her in her capsule and writes nothing", () => {
  const { st, young } = world(3), h = host(st, young); press(h, "room.0", "back"); assert.equal(h.went, "pods", "Not yet: the Nursery");
  assert.equal(h.ui.hab.placer, null); assert.equal(S.inCapsule(st, young), true); assert.equal(h.saved, 0); assert.equal(h.ui.hab.f, "resident");
});

test("✓ on a full room opens the pick; ← is the rail; ✓ on a resident sends it to your land and she takes its place", () => {
  const { st, young } = world(8), h = host(st, young), e0 = st.e; press(h, "room.0");
  assert.equal(h.ui.hab.placer.pick, true); assert.match(h.ui.hab.placer.ring, /^res\./); assert.equal(S.inCapsule(st, young), true);
  press(h, h.ui.hab.placer.ring, "back"); assert.deepEqual([h.ui.hab.placer.pick, h.ui.hab.placer.ring], [false, "room.0"]);
  press(h, "room.0"); const victim = S.inRoom(st, 0)[2], victimSlot = victim.slot; press(h, "res." + victim.id);
  assert.equal(h.ui.hab.placer, null); assert.equal(S.inCapsule(st, young), false); assert.deepEqual([young.room, young.slot], [0, victimSlot], "she takes the place that was freed"); assert.ok(S.inStore(victim), "the resident is on the land");
  assert.equal(st.e, e0, "free"); assert.match(h.said.at(-1), /is tucked away on your land\./);
});

test("the pick shows the residents of the room he chose (Reeds, both rooms full), left to right by their feet", () => {
  const { st, young } = world(16), h = host(st, young); press(h, "room.1");
  assert.deepEqual([h.ui.hab.placer.pick, h.ui.hab.placer.room], [true, 1]); const v = view(h), room = v.overlay.regions.room;
  assert.equal(room.id, "reeds"); assert.deepEqual(room.places.map((place) => place.id).sort(), S.inRoom(st, 1).map((one) => String(one.id)).sort());
  const feet = room.places.map((place) => spec.regions.room.spots.reeds[place.slot].foot[0]);
  assert.deepEqual(feet, [...feet].sort((first, next) => first - next));
  assert.equal(h.ui.hab.placer.ring, "res." + room.places[0].id, "the ring starts on the leftmost");
  assert.deepEqual(v.overlay.focus.targets.map((target) => target.id), room.places.map((place) => "res." + place.id));
});

test("✓ on the land sends her there at once, her capsule free; a refusal says why and spends nothing", () => {
  const { st, young } = world(8), h = host(st, young); press(h, "room.land");
  assert.equal(h.ui.hab.placer, null); assert.ok(S.inStore(young)); assert.equal(S.inCapsule(st, young), false); assert.match(h.said.at(-1), /^.+ is tucked away on your land\.$/); assert.equal(h.went, "pods", "she goes to the land: the Nursery");
  const w = world(8), g = host(w.st, w.young); w.st.e = 0; press(g, "room.land");
  assert.ok(S.inStore(w.young), "with no Energy at all she still goes"); assert.equal(w.st.e, 0, "and nothing is spent");
});

test("a young who is no longer waiting closes the placer", () => {
  const { st, young } = world(3), h = host(st, young); S.placeYoung(st, young.id, 0, settings, T0); press(h, "room.0");
  assert.equal(h.ui.hab.placer, null);
});

test("the Roots room draws each mibi at its spot's size, middle and front first; the newcomer takes the next spot", () => {
  const { st, young } = world(3), h = host(st, young), v = view(h), room = v.overlay.regions.room;
  const size = (id) => v.requests.find((q) => q.id === id).size;
  assert.equal(room.id, "roots");
  const sizes = [...room.places, room.her].map((p) => size(p.picture).join("x"));
  assert.deepEqual(sizes, ["101x104", "106x109", "115x119", "91x94"], "slots 0 to 3: the spots' views, middle and front first");
  assert.deepEqual(room.places.map((p) => p.slot), [0, 1, 2], "residents come in slot order: a nearer one draws over a farther one");
});
