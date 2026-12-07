// loop-fix-shelfcard-1 (loop-playthrough-4 break 1): a pod sealed from a named night-pod Loika ("Nut") keeps her name on the Nursery shelf: the row reads "Nut's pod",
// the same words as the carried-pod card; a pod with no named mother keeps "<Kind> from the <place>". The crate is the one the walk seals (nightOf: how night, loika, nm).
//   node --test prototypes/station/tests/nursery-named-pod.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import * as N from "../src/nursery.mjs";
import { podsProps } from "../src/views/pods-props.mjs";
import { createFocus } from "../../ui/focus.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), ui = (f) => JSON.parse(readFileSync(path.resolve(here, "../../ui/specs/station", f), "utf8"));
const spec = ui("pods.json"), frame = ui("frame.json");
setFrames(readdirSync(path.resolve(here, "../../species/frames")).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.resolve(here, "../../species/frames", f), "utf8"))).filter((f) => !f.species.draft));
const settings = { ...S.DEFAULT_SETTINGS }, T0 = Date.UTC(2026, 10, 22, 12);
const crate = (pods) => ({ id: "x1", n: 1, turn: 1, at: 0, e: 0, d: 0, s: 0, pods, met: [], explored: 5, of: 20, lines: [] });
const nightPod = { id: "n134", sp: 0, g: "meadow", how: "night", gs: 119373461, k: "164", loika: "134", nm: "Nut", bx: 16, by: 19 };
const plainPod = { id: "p1", sp: 0, g: "meadow", how: "calm", gs: 5, k: null };
function home(pods) { const st = S.freshSt("w1", 0, T0); S.normalize(st, T0); const sv = { v: 8, seed: 7, wid: "w1", turn: 1, bay: [crate(pods)], mibis: [], with: null, tier: 1, shield: 3 }; S.dockKey(st, sv, settings, T0); S.openBay(st, sv, settings, T0); return st; }
const shelfTexts = (st) => podsProps({ st, settings, ui: { view: "nursery", focus: createFocus({}, null) }, focus: null, now: T0 }, spec, frame).props.regions.page.scale.texts.map((t) => t.text);

test("the pod sealed from Nut says Nut's pod on the shelf; a pod with no named mother keeps its words", () => {
  const st = home([nightPod, plainPod]);
  assert.equal(st.tray.length, 2);
  const rows = N.shelfRows(st);
  assert.equal(rows.length, 2, "her pod and the plain pod are two rows: " + JSON.stringify(rows.map((r) => r.title)));
  assert.ok(rows.some((r) => r.title === "Nut's pod") && rows.some((r) => /^Loika · /.test(r.title)), JSON.stringify(rows.map((r) => r.title)));
  const t = shelfTexts(st);
  assert.ok(t.includes("Nut's pod"), "the shelf row names her: " + t.join(" | "));
  assert.ok(t.some((x) => /^Loika from the /.test(x)), "the plain pod keeps its words: " + t.join(" | "));
});

test("a lone named pod: the row is her pod, not 'Loika from the meadow'", () => {
  const st = home([nightPod]), t = shelfTexts(st);
  assert.ok(t.includes("Nut's pod"), t.join(" | "));
  assert.ok(!t.some((x) => /from the/.test(x)), t.join(" | "));
});
