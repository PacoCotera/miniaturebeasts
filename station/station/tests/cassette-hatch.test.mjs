// Cassettes at the hatch (cassettes-hatch-1): the young keeps whose cassette she grew with and which copy it wrote; the hatch card says it in one line;
// her page marks the copy it gave; a found row's words come from the wild one the Companion saw (copy 0), not from whichever pod is first; a blend lights both its halves.
import "./fixtures/rooms.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames, frameOf, traitState } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import { oneStation } from "./fixtures/one-pod.mjs";
import * as S from "../src/state.mjs";
import * as U from "../src/cassette-use.mjs";
import * as N from "../src/nursery.mjs";
import { makeCassette } from "../../species/framework/cassette.mjs";
import { hatchcardBuild } from "../src/views/hatchcard-props.mjs";
import { gaveOf } from "../src/cassette-shelf.mjs";
import { setModel } from "../src/trait-shapes.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language"), specs = path.resolve(here, "../../ui/specs/station");
setFrames(withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8")))));
const spec = JSON.parse(readFileSync(path.join(specs, "hatchcard.json"), "utf8"));
const LAYOUT = "appearance.marking-layout";
const settings = { ...S.DEFAULT_SETTINGS, economy: "decided", rooms: 2 };

function world(looks) {
  const st = oneStation("w1", 0, 1000); S.normalize(st); st.s = 9;
  const pod = st.tray[0], fr = S.frameFor(pod), made = makeCassette(fr, looks(fr, pod)); assert.ok(made.cassette, made.refused);
  S.keepCassettes(st, { cassettes: [{ no: 0, seed: 7, owner: 3, name: "Hazel", words: ["patches"], cassette: made.cassette }] });
  assert.ok(U.putIn(st, pod, "7:0").ok);
  return { st, pod, fr };
}
const patches = (fr, pod) => ({ [LAYOUT]: "patches" });
function hatch(st, pod) {
  const grown = U.growPod(st, pod, settings, 1000); assert.ok(grown.ok, grown.why); S.skipBud(st, settings);
  const o = S.openBud(st, null, settings, 1000 + 60 * 60000); assert.ok(o.ok); return o.mibi;
}

test("a young grown with a cassette keeps whose it was and which copy it wrote; it is plain saved data", () => {
  const { st, pod } = world(patches), young = hatch(st, pod);
  assert.deepEqual(young.cassette, { key: "7:0", name: "Hazel", looks: [LAYOUT], at: 1 });
  assert.equal(young.genome.loci[LAYOUT][1], "patches", "the copy it wrote");
  const gave = gaveOf(young); assert.deepEqual([gave.name, gave.looks.map((l) => l.name)], ["Hazel", ["patches"]]);
  const back = JSON.parse(JSON.stringify(young)); assert.deepEqual(back.cassette, young.cassette, "the record is plain saved data");
  const saved = JSON.parse(JSON.stringify(st)); S.normalize(saved); const kept = saved.caps.find((c) => c?.mibi)?.mibi; assert.deepEqual(kept?.cassette, young.cassette, "it stays after a save, a reload and the normalize");
});

test("the hatch card names the copies the cassette gave her in one line; a young without one has no line", () => {
  const { st, pod } = world(patches), young = hatch(st, pod), props = hatchcardBuild({ st, settings, mibi: young }, spec);
  assert.equal(props.overlay.regions.cassette, "From Hazel's cassette: one copy of markings: patches");
  const plain = oneStation("w2", 0, 1000); S.normalize(plain); plain.s = 9; const p2 = plain.tray[0], young2 = hatch(plain, p2);
  assert.equal(hatchcardBuild({ st: plain, settings, mibi: young2 }, spec).overlay.regions.cassette, "", "no cassette, no line");
});

test("a found row's words come from the wild one (copy 0), so growing one pod of the row does not change the other's words", () => {
  const { st, pod, fr } = world(patches);
  const other = structuredClone(pod); other.id = "p1";
  for (const id of Object.keys(other.genome.loci)) if (Array.isArray(other.genome.loci[id]) && other.genome.loci[id].length === 2) other.genome.loci[id] = [other.genome.loci[id][0], pod.genome.loci[id][0]];
  pod.genome.loci[LAYOUT] = [pod.genome.loci[LAYOUT][0], "patches"];   // the first pod's mate gave a different copy than the other's
  st.tray.push(other);
  assert.equal(N.originKey(pod), N.originKey(other));
  const before = N.shelfRows(st).find((r) => r.key === N.originKey(pod)).words.map((w) => w.word);
  assert.ok(U.growPod(st, pod, settings, 1000).ok);
  const after = N.shelfRows(st).find((r) => r.key === N.originKey(other));
  assert.deepEqual(after.words.map((w) => w.word), before, "the row's words did not move");
  void fr;
});

test("a blend of two looks lights both its cards (bands and patches), not none", () => {
  const { st, pod, fr } = world(patches), g = structuredClone(pod.genome);
  g.loci["appearance.marking-switch"] = ["on", "on"]; g.loci[LAYOUT] = ["bands", "patches"];
  const trait = fr.chapters.flatMap((c) => c.traits).find((t) => t.id === "markings");
  assert.equal(traitState(fr, trait, g).shows, "bands and patches");
  const lit = setModel(fr, trait, g).looks.filter((l) => l.shows).map((l) => l.look);
  assert.deepEqual(lit.sort(), ["bands", "patches"]);
  void st;
});
