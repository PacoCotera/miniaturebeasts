// Using a cassette at the Station (cassette-use.mjs): put in a found pod, taken out, grown with the 2 Essence, used up, kept once.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import { oneStation } from "./fixtures/one-pod.mjs";
import * as S from "../src/state.mjs";
import * as U from "../src/cassette-use.mjs";
import { makeCassette } from "../../species/framework/cassette.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8")))));
const CROWN = "appearance.attitude";

function world() {
  const st = oneStation("w1", 0, 1000); S.normalize(st);
  const pod = st.tray[0], fr = S.frameFor(pod);
  const have = pod.genome.loci[CROWN][1], want = fr.loci.find((l) => l.id === CROWN).alleles.find((a) => a !== have);
  const made = makeCassette(fr, { [CROWN]: want }); assert.ok(made.cassette, made.refused);
  const sv = { cassettes: [{ no: 0, seed: 7, owner: 3, name: "Hazel", words: ["patches"], cassette: made.cassette }] };
  S.keepCassettes(st, sv);
  return { st, pod, sv, want };
}

test("a kept cassette goes in a found pod of its kind, leaves the shelf, and one tap takes it out", () => {
  const { st, pod } = world(), key = "7:0";
  assert.deepEqual(U.podsThatTake(st, st.cassettes[0]), [pod]);
  assert.equal(U.putIn(st, pod, key).ok, true);
  assert.deepEqual([st.cassettes.length, pod.cassette.key], [0, key]);
  assert.equal(U.putIn(st, pod, key).ok, false, "gone from the shelf");
  assert.equal(U.takeOut(st, pod).ok, true);
  assert.deepEqual([st.cassettes.length, pod.cassette], [1, undefined]);
  assert.equal(st.s, oneStation("w1", 0, 1000).s, "nothing spent");
});

test("another kind, a second cassette, and a pod of two parents that is not a cross do not take it", () => {
  const { st, pod } = world(), row = st.cassettes[0];
  assert.equal(U.takeRefusal(st, { ...pod, species: "S02", sp: "S02" }, row) !== null, true);
  U.putIn(st, pod, row.key);
  assert.match(U.takeRefusal(st, pod, row), /not on the shelf|one cassette/);
  U.takeOut(st, pod);
  pod.parents = [{ id: 1 }, { id: 2 }];
  assert.match(U.takeRefusal(st, pod, row), /no two parents/);
});

test("growing with it writes the unmet mate's copy, spends 2 Essence, uses it up; short of Essence keeps it in the slot", () => {
  const { st, pod, want } = world(); st.s = 1;
  U.putIn(st, pod, "7:0");
  const short = U.growPod(st, pod, S.DEFAULT_SETTINGS, 1000);
  assert.deepEqual([short.ok, short.why, pod.cassette?.key, st.s, st.tray.length], [false, "short", "7:0", 1, 1]);
  st.s = 5;
  const was = [...pod.genome.loci[CROWN]];
  const r = U.growPod(st, pod, S.DEFAULT_SETTINGS, 1000);
  assert.equal(r.ok, true);
  assert.deepEqual([st.s, st.tray.length, st.cassettes.length], [3, 0, 0]);
  assert.deepEqual(r.bud.genome.loci[CROWN], [was[0], want], "the copy from the parent he did not see");
  assert.deepEqual(r.bud.cassette, { key: "7:0", name: "Hazel", looks: [CROWN], at: 1 });
});

test("a pod without a cassette grows as before, and a used cassette is not kept again at the next dock", () => {
  const plain = world(); const free = U.growPod(plain.st, plain.pod, S.DEFAULT_SETTINGS, 1000);
  assert.equal(free.ok, true); assert.equal(plain.st.s, oneStation("w1", 0, 1000).s);
  const { st, pod, sv } = world(); st.s = 5;
  U.putIn(st, pod, "7:0"); assert.equal(S.keepCassettes(st, sv), 0, "in a pod: not kept again");
  U.growPod(st, pod, S.DEFAULT_SETTINGS, 1000);
  assert.equal(S.keepCassettes(st, sv), 0, "used up: not kept again"); assert.equal(st.cassettes.length, 0);
});
