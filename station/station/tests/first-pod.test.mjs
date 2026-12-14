// station-first-session-1 (owner 12-13: no preloaded pods in the Station): a new Station holds no pod.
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

test("a new Station has no pod: shelf, mibis, waiting and bud are empty", () => {
  const st = S.freshSt("w1", 0, 1000); S.normalize(st);
  assert.deepEqual([st.tray.length, st.mibis.length, st.waiting.length, st.bud], [0, 0, 0, null]);
  assert.equal(S.goalKey(st, { v: 10, wid: "w1", turn: 0, carried: [], carryReqs: [], st }).key, "firstPod");
});
