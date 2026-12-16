// Home's props: the view the face takes, views/home-props.mjs, in Node. Plain JSON that names what and never where: it validates against home.props.json in every state, holds no rectangle, no measure and no layout rule,
// fits the 32 KiB props budget, says the top bar's words (the date and the clock), the line (the needs in their order, the goal, a target's verb), the four stations' words and the Vivarium's readout from home.json's strings, and agrees with the host's
// rules on what the room's ✓ does. The living window's shared selectors (residents' seeds, rest, light, picture ids), which Idle and the Vivarium's whole use, are tested through Idle's view beneath.
//   node --test prototypes/station/tests/
import { readIndex } from "../../ui/tools/index-io.mjs";
import { movingFixture } from "./fixtures/moving.mjs";
import "./fixtures/rooms.mjs";   // the rooms spec, as the page registers it
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, podGenome } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { knownPod } from "./fixtures/known-pod.mjs";
import { idleBuild } from "../src/views/idle-props.mjs";
import { goalWords, warnWords, companionWords } from "../src/views/goal-words.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8"))));
const J = (f) => JSON.parse(readFileSync(path.join(specs, f), "utf8")), spec = J("home.json"), frameSpec = J("frame.json"), schema = J("home.props.json");
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 2 }, T0 = 1_000_000;
function validate(v, sc, at = "$", out = []) {
  if (sc.$ref) return validate(v, schema.$defs[sc.$ref], at, out);
  if (sc.oneOf) { const ok = sc.oneOf.filter((o) => validate(v, o, at, []).length === 0).length; if (ok !== 1) out.push(`${at}: matches ${ok} of oneOf`); return out; }   // the moving prop: "" or one object form
  if (sc.enum && !sc.enum.includes(v)) { out.push(`${at}: ${JSON.stringify(v)} is not one of ${JSON.stringify(sc.enum)}`); return out; }
  if (sc.type) {
    const ts = [].concat(sc.type), ty = v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v;
    if (!ts.includes(ty) && !(ty === "integer" && ts.includes("number"))) { out.push(`${at}: a ${ty}, wanted ${ts.join(" or ")}`); return out; }
  }
  if (Array.isArray(v) && sc.items) v.forEach((x, i) => validate(x, sc.items, `${at}[${i}]`, out));
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const k of sc.required ?? []) if (!(k in v)) out.push(`${at}: ${k} is required`);
    for (const [k, x] of Object.entries(v)) { const p = sc.properties?.[k]; if (p) validate(x, p, `${at}.${k}`, out); else if (sc.additionalProperties === false) out.push(`${at}: ${k} is not a prop`); }
  }
  return out;
}

const world = () => { const st = S.freshSt("w1", 3, T0); S.normalize(st); st.e = 99; st.d = 99; st.s = 99; st.firstMibi = false; return st; };
const sv0 = (over = {}) => ({ v: 8, seed: 7, wid: "w1", turn: 0, bay: [], mibis: [], carried: [], tier: 1, shield: 3, ...over });
const pod = (st, id, gs = 5, identified = true) => { S.seedPodFromGenome(st, podGenome(frameOf(id), gs), settings, T0); const p = st.tray[st.tray.length - 1]; if (identified) knownPod(S, st, p); return p; };
const RULES = { ...J("vivarium.json").rules, rest: { ...J("vivarium.json").rules.rest, nocturnal: ["S03", "S04", "S06", "S16"], early: { ...J("vivarium.json").rules.rest.early, species: ["S09", "S11", "S12"] } } };   // the nocturnal and early lists are empty in the game until the game designer sets them (release 21a); these cases are the rules, with the lists as they were   // rules.show: who is shown and who rests (R4b)
const dock = (st, d = true) => { st.dock = { docked: d, at: T0 }; };


// ---- the light by the clock (frame.json light): the hours ----
// (lightOf, the curve over the clock, is tested in light-curve.test.mjs)

// ---- the living window's shared selectors, through Idle's view (Idle and the Vivarium's whole use them; Home no longer shows residents) ----
const idle = (st, sv, over = {}) => idleBuild({ st, sv, settings, docked: S.docked(st), light: "day", time: 12 * 3600, now: T0 + 12 * 3600 * 1000, restRules: RULES.rest, rules: RULES, ...over }, frameSpec);
function scenes() {
  const out = {};
  { const st = world(); dock(st); out.empty = { st, sv: sv0() }; }
  { const st = world(); dock(st); S.seedAdults(st, "S01", 5, 4, settings); const [a, b] = st.mibis; out.docked = { st, sv: sv0({ carried: [a.id, b.id] }) }; }
  { const st = world(); dock(st, false); S.seedAdults(st, "S01", 5, 3, settings); out.away = { st, sv: sv0({ carried: [st.mibis[0].id] }) }; }
  return out;
}
test("every room has its pictures in every light of frame.light.lights, all placed at their size", () => {
  const lights = frameSpec.light.lights, ROOMS = JSON.parse(readFileSync(path.join(specs, "rooms.json"), "utf8")), ix = readIndex(path.join(specs, "../../assets/masters")).masters;
  for (const name of ROOMS.order) { const r = ROOMS.rooms[name]; for (const l of lights) for (const t of [r.base, r.near, ...(r.bed ? [r.bed.picture] : []), ...r.pieces.filter((p) => p.picture).map((p) => p.picture)]) { const id = t.replace("{light}", l); assert.ok(ix[id], id + " is placed"); assert.equal(`${ix[id].w}x${ix[id].h}`, id.match(/(\d+x\d+)$/)[1]); } }
});
test("every light of frame.light.lights has its pictures on Idle and its bed, and no more", () => {
  const lights = [...frameSpec.light.lights].sort();
  for (const m of [frameSpec.idle.light.pictures, frameSpec.light.bed]) assert.deepEqual(Object.keys(m).sort(), lights);
});
test("a mibi that grows up changes every picture id from :juvenile: to :adult: with a resident's size following its stage", () => {
  const st = world(); dock(st); S.seedAdults(st, "S01", 5, 4, settings); for (const m of st.mibis) { m.paint = { state: "landed" }; m.born = st.turn; }
  const ids = (b) => b.requests.filter((r) => r.kind === "mibi").map((r) => r.id), sv = sv0();
  const young = ids(idle(st, sv)); assert.ok(young.length >= 4 && young.every((id) => /^mibi:S\d+-[0-9a-f]{8}:juvenile:\d+x\d+$/.test(id)), young.join(" "));
  st.turn += settings.adultTurns ?? S.JUVENILE_TURNS; for (const m of st.mibis) assert.equal(S.mibiStage(st, m, settings), "adult");
  const grown = ids(idle(st, sv));
  assert.deepEqual(grown.map((id) => id.replace(/:adult:\d+x\d+$/, "")), young.map((id) => id.replace(/:juvenile:\d+x\d+$/, "")));
  assert.ok(young.some((id) => id.endsWith(":104x112")), young.join(" ")); grown.forEach((id, i) => assert.equal(id, young[i].replace(":juvenile:", ":adult:").replace(/:104x112$/, ":144x152"), `${young[i]} \u2192 ${id}`));
});
test("a picture id is keyed by the genome, not the mibi id: two worlds with the same mibi id and different genomes give different picture ids, the same genome the same id", () => {
  const mk = (gs) => { const st = world(); dock(st); S.seedAdults(st, "S01", gs, 1, settings); st.mibis[0].paint = { state: "landed" }; return st; };
  const a = mk(5), b = mk(6), c = mk(5), ids = (st) => idle(st, sv0()).requests.filter((r) => r.kind === "mibi").map((r) => r.id);
  assert.equal(a.mibis[0].id, b.mibis[0].id); assert.notEqual(a.mibis[0].genome && JSON.stringify(a.mibis[0].genome.loci), JSON.stringify(b.mibis[0].genome.loci));
  assert.notDeepEqual(ids(a), ids(b)); assert.deepEqual(ids(a), ids(c));
});

import { restOf } from "../src/views/home-props.mjs";
import { setMoving } from "../src/moving.mjs";
setMoving(movingFixture());   // the moving sets of S01 and S05 as a fixture: the game ships none (release 21a)
const REST = RULES.rest, hm = (h, m = 0, s = 0) => h * 3600 + m * 60 + s;
test("restOf (R1): the worked example: four diurnal residents settle across the 20:00 window one at a time (J1 20:01:40, J2 20:07:30, A1 20:15:50, A2 20:22:55) and wake at the same offsets from 06:00", () => {
  const here = [{ id: "J1", seed: 100, species: "S01", stage: "juvenile" }, { id: "J2", seed: 900, species: "S01", stage: "juvenile" }, { id: "A1", seed: 50, species: "S01", stage: "adult" }, { id: "A2", seed: 7000, species: "S01", stage: "adult" }];
  const flips = { J1: hm(20, 1, 40), J2: hm(20, 7, 30), A1: hm(20, 15, 50), A2: hm(20, 22, 55) };
  assert.deepEqual(Object.values(restOf(here, hm(19, 59, 59), REST)), ["awake", "awake", "awake", "awake"], "19:59:59 all awake");
  for (const [id, t] of Object.entries(flips)) { assert.equal(restOf(here, t - 1, REST)[id], "awake", `${id} a second before its flip`); assert.equal(restOf(here, t, REST)[id], "asleep", `${id} at its flip`); const w = t - hm(20) + hm(6); assert.equal(restOf(here, w - 1, REST)[id], "asleep"); assert.equal(restOf(here, w, REST)[id], "awake", `${id} wakes at the same offset from 06:00`); }
  assert.deepEqual(Object.values(restOf(here, hm(20, 30), REST)), ["asleep", "asleep", "asleep", "asleep"], "20:30 all asleep"); assert.deepEqual(Object.values(restOf(here, hm(5, 59, 59), REST)), ["asleep", "asleep", "asleep", "asleep"], "05:59:59 asleep");
  assert.deepEqual(Object.values(restOf(here, hm(6, 30), REST)), ["awake", "awake", "awake", "awake"], "06:30 all diurnal awake");
});
test("B4: Grow warns before it spends the cross: Leaves ❀n · A and B need ❀1", () => {
  const st = world(); dock(st); const [a, b] = S.seedAdults(st, "S01", 5, 2, settings).mibis; st.s = 5;
  const words = (price) => warnWords(st, sv0(), settings, frameSpec, price, { key: "grow" });
  assert.deepEqual(S.goalSpendWarn(st, sv0(), settings, { e: 2, s: 5 }, { key: "grow" }), { step: "pair", name: a.name, name2: b.name, left: "❀0", need: "❀1" });
  assert.equal(S.goalSpendWarn(st, sv0(), settings, { e: 2, s: 4 }, { key: "grow" }), null, "the cross is still payable");
  assert.equal(S.goalSpendWarn(st, sv0(), settings, { e: 2, s: 5 }, { key: "cross" }), null, "the cross itself never warns");
  assert.equal(words({ e: 2, s: 5 }), `Leaves ❀0 · ${a.name} and ${b.name} need ❀1`);
  st.s = 0; assert.equal(S.goalSpendWarn(st, sv0(), settings, { e: 2, s: 0 }, { key: "grow" }), null, "the cross cannot be paid even now: its own need says so");
});
test("restOf (R1): an elder settles in the 18:00 window and wakes last in the 06:00 window; S16 sleeps by day (asleep at 06:30, awake at 18:30); a household of one flips in its first 900 s; a household of twelve flips at least 75 s apart", () => {
  const E = { id: "E", seed: 12345, species: "S01", stage: "elder" }, here = [{ id: "J1", seed: 100, species: "S01", stage: "juvenile" }, E];
  const off = E.seed % 900; assert.equal(restOf(here, hm(18) + off - 1, REST).E, "awake"); assert.equal(restOf(here, hm(18) + off, REST).E, "asleep", "the elder alone in the 18:00 window");
  const wake = (id, list) => { for (let t = hm(6); t < hm(6, 31); t++) if (restOf(list, t, REST)[id] === "awake") return t; return null; }; assert.ok(wake("E", here) > wake("J1", here), "the elder wakes after the juvenile");
  const n = [{ id: "N", seed: 77, species: "S16", stage: "adult" }]; assert.equal(restOf(n, hm(6, 30), REST).N, "asleep"); assert.equal(restOf(n, hm(18, 30), REST).N, "awake");
  const one = [{ id: "P", seed: 31337, species: "S01", stage: "adult" }]; let t1 = null; for (let t = hm(20); t < hm(20, 30); t++) if (restOf(one, t, REST).P === "asleep") { t1 = t; break; } assert.ok(t1 - hm(20) < 900, "a household of one flips in its first 900 s");
  const twelve = Array.from({ length: 12 }, (_, i) => ({ id: "M" + i, seed: (i * 7919 + 13) % 65521, species: "S01", stage: i < 5 ? "juvenile" : "adult" })), at = {};
  for (let t = hm(20); t <= hm(20, 30); t++) { const r = restOf(twelve, t, REST); for (const m of twelve) if (at[m.id] == null && r[m.id] === "asleep") at[m.id] = t; }
  const times = Object.values(at).sort((a, b) => a - b); assert.equal(times.length, 12); for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 75, `flips ${times[i] - times[i - 1]} s apart`);
});

test("goalWords: a name too wide falls back to the nameless sibling of the four keys that have one; the other keys have none", () => {
  const face = (goal, docked = true) => goalWords(goal, docked, frameSpec);
  assert.deepEqual(face({ key: "growUp", names: ["Dot", "Moss"], walks: 2, step: { key: "goOut" } }), { text: "The pair grows up in 2 hours", icons: "", plain: "" });
  assert.deepEqual(face({ key: "guide", species: "S01", step: { key: "put", species: "S01", pod: "p", chapter: frameOf("S01").chapters[0].id, cost: 1 } }), { text: "Put Data in the Loika pod", icons: "", plain: "" }, "the guide's step puts Data in a pod and has no name, so no nameless sibling");
  assert.equal(face({ key: "guide", species: "S01", step: { key: "findPod", species: "S01" } }, false).text, "Find a Loika pod", "away, a findPod step reads its own words, not the aim");
  assert.deepEqual(face({ key: "readChild", name: "Dot", step: { key: "read", name: "Dot" } }), { text: "Read Dot's chapters", icons: "", plain: "Read the new mibi's chapters" });
  assert.equal(face({ key: "growUp", names: ["Dot", "Moss"], walks: 2, step: { key: "goOut" } }, false).plain, "The pair grows up in 2 hours");
  assert.equal(face({ key: "readChild", name: "Dot", step: { key: "goOut" } }, false).plain, "Read the new mibi's chapters");
  for (const goal of [{ key: "cross", names: ["Dot", "Moss"], step: { key: "cross" } }, { key: "firstPod", step: { key: "goOut" } }, { key: "pair", name: "Dot", species: "S01", step: { key: "grow", species: "S01" } }]) assert.equal(face(goal).plain, "", goal.key);
  assert.equal(face({ key: "firstMibi", step: { key: "short", icons: "◆ ⚡", from: "fieldAndBench" } }).text, "Go out and watch for more"); assert.equal(face({ key: "firstMibi", step: { key: "short", icons: "◆", from: "bench" } }).icons, "◆");
});

test("the goal sentence names no species before it is known: grow a pod (fresh game), grow the Loika pod once Loikas are known; no warning words for an unknown species", () => {
  const sv = sv0({ carried: [] }), st = world(); st.dock = { docked: false, at: T0 }; pod(st, "S01", 5, false); assert.deepEqual(st.knownIds, []);
  const g = S.goalKey(st, sv, settings); assert.equal(g.step.key, "grow"); assert.equal(g.step.species, null);
  const w = goalWords(g, false, frameSpec); assert.ok(JSON.stringify(w).includes("Grow a pod") && !/Loika/.test(JSON.stringify(w)), JSON.stringify(w));
  assert.equal(frameSpec.strings.goal.step.growAny, "Grow a pod"); assert.equal(frameSpec.strings.goal.step.grow, "Grow the {species} pod");
  st.knownIds.push("S01"); st.tray.length = 0; pod(st, "S01", 6, false); const g2 = S.goalKey(st, sv, settings); assert.equal(g2.step.species, "S01"); assert.ok(/Grow the Loika pod/.test(JSON.stringify(goalWords(g2, false, frameSpec))));
});

// ---- R4b: who is shown and who rests (the game designer's the R4b rest rules; vivarium.json rules.show) ----
import { shownOf, restersOf, nightOf, freshOf } from "../src/views/home-props.mjs";
const hhmm = (h, m = 0) => h * 3600 + m * 60;
// the worked case: eight in Roots, docked, nobody carried; m8 hatched at 10:00 the same day (fresh)
const EIGHT = (time, nowMs) => [["m1", "elder", 0, "S01"], ["m2", "elder", 2, "S01"], ["m3", "adult", 4, "S01"], ["m4", "adult", 6, "S01"], ["m5", "adult", 9, "S03"], ["m6", "adult", 10, "S01"], ["m7", "juvenile", 19, "S01"], ["m8", "juvenile", 20, "S01"]].map(([id, stage, born, species]) => {
  const r = { id, species, stage }, roomSince = id === "m8" ? nowMs - (time - hhmm(10)) * 1000 : null;
  return { id, stage, born, night: nightOf(r, time, RULES), fresh: freshOf(r, roomSince, nowMs, time, RULES), roomSince };
});
test("R4b shownOf: the worked case at 12:00 and at 21:00 (the R4b rest rules), exactly: the rest order is the group's night first, then elder, adult, juvenile, then born, then id; the fresh one is pinned", () => {
  const now = Date.UTC(2026, 9, 28, 12, 0) , rest = (t) => restersOf(EIGHT(t, now), {}, RULES), shown = (t) => Object.entries(shownOf(EIGHT(t, now), {}, RULES)).filter(([, v]) => v).map(([k]) => k);
  assert.deepEqual(rest(hhmm(12)), ["m5", "m1", "m2"], "12:00: m5's group is in its night, then the elders"); assert.deepEqual(shown(hhmm(12)), ["m3", "m4", "m6", "m7", "m8"]);
  assert.deepEqual(rest(hhmm(21)), ["m1", "m2", "m3"], "21:00: m8 is no longer fresh; the diurnal and early groups are in their night, m5's is in its day"); assert.deepEqual(shown(hhmm(21)), ["m4", "m6", "m7", "m8", "m5"].sort());
  assert.equal(shown(hhmm(12)).length, 5); assert.deepEqual(shownOf(EIGHT(hhmm(12), now).slice(0, 5), {}, RULES), { m1: true, m2: true, m3: true, m4: true, m5: true }, "five or fewer: all shown");
});
test("R4b shownOf: the focused mibi and ui.meet first, then the fresh newest roomSince first, inside the five (a hard cap); all fresh: the five newest", () => {
  const t = hhmm(12), now = Date.UTC(2026, 9, 28, 12, 0), mk = (since) => EIGHT(t, now).map((r) => { const rs = since[r.id] ?? null; return { ...r, roomSince: rs, fresh: rs != null && freshOf({ species: r.id === "m5" ? "S03" : "S01", stage: r.stage }, rs, now, t, RULES) }; });
  const shown = (here, ui) => Object.entries(shownOf(here, ui, RULES)).filter(([, v]) => v).map(([k]) => k).sort();
  const base = now - 5 * 60000; assert.deepEqual(shown(mk({ m6: base - 3, m7: base - 2, m8: base - 1 }), { focus: "m1", meet: "m2" }), ["m1", "m2", "m6", "m7", "m8"], "focus m1, meet m2, then m8, m7, m6 (newest first)");
  assert.deepEqual(shown(mk(Object.fromEntries(["m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8"].map((id, i) => [id, base + i]))), {}), ["m4", "m5", "m6", "m7", "m8"], "all fresh, no focus: the five newest roomSince");
  for (let k = 0; k < 8; k++) { const ids = ["m1", "m2", "m3", "m4", "m5", "m6", "m7", "m8"], s2 = shown(mk(Object.fromEntries(ids.map((id, i) => [id, base + i]))), { focus: ids[k], meet: ids[(k + 3) % 8] }); assert.equal(s2.length, 5, "never more than five"); assert.ok(s2.includes(ids[k]) && s2.includes(ids[(k + 3) % 8])); }
});
test("R4b freshOf: a mibi is fresh until the first settle of its group at least an hour after roomSince; no roomSince, no clock: not fresh", () => {
  const r = { species: "S01", stage: "adult" }, now = Date.UTC(2026, 9, 28, 21, 0), t = hhmm(21);
  assert.equal(freshOf(r, now - 3600e3 * 11, now, hhmm(21), RULES), false, "hatched at 10:00: the 20:00 settle is >= 1 h after, and it has passed");
  assert.equal(freshOf(r, now - 3600e3 * 2, now, hhmm(21), RULES), false, "hatched 19:00: the first settle an hour on is 20:00 (>= 20:00): passed at 21:00");
  assert.equal(freshOf(r, now - 3600e3 * 2.5 + 0, Date.UTC(2026, 9, 28, 19, 30), hhmm(19, 30), RULES), true, "hatched 17:00, now 19:30: still before 20:00");
  assert.equal(freshOf(r, null, now, t, RULES), false); assert.equal(freshOf(r, now - 1000, null, t, RULES), false);
});
test("the growing pod names its kind and the minutes; the Companion's line is only for what the Companion does (notes 9 and 10)", () => {
  const face = (goal, docked = true) => goalWords(goal, docked, frameSpec).text, bud = (o) => ({ key: "firstMibi", step: { key: "bud", ready: false, minutes: 6, species: "S01", cross: false, parents: [], ...o } });
  assert.equal(face(bud({})), "A Loika is growing · ready in 6 min"); assert.equal(face(bud({ minutes: 0 })), "A Loika is almost ready"); assert.equal(face(bud({ ready: true })), "A Loika is ready to hatch");
  assert.equal(face(bud({ cross: true, parents: ["fig", "pip"] })), "Fig and Pip's child · ready in 6 min");
  assert.equal(companionWords(bud({}), frameSpec), null, "a Station step gives the Companion no line");
  assert.deepEqual(companionWords({ key: "firstPod", step: { key: "goOut" } }, frameSpec), { text: "Find a first pod", icons: "" });
  assert.equal(companionWords({ key: "pair", name: "Dot", species: "S01", step: { key: "goOut" } }, frameSpec).text, "A mibi to pair with Dot");
  assert.equal(companionWords({ key: "guide", species: "S01", step: { key: "short", from: "bench", icons: "◆" } }, frameSpec), null, "short from the bench is the Station's");
  assert.equal(companionWords({ key: "guide", species: "S01", step: { key: "short", from: "field", icons: "⚡ ❀" } }, frameSpec).text, "Bring back Energy and Essence");
  assert.equal(companionWords({ key: "growUp", names: ["Dot", "Moss"], walks: 2, step: { key: "goOut" } }, frameSpec).text, "Dot grows up in 2 hours", "away, the aim");
});
test("the residents at home walk (a seed each); the carried set is never drawn (docked or away: not a resident, not a sleeper) and the bed is the nappers' alone: empty with nobody resting, a PH plate in every state; the seed is the mibi's, the same every time", () => {
  const sc = scenes(), d = idle(sc.docked.st, sc.docked.sv).props.regions;
  assert.equal(d.residents.length, 2, "four housed, two carried: two at home"); assert.ok(d.residents.every((r) => r.seed > 0)); assert.equal(d.bed.state, "empty"); assert.deepEqual(d.bed.sleepers, []); assert.ok(!("mark" in d.bed), "R4b: the bed has no Companion mark"); assert.match(d.bed.picture, /^room-roots-bed-day-192x56/);
  for (const m of sc.docked.sv.carried) assert.ok(!d.residents.some((r) => r.id === String(m)), "a carried mibi is not a resident");
  const a = idle(sc.away.st, sc.away.sv).props.regions; assert.equal(a.bed.state, "empty"); assert.deepEqual(a.bed.sleepers, []); assert.equal(a.residents.length, 2, "one of three carried");
  const n = idle(sc.empty.st, sc.empty.sv).props.regions; assert.equal(n.bed.state, "empty"); assert.deepEqual(n.residents, []);
  assert.deepEqual(idle(sc.docked.st, sc.docked.sv).props.regions.residents.map((r) => r.seed), d.residents.map((r) => r.seed));
});
test("the light picks the pictures: Idle's painting and the bed are the room's masters of that light (R3: Roots), each a placed master of its own size", () => {
  const sc = scenes(), ix = readIndex(path.join(specs, "../../assets/masters")).masters;
  for (const light of ["dawn", "day", "dusk", "night"]) {
    const i = idle(sc.docked.st, sc.docked.sv, { light }), ids = i.requests.filter((r) => r.kind === "slot"), bed = ids.find((r) => r.id.startsWith("room-roots-bed-")), viv = ids.find((r) => r.id.startsWith("room-roots-idle-"));
    assert.deepEqual([bed.id, bed.master], [`room-roots-bed-${light}-192x56`, `room-roots-bed-${light}-192x56`]); assert.deepEqual([viv.id, viv.master], [`room-roots-idle-${light}-1024x568`, `room-roots-idle-${light}-1024x568`]);
    for (const q of ids.filter((r) => r.id.startsWith("room-"))) assert.deepEqual([ix[q.id]?.w, ix[q.id]?.h], q.size, q.id + " is placed at its size");
    assert.ok(!ids.some((r) => /^(idle-vivarium|home-bed)/.test(r.id)), "the legacy ids are no longer referenced");
  }
});
