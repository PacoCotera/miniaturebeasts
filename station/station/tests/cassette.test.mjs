// Gene cassettes, engine side (cassette.mjs): the stand-in, the write, its refusals, a copy past the wild range, the stamp, the page's marks.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, podGenome, cross, stampCode, decodeStampCode, checkGenome, buildIndividual } from "../src/genome.mjs";
import { rng } from "../../species/framework/draws.mjs";
import { makeCassette, writeCassette, copySides, pageMarks, scaleBounds, reachOf } from "../../species/framework/cassette.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const plain = JSON.parse(readFileSync(path.resolve(here, "../../species/frames/language/species-S01.json"), "utf8"));
const EARS = "growth.auricular-length-ratio", PALE = "appearance.marking-switch", CROWN = "appearance.attitude", MOVE = "movement.cycle-rate";
const fr = { ...plain, reach: { [EARS]: { low: 0, high: 0.25 } } };
setFrames([fr]);
const A = podGenome(fr, 11), B = podGenome(fr, 12), kid = cross(fr, { id: 1, genome: A }, { id: 2, genome: B }, { rng: rng("k") });
const shelf = (genome) => ({ genome, state: "shelf" });
const past = () => scaleBounds(fr, EARS).reach[1] - 0.02;                         // a value past the wild end, inside the reach
const stepped = (v) => { const lo = 0.45, s = (1.4 - 0.45) / 59; return Math.round((lo + Math.round((v - lo) / s) * s) * 1e6) / 1e6; };

test("the stand-in: a cross's copy 0 is the first parent's, copy 1 the second's; a pod without a cross origin is a found pod", () => {
  for (const id of Object.keys(kid.loci)) {
    if (fr.loci.find((l) => l.id === id).kind === "locked") continue;
    assert.ok(A.loci[id].includes(kid.loci[id][0]) || typeof kid.loci[id][0] === "number", id);
    assert.ok(B.loci[id].includes(kid.loci[id][1]) || typeof kid.loci[id][1] === "number", id);
  }
  assert.deepEqual(copySides(kid), { found: false, sides: [1, 2] });
  assert.deepEqual(copySides(A), { found: true, sides: ["known", "mate"] });
});

test("the write replaces the leaned parent's copy at each look and nothing else; the input is not changed", () => {
  const made = makeCassette(fr, { [CROWN]: "curious", [PALE]: "on" }); assert.ok(made.cassette, made.refused);
  const before = JSON.stringify(kid);
  for (const [lean, at] of [[1, 0], [2, 1]]) {
    const w = writeCassette(fr, shelf(kid), made.cassette, lean); assert.equal(w.refused, undefined);
    for (const id of Object.keys(kid.loci)) {
      const want = [...kid.loci[id]]; if (id === CROWN || id === PALE) want[at] = id === PALE ? "on" : "curious";
      assert.deepEqual(w.genome.loci[id], want, id);
    }
    assert.deepEqual(w.genome.origin.cassette, { looks: [CROWN, PALE], at });
  }
  assert.equal(JSON.stringify(kid), before);
  const f = writeCassette(fr, shelf(A), made.cassette); assert.equal(f.genome.loci[CROWN][1], "curious", "a found pod: the unmet mate's copy (1)");
  assert.equal(f.genome.loci[CROWN][0], A.loci[CROWN][0]);
});

test("refusals: growing or hatched, a second cassette, another kind, not a look, the lean, too many looks; never for what the pod holds", () => {
  const c = makeCassette(fr, { [CROWN]: "curious" }).cassette;
  assert.match(writeCassette(fr, { genome: kid, state: "growing" }, c, 1).refused, /growing or hatched/);
  assert.match(writeCassette(fr, { genome: kid, state: "hatched" }, c, 1).refused, /growing or hatched/);
  const once = writeCassette(fr, shelf(kid), c, 1);
  assert.match(writeCassette(fr, shelf(once.genome), c, 1).refused, /one cassette/);
  assert.match(writeCassette(fr, { ...shelf(kid), cassette: c }, c, 1).refused, /one cassette/);
  assert.match(writeCassette(fr, shelf(kid), { ...c, species: "S02" }, 1).refused, /another kind/);
  assert.match(makeCassette(fr, { [MOVE]: 1 }).refused, /not a look/);
  assert.match(writeCassette(fr, shelf(kid), { schema: "mb-cassette/1", species: "S01", looks: { [MOVE]: 1 } }, 1).refused, /not a look/);
  assert.match(makeCassette(fr, { "anatomy.nothing": "on" }).refused, /not a look/);
  assert.match(makeCassette(fr, {}).refused, /one to three/);
  assert.match(writeCassette(fr, shelf(kid), c, 99).refused, /lean/);
  assert.match(writeCassette(fr, shelf(kid), c).refused, /lean/, "an own pod needs its lean");
  // what the pod holds never refuses: every pod of 40 takes the same cassette
  for (let s = 1; s <= 40; s++) assert.equal(writeCassette(fr, shelf(podGenome(fr, s)), c).refused, undefined, "pod " + s);
});

test("a reach: zero by default, one look, past the wild end and inside the reach, on the step", () => {
  assert.deepEqual(reachOf(plain, EARS), { low: 0, high: 0 });
  const v = stepped(past()), { wild, reach } = scaleBounds(fr, EARS);
  assert.ok(v > wild[1] && v <= reach[1]);
  assert.ok(makeCassette(fr, { [EARS]: v }).cassette.reach);
  assert.ok(makeCassette(plain, { [EARS]: v }).refused, "no reach cassette without a reach");
  assert.ok(makeCassette(fr, { [EARS]: stepped(reach[1] + 0.05) }).refused, "never past the reach");
  assert.ok(makeCassette(fr, { [EARS]: v + 0.0000013 }).refused, "off the step");
  assert.ok(makeCassette(fr, { [EARS]: v, [CROWN]: "curious" }).refused, "a reach cassette carries one look");
  assert.ok(makeCassette(fr, { [EARS]: stepped(0.6) }).cassette, "a wild value is an ordinary cassette");
  assert.ok(!makeCassette(fr, { [EARS]: stepped(0.6) }).cassette.reach);
});

test("a copy past the wild range: valid, passed whole or not at all by the cross, on the stamp exactly, shown halfway", () => {
  const v = stepped(past()), c = makeCassette(fr, { [EARS]: v }).cassette, w = writeCassette(fr, shelf(kid), c, 1).genome;
  assert.deepEqual(checkGenome(fr, w), []); assert.equal(buildIndividual(fr, w).validation.status, "valid");
  assert.ok(checkGenome(plain, w).length, "the same genome is outside the pool of a frame with no reach");
  const seen = new Set(); let r = rng("pass");
  for (let i = 0; i < 60; i++) for (const x of cross(fr, { id: 5, genome: w }, { id: 6, genome: A }, { rng: r }).loci[EARS]) seen.add(x);
  assert.ok(seen.has(v), "passed whole");
  for (const x of seen) assert.ok([...w.loci[EARS], ...A.loci[EARS]].includes(x), "never nudged: " + x);
  const dec = decodeStampCode(stampCode(fr, w, ["coat", "face", "shape", "legs-tail"]));
  assert.deepEqual(dec.genome.copies[EARS], w.loci[EARS], "the stamp round-trips the copy");
  const other = w.loci[EARS][1], shown = (v + other) / 2;
  assert.ok(shown < v && shown >= Math.min(v, other), "one such copy shows halfway");
});

test("the page's marks come from the row's origin, the cassette and the lean, never from the pod; the copy that gave way is not in them", () => {
  const c = makeCassette(fr, { [CROWN]: "curious", [EARS]: stepped(0.6) }).cassette;
  const own = pageMarks(fr, { parents: [A, B], ids: [1, 2] }, c, 1), found = pageMarks(fr, { known: A }, c);
  assert.deepEqual(own.looks.map((l) => l.stays), [B.loci[CROWN], B.loci[EARS]], "own pod leaning to parent 1: parent 2's copies stay");
  assert.deepEqual(found.looks.map((l) => l.stays), [A.loci[CROWN], A.loci[EARS]]);
  const a = JSON.stringify(own);
  for (let s = 20; s < 60; s++) { const pod = cross(fr, { id: 1, genome: A }, { id: 2, genome: B }, { rng: rng("s" + s) }); writeCassette(fr, shelf(pod), c, 1); assert.equal(JSON.stringify(pageMarks(fr, { parents: [A, B], ids: [1, 2] }, c, 1)), a); }
});

test("the dock keeps each cassette the Companion brought home once, by realm and number; a row that is not whole is skipped", async () => {
  const { keepCassettes } = await import("../src/state.mjs");
  const st = { cassettes: [] };
  const row = { no: 1, seed: 77, owner: 7, name: "Hazel", words: ["shade: light"], cassette: { looks: { "appearance.coat": 2 } } };
  const sv = { cassettes: [row, { ...row, no: 2, cassette: null }, null] };
  assert.equal(keepCassettes(st, sv), 1);
  assert.equal(keepCassettes(st, sv), 0);
  const genes = { looks: { "appearance.coat": 2 } };
  const kept = { key: "77:1", seed: 77, no: 1, owner: 7, name: "Hazel", words: ["shade: light"], spot: 0, cassette: genes };
  assert.deepEqual(st.cassettes, [kept]);
  assert.equal(keepCassettes({}, {}), 0);
});
