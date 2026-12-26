// The trait grid of her "Both copies" view (copies-grid.mjs, views/page-props.mjs): the rows in two halves, the ringed row's foot,
// the grid scrolling with the ring where a half has more lines than the stage holds (young shown), and the copies words.
//   node --test station/station/tests/copies-grid.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, traitState } from "../src/genome.mjs";
import { shapeModel } from "../src/trait-shapes.mjs";
import * as S from "../src/state.mjs";
import { gridRows, gridChapters } from "../src/copies-grid.mjs";
import { intent } from "../src/intents/pods.mjs";
import { podsProps } from "../src/views/pods-props.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), framesDir = path.resolve(here, "../../species/frames/language");
const specs = path.resolve(here, "../../ui/specs/station"), STAGE = 552;
const files = readdirSync(framesDir).filter((name) => name.startsWith("species-"));
const frames = files.map((name) => JSON.parse(readFileSync(path.join(framesDir, name), "utf8"))).filter((frame) => !frame.species.draft);
setFrames(frames);
const load = (name) => JSON.parse(readFileSync(path.join(specs, name), "utf8"));
const spec = load("pods.json"), frameSpec = load("frame.json"), settings = { ...S.DEFAULT_SETTINGS, economy: "decided" };
const metrics = JSON.parse(readFileSync(path.resolve(here, "../../../tools/station-face/metrics.json"), "utf8"));
const words = spec.strings.read, grid = spec.regions.page.herCopies.grid;

// A kind with young: her second adult is her child by her and a partner (the young block shows, the grid starts at gridTop)
function world(id) {
  const st = S.freshSt("w1", 1, 1000); S.normalize(st); st.d = 40; st.e = 20; st.s = 20; S.seedAdults(st, id, 5, 2, settings);
  const [mibi, child] = st.mibis; child.parents = [{ id: mibi.id, name: mibi.name }, { id: 999, name: "Partner" }];
  return { st, mibi };
}
const view = (st, mibi, row) => {
  const ui = { view: "room", page: mibi.id, at: "copies", row, focus: { cur: null } };
  return podsProps({ st, settings, docked: true, crates: 0, now: 5000, ui, focus: "copies", metrics }, spec, frameSpec);
};
const rowsOf = (st, mibi) => gridRows(st, spec, mibi, frameOf(S.speciesOf(mibi)), () => ({ shape: "set", looks: [] }));
const ids = frames.map((frame) => frame.species.id);
const longest = ids.map((id) => ({ id, lines: rowsOf(world(id).st, world(id).mibi).lines })).sort((one, two) => two.lines - one.lines)[0];

test("the grid has a row for every trait of the kind, in two halves, each with a foot line", () => {
  const { st, mibi } = world(longest.id), { rows } = rowsOf(st, mibi);
  assert.equal(rows.length, frameOf(longest.id).chapters.reduce((total, chapter) => total + chapter.traits.length, 0));
  assert.ok(rows.every((row) => (row.col === 0 || row.col === 1) && row.foot.length > 0));
});
test("the ringed row's foot line follows the ring", () => {
  const { st, mibi } = world(longest.id), { rows } = rowsOf(st, mibi);
  for (const at of [0, 1, rows.length - 1]) {
    assert.ok(JSON.stringify(view(st, mibi, at)).includes(JSON.stringify(rows[at].foot).slice(1, -1)), `row ${at}: ${rows[at].foot}`);
  }
});
test("with young shown the grid scrolls with the ring: the ringed row, first and last, is on the stage; no two touch areas overlap", () => {
  const { st, mibi } = world(longest.id), { rows } = rowsOf(st, mibi);
  assert.ok(longest.lines > 15, `the longest kind has ${longest.lines} lines`);
  for (const at of [0, rows.length - 1]) {
    const shown = view(st, mibi, at).touch.areas.filter((area) => area.id.startsWith("row."));
    assert.ok(shown.some((area) => area.id === "row." + at), `the ringed row ${at} has an area`);
    assert.ok(shown.length <= rows.length, "no row beyond the grid is drawn");   // one look a row: every row of today's kinds now fits
    for (const area of shown) assert.ok(area.rect[1] + area.rect[3] <= STAGE, `${area.id} ends at ${area.rect[1] + area.rect[3]}`);
    for (const col of [0, 1]) {
      const own = shown.filter((area) => area.rect[0] === grid.halves[col]).sort((one, two) => one.rect[1] - two.rect[1]);
      own.slice(1).forEach((area, at2) => assert.ok(own[at2].rect[1] + own[at2].rect[3] <= area.rect[1], "areas do not overlap"));
    }
  }
});
test("the copies words: none, one of two, both, a cassette's copy, a chapter not looked at", () => {
  const say = (form, look) => form.replace("{look}", look);
  assert.equal(say(words.gridCountNone, "saddle"), "no saddle");
  assert.equal(say(words.gridCount, "saddle"), "saddle, 1 of 2");
  assert.equal(say(words.gridCountBoth, "saddle"), "both saddle");
  assert.equal(say(words.gridCassette, "long"), "long \u00b7 her cassette");
  assert.equal(words.gridNotLooked, "not looked at");
});

// The grid says the engine's word (traitState), never a rule of its own: for every scale trait of every kind, every pair of pool copies,
// SHOWS equals traitState's word and each lensed copy equals the word of that copy doubled.
test("the grid's scale words are the engine's, for every pool pair", async () => {
  const { traitState } = await import("../src/genome.mjs"), { shapeModel, shapeOf } = await import("../src/trait-shapes.mjs");
  let pairs = 0;
  for (const id of ids) {
    const { st, mibi } = world(id), frame = frameOf(id), pg = S.pageOf(mibi);
    for (const chapter of frame.chapters) { pg.looked.push(chapter.id); for (const trait of chapter.traits) pg.carried[trait.id] = true; }
    for (const trait of frame.chapters.flatMap((chapter) => chapter.traits).filter((one) => shapeOf(frame, one) === "scale")) {
      const locus = trait.loci[0], pool = frame.pools?.[locus] ?? [], base = mibi.genome.loci[locus];
      for (const first of pool) for (const second of pool) {
        mibi.genome = { ...mibi.genome, loci: { ...mibi.genome.loci, [locus]: [first, second] } };
        const row = gridRows(st, spec, mibi, frame, (one, others) => shapeModel(frame, one, mibi.genome, others)).rows.find((one) => one.trait.id === trait.id);
        const word = (genome) => String(traitState(frame, trait, genome).shows);
        const of = (copy) => word({ ...mibi.genome, loci: { ...mibi.genome.loci, [locus]: [copy, copy] } });
        assert.equal(row.shows.text, word(mibi.genome), `${id} ${trait.id} ${first}/${second} SHOWS`);
        const [one, two] = [of(first), of(second)];
        assert.equal(row.carries.text, one === two ? `both ${one}` : `${one} and ${two}`, `${id} ${trait.id} ${first}/${second} copies`);
        pairs++;
      }
      mibi.genome = { ...mibi.genome, loci: { ...mibi.genome.loci, [locus]: base } };
    }
  }
  assert.ok(pairs > 100, `${pairs} pairs`);
});

test("✓ on the ringed row opens that trait on her page, as ✓ on its chapter does; the foot names the act", () => {
  const { st, mibi } = world(ids[0]), chapters = frameOf(S.speciesOf(mibi)).chapters;
  const order = gridChapters(chapters).flatMap((ch) => ch.traits.map((trait) => ({ ch, trait })));
  const pods = { page: mibi.id, view: "room", at: "copies", row: 0, focus: { set() {} } };
  const host = { st, settings, now: () => 5000, save() {}, play() {}, goto() {}, ui: { pods } };
  const foot = JSON.stringify(view(st, mibi, 0));
  assert.equal(foot.includes(JSON.stringify(words.pageHintLook)), true, "the foot shows her page's word for ✓");
  const row = order.length - 1, want = order[row];
  S.pageRead(mibi).push(want.ch.id);   // a chapter already looked at: ✓ opens it without a look
  intent(host, "row." + row, "confirm");
  assert.equal(pods.row, row, "a finger on another row puts the ring there");
  assert.equal(pods.at, "copies");
  intent(host, "copies", "confirm");
  assert.equal(pods.at, "scale");
  assert.equal(pods.lane, chapters.indexOf(want.ch));
  assert.equal(pods.trait, want.ch.traits.indexOf(want.trait));
});

test("a trait of looks shows the word the engine reads, and lights only that look: a mix of two copies is 'between', never its two ends", () => {
  let mixes = 0;
  for (const id of ids) {
    const { st, mibi } = world(id), frame = frameOf(S.speciesOf(mibi)), shown = JSON.stringify(view(st, mibi, 0));
    assert.equal(shown.includes("reserved, between"), false, id + ": Curiosity lists one word");
    for (const m of st.mibis) for (const trait of frame.chapters.flatMap((ch) => ch.traits)) {
      const model = shapeModel(frame, trait, m.genome), word = traitState(frame, trait, m.genome).shows;
      if (model.shape !== "set") continue;
      const lit = model.looks.filter((look) => look.shows).map((look) => look.look);
      assert.deepEqual(lit, [word], `${id} ${trait.id}: lights the word ${word}`);
      if (word === "between") mixes++;
    }
  }
  assert.ok(mixes > 0, "a mix of two copies was met");
});
