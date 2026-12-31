// The Library's Level 1 as props (library.json l1): the view the face takes, views/library-props.mjs, in Node. Plain JSON that names what and never where: it validates against library.props.json in every scene, holds no
// rectangle, lists every species in species order with its state, targets the met and found cells only, keeps the ring on ui.lib.l1, marks the wish and the looks new this visit, and says the line from the spec's strings.
//   node --test prototypes/station/tests/
import { lineCased } from "./fixtures/line-case.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameIds, frameOf } from "../src/genome.mjs";
import { currentLooks } from "../../species/framework/describe.mjs";
import * as S from "../src/state.mjs";
import * as Lib from "../src/library.mjs";
import { CLIFF_KINDS } from "../../../src/data/home-kinds.mjs";
import { LIFE_BIOME_KINDS_V3, LIFE_KINDS_PER_BIOME } from "../../../src/land/life-k.mjs";
import { BIOME_FELLS } from "../../../src/land/biome.mjs";
import { libraryBuild as libraryBuildUnchecked, subjectOf, LAND_KIND_IDS } from "../src/views/library-props.mjs";
import { speciesBuild } from "../src/views/library-kind.mjs";
import { species as speciesIntents } from "../src/intents/library.mjs";
import { kindCardOf } from "../src/trait-crops.mjs";
const libraryBuild = lineCased(libraryBuildUnchecked, "library");   // every body it builds goes through assertLineCase (report mode)

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
const FRAMES = readdirSync(framesDir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(framesDir, f), "utf8")));
setFrames(FRAMES);
const J = (f) => JSON.parse(readFileSync(path.join(specs, f), "utf8")), spec = J("library.json"), frameSpec = J("frame.json"), schema = J("library.props.json"), L = spec.l1, podsSpec = J("pods.json"), schema2 = J("library-species.props.json");
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8"));
const T0 = 1_000_000, settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 2, sealedOpen: true };

function validate(v, sc, at = "$", out = []) {
  if (sc.$ref) return validate(v, schema.$defs[sc.$ref], at, out);
  if ("const" in sc && v !== sc.const) out.push(`${at}: ${JSON.stringify(v)} is not ${JSON.stringify(sc.const)}`);
  if (sc.enum && !sc.enum.includes(v)) { out.push(`${at}: ${JSON.stringify(v)} is not one of ${JSON.stringify(sc.enum)}`); return out; }
  if (sc.type) {
    const ts = [].concat(sc.type), ty = v === null ? "null" : Array.isArray(v) ? "array" : Number.isInteger(v) ? "integer" : typeof v;
    if (!ts.includes(ty) && !(ty === "integer" && ts.includes("number"))) { out.push(`${at}: a ${ty}, wanted ${ts.join(" or ")}`); return out; }
  }
  if (typeof v === "string" && sc.pattern && !new RegExp(sc.pattern).test(v)) out.push(`${at}: ${JSON.stringify(v)} does not match ${sc.pattern}`);
  if (Array.isArray(v) && sc.maxItems !== undefined && v.length > sc.maxItems) out.push(`${at}: more than ${sc.maxItems}`);
  if (Array.isArray(v) && sc.minItems !== undefined && v.length < sc.minItems) out.push(`${at}: fewer than ${sc.minItems}`);
  if (Array.isArray(v) && sc.items) v.forEach((x, i) => validate(x, sc.items, `${at}[${i}]`, out));
  if (v && typeof v === "object" && !Array.isArray(v)) {
    for (const k of sc.required ?? []) if (!(k in v)) out.push(`${at}: ${k} is required`);
    for (const [k, x] of Object.entries(v)) { const p = sc.properties?.[k]; if (p) validate(x, p, `${at}.${k}`, out); else if (sc.additionalProperties === false) out.push(`${at}: ${k} is not a prop`); }
  }
  return out;
}
const world = () => { const st = S.freshSt("w1", 3, T0); S.normalize(st); st.firstMibi = false; return st; };
const build = (st, ui = { l1: null }) => libraryBuild({ st, settings, ui }, spec, frameSpec);
const cellOf = (b, id) => b.props.regions.cells.find((c) => c.id === id);
const findLooks = (st, id, n) => { let left = n; for (const ch of frameOf(id).chapters) for (const t of ch.traits) for (const l of currentLooks(frameOf(id), t)) { if (left <= 0) return; if (S.guideLooks(st, id, t.id).includes(l)) continue; S.guideAdd(st, id, t.id, [l]); left--; } };

test("a fresh world: twenty unmet cells in species order, no target and no ring, no ✓, the subject says no species is seen yet; the readout", () => {
  const st = world(), b = build(st);
  assert.deepEqual(validate(b.props, schema), [], "validates"); assert.equal(b.props.state, "all");
  assert.deepEqual(b.props.regions.cells.map((c) => c.id), frameIds(), "every species of the catalogue, in species order");
  for (const c of b.props.regions.cells) assert.deepEqual([c.status, c.name, c.picture, c.mark, c.face, c.wish, c.glint], ["unmet", "", "", "", "", false, false], c.id + " shows nothing of the species");
  assert.deepEqual(b.props.focus, { cur: "", targets: [] }, "no target: the pad skips every cell, and there is no ring");
  assert.deepEqual(b.line, { ok: null, subject: L.strings.subjects.none, back: L.strings.back, need: null });
  assert.deepEqual(b.top, { readout: { text: "All species", mark: null } });
  assert.deepEqual(b.props.regions.stage.picture, [L.stage.master]); assert.ok(b.requests.some((r) => r.id === L.stage.master && r.kind === "slot"), "the ground master");
  for (const id of [L.cell.seed.slice, L.cell.wish.slice, L.cell.glint.slice]) assert.ok(b.requests.some((r) => r.id === id), id);
  assert.equal(new Set(b.requests.map((r) => r.id)).size, b.requests.length, "one request an id");
});

test("found, met and unmet cells: the picture, the mark and the name by state; met and found cells are the targets; the ring on ui.lib.l1, else the first; ✓ Open {species}; no rectangle", () => {
  const st = world(); st.knownIds = ["S02", "S03"]; st.metIds = ["S01", "S04"]; findLooks(st, "S02", 3);
  const b = build(st, { l1: "S03" });
  assert.deepEqual(validate(b.props, schema), [], "validates");
  for (const id of ["S02", "S03"]) { const c = cellOf(b, id); assert.equal(c.status, "found"); assert.equal(c.name, frameOf(id).species.name); assert.match(c.picture, new RegExp(`^library-cell-${id}-[0-9a-f]{8}$`)); assert.equal(c.mark, `species-mark-${id}-10`); }
  for (const id of ["S01", "S04"]) { const c = cellOf(b, id); assert.equal(c.status, "met"); assert.match(c.picture, new RegExp(`^library-cell-${id}-`)); assert.equal(c.mark, `species-mark-${id}-10`); }
  assert.deepEqual([cellOf(b, "S05").status, cellOf(b, "S05").picture], ["unmet", ""]);
  assert.deepEqual(b.props.focus.targets.filter((t) => t.enabled).map((t) => t.id), ["cell.S01", "cell.S02", "cell.S03", "cell.S04"], "met and found are the enabled targets, in species order");
  assert.equal(b.props.focus.cur, "cell.S03"); assert.equal(b.line.ok, `Open ${frameOf("S03").species.name}`); assert.equal(b.line.back, "Vivarium");
  assert.equal(build(st, { l1: "S04" }).line.ok, `Open ${frameOf("S04").species.name}`, "a met cell opens too");
  assert.equal(build(st, { l1: "S99" }).props.focus.cur, "cell.S01", "a species that is not a target: the first target");
  assert.equal(build(st, { l1: null }).props.focus.cur, "cell.S01");
  const reqOf = (id) => b.requests.find((r) => r.id === cellOf(b, id).picture);
  assert.deepEqual([reqOf("S02").kind, reqOf("S02").status, reqOf("S02").ground, reqOf("S02").size], ["librarycell", "found", "libPanel", [116, 114]]);
  assert.deepEqual([reqOf("S01").status, reqOf("S01").ground, reqOf("S01").found], ["met", "libQuiet", {}]);
  assert.notEqual(cellOf(b, "S02").picture, cellOf(build((() => { const s2 = world(); s2.knownIds = ["S02"]; return s2; })()), "S02").picture, "another set of found looks is another picture");
  assert.ok(!/"(rect|x|y|w|h|colour|color|at)":/.test(JSON.stringify(b.props)), "names no rectangle and no colour"); assert.ok(JSON.stringify(b.props).length < 8 * 1024, "props " + JSON.stringify(b.props).length);
});

test("the subject: a new look, two to six spelled, seven or more drop the count, none empty; no digits", () => {
  const Sg = L.strings, want = ["", "a new look", "two new looks", "three new looks", "four new looks", "five new looks", "six new looks", "new looks", "new looks"];
  want.forEach((w, n) => assert.equal(subjectOf(Sg, n, true), w, n + " new looks"));
  assert.equal(subjectOf(Sg, 3, false), "no species seen yet");
  for (const w of want) { assert.ok(!/\d/.test(w)); assert.ok(w.split(" ").filter(Boolean).length <= 6); }
});

test("new this visit: a found species with looks found since the seen record glints, and the subject counts them across species; a met one never glints", () => {
  const st = world(); st.knownIds = ["S02", "S03"]; st.metIds = ["S04"]; findLooks(st, "S02", 4); findLooks(st, "S03", 2); st.libSeen = S.libSnapshot(st);
  let b = build(st); assert.ok(b.props.regions.cells.every((c) => !c.glint)); assert.equal(b.line.subject, "", "three lit, none new, the ring on a lit cell: no subject, the goal keeps the foot");
  findLooks(st, "S02", 2); b = build(st); assert.deepEqual(b.props.regions.cells.filter((c) => c.glint).map((c) => c.id), ["S02"]); assert.equal(b.line.subject, "two new looks");
  findLooks(st, "S03", 1); b = build(st); assert.deepEqual(b.props.regions.cells.filter((c) => c.glint).map((c) => c.id), ["S02", "S03"]); assert.equal(b.line.subject, "three new looks");
  assert.equal(cellOf(b, "S04").glint, false);
});

test("the line of the lands beyond: with the ring on a dark cell, from three lit while a land kind is dark; elsewhere the goal keeps the foot", () => {
  const ids = frameIds(), landKinds = [...LAND_KIND_IDS], dark = ids.find((id) => !landKinds.includes(id));
  const buildWith = (known, met, ring) => {
    const st = world(); st.knownIds = known; st.metIds = met;
    return build(st, ring ? { l1: ring } : {});
  };
  assert.equal(landKinds.length, 5, "counted from the kind lists of the lands beyond the Meadows, not the tiles");
  assert.ok(landKinds.every((id) => ids.includes(id)), "every kind of the lands has its code");
  const fells = LIFE_BIOME_KINDS_V3.slice(BIOME_FELLS * LIFE_KINDS_PER_BIOME, (BIOME_FELLS + 1) * LIFE_KINDS_PER_BIOME);
  assert.deepEqual([...CLIFF_KINDS], [...fells], "the Cliffs' row is the land's own fells row");
  assert.equal(buildWith(["S02", "S03"], [], "S10").props.focus.targets.length, 2, "two lit: the ring rests on the lit cells only");
  const three = buildWith(["S02", "S03"], ["S04"], "");
  assert.equal(three.props.focus.targets.length, ids.length, "three lit: the ring may rest on a dark cell");
  assert.equal(three.line.subject, "", "on a lit cell: no line, the goal keeps the middle");
  const onDark = buildWith(["S02", "S03"], ["S04"], "S10");
  const beyondLine = "Other kinds live beyond the Meadows";
  assert.deepEqual([onDark.props.focus.cur, onDark.line.ok, onDark.line.subject], ["cell.S10", null, beyondLine]);
  const darkCells = onDark.props.regions.cells.filter((cell) => cell.status === "unmet");
  const bare = ids.slice(3).map(() => ["", "", ""]);
  assert.deepEqual(darkCells.map((cell) => [cell.name, cell.picture, cell.face]), bare, "no kind named or pictured");
  assert.equal(onDark.props.focus.targets.find((target) => target.id === "cell.S10").enabled, false);
  const allLands = buildWith(landKinds, [], dark);
  assert.equal(allLands.props.focus.targets.length, landKinds.length, "every land kind lit: the ring is back on the lit cells");
  assert.equal(allLands.line.subject, "");
});

test("the wish's species carries the wish mark; a face chip names the species' face, faded once that mibi is released", () => {
  const st = world(); S.seedAdults(st, "S01", 4, 2, settings); const [a] = st.mibis;
  let b = build(st); assert.equal(cellOf(b, "S01").status, "found"); assert.deepEqual([cellOf(b, "S01").wish, cellOf(b, "S01").face], [false, ""]);
  const tr = Object.keys(st.guide.S01)[0]; assert.ok(Lib.wishPin(st, "S01", tr, st.guide.S01[tr][0], settings).ok); b = build(st); assert.equal(cellOf(b, "S01").wish, true);
  a.portrait = { state: "delivered" }; assert.ok(Lib.makeFace(st, a).ok); b = build(st);
  assert.equal(cellOf(b, "S01").face, `face:${a.id}:18`); const fr = b.requests.find((r) => r.id === `face:${a.id}:18`); assert.deepEqual([fr.kind, fr.size, fr.faded, fr.species], ["face", [18, 18], false, "S01"]);
  a.released = true; b = build(st); assert.equal(cellOf(b, "S01").face, `face:${a.id}:18:faded`); assert.equal(b.requests.find((r) => r.id === `face:${a.id}:18:faded`).faded, true);
  assert.deepEqual(validate(b.props, schema), []);
});

test("another catalogue size is refused: it comes back to UI/UX", () => {
  setFrames(FRAMES.slice(0, 15));
  try { assert.throws(() => build(world()), /another size comes back to UI\/UX/); } finally { setFrames(FRAMES); }
});

// ---- Level 2: the page of one kind (library.json l2; views/library-kind.mjs) ----
const validate2 = (props) => { const own = schema.$defs; schema.$defs = schema2.$defs; try { return validate(props, schema2); } finally { schema.$defs = own; } };
const kindPage = (st, ui) => speciesBuild({ st, sv: {}, settings, ui: { species: "S01", state: "board", open: null, cur: null, l2: {}, ...ui }, metrics }, spec, frameSpec, podsSpec);
const kindWorld = () => { const st = world(); S.seedAdults(st, "S01", 4, 3, settings); return st; };
const pictureOf = (b) => b.requests.find((r) => r.kind === "pageboard" || r.kind === "pagescale");

test("Level 2's board: every trait of the kind a row in its shape, by chapter; the kind and its people on the right; the pins' place empty; validates; the ring on the first row, ✓ Open {Trait}", () => {
  const st = kindWorld(), b = kindPage(st, {}), fr = frameOf("S01"), page = b.props.regions.page, pic = pictureOf(b);
  assert.deepEqual(validate2(b.props), [], "validates"); assert.equal(b.props.state, "board");
  const traits = fr.chapters.filter((c) => !c.sealed).flatMap((c) => c.traits);
  assert.deepEqual(page.targets.filter((t) => t.group === "row").map((t) => t.id).sort(), traits.map((t) => `row.${t.id}`).sort(), "a row for every trait");
  assert.equal(pic.kind, "pageboard"); assert.equal(pic.page, true, "Level 2's page supersedes the older"); assert.deepEqual(pic.size, spec.l2.page.rect.slice(2));
  assert.equal(pic.groups.length, fr.chapters.filter((c) => !c.sealed).length, "a head for every chapter"); assert.equal(pic.pins.length, 4, "the pins' empty place, named by the face's words");
  assert.ok(page.texts.some((t) => t.text === podsSpec.strings.goal.head), "the place is named by the goal feature"); assert.equal(pic.kin.length, 3, "your mibis are small faces");
  assert.equal(b.props.focus.cur, `row.${traits[0].id}`); assert.equal(b.line.ok, `Open ${traits[0].name}`); assert.equal(b.line.back, "Library"); assert.deepEqual(pic.ring, page.targets.find((t) => t.id === b.props.focus.cur).rect, "the ring is on the focused row");
  assert.ok(!/sheet|glint|wish|sitting/i.test(JSON.stringify(b.props)), "the sheet, its glints and the wish shelf are gone");
});

test("Level 2's rows: a set's found looks are filled and the others outlines; a scale carries a dot for each of yours; a met-only kind gets the same page", () => {
  const st = kindWorld(), pic = pictureOf(kindPage(st, {})), rows = pic.groups.flatMap((g) => g.rows), sets = rows.filter((r) => r.set), scales = rows.filter((r) => r.scale);
  assert.ok(sets.length && scales.length); assert.ok(sets.every((r) => r.set.found.length > 0 && r.set.found.length <= r.set.n)); assert.ok(scales.some((r) => r.scale.others.length === 3), "a dot for each of yours");
  const met = world(); met.metIds = ["S02"]; const b = kindPage(met, { species: "S02" }); assert.deepEqual(validate2(b.props), []); assert.ok(b.props.regions.page.targets.some((t) => t.group === "row"), "a met-only kind's rows are targets");
  assert.ok(b.line.ok, "✓ on a met-only kind"); assert.equal(pictureOf(b).kin.length, 0);
});

test("Level 2's family faces are targets; ✓ on one is See the family; the pad's graph is in the spec", () => {
  const st = kindWorld(), b = kindPage(st, {}), faces = b.props.regions.page.targets.filter((t) => t.group === "face");
  assert.equal(faces.length, 3); const on = kindPage(st, { cur: faces[0].id }); assert.equal(on.line.ok, spec.l2.strings.family); assert.equal(on.props.focus.cur, faces[0].id);
  for (const g of ["board", "open"]) assert.ok(spec.l2.focus[g], g);
});

test("an opened chapter: Markings is six cards cut at one box of the flank (spotted mirrored into it), found ones solid and the others dashed; ◀▶ the traits, ▲▼ the chapters, ← back to the board", () => {
  const st = kindWorld(), open = { chapter: "coat", trait: "markings" }, b = kindPage(st, { state: "open", open }), pic = pictureOf(b);
  assert.deepEqual(validate2(b.props), []); assert.equal(pic.kind, "pagescale"); assert.equal(b.props.focus.cur, "open"); assert.equal(b.line.back, frameOf("S01").species.name);
  assert.equal(pic.set.cards.length, 6); assert.ok(pic.set.cards.every((c) => c.master && c.window.join() === "25,90,135,135"), "one window for all six"); assert.deepEqual(pic.set.cards.filter((c) => c.flip).length, 1);
  assert.ok(pic.set.cards.every((c) => c.rim === "solid" || c.rim === "dash")); assert.ok(pic.chips.some((c) => c.on) && pic.chips.length >= 3);
  assert.equal(kindCardOf("S01", "markings", "spotted").flip, true); assert.equal(kindCardOf("S01", "markings", "plain").flip, false);
  const h = { ui: { lib: { species: "S01", state: "open", open, cur: "open", l2: { S01: "row.markings" } } }, st, goto() {} }, L2 = h.ui.lib;
  speciesIntents.intent(h, "open", "step:left"); assert.deepEqual(L2.open, { chapter: "coat", trait: "body-value" });
  speciesIntents.intent(h, "open", "step:down"); assert.equal(L2.open.chapter, frameOf("S01").chapters[1].id, "the next chapter");
  speciesIntents.intent(h, "open", "back"); assert.equal(L2.state, "board"); assert.equal(L2.cur, "row.markings", "the ring is back on the row");
});

test("the Library's page for a kind on a set chapter: A before a consonant kind, An before a vowel kind, nothing unfilled", () => {
  for (const [id, art] of [["S01", "A"], ["S02", "An"]]) {
    const st = world(); S.seedAdults(st, id, 4, 3, settings); const fr = frameOf(id), lines = [];
    for (const ch of fr.chapters.filter((c) => !c.sealed)) for (const t of ch.traits) {
      const ui = { species: id, state: "open", open: { chapter: ch.id, trait: t.id }, cur: null, l2: {} };
      const b = speciesBuild({ st, sv: {}, settings, ui, metrics }, spec, frameSpec, podsSpec);
      lines.push(...b.props.regions.page.texts.map((x) => x.text).filter((x) => x.includes("exactly one")));
    }
    assert.ok(lines.length > 0, id + " has a set trait");
    for (const l of lines) {
      assert.ok(l.includes(" " + art + " " + fr.species.name + " has exactly one"), l);
      assert.ok(!/\{[^{}]+\}/.test(l), "unfilled: " + l);
    }
  }
});
test("an opened scale: the three ends, the bar with your mibis where each stands; ✓ on a row opens it", () => {
  const st = kindWorld(), b = kindPage(st, { state: "open", open: { chapter: "shape", trait: "signature-size" } }), pic = pictureOf(b);
  assert.deepEqual(validate2(b.props), []); assert.equal(pic.sc.ends.length, 3); assert.ok(pic.sc.bar); assert.ok(pic.sc.pins.length >= 1 && pic.sc.pins.every((p) => p.face && !p.her), "no her");
  const h = { ui: { lib: { species: "S01", state: "board", open: null, cur: "row.markings", l2: {} } }, st, goto() {} };
  speciesIntents.intent(h, "row.markings", "confirm"); assert.deepEqual([h.ui.lib.state, h.ui.lib.open.chapter, h.ui.lib.open.trait, h.ui.lib.cur], ["open", "coat", "markings", "open"]);
});
