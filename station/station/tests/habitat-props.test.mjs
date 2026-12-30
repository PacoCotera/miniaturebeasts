// One mibi up close as props (habitat.json): the view the face takes, views/habitat-props.mjs, in Node. Plain JSON that names what and never where: it validates against habitat.props.json (and the namer's overlay
// against namer.props.json) in every scene, holds no rectangle, fits the props budget, names the state (rest, meet, out), the card, the plates, the four modules and the strip, and the ring's targets and bottom line by the spec's rules.
//   node --test prototypes/station/tests/
import { lineCased } from "./fixtures/line-case.mjs";
import { movingFixture } from "./fixtures/moving.mjs";
import "./fixtures/rooms.mjs";   // the rooms spec, as the page registers it
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, genomeDigest, podGenome } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as T from "../src/sitting.mjs";
import { knownPod } from "./fixtures/known-pod.mjs";
import { habitatBuild as habitatBuildUnchecked } from "../src/views/habitat-props.mjs";
import { INTENTS } from "../src/intents/index.mjs";
import { returnFromCard as returnNow } from "../src/intents/vivarium.mjs";
import { lastTrip } from "../src/views/home-props.mjs";
import { modulesOf } from "../src/views/habitat-props.mjs";
import { panelBuild } from "../src/views/panel-props.mjs";
import { roomIds } from "../src/views/room-props.mjs";
import { capLine } from "../src/views/words.mjs";
const habitatBuild = lineCased(habitatBuildUnchecked, "habitat");   // every body it builds goes through assertLineCase (report mode)

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8"))));
const J = (f) => JSON.parse(readFileSync(path.join(specs, f), "utf8")), sittingSpec = J("sitting.json"), vivSpec = J("vivarium.json"), spec = J("habitat.json"), frameSpec = J("frame.json"), home = J("home.json"), schema = J("habitat.props.json"), namerSchema = J("namer.props.json"), panelSpec = J("panel.json"), podsSpec = J("pods.json");
const T0 = 1_000_000, cfg = (rooms) => ({ ...S.DEFAULT_SETTINGS, economy: "decided", rooms });

export function validate(v, sc, root = schema, at = "$", out = []) {
  if (sc.$ref) return sc.$ref.endsWith(".json") ? validate(v, namerSchema, namerSchema, at, out) : validate(v, root.$defs[sc.$ref], root, at, out);
  if (sc.oneOf) { const ok = sc.oneOf.filter((o) => validate(v, o, at, []).length === 0).length; if (ok !== 1) out.push(`${at}: matches ${ok} of oneOf`); return out; }   // the moving prop: "" or one object form
  if (sc.enum && !sc.enum.includes(v)) { out.push(`${at}: ${JSON.stringify(v)} is not one of ${JSON.stringify(sc.enum)}`); return out; }
  if (sc.type) {
    const ts = [].concat(sc.type), ty = v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v;
    if (!ts.includes(ty) && !(ty === "integer" && ts.includes("number"))) { out.push(`${at}: a ${ty}, wanted ${ts.join(" or ")}`); return out; }
  }
  if (typeof v === "string" && sc.maxLength !== undefined && [...v].length > sc.maxLength) out.push(`${at}: longer than ${sc.maxLength}`);
  if (Array.isArray(v) && sc.maxItems !== undefined && v.length > sc.maxItems) out.push(`${at}: more than ${sc.maxItems}`);
  if (Array.isArray(v) && sc.minItems !== undefined && v.length < sc.minItems) out.push(`${at}: fewer than ${sc.minItems}`);
  if (Array.isArray(v) && sc.items) v.forEach((x, i) => validate(x, sc.items, root, `${at}[${i}]`, out));
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const k of sc.required ?? []) if (!(k in v)) out.push(`${at}: ${k} is required`);
    for (const [k, x] of Object.entries(v)) { const p = sc.properties?.[k]; if (p) validate(x, p, root, `${at}.${k}`, out); else if (sc.additionalProperties === false) out.push(`${at}: ${k} is not in the schema`); }
  }
  return out;
}
const world = (rooms = 1) => { const st = S.freshSt("w1", 3, T0); S.normalize(st); st.e = 99; st.d = 99; st.s = 99; st.firstMibi = false; return { st, settings: cfg(rooms) }; };
const sv0 = (over = {}) => ({ v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], carried: [], tier: 1, shield: 3, carryReqs: [], ...over });
const dock = (st, d = true) => { st.dock = { docked: d, at: T0 }; };
const mibis = (w, n) => { S.seedAdults(w.st, "S01", 5, n, w.settings); for (const m of w.st.mibis) m.paint = { state: "landed" }; return w.st.mibis; };
const build = ({ st, settings }, sv, over = {}) => habitatBuild({ st, sv, settings, docked: S.docked(st), light: "day", focus: null, habId: st.mibis[0]?.id ?? null, meetId: null, armed: false, ...over }, spec, frameSpec, home, sittingSpec, podsSpec);

function scenes() {
  const out = {};
  { const w = world(); dock(w.st); mibis(w, 4); out.rest = { w, sv: sv0() }; }
  { const w = world(); dock(w.st); const m = mibis(w, 4); out.meet = { w, sv: sv0(), over: { meetId: m[0].id } }; }
  { const w = world(); dock(w.st, false); const m = mibis(w, 4); out.out = { w, sv: sv0({ carried: [m[0].id] }) }; }
  { const w = world(); dock(w.st); const m = mibis(w, 4); m[0].bonded = true; m[0].notches = 5; m[0].portrait = { state: "delivered" }; out.bonded = { w, sv: sv0() }; }
  { const w = world(2); dock(w.st); mibis(w, 12); out.twelve = { w, sv: sv0() }; }
  { const w = world(); dock(w.st); const m = mibis(w, 2); m[0].born = w.st.turn; out.juvenile = { w, sv: sv0() }; }
  return out;
}

test("one mibi up close validates against habitat.props.json in every scene, names no rectangle and fits the budget", () => {
  for (const [name, { w, sv, over }] of Object.entries(scenes())) {
    const b = build(w, sv, over), bad = validate(b.props, schema);
    assert.deepEqual(bad, [], `${name}: ${bad.slice(0, 3).join("; ")}`);
    const json = JSON.stringify(b.props);
    assert.ok(!/"(x|y|w|h|rect|at|size|box|pitch)"\s*:/.test(json.replace(/"size":\d+/g, "")), `${name}: props name what, never where`);
    assert.ok(json.length + JSON.stringify(b.line).length < 8 * 1024, `${name}: ${json.length} bytes`);
  }
});

test("the state: rest, meet (the new mibi until its first press)", () => {
  const S0 = scenes();
  assert.equal(build(S0.rest.w, S0.rest.sv).props.state, "rest");
  { const b = build(S0.meet.w, S0.meet.sv, S0.meet.over).props; assert.equal(b.state, "meet"); assert.ok(b.regions.meetRibbon.text.startsWith("Meet ")); assert.ok(!b.focus.targets.some((t) => t.id === "name"), "the ribbon stands in the tag's place: not a target"); assert.ok(b.focus.targets.some((t) => t.id === "resident")); assert.equal(b.focus.cur, "resident"); }
  assert.equal(build(S0.rest.w, S0.rest.sv, { meetId: 999 }).props.state, "rest", "a meet for another mibi is not this one's");
});

test("R3: the mibi's room's ids per light: its near view as the glass and the room's base, no pieces up close and no bed outside Roots (the bed is the whole's)", () => {
  const ROOMS = JSON.parse(readFileSync(path.join(specs, "rooms.json"), "utf8"));
  for (const [ri, name] of ROOMS.order.entries()) for (const light of ["dawn", "day", "dusk", "night"]) {
    const w = world(4); dock(w.st); mibis(w, 3); for (const mb of w.st.mibis) mb.room = ri; w.st.face.room = (ri + 1) % 4;   // the room the whole shows is another: the mibi's own room is the one up close
    const b = build(w, sv0(), { light }), r = b.props.regions; assert.deepEqual(validate(b.props, schema), [], `${name} ${light}`);
    assert.equal(r.glass.picture, `room-${name}-near-${light}-544x408`); assert.deepEqual(r.room, { id: name, base: r.glass.picture, pieces: {} });
    assert.ok(!("bed" in r) && !b.requests.some((q) => /bed/.test(q.id) && q.id.startsWith("room-")), "Habitat draws no bed"); assert.ok(!b.requests.some((q) => /^(idle-vivarium|home-bed|vivarium-near)/.test(q.id)));
  }
});

test("the window: the near Vivarium of the light is the mibi's room's (room-<room>-near-<light>-544x408); the resident's picture the mibi at the box; no waiting lamp whatever the painting's state (Grow paints nothing)", () => {
  const { w, sv } = scenes().rest;
  for (const light of ["dawn", "day", "dusk", "night"]) { const b = build(w, sv, { light }); assert.equal(b.props.regions.glass.picture, `room-roots-near-${light}-544x408`); assert.ok(b.requests.some((r) => r.id === `room-roots-near-${light}-544x408` && r.kind === "slot" && r.master === r.id)); }
  const m = w.st.mibis[0], b = build(w, sv); assert.equal(b.props.regions.resident.picture, `mibi:${genomeDigest(m.genome)}:adult:304x312`); assert.equal(b.props.regions.resident.waiting, false);
  m.paint = { state: "sent" }; const x = build(w, sv); assert.equal(x.props.regions.resident.waiting, false); assert.notEqual(x.line.subject, spec.strings.painting);
});

test("a mibi that grows up changes every picture id from :juvenile: to :adult: with its size unchanged (the resident 304×312, the tiles and the door's places 48×48)", () => {
  const w = world(); dock(w.st); const m = mibis(w, 3); for (const x of m) x.born = w.st.turn;
  const ids = (b) => b.requests.filter((r) => r.kind === "mibi").map((r) => r.id), sv = sv0({ carried: [m[1].id, m[2].id] });
  const young = ids(build(w, sv)); assert.ok(young.length >= 1 && young.every((id) => /^mibi:S\d+-[0-9a-f]{8}:juvenile:\d+x\d+$/.test(id)), young.join(" "));
  assert.ok(young.some((id) => id.endsWith(":juvenile:304x312")));
  w.st.turn += w.settings.adultTurns ?? S.JUVENILE_TURNS; for (const x of m) assert.equal(S.mibiStage(w.st, x, w.settings), "adult");
  assert.deepEqual(ids(build(w, sv)), young.map((id) => id.replace(":juvenile:", ":adult:")));
});

// ---- one mibi up close with its moving set (close and its shadow), its seed and its rest ----
import { setMoving } from "../src/moving.mjs";
setMoving(movingFixture());   // the moving sets of S01 and S05 as a fixture: the game ships none (release 21a)
test("up close, the resident's seed, moving (the close atlas and its shadow) and rest fit habitat.props.json", () => {
  for (const name of ["rest", "juvenile"]) { const { w, sv } = scenes()[name]; w.st.upTrip = lastTrip(w.st); const b = build(w, sv, { time: 23 * 3600, restRules: spec.rules?.rest ?? J("vivarium.json").rules.rest, motionSets: true }), r = b.props.regions.resident;
    assert.deepEqual(validate(b.props, schema), [], name); assert.ok(Number.isInteger(r.seed)); assert.match(r.moving.close, /^moving:(juvenile|adult):S01:close:304x312:species$/); assert.match(r.moving.shadow, /:shadow:304x24$/); assert.equal(r.rest, "asleep"); }
});

test("fix 7: the close view's resident takes the scene's light; the Companion's places and the tiles (48×48) never do; the count is day's", () => {
  const w = world(); mibis(w, 4); dock(w.st); const sv = sv0({ carried: [w.st.mibis[1].id] });
  const reqs = (light) => build(w, sv, { light }).requests.filter((r) => r.kind === "mibi"), day = reqs("day");
  assert.ok(day.every((r) => !("light" in r)));
  for (const light of ["dawn", "dusk", "night"]) { const got = reqs(light), big = got.filter((r) => r.size[0] > 48); assert.equal(got.length, day.length); assert.ok(big.length >= 1 && big.every((r) => r.light === light && r.id.endsWith(":" + light)), light); assert.ok(got.filter((r) => r.size[0] === 48).every((r) => !("light" in r))); }
});
test("her page's foot while her portrait waits: her name and the time left on her crate's own timer", () => {
  const realm = world(); dock(realm.st); const [mibi] = mibis(realm, 1), wait = T.sittingWaitMs(realm.settings);
  mibi.name = "Loika";
  realm.st.sittingCrates.push({ id: "sit2", mibiId: mibi.id, start: T0, painted: false, opened: false });
  mibi.portrait = { state: "painting", crate: "sit2" };
  const foot = (now, settings = realm.settings) =>
    modulesOf({ st: realm.st, sv: sv0(), settings, docked: true, now }, mibi, spec.strings, sittingSpec).rows.portrait.subject;
  assert.equal(foot(T0 + wait - 12 * 60000), "Loika's portrait is on its way · 12 min", "the time left, in the game's own form");
  assert.equal(foot(T0 + wait - 160 * 60000), "Loika's portrait is on its way · 2 h 40");
  const late = { ...realm.settings, paintPortraits: true };
  assert.equal(foot(T0 + wait + 1, late), "her portrait is on its way", "the wait over, the painting late: the words alone");
  realm.st.sittingCrates[0].id = "sit1"; mibi.portrait.crate = "sit1";
  assert.equal(foot(T0), "Loika's portrait is on its way · 15 min", "the first portrait waits 15 min");
  assert.equal(foot(T0 + 3 * 60000), "Loika's portrait is on its way · 12 min");
  assert.equal(spec.strings.portraitOnWayTimed.replace(/\d/g, ""), spec.strings.portraitOnWayTimed, "no number in the words");
});
