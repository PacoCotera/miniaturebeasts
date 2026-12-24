// The Vivarium as props (the collection v2 design; vivarium.json): the view the face takes, views/vivarium-props.mjs, in Node. Plain JSON that names what and never where: it validates against vivarium.props.json in every scene and view,
// holds no rectangle, fits the props budget; the room view's walkers at one scale, the chip row, the card and its plates.
// S5 vigour in the room view.
//   node --test prototypes/station/tests/
import { lineCased } from "./fixtures/line-case.mjs";
import "./fixtures/rooms.mjs";   // the rooms spec, as the page registers it
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { restLowOf } from "../src/genome.mjs";
import { vivariumBuild as vivariumBuildUnchecked } from "../src/views/vivarium-props.mjs";
const vivariumBuild = lineCased(vivariumBuildUnchecked, "vivarium");   // every body it builds goes through assertLineCase (report mode)
import { loadStandSizesFs, unloadStands as unloadAll } from "../tools/stand-layers-fs.mjs";
const unloadStands = () => { unloadAll(); loadStandSizesFs(); };   // the factor views' table (stand-sizes.json) stays loaded, as on the page
loadStandSizesFs();

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8"))));
const J = (f) => JSON.parse(readFileSync(path.join(specs, f), "utf8")), spec = J("vivarium.json"), frameSpec = J("frame.json"), home = J("home.json");
const T0 = 1_000_000, cfg = (rooms) => ({ ...S.DEFAULT_SETTINGS, economy: "decided", rooms });

const world = (rooms = 1) => { const st = S.freshSt("w1", 3, T0); S.normalize(st); st.e = 99; st.d = 99; st.s = 99; st.firstMibi = false; return { st, settings: cfg(rooms) }; };
const sv0 = (over = {}) => ({ v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], carried: [], tier: 1, shield: 3, ...over });
const dock = (st, d = true) => { st.dock = { docked: d, at: T0 }; };
const pods = J("pods.json");
const build = ({ st, settings }, sv, over = {}) => vivariumBuild({ st, sv, settings, docked: S.docked(st), light: "day", focus: null, seen: null, time: 12 * 3600, now: T0 + 12 * 3600 * 1000, rules: spec.rules, ...over }, spec, frameSpec, home, pods);

const inRoom = (w, room, n, sp = "S01") => { const k = w.st.mibis.length, s0 = w.settings.rooms; w.settings.rooms = 4; S.seedAdults(w.st, sp, 5 + room + k, n, w.settings); w.settings.rooms = s0; const made = w.st.mibis.slice(k), taken = new Set(S.inRoom(w.st, room).filter((x) => !made.includes(x)).map((x) => x.slot));
  for (const m of made) { let slot = 0; while (taken.has(slot)) slot++; taken.add(slot); m.room = room; m.slot = slot; m.bay = room * S.ROOM + slot; m.paint = { state: "landed" }; } return made; };   // n adults housed in a room, in its lowest free slots (seeded with four rooms' places, so a full first room is no limit)
const roomsWorld = (rooms) => { const w = world(rooms); w.st.rooms = rooms; dock(w.st); return w; };
const tuck = (w, m) => { w.st.tuckSeq = (w.st.tuckSeq | 0) + 1; m.tucked = { turn: w.st.turn | 0, seq: w.st.tuckSeq, from: m.room }; m.room = m.slot = m.bay = null; };


test("vigour in the room view (S5): the share below full goes to the walker as restLow, full vigour sends nothing, an old save with no kinship is full; the card says Vigour: lower only for a mibi of lower vigour at home", () => {
  const w = roomsWorld(1), [a, b2, c] = inRoom(w, 0, 3);
  const kin = (m, F) => { m.genome = { ...m.genome, origin: { kind: "cross", kinship: F } }; };
  kin(a, 0.25); kin(b2, 0.5); delete c.genome?.origin?.kinship;   // a: first half (vigour 0.6), b2: the lowest (0.5), c: full
  assert.deepEqual([restLowOf(a), restLowOf(b2), restLowOf(c)], [80, 100, 0], "vigour 0.6 is four fifths of the way to the lowest; the lowest 100; full 0");
  assert.equal(restLowOf({}), 0, "an old save's mibi with no genome record is full");
  const R = build(w, sv0(), {}).props.regions.residents, of = (m) => R.find((r) => r.id === String(m.id));
  assert.deepEqual([of(a).restLow, of(b2).restLow, of(c).restLow], [80, 100, undefined], "full vigour sends nothing");
  const V = (m) => build(w, sv0(), { focus: "resident." + m.id }).props.regions.card;
  assert.equal(V(a).vigour, "Vigour: lower.\nShe rests more, and her help is weaker."); assert.equal(V(b2).vigour, "Vigour: lower.\nShe rests more, and her help is weaker.");   // S01 is the Loika assert.equal(V(c).vigour, undefined);
  assert.ok(!/weak|tired|unwell|ill\b/i.test(spec.strings.state.vigourLower), "never a word like weak, tired or unwell");
  b2.sp = 6;   // the Azkon's shelter does not weaken: it keeps the plain line
  assert.equal(V(b2).vigour, "Vigour: lower.\nShe rests more.");
  S.normalize(w.st);
  assert.deepEqual([a.vigour, b2.vigour, c.vigour], [60, 50, 100], "the Station writes each mibi's vigour in percent for the Companion to read at the dock");
  tuck(w, a); assert.equal(build(w, sv0(), { last: a.id, focus: "plate.0" }).props.regions.card.vigour, undefined, "a mibi tucked away says nothing: she is not at home");
});
