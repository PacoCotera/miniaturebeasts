// Station step 8-3: the pairing screen (picture 6) as props and intents: the stage picture, the words from the model, ◀ ▶ pick, ✓ Pair them puts a pod on the shelf and goes to the nursery. Fixture: the rounds' draw (0.35 per copy).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as P from "../src/pairing.mjs";
import { podsBuild } from "../src/views/pods-props.mjs";
import { partnersOf } from "../src/views/pairing-props.mjs";
import { pairIntent, openPair } from "../src/intents/pairing.mjs";
import { rng } from "../../species/framework/draws.mjs";
import { aimOf } from "../src/pairing-model.mjs";
import { measureRole } from "../../ui/specs/measure.mjs";

const here = import.meta.dirname, fdir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8"))));
const pods = JSON.parse(readFileSync(path.join(specs, "pods.json"), "utf8"));
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 3 };
const sv = { v: 8, seed: 7, wid: "w1", turn: 4, bay: [], mibis: [], trips: [], carried: [], carrySeen: 0, carryRefused: [], tier: 1, shield: 3 };

function world(seed) {
  for (let s = 0; s < 200; s++) {
    const st = S.freshSt("w1", 3, 1000); S.normalize(st); st.e = 99; st.s = 99; st.firstMibi = false;
    const r = S.seedAdults(st, "S01", seed + s, 6, settings); if (!r.ok) continue;
    const g = rng(`ps:${seed}:${s}`);
    for (const m of r.mibis) m.genome.loci[P.MARKING] = [g() < 0.35 ? "on" : "off", g() < 0.35 ? "on" : "off"];
    if (aimOf(st, "S01")) { for (const a of r.mibis) { const ps = partnersOf(st, sv, a, settings); if (ps.length) return { st, a, ps }; } }
  }
  throw new Error("no household");
}
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8"));
const frameSpec = JSON.parse(readFileSync(path.join(specs, "frame.json"), "utf8"));
const model = (st, ui) => ({ st, sv, settings, ui, now: 5_000_000, metrics, frameSpec });
const fake = (st, ui) => { const said = []; const h = { st, sv, settings, ui, specs: { pods }, now: () => 5_000_000, say: (t) => said.push(t), goto: (s) => { ui.screen = s; }, save() {} }; return { h, said }; };

test("the pair view: one stage picture and the words over it; the second pick shows chances, the kin line and Pair them", () => {
  const { st, a, ps } = world(31), ui = { view: "pair", pair: { aId: a.id, bId: null } };
  const one = podsBuild(model(st, ui), pods);
  assert.equal(one.mode, "page"); assert.ok(one.page.stage); assert.ok(one.requests.some((r) => r.kind === "pairing"));
  assert.equal(one.line.ok, null, "no ✓ before the second pick"); assert.ok(one.page.scale.texts.some((t) => t.text === "Pair them" && t.role === pods.regions.page.pair.title.role));
  ui.pair.bId = ps[0];
  const two = podsBuild(model(st, ui), pods), t2 = two.page.scale.texts.map((t) => t.text);
  assert.equal(two.line.ok, "Pair them"); assert.equal(two.page.wide, true); assert.ok(t2.some((t) => t.includes("both aims together")));
  assert.ok(t2.some((t) => /No kin in common|vigour/.test(t))); assert.ok(t2.some((t) => /Its pod grows in/.test(t)));
  assert.ok(t2.some((t) => /^marking \d of 2$/.test(t)) && t2.some((t) => /^eyes \d of 2$/.test(t)), "the copies on the faces");
  assert.equal(two.pairing.readout.chances.length, 2);
  const at = (re) => two.page.scale.texts.findIndex((t) => re.test(t.text)), both = at(/both aims together/), each = at(/^the .* marking: /);
  assert.ok(both >= 0 && each >= 0 && both < each, "the both-together chance comes first (lead 13:38)");
});

test("round 2: standing picks and young, the tint and shade bars with the parents' marks, marking cards, the aim in the looks' own words", () => {
  const { st, a, ps } = world(31), ui = { view: "pair", pair: { aId: a.id, bId: ps[0] } };
  const v = podsBuild(model(st, ui), pods), req = v.requests.find((r) => r.kind === "pairing"), t = v.page.scale.texts.map((x) => x.text);
  assert.equal(req.stands.length, 6, "two parents and four young, each a stand");
  assert.equal(req.names.length, 1, "only the other parent's name is in a target");
  for (const n of req.names) { const base = v.page.scale.texts.find((x) => x.role === pods.regions.page.pair.name.role && x.base > n[1] && x.base < n[1] + n[3]); assert.ok(base, "a name sits inside its pill"); }
  assert.ok(req.bars.length >= 1 && req.bars.every((b) => b.marks.length === 2 && b.range[0] <= b.range[1]), "a bar a blend, the parents' two marks");
  assert.ok(v.pairing.readout.markings.length >= 1);
  assert.ok(!t.some((x) => /step \d of \d|the on marking/.test(x)), "no raw words: " + t.join(" | "));
  assert.ok(t.some((x) => /^the \w+ marking$/.test(x)) && t.some((x) => /^eyes: .+/.test(x)), "the marking's name and the eyes' word");
});

test("the pairing screen names its price in the top bar's signs, from crossCost, with the pod's time on the same line", () => {
  const { st, a, ps } = world(41), Z = pods.regions.page.pair, ui = { view: "pair", pair: { aId: a.id, bId: ps[0] } };
  const c = S.crossCost(settings), at = (m) => podsBuild(m, pods).page.scale.texts.find((t) => t.x === Z.kinLine.x && t.base === Z.kinLine.baseline);
  const line = () => at(model(st, ui));
  assert.equal(line().text, `❀ ${c.s} · ${podsBuild(model(st, ui), pods).pairing.readout.pod}`, "the price, then how long");
  assert.ok(!/⚡/.test(line().text), "no Energy in the price")
  const free = { ...model(st, ui), settings: { ...settings, economy: "free" } }, t = at(free);
  assert.ok(/^Its pod grows/.test(t.text), "a free pairing names no price: " + t.text);
  st.e = 0;
  assert.ok(!/Needs/.test(line().text), "no Energy held: a pairing needs none");
  st.e = 9;
  st.s = c.s - 1;
  assert.equal(line().text, "Needs 1 Essence · you have 0", "short: the line says so before the press")
});

test("item 6: a refused Pair them reads on the screen's line, with no plate and nothing spent (short of Essence)", () => {
  const { st, a, ps } = world(41), ui = { pods: { focus: { set() {} } }, hab: { id: null }, screen: "habitat" }, { h, said } = fake(st, ui);
  openPair(h, a); st.s = 0; const was = [st.e, st.d, st.s, st.tray.length];
  const before = podsBuild(model(st, ui.pods), pods).line; assert.equal(before.ok, "Pair them"); assert.ok(!before.need, "no reason before the press");
  pairIntent(h, "rail.0", "confirm");
  assert.deepEqual([st.e, st.d, st.s, st.tray.length], was, "nothing spent, no pod"); assert.equal(said.length, 0, "no message plate over a page screen"); assert.equal(ui.pods.view, "pair");
  const shown = podsBuild(model(st, ui.pods), pods).page.scale.texts.map((t) => t.text);
  const says = shown.filter((t) => /Needs|Pair/.test(t)).join(" | ");
  assert.ok(shown.includes("Needs 1 Essence · you have 0") && !shown.some((t) => /⚡/.test(t)), "the page says why on the takes line: " + says)
  assert.ok(shown.includes("Pair them"), "the word stays where it was");
  const after = podsBuild(model(st, ui.pods), pods).line; assert.match(after.need, /\S/, "the reason is on the line"); pairIntent(h, "rail.0", "step:right"); assert.ok(!podsBuild(model(st, ui.pods), pods).line.need, "a new pick clears it"); console.log("refusal line: " + after.need);
});

test("item 4 (ui-pair-rest-1): a resting pair says so in the foot's middle, not on the picture; the copies plate stays two lines", () => {
  const { st, a, ps } = world(31), ui = { view: "pair", pair: { aId: a.id, bId: ps[0] } }, Z = pods.regions.page.pair, b = S.mibiById(st, ps[0]);
  a.rests = true;
  const v = podsBuild(model(st, ui), pods), req = v.requests.find((r) => r.kind === "pairing"), t = v.page.scale.texts;
  assert.ok(!t.some((x) => /rests until/i.test(x.text)), "no rest text on the page picture");
  assert.equal(v.line.subject, a.name + " rests until the next pairing time", "the foot's middle says it");
  const kin = Z.kinLine, last = t.filter((row) => row.x === kin.x && row.base > kin.baseline - 2 * kin.pitch).map((row) => row.text).join(" ");
  assert.equal(last, "The next pairing time is 2 expeditions away. An expedition counts when you walk 3 places or more.", "right column, wrapped");
  assert.ok(!t.some((x) => /^After this, both rest/.test(x.text)), "the line before pairing is not said while they rest");
  a.rests = false; const before = podsBuild(model(st, ui), pods).page.scale.texts.map((row) => row.text);
  assert.ok(before.includes("After this, both rest until the next pairing time."), "before they pair");
  const head = t.find((x) => x.text.startsWith("Young they could have")), plate = Math.max(...req.plates.map((p) => p[1] + p[3]));
  assert.ok(req.plates.every((p) => p[3] === Z.copies.plate.h), "the copies plate is two lines"); assert.ok(head.base - 10 - plate >= 4, `the plate ends ${head.base - 10 - plate} lp above the young line`);
});

test("while the pair rests, ✓ makes no pod and sets no refusal, and ↓ leaves the two-pods choice unset", () => {
  const { st, a, ps } = world(31), ui = { pods: { focus: { set() {} } }, hab: { id: null }, screen: "habitat" }, { h } = fake(st, ui);
  openPair(h, a); a.rests = true; const e0 = st.e;
  pairIntent(h, "rail.0", "confirm");
  assert.equal(st.tray.length, 0, "no pod"); assert.equal(st.e, e0, "nothing spent"); assert.equal(ui.pods.view, "pair"); assert.equal(ui.pods.pair.refused, undefined, "no refusal set");
  pairIntent(h, "rail.0", "step:down"); assert.equal(ui.pods.pair.two, undefined, "two pods stays unset");
});

test("her page's line under her name does not carry the line's copies (they stay on the pairing screen's parent chips)", () => {
  const { st, a } = world(31), v = podsBuild(model(st, { page: a.id }), pods);
  const kind = S.cap(S.spName(a)); assert.ok([kind, kind + (S.PLACE_AT[a.from?.g] ? ` · found ${S.PLACE_AT[a.from.g]}` : "")].includes(v.page.origin), "the whole line, or the kind alone");
  assert.doesNotMatch(v.page.origin, /\d of 2/);
});

test("a pick with no one to pair with says so on the page (not 'No pods yet')", () => {
  const { st, a } = world(31), alone = { ...st, mibis: st.mibis.filter((m) => m.id === a.id) };
  const v = podsBuild(model(alone, { view: "pair", pair: { aId: a.id, bId: null } }), pods), t = v.page.scale.texts.map((x) => x.text);
  assert.ok(t.includes("No partner at home yet."), t.join(" | ")); assert.equal(v.line.need, "No partner at home yet.");
});

test("◀ ▶ pick the second mibi; ✓ Pair them makes a pod on the shelf and opens the nursery; ← goes to the mibi", () => {
  const { st, a, ps } = world(41), ui = { pods: { focus: { set() {} } }, hab: { id: null }, screen: "habitat" }, { h, said } = fake(st, ui);
  openPair(h, a); assert.equal(ui.pods.view, "pair"); assert.equal(ui.pods.pair.bId, ps[0]); assert.equal(ui.screen, "pods");
  if (ps.length > 1) { pairIntent(h, "rail.0", "step:right"); assert.equal(ui.pods.pair.bId, ps[1]); pairIntent(h, "rail.0", "step:left"); assert.equal(ui.pods.pair.bId, ps[0]); }
  const e0 = st.e, s0 = st.s; pairIntent(h, "rail.0", "confirm");
  assert.equal(st.tray.length, 1);
  assert.equal(st.e, e0, "no Energy spent");
  assert.equal(st.s, s0 - 1);
  assert.equal(ui.pods.view, "nursery");
  assert.equal(said.length, 0, "no plate over a page screen")
  openPair(h, a); pairIntent(h, "rail.0", "back"); assert.equal(ui.screen, "pods"); assert.equal(ui.pods.page, a.id, "← opens her page, as the foot says"); assert.equal(ui.hab.id, a.id);
});

test("the pairing screen opens on the first partner who can pair now; when all rest, on the first in the list", () => {
  const { st, a, ps } = world(41), ui = { pods: { focus: { set() {} } }, hab: { id: null }, screen: "habitat" }, { h } = fake(st, ui);
  assert.ok(ps.length > 1, "a household with several partners");
  S.mibiById(st, ps[0]).rests = true; openPair(h, a); assert.equal(ui.pods.pair.bId, ps[1], "the first partner rests: the next one is shown");
  for (const id of ps) S.mibiById(st, id).rests = true; openPair(h, a); assert.equal(ui.pods.pair.bId, ps[0], "all rest: the first in the list, as before");
});

test("the price lines: a refusal takes the takes line's place; they stand in the right column, 8 or more clear above the foot and below the chances", () => {
  const { st, a, ps } = world(31), refused = "Pair them · Tita rests until the next pairing time", Z = pods.regions.page.pair, line = Z.kinLine;
  const ui = { view: "pair", pair: { aId: a.id, bId: ps[0], refused } };
  const measure = (role) => measureRole(metrics, frameSpec, role), v = podsBuild(model(st, ui), pods), texts = v.page.scale.texts;
  assert.equal(v.line.ok, "Pair them", "a refusal never replaces the word"); assert.ok(!texts.some((t) => t.align === "r"), "no ✓ word inside the page: it is the foot's");
  const rows = texts.filter((t) => t.x === line.x && t.role === line.role && t.base > line.baseline - 2 * line.pitch);   // the last two lines: the "After this" line above them is the third
  assert.ok(rows.length >= 2 && rows.at(-1).base === line.baseline, "the last line keeps its baseline, the rest grows above it");
  assert.equal(rows.at(-1).text, "Tita rests until the next pairing time", "the refusal is the line about what it takes");
  for (const row of rows) assert.ok(line.x + measure(line.role)(row.text) <= 1024 - 8, "inside the panel: " + row.text);
  assert.ok(552 - line.baseline >= 8, "8 or more clear above the foot");
  const chances = Math.max(...texts.filter((t) => t.x === Z.aim.chanceX).map((t) => t.base));
  assert.ok(rows.length <= 2 && rows[0].base - chances >= line.pitch - 4, `the lines stay below the chances (${rows[0].base} against ${chances})`);
});
test("pairing is one wide form: the other parent's picture and name are one target that steps; the rest presses nothing", () => {
  const { st, a, ps } = world(31), ui = { view: "pair", pair: { aId: a.id, bId: ps[0] } };
  const v = podsBuild(model(st, ui), pods), Z = pods.regions.page.pair, big = (x) => x.rect[2] >= 48 && x.rect[3] >= 48;
  const area = (id) => v.areas.find((x) => x.id === id);
  if (ps.length > 1) for (const id of ["other", "prev", "next"]) assert.ok(area(id) && big(area(id)), id + " is 48 or more");
  const rest = v.areas.filter((x) => !["other", "prev", "next", "two"].includes(x.id));
  assert.deepEqual(rest, [], "nothing else presses: no name, no bar (the Two pods button is the one new target)");
  assert.ok(big(area("two")), "the Two pods button is 48 or more");
  assert.equal(v.line.back, S.cap(a.name), "Back names her"); assert.equal(v.line.ok, "Pair them");
  const kin = v.page.scale.texts.filter((t) => /no kin in common/i.test(t.text));
  assert.equal(kin.length, 1, "no kin in common shows once"); assert.ok(kin[0].x >= Z.land.head.x, "on the right");
});


