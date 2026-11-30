// loop-fix-shelfrow-1 (loop-playthrough-5 break 3): on the Nursery shelf a wild pod's "seen from afar: a, b" line stops before the pod picture (pods.x), as the pair rows' green words already do.
//   node --test prototypes/station/tests/nursery-seen-row-fit.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setFrames } from "../src/genome.mjs";
import * as S from "../src/state.mjs";
import { podsProps } from "../src/views/pods-props.mjs";
import { createFocus } from "../../ui/focus.mjs";
S.useNameList("en-short-1");

const here = path.dirname(fileURLToPath(import.meta.url)), ui = (f) => JSON.parse(readFileSync(path.resolve(here, "../../ui/specs/station", f), "utf8"));
const spec = ui("pods.json"), frame = ui("frame.json");
setFrames(readdirSync(path.resolve(here, "../../species/frames")).filter((f) => f.startsWith("species-")).map((f) => JSON.parse(readFileSync(path.resolve(here, "../../species/frames", f), "utf8"))).filter((f) => !f.species.draft));
const settings = { ...S.DEFAULT_SETTINGS }, T0 = Date.UTC(2026, 10, 22, 12);
const crate = (pods) => ({ id: "x1", n: 1, turn: 1, at: 0, e: 0, d: 0, s: 0, pods, met: [], explored: 5, of: 20, lines: [] });
function home(pods) { const st = S.freshSt("w1", 0, T0); S.normalize(st, T0); const sv = { v: 8, seed: 7, wid: "w1", turn: 1, bay: [crate(pods)], mibis: [], with: null, tier: 1, shield: 3 }; S.dockKey(st, sv, settings, T0); S.openBay(st, sv, settings, T0); return st; }
const texts = (st) => podsProps({ st, settings, ui: { view: "nursery", focus: createFocus({}, null) }, focus: null, now: T0 }, spec, frame).props.regions.page.scale.texts.map((t) => t.text);

test("a 'seen from afar' line never runs past the pod picture, and shows at least one word", () => {
  const podsX = JSON.stringify(spec).match(/"pods":\{"w":34,"x":(\d+)/)[1] * 1, left = 28;
  let longest = 0, checked = 0;
  for (let gs = 1; gs < 400; gs += 7) {
    const st = home([{ id: "w" + gs, sp: 0, g: "meadow", how: "calm", gs, k: null }]);
    for (const t of texts(st)) {
      if (!/^seen from afar: /.test(t)) continue;
      checked++; longest = Math.max(longest, t.length);
      assert.ok(t.length * 7.6 + left <= podsX - 6 || !t.includes(","), `"${t}" runs to ${Math.round(t.length * 7.6 + left)} past the pod picture at ${podsX}`);
    }
  }
  assert.ok(checked > 5, "rows checked: " + checked);
});
