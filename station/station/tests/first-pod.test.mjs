// station-first-session-1 (picture 14): a new player's Station holds ONE wild Loika pod in the nursery; an old save is never given one.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import { withSeals } from "./fixtures/sealed.mjs";
import * as S from "../src/state.mjs";

const here = path.dirname(fileURLToPath(import.meta.url)), fdir = path.resolve(here, "../../species/frames/language");
setFrames(withSeals(readdirSync(fdir).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.join(fdir, f), "utf8")))));

test("a new Station has one Loika pod on the shelf, from the world's seed, and nothing else", () => {
  const st = S.newStation("w1", 0, 1000); S.normalize(st);
  assert.equal(st.tray.length, 1); assert.equal(st.tray[0].species, "S01");
  assert.deepEqual([st.mibis.length, st.waiting.length, st.bud], [0, 0, null]);
  assert.equal(S.newStation("w1", 0, 2000).tray[0].gs, st.tray[0].gs, "the same world, the same pod");
  assert.notEqual(S.newStation("w2", 0, 2000).tray[0].gs, st.tray[0].gs, "another world, another pod");
});

test("the first pod grows by the same press as any pod", () => {
  const st = S.newStation("w1", 0, 1000); S.normalize(st);
  const r = S.growPod(st, st.tray[0], S.DEFAULT_SETTINGS, 1000);
  assert.ok(r.ok !== false, "Grow it is accepted");
  assert.equal(st.tray.length, 0);
  assert.equal(S.capsuleBuds(st).length, 1);
});

test("a save made by the old start is not given a pod", () => {
  const st = S.freshSt("w1", 3, 1000); S.normalize(st);
  assert.equal(st.tray.length, 0);
});
