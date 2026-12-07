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
import { podsProps as podsPropsUnchecked } from "../src/views/pods-props.mjs";
import { railLayout } from "../src/reading-rail.mjs";
S.useNameList("en-short-1");
const podsProps = lineCased(podsPropsUnchecked, "pods");

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8"))).filter((f) => !f.species.draft));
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
const model = (st, over = {}, focus = null) => ({ st, settings, docked: true, crates: 0, now: 5000, ui: ui(over), focus });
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

test("her page (station-match-3 slice 1a): her own state, not the pod reading screen: name, origin, the tag, ONE stage picture with the chips on her body and the ring on the chapter in hand, the two hints, an empty rail", () => {
  const st = home(0); S.seedAdults(st, "S01", 5, 1, settings); const m = st.mibis[0], fr = frameOf("S01"); m.page = { looked: [], sights: {} }; const v = body(model(st, { view: "room", page: m.id, lane: 0 }, "rail")), R = v.props.regions;
  assert.equal(v.props.state, "page"); assert.deepEqual(Object.keys(R), ["page"], "only her page's region: no read, no chamber, no two frames");
  assert.equal(R.page.name, S.cap(m.name)); assert.ok(R.page.origin.startsWith(S.cap(S.spName(m)))); assert.equal(R.page.tag, spec.strings.read.board); assert.deepEqual(R.page.hints, { chapters: spec.strings.read.pageHintChapters, look: spec.strings.read.pageHintLook });
  assert.deepEqual(R.page.rail.cells.map((c) => c.id), fr.chapters.map((c) => c.id), "every chapter is a cell, the same size"); assert.deepEqual(R.page.rail.cells.map((c) => c.hand), fr.chapters.map((_, i) => i === 0), "the frame is on the chapter in hand");
  assert.deepEqual(R.page.rail.cells.map((c) => c.sub), fr.chapters.map((c) => (c.traits.every((t) => t.nature === "doing") ? spec.strings.read.railWatch : spec.strings.read.railToSee.replace("{n}", c.traits.length))), "nothing seen yet: 'N to see' for her body's chapters, 'watch her' for what she does");
  assert.equal(v.props.focus.targets.length, fr.chapters.length); assert.deepEqual(v.props.focus.targets.map((t) => t.id), fr.chapters.map((_, i) => "rail." + i), "a target a cell"); assert.equal(v.cur, "rail.0", "the ring is the chapter in hand");
  assert.equal(body(model(st, { view: "room", page: m.id, lane: 3 }, "rail")).cur, "rail.3");
  m.page.looked = [fr.chapters[0].id]; const seen = body(model(st, { view: "room", page: m.id, lane: 0 }, "rail.0")).props.regions.page.rail.cells[0]; assert.equal(seen.sub, spec.strings.read.railSeen.replace("{n}", fr.chapters[0].traits.length), "a chapter looked at says how many are seen"); m.page.looked = [];
  assert.ok(R.page.origin === S.cap(S.spName(m)) || R.page.origin.includes("· from the"), "her kind, and where she is from when her record has it"); const was = m.from; m.from = { n: 0, g: "rock", how: "" }; assert.equal(body(model(st, { view: "room", page: m.id, lane: 0 }, "rail.0")).props.regions.page.origin, S.cap(S.spName(m)) + " · from the rock field", "the place of her record"); m.from = was;
  const stage = v.requests.filter((r) => r.kind === "pagestage"); assert.equal(stage.length, 1, "the stage is one picture"); assert.equal(stage[0].id, R.page.stage); assert.deepEqual(stage[0].size, spec.regions.page.rect.slice(2));
  assert.equal(stage[0].hand, fr.chapters[0].id); const ring = stage[0].spots.filter((s) => s.ring); assert.equal(ring.length, 1, "the ring stands on the chapter in hand only"); assert.equal(ring[0].chapter, fr.chapters[0].id); assert.equal(ring[0].ring.split(",").length, fr.chapters[0].traits.length, "a petal a trait");
  assert.equal(v.requests.filter((r) => r.kind === "readchamber").length, 0, "no chamber picture on her page");
  const v2 = body(model(st, { view: "room", page: m.id, lane: 3 }, "rail")); assert.notEqual(v2.props.regions.page.stage, R.page.stage, "the picture is another when the chapter in hand is another");
  assert.deepEqual(body(model(st, { view: "room", page: m.id, lane: 0 }, "rail")).props.regions.page, R.page, "the same state gives the same props");
});
test("the rail's layout floors (UI/UX 2026-10-30): B and x0 at the small size, x0 at the large, so every species' rail fits its picture", () => {
  const frames = SPECIES.map((id) => [id, frameOf(id)]);
  for (const [id, fr] of frames) {
    const counts = fr.chapters.map((c) => c.traits.length), n = counts.reduce((a, b) => a + b, 0), L = counts.length, G = n < 16 ? 12 : 4;
    const s = railLayout(counts, true), B = Math.max(4, Math.min(16, Math.floor((272 - G * (L - 1) - 2 * (n - L)) / n))), total = counts.reduce((a, c) => a + c * B + 2 * (c - 1), 0) + G * (L - 1);
    assert.equal(s.B, B, id + ": B is floored"); assert.equal(s.x0, Math.floor((272 - total) / 2), id + ": x0 is floored"); assert.ok(s.x0 >= 0 && s.x1 <= 272, `${id}: the small rail runs ${s.x0} to ${s.x1} in the 272 px picture`);
    const g = railLayout(counts), gt = counts.reduce((a, c) => a + c * g.B + 3 * (c - 1), 0) + g.G * (L - 1);
    assert.equal(g.x0, Math.floor(304 - gt / 2), id + ": the large rail's x0 is floored"); assert.ok(g.x0 >= 40 && g.x1 <= 566, `${id}: the large rail runs ${g.x0} to ${g.x1} in its picture (40 to 566)`);
  }
  const by = Object.fromEntries(frames.map(([, fr]) => [fr.species.name, railLayout(fr.chapters.map((c) => c.traits.length), true)]));
  assert.deepEqual([by.Igara.x0, by.Igara.x1, by.Lehten.x1 - by.Lehten.x0], [0, 272, 262], "the widest, Igara, is exactly 272; Lehten is 262");
});
